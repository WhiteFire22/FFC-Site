import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, ShoppingCart, Loader2, Search, Filter, Shield, ChevronDown, Check, X, Heart, Home, ArrowUpDown, SlidersHorizontal, RotateCcw, Tag, Sparkles, ArrowRight, Gift, Flame, Camera, Crown, Key, Lock } from 'lucide-react';
import { Product, ProductVariant, SeasonalTheme, ThemedVaultConfig, SecretLink } from '@/src/types';
import { useFirebase } from './FirebaseProvider';
import ProductModal from './ProductModal';
import Breadcrumb from './Breadcrumb';
import { cn } from '../lib/utils';
import { groupProductsByDesign, inferFabricAndStyle } from '../utils/productGrouping';
import { db, handleFirestoreError, isQuotaExceededError, OperationType } from '../lib/firebase';
import { collection, getDocs } from 'firebase/firestore';
import { getInitialReviews } from '../data/mockReviews';
import HighlightText from './HighlightText';
import { getThemedVaultConfig, getSeasonalThemes, getUpcomingHolidayTheme, DEFAULT_THEMED_VAULT_CONFIG, isProductSeasonalEventItem, isThemeWithinEventWindow } from '../lib/seasonal';
import { getHighResImageUrl, getColorHex } from '../utils/variantUtils';
import { getLocalDisabledProductIds, getLocalHiddenProductIds, subscribeToItemVisibility } from '../lib/catalogVisibility';
import { getEffectiveProductThumbnail, subscribeToCustomProductImages, getCustomProductImages } from '../lib/productCustomImages';
import { subscribeSecretLinks, getUnlockedSessionTokens, isProductSecretItem } from '../lib/secretLinks';
import GiftGuideBundler from './GiftGuideBundler';
import { 
  DEFAULT_PRICING_CONFIG, 
  subscribePricingConfig, 
  getEffectiveProductPrice 
} from '../lib/pricingService';
import { PricingRuleConfig } from '../types';
import { useCurrency } from '../context/CurrencyContext';

interface CatalogProps {
  onAddToCart: (product: Product, variant?: ProductVariant) => void;
  onAddMultipleToCart?: (items: { product: Product; variant?: ProductVariant; quantity?: number }[]) => void;
  products?: Product[];
  curatedProductIds?: (string | number)[];
  curationMode?: 'all' | 'curated';
  unlockedSecretLinks?: SecretLink[];
  isHomePage?: boolean;
  onViewAll?: () => void;
}

export default function Catalog({ 
  onAddToCart, 
  onAddMultipleToCart, 
  products: propProducts,
  curatedProductIds,
  curationMode = 'all',
  unlockedSecretLinks: propUnlockedSecretLinks,
  isHomePage = false,
  onViewAll
}: CatalogProps) {
  const { user, profile, wishlist, toggleWishlist } = useFirebase();
  const { formatCurrency } = useCurrency();
  const [products, setProducts] = useState<Product[]>(propProducts || []);
  const [disabledProductIds, setDisabledProductIds] = useState<string[]>(getLocalDisabledProductIds());
  const [hiddenProductIds, setHiddenProductIds] = useState<string[]>(getLocalHiddenProductIds());
  const [loading, setLoading] = useState(!propProducts || propProducts.length === 0);
  const [selectedProductId, setSelectedProductId] = useState<number | string | null>(null);
  const [selectedVariantParam, setSelectedVariantParam] = useState<string | undefined>(undefined);
  const [pricingConfig, setPricingConfig] = useState<PricingRuleConfig>(DEFAULT_PRICING_CONFIG);
  const [vaultConfig, setVaultConfig] = useState<ThemedVaultConfig>(DEFAULT_THEMED_VAULT_CONFIG);
  const [seasonalThemes, setSeasonalThemes] = useState<SeasonalTheme[]>([]);
  const [upcomingTheme, setUpcomingTheme] = useState<SeasonalTheme | null>(null);
  const [seasonalLoaded, setSeasonalLoaded] = useState(false);
  const [allSecretLinks, setAllSecretLinks] = useState<SecretLink[]>([]);
  const [sessionTokens, setSessionTokens] = useState<string[]>(getUnlockedSessionTokens);

  // Preselected / Curated items determination
  const isCuratedMode = curationMode === 'curated' || Boolean(curatedProductIds && curatedProductIds.length > 0);
  const curatedSet = useMemo(() => {
    return new Set((curatedProductIds || []).map(String).map(s => s.trim()));
  }, [curatedProductIds]);

  useEffect(() => {
    const unsubSecret = subscribeSecretLinks((links) => {
      setAllSecretLinks(links);
    });
    const interval = setInterval(() => {
      setSessionTokens(getUnlockedSessionTokens());
    }, 1500);
    return () => {
      unsubSecret();
      clearInterval(interval);
    };
  }, []);

  const activeSecretLinks = useMemo(() => {
    if (propUnlockedSecretLinks && propUnlockedSecretLinks.length > 0) return propUnlockedSecretLinks;
    const lowerTokens = sessionTokens.map(t => t.toLowerCase());
    return allSecretLinks.filter(l => {
      if (!l || l.isActive === false) return false;
      if (l.expiresAt && new Date(l.expiresAt).getTime() <= Date.now()) return false;
      if (l.maxUses && typeof l.useCount === 'number' && l.useCount >= l.maxUses) return false;
      const tok = (l.token || '').trim().toLowerCase();
      const pass = (l.passcode || '').trim().toLowerCase();
      const id = (l.id || '').trim().toLowerCase();
      return (
        (tok && lowerTokens.includes(tok)) || 
        (pass && lowerTokens.includes(pass)) ||
        (id && lowerTokens.includes(id))
      );
    });
  }, [propUnlockedSecretLinks, allSecretLinks, sessionTokens]);

  const unlockedProductIdsSet = useMemo(() => {
    const s = new Set<string>();
    activeSecretLinks.forEach(link => {
      (link.unlockedProductIds || []).forEach(pid => s.add(String(pid).trim()));
      if (link.targetProductId) s.add(String(link.targetProductId).trim());
    });
    return s;
  }, [activeSecretLinks]);

  useEffect(() => {
    const unsubPricing = subscribePricingConfig((cfg) => {
      setPricingConfig(cfg);
    });
    return () => unsubPricing();
  }, []);
  
  // Search and Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [showFilters, setShowFilters] = useState(false);
  const [combinations, setCombinations] = useState<any[]>([]);

  useEffect(() => {
    let mounted = true;
    const loadSeasonalBannerState = async () => {
      try {
        const [cfg, themes] = await Promise.all([
          getThemedVaultConfig(),
          getSeasonalThemes()
        ]);
        if (!mounted) return;
        const resolvedCfg = cfg || DEFAULT_THEMED_VAULT_CONFIG;
        setVaultConfig(resolvedCfg);
        const resolvedThemes = Array.isArray(themes) ? themes : [];
        setSeasonalThemes(resolvedThemes);
        const upcoming = getUpcomingHolidayTheme(resolvedThemes, resolvedCfg);
        setUpcomingTheme(upcoming || null);
      } catch {
        // Ignore fetch failure; banner remains hidden unless an active theme is confirmed
      } finally {
        if (mounted) setSeasonalLoaded(true);
      }
    };

    loadSeasonalBannerState();

    window.addEventListener('seasonal-theme-updated', loadSeasonalBannerState);
    window.addEventListener('storage', loadSeasonalBannerState);

    const unsubVisibility = subscribeToItemVisibility((disabled, hidden) => {
      setDisabledProductIds(disabled || []);
      setHiddenProductIds(hidden || []);
    });

    const unsubCustomImages = subscribeToCustomProductImages(() => {
      setCustomImagesVersion(v => v + 1);
    });

    return () => {
      mounted = false;
      window.removeEventListener('seasonal-theme-updated', loadSeasonalBannerState);
      window.removeEventListener('storage', loadSeasonalBannerState);
      unsubVisibility();
      unsubCustomImages();
    };
  }, []);

  const [, setCustomImagesVersion] = useState(0);

  useEffect(() => {
    // Parse URL on load for /product/:id/:slug, /products/:slug, or ?product=:id (preserving ?variant=:vid)
    const checkUrlForProduct = () => {
      const searchParams = new URLSearchParams(window.location.search);
      const variantParam = searchParams.get('variant') || undefined;
      setSelectedVariantParam(variantParam);

      const pathParts = window.location.pathname.split('/');
      if ((pathParts[1] === 'product' || pathParts[1] === 'products') && pathParts[2]) {
        const rawSegment = decodeURIComponent(pathParts[2]);
        if (/^\d+$/.test(rawSegment)) {
          setSelectedProductId(parseInt(rawSegment, 10));
          return;
        }
        const targetSlug = rawSegment.toLowerCase();
        const found = (products || propProducts || []).find(p => {
          const s = (p.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
          return s === targetSlug || String(p.id).toLowerCase() === targetSlug;
        });
        if (found) {
          setSelectedProductId(found.id);
          return;
        }
      }
      
      const prodQuery = searchParams.get('product') || searchParams.get('p');
      if (prodQuery) {
        if (/^\d+$/.test(prodQuery)) {
          setSelectedProductId(parseInt(prodQuery, 10));
          return;
        }
        const targetSlug = prodQuery.toLowerCase();
        const found = (products || propProducts || []).find(p => {
          const s = (p.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
          return s === targetSlug || String(p.id).toLowerCase() === targetSlug;
        });
        if (found) {
          setSelectedProductId(found.id);
          return;
        }
      }
    };

    checkUrlForProduct();
    window.addEventListener('popstate', checkUrlForProduct);
    return () => window.removeEventListener('popstate', checkUrlForProduct);
  }, [products]);

  // Advanced Filtering & Sorting State
  const [sortBy, setSortBy] = useState<'recently_added' | 'featured' | 'price_asc' | 'price_desc' | 'name_asc' | 'rating'>('recently_added');
  const [priceRange, setPriceRange] = useState<'all' | 'under_20' | '20_35' | '35_50' | 'above_50'>('all');
  const [selectedGarmentType, setSelectedGarmentType] = useState<string>('All');
  const [selectedSizeFilter, setSelectedSizeFilter] = useState<string>('All');

  useEffect(() => {
    async function fetchCombinations() {
      try {
        const qSnap = await getDocs(collection(db, 'combinations'));
        const list = qSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setCombinations(list);
        try { localStorage.setItem('forge_cached_combinations', JSON.stringify(list)); } catch (_) {}
      } catch (err) {
        if (!isQuotaExceededError(err)) {
          console.error("Error fetching combinations for catalog:", err);
          try {
            handleFirestoreError(err, OperationType.LIST, 'combinations');
          } catch (_) {}
        } else {
          console.warn("Firestore quota reached when fetching combinations for catalog, using cached list.");
        }
        try {
          const cached = localStorage.getItem('forge_cached_combinations');
          if (cached) {
            setCombinations(JSON.parse(cached));
          }
        } catch (_) {}
      }
    }
    fetchCombinations();
  }, []);
  
  // Family Size Vault State
  const [selectedFamilyMember, setSelectedFamilyMember] = useState<string | null>(null);
  const [showFamilyDropdown, setShowFamilyDropdown] = useState(false);

  useEffect(() => {
    if (selectedFamilyMember) {
      const member = profile?.familySizes?.find((m: any) => m.name === selectedFamilyMember);
      if (member?.category) {
        setSelectedCategory(member.category);
      }
    }
  }, [selectedFamilyMember, profile]);

  const hasUnlockedSecrets = activeSecretLinks.length > 0;
  const categories = useMemo(() => {
    const base = ['All', 'Guild Masters', 'Apprentices', 'Initiates', 'Newborn Halflings', 'Loot & Artifacts'];
    if (hasUnlockedSecrets) {
      return ['All', 'Exclusive Options', 'Guild Masters', 'Apprentices', 'Initiates', 'Newborn Halflings', 'Loot & Artifacts'];
    }
    return base;
  }, [hasUnlockedSecrets]);

  const garmentTypes = ['All', 'Tees & Tops', 'Hoodies & Sweats', 'Bags & Totes', 'Headwear', 'Baby & Youth', 'Drinkware & Loot'];
  const sizeOptions = ['All', 'S', 'M', 'L', 'XL', '2XL', '3XL', '0-3M', '3-6M', 'One Size'];

  // Calculate number of active filters
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedCategory !== 'All') count++;
    if (priceRange !== 'all') count++;
    if (selectedGarmentType !== 'All') count++;
    if (selectedSizeFilter !== 'All') count++;
    if (selectedFamilyMember) count++;
    if (sortBy !== 'recently_added') count++;
    return count;
  }, [selectedCategory, priceRange, selectedGarmentType, selectedSizeFilter, selectedFamilyMember, sortBy]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setPriceRange('all');
    setSelectedGarmentType('All');
    setSelectedSizeFilter('All');
    setSelectedFamilyMember(null);
    setSortBy('recently_added');
  };

  // Helper to determine product price dynamically using live pricing rules & provider sync
  const getProductStartingPrice = (product: Product) => {
    const effective = getEffectiveProductPrice(product, pricingConfig);
    return effective.price;
  };

  useEffect(() => {
    if (propProducts && propProducts.length > 0) {
      setProducts(propProducts);
      setLoading(false);
      return;
    }

    async function fetchProducts() {
      const fallbackProducts = [
        { 
          id: 1, 
          name: "Sorcerer's Crest Tee", 
          thumbnail_url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800",
          variants: [
            { id: 101, name: "S / Obsidian Black", size: "S", color: "Obsidian Black", price: "24.99" },
            { id: 102, name: "M / Obsidian Black", size: "M", color: "Obsidian Black", price: "24.99" },
            { id: 103, name: "L / Obsidian Black", size: "L", color: "Obsidian Black", price: "24.99" }
          ]
        },
        { 
          id: 2, 
          name: "Dragon's Ember Hoodie", 
          thumbnail_url: "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=800",
          variants: [
            { id: 201, name: "S / Fire Amber", size: "S", color: "Fire Amber", price: "39.99" },
            { id: 202, name: "M / Fire Amber", size: "M", color: "Fire Amber", price: "39.99" }
          ]
        },
        { 
          id: 3, 
          name: "Bag of Holding Tote", 
          thumbnail_url: "https://images.unsplash.com/photo-1544816153-12ad5d714b48?w=800",
          variants: [
            { id: 301, name: "One Size / Mage Gold", size: "One Size", color: "Mage Gold", price: "18.99" }
          ]
        },
        { 
          id: 4, 
          name: "Explorer's Mythic Cap", 
          thumbnail_url: "https://images.unsplash.com/photo-1533055640609-24b498dfd74c?w=800",
          variants: [
            { id: 401, name: "One Size / Ranger Navy", size: "One Size", color: "Ranger Navy", price: "15.99" }
          ]
        },
        { 
          id: 5, 
          name: "Hero-in-Training Bodysuit", 
          thumbnail_url: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=800",
          variants: [
            { id: 501, name: "0-3M / Squire Cream", size: "0-3M", color: "Squire Cream", price: "19.99" }
          ]
        },
        { 
          id: 6, 
          name: "The Forged Tavern Mug", 
          thumbnail_url: "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=800",
          variants: [
            { id: 601, name: "11oz / Stoneware Grey", size: "11oz", color: "Stoneware Grey", price: "14.99" }
          ]
        },
      ];

      try {
        const response = await fetch('/api/products', {
          headers: { 'Accept': 'application/json' }
        });
        
        if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
          console.warn("API returned invalid response, using fallback data.");
          setProducts(fallbackProducts);
          return;
        }
        
        const data = await response.json();
        
        if (data && data.result && Array.isArray(data.result) && data.result.length > 0) {
          const baseProducts = data.result.map((p: any) => ({
            ...p,
            thumbnail_url: getHighResImageUrl(p.thumbnail_url)
          }));
          setProducts(baseProducts);

          baseProducts.forEach((p: Product) => {
            fetch(`/api/products/${p.id}`, {
              headers: { 'Accept': 'application/json' }
            })
            .then(res => {
              if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
                return res.json();
              }
              throw new Error("Invalid response");
            })
            .then(detailData => {
              if (detailData.result && detailData.result.sync_variants) {
                const variants = detailData.result.sync_variants.map((v: any) => {
                  const highResImg = getHighResImageUrl(
                    v.files?.find((f: any) => f.type === 'preview')?.preview_url || 
                    v.files?.find((f: any) => f.type === 'preview')?.thumbnail_url || 
                    v.thumbnail_url
                  );
                  return {
                    id: v.id,
                    name: v.name,
                    size: v.size,
                    color: v.color,
                    color_code: v.color_code || getColorHex(v.color),
                    price: v.retail_price,
                    image_url: highResImg
                  };
                });
                setProducts(prev => prev.map(oldP => oldP.id === p.id ? { ...oldP, variants } : oldP));
              }
            })
            .catch(err => {
              console.warn(`Could not load variants for product ${p.id}:`, err);
            });
          });
        } else {
          setProducts(fallbackProducts);
        }
      } catch (error) {
        console.error("Failed to fetch products:", error);
        setProducts(fallbackProducts);
      } finally {
        setLoading(false);
      }
    }

    fetchProducts();
  }, [propProducts]);

  const filteredProducts = useMemo(() => {
    // 1. If Curated / Preselected Mode is active: strictly return ONLY the preselected products
    if (isCuratedMode) {
      if (curatedSet.size === 0) {
        return [];
      }
      return products.filter(p => {
        if (disabledProductIds.includes(String(p.id))) return false;
        return curatedSet.has(String(p.id).trim());
      });
    }

    // 2. Regular Store Catalog:
    // Exclude any products disabled (OFF) or hidden (HIDDEN) by admin in Items Sync.
    // Hidden items can ONLY be seen if specifically curated on a page (isCuratedMode above)
    // or unlocked via an authorized Secret Link.
    const visibleProducts = products.filter(p => {
      const pIdStr = String(p.id).trim();
      if (disabledProductIds.includes(pIdStr)) return false;
      if (hiddenProductIds.includes(pIdStr)) {
        if (!unlockedProductIdsSet.has(pIdStr)) {
          return false;
        }
      }
      if (isProductSecretItem(p, allSecretLinks)) {
        if (!unlockedProductIdsSet.has(pIdStr)) {
          return false;
        }
      }
      return true;
    });

    const queryLower = searchQuery.trim().toLowerCase();
    
    return visibleProducts.filter(product => {
      const name = (product?.name || '').toLowerCase();
      const variantMatches = product.variants?.some(v => 
        (v.name || '').toLowerCase().includes(queryLower) || 
        (v.size || '').toLowerCase().includes(queryLower) || 
        (v.color || '').toLowerCase().includes(queryLower)
      );

      // 1. Search filter
      const matchesSearch = !queryLower || name.includes(queryLower) || Boolean(variantMatches);
      
      // 2. Category filter
      let matchesCategory = selectedCategory === 'All';
      if (selectedCategory === 'Exclusive Options') {
        matchesCategory = Boolean(product.isSecretOnly || unlockedProductIdsSet.has(String(product.id).trim()));
      } else if (selectedCategory === 'Guild Masters') {
        matchesCategory = !name.includes('youth') && !name.includes('kids') && !name.includes('toddler') && !name.includes('baby') && !name.includes('onesie');
      } else if (selectedCategory === 'Apprentices') {
        matchesCategory = name.includes('youth') || name.includes('kids');
      } else if (selectedCategory === 'Initiates') {
        matchesCategory = name.includes('toddler');
      } else if (selectedCategory === 'Newborn Halflings') {
        matchesCategory = name.includes('baby') || name.includes('onesie');
      } else if (selectedCategory === 'Loot & Artifacts') {
        matchesCategory = name.includes('tote') || name.includes('cap') || name.includes('mug') || name.includes('bag');
      }

      // 3. Garment / Product Type Filter
      let matchesGarmentType = selectedGarmentType === 'All';
      if (selectedGarmentType === 'Tees & Tops') {
        matchesGarmentType = name.includes('tee') || name.includes('shirt') || name.includes('top');
      } else if (selectedGarmentType === 'Hoodies & Sweats') {
        matchesGarmentType = name.includes('hoodie') || name.includes('sweat') || name.includes('fleece');
      } else if (selectedGarmentType === 'Bags & Totes') {
        matchesGarmentType = name.includes('tote') || name.includes('bag') || name.includes('pack');
      } else if (selectedGarmentType === 'Headwear') {
        matchesGarmentType = name.includes('cap') || name.includes('hat') || name.includes('beanie');
      } else if (selectedGarmentType === 'Baby & Youth') {
        matchesGarmentType = name.includes('baby') || name.includes('onesie') || name.includes('bodysuit') || name.includes('youth') || name.includes('kids');
      } else if (selectedGarmentType === 'Drinkware & Loot') {
        matchesGarmentType = name.includes('mug') || name.includes('cup') || name.includes('artifact') || name.includes('loot');
      }

      // 4. Size Availability Filter
      let matchesSize = selectedSizeFilter === 'All';
      if (selectedSizeFilter !== 'All' && product.variants && product.variants.length > 0) {
        matchesSize = product.variants.some(v => v.size === selectedSizeFilter || v.name?.includes(selectedSizeFilter));
      }

      // 5. Price Range Filter
      const startingPrice = getProductStartingPrice(product);
      let matchesPrice = true;
      if (priceRange === 'under_20') matchesPrice = startingPrice < 20;
      else if (priceRange === '20_35') matchesPrice = startingPrice >= 20 && startingPrice <= 35;
      else if (priceRange === '35_50') matchesPrice = startingPrice > 35 && startingPrice <= 50;
      else if (priceRange === 'above_50') matchesPrice = startingPrice > 50;

      // 6. Seasonal & Themed Event Seclusion:
      const isSeasonal = isProductSeasonalEventItem(product, seasonalThemes, vaultConfig);
      if (isSeasonal) {
        return false;
      }

      return matchesSearch && matchesCategory && matchesGarmentType && matchesSize && matchesPrice;
    });
  }, [products, disabledProductIds, searchQuery, selectedCategory, selectedGarmentType, selectedSizeFilter, priceRange, isCuratedMode, curatedSet, seasonalThemes, vaultConfig, allSecretLinks, unlockedProductIdsSet]);

  const displayedItems = useMemo(() => {
    const matchedProducts = filteredProducts;
    const finalItems: any[] = [];
    const processedProductIds = new Set<string>();

    combinations.forEach(comb => {
      const combIdSet = new Set<string>((comb.productIds || []).map((pid: any) => String(pid).trim()));
      const combProducts = matchedProducts.filter(p => combIdSet.has(String(p.id).trim()));
      
      if (combProducts.length > 0) {
        const primaryProduct = combProducts[0];
        const prices = combProducts.flatMap(sp => 
          (sp.variants || []).map(v => Number(v.price)).filter(pr => !isNaN(pr) && pr > 0)
        );
        const startingPrice = prices.length > 0 ? Math.min(...prices) : getProductStartingPrice(primaryProduct);

        const availableGarments = comb.mergeColorPalette
          ? []
          : Array.from(new Set(combProducts.map(p => {
              const { styleName } = inferFabricAndStyle(p.name);
              return styleName;
            })));

        finalItems.push({
          isCombination: true,
          id: comb.id,
          name: comb.name,
          thumbnail_url: comb.thumbnailUrl || primaryProduct.thumbnail_url,
          primaryProductId: primaryProduct.id,
          availableGarments,
          startingPrice,
          products: combProducts,
          createdAt: comb.createdAt || comb.created_at || comb.updatedAt || primaryProduct.createdAt || primaryProduct.created_at,
          isSecretOnly: false
        });

        combIdSet.forEach(pidStr => processedProductIds.add(pidStr));
      }
    });

    matchedProducts.forEach(product => {
      if (!processedProductIds.has(String(product.id).trim())) {
        const effective = getEffectiveProductPrice(product, pricingConfig);
        const startingPrice = effective.price;

        finalItems.push({
          isCombination: false,
          id: product.id,
          name: product.name,
          thumbnail_url: product.thumbnail_url,
          primaryProductId: product.id,
          startingPrice,
          compareAtPrice: effective.compareAtPrice,
          availableGarments: [],
          product: product,
          isSecretOnly: Boolean(product.isSecretOnly || unlockedProductIdsSet.has(String(product.id).trim()))
        });
      }
    });

    const parseTimestampMs = (val: any): number => {
      if (!val) return 0;
      if (typeof val === 'number') return isFinite(val) ? val : 0;
      if (typeof val?.toMillis === 'function') return val.toMillis();
      if (typeof val?.seconds === 'number') return val.seconds * 1000;
      if (typeof val === 'string') {
        const normalized = val.trim().replace(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}:\d{2})/, '$1T$2').replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
        const parsed = Date.parse(normalized);
        return isNaN(parsed) ? 0 : parsed;
      }
      return 0;
    };

    // Build monotonic anchor points (numeric Printful ID -> creation timestamp) from timestamped combinations
    // so standalone Printful products without an explicit createdAt sort in accurate chronological order
    const rawAnchors: Array<{ numericId: number; timestampMs: number }> = [];
    combinations.forEach(comb => {
      const combTs = parseTimestampMs(comb.createdAt || comb.created_at);
      if (combTs > 0 && Array.isArray(comb.productIds)) {
        comb.productIds.forEach((pid: any) => {
          const s = String(pid).trim();
          if (/^\d+$/.test(s)) {
            const num = Number(s);
            if (isFinite(num) && num > 1000000) {
              rawAnchors.push({ numericId: num, timestampMs: combTs });
            }
          }
        });
      }
    });
    rawAnchors.sort((a, b) => a.numericId - b.numericId);
    const monotonicAnchors: Array<{ numericId: number; timestampMs: number }> = [];
    for (const anchor of rawAnchors) {
      if (
        monotonicAnchors.length === 0 ||
        (anchor.numericId > monotonicAnchors[monotonicAnchors.length - 1].numericId &&
          anchor.timestampMs >= monotonicAnchors[monotonicAnchors.length - 1].timestampMs)
      ) {
        monotonicAnchors.push(anchor);
      }
    }

    const estimateTimestampFromPrintfulId = (numericId: number): number => {
      if (!numericId || monotonicAnchors.length === 0) return 0;
      if (monotonicAnchors.length === 1) {
        const a = monotonicAnchors[0];
        return Math.max(1, a.timestampMs + (numericId - a.numericId) * 200);
      }
      if (numericId <= monotonicAnchors[0].numericId) {
        const a = monotonicAnchors[0];
        const b = monotonicAnchors[1];
        const slope = (b.timestampMs - a.timestampMs) / Math.max(1, b.numericId - a.numericId);
        return Math.max(1, a.timestampMs + (numericId - a.numericId) * slope);
      }
      const lastIdx = monotonicAnchors.length - 1;
      if (numericId >= monotonicAnchors[lastIdx].numericId) {
        const a = monotonicAnchors[lastIdx - 1];
        const b = monotonicAnchors[lastIdx];
        const slope = (b.timestampMs - a.timestampMs) / Math.max(1, b.numericId - a.numericId);
        return Math.max(1, b.timestampMs + (numericId - b.numericId) * slope);
      }
      for (let i = 0; i < lastIdx; i++) {
        const a = monotonicAnchors[i];
        const b = monotonicAnchors[i + 1];
        if (numericId >= a.numericId && numericId <= b.numericId) {
          const frac = (numericId - a.numericId) / Math.max(1, b.numericId - a.numericId);
          return a.timestampMs + frac * (b.timestampMs - a.timestampMs);
        }
      }
      return 0;
    };

    const getItemRecencyScore = (item: any): { timestampMs: number; numericId: number } => {
      const candidates = [
        item.createdAt,
        item.product?.createdAt,
        item.product?.created_at,
        item.product?.created,
        item.product?.updatedAt,
        ...(Array.isArray(item.products)
          ? item.products.flatMap((p: any) => [p?.createdAt, p?.created_at, p?.created, p?.updatedAt])
          : [])
      ];
      let bestTs = 0;
      for (const c of candidates) {
        const ms = parseTimestampMs(c);
        if (ms > bestTs) bestTs = ms;
      }

      const idCandidates = [
        item.primaryProductId,
        item.id,
        ...(Array.isArray(item.products) ? item.products.map((p: any) => p?.id) : [])
      ];
      let bestNumId = 0;
      for (const idVal of idCandidates) {
        if (typeof idVal === 'number' && isFinite(idVal)) {
          if (idVal > bestNumId) bestNumId = idVal;
        } else if (typeof idVal === 'string') {
          const digits = idVal.replace(/^(printify_|gelato_)/, '');
          if (/^\d+$/.test(digits)) {
            const num = Number(digits);
            if (isFinite(num) && num > bestNumId) bestNumId = num;
          }
        }
      }

      if (bestTs === 0 && bestNumId > 0) {
        bestTs = estimateTimestampFromPrintfulId(bestNumId);
      }

      return { timestampMs: bestTs, numericId: bestNumId };
    };

    // Handle Sorting
    finalItems.sort((a, b) => {
      if (sortBy === 'recently_added') {
        const recA = getItemRecencyScore(a);
        const recB = getItemRecencyScore(b);
        if (recA.timestampMs !== recB.timestampMs) {
          return recB.timestampMs - recA.timestampMs;
        }
        if (recA.numericId !== recB.numericId) {
          return recB.numericId - recA.numericId;
        }
        return 0;
      }
      if (sortBy === 'price_asc') {
        return a.startingPrice - b.startingPrice;
      }
      if (sortBy === 'price_desc') {
        return b.startingPrice - a.startingPrice;
      }
      if (sortBy === 'name_asc') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'rating') {
        const revA = getInitialReviews(a.id, a.name);
        const revB = getInitialReviews(b.id, b.name);
        const avgA = revA.length ? revA.reduce((s, r) => s + r.rating, 0) / revA.length : 5;
        const avgB = revB.length ? revB.reduce((s, r) => s + r.rating, 0) / revB.length : 5;
        return avgB - avgA;
      }
      return 0; // featured
    });

    // In Curated/Preselected mode, filter to only the curated product IDs
    if (isCuratedMode) {
      if (curatedSet.size === 0) {
        return [];
      }
      return finalItems.filter(item => {
        const idStr = String(item.id).trim();
        const primaryIdStr = item.primaryProductId ? String(item.primaryProductId).trim() : '';
        const hasChildMatch = Array.isArray(item.products) && item.products.some((sp: any) => curatedSet.has(String(sp.id).trim()));
        return curatedSet.has(idStr) || (primaryIdStr && curatedSet.has(primaryIdStr)) || hasChildMatch;
      });
    }

    return finalItems;
  }, [filteredProducts, combinations, sortBy, isCuratedMode, curatedSet, unlockedProductIdsSet, pricingConfig]);

  const getSelectedMember = () => {
    if (!selectedFamilyMember || !profile?.familySizes) return undefined;
    return profile.familySizes.find((m: any) => m.name === selectedFamilyMember);
  };

  const getPreferredSize = (productName?: string) => {
    const member = getSelectedMember();
    if (!member) return undefined;

    const name = (productName || '').toLowerCase();

    if (name.includes('tee') || name.includes('hoodie') || name.includes('sweatshirt') || name.includes('onesie') || name.includes('shirt') || name.includes('top')) {
      return member.topSize;
    }
    if (name.includes('pants') || name.includes('leggings') || name.includes('shorts') || name.includes('bottom')) {
      return member.bottomSize;
    }
    if (name.includes('shoe') || name.includes('sock') || name.includes('footwear')) {
      return member.shoeSize;
    }
    return undefined;
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <Loader2 className="animate-spin text-brand-primary" size={48} />
        <p className="text-gray-500 font-medium">Gathering the gear...</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 2xl:px-10 py-8 sm:py-12">
      {/* Breadcrumb Navigation */}
      <div className="mb-6">
        <Breadcrumb
          items={[
            { label: 'Home', icon: <Home size={12} />, onClick: () => handleResetFilters() },
            { label: 'Armory Catalog', onClick: () => handleResetFilters() },
            ...(selectedCategory !== 'All' ? [{ label: selectedCategory, active: true }] : [])
          ]}
        />
      </div>

      {/* Exclusive Access Active Callout Banner */}
      {hasUnlockedSecrets && (
        <div className="mb-6 bg-gradient-to-r from-stone-950 via-stone-900 to-amber-950 text-white rounded-3xl p-5 sm:p-6 border border-amber-500/40 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="flex items-center gap-4 relative z-10">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
              <Crown size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-black uppercase tracking-wider font-mono">
                  Exclusive Realm Access Active
                </span>
                <span className="text-xs text-amber-400 font-bold">
                  {activeSecretLinks[0]?.recipientName}
                </span>
              </div>
              <h3 className="text-lg font-heading font-black text-white mt-0.5">
                {activeSecretLinks[0]?.title || 'Restricted Armory Vault Unlocked'}
              </h3>
              <p className="text-xs text-stone-300 max-w-xl mt-0.5">
                {activeSecretLinks[0]?.welcomeHeadline || 'You have unlocked tailored equipment listings and exclusive option ideas.'}
                {activeSecretLinks[0]?.exclusivePerks?.discountPercent ? ` (${activeSecretLinks[0].exclusivePerks.discountPercent}% VIP discount applied)` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 relative z-10 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedCategory('Exclusive Options')}
              className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-md ${
                selectedCategory === 'Exclusive Options'
                  ? 'bg-amber-400 text-stone-950 ring-2 ring-amber-300'
                  : 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950'
              }`}
            >
              Filter Exclusive Options ({unlockedProductIdsSet.size})
            </button>
          </div>
        </div>
      )}

      {/* Seasonal / Holiday Showcase Callout Banner - Only renders when at least one active theme is within its scheduled dates */}
      {(() => {
        const activeSeasonalThemes = seasonalThemes.filter(
          (t) => t && t.isActive !== false && isThemeWithinEventWindow(t)
        );
        const displayTheme =
          upcomingTheme && upcomingTheme.isActive !== false && isThemeWithinEventWindow(upcomingTheme)
            ? upcomingTheme
            : activeSeasonalThemes[0] || null;
        const canShowSeasonalBanner =
          curationMode !== 'curated' &&
          seasonalLoaded &&
          vaultConfig.isEnabled !== false &&
          vaultConfig.showInCatalogBanner !== false &&
          activeSeasonalThemes.length > 0 &&
          (vaultConfig.displayMode !== 'upcoming_only' || Boolean(displayTheme));

        if (!canShowSeasonalBanner) return null;

        return (
          <div className="mb-8 bg-gradient-to-r from-slate-950 via-stone-900 to-amber-950 text-white rounded-3xl p-6 sm:p-7 border border-amber-500/30 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-5 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="space-y-2 relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-black uppercase font-mono tracking-wider">
                <Sparkles size={13} className="text-amber-400" />
                <span>{displayTheme?.badgeText || 'Limited-Time Seasonal Drop'}</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-heading font-black text-white">
                {vaultConfig.displayMode === 'upcoming_only' && displayTheme
                  ? `Active Seasonal Drop: ${displayTheme.name}`
                  : activeSeasonalThemes.length === 1
                  ? `Active Seasonal Drop: ${activeSeasonalThemes[0].name}`
                  : activeSeasonalThemes.length === 2
                  ? `${activeSeasonalThemes[0].name} & ${activeSeasonalThemes[1].name}`
                  : `Active Seasonal Drops (${activeSeasonalThemes.length} Live Events)`}
              </h3>
              <p className="text-xs sm:text-sm text-stone-300 max-w-xl leading-relaxed">
                {displayTheme?.tagline
                  ? `${displayTheme.tagline} Explore exclusive limited drops, holiday bonus Forge Embers, and event coupon codes!`
                  : 'Explore our active Themed Collections with limited-edition apparel, holiday bonus Forge Embers, and celebratory event discounts!'}
              </p>
            </div>
            <button
              onClick={() => {
                window.history.pushState({}, '', '/?view=seasonal');
                window.dispatchEvent(new Event('popstate'));
              }}
              className="relative z-10 px-5 py-3 bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-black text-xs uppercase tracking-wider rounded-2xl transition-all cursor-pointer flex items-center gap-2 shadow-lg shrink-0"
            >
              <span>Enter Themed Vault</span>
              <ArrowRight size={14} />
            </button>
          </div>
        );
      })()}

      {/* Search and Filters Header - Hidden in Curated Shop Mode */}
      {curationMode !== 'curated' && (
        <div className="flex flex-col gap-6 mb-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="flex-1 max-w-2xl">
              <h2 className="text-3xl sm:text-4xl font-heading font-black text-gray-900 dark:text-stone-100 mb-2">Guild Armory & Equipment</h2>
              <p className="text-gray-500 dark:text-stone-400 mb-4 text-sm sm:text-base">Personalized sizing for your whole party is a simple click away.</p>
              
              <div className="relative group">
                <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-brand-primary transition-colors" size={22} />
                <input 
                  type="text" 
                  placeholder="Search armor, hoodies, bags, mugs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-13 pr-12 py-4 bg-white dark:bg-stone-900 border-2 border-gray-100 dark:border-stone-800 rounded-[24px] sm:rounded-[30px] font-bold text-base sm:text-lg shadow-sm focus:border-brand-primary dark:focus:border-amber-500 outline-none transition-all placeholder:text-gray-300 dark:placeholder:text-stone-500 text-gray-900 dark:text-stone-100"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 dark:text-stone-400 dark:hover:text-stone-200 bg-gray-100 hover:bg-gray-200 dark:bg-stone-800 dark:hover:bg-stone-700 p-1.5 rounded-full transition-all cursor-pointer"
                    title="Clear search"
                  >
                    <X size={18} />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-3 items-center">
              {/* Family Dropdown */}
              {user && profile?.familySizes && profile.familySizes.length > 0 && (
                <div className="relative">
                  <button 
                    onClick={() => setShowFamilyDropdown(!showFamilyDropdown)}
                    className={cn(
                      "flex items-center gap-2.5 px-5 py-3.5 rounded-[20px] border-2 font-black transition-all text-xs sm:text-sm cursor-pointer",
                      selectedFamilyMember 
                        ? "border-brand-accent bg-brand-accent/5 text-brand-accent shadow-xs" 
                        : "border-gray-100 dark:border-stone-800 hover:border-brand-primary/20 bg-white dark:bg-stone-900 text-gray-700 dark:text-stone-200"
                    )}
                  >
                    <Shield size={18} className={selectedFamilyMember ? "text-brand-accent" : "text-brand-primary"} />
                    <span>{selectedFamilyMember || "Family Vault"}</span>
                    <ChevronDown size={16} className={cn("transition-transform", showFamilyDropdown && "rotate-180")} />
                  </button>

                  <AnimatePresence>
                    {showFamilyDropdown && (
                      <motion.div 
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-stone-900 rounded-3xl shadow-2xl border border-gray-100 dark:border-stone-800 p-2 z-50"
                      >
                        <button 
                          onClick={() => { setSelectedFamilyMember(null); setShowFamilyDropdown(false); }}
                          className="w-full flex items-center justify-between p-3.5 rounded-2xl hover:bg-gray-50 dark:hover:bg-stone-800 text-left font-bold text-xs text-gray-900 dark:text-stone-100"
                        >
                          <span>All Family Sizes</span>
                          {!selectedFamilyMember && <Check size={16} className="text-brand-primary" />}
                        </button>
                        <div className="h-px bg-gray-100 dark:bg-stone-800 my-1 mx-2" />
                        {profile.familySizes.map((member: any) => (
                          <button 
                            key={member.name}
                            onClick={() => { setSelectedFamilyMember(member.name); setShowFamilyDropdown(false); }}
                            className={cn(
                              "w-full flex items-center justify-between p-3.5 rounded-2xl hover:bg-gray-50 dark:hover:bg-stone-800 text-left transition-colors text-xs",
                              selectedFamilyMember === member.name ? "bg-brand-primary/5 font-black text-brand-primary" : "font-bold text-gray-700 dark:text-stone-300"
                            )}
                          >
                            <div className="flex flex-col">
                              <span>{member.name}</span>
                              <span className="text-[9px] uppercase tracking-widest text-gray-400 dark:text-stone-400">{member.relationship}</span>
                            </div>
                            {selectedFamilyMember === member.name && <Check size={16} />}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Toggle Filters Panel Button */}
              <button
                type="button"
                onClick={() => setShowFilters(!showFilters)}
                className={cn(
                  "flex items-center gap-2 px-5 py-3.5 rounded-[20px] border-2 font-black transition-all text-xs sm:text-sm cursor-pointer",
                  showFilters || activeFiltersCount > 0
                    ? "border-amber-500 bg-amber-500/10 text-amber-900 dark:text-amber-300 shadow-xs"
                    : "border-gray-100 dark:border-stone-800 hover:border-gray-300 dark:hover:border-stone-700 bg-white dark:bg-stone-900 text-gray-700 dark:text-stone-200"
                )}
              >
                <SlidersHorizontal size={18} className="text-amber-600 dark:text-amber-400" />
                <span>Filters & Options</span>
                {activeFiltersCount > 0 && (
                  <span className="bg-amber-600 text-white font-mono font-black text-[10px] w-5 h-5 rounded-full flex items-center justify-center ml-1">
                    {activeFiltersCount}
                  </span>
                )}
              </button>

              {/* Sort By Selector */}
              <div className="relative flex items-center bg-white dark:bg-stone-900 border-2 border-gray-100 dark:border-stone-800 rounded-[20px] px-3 py-2 text-xs font-bold text-gray-700 dark:text-stone-200">
                <ArrowUpDown size={14} className="text-gray-400 dark:text-stone-400 mr-2 shrink-0" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="bg-transparent font-black outline-none cursor-pointer pr-4 text-xs text-gray-700 dark:text-stone-200 dark:bg-stone-900"
                >
                  <option value="recently_added" className="dark:bg-stone-900">Recently Added</option>
                  <option value="featured" className="dark:bg-stone-900">Featured Gear</option>
                  <option value="price_asc" className="dark:bg-stone-900">Price: Low to High</option>
                  <option value="price_desc" className="dark:bg-stone-900">Price: High to Low</option>
                  <option value="name_asc" className="dark:bg-stone-900">Name: A to Z</option>
                  <option value="rating" className="dark:bg-stone-900">Top Rated</option>
                </select>
              </div>
            </div>
          </div>

          {/* Secret Link VIP Access Quick Filter */}
          {hasUnlockedSecrets && unlockedProductIdsSet.size > 0 && (
            <div className="bg-gradient-to-r from-amber-500/15 via-purple-500/10 to-amber-500/15 border border-amber-500/40 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-md">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                  <Crown size={20} />
                </div>
                <div>
                  <div className="text-xs font-black uppercase text-amber-400 font-mono tracking-wider flex items-center gap-1.5">
                    <span>VIP Secret Access Unlocked</span>
                    <span className="px-1.5 py-0.5 bg-amber-500/30 text-amber-300 rounded text-[10px] font-bold">{unlockedProductIdsSet.size} preselected item{unlockedProductIdsSet.size !== 1 ? 's' : ''}</span>
                  </div>
                  <p className="text-xs text-stone-300 mt-0.5">
                    {selectedCategory === 'Exclusive Options' 
                      ? 'Viewing strictly your tailored preselected exclusive items.' 
                      : 'Preselected items for your secret link are unlocked. Switch to view preselected items only or view all.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('Exclusive Options')}
                  className={cn(
                    "px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-sm",
                    selectedCategory === 'Exclusive Options'
                      ? "bg-amber-500 text-stone-950 font-black"
                      : "bg-stone-900 hover:bg-stone-800 text-amber-400 border border-amber-500/40"
                  )}
                >
                  <Key size={13} />
                  <span>Preselected Items Only</span>
                </button>
                {selectedCategory === 'Exclusive Options' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('All')}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-stone-900/80 hover:bg-stone-800 text-stone-400 hover:text-white transition-colors cursor-pointer border border-stone-800"
                  >
                    View All Items
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Primary Category Pill Tabs */}
          <div className="flex gap-2 p-1.5 bg-gray-100/80 dark:bg-stone-800/80 rounded-[22px] overflow-x-auto max-w-full shrink-0 border border-gray-200/50 dark:border-stone-700/60 shadow-inner dark:shadow-stone-950/40 touch-pan-x scrollbar-thin">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  "px-4 sm:px-5 py-2 sm:py-2.5 rounded-[18px] font-black text-xs transition-all whitespace-nowrap shrink-0 cursor-pointer",
                  selectedCategory === cat 
                    ? "bg-white dark:bg-stone-900 text-brand-primary dark:text-amber-400 shadow-xs dark:shadow-stone-950/40" 
                    : "text-gray-600 dark:text-stone-300 hover:text-gray-900 dark:hover:text-stone-100"
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Expandable Multi-Facet Filter Drawer */}
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-md p-6"
              >
                <div className="flex items-center justify-between pb-4 mb-5 border-b border-stone-100 dark:border-stone-800">
                  <div className="flex items-center gap-2">
                    <Filter size={18} className="text-amber-600 dark:text-amber-400" />
                    <h3 className="font-heading font-black text-gray-900 dark:text-stone-100 text-base">Refine Equipment Catalog</h3>
                  </div>
                  {activeFiltersCount > 0 && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 flex items-center gap-1.5 cursor-pointer bg-rose-50 dark:bg-rose-950/40 px-3 py-1.5 rounded-xl border border-rose-100 dark:border-rose-900/60"
                    >
                      <RotateCcw size={13} />
                      <span>Reset All Filters</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Facet 1: Price Range */}
                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-2.5 flex items-center gap-1.5">
                      <Tag size={13} className="text-amber-600 dark:text-amber-400" />
                      <span>Price Range</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: 'all', label: 'All Prices' },
                        { id: 'under_20', label: 'Under $20' },
                        { id: '20_35', label: '$20 – $35' },
                        { id: '35_50', label: '$35 – $50' },
                        { id: 'above_50', label: '$50+' }
                      ].map(p => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setPriceRange(p.id as any)}
                          className={cn(
                            "px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border",
                            priceRange === p.id
                              ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                              : "bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-750"
                          )}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Facet 2: Garment & Item Type */}
                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-2.5 flex items-center gap-1.5">
                      <Sparkles size={13} className="text-purple-600 dark:text-purple-400" />
                      <span>Item & Garment Style</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {garmentTypes.map(gt => (
                        <button
                          key={gt}
                          type="button"
                          onClick={() => setSelectedGarmentType(gt)}
                          className={cn(
                            "px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border",
                            selectedGarmentType === gt
                              ? "bg-purple-700 text-white border-purple-700 shadow-xs"
                              : "bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-750"
                          )}
                        >
                          {gt}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Facet 3: Size Availability */}
                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-2.5 flex items-center gap-1.5">
                      <Shield size={13} className="text-teal-600 dark:text-teal-400" />
                      <span>Size Filter</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {sizeOptions.map(sz => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setSelectedSizeFilter(sz)}
                          className={cn(
                            "px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border",
                            selectedSizeFilter === sz
                              ? "bg-teal-700 text-white border-teal-700 shadow-xs"
                              : "bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-750"
                          )}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Active Filters Bar & Result Counter */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-stone-500 dark:text-stone-400">
                Showing <strong className="text-stone-900 dark:text-stone-100 font-mono font-black">{displayedItems.length}</strong> items
              </span>

              {searchQuery && (
                <span className="inline-flex items-center gap-1 bg-amber-100 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-xs font-bold px-2.5 py-1 rounded-lg border border-amber-200 dark:border-amber-800">
                  Search: "{searchQuery}"
                  <button type="button" onClick={() => setSearchQuery('')} className="hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer">
                    <X size={12} />
                  </button>
                </span>
              )}

              {selectedCategory !== 'All' && (
                <span className="inline-flex items-center gap-1 bg-stone-200 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-xs font-bold px-2.5 py-1 rounded-lg border border-stone-300 dark:border-stone-700">
                  Category: {selectedCategory}
                  <button type="button" onClick={() => setSelectedCategory('All')} className="hover:text-stone-600 dark:hover:text-stone-400 cursor-pointer">
                    <X size={12} />
                  </button>
                </span>
              )}

              {priceRange !== 'all' && (
                <span className="inline-flex items-center gap-1 bg-amber-100 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-xs font-bold px-2.5 py-1 rounded-lg border border-amber-200 dark:border-amber-800">
                  Price: {priceRange.replace('_', ' ')}
                  <button type="button" onClick={() => setPriceRange('all')} className="hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer">
                    <X size={12} />
                  </button>
                </span>
              )}

              {selectedGarmentType !== 'All' && (
                <span className="inline-flex items-center gap-1 bg-purple-100 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200 text-xs font-bold px-2.5 py-1 rounded-lg border border-purple-200 dark:border-purple-800">
                  Style: {selectedGarmentType}
                  <button type="button" onClick={() => setSelectedGarmentType('All')} className="hover:text-purple-700 dark:hover:text-purple-400 cursor-pointer">
                    <X size={12} />
                  </button>
                </span>
              )}

              {selectedSizeFilter !== 'All' && (
                <span className="inline-flex items-center gap-1 bg-teal-100 dark:bg-teal-950/40 text-teal-900 dark:text-teal-200 text-xs font-bold px-2.5 py-1 rounded-lg border border-teal-200 dark:border-teal-800">
                  Size: {selectedSizeFilter}
                  <button type="button" onClick={() => setSelectedSizeFilter('All')} className="hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer">
                    <X size={12} />
                  </button>
                </span>
              )}

              {selectedFamilyMember && (
                <span className="inline-flex items-center gap-1 bg-brand-accent/10 text-brand-accent text-xs font-bold px-2.5 py-1 rounded-lg border border-brand-accent/20">
                  Party: {selectedFamilyMember}
                  <button type="button" onClick={() => setSelectedFamilyMember(null)} className="hover:text-brand-accent/70 cursor-pointer">
                    <X size={12} />
                  </button>
                </span>
              )}
            </div>

            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-bold text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200 underline cursor-pointer"
              >
                Clear all filters
              </button>
            )}
          </div>
        </div>
      )}

      {displayedItems.length === 0 ? (
        <div className="py-20 text-center flex flex-col items-center gap-6 bg-white dark:bg-stone-900 rounded-[40px] border border-gray-100 dark:border-stone-800 shadow-xs">
          <div className="w-24 h-24 bg-stone-50 dark:bg-stone-800 rounded-full flex items-center justify-center text-stone-300 dark:text-stone-600">
            <Search size={48} />
          </div>
          <div>
            <h3 className="text-2xl font-black text-gray-900 dark:text-stone-100 mb-2">No matching gear found</h3>
            <p className="text-gray-500 dark:text-stone-400 max-w-md mx-auto text-sm">
              {isCuratedMode 
                ? "No products have been preselected for this curated shop." 
                : "No equipment matches all your selected filter criteria. Try expanding your search or clearing price/size filters."}
            </p>
          </div>
          {!isCuratedMode && (
            <button 
              onClick={handleResetFilters}
              className="bg-brand-primary text-white font-black px-6 py-3 rounded-2xl flex items-center gap-2 hover:bg-brand-primary/90 transition-all cursor-pointer shadow-md text-sm"
            >
              <RotateCcw size={16} />
              <span>Reset All Filters</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-5 sm:gap-6 lg:gap-8">
          {displayedItems.map((item) => {
            const isCombination = item.isCombination;
            const primaryProductId = item.primaryProductId;
            
            const isWishlisted = isCombination
              ? item.products.some((p: any) => wishlist.some(w => Number(w.productId) === Number(p.id)))
              : wishlist.some(w => Number(w.productId) === Number(item.product.id));

            const savedSize = isCombination
              ? item.products.map((p: any) => getPreferredSize(p.name)).find(Boolean)
              : getPreferredSize(item.product.name);

            const displayPrice = formatCurrency(item.startingPrice);

            return (
              <motion.div
                key={isCombination ? `comb-${item.id}` : `prod-${item.id}`}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                onClick={() => setSelectedProductId(primaryProductId)}
                className="group bg-white dark:bg-stone-900 rounded-[40px] border border-gray-100 dark:border-stone-800 shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all duration-500 overflow-hidden cursor-pointer"
              >
                <div className="aspect-square overflow-hidden bg-gray-100 dark:bg-stone-800 relative">
                  {/* Wishlist Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isCombination) {
                        const primaryProd = item.products[0];
                        if (primaryProd) toggleWishlist(primaryProd);
                      } else {
                        toggleWishlist(item.product);
                      }
                    }}
                    className="absolute top-4 right-4 z-10 w-11 h-11 rounded-full bg-white/95 dark:bg-stone-800/95 backdrop-blur-sm shadow-md flex items-center justify-center text-gray-400 dark:text-stone-400 hover:text-red-500 hover:scale-110 transition-all outline-none border border-gray-100/50 dark:border-stone-700/50 cursor-pointer"
                    title="Save to Wishlist"
                  >
                    <Heart size={18} className={isWishlisted ? "fill-red-500 text-red-500 scale-110" : "text-gray-400"} />
                  </button>

                  {(() => {
                    const effectiveThumb = getEffectiveProductThumbnail(primaryProductId, item.thumbnail_url);
                    const customData = getCustomProductImages(primaryProductId);
                    const hasCustomPhotos = customData && customData.customImages && customData.customImages.length > 0;

                    return (
                      <>
                        {effectiveThumb ? (
                          <img 
                            src={effectiveThumb} 
                            alt={`${item.name} graphic tee in Unisex fit, front view`} 
                            width={600}
                            height={600}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-gray-50 dark:bg-stone-800 text-gray-300 dark:text-stone-600">
                            <Shield size={48} className="opacity-10" />
                          </div>
                        )}

                        {hasCustomPhotos && (
                          <div className="absolute bottom-3 left-3 bg-stone-900/85 backdrop-blur-md text-amber-300 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider flex items-center gap-1 shadow-sm border border-amber-500/30">
                            <Camera size={10} className="text-amber-400" />
                            <span>Custom Photo</span>
                          </div>
                        )}
                      </>
                    );
                  })()}
                  
                  {selectedFamilyMember && savedSize && (
                    <div className="absolute top-4 left-4 bg-brand-accent text-white px-4 py-2 rounded-full font-black text-[10px] tracking-widest shadow-lg flex items-center gap-2">
                      <Shield size={12} />
                      SIZE {savedSize} SAVED
                    </div>
                  )}


 
                  <div className="absolute bottom-6 right-6 bg-brand-primary text-white p-4 rounded-[20px] shadow-xl transform translate-y-20 group-hover:translate-y-0 transition-transform duration-500 hover:scale-110">
                    <Plus size={28} />
                  </div>
                </div>
                <div className="p-8">
                  <div className="flex justify-between items-start mb-1">
                    <h3 className="font-heading font-black text-xl text-gray-900 dark:text-stone-100 group-hover:text-brand-primary dark:group-hover:text-amber-400 transition-colors leading-tight truncate">
                      <HighlightText text={item.name} highlight={searchQuery} />
                    </h3>
                  </div>

                  {item.availableGarments && item.availableGarments.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {item.availableGarments.map((garment: any, idx: number) => (
                        <span key={idx} className="text-[9px] font-bold uppercase tracking-wider bg-purple-50/65 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-100/40 dark:border-purple-800/40 px-2 py-0.5 rounded-full">
                          <HighlightText text={garment} highlight={searchQuery} />
                        </span>
                      ))}
                    </div>
                  )}
 
                  {(() => {
                    const itemReviews = getInitialReviews(item.id, item.name);
                    const avgRating = itemReviews.length > 0 
                      ? (itemReviews.reduce((sum, r) => sum + r.rating, 0) / itemReviews.length).toFixed(1)
                      : "5.0";
                    const ratingNum = Number(avgRating);
                    return (
                      <div className="flex items-center gap-3 mb-6">
                        <div className="flex text-amber-500 gap-0.5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <span key={i} className="text-sm font-bold">
                              {i < Math.round(ratingNum) ? "★" : "☆"}
                            </span>
                          ))}
                        </div>
                        <span className="text-xs font-black text-gray-400 dark:text-stone-400 uppercase tracking-widest">
                          ({itemReviews.length} Reviews)
                        </span>
                      </div>
                    );
                  })()}
                  <div className="flex items-center justify-between pt-6 border-t border-gray-50 dark:border-stone-800">
                    <div className="flex flex-col">
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-heading font-black text-gray-900 dark:text-stone-100">
                          {displayPrice}
                        </span>
                        {item.compareAtPrice && item.compareAtPrice > item.startingPrice && (
                          <span className="text-sm font-bold text-gray-400 dark:text-stone-500 line-through font-mono">
                            {formatCurrency(item.compareAtPrice)}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-bold text-brand-primary dark:text-amber-400 uppercase tracking-widest mt-1">
                        Earn {Math.floor(item.startingPrice) || 24} Credits
                      </span>
                    </div>
                    <span className="text-sm font-bold text-brand-primary dark:text-amber-400 bg-brand-primary/5 dark:bg-amber-400/10 px-3 py-1 rounded-full uppercase tracking-tighter">
                      Ready to ship
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
 
      {selectedProductId && (
        <ProductModal 
          productId={selectedProductId}
          initialVariantId={selectedVariantParam}
          onClose={() => setSelectedProductId(null)}
          onAddToCart={onAddToCart}
          onAddMultipleToCart={onAddMultipleToCart}
          preferredSize={getPreferredSize(products.find(p => String(p.id) === String(selectedProductId))?.name || '')}
          familyMember={getSelectedMember()}
          allProducts={products}
          pricingConfig={pricingConfig}
        />
      )}

      {/* Interactive Tabletop Gift Guide & Party Bundler */}
      {products && products.length > 0 && (
        <GiftGuideBundler 
          products={products.filter(p => {
            const pIdStr = String(p.id).trim();
            return !disabledProductIds.includes(pIdStr) && !hiddenProductIds.includes(pIdStr);
          })}
          onAddToCart={onAddToCart}
          onAddMultipleToCart={onAddMultipleToCart}
          onSelectProduct={(id) => setSelectedProductId(id)}
        />
      )}
    </div>
  );
}
