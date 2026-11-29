import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, Flame, Gift, ShoppingBag, Search, Filter, Check, 
  Copy, ArrowRight, Heart, Star, Tag, Clock, Calendar, ShieldCheck, 
  ChevronRight, ArrowUpDown, X, Layers, RefreshCw, Lock, ArrowLeft,
  DollarSign, Edit2, Loader2, Save, AlertCircle, Camera, Upload, Image as ImageIcon, Eye, EyeOff, Link2
} from 'lucide-react';
import { Product, ProductVariant, SeasonalTheme, ThemedProductItem, ThemedVaultConfig } from '../types';
import { 
  getSeasonalThemes, getCachedSeasonalThemesSync, convertThemedItemToProduct,
  getThemedVaultConfig, saveThemedVaultConfig, getUpcomingHolidayTheme, DEFAULT_THEMED_VAULT_CONFIG,
  getOptimizedHighResImage, isThemeWithinEventWindow, saveSeasonalTheme,
  enrichThemedProductItem, applyItemPriceToVariants, cleanCustomerFacingText
} from '../lib/seasonal';
import {
  getThemedItemPath,
  getThemedItemAbsoluteUrl,
  parseThemedVaultPath,
  findThemedItemByPath,
  slugifyVaultSegment
} from '../utils/themedVaultUrls';
import PageSEO from './PageSEO';
import { containsHtmlTags, formatProductDescriptionHtml } from '../lib/sanitize';
import { HALLOWEEN_REAL_PRODUCTS } from '../lib/seasonalRealProducts';
import { 
  getDistinctColors, getDistinctSizes, getColorHex, findMatchingVariant, parseVariantDetails 
} from '../utils/variantUtils';
import { 
  getCustomProductImages, 
  getEffectiveProductThumbnail, 
  subscribeToCustomProductImages, 
  saveCustomProductImages, 
  deleteCustomProductImages,
  compressImageFile,
  fetchAllCustomProductImagesFromFirestore
} from '../lib/productCustomImages';
import ProductImageManagerModal from './ProductImageManagerModal';
import { useFirebase } from './FirebaseProvider';
import { getAuthHeaders } from '../lib/firebase';
import { cn } from '../lib/utils';

/**
 * Resolves complete variant and color options for a themed product.
 * Prioritizes rich variant lists with defined colors directly from the authentic Printful API sync and catalog.
 */
function getResolvedItemVariants(item: ThemedProductItem, catalogProducts: Product[] = []): ProductVariant[] {
  const enriched = enrichThemedProductItem(item, catalogProducts);
  return enriched.variants || [];
}

interface ThemedShowcaseProps {
  onAddToCart: (product: Product, variant?: ProductVariant) => void;
  onNavigateToShop?: () => void;
  initialThemeId?: string;
  catalogProducts?: Product[];
}

export default function ThemedShowcase({
  onAddToCart,
  onNavigateToShop,
  initialThemeId,
  catalogProducts = []
}: ThemedShowcaseProps) {
  const { wishlist, toggleWishlist, user, profile } = useFirebase();
  const isAdmin = Boolean(
    user && (
      user.email?.toLowerCase() === 'sithknight2@gmail.com' ||
      profile?.role === 'admin' ||
      profile?.role === 'superadmin' ||
      profile?.role === 'owner' ||
      profile?.isAdmin === true ||
      profile?.isSuperAdmin === true
    )
  );

  const [adjustingPriceItem, setAdjustingPriceItem] = useState<{ item: ThemedProductItem; theme: SeasonalTheme } | null>(null);
  const [managingImageProduct, setManagingImageProduct] = useState<{ item: ThemedProductItem; theme: SeasonalTheme } | null>(null);
  const [customImageVersion, setCustomImageVersion] = useState<number>(0);
  const [priceEditVal, setPriceEditVal] = useState<string>('');
  const [origPriceEditVal, setOrigPriceEditVal] = useState<string>('');
  const [savingPrice, setSavingPrice] = useState<boolean>(false);
  const [priceSaveFeedback, setPriceSaveFeedback] = useState<string | null>(null);
  const [togglingPromo, setTogglingPromo] = useState<boolean>(false);

  const [themes, setThemes] = useState<SeasonalTheme[]>(() => getCachedSeasonalThemesSync());
  const themesRef = useRef<SeasonalTheme[]>(themes);
  const [vaultConfig, setVaultConfig] = useState<ThemedVaultConfig>(DEFAULT_THEMED_VAULT_CONFIG);
  const [selectedThemeId, setSelectedThemeId] = useState<string>(initialThemeId || '');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedModalTarget, setSelectedModalTarget] = useState<{ itemId: string; themeId: string } | null>(null);
  const [copiedItemLinkId, setCopiedItemLinkId] = useState<string | null>(null);
  const [missingItemNotice, setMissingItemNotice] = useState<boolean>(false);
  const [selectedColors, setSelectedColors] = useState<Record<string, string>>({});
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const [selectedVariants, setSelectedVariants] = useState<Record<string, ProductVariant>>({});
  const [copiedCoupon, setCopiedCoupon] = useState<string | null>(null);
  const [addedAnimationId, setAddedAnimationId] = useState<string | number | null>(null);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'name'>('featured');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    themesRef.current = themes;
  }, [themes]);

  // Load themes & vault config from Firestore
  const loadData = () => {
    fetchAllCustomProductImagesFromFirestore().catch(() => {});
    Promise.all([
      getSeasonalThemes(),
      getThemedVaultConfig()
    ]).then(([fetchedThemes, fetchedConfig]) => {
      const safeThemes = Array.isArray(fetchedThemes) ? fetchedThemes : [];
      themesRef.current = safeThemes;
      setThemes(safeThemes);
      if (fetchedConfig) {
        setVaultConfig(fetchedConfig);
      }

      // Determine initial or preserved theme
      if (initialThemeId) {
        setSelectedThemeId(initialThemeId);
      } else {
        setSelectedThemeId(prev => {
          const stillExists = prev && (prev === 'all' || safeThemes.some(t => t.id === prev));
          if (stillExists) return prev;
          if (fetchedConfig.displayMode === 'upcoming_only' || !fetchedConfig.displayMode) {
            const upcoming = getUpcomingHolidayTheme(safeThemes, fetchedConfig);
            return upcoming ? upcoming.id : (safeThemes[0]?.id || '');
          }
          const featured = safeThemes.find(t => t.isActive && t.isFeatured);
          return featured ? featured.id : 'all';
        });
      }
      setLoading(false);
    }).catch(err => {
      console.warn("Failed to load seasonal data:", err);
      setLoading(false);
    });
  };

  useEffect(() => {
    loadData();
    window.addEventListener('seasonal-theme-updated', loadData);
    const unsub = subscribeToCustomProductImages(() => {
      setCustomImageVersion(v => v + 1);
    });
    return () => {
      window.removeEventListener('seasonal-theme-updated', loadData);
      unsub();
    };
  }, [initialThemeId]);

  // Active themes strictly bounded by their Event Window (start date reached & end date not passed)
  const activeThemes = useMemo(() => {
    return themes.filter(t => t.isActive && isThemeWithinEventWindow(t));
  }, [themes]);

  // Upcoming holiday theme within window
  const upcomingTheme = useMemo(() => {
    return getUpcomingHolidayTheme(themes, vaultConfig) || activeThemes[0];
  }, [themes, activeThemes, vaultConfig]);

  // If in 'upcoming_only' mode, we exclusively focus on the upcoming theme
  const isUpcomingOnlyMode = vaultConfig.displayMode === 'upcoming_only';

  // Current active theme detail (if a specific theme is picked)
  const currentTheme = useMemo(() => {
    if (isUpcomingOnlyMode) {
      return upcomingTheme;
    }
    if (selectedThemeId === 'all') {
      return activeThemes[0] || upcomingTheme;
    }
    return themes.find(t => t.id === selectedThemeId) || upcomingTheme;
  }, [themes, activeThemes, selectedThemeId, isUpcomingOnlyMode, upcomingTheme]);

  const isEventPromoVisible = Boolean(
    vaultConfig.showEventPromo !== false &&
    currentTheme?.showEventPromo !== false &&
    currentTheme?.discountCode?.trim()
  );

  const handleToggleEventPromo = async (show: boolean) => {
    if (!currentTheme || togglingPromo) return;
    setTogglingPromo(true);
    try {
      const latestThemes = themesRef.current;
      const target = latestThemes.find(t => t.id === currentTheme.id) || currentTheme;
      const updatedTheme: SeasonalTheme = {
        ...target,
        showEventPromo: show,
        discountCode: show && !target.discountCode?.trim() ? 'EVENT15' : target.discountCode,
        discountPercent: show && !target.discountCode?.trim() && !target.discountPercent ? 15 : target.discountPercent,
        updatedAt: new Date().toISOString()
      };

      const nextThemes = latestThemes.map(t => (t.id === updatedTheme.id ? updatedTheme : t));
      themesRef.current = nextThemes;
      setThemes(nextThemes);

      if (show && vaultConfig.showEventPromo === false) {
        const nextConfig: ThemedVaultConfig = { ...vaultConfig, showEventPromo: true };
        setVaultConfig(nextConfig);
        await saveThemedVaultConfig(nextConfig);
      }

      await saveSeasonalTheme(updatedTheme);
      window.dispatchEvent(new Event('seasonal-theme-updated'));
    } catch (err) {
      console.error('Failed to toggle Event Promo visibility:', err);
    } finally {
      setTogglingPromo(false);
    }
  };

  // Collect all products for the selected view
  const allThemedProducts = useMemo(() => {
    const list: { item: ThemedProductItem; theme: SeasonalTheme }[] = [];
    
    let targetThemes: SeasonalTheme[] = [];
    if (isUpcomingOnlyMode) {
      targetThemes = [upcomingTheme];
    } else if (selectedThemeId === 'all') {
      targetThemes = activeThemes;
    } else {
      targetThemes = themes.filter(t => t.id === selectedThemeId);
    }

    targetThemes.forEach(theme => {
      if (theme && theme.standaloneProducts && theme.standaloneProducts.length > 0) {
        theme.standaloneProducts.forEach(prod => {
          list.push({ item: prod, theme });
        });
      }
    });

    return list;
  }, [themes, activeThemes, selectedThemeId, isUpcomingOnlyMode, upcomingTheme]);

  // Dynamically load authentic variants, colors, and prices if any item is missing rich color options
  useEffect(() => {
    if (!allThemedProducts || allThemedProducts.length === 0) return;

    allThemedProducts.forEach(async ({ item, theme }) => {
      const currentVars = item.variants || [];
      const hasRealColors = currentVars.length > 1 && currentVars.some(v => v.color && v.color.toLowerCase() !== 'default');
      if (hasRealColors) return;

      const syncId = item.printfulSyncProductId || 
        (typeof item.id === 'string' ? item.id.match(/pod-(?:printful|pf|gelato|printify)-(\d+)/)?.[1] : null) || 
        (typeof item.id === 'number' || !isNaN(Number(item.id)) ? String(item.id) : null);

      if (!syncId) return;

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
            if (fetchedVariants.length > 0) {
              const hasValidPrice = item.price !== undefined && item.price !== '' && !isNaN(Number(item.price)) && Number(item.price) > 0;
              const activePrice = hasValidPrice ? String(item.price) : (fetchedVariants[0]?.price || '27.99');
              const resolvedVariants = applyItemPriceToVariants(fetchedVariants, activePrice);

              setThemes(prevThemes => prevThemes.map(t => {
                if (t.id === theme.id) {
                  return {
                    ...t,
                    standaloneProducts: (t.standaloneProducts || []).map(p => {
                      if (String(p.id) === String(item.id)) {
                        return { ...p, variants: resolvedVariants };
                      }
                      return p;
                    })
                  };
                }
                return t;
              }));
            }
          }
        }
      } catch (err) {
        console.warn(`Could not dynamically load variants for ${item.name}:`, err);
      }
    });
  }, [allThemedProducts.length, selectedThemeId]);

  // Categories present in the loaded themed items
  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    allThemedProducts.forEach(p => {
      if (p.item.category) set.add(p.item.category);
    });
    return ['All', ...Array.from(set)];
  }, [allThemedProducts]);

  // Filtered & sorted list
  const filteredProducts = useMemo(() => {
    let result = allThemedProducts.filter(({ item, theme }) => {
      // Category filter
      if (selectedCategory !== 'All' && item.category !== selectedCategory) {
        return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = (item.name || '').toLowerCase().includes(q);
        const matchDesc = (item.description || '').toLowerCase().includes(q);
        const matchTheme = (theme?.name || '').toLowerCase().includes(q);
        const matchBadge = (item.badge || '').toLowerCase().includes(q);
        if (!matchName && !matchDesc && !matchTheme && !matchBadge) return false;
      }
      return true;
    });

    // Sorting
    if (sortBy === 'price_asc') {
      result.sort((a, b) => Number(a.item.price) - Number(b.item.price));
    } else if (sortBy === 'price_desc') {
      result.sort((a, b) => Number(b.item.price) - Number(a.item.price));
    } else if (sortBy === 'name') {
      result.sort((a, b) => (a.item.name || '').localeCompare(b.item.name || ''));
    }

    return result;
  }, [allThemedProducts, selectedCategory, searchQuery, sortBy]);

  const handleCopyCoupon = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCoupon(code);
    setTimeout(() => setCopiedCoupon(null), 3000);
  };

  // Resolve the currently opened modal item live from loaded themes + catalogProducts
  const selectedModalEntry = useMemo(() => {
    if (!selectedModalTarget) return null;
    const foundTheme =
      themes.find(t => t.id === selectedModalTarget.themeId) ||
      themes.find(t => (t.standaloneProducts || []).some(p => String(p.id) === selectedModalTarget.itemId));
    if (!foundTheme) return null;
    const foundItem = (foundTheme.standaloneProducts || []).find(p => String(p.id) === selectedModalTarget.itemId);
    if (!foundItem) return null;

    const itemVariants = getResolvedItemVariants(foundItem, catalogProducts);
    const product = convertThemedItemToProduct({ ...foundItem, variants: itemVariants }, foundTheme, catalogProducts);
    const itemPath = getThemedItemPath(foundItem, foundTheme);
    const itemAbsoluteUrl = getThemedItemAbsoluteUrl(foundItem, foundTheme);
    const canonicalUrl = getThemedItemAbsoluteUrl(foundItem, foundTheme, 'https://fantasyforge.pro');

    return {
      item: foundItem,
      theme: foundTheme,
      product,
      itemVariants,
      itemPath,
      itemAbsoluteUrl,
      canonicalUrl
    };
  }, [selectedModalTarget, themes, catalogProducts, customImageVersion]);

  const handleOpenItem = useCallback((item: ThemedProductItem, theme: SeasonalTheme, pushHistory = true) => {
    setSelectedModalTarget({ itemId: String(item.id), themeId: theme.id });
    setMissingItemNotice(false);
    if (pushHistory && typeof window !== 'undefined') {
      const nextPath = getThemedItemPath(item, theme);
      try {
        if (window.location.pathname !== nextPath) {
          window.history.pushState(
            { view: 'seasonal', themeId: theme.id, themedItemId: String(item.id) },
            '',
            nextPath
          );
        }
      } catch (_) {}
    }
  }, []);

  const handleCloseItem = useCallback((pushHistory = true) => {
    setSelectedModalTarget(null);
    if (pushHistory && typeof window !== 'undefined') {
      try {
        if (window.location.pathname !== '/collections/seasonal') {
          window.history.pushState({ view: 'seasonal' }, '', '/collections/seasonal');
        }
      } catch (_) {}
    }
  }, []);

  const handleCopyItemUrl = useCallback((item: ThemedProductItem, theme: SeasonalTheme, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const url = getThemedItemAbsoluteUrl(item, theme);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    setCopiedItemLinkId(String(item.id));
    setTimeout(() => {
      setCopiedItemLinkId(prev => (prev === String(item.id) ? null : prev));
    }, 2500);
  }, []);

  // Synchronize deep-linked URLs (/collections/seasonal/:themeSlug/:itemSlug) & Browser Back/Forward
  const syncModalWithUrl = useCallback(() => {
    if (typeof window === 'undefined') return;
    const parsed = parseThemedVaultPath(window.location.pathname);
    const params = new URLSearchParams(window.location.search);
    const queryItem = params.get('item') || params.get('product');
    const targetItemSlug = parsed.itemSlug || queryItem;

    if (!targetItemSlug) {
      setSelectedModalTarget(null);
      setMissingItemNotice(false);
      return;
    }

    if (!themes || themes.length === 0) return;

    const match = findThemedItemByPath(themes, parsed.themeSlug, targetItemSlug);
    if (match) {
      setSelectedModalTarget({ itemId: String(match.item.id), themeId: match.theme.id });
      setMissingItemNotice(false);
      if (!isUpcomingOnlyMode) {
        setSelectedThemeId(match.theme.id);
      }
      const canonicalPath = getThemedItemPath(match.item, match.theme);
      try {
        if (window.location.pathname !== canonicalPath || queryItem) {
          window.history.replaceState(
            { view: 'seasonal', themeId: match.theme.id, themedItemId: String(match.item.id) },
            '',
            canonicalPath
          );
        }
      } catch (_) {}
      return;
    }

    // Check if single segment matches a theme ID directly (e.g. /collections/seasonal/halloween)
    if (!parsed.themeSlug && parsed.itemSlug) {
      const sluggedSeg = slugifyVaultSegment(parsed.itemSlug);
      const matchedTheme = themes.find(t => slugifyVaultSegment(t.id) === sluggedSeg);
      if (matchedTheme) {
        if (!isUpcomingOnlyMode) {
          setSelectedThemeId(matchedTheme.id);
        }
        setSelectedModalTarget(null);
        setMissingItemNotice(false);
        return;
      }
    }

    if (!loading) {
      setSelectedModalTarget(null);
      setMissingItemNotice(true);
    }
  }, [themes, loading, isUpcomingOnlyMode]);

  useEffect(() => {
    syncModalWithUrl();
  }, [syncModalWithUrl]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => syncModalWithUrl();
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [syncModalWithUrl]);

  // Close item detail modal on Escape key
  useEffect(() => {
    if (!selectedModalEntry) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCloseItem();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedModalEntry, handleCloseItem]);

  // Inject Schema.org Product JSON-LD for the active Themed Vault item URL
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const existing = document.getElementById('vault-item-jsonld');
    if (!selectedModalEntry) {
      if (existing) existing.remove();
      return;
    }

    const { item, product, canonicalUrl } = selectedModalEntry;
    const cleanedDesc = cleanCustomerFacingText(item.description || item.subtitle) ||
      `${item.name} — Limited seasonal edition from the Fantasy Forge Creations Themed Vault.`;
    const schema = {
      '@context': 'https://schema.org/',
      '@type': 'Product',
      name: item.name,
      image: [product.thumbnail_url],
      description: cleanedDesc,
      sku: String(item.printfulSyncProductId || item.id),
      brand: {
        '@type': 'Brand',
        name: 'Fantasy Forge Creations'
      },
      offers: {
        '@type': 'Offer',
        url: canonicalUrl,
        priceCurrency: 'USD',
        price: Number(item.price || product.price || 27.99).toFixed(2),
        availability: 'https://schema.org/InStock',
        itemCondition: 'https://schema.org/NewCondition'
      }
    };

    let scriptEl = existing as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = 'vault-item-jsonld';
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(schema, null, 2);

    return () => {
      const el = document.getElementById('vault-item-jsonld');
      if (el) el.remove();
    };
  }, [selectedModalEntry]);

  const handleOpenPriceAdjust = (item: ThemedProductItem, theme: SeasonalTheme) => {
    setAdjustingPriceItem({ item, theme });
    setPriceEditVal(String(item.price || ''));
    setOrigPriceEditVal(String(item.originalPrice || ''));
    setPriceSaveFeedback(null);
  };

  const handleSaveAdjustedPrice = async () => {
    if (!adjustingPriceItem) return;
    const { item, theme } = adjustingPriceItem;
    const newPrice = priceEditVal.trim();
    const newOrigPrice = origPriceEditVal.trim() || undefined;

    if (!newPrice || isNaN(Number(newPrice)) || Number(newPrice) <= 0) {
      setPriceSaveFeedback('Please enter a valid price (e.g. 24.99)');
      return;
    }

    setSavingPrice(true);
    try {
      const latestTheme = themesRef.current.find(t => t.id === theme.id) || theme;
      const updatedProducts = (latestTheme.standaloneProducts || []).map(p => {
        if (String(p.id) === String(item.id)) {
          const enriched = enrichThemedProductItem(p, catalogProducts);
          const updatedVariants = applyItemPriceToVariants(enriched.variants || [], newPrice);
          return {
            ...p,
            price: newPrice,
            originalPrice: newOrigPrice,
            variants: updatedVariants
          };
        }
        return p;
      });

      const updatedTheme: SeasonalTheme = {
        ...latestTheme,
        standaloneProducts: updatedProducts
      };

      const res = await saveSeasonalTheme(updatedTheme);
      if (res.success) {
        setThemes(prev => {
          const next = prev.map(t => t.id === updatedTheme.id ? updatedTheme : t);
          themesRef.current = next;
          return next;
        });
        setPriceSaveFeedback('Price updated successfully!');
        setTimeout(() => {
          setAdjustingPriceItem(null);
          setSavingPrice(false);
        }, 800);
        window.dispatchEvent(new Event('seasonal-theme-updated'));
      } else {
        setPriceSaveFeedback(res.error || 'Failed to save price');
        setSavingPrice(false);
      }
    } catch (err: any) {
      setPriceSaveFeedback(err?.message || 'Error saving price');
      setSavingPrice(false);
    }
  };

  const handleDirectCustomImageUpload = async (item: ThemedProductItem, theme: SeasonalTheme, file: File) => {
    try {
      const compressed = await compressImageFile(file);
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

      const syncId = item.printfulSyncProductId || 
        (typeof item.id === 'string' ? item.id.match(/pod-(?:printful|pf|gelato|printify)-(\d+)/)?.[1] : null) || 
        item.id;

      if (syncId) {
        await saveCustomProductImages({
          productId: syncId,
          customImages: [finalUrl],
          primaryImageUrl: finalUrl,
          hideStockImages: true
        });
      }
      if (String(item.id) !== String(syncId)) {
        await saveCustomProductImages({
          productId: item.id,
          customImages: [finalUrl],
          primaryImageUrl: finalUrl,
          hideStockImages: true
        });
      }

      const latestTheme = themesRef.current.find(t => t.id === theme.id) || theme;
      const isDataUrl = finalUrl.startsWith('data:');
      const updatedProducts = (latestTheme.standaloneProducts || []).map(p => {
        if (String(p.id) === String(item.id)) {
          return {
            ...p,
            thumbnail_url: isDataUrl ? p.thumbnail_url : finalUrl,
            customImageUrl: isDataUrl ? undefined : finalUrl
          };
        }
        return p;
      });

      const updatedTheme: SeasonalTheme = {
        ...latestTheme,
        standaloneProducts: updatedProducts
      };

      await saveSeasonalTheme(updatedTheme);
      setThemes(prev => {
        const next = prev.map(t => t.id === updatedTheme.id ? updatedTheme : t);
        themesRef.current = next;
        return next;
      });
      window.dispatchEvent(new Event('seasonal-theme-updated'));
      setCustomImageVersion(v => v + 1);
    } catch (err) {
      console.error("Failed to upload custom image:", err);
    }
  };

  const handleDirectAddToCart = (item: ThemedProductItem, theme: SeasonalTheme) => {
    const itemVariants = getResolvedItemVariants(item, catalogProducts);
    const product = convertThemedItemToProduct({ ...item, variants: itemVariants }, theme, catalogProducts);
    const availableColors = getDistinctColors(itemVariants);
    const activeColor = selectedColors[item.id] || availableColors[0] || '';
    const availableSizes = getDistinctSizes(itemVariants, activeColor);
    const activeSize = selectedSizes[item.id] || availableSizes[0] || '';
    const chosenVariant = selectedVariants[item.id] || 
      findMatchingVariant(itemVariants, activeColor, activeSize) || 
      itemVariants?.[0];

    onAddToCart(product, chosenVariant);

    setAddedAnimationId(item.id);
    setTimeout(() => setAddedAnimationId(null), 2000);
  };

  // If Vault is disabled by admin
  if (!loading && vaultConfig.isEnabled === false) {
    return (
      <div className="min-h-screen bg-stone-900 text-stone-100 flex items-center justify-center p-6 text-center">
        <div className="max-w-lg bg-stone-800/80 border border-white/10 rounded-3xl p-8 sm:p-10 shadow-2xl backdrop-blur-md space-y-6">
          <div className="w-16 h-16 rounded-3xl bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto shadow-inner">
            <Lock size={32} />
          </div>
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-mono font-bold uppercase">
              <Clock size={13} />
              <span>Between Seasons</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-heading font-black text-white">
              The Themed Vault is Sealed
            </h2>
            <p className="text-xs sm:text-sm text-stone-400 leading-relaxed">
              Our seasonal artisan workshops are currently preparing the next festive drop. Check back soon when the next holiday drop unlocks!
            </p>
          </div>

          <div className="pt-2">
            <button
              onClick={onNavigateToShop}
              className="w-full py-3.5 px-6 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-2xl text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg"
            >
              <ArrowLeft size={16} />
              <span>Return to Armory Catalog</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-900 text-stone-100 pb-28">
      {/* Dynamic Per-Item SEO & Canonical Tag when viewing a specific Themed Vault listing */}
      {selectedModalEntry && (
        <PageSEO
          title={`${selectedModalEntry.item.name} | Themed Vault | Fantasy Forge Creations`}
          description={
            cleanCustomerFacingText(selectedModalEntry.item.description || selectedModalEntry.item.subtitle) ||
            `${selectedModalEntry.item.name} — Limited-edition seasonal drop from Fantasy Forge Creations. $${selectedModalEntry.item.price}.`
          }
          ogTitle={`${selectedModalEntry.item.name} | Themed Vault`}
          ogDescription={
            cleanCustomerFacingText(selectedModalEntry.item.subtitle || selectedModalEntry.item.description) ||
            `Limited seasonal edition — $${selectedModalEntry.item.price}.`
          }
          ogImage={selectedModalEntry.product.thumbnail_url}
          canonical={selectedModalEntry.canonicalUrl}
        />
      )}
      {/* 1. Immersive Atmospheric Hero Banner */}
      <div className="relative overflow-hidden bg-slate-950 border-b border-white/10">
        {/* Background Image with Ambient Overlay */}
        <div 
          className="absolute inset-0 bg-cover bg-center opacity-35 blur-[0.5px] scale-105 transition-all duration-700"
          style={{ backgroundImage: `url(${getOptimizedHighResImage(currentTheme?.bannerImageUrl, 'banner')})` }}
        />
        <div 
          className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/90 to-stone-900"
        />

        {/* Ambient Glow Orbs based on Theme Accent Color */}
        <div 
          className="absolute -top-24 -left-24 w-96 h-96 rounded-full blur-3xl opacity-20 pointer-events-none"
          style={{ backgroundColor: currentTheme?.accentColor || '#EA580C' }}
        />
        <div 
          className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full blur-3xl opacity-20 pointer-events-none"
          style={{ backgroundColor: currentTheme?.secondaryColor || '#7C3AED' }}
        />

        <div className="relative w-full max-w-full px-4 sm:px-6 lg:px-8 2xl:px-10 pt-24 pb-16 z-10">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-3xl space-y-4">
              {/* Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-black uppercase tracking-widest border shadow-lg backdrop-blur-md"
                style={{ 
                  backgroundColor: `${currentTheme?.accentColor || '#EA580C'}25`,
                  borderColor: `${currentTheme?.accentColor || '#EA580C'}60`,
                  color: '#FFF'
                }}
              >
                <Sparkles size={14} className="animate-spin-slow" />
                <span>{currentTheme?.badgeText || 'Seasonal Exclusive Vault'}</span>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
              </div>

              {/* Title */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-heading font-black text-white tracking-tight leading-tight">
                {selectedThemeId === 'all' ? 'Seasonal & Holiday Themed Drops' : currentTheme?.name}
              </h1>

              {/* Tagline & Description */}
              <p className="text-base sm:text-lg text-stone-300 leading-relaxed font-sans">
                {currentTheme?.tagline || 'Limited-edition gear crafted for festive holidays and special guild occasions.'}
              </p>
              <p className="text-xs sm:text-sm text-stone-400 leading-relaxed max-w-2xl">
                {currentTheme?.description}
              </p>

              {/* Perks Row */}
              <div className="flex flex-wrap items-center gap-4 pt-2 text-xs font-medium text-stone-300">
                <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl">
                  <Flame size={14} className="text-amber-400" />
                  <span>+50 Bonus <strong>Forge Embers</strong> per item</span>
                </div>
                <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl">
                  <ShieldCheck size={14} className="text-emerald-400" />
                  <span>Direct Artisan Workshop Quality</span>
                </div>
                <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl">
                  <Gift size={14} className="text-cyan-400" />
                  <span>Limited Seasonal Vault Run</span>
                </div>
              </div>
            </div>

            {/* Promo Voucher Box */}
            {isEventPromoVisible && currentTheme && (
              <div className="bg-gradient-to-br from-white/10 to-white/5 border border-white/15 rounded-3xl p-6 backdrop-blur-md shadow-2xl space-y-4 max-w-md w-full shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-amber-400 font-bold">
                    Holiday Event Discount
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-red-500/20 text-red-300 border border-red-500/30 text-[10px] font-black">
                      SAVE {currentTheme.discountPercent || 20}%
                    </span>
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={togglingPromo}
                        onClick={() => handleToggleEventPromo(false)}
                        title="Remove Event Promo from this Themed Vault view"
                        className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-red-500/30 text-stone-300 hover:text-white border border-white/15 hover:border-red-400/40 text-[10px] font-bold transition-colors cursor-pointer flex items-center gap-1"
                      >
                        <EyeOff size={11} />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-black text-white">Event Promo Code</h3>
                  <p className="text-xs text-stone-400 mt-0.5">Apply at checkout for festive savings on all themed gear.</p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-black/40 border border-amber-400/40 rounded-2xl px-4 py-3 flex items-center justify-between font-mono font-black text-amber-300 text-base tracking-wider shadow-inner">
                    <span>{currentTheme.discountCode}</span>
                    <Tag size={16} className="text-amber-400" />
                  </div>
                  <button
                    onClick={() => handleCopyCoupon(currentTheme.discountCode!)}
                    className="px-4 py-3 bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-black text-xs uppercase tracking-wider rounded-2xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 shadow-lg"
                  >
                    {copiedCoupon === currentTheme.discountCode ? (
                      <>
                        <Check size={14} />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                {(currentTheme.startDate || currentTheme.endDate) && (
                  <div className="flex items-center gap-1.5 text-[11px] text-stone-300 pt-1 font-mono">
                    <Calendar size={13} className="text-amber-400 shrink-0" />
                    <span>
                      {currentTheme.startDate && currentTheme.endDate
                        ? `Event Window: ${new Date(currentTheme.startDate + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${new Date(currentTheme.endDate + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
                        : currentTheme.startDate
                        ? `Starts: ${new Date(currentTheme.startDate + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
                        : `Active until ${new Date(currentTheme.endDate! + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. Theme Switcher Tabs or Single Upcoming Focus Indicator */}
          <div className="pt-12">
            {isUpcomingOnlyMode ? (
              <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-white/5 border border-white/10 text-stone-300 text-xs font-bold">
                <Gift size={15} className="text-amber-400" />
                <span>Upcoming Seasonal Drop:</span>
                <span className="px-2.5 py-0.5 rounded-lg text-white font-black" style={{ backgroundColor: currentTheme?.accentColor || '#EA580C' }}>
                  {currentTheme?.badgeText || currentTheme?.name}
                </span>
                <span className="text-[11px] text-stone-400 font-mono">({allThemedProducts.length} items available)</span>
              </div>
            ) : (
              <>
                <div className="text-[11px] font-black uppercase font-mono tracking-widest text-stone-400 mb-3 flex items-center gap-2">
                  <Layers size={14} />
                  <span>Select Holiday & Theme Collection:</span>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                  <button
                    onClick={() => setSelectedThemeId('all')}
                    className={cn(
                      "px-5 py-2.5 rounded-full text-xs font-black transition-all cursor-pointer shrink-0 border",
                      selectedThemeId === 'all'
                        ? "bg-white text-slate-950 border-white shadow-lg scale-105"
                        : "bg-white/5 hover:bg-white/10 text-stone-300 border-white/10"
                    )}
                  >
                    ✨ All Themed Drops ({allThemedProducts.length})
                  </button>

                  {themes.map(t => {
                    const isSelected = selectedThemeId === t.id;
                    const count = t.standaloneProducts?.length || 0;
                    return (
                      <button
                        key={t.id}
                        onClick={() => setSelectedThemeId(t.id)}
                        className={cn(
                          "px-5 py-2.5 rounded-full text-xs font-black transition-all cursor-pointer shrink-0 border flex items-center gap-2",
                          isSelected
                            ? "text-white shadow-xl scale-105"
                            : "bg-white/5 hover:bg-white/10 text-stone-300 border-white/10"
                        )}
                        style={isSelected ? {
                          backgroundColor: t.accentColor,
                          borderColor: t.accentColor,
                          boxShadow: `0 10px 25px -5px ${t.accentColor}50`
                        } : {}}
                      >
                        <span>{t.badgeText || t.name}</span>
                        <span className={cn(
                          "text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold",
                          isSelected ? "bg-black/30 text-white" : "bg-white/10 text-stone-400"
                        )}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Admin Notice Bar */}
      {isAdmin && (
        <div className="w-full bg-amber-500/10 border-b border-amber-500/30 px-4 sm:px-6 lg:px-8 2xl:px-10 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-amber-300">
            <div className="flex items-center gap-2">
              <ShieldCheck size={16} className="text-amber-400 shrink-0" />
              <span><strong>Themed Vault Admin Mode:</strong> You can adjust the pricing on any item directly by clicking <strong>"Adjust Price"</strong> on the item cards below. All updates apply live to the Vault and checkout.</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {currentTheme && (
                <button
                  type="button"
                  disabled={togglingPromo}
                  onClick={() => handleToggleEventPromo(!isEventPromoVisible)}
                  className={cn(
                    "px-3 py-1 rounded-full border text-[10px] font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5",
                    isEventPromoVisible
                      ? "bg-amber-500/20 hover:bg-red-500/20 text-amber-200 hover:text-red-200 border-amber-500/40 hover:border-red-400/40"
                      : "bg-stone-800/80 hover:bg-emerald-500/20 text-stone-300 hover:text-emerald-200 border-stone-600 hover:border-emerald-400/40"
                  )}
                  title={isEventPromoVisible ? "Click to remove the Event Promo card from this collection" : "Click to show the Event Promo card on this collection"}
                >
                  {togglingPromo ? (
                    <Loader2 size={11} className="animate-spin" />
                  ) : isEventPromoVisible ? (
                    <EyeOff size={11} />
                  ) : (
                    <Eye size={11} />
                  )}
                  <span>{isEventPromoVisible ? 'Remove Event Promo' : 'Show Event Promo'}</span>
                </button>
              )}
              <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-200 border border-amber-500/40 text-[10px] font-mono font-bold uppercase tracking-wider">
                ⚡ Live Price Editor Active
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Notice banner if a shared/bookmarked seasonal item URL is no longer in the vault */}
      {missingItemNotice && (
        <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 2xl:px-10 pt-6">
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <AlertCircle size={15} className="text-amber-400 shrink-0" />
              <span>That seasonal vault listing is no longer available or has moved. Browse our active drops below.</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setMissingItemNotice(false);
                handleCloseItem();
              }}
              className="p-1 rounded-lg hover:bg-white/10 text-amber-300 hover:text-white cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* 3. Controls & Filter Bar */}
      <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 2xl:px-10 py-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 pb-6 border-b border-white/10">
          {/* Search bar */}
          <div className="relative w-full md:w-80">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              placeholder="Search themed items..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full bg-stone-800/80 border border-white/10 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-stone-500 outline-none focus:border-amber-500 transition-all font-sans"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-white"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Department / Category Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0 scrollbar-none">
            {availableCategories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 border",
                  selectedCategory === cat
                    ? "bg-amber-500 text-slate-950 border-amber-500 shadow-md font-black"
                    : "bg-stone-800/50 hover:bg-stone-800 text-stone-400 border-white/5"
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
            <ArrowUpDown size={14} className="text-stone-400" />
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as any)}
              className="bg-stone-800 border border-white/10 text-stone-300 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:border-amber-500 cursor-pointer"
            >
              <option value="featured">Featured First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name">Name (A-Z)</option>
            </select>
          </div>
        </div>

        {/* 4. Product Showcase Grid */}
        <div className="pt-8">
          {filteredProducts.length === 0 ? (
            <div className="bg-stone-800/40 border border-white/10 rounded-3xl p-16 text-center max-w-xl mx-auto space-y-4">
              <Sparkles size={36} className="text-amber-400 mx-auto opacity-60" />
              <h3 className="text-xl font-heading font-black text-white">No Themed Items Found</h3>
              <p className="text-xs text-stone-400">
                {searchQuery || selectedCategory !== 'All'
                  ? 'No items match your filter criteria for this category. Try adjusting your search query or filters.'
                  : 'This seasonal collection does not have any items published yet.'}
              </p>
              {(searchQuery || selectedCategory !== 'All' || !isUpcomingOnlyMode) ? (
                <button
                  onClick={() => { setSelectedCategory('All'); setSearchQuery(''); if (!isUpcomingOnlyMode) setSelectedThemeId('all'); }}
                  className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl shadow cursor-pointer transition-all inline-flex items-center gap-2"
                >
                  <RefreshCw size={14} />
                  <span>Reset Filters</span>
                </button>
              ) : onNavigateToShop ? (
                <button
                  onClick={onNavigateToShop}
                  className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl shadow cursor-pointer transition-all inline-flex items-center gap-2"
                >
                  <ArrowLeft size={14} />
                  <span>Return to Armory Catalog</span>
                </button>
              ) : null}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredProducts.map(({ item, theme }) => {
                const itemVariants = getResolvedItemVariants(item, catalogProducts);
                const product = convertThemedItemToProduct({ ...item, variants: itemVariants }, theme, catalogProducts);
                const isWishlisted = wishlist.includes(String(item.id)) || wishlist.includes(Number(item.id));
                const isAdded = addedAnimationId === item.id;

                // Color and Size breakdown
                const availableColors = getDistinctColors(itemVariants);
                const chosenColor = selectedColors[item.id] || availableColors[0] || '';
                const availableSizes = getDistinctSizes(itemVariants, chosenColor);
                const chosenSize = selectedSizes[item.id] || availableSizes[0] || '';

                const chosenVariant = selectedVariants[item.id] || 
                  findMatchingVariant(itemVariants, chosenColor, chosenSize) || 
                  itemVariants?.[0];

                const syncId = item.printfulSyncProductId || 
                  (typeof item.id === 'string' ? item.id.match(/pod-(?:printful|pf|gelato|printify)-([a-zA-Z0-9_-]+)/)?.[1] : null) || 
                  (typeof item.id === 'number' || !isNaN(Number(item.id)) ? String(item.id) : null) ||
                  item.id;

                const catMatch = catalogProducts.find(cp => 
                  (syncId && (String(cp.id) === String(syncId) || String((cp as any).printfulSyncProductId) === String(syncId))) ||
                  String(cp.id) === String(item.id) ||
                  (cp.name && item.name && cp.name.toLowerCase().trim() === item.name.toLowerCase().trim())
                );

                // Priority for user's selected/custom photo
                const customImageData = 
                  (syncId ? getCustomProductImages(syncId) : null) || 
                  getCustomProductImages(item.id) ||
                  (catMatch ? getCustomProductImages(catMatch.id) : null);

                const hasCustomPhoto = customImageData && customImageData.customImages && customImageData.customImages.length > 0;
                const effectiveCustomPhoto = hasCustomPhoto 
                  ? (customImageData.primaryImageUrl || customImageData.customImages[0])
                  : ((item.customImageUrl && !item.customImageUrl.includes('amazonaws.com'))
                      ? item.customImageUrl 
                      : (item.images && item.images.length > 0 && !item.images[0].includes('amazonaws.com') ? item.images[0] : null) || null);

                // Check if user has explicitly selected a color
                const isColorExplicitlySelected = Boolean(selectedColors[item.id]);

                // Determine display image:
                let currentImage = '';
                const isItemThumbValid = item.thumbnail_url && !item.thumbnail_url.includes('amazonaws.com');
                const isChosenVariantImgValid = chosenVariant?.image_url && chosenVariant.image_url.startsWith('http') && !chosenVariant.image_url.includes('amazonaws.com');

                if (isColorExplicitlySelected && isChosenVariantImgValid && !customImageData?.hideStockImages) {
                  currentImage = chosenVariant.image_url;
                } else if (effectiveCustomPhoto) {
                  currentImage = effectiveCustomPhoto;
                } else if (isItemThumbValid) {
                  currentImage = getOptimizedHighResImage(item.thumbnail_url, 'thumbnail');
                } else if (isChosenVariantImgValid) {
                  currentImage = chosenVariant.image_url;
                } else if (itemVariants?.find(v => v.image_url && !v.image_url.includes('amazonaws.com'))?.image_url) {
                  currentImage = itemVariants.find(v => v.image_url && !v.image_url.includes('amazonaws.com'))!.image_url!;
                } else if (catMatch?.thumbnail_url && !catMatch.thumbnail_url.includes('amazonaws.com')) {
                  currentImage = getOptimizedHighResImage(catMatch.thumbnail_url, 'thumbnail');
                } else {
                  currentImage = getOptimizedHighResImage(undefined, 'thumbnail');
                }

                const itemPath = getThemedItemPath(item, theme);
                const isLinkCopied = copiedItemLinkId === String(item.id);
                const handleItemLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                    e.preventDefault();
                    handleOpenItem(item, theme);
                  }
                };

                return (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="group bg-stone-800/80 hover:bg-stone-800 border border-white/10 hover:border-white/25 rounded-3xl p-4 flex flex-col justify-between transition-all duration-300 hover:shadow-2xl hover:-translate-y-1 relative"
                  >
                    {/* Top image and badges */}
                    <div>
                      <div className="relative aspect-square rounded-2xl overflow-hidden bg-stone-900 border border-white/10 mb-4 cursor-pointer group/img">
                        <a
                          href={itemPath}
                          onClick={handleItemLinkClick}
                          className="block w-full h-full"
                          aria-label={`View ${item.name}`}
                        >
                          <img
                            src={currentImage}
                            alt={item.name}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 brightness-105"
                            onError={(e) => {
                              const target = e.currentTarget as HTMLImageElement;
                              const fallbackUrl = (effectiveCustomPhoto && target.src !== effectiveCustomPhoto)
                                ? effectiveCustomPhoto
                                : 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop';
                              if (target.src !== fallbackUrl) {
                                target.src = fallbackUrl;
                              }
                            }}
                          />
                        </a>

                        {/* Add/Change Photo Button directly on Vault Product Image */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setManagingImageProduct({ item, theme });
                          }}
                          className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-xl bg-black/85 hover:bg-amber-500 hover:text-slate-950 text-white text-[10px] font-bold border border-white/20 backdrop-blur-md flex items-center gap-1.5 shadow-lg transition-all cursor-pointer z-10 hover:scale-105 active:scale-95"
                          title="Add your own custom photos for this item in Themed Vault"
                        >
                          <Camera size={12} />
                          <span>{hasCustomPhoto || item.customImageUrl ? 'Change Photo' : 'Add Photo'}</span>
                        </button>

                        {/* Theme accent watermark / badge */}
                        <div className="absolute top-3 left-3 flex flex-col gap-1.5 items-start">
                          {item.badge && (
                            <span 
                              className="px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider text-white shadow-md backdrop-blur-md border border-white/20"
                              style={{ backgroundColor: theme.accentColor }}
                            >
                              {item.badge}
                            </span>
                          )}
                          {item.isExclusive && (
                            <span className="px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider bg-black/70 text-amber-300 border border-amber-400/30 backdrop-blur-md">
                              Vault Exclusive
                            </span>
                          )}
                          <div className="flex items-center gap-1">
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenPriceAdjust(item, theme);
                                }}
                                className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px] shadow-md flex items-center gap-1 transition-all cursor-pointer border border-amber-300"
                                title="Admin: Adjust Price & Details"
                              >
                                <Edit2 size={11} />
                                <span>Price</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setManagingImageProduct({ item, theme });
                              }}
                              className="px-2 py-1 rounded-lg bg-stone-900/90 hover:bg-amber-500 hover:text-slate-950 text-stone-200 font-bold text-[10px] shadow-md flex items-center gap-1 transition-all cursor-pointer border border-white/20 backdrop-blur-md"
                              title="Add or customize photos for this Vault item"
                            >
                              <Camera size={11} />
                              <span>Photo</span>
                            </button>
                          </div>
                        </div>

                        {/* Top-right action buttons: Copy Unique Link + Wishlist */}
                        <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
                          <button
                            type="button"
                            onClick={(e) => handleCopyItemUrl(item, theme, e)}
                            className={cn(
                              "w-8 h-8 rounded-full backdrop-blur-md border flex items-center justify-center transition-all cursor-pointer",
                              isLinkCopied
                                ? "bg-emerald-500 text-white border-emerald-400 shadow-lg"
                                : "bg-black/60 hover:bg-black/80 text-white border-white/15"
                            )}
                            title={isLinkCopied ? "Direct Link Copied!" : `Copy direct link (${itemPath})`}
                            aria-label={`Copy direct link for ${item.name}`}
                          >
                            {isLinkCopied ? <Check size={14} /> : <Link2 size={14} />}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleWishlist(item.id);
                            }}
                            className="w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/15 flex items-center justify-center text-white transition-all cursor-pointer"
                            title="Save to Wishlist"
                          >
                            <Heart
                              size={14}
                              className={cn(
                                isWishlisted ? "fill-red-500 text-red-500" : "text-white"
                              )}
                            />
                          </button>
                        </div>

                        {/* Quick Ember Bonus Pill */}
                        {item.emberBonus && (
                          <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/80 backdrop-blur-md border border-amber-400/30 text-[10px] font-bold text-amber-300 flex items-center gap-1">
                            <Flame size={11} className="text-amber-400" />
                            <span>+{item.emberBonus} Embers</span>
                          </div>
                        )}
                      </div>

                      {/* Product details */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-stone-400 font-mono">
                          <span>{item.category}</span>
                          <span className="text-amber-400 font-bold">{theme.name.split('&')[0]}</span>
                        </div>

                        <h3 className="text-base font-heading font-black text-white hover:text-amber-400 transition-colors line-clamp-1">
                          <a
                            href={itemPath}
                            onClick={handleItemLinkClick}
                            className="block focus:outline-none focus:underline"
                          >
                            {item.name}
                          </a>
                        </h3>

                        {cleanCustomerFacingText(item.subtitle) && (
                          <p className="text-xs text-stone-400 line-clamp-2 leading-relaxed">
                            {cleanCustomerFacingText(item.subtitle)}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Bottom row: Color selector, Size selector & Add to Cart */}
                    <div className="pt-4 space-y-3">
                      {/* Color Selector if colors exist */}
                      {availableColors.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-mono">
                            <span className="text-stone-400 font-medium">Color ({availableColors.length}):</span>
                            <span className="text-amber-400 font-bold">{chosenColor || 'Default'}</span>
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {availableColors.map(col => {
                              const isColSel = chosenColor.toLowerCase() === col.toLowerCase();
                              const hex = getColorHex(col);
                              return (
                                <button
                                  key={col}
                                  type="button"
                                  title={col}
                                  onClick={() => {
                                    const nextSizes = getDistinctSizes(itemVariants, col);
                                    const nextSize = nextSizes.includes(chosenSize) ? chosenSize : (nextSizes[0] || 'Standard');
                                    const matched = findMatchingVariant(itemVariants, col, nextSize);
                                    setSelectedColors(prev => ({ ...prev, [item.id]: col }));
                                    setSelectedSizes(prev => ({ ...prev, [item.id]: nextSize }));
                                    if (matched) {
                                      setSelectedVariants(prev => ({ ...prev, [item.id]: matched }));
                                    }
                                  }}
                                  className={cn(
                                    "flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-medium border transition-all cursor-pointer whitespace-nowrap shadow-sm",
                                    isColSel
                                      ? "bg-amber-400/25 text-amber-300 border-amber-400 ring-1 ring-amber-400/50 shadow-md font-bold"
                                      : "bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-white border-stone-700 hover:border-stone-500"
                                  )}
                                >
                                  <span 
                                    className={cn(
                                      "w-3 h-3 rounded-full border border-black/50 dark:border-white/20 inline-block shadow-inner shrink-0 transition-transform",
                                      isColSel ? "scale-110 ring-1 ring-white/60" : ""
                                    )} 
                                    style={{ backgroundColor: hex }}
                                  />
                                  <span>{col}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Size Selector if sizes exist */}
                      {availableSizes.length > 0 && (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] text-stone-400 font-mono">
                            <span>Size ({availableSizes.length}):</span>
                            <span className="text-amber-400 font-bold">{chosenSize || 'Standard'}</span>
                          </div>
                          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                            {availableSizes.map(sz => {
                              const isSzSel = chosenSize.toLowerCase() === sz.toLowerCase();
                              return (
                                <button
                                  key={sz}
                                  type="button"
                                  onClick={() => {
                                    const matched = findMatchingVariant(itemVariants, chosenColor, sz);
                                    setSelectedSizes(prev => ({ ...prev, [item.id]: sz }));
                                    if (matched) {
                                      setSelectedVariants(prev => ({ ...prev, [item.id]: matched }));
                                    }
                                  }}
                                  className={cn(
                                    "px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer shrink-0 font-mono",
                                    isSzSel
                                      ? "bg-amber-400 text-stone-950 border-amber-400 font-black shadow-sm scale-105"
                                      : "bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white border-stone-700 hover:border-stone-500"
                                  )}
                                >
                                  {sz}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Pricing and Add to Cart */}
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                        <div>
                          <div className="flex items-baseline gap-1.5 flex-wrap">
                            <span className="text-lg font-black text-white font-mono">
                              ${chosenVariant?.price || item.price}
                            </span>
                            {item.originalPrice && (
                              <span className="text-xs text-stone-500 line-through font-mono">
                                ${item.originalPrice}
                              </span>
                            )}
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenPriceAdjust(item, theme);
                                }}
                                className="ml-1 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 hover:bg-amber-500 hover:text-slate-950 text-[10px] font-bold transition-colors cursor-pointer border border-amber-400/40 inline-flex items-center gap-0.5"
                                title="Adjust Price"
                              >
                                <DollarSign size={10} />
                                <span>Edit</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <button
                          onClick={() => handleDirectAddToCart(item, theme)}
                          className={cn(
                            "px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 shadow-lg",
                            isAdded
                              ? "bg-emerald-500 text-white scale-95"
                              : "bg-amber-500 hover:bg-amber-400 text-slate-950 active:scale-95"
                          )}
                        >
                          {isAdded ? (
                            <>
                              <Check size={14} />
                              <span>Added!</span>
                            </>
                          ) : (
                            <>
                              <ShoppingBag size={14} />
                              <span>Add to Bag</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* 5. Bottom Navigation / Standard Catalog Link */}
        <div className="mt-20 pt-10 border-t border-white/10 text-center space-y-4">
          <h4 className="text-sm font-black uppercase font-mono tracking-widest text-stone-400">
            Looking for evergreen everyday gear?
          </h4>
          <p className="text-xs text-stone-400 max-w-md mx-auto">
            Our main guild store features hundreds of all-season apparel, adventurer accessories, and baby halfling outfits.
          </p>
          {onNavigateToShop && (
            <button
              onClick={onNavigateToShop}
              className="px-6 py-3 bg-stone-800 hover:bg-stone-700 text-white font-bold text-xs rounded-2xl border border-white/15 transition-all cursor-pointer inline-flex items-center gap-2"
            >
              <span>Explore Main Shop Catalog</span>
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Dedicated Themed Product Detail Modal */}
      <AnimatePresence>
        {selectedModalEntry && (() => {
          const { item: mItem, theme: mTheme, product: mProduct, itemPath: mItemPath } = selectedModalEntry;
          const mColors = getDistinctColors(mProduct.variants);
          const mChosenColor = selectedColors[mItem.id] || mColors[0] || '';
          const mSizes = getDistinctSizes(mProduct.variants, mChosenColor);
          const mChosenSize = selectedSizes[mItem.id] || mSizes[0] || '';
          const mChosenVariant = selectedVariants[mItem.id] || 
            findMatchingVariant(mProduct.variants, mChosenColor, mChosenSize) || 
            mProduct.variants?.[0];
          const isModalLinkCopied = copiedItemLinkId === String(mItem.id);

          const mIsColorExplicit = Boolean(selectedColors[mItem.id]);
          const mImage = (mIsColorExplicit && mChosenVariant?.image_url && mChosenVariant.image_url.startsWith('http') && !mChosenVariant.image_url.includes('amazonaws.com'))
            ? mChosenVariant.image_url
            : mProduct.thumbnail_url;

          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto"
              onClick={() => handleCloseItem()}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-stone-900 border border-white/20 rounded-3xl max-w-2xl w-full p-6 sm:p-8 text-stone-100 shadow-2xl space-y-6 relative overflow-hidden my-8 text-left"
              >
                {/* Top-right Controls: Copy Direct Link + Close */}
                <div className="absolute top-4 right-4 flex items-center gap-2 z-10">
                  <button
                    type="button"
                    onClick={(e) => handleCopyItemUrl(mItem, mTheme, e)}
                    className={cn(
                      "px-3 py-2 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border",
                      isModalLinkCopied
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/50"
                        : "bg-white/10 hover:bg-white/20 text-stone-200 border-white/15"
                    )}
                    title={`Copy direct link (${mItemPath})`}
                  >
                    {isModalLinkCopied ? <Check size={14} /> : <Link2 size={14} />}
                    <span>{isModalLinkCopied ? 'Link Copied' : 'Copy Link'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCloseItem()}
                    className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer"
                    aria-label="Close item details"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-start">
                  {/* Image */}
                  <div className="relative aspect-square rounded-2xl overflow-hidden bg-stone-950 border border-white/10">
                    <img
                      src={mImage}
                      alt={mItem.name}
                      className="w-full h-full object-cover"
                    />
                    {mItem.badge && (
                      <span className="absolute top-3 left-3 px-3 py-1 rounded-lg text-xs font-black uppercase tracking-wider bg-amber-500 text-slate-950 shadow-md">
                        {mItem.badge}
                      </span>
                    )}
                  </div>

                  {/* Info & Options */}
                  <div className="space-y-4">
                    <div className="space-y-1 pr-20 sm:pr-0">
                      <span className="text-[11px] font-mono uppercase tracking-widest text-amber-400 font-bold">
                        {mItem.category || 'Themed Drop'} • {mTheme.name.split('&')[0]}
                      </span>
                      <h3 className="text-2xl font-heading font-black text-white leading-tight">
                        {mItem.name}
                      </h3>
                    </div>

                    {/* Price */}
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-black text-amber-400 font-mono">
                        ${mChosenVariant?.price || mItem.price}
                      </span>
                      {mItem.originalPrice && (
                        <span className="text-sm text-stone-500 line-through font-mono">
                          ${mItem.originalPrice}
                        </span>
                      )}
                    </div>

                    {mItem.description && containsHtmlTags(mItem.description) ? (
                      <div
                        className="text-xs text-stone-300 leading-relaxed html-description-box"
                        dangerouslySetInnerHTML={{
                          __html: formatProductDescriptionHtml(
                            mItem.description
                              .replace(/(?:Gelato|Printful|Printify|Workshop\s+Studio)\s+Premium\s+Sync\s*•?\s*/gi, '')
                              .replace(/powered\s+directly\s+by\s+(?:Gelato|Printful|Printify|Workshop\s+Studio|POD)\.?/gi, 'crafted with premium quality materials.')
                              .replace(/\b(?:Gelato|Printful|Printify|Workshop\s+Studio)\b/gi, 'Vault Edition')
                          )
                        }}
                      />
                    ) : (
                      <p className="text-xs text-stone-300 leading-relaxed whitespace-pre-line">
                        {cleanCustomerFacingText(mItem.description) || 'Crafted with premium soft-touch fabric and high-density vibrant print techniques.'}
                      </p>
                    )}

                    {/* Bonus Embers callout */}
                    <div className="p-3 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 text-stone-300 font-medium">
                        <Flame size={15} className="text-amber-400" />
                        <span>Earn Loyalty Rewards:</span>
                      </div>
                      <span className="font-mono font-black text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-md border border-amber-500/30">
                        +{mItem.emberBonus || 50} Forge Embers
                      </span>
                    </div>

                    {/* Color Swatches */}
                    {mColors.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-stone-400 font-bold">
                          <span>Select Color:</span>
                          <span className="text-amber-400">{mChosenColor || 'Default'}</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {mColors.map(col => {
                            const isColSel = mChosenColor.toLowerCase() === col.toLowerCase();
                            const hex = getColorHex(col);
                            return (
                              <button
                                key={col}
                                type="button"
                                onClick={() => {
                                  const nextSizes = getDistinctSizes(mProduct.variants, col);
                                  const nextSize = nextSizes.includes(mChosenSize) ? mChosenSize : (nextSizes[0] || 'Standard');
                                  const matched = findMatchingVariant(mProduct.variants, col, nextSize);
                                  setSelectedColors(prev => ({ ...prev, [mItem.id]: col }));
                                  setSelectedSizes(prev => ({ ...prev, [mItem.id]: nextSize }));
                                  if (matched) {
                                    setSelectedVariants(prev => ({ ...prev, [mItem.id]: matched }));
                                  }
                                }}
                                className={cn(
                                  "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer font-mono shadow-sm",
                                  isColSel
                                    ? "bg-amber-400/25 text-amber-300 border-amber-400 ring-1 ring-amber-400/50 shadow-md"
                                    : "bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-white border-stone-700 hover:border-stone-500"
                                )}
                              >
                                <span 
                                  className={cn(
                                    "w-3.5 h-3.5 rounded-full border border-black/50 dark:border-white/20 inline-block shrink-0 shadow-inner transition-transform",
                                    isColSel ? "scale-110 ring-1 ring-white/60" : ""
                                  )}
                                  style={{ backgroundColor: hex }}
                                />
                                <span>{col}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Size Selector */}
                    {mSizes.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-stone-400 font-bold">
                          <span>Select Sizing:</span>
                          <span className="text-amber-400">{mChosenSize || 'Standard'}</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {mSizes.map(sz => {
                            const isSzSel = mChosenSize.toLowerCase() === sz.toLowerCase();
                            return (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => {
                                  const matched = findMatchingVariant(mProduct.variants, mChosenColor, sz);
                                  setSelectedSizes(prev => ({ ...prev, [mItem.id]: sz }));
                                  if (matched) {
                                    setSelectedVariants(prev => ({ ...prev, [mItem.id]: matched }));
                                  }
                                }}
                                className={cn(
                                  "px-3 py-1.5 rounded-xl text-xs font-bold font-mono border transition-all cursor-pointer",
                                  isSzSel 
                                    ? "bg-amber-400 text-stone-950 border-amber-400 font-black shadow-sm" 
                                    : "bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white border-stone-700 hover:border-stone-500"
                                )}
                              >
                                {sz}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Add to Cart button */}
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          onAddToCart(mProduct, mChosenVariant);
                          handleCloseItem();
                        }}
                        className="w-full py-3.5 bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-black text-xs uppercase tracking-wider rounded-2xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg"
                      >
                        <ShoppingBag size={16} />
                        <span>Add to Loot Bag</span>
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          );
        })()}

        {/* Admin Price Adjustment Modal */}
        {adjustingPriceItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-stone-900 border border-white/20 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5 text-white text-left"
            >
              <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <img 
                    src={adjustingPriceItem.item.thumbnail_url} 
                    alt={adjustingPriceItem.item.name} 
                    className="w-14 h-14 rounded-2xl object-cover border border-white/20 bg-stone-950 shrink-0" 
                  />
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono font-black uppercase text-amber-400 tracking-wider">
                      Adjust Vault Item Price
                    </span>
                    <h3 className="text-sm font-heading font-black text-white truncate max-w-[240px]">
                      {adjustingPriceItem.item.name}
                    </h3>
                    <p className="text-[11px] text-stone-400">
                      {adjustingPriceItem.theme.name} • {adjustingPriceItem.item.category}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setAdjustingPriceItem(null)}
                  className="p-1.5 hover:bg-white/10 rounded-xl text-stone-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-stone-300 mb-1.5 flex items-center justify-between">
                    <span>Sale Price ($ USD) *</span>
                    <span className="text-[10px] text-amber-400 font-normal">Active display & checkout price</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 font-mono font-bold">$</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0.99"
                      value={priceEditVal}
                      onChange={(e) => setPriceEditVal(e.target.value)}
                      placeholder="24.99"
                      className="w-full pl-8 pr-4 py-2.5 bg-stone-800 border border-white/20 focus:border-amber-400 rounded-xl text-sm font-mono font-bold text-white outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-stone-300 mb-1.5 flex items-center justify-between">
                    <span>Original Strike-through Price ($ USD)</span>
                    <span className="text-[10px] text-stone-400 font-normal">Optional compare-at price</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 font-mono font-bold">$</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={origPriceEditVal}
                      onChange={(e) => setOrigPriceEditVal(e.target.value)}
                      placeholder="29.99"
                      className="w-full pl-8 pr-4 py-2.5 bg-stone-800 border border-white/20 focus:border-amber-400 rounded-xl text-sm font-mono font-bold text-white outline-none"
                    />
                  </div>
                </div>

                {/* Quick Price Buttons */}
                <div>
                  <span className="block text-[10px] font-mono font-bold uppercase tracking-wider text-stone-400 mb-1.5">
                    Quick Price Presets
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {['17.99', '19.99', '24.99', '27.99', '29.99', '34.99', '39.99', '44.99'].map(pr => (
                      <button
                        key={pr}
                        type="button"
                        onClick={() => {
                          const num = parseFloat(pr);
                          setPriceEditVal(pr);
                          setOrigPriceEditVal((num * 1.2).toFixed(2));
                        }}
                        className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-400 hover:text-slate-950 text-xs font-mono font-bold text-stone-300 transition-colors border border-white/10 cursor-pointer"
                      >
                        ${pr}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Discounts */}
                {parseFloat(origPriceEditVal || priceEditVal) > 0 && (
                  <div>
                    <span className="block text-[10px] font-mono font-bold uppercase tracking-wider text-stone-400 mb-1.5">
                      Apply Percentage Discount
                    </span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[10, 15, 20, 25].map(pct => {
                        const base = parseFloat(origPriceEditVal || priceEditVal);
                        const discounted = (base * (1 - pct / 100)).toFixed(2);
                        return (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => {
                              if (!origPriceEditVal) setOrigPriceEditVal(priceEditVal);
                              setPriceEditVal(discounted);
                            }}
                            className="py-1.5 px-2 bg-stone-800 hover:bg-amber-500/20 hover:text-amber-300 border border-white/10 rounded-lg text-xs font-mono font-bold text-center cursor-pointer transition-colors"
                          >
                            -{pct}% (${discounted})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {priceSaveFeedback && (
                  <div className={cn(
                    "p-3 rounded-xl text-xs font-bold flex items-center gap-2",
                    priceSaveFeedback.includes('success') ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" : "bg-red-500/20 text-red-300 border border-red-500/30"
                  )}>
                    <Check size={14} />
                    <span>{priceSaveFeedback}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setAdjustingPriceItem(null)}
                  className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 font-bold text-xs cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingPrice}
                  onClick={handleSaveAdjustedPrice}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 disabled:opacity-50 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer shadow-lg transition-all"
                >
                  {savingPrice ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  <span>Save & Apply Price</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Admin Custom Image Manager Modal */}
        {managingImageProduct && (
          <ProductImageManagerModal
            productId={managingImageProduct.item.printfulSyncProductId || managingImageProduct.item.id}
            productName={managingImageProduct.item.name}
            stockThumbnailUrl={managingImageProduct.item.thumbnail_url}
            stockImages={managingImageProduct.item.variants?.map((v: any) => v.image_url).filter(Boolean) || []}
            isOpen={Boolean(managingImageProduct)}
            onClose={() => setManagingImageProduct(null)}
            onImagesUpdated={async (data) => {
              const { item, theme } = managingImageProduct;
              const syncId = item.printfulSyncProductId || (typeof item.id === 'string' ? item.id.match(/pod-(?:printful|pf|gelato|printify)-([a-zA-Z0-9_-]+)/)?.[1] : null);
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
                if (String(item.id) !== String(data.productId)) {
                  await saveCustomProductImages({
                    productId: item.id,
                    customImages: data.customImages,
                    primaryImageUrl: effectiveThumb,
                    hideStockImages: data.hideStockImages
                  });
                }
              } else {
                if (syncId && String(syncId) !== String(data.productId)) {
                  await deleteCustomProductImages(syncId);
                }
                if (String(item.id) !== String(data.productId)) {
                  await deleteCustomProductImages(item.id);
                }
              }

              // Update the latest seasonal theme's standaloneProducts in Firestore without bloating the theme document
              try {
                const latestTheme = themesRef.current.find(t => t.id === theme.id) || theme;
                const updatedProducts = (latestTheme.standaloneProducts || []).map(p => {
                  if (String(p.id) === String(item.id)) {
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

                const updatedTheme: SeasonalTheme = {
                  ...latestTheme,
                  standaloneProducts: updatedProducts
                };

                await saveSeasonalTheme(updatedTheme);
                setThemes(prev => {
                  const next = prev.map(t => t.id === updatedTheme.id ? updatedTheme : t);
                  themesRef.current = next;
                  return next;
                });
                window.dispatchEvent(new Event('seasonal-theme-updated'));
              } catch (err) {
                console.warn("Notice updating seasonal theme structure:", err);
              }

              setCustomImageVersion(v => v + 1);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
