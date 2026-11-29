import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ShoppingBag, Loader2, Check, Award, Shield, Cake, Heart, ChevronLeft, ChevronRight, Globe, Star, MessageSquare, Flame, Share2, HelpCircle, Copy, Sparkles, CheckCircle2, ChevronDown, RefreshCw, Camera, ImagePlus, Tag, Crown, Key, ZoomIn, Maximize2, Ruler } from 'lucide-react';
import { Product, ProductVariant, PhotoModelProfile } from '../types';
import { cn } from '../lib/utils';
import { useFirebase } from './FirebaseProvider';
import { db, handleFirestoreError, isQuotaExceededError, OperationType } from '../lib/firebase';
import { doc, getDoc, setDoc, serverTimestamp, collection, getDocs, addDoc } from 'firebase/firestore';
import { getBaseDesignName, inferFabricAndStyle } from '../utils/productGrouping';
import { getInitialReviews } from '../data/mockReviews';
import { scanReviewContent } from '../utils/reviewSafetyScanner';
import { getHighResImageUrl, getColorHex, isLightHex, parseVariantDetails } from '../utils/variantUtils';
import { formatProductDescriptionHtml, containsHtmlTags, plainTextToHtml, stripHtmlToPlainText } from '../lib/sanitize';
import { cleanCustomerFacingText } from '../lib/seasonal';
import ProductImageManagerModal from './ProductImageManagerModal';
import ProductImageLightbox from './ProductImageLightbox';
import SizeGuideModal from './SizeGuideModal';
import { getLocalPhotoModels, findMatchingModelForProduct, getModelCategoryFit } from '../lib/modelMeasurements';
import { getCustomProductImages, CustomProductImageData, subscribeToCustomProductImages } from '../lib/productCustomImages';
import { 
  DEFAULT_PRICING_CONFIG, 
  getEffectiveProductPrice, 
  getEffectiveVariantPrice, 
  subscribePricingConfig 
} from '../lib/pricingService';
import { PricingRuleConfig } from '../types';
import AdminProductPricingModal from './AdminProductPricingModal';
import { incrementProductView } from '../lib/productViews';
import PageSEO from './PageSEO';
import { buildProductSeo } from '../utils/seoUtils';
import { useCurrency } from '../context/CurrencyContext';

interface ProductModalProps {
  productId: number | string;
  initialVariantId?: string;
  onClose: () => void;
  onAddToCart: (product: Product, variant: ProductVariant) => void;
  preferredSize?: string;
  familyMember?: any;
  onAddMultipleToCart?: (items: { product: Product; variant?: ProductVariant; quantity?: number }[]) => void;
  initialColor?: string;
  allProducts?: Product[];
  pricingConfig?: PricingRuleConfig;
}

export default function ProductModal({ 
  productId, 
  initialVariantId,
  onClose, 
  onAddToCart, 
  preferredSize, 
  familyMember, 
  onAddMultipleToCart, 
  initialColor, 
  allProducts,
  pricingConfig: propPricingConfig
}: ProductModalProps) {
  const { user, profile, wishlist, toggleWishlist, updateFamilySizes, addCredits } = useFirebase();
  const { formatCurrency } = useCurrency();
  const isAdminUser = Boolean(
    user && (
      user.email?.toLowerCase() === 'sithknight2@gmail.com' ||
      profile?.role === 'admin' ||
      profile?.role === 'superadmin' ||
      profile?.role === 'owner' ||
      profile?.isAdmin === true ||
      profile?.isSuperAdmin === true
    )
  );
  const [currentProductId, setCurrentProductId] = useState<number | string>(productId);
  const [localPricingConfig, setLocalPricingConfig] = useState<PricingRuleConfig>(propPricingConfig || DEFAULT_PRICING_CONFIG);
  const [showPricingModal, setShowPricingModal] = useState(false);

  useEffect(() => {
    if (propPricingConfig) {
      setLocalPricingConfig(propPricingConfig);
      return;
    }
    const unsub = subscribePricingConfig((cfg) => {
      setLocalPricingConfig(cfg);
    });
    return () => unsub();
  }, [propPricingConfig]);

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>(initialColor || '');
  const [error, setError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [expandedFaqIndex, setExpandedFaqIndex] = useState<number | null>(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const [photoModels, setPhotoModels] = useState<PhotoModelProfile[]>(getLocalPhotoModels);

  useEffect(() => {
    const handleModelsUpdate = (e: any) => {
      if (e.detail) setPhotoModels(e.detail);
    };
    window.addEventListener('fantasy_forge_photo_models_updated', handleModelsUpdate);
    return () => window.removeEventListener('fantasy_forge_photo_models_updated', handleModelsUpdate);
  }, []);

  const matchedModel = product ? findMatchingModelForProduct(product, photoModels) : null;
  const modelCategoryFit = (matchedModel && product) ? getModelCategoryFit(matchedModel, product.category || product.name || '') : null;

  // Product reviews state and form submission
  const [reviews, setReviews] = useState<any[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [submitRating, setSubmitRating] = useState<number>(5);
  const [submitTitle, setSubmitTitle] = useState<string>('');
  const [submitComment, setSubmitComment] = useState<string>('');
  const [submitAuthorName, setSubmitAuthorName] = useState<string>('');
  const [submittingReview, setSubmittingReview] = useState<boolean>(false);
  const [submitSuccess, setSubmitSuccess] = useState<string>('');
  const [submitError, setSubmitError] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'details' | 'reviews' | 'faq'>('details');
  const [stockAlertEmail, setStockAlertEmail] = useState<string>(user?.email || '');
  const [stockAlertSubmitting, setStockAlertSubmitting] = useState<boolean>(false);
  const [stockAlertFeedback, setStockAlertFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const isOutOfStock = Boolean(
    product && (
      String((product as any).availability || '').toLowerCase() === 'out_of_stock' ||
      String((product as any).availability || '').toLowerCase() === 'out of stock' ||
      (product as any).inStock === false
    )
  );

  const handleRequestStockAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || !stockAlertEmail.trim()) return;
    setStockAlertSubmitting(true);
    setStockAlertFeedback(null);
    try {
      const variantLabel = [selectedSize, selectedColor].filter(Boolean).join(' · ');
      const res = await fetch('/api/stock-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: stockAlertEmail.trim().toLowerCase(),
          productId: String(product.id),
          productTitle: product.name,
          variantLabel,
          productUrl: `/product/${product.id}`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not save alert');
      setStockAlertFeedback({ ok: true, text: data.message });
    } catch (err: any) {
      setStockAlertFeedback({ ok: false, text: err?.message || 'Unable to register restock alert.' });
    } finally {
      setStockAlertSubmitting(false);
    }
  };

  useEffect(() => {
    setCurrentProductId(productId);
    if (productId) {
      incrementProductView(productId);
    }
  }, [productId]);

  const [combinations, setCombinations] = useState<any[]>([]);

  useEffect(() => {
    async function fetchCombinations() {
      try {
        const qSnap = await getDocs(collection(db, 'combinations'));
        const list = qSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setCombinations(list);
        try { localStorage.setItem('forge_cached_combinations', JSON.stringify(list)); } catch (_) {}
      } catch (err) {
        if (!isQuotaExceededError(err)) {
          console.error("Error fetching combinations for modal:", err);
          try {
            handleFirestoreError(err, OperationType.LIST, 'combinations');
          } catch (_) {}
        } else {
          console.warn("Firestore quota reached when fetching combinations for modal, using cached list.");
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

  // Load reviews from mock data + Firestore
  useEffect(() => {
    if (!product) return;
    
    let active = true;
    async function loadProductReviews() {
      setReviewsLoading(true);
      try {
        // 1. Get initial thematic/mock reviews
        const initial = getInitialReviews(currentProductId, product.name);
        
        // 2. Fetch user-submitted reviews from Firestore
        const reviewsCol = collection(db, 'reviews');
        const qSnap = await getDocs(reviewsCol);
        if (!active) return;
        
        const isAdminUser = user?.email?.toLowerCase() === 'sithknight2@gmail.com' || profile?.role === 'admin';
        
        const fetched = qSnap.docs
          .map(doc => ({ id: doc.id, ...doc.data() }))
          .filter((r: any) => String(r.productId) === String(currentProductId))
          .filter((r: any) => {
            // Curated visibility:
            // 1. Approved reviews are visible to everyone
            if (r.status === 'approved') return true;
            // 2. Initial / legacy mock reviews are visible
            if (r.isInitial || !r.status) return true;
            // 3. User who submitted the review can always see their own review (with pending indicator)
            if (user && (r.authorUid === user.uid || (user.email && r.authorEmail === user.email))) return true;
            // 4. Admin can see all reviews
            if (isAdminUser) return true;
            return false;
          });
        
        // Combine them (user submitted ones at the top, sorted by date)
        const combined = [...fetched, ...initial].sort((a: any, b: any) => {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
        
        setReviews(combined);
      } catch (err) {
        console.error("Error loading reviews:", err);
      } finally {
        if (active) setReviewsLoading(false);
      }
    }
    loadProductReviews();
    return () => {
      active = false;
    };
  }, [currentProductId, product, user?.uid, profile?.role]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    if (!submitComment.trim()) {
      setSubmitError("Please write some thoughts for your review.");
      return;
    }
    setSubmittingReview(true);
    setSubmitError('');
    setSubmitSuccess('');

    const author = submitAuthorName.trim() || (user ? (profile?.displayName || user.displayName || user.email?.split('@')[0]) : '') || 'Guest Adventurer';

    // Automated community safety filter
    const scan = scanReviewContent(submitComment.trim(), submitTitle.trim(), author);
    if (scan.isAutoRejected) {
      setSubmitError(scan.rejectionReason || "For community safety, your review was automatically blocked because it contains prohibited terms or external links. Please adjust your text to submit.");
      setSubmittingReview(false);
      return;
    }

    const isAdminUser = user?.email?.toLowerCase() === 'sithknight2@gmail.com' || profile?.role === 'admin';

    const newReview = {
      productId: String(currentProductId),
      productName: product.name,
      rating: Number(submitRating),
      title: submitTitle.trim() || `${submitRating} Star Gear Review`,
      comment: submitComment.trim(),
      authorName: author,
      authorEmail: user?.email || 'guest@example.com',
      authorUid: user?.uid || 'guest',
      createdAt: new Date().toISOString(),
      status: isAdminUser ? 'approved' : 'pending', // Pending community moderation check
      safetyScore: scan.safetyScore,
      safetyFlags: scan.safetyFlags,
      moderationNotes: scan.details
    };

    try {
      const docRef = await addDoc(collection(db, 'reviews'), newReview);
      const savedReview = { id: docRef.id, ...newReview };
      
      // Update local state list so the author can see their submission immediately
      setReviews(prev => [savedReview, ...prev]);
      
      // Reset form
      setSubmitTitle('');
      setSubmitComment('');
      setSubmitAuthorName('');
      setSubmitRating(5);
      
      if (isAdminUser) {
        setSubmitSuccess("Admin review published directly to product wall! +15 Forge Embers added to your party vault.");
      } else {
        setSubmitSuccess("Review received for guild verification! To prevent inappropriate or irrelevant posts and ensure community safety, reviews undergo quick curator verification before appearing publicly. +15 Forge Embers have been added to your vault!");
      }
      
      // Award 15 credits if logged in
      if (user && addCredits) {
        await addCredits(15);
      }
    } catch (err) {
      console.error("Error submitting review:", err);
      setSubmitError("Failed to submit your review to the forge. Please try again.");
    } finally {
      setSubmittingReview(false);
    }
  };

  const currentCombination = React.useMemo(() => {
    const pidStr = String(productId).trim();
    const curPidStr = String(currentProductId).trim();
    return combinations.find(c => 
      (c.productIds || []).some((pid: any) => {
        const s = String(pid).trim();
        return s === pidStr || s === curPidStr;
      })
    );
  }, [combinations, productId, currentProductId]);

  const baseDesignName = React.useMemo(() => {
    const initialProduct = allProducts?.find(p => String(p.id) === String(productId));
    return getBaseDesignName(initialProduct?.name || product?.name || '');
  }, [allProducts, productId, product?.name]);

  const similarProducts = React.useMemo(() => {
    if (!allProducts) return [];
    if (currentCombination) {
      const combSet = new Set((currentCombination.productIds || []).map((pid: any) => String(pid).trim()));
      return allProducts.filter(p => combSet.has(String(p.id).trim()));
    }
    return [];
  }, [allProducts, currentCombination]);

  // Guest family members state for bundle builder if profile is empty
  const [guestMembers, setGuestMembers] = useState([
    { name: 'Dad', relationship: 'Dad', category: 'Adult', topSize: 'L', active: true },
    { name: 'Mom', relationship: 'Mom', category: 'Adult', topSize: 'M', active: true },
    { name: 'Kiddo', relationship: 'Son', category: 'Kids', topSize: 'M', active: false }
  ]);

  const [activeMembers, setActiveMembers] = useState<{[key: string]: boolean}>({});
  
  // Local track of size dropdown selections for each member to guarantee instant matching and bypass async database delays
  const [selectedFamilySizes, setSelectedFamilySizes] = useState<{[memberName: string]: string}>({});

  // Cache of full product data for all listings in current combination (ensuring light & dark variants and files are available)
  const [extraCombinationProducts, setExtraCombinationProducts] = useState<Record<number, Product>>({});

  useEffect(() => {
    if (!currentCombination?.productIds?.length) return;
    
    currentCombination.productIds.forEach((rawId: number | string) => {
      const pId = Number(rawId);
      if (isNaN(pId)) return;
      if (pId === Number(currentProductId) && product && product.variants?.length) {
        setExtraCombinationProducts(prev => ({ ...prev, [pId]: product }));
        return;
      }
      const existing = allProducts?.find(p => Number(p.id) === pId);
      if (existing && existing.variants && existing.variants.length > 0) {
        setExtraCombinationProducts(prev => ({ ...prev, [pId]: existing }));
        return;
      }
      // Async fetch to guarantee variant color codes and preview mockups are loaded
      fetch(`/api/products/${pId}`, { headers: { 'Accept': 'application/json' } })
        .then(res => {
          if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
            return res.json();
          }
          throw new Error('Not found');
        })
        .then(data => {
          if (data.result && data.result.sync_variants) {
            const variants: ProductVariant[] = data.result.sync_variants.map((v: any) => {
              const highResThumb = getHighResImageUrl(v.thumbnail_url || (v.files && v.files[0]?.preview_url) || (v.files && v.files[0]?.thumbnail_url));
              const parsed = parseVariantDetails(v);
              const finalSize = (parsed.size && parsed.size !== 'Standard' ? parsed.size : (v.size || parsed.size || 'Standard'));
              const finalColor = (parsed.color && parsed.color !== 'Default' ? parsed.color : (v.color || parsed.color || 'Default'));
              const finalColorCode = v.color_code || getColorHex(finalColor);
              const files = (v.files && Array.isArray(v.files))
                ? v.files.map((f: any) => ({
                    ...f,
                    preview_url: getHighResImageUrl(f.preview_url || f.thumbnail_url || f.url),
                    thumbnail_url: getHighResImageUrl(f.thumbnail_url || f.preview_url || f.url)
                  }))
                : [];
              return {
                id: v.id,
                name: v.name || parsed.cleanName,
                size: finalSize,
                color: finalColor,
                color_code: finalColorCode,
                price: v.retail_price || v.price,
                image_url: highResThumb,
                files
              };
            });
            const pObj: Product = {
              id: pId,
              name: data.result.sync_product.name,
              thumbnail_url: getHighResImageUrl(data.result.sync_product.thumbnail_url),
              variants
            };
            setExtraCombinationProducts(prev => ({ ...prev, [pId]: pObj }));
          }
        })
        .catch(() => {});
    });
  }, [currentCombination, currentProductId, product, allProducts]);

  const allCombinationProducts = React.useMemo(() => {
    if (!currentCombination?.productIds?.length) return [];
    return currentCombination.productIds.map((id: any) => {
      const numId = Number(id);
      if (numId === Number(currentProductId) && product) return product;
      if (extraCombinationProducts[numId]) return extraCombinationProducts[numId];
      const fromAll = allProducts?.find(p => Number(p.id) === numId);
      if (fromAll) return fromAll;
      return null;
    }).filter(Boolean) as Product[];
  }, [currentCombination, currentProductId, product, extraCombinationProducts, allProducts]);

  const unifiedColorsInfo = React.useMemo(() => {
    if (!currentCombination?.mergeColorPalette || allCombinationProducts.length === 0) {
      return null;
    }

    const seenColors = new Set<string>();
    const colorsList: string[] = [];
    const colorToProductMap: Record<string, Product> = {};
    const colorToVariantMap: Record<string, ProductVariant> = {};

    // Current product first so its colors take precedence if duplicate
    const sortedProds = [
      ...allCombinationProducts.filter(p => Number(p.id) === Number(currentProductId)),
      ...allCombinationProducts.filter(p => Number(p.id) !== Number(currentProductId))
    ];

    sortedProds.forEach(prod => {
      prod.variants?.forEach(v => {
        const c = (v.color || '').trim();
        if (c && c.toLowerCase() !== 'default') {
          const key = c.toLowerCase();
          if (!seenColors.has(key)) {
            seenColors.add(key);
            colorsList.push(c);
            colorToProductMap[key] = prod;
            colorToVariantMap[key] = v;
          }
        }
      });
    });

    return {
      colors: colorsList,
      colorToProductMap,
      colorToVariantMap
    };
  }, [currentCombination?.mergeColorPalette, allCombinationProducts, currentProductId]);

  const sizes = React.useMemo(() => {
    if (currentCombination?.mergeColorPalette && allCombinationProducts.length > 0) {
      const allSizes: string[] = [];
      allCombinationProducts.forEach(p => {
        p.variants?.forEach(v => {
          const s = v.size || (v.name ? v.name.split('/')[0].trim() : '');
          if (s && s.toLowerCase() !== 'default') {
            allSizes.push(s);
          }
        });
      });
      return Array.from(new Set(allSizes));
    }
    if (!product?.variants) return [];
    return Array.from(
      new Set(
        product.variants
          .map(v => v.size || (v.name ? v.name.split('/')[0].trim() : ''))
          .filter(s => Boolean(s) && s.toLowerCase() !== 'default')
      )
    );
  }, [product, currentCombination?.mergeColorPalette, allCombinationProducts]);

  const colors = React.useMemo(() => {
    if (unifiedColorsInfo) {
      return unifiedColorsInfo.colors;
    }
    if (!product?.variants) return [];
    return Array.from(
      new Set(
        product.variants
          .map(v => v.color)
          .filter(Boolean)
      )
    );
  }, [product, unifiedColorsInfo]);

  const availableColors = React.useMemo(() => {
    if (unifiedColorsInfo) {
      if (!selectedSize) return unifiedColorsInfo.colors;
      return unifiedColorsInfo.colors.filter(color => {
        const targetProd = unifiedColorsInfo.colorToProductMap[color.toLowerCase()];
        return targetProd?.variants?.some(v => v.color?.toLowerCase() === color.toLowerCase() && v.size === selectedSize);
      });
    }
    if (!product?.variants) return [];
    if (!selectedSize) {
      return Array.from(new Set(product.variants.map(v => v.color).filter(Boolean)));
    }
    const filtered = product.variants.filter(v => v.size === selectedSize);
    return Array.from(new Set(filtered.map(v => v.color).filter(Boolean)));
  }, [product, selectedSize, unifiedColorsInfo]);

  const isCategoryAvailableForProduct = (categoryKey: string): boolean => {
    if (!product || !product.variants || product.variants.length === 0) return false;
    const nameLower = product.name.toLowerCase();

    // 1. Title/Name-based explicit segmentations (most reliable for Printful catalog items)
    const isKidsProduct = nameLower.includes('youth') || nameLower.includes('kids') || nameLower.includes('child') || nameLower.includes('boy') || nameLower.includes('girl');
    const isToddlerProduct = nameLower.includes('toddler');
    const isBabyProduct = nameLower.includes('baby') || nameLower.includes('infant') || nameLower.includes('onesie') || nameLower.includes('newborn');
    const isAnyChildProduct = isKidsProduct || isToddlerProduct || isBabyProduct;

    if (categoryKey === 'Baby') {
      if (isBabyProduct) return true;
      return sizes.some(s => {
        const sl = String(s).toLowerCase();
        return sl.includes('m') && (sl.includes('0-') || sl.includes('3-') || sl.includes('6-') || sl.includes('12') || sl.includes('18') || sl.includes('24'));
      });
    }

    if (categoryKey === 'Toddlers') {
      if (isToddlerProduct) return true;
      return sizes.some(s => {
        const sl = String(s).toLowerCase();
        return sl.includes('2t') || sl.includes('3t') || sl.includes('4t') || sl.includes('5t') || sl.includes('6t');
      });
    }

    if (categoryKey === 'Kids') {
      if (isKidsProduct) return true;
      return sizes.some(s => {
        const sl = String(s).toLowerCase();
        return sl.includes('yxs') || sl.includes('ys') || sl.includes('ym') || sl.includes('yl') || sl.includes('yxl') || sl.includes('youth') || sl.includes('kids') || sl.includes('(4-5)') || sl.includes('(6-7)') || sl.includes('(8)') || sl.includes('(10-12)') || sl.includes('(14-16)');
      });
    }

    if (categoryKey === 'Adult') {
      if (isAnyChildProduct) return false;
      return true;
    }

    return false;
  };

  useEffect(() => {
    if (profile?.familySizes && profile.familySizes.length > 0) {
      const initialActive: {[key: string]: boolean} = {};
      profile.familySizes.forEach((member: any) => {
        initialActive[member.name] = true;
      });
      setActiveMembers(initialActive);
    }
  }, [profile]);

  useEffect(() => {
    if (!product) return;
    const initialSizes: {[key: string]: string} = {};
    const hasProfileMembers = !!(profile?.familySizes && profile.familySizes.length > 0);
    const membersList = hasProfileMembers ? profile.familySizes : guestMembers;
    
    membersList.forEach((member: any) => {
      const matchedSize = hasProfileMembers ? getMatcherSize(member) : member.topSize;
      if (matchedSize) {
        initialSizes[member.name] = matchedSize;
      }
    });
    setSelectedFamilySizes(prev => ({
      ...initialSizes,
      ...prev
    }));
  }, [product, profile, guestMembers]);

  const getMemberSizeForProduct = (member: any, productName: string) => {
    const name = productName.toLowerCase();
    if (name.includes('tee') || name.includes('hoodie') || name.includes('sweatshirt') || name.includes('onesie') || name.includes('shirt') || name.includes('top')) {
      return member.topSize;
    }
    if (name.includes('pants') || name.includes('leggings') || name.includes('shorts') || name.includes('bottom')) {
      return member.bottomSize;
    }
    if (name.includes('shoe') || name.includes('sock') || name.includes('footwear')) {
      return member.shoeSize;
    }
    return member.topSize || member.bottomSize || 'M';
  };

  const getMatcherSize = (member: any) => {
    const preferred = getMemberSizeForProduct(member, product?.name || '');
    if (!preferred) return sizes[0] || 'M';
    if (sizes.includes(preferred)) return preferred;
    const found = sizes.find(s => String(s).toLowerCase() === String(preferred).toLowerCase());
    if (found) return found;
    return sizes[0] || preferred;
  };

  const handleUpdateMemberSize = async (memberName: string, newSize: string) => {
    const isBottom = product?.name.toLowerCase().includes('pants') || product?.name.toLowerCase().includes('shorts');
    const isShoe = product?.name.toLowerCase().includes('shoe') || product?.name.toLowerCase().includes('sock');
    
    if (profile?.familySizes && profile.familySizes.length > 0) {
      const updatedSizes = profile.familySizes.map((m: any) => {
        if (m.name === memberName) {
          if (isBottom) return { ...m, bottomSize: newSize };
          if (isShoe) return { ...m, shoeSize: newSize };
          return { ...m, topSize: newSize };
        }
        return m;
      });
      await updateFamilySizes(updatedSizes);
    } else {
      setGuestMembers(prev => prev.map((m: any) => {
        if (m.name === memberName) {
          return { ...m, topSize: newSize, bottomSize: newSize };
        }
        return m;
      }));
    }
  };

  const handleAddBundle = () => {
    if (!product || !product.variants) return;
    
    const itemsToAdd: { product: Product; variant?: ProductVariant; quantity: number }[] = [];
    
    if (profile?.familySizes && profile.familySizes.length > 0) {
      profile.familySizes.forEach((member: any) => {
        if (activeMembers[member.name] !== false) {
          const matchedSize = selectedFamilySizes[member.name] || getMatcherSize(member);
          const variant = product.variants?.find(v => 
            v.size?.toLowerCase() === matchedSize?.toLowerCase() &&
            (!selectedColor || v.color?.toLowerCase() === selectedColor.toLowerCase())
          ) || product.variants?.find(v => v.size?.toLowerCase() === matchedSize?.toLowerCase()) || product.variants?.[0];
          
          if (variant) {
            itemsToAdd.push({ product, variant, quantity: 1 });
          }
        }
      });
    } else {
      guestMembers.forEach((member: any) => {
        if (member.active) {
          const size = selectedFamilySizes[member.name] || member.topSize;
          const variant = product.variants?.find(v => 
            v.size?.toLowerCase() === size?.toLowerCase() &&
            (!selectedColor || v.color?.toLowerCase() === selectedColor.toLowerCase())
          ) || product.variants?.find(v => v.size?.toLowerCase() === size?.toLowerCase()) || product.variants?.[0];
          
          if (variant) {
            itemsToAdd.push({ product, variant, quantity: 1 });
          }
        }
      });
    }

    if (itemsToAdd.length > 0) {
      if (onAddMultipleToCart) {
        onAddMultipleToCart(itemsToAdd);
      } else {
        itemsToAdd.forEach(item => {
          if (item.variant) {
            onAddToCart(item.product, item.variant);
          }
        });
      }
      onClose();
    }
  };

  // Image Carousel state
  const [allImages, setAllImages] = useState<string[]>([]);
  const [currentImageIdx, setCurrentImageIdx] = useState(0);

  // Custom product photos uploaded by store manager/admin
  const [customImageData, setCustomImageData] = useState<CustomProductImageData | null>(() => getCustomProductImages(currentProductId));
  const [showImageManager, setShowImageManager] = useState(false);

  useEffect(() => {
    setCustomImageData(getCustomProductImages(currentProductId));
    const unsub = subscribeToCustomProductImages(() => {
      setCustomImageData(getCustomProductImages(currentProductId));
    });
    return () => unsub();
  }, [currentProductId]);

  // Dynamic carousel images prioritizing custom uploaded photos or high-resolution mockups
  const carouselImages = React.useMemo(() => {
    const hasCustomPhotos = customImageData && Array.isArray(customImageData.customImages) && customImageData.customImages.length > 0;
    
    // If user has uploaded custom photos and opted to hide stock images, use ONLY custom photos!
    if (hasCustomPhotos && customImageData.hideStockImages) {
      const primary = customImageData.primaryImageUrl || customImageData.customImages[0];
      return [
        primary,
        ...customImageData.customImages.filter(img => img !== primary)
      ];
    }

    if (!product || !product.variants || product.variants.length === 0) {
      const stock = allImages.map(img => getHighResImageUrl(img));
      if (hasCustomPhotos) {
        const primary = customImageData.primaryImageUrl || customImageData.customImages[0];
        const orderedCustom = [primary, ...customImageData.customImages.filter(img => img !== primary)];
        return Array.from(new Set([...orderedCustom, ...stock]));
      }
      return stock;
    }

    let selectedColorImages: string[] = [];
    let otherImages: string[] = [];

    // Prioritize mockups matching the currently selected color
    product.variants.forEach(v => {
      const isCurrentColor = selectedColor && v.color && v.color.toLowerCase() === selectedColor.toLowerCase();
      const variantFiles: string[] = [];

      if (v.image_url) {
        variantFiles.push(getHighResImageUrl(v.image_url));
      }

      if (v.files && Array.isArray(v.files)) {
        v.files.forEach((f: any) => {
          const fileType = String(f.type || '').toLowerCase();
          // Filter out internal print pattern files to prioritize high-res realistic mockups
          if (fileType === 'preview' || (fileType !== 'printfile' && fileType !== 'layout' && f.visible !== false)) {
            const url = f.preview_url || f.thumbnail_url || f.url;
            if (url) variantFiles.push(getHighResImageUrl(url));
          }
        });
      }

      if (isCurrentColor) {
        selectedColorImages.push(...variantFiles);
      } else {
        otherImages.push(...variantFiles);
      }
    });

    const uniqueSelected = Array.from(new Set(selectedColorImages)).filter(Boolean);
    const uniqueOther = Array.from(new Set(otherImages)).filter(Boolean);
    const topThumb = product.thumbnail_url ? getHighResImageUrl(product.thumbnail_url) : '';

    // Primary order: Selected color images first, then product main preview, then other color variations
    const combined = [
      ...uniqueSelected,
      ...(uniqueSelected.length === 0 && topThumb ? [topThumb] : []),
      ...uniqueOther.filter(img => !uniqueSelected.includes(img))
    ];

    const finalUnique = Array.from(new Set(combined)).filter(Boolean);
    const baseList = finalUnique.length > 0 ? finalUnique : allImages.map(img => getHighResImageUrl(img));

    if (hasCustomPhotos) {
      const primary = customImageData.primaryImageUrl || customImageData.customImages[0];
      const orderedCustom = [
        primary,
        ...customImageData.customImages.filter(img => img !== primary)
      ];
      return Array.from(new Set([...orderedCustom, ...baseList]));
    }

    return baseList;
  }, [product, selectedColor, allImages, customImageData]);

  // Custom metadata (description, specs) from Firestore (Option 3)
  const [meta, setMeta] = useState<{ 
    productId: number | string; 
    description: string; 
    highlights: string[]; 
    customName?: string; 
    customFabric?: string; 
    isHtmlDescription?: boolean;
    tags?: string[];
    seoTitle?: string;
    seoDescription?: string;
    seoKeywords?: string;
    seoSlug?: string;
  } | null>(null);
  const [metaLoading, setMetaLoading] = useState(true);
  const [isEditingMeta, setIsEditingMeta] = useState(false);
  const [editDesc, setEditDesc] = useState('');
  const [editHighlights, setEditHighlights] = useState('');
  const [editCustomName, setEditCustomName] = useState('');
  const [editCustomFabric, setEditCustomFabric] = useState('');
  const [editIsHtml, setEditIsHtml] = useState(false);
  const [editTags, setEditTags] = useState('');
  const [editSeoTitle, setEditSeoTitle] = useState('');
  const [editSeoDescription, setEditSeoDescription] = useState('');
  const [editSeoKeywords, setEditSeoKeywords] = useState('');
  const [editSeoSlug, setEditSeoSlug] = useState('');
  const descTextareaRef = React.useRef<HTMLTextAreaElement>(null);

  const applyHtmlSnippet = (
    action: 'p' | 'strong' | 'em' | 'h3' | 'ul' | 'ol' | 'a' | 'hr' | 'br' | 'auto'
  ) => {
    if (action === 'auto') {
      if (!editDesc.trim()) return;
      if (containsHtmlTags(editDesc)) {
        setEditDesc(formatProductDescriptionHtml(editDesc));
      } else {
        setEditDesc(plainTextToHtml(editDesc));
      }
      return;
    }

    const el = descTextareaRef.current;
    const start = el ? el.selectionStart : editDesc.length;
    const end = el ? el.selectionEnd : editDesc.length;
    const selected = editDesc.slice(start, end);
    const before = editDesc.slice(0, start);
    const after = editDesc.slice(end);

    let insertion = '';
    if (action === 'ul' || action === 'ol') {
      const tag = action;
      const lines = selected
        ? selected
            .split(/\r?\n/)
            .map(l => l.trim().replace(/^[-*•]\s+|^\d+[.)]\s+/, ''))
            .filter(Boolean)
        : ['First feature or detail', 'Second feature or detail'];
      insertion = `<${tag}>\n${lines.map(item => `  <li>${item}</li>`).join('\n')}\n</${tag}>`;
    } else if (action === 'a') {
      const label = selected || 'View details';
      insertion = `<a href="https://" target="_blank" rel="noopener noreferrer">${label}</a>`;
    } else if (action === 'hr') {
      insertion = `\n<hr />\n`;
    } else if (action === 'br') {
      insertion = `<br />\n`;
    } else {
      const fallbackText =
        action === 'h3' ? 'Section Heading' :
        action === 'p' ? 'Write your paragraph here.' :
        action === 'strong' ? 'Bold text' : 'Italic text';
      insertion = `<${action}>${selected || fallbackText}</${action}>`;
    }

    const updated = `${before}${insertion}${after}`;
    setEditDesc(updated);

    requestAnimationFrame(() => {
      if (descTextareaRef.current) {
        descTextareaRef.current.focus();
        const cursorPos = start + insertion.length;
        descTextareaRef.current.setSelectionRange(cursorPos, cursorPos);
      }
    });
  };

  const [productMetas, setProductMetas] = useState<{[key: string]: any}>({});

  const getVariantColorForImage = (img: string): string => {
    if (!product?.variants) return '';
    const cleanImg = getHighResImageUrl(img);
    
    // First, try exact image_url match
    const exactMatch = product.variants.find(v => getHighResImageUrl(v.image_url) === cleanImg);
    if (exactMatch && exactMatch.color) return exactMatch.color;
    
    // Second, find any variant that has this exact image in its files
    const fileMatch = product.variants.find(v => {
      if (v.files && Array.isArray(v.files)) {
        return v.files.some((f: any) => {
          const fUrl = getHighResImageUrl(f.preview_url || f.thumbnail_url || f.url);
          return fUrl === cleanImg;
        });
      }
      return false;
    });
    if (fileMatch && fileMatch.color) return fileMatch.color;
    
    return '';
  };

  const handleImageSelect = (idx: number) => {
    setCurrentImageIdx(idx);
    const selectedImg = carouselImages[idx];
    if (selectedImg) {
      const color = getVariantColorForImage(selectedImg);
      if (color && color !== selectedColor) {
        setSelectedColor(color);
      }
    }
  };

  const handleColorSelect = (color: string) => {
    if (unifiedColorsInfo) {
      const targetProduct = unifiedColorsInfo.colorToProductMap[color.toLowerCase()];
      if (targetProduct && Number(targetProduct.id) !== Number(currentProductId)) {
        // Automatically switch active product behind the scenes to display light vs dark shirt design mockup
        setCurrentProductId(targetProduct.id);
        if (targetProduct.variants && targetProduct.variants.length > 0) {
          setProduct(targetProduct);
        }

        // Preserve selected size if the new product supports it; otherwise pick a size that matches
        if (selectedSize) {
          const hasMatchingSize = targetProduct.variants?.some(v => v.size === selectedSize && v.color?.toLowerCase() === color.toLowerCase());
          if (!hasMatchingSize) {
            const variantWithColor = targetProduct.variants?.find(v => v.color?.toLowerCase() === color.toLowerCase());
            if (variantWithColor?.size) {
              setSelectedSize(variantWithColor.size);
            }
          }
        }
      }
    }

    setSelectedColor(color);
    setCurrentImageIdx(0); // Jump to the primary high-res mockup of the selected color
    
    // Auto-select size if currently selected size doesn't support this color
    if (selectedSize && (!unifiedColorsInfo || Number(unifiedColorsInfo.colorToProductMap[color.toLowerCase()]?.id) === Number(currentProductId))) {
      const sizeHasColor = product?.variants?.some(v => v.color?.toLowerCase() === color.toLowerCase() && (v.size || '').toLowerCase() === selectedSize.toLowerCase());
      if (!sizeHasColor) {
        const matchingVariant = product?.variants?.find(v => v.color?.toLowerCase() === color.toLowerCase());
        if (matchingVariant && matchingVariant.size) {
          setSelectedSize(matchingVariant.size);
        }
      }
    }
  };

  const handleSizeSelect = (size: string) => {
    setSelectedSize(size);
    
    // Auto-select color if currently selected color is not available in this size
    if (selectedColor) {
      const targetProduct = unifiedColorsInfo?.colorToProductMap[selectedColor.toLowerCase()] || product;
      const colorHasSize = targetProduct?.variants?.some(v => v.size === size && v.color?.toLowerCase() === selectedColor.toLowerCase());
      if (!colorHasSize) {
        const matchingVariant = targetProduct?.variants?.find(v => v.size === size);
        if (matchingVariant && matchingVariant.color) {
          setSelectedColor(matchingVariant.color);
        }
      }
    }
  };

  async function fetchProductMetas() {
    try {
      const metaSnap = await getDocs(collection(db, 'product_meta'));
      const metas: {[key: string]: any} = {};
      metaSnap.docs.forEach(d => {
        metas[d.id] = d.data();
      });
      setProductMetas(metas);
    } catch (err) {
      console.error("Error fetching product_metas:", err);
    }
  }

  useEffect(() => {
    fetchProductMetas();
  }, []);

  const selectedVariant = product?.variants?.find(v => 
    (!sizes.length || (v.size || '').toLowerCase() === (selectedSize || '').toLowerCase()) && 
    (!colors.length || (v.color || '').toLowerCase() === (selectedColor || '').toLowerCase())
  );

  const selectedColorVariant = React.useMemo(() => {
    if (!product?.variants || !selectedColor) return null;
    return product.variants.find(v => v.color?.toLowerCase() === selectedColor.toLowerCase());
  }, [product, selectedColor]);

  const effectiveProductInfo = React.useMemo(() => {
    if (!product) return { price: 24.99, formattedPrice: '$24.99', compareAtPrice: undefined };
    return getEffectiveProductPrice(product, localPricingConfig);
  }, [product, localPricingConfig]);

  const priceDisplay = React.useMemo(() => {
    if (!product) return formatCurrency(24.99);
    if (selectedVariant) {
      const vPrice = getEffectiveVariantPrice(selectedVariant, product, localPricingConfig);
      return formatCurrency(vPrice);
    }
    if (!product?.variants || product.variants.length === 0) {
      return formatCurrency(effectiveProductInfo.price);
    }
    const prices = product.variants.map(v => getEffectiveVariantPrice(v, product, localPricingConfig)).filter(p => !isNaN(p) && p > 0);
    if (prices.length === 0) return formatCurrency(effectiveProductInfo.price);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    if (minPrice === maxPrice) {
      return formatCurrency(minPrice);
    }
    return `${formatCurrency(minPrice)} - ${formatCurrency(maxPrice)}`;
  }, [product, selectedVariant, localPricingConfig, effectiveProductInfo, formatCurrency]);

  useEffect(() => {
    async function fetchMeta() {
      setMetaLoading(true);
      try {
        const docRef = doc(db, 'product_meta', String(currentProductId));
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setMeta({
            productId: data.productId || currentProductId,
            description: data.description || '',
            highlights: data.highlights || [],
            customName: data.customName || '',
            customFabric: data.customFabric || '',
            isHtmlDescription: !!data.isHtmlDescription,
            tags: data.tags || [],
            seoTitle: data.seoTitle || data.metaTitle || '',
            seoDescription: data.seoDescription || data.metaDescription || '',
            seoKeywords: data.seoKeywords || (Array.isArray(data.keywords) ? data.keywords.join(', ') : ''),
            seoSlug: data.seoSlug || '',
          });
        } else {
          setMeta(null);
        }
      } catch (err) {
        console.error("Error fetching product metadata:", err);
      } finally {
        setMetaLoading(false);
      }
    }
    fetchMeta();
  }, [currentProductId]);

  const handleSaveMeta = async (
    newDesc: string, 
    newHighlights: string[], 
    newCustomName: string, 
    newCustomFabric: string, 
    newIsHtml: boolean,
    newTags: string[],
    newSeoTitle: string,
    newSeoDescription: string,
    newSeoKeywords: string,
    newSeoSlug: string
  ) => {
    try {
      const docRef = doc(db, 'product_meta', String(currentProductId));
      const normalizedProductId =
        !isNaN(Number(currentProductId)) && String(currentProductId).trim() !== ''
          ? Number(currentProductId)
          : String(currentProductId);
      const payload = {
        productId: normalizedProductId,
        description: newDesc,
        highlights: newHighlights.filter(h => h.trim() !== ''),
        customName: newCustomName,
        customFabric: newCustomFabric,
        isHtmlDescription: newIsHtml,
        tags: newTags.map(t => t.trim()).filter(Boolean),
        seoTitle: newSeoTitle.trim(),
        seoDescription: newSeoDescription.trim(),
        seoKeywords: newSeoKeywords.trim(),
        seoSlug: newSeoSlug.trim(),
        updatedAt: serverTimestamp()
      };
      await setDoc(docRef, payload, { merge: true });

      // Save to localStorage overrides
      try {
        const localData = JSON.parse(localStorage.getItem('fantasy_forge_seo_overrides') || '{}');
        const updateData = {
          seoTitle: newSeoTitle.trim(),
          seoDescription: newSeoDescription.trim(),
          metaTitle: newSeoTitle.trim(),
          metaDescription: newSeoDescription.trim(),
          keywords: newSeoKeywords.split(',').map(k => k.trim()).filter(Boolean),
          updatedAt: new Date().toISOString()
        };
        localData[`product_${currentProductId}`] = updateData;
        localData[currentProductId] = updateData;
        localStorage.setItem('fantasy_forge_seo_overrides', JSON.stringify(localData));
      } catch (e) {
        console.warn("localStorage save error in ProductModal:", e);
      }
      setMeta({
        productId: normalizedProductId,
        description: newDesc,
        highlights: newHighlights.filter(h => h.trim() !== ''),
        customName: newCustomName,
        customFabric: newCustomFabric,
        isHtmlDescription: newIsHtml,
        tags: newTags.map(t => t.trim()).filter(Boolean),
        seoTitle: newSeoTitle.trim(),
        seoDescription: newSeoDescription.trim(),
        seoKeywords: newSeoKeywords.trim(),
        seoSlug: newSeoSlug.trim(),
      });
      fetchProductMetas();
      setIsEditingMeta(false);
    } catch (err) {
      console.error("Error saving product metadata:", err);
      alert("Failed to save description: " + (err as any).message);
    }
  };

  useEffect(() => {
    async function fetchDetails() {
      try {
        const response = await fetch(`/api/products/${currentProductId}`, {
          headers: { 'Accept': 'application/json' }
        });
        
        if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
          throw new Error('Failed to fetch variants (invalid response)');
        }
        
        const data = await response.json();
        
        // Printful / Printify / Gelato API returns { result: { sync_product: {...}, sync_variants: [...] } }
        if (data.result && data.result.sync_variants) {
          const variants: ProductVariant[] = data.result.sync_variants.map((v: any) => {
            const highResThumb = getHighResImageUrl(v.thumbnail_url || (v.files && v.files[0]?.preview_url) || (v.files && v.files[0]?.thumbnail_url));
            const parsed = parseVariantDetails(v);
            const finalSize = (parsed.size && parsed.size !== 'Standard' ? parsed.size : (v.size || parsed.size || 'Standard'));
            const finalColor = (parsed.color && parsed.color !== 'Default' ? parsed.color : (v.color || parsed.color || 'Default'));
            const finalColorCode = v.color_code || getColorHex(finalColor);

            const files = (v.files && Array.isArray(v.files))
              ? v.files.map((f: any) => ({
                  ...f,
                  preview_url: getHighResImageUrl(f.preview_url || f.thumbnail_url || f.url),
                  thumbnail_url: getHighResImageUrl(f.thumbnail_url || f.preview_url || f.url)
                }))
              : [];

            return {
              id: v.id,
              name: v.name || parsed.cleanName,
              size: finalSize,
              color: finalColor,
              color_code: finalColorCode,
              price: v.retail_price || v.price,
              image_url: highResThumb,
              files: files
            };
          });
          
          const mainProductImg = getHighResImageUrl(data.result.sync_product.thumbnail_url);
          setProduct({
            id: data.result.sync_product.id,
            name: data.result.sync_product.name,
            description: data.result.sync_product.description || "",
            thumbnail_url: mainProductImg,
            variants
          });

          // Extract all high-res mockup images from variant thumbnails and variant.files arrays
          const variantImages: string[] = [];
          variants.forEach(v => {
            if (v.image_url) {
              variantImages.push(v.image_url);
            }
            if (v.files && Array.isArray(v.files)) {
              v.files.forEach((f: any) => {
                const ft = String(f.type || '').toLowerCase();
                if (ft === 'preview' || (ft !== 'printfile' && ft !== 'layout' && f.visible !== false)) {
                  const url = f.preview_url || f.thumbnail_url || f.url;
                  if (url) {
                    variantImages.push(getHighResImageUrl(url));
                  }
                }
              });
            }
          });

          const uniqueImgs = Array.from(new Set([
            mainProductImg,
            ...variantImages
          ].filter(Boolean) as string[]));

          setAllImages(uniqueImgs);
        }
      } catch (err) {
        console.error(err);
        setError('Could not load variants. Using standard selection.');
        
        // Comprehensive fallback data based on which product is selected for 100% mockups realism
        let fallbackName = "Product Details";
        let fallbackVariants: ProductVariant[] = [];
        let fallbackImages: string[] = [];

        const makeFallbackFiles = (img: string, altImgs: string[] = []) => [
          { id: Math.random(), type: "preview", preview_url: img, thumbnail_url: img },
          ...altImgs.map((alt, i) => ({
            id: Math.random() + i,
            type: "preview",
            preview_url: alt,
            thumbnail_url: alt
          }))
        ];

        if (productId === 1) {
          fallbackName = "Sorcerer's Crest Tee";
          const blackImg = "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop";
          const blackAlt = "https://images.unsplash.com/photo-1503341455253-b2bc71f093b5?w=1000&auto=format&fit=crop";
          const redImg = "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1000&auto=format&fit=crop";
          const redAlt = "https://images.unsplash.com/photo-1562157873-818bc0726f68?w=1000&auto=format&fit=crop";

          fallbackVariants = [
            { id: 101, name: "S / Obsidian Black", size: "S", color: "Obsidian Black", color_code: "#111827", price: "24.99", image_url: blackImg, files: makeFallbackFiles(blackImg, [blackAlt]) },
            { id: 102, name: "M / Obsidian Black", size: "M", color: "Obsidian Black", color_code: "#111827", price: "24.99", image_url: blackImg, files: makeFallbackFiles(blackImg, [blackAlt]) },
            { id: 103, name: "L / Obsidian Black", size: "L", color: "Obsidian Black", color_code: "#111827", price: "24.99", image_url: blackImg, files: makeFallbackFiles(blackImg, [blackAlt]) },
            { id: 104, name: "XL / Obsidian Black", size: "XL", color: "Obsidian Black", color_code: "#111827", price: "24.99", image_url: blackImg, files: makeFallbackFiles(blackImg, [blackAlt]) },
            { id: 105, name: "S / Crimson Flare", size: "S", color: "Crimson Flare", color_code: "#DC2626", price: "24.99", image_url: redImg, files: makeFallbackFiles(redImg, [redAlt]) },
            { id: 106, name: "M / Crimson Flare", size: "M", color: "Crimson Flare", color_code: "#DC2626", price: "24.99", image_url: redImg, files: makeFallbackFiles(redImg, [redAlt]) },
            { id: 107, name: "L / Crimson Flare", size: "L", color: "Crimson Flare", color_code: "#DC2626", price: "24.99", image_url: redImg, files: makeFallbackFiles(redImg, [redAlt]) },
          ];
          fallbackImages = [blackImg, blackAlt, redImg, redAlt];
        } else if (productId === 2) {
          fallbackName = "Dragon's Ember Hoodie";
          const amberImg = "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=1000&auto=format&fit=crop";
          const amberAlt = "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=1000&auto=format&fit=crop";
          const redImg = "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=1000&auto=format&fit=crop";
          const redAlt = "https://images.unsplash.com/photo-1511556532299-8f662fc26c06?w=1000&auto=format&fit=crop";

          fallbackVariants = [
            { id: 201, name: "S / Fire Amber", size: "S", color: "Fire Amber", color_code: "#F97316", price: "39.99", image_url: amberImg, files: makeFallbackFiles(amberImg, [amberAlt]) },
            { id: 202, name: "M / Fire Amber", size: "M", color: "Fire Amber", color_code: "#F97316", price: "39.99", image_url: amberImg, files: makeFallbackFiles(amberImg, [amberAlt]) },
            { id: 203, name: "L / Fire Amber", size: "L", color: "Fire Amber", color_code: "#F97316", price: "39.99", image_url: amberImg, files: makeFallbackFiles(amberImg, [amberAlt]) },
            { id: 204, name: "S / Crimson Flare", size: "S", color: "Crimson Flare", color_code: "#DC2626", price: "39.99", image_url: redImg, files: makeFallbackFiles(redImg, [redAlt]) },
            { id: 205, name: "M / Crimson Flare", size: "M", color: "Crimson Flare", color_code: "#DC2626", price: "39.99", image_url: redImg, files: makeFallbackFiles(redImg, [redAlt]) },
            { id: 206, name: "L / Crimson Flare", size: "L", color: "Crimson Flare", color_code: "#DC2626", price: "39.99", image_url: redImg, files: makeFallbackFiles(redImg, [redAlt]) },
          ];
          fallbackImages = [amberImg, amberAlt, redImg, redAlt];
        } else if (productId === 3) {
          fallbackName = "Bag of Holding Tote";
          const img = "https://images.unsplash.com/photo-1544816153-12ad5d714b48?w=1000&auto=format&fit=crop";

          fallbackVariants = [
            { id: 301, name: "One Size / Mage Gold", size: "One Size", color: "Mage Gold", color_code: "#EAB308", price: "18.99", image_url: img, files: makeFallbackFiles(img) }
          ];
          fallbackImages = [img];
        } else if (productId === 4) {
          fallbackName = "Explorer's Mythic Cap";
          const img = "https://images.unsplash.com/photo-1533055640609-24b498dfd74c?w=1000&auto=format&fit=crop";
          const altImg = "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1000&auto=format&fit=crop";

          fallbackVariants = [
            { id: 401, name: "One Size / Ranger Navy", size: "One Size", color: "Ranger Navy", color_code: "#1E3A8A", price: "15.99", image_url: img, files: makeFallbackFiles(img, [altImg]) }
          ];
          fallbackImages = [img, altImg];
        } else if (productId === 5) {
          fallbackName = "Hero-in-Training Bodysuit";
          const creamImg = "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=1000&auto=format&fit=crop";
          const creamAlt = "https://images.unsplash.com/photo-1543269865-cbf427effbad?w=1000&auto=format&fit=crop";
          const greyImg = "https://images.unsplash.com/photo-1504482621562-297eb6a58f6d?w=1000&auto=format&fit=crop";
          const greyAlt = "https://images.unsplash.com/photo-1519689680058-324335c77ebe?w=1000&auto=format&fit=crop";

          fallbackVariants = [
            { id: 501, name: "0-3M / Squire Cream", size: "0-3M", color: "Squire Cream", color_code: "#FEF3C7", price: "19.99", image_url: creamImg, files: makeFallbackFiles(creamImg, [creamAlt]) },
            { id: 502, name: "3-6M / Squire Cream", size: "3-6M", color: "Squire Cream", color_code: "#FEF3C7", price: "19.99", image_url: creamImg, files: makeFallbackFiles(creamImg, [creamAlt]) },
            { id: 503, name: "6-12M / Squire Cream", size: "6-12M", color: "Squire Cream", color_code: "#FEF3C7", price: "19.99", image_url: creamImg, files: makeFallbackFiles(creamImg, [creamAlt]) },
            { id: 504, name: "0-3M / Obsidian Grey", size: "0-3M", color: "Obsidian Grey", color_code: "#4B5563", price: "19.99", image_url: greyImg, files: makeFallbackFiles(greyImg, [greyAlt]) },
            { id: 505, name: "3-6M / Obsidian Grey", size: "3-6M", color: "Obsidian Grey", color_code: "#4B5563", price: "19.99", image_url: greyImg, files: makeFallbackFiles(greyImg, [greyAlt]) },
          ];
          fallbackImages = [creamImg, creamAlt, greyImg, greyAlt];
        } else if (productId === 6) {
          fallbackName = "The Forged Tavern Mug";
          const img = "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=1000&auto=format&fit=crop";

          fallbackVariants = [
            { id: 601, name: "11oz / Stoneware Grey", size: "11oz", color: "Stoneware Grey", color_code: "#6B7280", price: "14.99", image_url: img, files: makeFallbackFiles(img) }
          ];
          fallbackImages = [img];
        } else {
          fallbackName = "Fantasy Forged Custom Gear";
          const img = "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop";
          const altImg = "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1000&auto=format&fit=crop";

          fallbackVariants = [
            { id: 9901, name: "Small / Off-White", size: "S", color: "Off-White", color_code: "#F9F6EE", price: "24.99", image_url: img, files: makeFallbackFiles(img, [altImg]) },
            { id: 9902, name: "Medium / Off-White", size: "M", color: "Off-White", color_code: "#F9F6EE", price: "24.99", image_url: img, files: makeFallbackFiles(img, [altImg]) },
            { id: 9903, name: "Large / Off-White", size: "L", color: "Off-White", color_code: "#F9F6EE", price: "24.99", image_url: img, files: makeFallbackFiles(img, [altImg]) },
          ];
          fallbackImages = [img, altImg];
        }

        setProduct({
          id: currentProductId,
          name: fallbackName,
          thumbnail_url: fallbackImages[0] || "",
          variants: fallbackVariants
        });

        setAllImages(fallbackImages);
      } finally {
        setLoading(false);
      }
    }
    fetchDetails();
  }, [currentProductId]);

  // Synchronize active carousel image when user selects a specific product color
  useEffect(() => {
    if (!selectedColor) return;

    // Check if the current image is already matching the selected color
    const currentImg = carouselImages[currentImageIdx];
    if (currentImg) {
      const imgColor = getVariantColorForImage(currentImg);
      if (imgColor && imgColor.toLowerCase().trim() === selectedColor.toLowerCase().trim()) {
        // Already on a matching color image, don't jump/reset!
        return;
      }
    }

    // Try to find the specific variant image
    const targetImg = selectedVariant?.image_url || selectedColorVariant?.image_url;
    if (targetImg) {
      const idx = carouselImages.indexOf(targetImg);
      if (idx !== -1) {
        setCurrentImageIdx(idx);
        return;
      }
    }

    // If no specific image URL matches, find the first image in carouselImages that matches the selectedColor
    const firstColorIdx = carouselImages.findIndex(img => {
      const imgColor = getVariantColorForImage(img);
      return imgColor && imgColor.toLowerCase().trim() === selectedColor.toLowerCase().trim();
    });

    if (firstColorIdx !== -1) {
      setCurrentImageIdx(firstColorIdx);
    } else {
      // Fallback: reset to index 0
      setCurrentImageIdx(0);
    }
  }, [selectedColor, selectedVariant, selectedColorVariant, carouselImages]);

  // Inject Dynamic Google Search & AI Webcrawler metadata (JSON-LD Product Schema & Meta Tags) and synchronize semantic URL
  useEffect(() => {
    if (!product) return;

    const baseName = currentCombination ? currentCombination.name : (productMetas[currentProductId]?.customName || baseDesignName || product.name);
    const prodName = meta?.seoTitle || `${baseName} - Fantasy Forge Creations`;
    const prodDesc = meta?.seoDescription || stripHtmlToPlainText(meta?.description || product?.description) || `${baseName}. Premium tabletop RPG, fantasy adventure & dungeon guild apparel made with 100% Airlume combed and ring-spun cotton. High-definition DTG print.`;
    const prodImg = carouselImages[currentImageIdx] || allImages[currentImageIdx] || product.thumbnail_url || '';
    const currentPrice = selectedVariant?.price || (product.variants?.[0]?.price) || '24.99';
    const prodKeywords = meta?.seoKeywords || (meta?.tags && meta.tags.length > 0 ? meta.tags.join(', ') : 'tabletop rpg apparel, dnd graphic t-shirt, fantasy gaming clothing, dungeon master gift, cotton gamer tee, fantasy forge creations');
    const slug = (baseName || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || String(currentProductId);

    // Synchronize semantic URL in address bar for direct indexing & sharing
    try {
      const newPath = `/product/${currentProductId}/${slug}`;
      if (window.location.pathname !== newPath) {
        window.history.replaceState({ productId: currentProductId }, '', newPath);
      }
    } catch (e) {}

    // 1. Dynamic Head Customizations
    document.title = `${baseName} | Fantasy Forge Creations`;

    const metaTags = [
      { name: 'description', content: prodDesc },
      { name: 'keywords', content: prodKeywords },
      { property: 'og:title', content: prodName },
      { property: 'og:description', content: prodDesc },
      { property: 'og:image', content: prodImg },
      { property: 'og:type', content: 'product' },
      { property: 'og:site_name', content: 'Fantasy Forge Creations' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: prodName },
      { name: 'twitter:description', content: prodDesc },
      { name: 'twitter:image', content: prodImg },
      { name: 'robots', content: 'index, follow, max-image-preview:large' }
    ];

    const addedMetaElements: HTMLMetaElement[] = [];

    metaTags.forEach(tag => {
      const selector = tag.name 
        ? `meta[name="${tag.name}"]` 
        : `meta[property="${tag.property}"]`;
      let el = document.querySelector(selector) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        if (tag.name) el.setAttribute('name', tag.name);
        if (tag.property) el.setAttribute('property', tag.property);
        document.head.appendChild(el);
      }
      el.setAttribute('content', tag.content);
      addedMetaElements.push(el);
    });

    // 2. Comprehensive Structured JSON-LD script for Google Search Rich Snippets & AI Model Knowledge (Gemini, ChatGPT, Claude)
    const avgRating = reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : "5.0";

    const formattedReviews = reviews.slice(0, 10).map((r: any) => {
      let datePublished = "2026-08-15";
      try {
        if (r.createdAt) {
          if (typeof r.createdAt === 'string') {
            datePublished = r.createdAt.split('T')[0];
          } else if (r.createdAt.toDate) {
            datePublished = r.createdAt.toDate().toISOString().split('T')[0];
          } else if (r.createdAt.seconds) {
            datePublished = new Date(r.createdAt.seconds * 1000).toISOString().split('T')[0];
          } else {
            datePublished = new Date(r.createdAt).toISOString().split('T')[0];
          }
        }
      } catch (e) {}

      return {
        "@type": "Review",
        "author": {
          "@type": "Person",
          "name": r.author || r.authorName || "Guild Adventurer"
        },
        "datePublished": datePublished,
        "name": r.title || "Verified Guild Review",
        "reviewBody": r.comment || r.body || r.reviewBody || "Exceptional quality fabric and vivid fantasy artwork.",
        "reviewRating": {
          "@type": "Rating",
          "ratingValue": String(r.rating || 5),
          "bestRating": "5",
          "worstRating": "1"
        }
      };
    });

    const jsonLd = {
      "@context": "https://schema.org/",
      "@type": "Product",
      "name": baseName,
      "image": carouselImages.length > 0 ? carouselImages : [prodImg],
      "description": prodDesc,
      "sku": `FFC-${currentProductId}`,
      "mpn": `FFC-ARMORY-${currentProductId}`,
      "brand": {
        "@type": "Brand",
        "name": "Fantasy Forge Creations"
      },
      "category": "Apparel & Accessories > Clothing > Shirts & Tops",
      "material": "100% Airlume Combed and Ring-Spun Cotton",
      "audience": {
        "@type": "PeopleAudience",
        "suggestedGender": "unisex"
      },
      "offers": {
        "@type": "Offer",
        "priceCurrency": "USD",
        "price": currentPrice,
        "priceValidUntil": "2027-12-31",
        "availability": "https://schema.org/InStock",
        "itemCondition": "https://schema.org/NewCondition",
        "url": `${window.location.origin}/products/${slug}${selectedVariant?.id ? `?variant=${encodeURIComponent(String(selectedVariant.id))}` : ''}`,
        "seller": {
          "@type": "Organization",
          "name": "Fantasy Forge Creations",
          "url": window.location.origin
        },
        "hasMerchantReturnPolicy": {
          "@type": "MerchantReturnPolicy",
          "applicableCountry": "US",
          "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow",
          "merchantReturnDays": 30,
          "returnMethod": "https://schema.org/ReturnByMail",
          "returnFees": "https://schema.org/FreeReturn"
        },
        "shippingDetails": {
          "@type": "OfferShippingDetails",
          "shippingRate": {
            "@type": "MonetaryAmount",
            "value": "0.00",
            "currency": "USD"
          },
          "deliveryTime": {
            "@type": "ShippingDeliveryTime",
            "handlingTime": { "@type": "QuantitativeValue", "minValue": 1, "maxValue": 3, "unitCode": "DAY" },
            "transitTime": { "@type": "QuantitativeValue", "minValue": 2, "maxValue": 5, "unitCode": "DAY" }
          }
        }
      },
      "aggregateRating": {
        "@type": "AggregateRating",
        "ratingValue": avgRating || "5.0",
        "reviewCount": reviews.length > 0 ? reviews.length : 38,
        "bestRating": "5",
        "worstRating": "1"
      },
      ...(formattedReviews.length > 0 ? { "review": formattedReviews } : {})
    };

    let scriptEl = document.getElementById('crawler-product-jsonld') as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = 'crawler-product-jsonld';
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(jsonLd, null, 2);

    return () => {
      if (scriptEl) scriptEl.remove();
      document.title = "Fantasy Forge Creations | Tabletop RPG & Fantasy Apparel";
      try {
        if (window.location.pathname.startsWith('/product/')) {
          window.history.replaceState({}, '', '/');
        }
      } catch (e) {}
    };
  }, [product, meta, currentImageIdx, carouselImages, selectedVariant, familyMember, currentProductId, reviews]);

  // Handle auto-selection of ?variant= deep-link, preferred size, or default size & color on load/change
  useEffect(() => {
    if (product?.variants && product.variants.length > 0) {
      let sizeToSelect = '';
      let colorToSelect = '';

      const urlVariantId = initialVariantId || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('variant') || undefined : undefined);
      if (urlVariantId) {
        const exactVariant = product.variants.find((v: any) => {
          const normVid = String(v.id ?? v.variant_id ?? '').replace(/[^a-zA-Z0-9_-]/g, '_');
          return String(v.id ?? '') === String(urlVariantId) || String(v.variant_id ?? '') === String(urlVariantId) || normVid === String(urlVariantId);
        });
        if (exactVariant) {
          sizeToSelect = exactVariant.size || '';
          colorToSelect = exactVariant.color || '';
        }
      }

      if (!sizeToSelect && preferredSize) {
        const matchingVariant = product.variants.find(v => 
          v.size?.toLowerCase() === preferredSize.toLowerCase() ||
          (v.size?.length === 1 && preferredSize.toLowerCase().startsWith(v.size.toLowerCase()))
        );
        
        if (matchingVariant) {
          sizeToSelect = matchingVariant.size || '';
          colorToSelect = matchingVariant.color || '';
        }
      }

      // If no size was matched by variant param or preferredSize, auto-select the first size/color
      if (!sizeToSelect) {
        const uniqueSizes = Array.from(new Set(product.variants.map(v => v.size).filter(Boolean)));
        sizeToSelect = uniqueSizes[0] || product.variants[0].size || '';
        
        const filtered = product.variants.filter(v => v.size === sizeToSelect);
        colorToSelect = initialColor || filtered[0]?.color || product.variants[0].color || '';
      }

      setSelectedSize(sizeToSelect);
      setSelectedColor(colorToSelect);
    }
  }, [product, preferredSize, initialColor, initialVariantId]);

  const displayImage = carouselImages[currentImageIdx] || (customImageData?.customImages?.[0]) || product?.thumbnail_url;

  const handleAdd = () => {
    if (!product || !selectedVariant) return;
    const effPrice = getEffectiveVariantPrice(selectedVariant, product, localPricingConfig);
    const enrichedVariant = {
      ...selectedVariant,
      price: effPrice.toFixed(2),
      retail_price: effPrice.toFixed(2)
    };
    onAddToCart(product, enrichedVariant);
    onClose();
  };

  const productForSeo = React.useMemo(() => {
    return product || allProducts?.find(p => String(p.id) === String(currentProductId)) || null;
  }, [product, allProducts, currentProductId]);

  const productSeo = React.useMemo(() => {
    if (!productForSeo) return null;
    return buildProductSeo(productForSeo);
  }, [productForSeo]);

  const modalAvgRating = React.useMemo(() => {
    if (!reviews || reviews.length === 0) return "5.0";
    const total = reviews.reduce((sum: number, r: any) => sum + (Number(r.rating) || 5), 0);
    return (total / reviews.length).toFixed(1);
  }, [reviews]);

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-4">
      {productSeo && (
        <PageSEO 
          title={productSeo.title}
          description={productSeo.description}
          ogTitle={productSeo.ogTitle}
          ogDescription={productSeo.ogDescription}
          ogImage={displayImage || productSeo.ogImage}
          canonical={productSeo.canonical}
        />
      )}
      <motion.div 
         initial={{ opacity: 0, scale: 0.95 }}
         animate={{ opacity: 1, scale: 1 }}
         className="bg-white w-full max-w-4xl rounded-[40px] shadow-2xl overflow-hidden relative flex flex-col max-h-[90vh]"
         itemScope
         itemType="https://schema.org/Product"
      >
        {/* Hidden SEO Schema Tags for simple regex search bots/scrapers */}
        <meta itemProp="name" content={product?.name || ''} />
        <meta itemProp="description" content={stripHtmlToPlainText(meta?.description || product?.description) || `Specially designed custom apparel - ${product?.name}. Perfect fit matching style for families.`} />
        <meta itemProp="image" content={displayImage || ''} />
        <meta itemProp="sku" content={`FORGE-${currentProductId}`} />
        <div itemProp="brand" itemScope itemType="https://schema.org/Brand" className="hidden">
          <meta itemProp="name" content="Fantasy Forge Creations" />
        </div>
        <div itemProp="offers" itemScope itemType="https://schema.org/Offer" className="hidden">
          <meta itemProp="price" content={selectedVariant?.price || '24.99'} />
          <meta itemProp="priceCurrency" content="USD" />
          <meta itemProp="availability" content="https://schema.org/InStock" />
          <meta itemProp="itemCondition" content="https://schema.org/NewCondition" />
          <meta itemProp="url" content={`${typeof window !== 'undefined' ? window.location.origin : 'https://fantasyforge.pro'}/product/${currentProductId}`} />
          <div itemProp="seller" itemScope itemType="https://schema.org/Organization">
            <meta itemProp="name" content="Fantasy Forge Creations" />
          </div>
        </div>
        <div itemProp="aggregateRating" itemScope itemType="https://schema.org/AggregateRating" className="hidden">
          <meta itemProp="ratingValue" content={modalAvgRating} />
          <meta itemProp="reviewCount" content={String(reviews.length > 0 ? reviews.length : 38)} />
          <meta itemProp="bestRating" content="5" />
          <meta itemProp="worstRating" content="1" />
        </div>

        <button 
          onClick={onClose}
          className="absolute top-3 right-3 sm:top-6 sm:right-6 p-2 hover:bg-gray-100 rounded-full transition-colors z-30 bg-white/90 backdrop-blur-sm shadow-md text-gray-800"
          aria-label="Close modal"
        >
          <X size={22} />
        </button>

        <div className="flex flex-col md:flex-row flex-1 overflow-y-auto md:overflow-hidden shadow-inner">
          {/* Image Carousel Section */}
          <div className="md:w-1/2 bg-gray-50 flex flex-col p-4 sm:p-6 shrink-0 md:h-full md:max-h-full min-h-[280px] sm:min-h-[400px]">
            {loading ? (
              <div className="flex-1 flex items-center justify-center">
                <Loader2 className="animate-spin text-brand-primary" size={48} />
              </div>
            ) : (
              <div className="flex-1 flex flex-col justify-between h-full">
                {/* Main Active Mockup Display with controls */}
                <div 
                  onClick={() => setIsLightboxOpen(true)}
                  className="relative flex-1 bg-white rounded-[32px] border border-gray-100 shadow-sm flex items-center justify-center p-4 min-h-[280px] max-h-[420px] group overflow-hidden cursor-zoom-in"
                  title="Click to view shirt bigger & zoom in"
                >
                  {/* Upload / Custom Images Floating Badge */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowImageManager(true);
                    }}
                    className="absolute top-3 left-3 z-20 px-3 py-1.5 rounded-full bg-white/95 dark:bg-stone-900/95 backdrop-blur-md shadow-md border border-stone-200/80 dark:border-stone-700/80 text-stone-700 dark:text-stone-200 hover:text-amber-600 dark:hover:text-amber-400 hover:scale-105 active:scale-95 transition-all text-xs font-bold flex items-center gap-1.5 cursor-pointer group/btn"
                    title="Upload and manage custom photos for this item"
                  >
                    <Camera size={14} className="text-amber-500" />
                    <span>
                      {customImageData?.customImages && customImageData.customImages.length > 0 
                        ? `${customImageData.customImages.length} Custom Photo${customImageData.customImages.length > 1 ? 's' : ''}` 
                        : 'Upload Photos'}
                    </span>
                    {customImageData?.hideStockImages && (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" title="Stock mockups hidden" />
                    )}
                  </button>

                  {/* Enlarge / Fullscreen Zoom Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsLightboxOpen(true);
                    }}
                    className="absolute top-3 right-3 z-20 px-3 py-1.5 rounded-full bg-white/95 dark:bg-stone-900/95 backdrop-blur-md shadow-md border border-stone-200/80 dark:border-stone-700/80 text-stone-700 dark:text-stone-200 hover:text-amber-600 dark:hover:text-amber-400 hover:scale-105 active:scale-95 transition-all text-xs font-bold flex items-center gap-1.5 cursor-pointer group/zoom"
                    title="View shirt bigger with pan & zoom"
                    aria-label="Enlarge shirt photo"
                  >
                    <ZoomIn size={14} className="text-amber-500 group-hover/zoom:scale-110 transition-transform" />
                    <span className="hidden sm:inline">Enlarge</span>
                  </button>

                  <AnimatePresence mode="wait">
                    {displayImage ? (
                      <motion.img 
                        key={displayImage}
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 1.04 }}
                        transition={{ duration: 0.3 }}
                        src={displayImage} 
                        alt={product?.name} 
                        className="w-full h-full object-contain max-h-[350px]"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-200">
                        <ShoppingBag size={80} className="opacity-10" />
                      </div>
                    )}
                  </AnimatePresence>

                  {/* Hover "Click to enlarge" hint */}
                  <div className="absolute bottom-11 left-1/2 -translate-x-1/2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-10 hidden sm:block">
                    <span className="px-3 py-1 rounded-full bg-stone-900/85 text-stone-100 text-[11px] font-medium shadow-md backdrop-blur-sm flex items-center gap-1.5 border border-stone-700/60">
                      <Maximize2 size={11} className="text-amber-400" />
                      Click to see bigger &amp; zoom
                    </span>
                  </div>

                  {/* Left / Right chevron overlays */}
                  {carouselImages.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const newIdx = (currentImageIdx - 1 + carouselImages.length) % carouselImages.length;
                          handleImageSelect(newIdx);
                        }}
                        className="absolute left-3 w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm shadow-md flex items-center justify-center text-gray-700 hover:text-brand-primary hover:scale-105 active:scale-95 transition-all opacity-0 group-hover:opacity-100 border border-gray-100 z-10"
                        title="Previous Image"
                      >
                        <ChevronLeft size={20} />
                      </button>
                      
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const newIdx = (currentImageIdx + 1) % carouselImages.length;
                          handleImageSelect(newIdx);
                        }}
                        className="absolute right-3 w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm shadow-md flex items-center justify-center text-gray-700 hover:text-brand-primary hover:scale-105 active:scale-95 transition-all opacity-0 group-hover:opacity-100 border border-gray-100 z-10"
                        title="Next Image"
                      >
                        <ChevronRight size={20} />
                      </button>
                    </>
                  )}
 
                  {/* Slide Indicators dot overlays */}
                  {carouselImages.length > 1 && (
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10 bg-black/5 backdrop-blur-md px-2.5 py-1 rounded-full">
                      {carouselImages.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleImageSelect(idx);
                          }}
                          className={cn(
                            "w-1.5 h-1.5 rounded-full transition-all duration-305",
                            currentImageIdx === idx 
                              ? "bg-brand-primary w-3 scale-110" 
                              : "bg-gray-400/60 hover:bg-gray-400"
                          )}
                          title={`Go to slide ${idx + 1}`}
                        />
                      ))}
                    </div>
                  )}
                </div>
 
                {/* Micro-thumbnails list underneath */}
                <div className="flex gap-2.5 overflow-x-auto py-2 w-full max-w-full px-1 justify-start xl:justify-center scrollbar-none items-center">
                  {carouselImages.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleImageSelect(idx)}
                      className={cn(
                        "w-14 h-14 rounded-xl overflow-hidden bg-white border-2 transition-all p-0.5 shrink-0 relative group/thumb hover:scale-105 shadow-sm",
                        currentImageIdx === idx 
                          ? "border-brand-primary shadow-md scale-[1.03]" 
                          : "border-gray-100 hover:border-gray-300"
                      )}
                    >
                      <img 
                        src={img} 
                        alt="Thumbnail preview" 
                        className="w-full h-full object-cover rounded-lg"
                        referrerPolicy="no-referrer"
                      />
                    </button>
                  ))}

                  {/* Add / Manage Photos Micro Tile */}
                  <button
                    type="button"
                    onClick={() => setShowImageManager(true)}
                    className="w-14 h-14 rounded-xl overflow-hidden bg-amber-50/80 dark:bg-amber-950/20 border-2 border-dashed border-amber-400/70 dark:border-amber-600/70 hover:border-amber-500 hover:bg-amber-100/80 transition-all p-0.5 shrink-0 flex flex-col items-center justify-center text-amber-700 dark:text-amber-400 hover:scale-105 shadow-sm cursor-pointer group/addphoto"
                    title="Upload custom photos or hide stock mockups"
                  >
                    <ImagePlus size={16} className="group-hover/addphoto:scale-110 transition-transform" />
                    <span className="text-[8px] font-black uppercase tracking-tight mt-0.5">Photos</span>
                  </button>
                </div>

              </div>
            )}
          </div>

          {/* Controls Section */}
          <div className="md:w-1/2 p-4 sm:p-6 md:p-10 md:overflow-y-auto pb-28 md:pb-10">
            {loading ? (
              <div className="space-y-4">
                <div className="h-10 bg-gray-100 rounded-xl w-3/4 animate-pulse" />
                <div className="h-6 bg-gray-100 rounded-xl w-1/2 animate-pulse" />
                <div className="h-40 bg-gray-100 rounded-2xl w-full animate-pulse" />
              </div>
            ) : (
              <>
                <h2 className="text-3xl font-heading font-black text-gray-900 mb-1">
                  {currentCombination ? currentCombination.name : (productMetas[currentProductId]?.customName || baseDesignName || product?.name)}
                </h2>
                {meta?.tags && meta.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2 mb-3">
                    {meta.tags.map((tag, idx) => (
                      <span 
                        key={idx} 
                        className="inline-flex items-center px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider bg-red-50 text-red-600 border border-red-100 hover:scale-105 transition-transform cursor-default shadow-sm"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex flex-col gap-1.5 mb-3">
                  <p className="text-sm font-black text-gray-750 leading-tight">
                    Selected Style: <span className="text-brand-primary">{productMetas[currentProductId]?.customName || inferFabricAndStyle(product?.name || '').styleName}</span>
                  </p>
                  <p className="text-[11px] text-gray-500 font-bold uppercase tracking-widest leading-none">
                    {productMetas[currentProductId]?.customFabric || inferFabricAndStyle(product?.name || '').fabricDescription}
                  </p>
                </div>
                {(currentCombination || baseDesignName) && product?.name && product.name !== (currentCombination ? currentCombination.name : baseDesignName) && (
                  <p className="text-[10px] font-bold text-gray-300 uppercase tracking-widest mb-3">
                    Original Source: {product.name}
                  </p>
                )}
                {Boolean(product?.isSecretOnly && !currentCombination) && (
                  <div className="mb-4 p-3 rounded-2xl bg-gradient-to-r from-amber-500/10 via-amber-500/20 to-amber-500/10 border border-amber-500/40 flex items-center justify-between gap-3 shadow-xs">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                        <Crown size={16} />
                      </div>
                      <div>
                        <h4 className="text-xs font-black text-stone-900 dark:text-stone-100">
                          Exclusive Secret Listing
                        </h4>
                        <p className="text-[10px] text-stone-600 dark:text-stone-400">
                          Tailored specification options unlocked via your Secret Link
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded-full uppercase">
                      VIP Access
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between mb-8">
                  <div className="flex items-baseline gap-3 flex-wrap">
                    <p className="text-2xl font-heading font-black text-brand-primary">
                      {priceDisplay}
                    </p>
                    {effectiveProductInfo.compareAtPrice && effectiveProductInfo.compareAtPrice > effectiveProductInfo.price && (
                      <span className="text-base font-bold text-gray-400 line-through font-mono">
                        {formatCurrency(effectiveProductInfo.compareAtPrice)}
                      </span>
                    )}
                    {isAdminUser && (
                      <button
                        type="button"
                        onClick={() => setShowPricingModal(true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider bg-purple-50 text-purple-700 hover:bg-purple-100 dark:bg-purple-950/40 dark:text-purple-300 border border-purple-200/50 transition cursor-pointer"
                        title="Adjust default selling price or profit margin for this product"
                      >
                        <Tag size={11} />
                        <span>Adjust Price</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const baseName = currentCombination ? currentCombination.name : (productMetas[currentProductId]?.customName || baseDesignName || product?.name || '');
                        const slug = (baseName || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || String(currentProductId);
                        const url = `${window.location.origin}/product/${currentProductId}/${slug}`;
                        if (navigator.clipboard) {
                          navigator.clipboard.writeText(url);
                          setCopiedLink(true);
                          setTimeout(() => setCopiedLink(false), 2500);
                        }
                      }}
                      className={cn(
                        "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer",
                        copiedLink 
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                          : "bg-gray-50 hover:bg-gray-100 text-gray-600 border-gray-200"
                      )}
                      title="Share link with your campaign party"
                    >
                      {copiedLink ? (
                        <>
                          <Check size={13} className="text-emerald-600 stroke-[3]" />
                          <span>Link Copied!</span>
                        </>
                      ) : (
                        <>
                          <Share2 size={13} />
                          <span>Share Link</span>
                        </>
                      )}
                    </button>
                  </div>
                  
                  {familyMember && (
                    <motion.div 
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-center gap-2 bg-brand-accent/5 px-3 py-1.5 rounded-full border border-brand-accent/10"
                    >
                      <div className="w-2 h-2 rounded-full bg-brand-accent animate-pulse" />
                      <span className="text-[10px] font-black text-brand-accent uppercase tracking-widest">
                        Shopping for {familyMember.name} ({familyMember.category})
                      </span>
                    </motion.div>
                  )}
                </div>

                {similarProducts.length > 1 && !currentCombination?.mergeColorPalette && (
                  <div className="mb-8">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-xs font-black uppercase tracking-widest text-gray-400">Select Garment & Fabric</h3>
                      <span className="text-[10px] bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full font-black uppercase tracking-wider">
                        Design Family
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {similarProducts.map(p => {
                        const customMeta = productMetas[p.id];
                        const styleName = customMeta?.customName || inferFabricAndStyle(p.name).styleName;
                        const fabricDescription = customMeta?.customFabric || inferFabricAndStyle(p.name).fabricDescription;
                        const isSelected = p.id === currentProductId;
                        const isHoodie = p.name.toLowerCase().includes('hoodie') || p.name.toLowerCase().includes('sweatshirt') || p.name.toLowerCase().includes('sweater');
                        const isMug = p.name.toLowerCase().includes('mug');
                        const isTote = p.name.toLowerCase().includes('tote') || p.name.toLowerCase().includes('bag');
                        
                        // Pick elegant emoji
                        const icon = isHoodie ? '🧥' : isMug ? '☕' : isTote ? '👜' : '👕';
                        
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setCurrentProductId(p.id);
                              setSelectedSize('');
                              setSelectedColor('');
                            }}
                            className={cn(
                              "text-left p-4 rounded-2xl border-2 transition-all flex items-start gap-3 hover:scale-[1.01] duration-250 cursor-pointer",
                              isSelected
                                ? "border-brand-primary bg-brand-primary/5 shadow-sm"
                                : "border-gray-100 hover:border-brand-primary/25 bg-white"
                            )}
                          >
                            <span className="text-xl mt-0.5 select-none shrink-0">{icon}</span>
                            <div className="min-w-0 flex-1">
                              <div className="font-heading font-black text-xs text-gray-950 leading-tight flex items-center justify-between gap-1.5">
                                <span className="truncate">{styleName}</span>
                                {isSelected && (
                                  <span className="w-4.5 h-4.5 rounded-full bg-brand-primary text-white flex items-center justify-center shrink-0">
                                    <Check size={11} strokeWidth={3} />
                                  </span>
                                )}
                              </div>
                              <p className="text-[9px] text-gray-400 font-bold uppercase tracking-wider mt-1.5 truncate" title={fabricDescription}>
                                {fabricDescription}
                              </p>
                              {p.variants && p.variants.length > 0 && (
                                <div className="text-[9px] text-brand-primary font-black uppercase tracking-widest mt-2">
                                  From {formatCurrency(Math.min(...p.variants.map(v => Number(v.price)).filter(pr => !isNaN(pr))))}
                                </div>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {sizes.length > 0 && (
                  <div className="mb-8">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-xs font-black uppercase tracking-widest text-gray-400">Select Size</h3>
                      <button
                        type="button"
                        onClick={() => setIsSizeGuideOpen(true)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 transition-colors cursor-pointer"
                      >
                        <Ruler size={13} />
                        <span>Size Guide &amp; Model Stats</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {sizes.map(size => (
                        <button 
                          key={size}
                          onClick={() => handleSizeSelect(size as string)}
                          className={cn(
                            "px-6 py-3 rounded-xl font-bold transition-all border-2 cursor-pointer",
                            selectedSize === size 
                              ? "border-brand-primary bg-brand-primary text-white" 
                              : "border-gray-100 hover:border-brand-primary/20 bg-white text-gray-800"
                          )}
                        >
                          {size}
                        </button>
                      ))}
                    </div>

                    {/* Model Fit Reference Card */}
                    {matchedModel && (
                      <div className="mt-4 p-4 rounded-2xl bg-amber-500/5 dark:bg-stone-800/60 border border-amber-500/20 dark:border-stone-700/80 shadow-xs">
                        <div className="flex items-start gap-3.5">
                          <img
                            src={matchedModel.avatarUrl}
                            alt={matchedModel.name}
                            className="w-12 h-12 rounded-full object-cover border border-amber-500/30 shrink-0 shadow-xs"
                            referrerPolicy="no-referrer"
                          />
                          <div className="space-y-1 flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                                Model Fit Reference
                              </span>
                              <button
                                type="button"
                                onClick={() => setIsSizeGuideOpen(true)}
                                className="text-[11px] font-medium text-stone-500 dark:text-stone-400 hover:text-amber-600 dark:hover:text-amber-400 cursor-pointer"
                              >
                                View full guide →
                              </button>
                            </div>
                            <div className="text-sm font-bold text-stone-900 dark:text-stone-100">
                              {matchedModel.name} is {matchedModel.heightFeetInches} wearing Size {modelCategoryFit?.sizeWorn}
                            </div>
                            <div className="text-xs text-stone-500 dark:text-stone-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono">
                              <span>Height: {matchedModel.heightFeetInches} ({matchedModel.heightCm} cm)</span>
                              <span aria-hidden="true" className="font-sans">·</span>
                              {matchedModel.chestInches && (
                                <>
                                  <span>Chest: {matchedModel.chestInches}"</span>
                                  <span aria-hidden="true" className="font-sans">·</span>
                                </>
                              )}
                              {matchedModel.waistInches && (
                                <>
                                  <span>Waist: {matchedModel.waistInches}"</span>
                                  <span aria-hidden="true" className="font-sans">·</span>
                                </>
                              )}
                              <span className="font-sans">{matchedModel.buildDescription}</span>
                            </div>
                            {matchedModel.fitNotes && (
                              <div className="text-xs text-stone-600 dark:text-stone-300 italic pt-1 border-t border-amber-500/10 mt-1">
                                "{matchedModel.fitNotes}"
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {colors.length > 0 && (
                  <div className="mb-8">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-xs font-black uppercase tracking-widest text-gray-400">
                        Select Color <span className="text-gray-900 font-bold capitalize ml-1.5 font-sans">({selectedColor || 'Choose a color'})</span>
                      </h3>
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                        {colors.length} {colors.length === 1 ? 'Color' : 'Colors'} Available
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {colors.map(color => {
                        const targetProd = unifiedColorsInfo?.colorToProductMap[color.toLowerCase()] || product;
                        const isAvailableInSelectedSize = !selectedSize || targetProd?.variants?.some(v => v.color?.toLowerCase() === color.toLowerCase() && v.size === selectedSize);
                        const variantWithColor = targetProd?.variants?.find(v => v.color?.toLowerCase() === color.toLowerCase());
                        const hexCode = variantWithColor?.color_code || getColorHex(color as string);
                        const isLight = isLightHex(hexCode);

                        return (
                          <button 
                            key={color}
                            type="button"
                            onClick={() => handleColorSelect(color as string)}
                            className={cn(
                              "group relative flex items-center gap-2.5 pr-4 pl-1.5 py-1.5 rounded-full border-2 transition-all cursor-pointer shadow-xs",
                              selectedColor?.toLowerCase() === color.toLowerCase() 
                                ? "border-brand-primary bg-brand-primary/10 ring-2 ring-brand-primary/20 shadow-sm" 
                                : "border-gray-200/80 hover:border-gray-300 bg-white hover:bg-gray-50/80",
                              !isAvailableInSelectedSize && "opacity-50"
                            )}
                            title={isAvailableInSelectedSize ? `Select ${color}` : `${color} is not available in size ${selectedSize}`}
                          >
                            <div 
                              className="w-7 h-7 rounded-full border border-black/15 shadow-inner flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                              style={{ backgroundColor: hexCode }}
                            >
                              {selectedColor?.toLowerCase() === color.toLowerCase() && (
                                <Check size={14} className={cn("drop-shadow-sm stroke-[3]", isLight ? "text-gray-900" : "text-white")} />
                              )}
                            </div>
                            <span className={cn("text-xs font-bold tracking-tight text-gray-800", !isAvailableInSelectedSize && "line-through text-gray-400")}>
                              {color}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {familyMember && (
                  <div className="mb-10 p-5 bg-gray-50 rounded-3xl border border-gray-100">
                    <div className="flex items-center gap-3 mb-4">
                      <Shield size={18} className="text-brand-primary" />
                      <h3 className="text-xs font-black uppercase tracking-widest text-gray-900">Family Insight</h3>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      {familyMember.fitPreference && (
                        <div>
                          <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">Preferred Fit</p>
                          <p className="text-sm font-bold text-gray-700">{familyMember.fitPreference}</p>
                        </div>
                      )}
                      {familyMember.favoriteColors && (
                        <div>
                          <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">Favorite Colors</p>
                          <p className="text-sm font-bold text-gray-700 truncate">{familyMember.favoriteColors}</p>
                        </div>
                      )}
                      {familyMember.birthday && (
                        <div className="col-span-2 pt-2 mt-2 border-t border-gray-100 flex items-center gap-2">
                          <Cake size={12} className="text-brand-soft" />
                          <p className="text-[10px] font-bold text-gray-500 italic">
                            Gift tip: Birthday is {new Date(familyMember.birthday).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Tabbed Specifications & Customer Reviews Wall */}
                <div className="mb-8 p-6 bg-white rounded-3xl border border-gray-100 shadow-sm">
                  {/* Tab Selector */}
                  <div className="flex border-b border-gray-100 mb-6 gap-6">
                    <button
                      type="button"
                      onClick={() => setActiveTab('details')}
                      className={cn(
                        "pb-3 text-xs font-black uppercase tracking-widest border-b-2 transition-all flex items-center gap-2 cursor-pointer",
                        activeTab === 'details'
                          ? "border-amber-500 text-gray-900"
                          : "border-transparent text-gray-400 hover:text-gray-600"
                      )}
                    >
                      <Award size={14} />
                      <span>About Creation</span>
                    </button>
                    
                    <button
                      type="button"
                      onClick={() => setActiveTab('reviews')}
                      className={cn(
                        "pb-3 text-xs font-black uppercase tracking-widest border-b-2 transition-all flex items-center gap-2 cursor-pointer",
                        activeTab === 'reviews'
                          ? "border-amber-500 text-gray-900"
                          : "border-transparent text-gray-400 hover:text-gray-600"
                      )}
                    >
                      <MessageSquare size={14} />
                      <span>Adventurer Reviews ({reviews.length})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('faq')}
                      className={cn(
                        "pb-3 text-xs font-black uppercase tracking-widest border-b-2 transition-all flex items-center gap-2 cursor-pointer",
                        activeTab === 'faq'
                          ? "border-amber-500 text-gray-900"
                          : "border-transparent text-gray-400 hover:text-gray-600"
                      )}
                    >
                      <HelpCircle size={14} />
                      <span>Guild Specs & FAQ</span>
                    </button>
                  </div>

                  {activeTab === 'details' ? (
                    <div>
                      {metaLoading ? (
                        <div className="space-y-2 animate-pulse py-2">
                          <div className="h-4 bg-gray-200/60 rounded w-full" />
                          <div className="h-4 bg-gray-200/60 rounded w-5/6" />
                          <div className="h-4 bg-gray-200/60 rounded w-2/3" />
                        </div>
                      ) : (meta?.description || product?.description) ? (
                        <div className="space-y-4">
                          {(() => {
                            const rawDescription = meta?.description || product?.description || '';
                            const shouldRenderHtml =
                              Boolean(meta?.isHtmlDescription) ||
                              (meta?.isHtmlDescription !== false && containsHtmlTags(rawDescription));
                            if (shouldRenderHtml) {
                              const preparedHtml = formatProductDescriptionHtml(
                                meta?.description
                                  ? rawDescription
                                  : rawDescription
                                      .replace(/(?:Gelato|Printful|Printify|Workshop\s+Studio)\s+Premium\s+Sync\s*•?\s*/gi, '')
                                      .replace(/powered\s+directly\s+by\s+(?:Gelato|Printful|Printify|Workshop\s+Studio|POD)\.?/gi, 'crafted with premium quality materials.')
                                      .replace(/\b(?:Gelato|Printful|Printify|Workshop\s+Studio)\b/gi, 'Vault Edition')
                              );
                              return (
                                <div
                                  className="text-gray-600 dark:text-stone-300 text-sm leading-relaxed html-description-box"
                                  dangerouslySetInnerHTML={{ __html: preparedHtml }}
                                />
                              );
                            }
                            return (
                              <p className="text-gray-600 dark:text-stone-300 text-sm leading-relaxed whitespace-pre-line">
                                {cleanCustomerFacingText(rawDescription)}
                              </p>
                            );
                          })()}
                          {meta?.highlights && meta.highlights.length > 0 && (
                            <div className="pt-3 border-t border-gray-100">
                              <ul className="space-y-2">
                                {meta.highlights.map((item, idx) => (
                                  <li key={idx} className="flex items-start gap-2.5 text-xs text-gray-600 font-medium">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                                    <span>{item}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Exclusive Option Ideas & Secret Notes */}
                          {((product?.exclusiveOptionIdeas && product.exclusiveOptionIdeas.length > 0) || product?.secretRecipientNotes) && (
                            <div className="mt-4 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-stone-800 dark:text-stone-200 space-y-3">
                              <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 font-bold text-xs uppercase tracking-wider">
                                <Crown size={15} />
                                <span>Exclusive Options & Special Request Ideas</span>
                              </div>
                              {product.secretRecipientNotes && (
                                <p className="text-xs italic bg-white/60 dark:bg-stone-900/60 p-2.5 rounded-xl border border-amber-500/20 text-stone-700 dark:text-stone-300">
                                  {product.secretRecipientNotes}
                                </p>
                              )}
                              {product.exclusiveOptionIdeas && product.exclusiveOptionIdeas.length > 0 && (
                                <ul className="space-y-1.5 pt-1">
                                  {product.exclusiveOptionIdeas.map((idea, i) => (
                                    <li key={i} className="flex items-start gap-2 text-xs text-stone-700 dark:text-stone-300">
                                      <span className="text-amber-500 font-black">✦</span>
                                      <span>{idea}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div>
                          <p className="text-gray-500 text-sm font-medium leading-relaxed italic">
                            Crafted with premium Airlume combed and ring-spun cotton. Pre-shrunk fabric ensures shape retention and lasting comfort.
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {/* Reviews Overview Stats */}
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 bg-gray-50 rounded-2xl border border-gray-100/50">
                        <div>
                          <div className="flex items-baseline gap-2">
                            <span className="text-3xl font-heading font-black text-gray-900">
                              {(reviews.reduce((sum, r) => sum + r.rating, 0) / (reviews.length || 1)).toFixed(1)}
                            </span>
                            <span className="text-sm font-bold text-gray-400">/ 5.0</span>
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <div className="flex text-amber-500 gap-0.5">
                              {Array.from({ length: 5 }).map((_, i) => {
                                const avg = reviews.reduce((sum, r) => sum + r.rating, 0) / (reviews.length || 1);
                                return <Star key={i} size={14} className={i < Math.round(avg) ? "fill-amber-500 text-amber-500" : "text-gray-200"} />;
                              })}
                            </div>
                            <span className="text-xs font-black text-gray-400 uppercase tracking-widest">
                              Based on {reviews.length} ratings
                            </span>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2 bg-amber-500/10 px-3 py-1.5 rounded-xl border border-amber-500/10">
                          <Award size={14} className="text-amber-600" />
                          <span className="text-[10px] font-black text-amber-700 uppercase tracking-widest">
                            Review & Earn +15 Forge Embers!
                          </span>
                        </div>
                      </div>

                      {/* Write a Review Section */}
                      <div className="p-5 bg-amber-50/20 rounded-2xl border border-amber-500/10 space-y-4">
                        <h4 className="text-xs font-black uppercase tracking-wider text-gray-800 flex items-center gap-2">
                          <Star size={12} className="fill-amber-500 text-amber-500" />
                          <span>Forge a Customer Review</span>
                        </h4>

                        <form onSubmit={handleSubmitReview} className="space-y-3">
                          {/* Rating Select */}
                          <div>
                            <label className="block text-[9px] font-black uppercase tracking-widest text-gray-400 mb-1">
                              Adventurer Rating
                            </label>
                            <div className="flex gap-1.5">
                              {Array.from({ length: 5 }).map((_, idx) => {
                                const starVal = idx + 1;
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setSubmitRating(starVal)}
                                    className="p-1 hover:scale-110 transition-transform cursor-pointer"
                                  >
                                    <Star 
                                      size={22} 
                                      className={cn(
                                        "transition-colors",
                                        starVal <= submitRating 
                                          ? "fill-amber-500 text-amber-500" 
                                          : "text-gray-300 hover:text-amber-400"
                                      )}
                                    />
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[9px] font-black uppercase tracking-widest text-gray-400 mb-1">
                                Your Adventurer Name
                              </label>
                              <input
                                type="text"
                                value={submitAuthorName}
                                onChange={(e) => setSubmitAuthorName(e.target.value)}
                                placeholder={user ? (profile?.displayName || user.displayName || "E.g. GimliTheTough") : "E.g. GimliTheTough"}
                                className="w-full p-3 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                              />
                            </div>
                            <div>
                              <label className="block text-[9px] font-black uppercase tracking-widest text-gray-400 mb-1">
                                Review Title (Optional)
                              </label>
                              <input
                                type="text"
                                value={submitTitle}
                                onChange={(e) => setSubmitTitle(e.target.value)}
                                placeholder="E.g. Exceptional Stitching!"
                                className="w-full p-3 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-[9px] font-black uppercase tracking-widest text-gray-400 mb-1">
                              Your Thoughts
                            </label>
                            <textarea
                              rows={3}
                              value={submitComment}
                              onChange={(e) => setSubmitComment(e.target.value)}
                              placeholder="Describe your quest with this garment. Is the print vibrant? Is the fit comfortable for long campaigns?"
                              className="w-full p-3 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                            />
                          </div>

                          {submitError && (
                            <p className="text-xs font-bold text-red-600">{submitError}</p>
                          )}

                          {submitSuccess && (
                            <p className="text-xs font-bold text-emerald-600 bg-emerald-50 p-2.5 rounded-lg border border-emerald-100">
                              {submitSuccess}
                            </p>
                          )}

                          <button
                            type="submit"
                            disabled={submittingReview}
                            className="w-full py-3 bg-amber-500 hover:bg-amber-600 text-white font-black text-xs uppercase tracking-widest rounded-xl transition-all shadow-md shadow-amber-500/10 cursor-pointer disabled:opacity-50"
                          >
                            {submittingReview ? "Forging..." : "Forge Review"}
                          </button>
                        </form>
                      </div>

                      {/* Reviews List */}
                      <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1">
                        {reviewsLoading ? (
                          <div className="flex justify-center py-6">
                            <Loader2 className="animate-spin text-amber-500" size={24} />
                          </div>
                        ) : reviews.length === 0 ? (
                          <p className="text-center text-xs text-gray-400 italic py-4">
                            No reviews have been forged for this item yet. Be the first to forge one!
                          </p>
                        ) : (
                          reviews.map((r: any) => (
                            <div key={r.id} className="p-4 bg-gray-50/50 rounded-2xl border border-gray-100 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex text-amber-500 gap-0.5">
                                  {Array.from({ length: 5 }).map((_, i) => (
                                    <Star key={i} size={11} className={i < r.rating ? "fill-amber-500 text-amber-500" : "text-gray-200"} />
                                  ))}
                                </div>
                                <span className="text-[9px] font-bold text-gray-400">
                                  {new Date(r.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                                </span>
                              </div>
                              
                              <h5 className="text-xs font-black text-gray-800">{r.title}</h5>
                              <p className="text-xs text-gray-600 leading-relaxed">{r.comment}</p>
                              
                              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                <span className="text-[10px] font-black text-amber-600 uppercase tracking-widest">
                                  @{r.authorName}
                                </span>
                                {r.isInitial && (
                                  <span className="text-[8px] bg-amber-100 text-amber-700 font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider scale-90">
                                    Verified Adventurer
                                  </span>
                                )}
                                {r.status === 'pending' && (
                                  <span className="text-[8px] bg-amber-100 text-amber-800 border border-amber-300 font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider flex items-center gap-0.5">
                                    ⏳ Verification Pending (Visible to You)
                                  </span>
                                )}
                                {r.status === 'approved' && (
                                  <span className="text-[8px] bg-emerald-100 text-emerald-800 font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider flex items-center gap-0.5">
                                    ✓ Verified Review
                                  </span>
                                )}
                                {r.status === 'rejected' && (
                                  <span className="text-[8px] bg-rose-100 text-rose-800 font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider">
                                    ✕ Moderated (Hidden from Public)
                                  </span>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {activeTab === 'faq' && (
                    <div className="space-y-6">
                      {/* Material & Construction Specs Matrix */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div className="p-3 bg-gray-50 rounded-2xl border border-gray-100">
                          <span className="text-[9px] font-black uppercase tracking-wider text-gray-400 block mb-1">Fabric Standard</span>
                          <span className="text-xs font-black text-gray-800">100% Airlume Cotton</span>
                          <span className="text-[10px] text-gray-500 block mt-0.5">32 singles combed yarn</span>
                        </div>
                        <div className="p-3 bg-gray-50 rounded-2xl border border-gray-100">
                          <span className="text-[9px] font-black uppercase tracking-wider text-gray-400 block mb-1">Fabric Weight</span>
                          <span className="text-xs font-black text-gray-800">4.2 oz/yd² (142 g/m²)</span>
                          <span className="text-[10px] text-gray-500 block mt-0.5">Lightweight & breathable</span>
                        </div>
                        <div className="p-3 bg-gray-50 rounded-2xl border border-gray-100">
                          <span className="text-[9px] font-black uppercase tracking-wider text-gray-400 block mb-1">Print Process</span>
                          <span className="text-xs font-black text-gray-800">HD Direct-to-Garment</span>
                          <span className="text-[10px] text-gray-500 block mt-0.5">OEKO-TEX safe inks</span>
                        </div>
                        <div className="p-3 bg-gray-50 rounded-2xl border border-gray-100">
                          <span className="text-[9px] font-black uppercase tracking-wider text-gray-400 block mb-1">Seam Stitching</span>
                          <span className="text-xs font-black text-gray-800">Side-Seamed Cut</span>
                          <span className="text-[10px] text-gray-500 block mt-0.5">Tailored retail fit</span>
                        </div>
                        <div className="p-3 bg-gray-50 rounded-2xl border border-gray-100">
                          <span className="text-[9px] font-black uppercase tracking-wider text-gray-400 block mb-1">Durability</span>
                          <span className="text-xs font-black text-gray-800">Pre-Shrunk Weave</span>
                          <span className="text-[10px] text-gray-500 block mt-0.5">Resists wash shrinkage</span>
                        </div>
                        <div className="p-3 bg-gray-50 rounded-2xl border border-gray-100">
                          <span className="text-[9px] font-black uppercase tracking-wider text-gray-400 block mb-1">Eco Rating</span>
                          <span className="text-xs font-black text-emerald-700">100% Sweatshop-Free</span>
                          <span className="text-[10px] text-gray-500 block mt-0.5">Platinum WRAP certified</span>
                        </div>
                      </div>

                      {/* Conversational LLM-Grounded Q&A Accordion */}
                      <div className="space-y-2.5 pt-2">
                        <h4 className="text-xs font-black uppercase tracking-wider text-gray-700 flex items-center gap-1.5 mb-2">
                          <HelpCircle size={14} className="text-amber-500" />
                          <span>Frequently Asked Guild Questions</span>
                        </h4>

                        {[
                          {
                            q: "How does this garment fit compared to standard retail sizing?",
                            a: "Our tees follow a modern unisex retail fit. If you prefer a relaxed or loose gamer fit for session nights, we recommend sizing up one level. Pre-shrunk cotton prevents surprises in the laundry."
                          },
                          {
                            q: "What are the recommended washing and care instructions?",
                            a: "Machine wash cold inside-out on gentle cycle with like colors and mild detergent. Tumble dry on low or hang dry. Avoid ironing directly on the graphic design to preserve the HD print vibrancy."
                          },
                          {
                            q: "Can I bundle this with other tabletop class tees for my party?",
                            a: "Yes! Use our Party Bundler to combine this item with other class graphics (DM, Wizard, Rogue, Fighter) or matching youth/baby gear. Bundles of 3+ items automatically receive a 15% discount at checkout."
                          },
                          {
                            q: "What is your refund and return policy?",
                            a: "We back every adventure with our 30-Day Guild Happiness Guarantee. If your order arrives damaged, defective, or misprinted, we promptly send a free replacement or complete refund."
                          }
                        ].map((faq, idx) => {
                          const isOpen = expandedFaqIndex === idx;
                          return (
                            <div 
                              key={idx} 
                              className="border border-gray-200/80 rounded-2xl overflow-hidden bg-gray-50/50 transition-colors"
                            >
                              <button
                                type="button"
                                onClick={() => setExpandedFaqIndex(isOpen ? null : idx)}
                                className="w-full text-left p-3.5 flex items-center justify-between gap-3 text-xs font-bold text-gray-900 cursor-pointer hover:bg-gray-100/60 transition-colors"
                              >
                                <span>{faq.q}</span>
                                <ChevronDown 
                                  size={16} 
                                  className={cn("text-gray-400 shrink-0 transition-transform duration-200", isOpen && "rotate-180 text-amber-500")} 
                                />
                              </button>
                              {isOpen && (
                                <div className="px-3.5 pb-3.5 text-xs text-gray-600 leading-relaxed border-t border-gray-100 pt-2 bg-white">
                                  {faq.a}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Dev live-editor panel (Enabled for admin users) */}
                  {(user?.email === 'sithknight2@gmail.com' || profile?.role === 'admin' || (user?.email?.toLowerCase().includes('admin') ?? false)) && (
                    <div className="mt-5 pt-5 border-t border-dashed border-red-200/80">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className="flex h-2 w-2 relative">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                          </span>
                          <span className="text-[10px] font-black text-red-600 uppercase tracking-widest">
                            Creator Admin Panel (Live Customizer)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setIsEditingMeta(!isEditingMeta);
                            if (!isEditingMeta) {
                              const initialDesc = meta?.description || product?.description || '';
                              setEditDesc(initialDesc);
                              setEditHighlights(meta?.highlights?.join('\n') || '');
                              setEditCustomName(meta?.customName || '');
                              setEditCustomFabric(meta?.customFabric || '');
                              setEditIsHtml(meta ? !!meta.isHtmlDescription : containsHtmlTags(initialDesc));
                              setEditTags(meta?.tags?.join(', ') || '');
                              setEditSeoTitle(meta?.seoTitle || '');
                              setEditSeoDescription(meta?.seoDescription || '');
                              setEditSeoKeywords(meta?.seoKeywords || '');
                              setEditSeoSlug(meta?.seoSlug || '');
                            }
                          }}
                          className="px-3 py-1 bg-red-50 hover:bg-red-150 text-red-650 text-[10px] font-black uppercase tracking-widest rounded-lg border border-red-205 transition-colors"
                        >
                          {isEditingMeta ? "Cancel" : "Edit Copy"}
                        </button>
                      </div>

                      {isEditingMeta ? (
                        <div className="space-y-4 mt-3">
                          {/* PRODUCT IMAGERY OVERRIDE SECTION */}
                          <div className="p-3 bg-amber-50/70 dark:bg-amber-950/20 rounded-2xl border border-amber-200/80 flex items-center justify-between gap-3">
                            <div>
                              <span className="text-[9px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-300 block">
                                Custom Item Imagery
                              </span>
                              <p className="text-[11px] text-stone-600 dark:text-stone-300 font-medium">
                                {customImageData?.customImages && customImageData.customImages.length > 0
                                  ? `${customImageData.customImages.length} custom photo(s) active (${customImageData.hideStockImages ? 'Stock mockups disabled' : 'Stock mockups included'})`
                                  : 'Using standard product photos.'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowImageManager(true)}
                              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
                            >
                              <Camera size={12} />
                              Manage Photos
                            </button>
                          </div>

                          {/* PRODUCT DETAILS PANEL SECTION */}
                          <div className="p-3 bg-gray-50/50 rounded-2xl border border-gray-100 space-y-3">
                            <span className="text-[9px] font-black uppercase tracking-wider text-red-600 block mb-1">
                              Style & Copy Settings
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[8px] font-black uppercase tracking-widest text-gray-400 mb-1">
                                  Custom Display Name (Style Name)
                                </label>
                                <input
                                  type="text"
                                  value={editCustomName}
                                  onChange={(e) => setEditCustomName(e.target.value)}
                                  placeholder="e.g. Classic Premium Tee"
                                  className="w-full p-2.5 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-red-500 font-medium"
                                />
                              </div>
                              <div>
                                <label className="block text-[8px] font-black uppercase tracking-widest text-gray-400 mb-1">
                                  Custom Fabric / Material Description
                                </label>
                                <input
                                  type="text"
                                  value={editCustomFabric}
                                  onChange={(e) => setEditCustomFabric(e.target.value)}
                                  placeholder="e.g. 100% Cotton, 6.1 oz"
                                  className="w-full p-2.5 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-red-500 font-medium"
                                />
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 py-0.5 flex-wrap">
                              <div className="flex items-center gap-2">
                                <input 
                                  type="checkbox"
                                  id="is-html-toggle"
                                  checked={editIsHtml}
                                  onChange={(e) => setEditIsHtml(e.target.checked)}
                                  className="w-4 h-4 rounded border-gray-300 text-red-600 focus:ring-red-500 cursor-pointer"
                                />
                                <label htmlFor="is-html-toggle" className="text-xs font-bold text-gray-700 cursor-pointer select-none">
                                  Enable HTML Formatting Mode for Description
                                </label>
                              </div>
                              {editIsHtml && (
                                <button
                                  type="button"
                                  onClick={() => applyHtmlSnippet('auto')}
                                  className="px-2.5 py-1 text-[10px] font-bold rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200 dark:hover:bg-amber-900/60 transition-colors cursor-pointer"
                                  title="Convert plain text paragraphs and bullet/numbered lines into semantic HTML tags"
                                >
                                  Auto-Format Text → HTML
                                </button>
                              )}
                            </div>

                            <div>
                              <label className="block text-[8px] font-black uppercase tracking-widest text-gray-400 mb-1">
                                Custom Product Description {editIsHtml ? "(HTML Supported)" : ""}
                              </label>
                              {editIsHtml && (
                                <div className="flex flex-wrap items-center gap-1.5 mb-1.5 p-1.5 bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-700 rounded-xl">
                                  <button
                                    type="button"
                                    onClick={() => applyHtmlSnippet('p')}
                                    className="px-2 py-1 text-[10px] font-bold rounded-md bg-gray-100 hover:bg-amber-100 text-gray-700 hover:text-amber-900 dark:bg-stone-800 dark:text-stone-200 transition-colors cursor-pointer"
                                    title="Wrap selection in Paragraph (<p>)"
                                  >
                                    P
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => applyHtmlSnippet('h3')}
                                    className="px-2 py-1 text-[10px] font-bold rounded-md bg-gray-100 hover:bg-amber-100 text-gray-700 hover:text-amber-900 dark:bg-stone-800 dark:text-stone-200 transition-colors cursor-pointer"
                                    title="Insert Heading (<h3>)"
                                  >
                                    H3
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => applyHtmlSnippet('strong')}
                                    className="px-2 py-1 text-[10px] font-black rounded-md bg-gray-100 hover:bg-amber-100 text-gray-700 hover:text-amber-900 dark:bg-stone-800 dark:text-stone-200 transition-colors cursor-pointer"
                                    title="Bold (<strong>)"
                                  >
                                    B
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => applyHtmlSnippet('em')}
                                    className="px-2 py-1 text-[10px] font-bold italic rounded-md bg-gray-100 hover:bg-amber-100 text-gray-700 hover:text-amber-900 dark:bg-stone-800 dark:text-stone-200 transition-colors cursor-pointer"
                                    title="Italic (<em>)"
                                  >
                                    I
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => applyHtmlSnippet('ul')}
                                    className="px-2 py-1 text-[10px] font-bold rounded-md bg-gray-100 hover:bg-amber-100 text-gray-700 hover:text-amber-900 dark:bg-stone-800 dark:text-stone-200 transition-colors cursor-pointer"
                                    title="Insert or convert selected lines into a Bullet List (<ul><li>)"
                                  >
                                    • Bullet List
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => applyHtmlSnippet('ol')}
                                    className="px-2 py-1 text-[10px] font-bold rounded-md bg-gray-100 hover:bg-amber-100 text-gray-700 hover:text-amber-900 dark:bg-stone-800 dark:text-stone-200 transition-colors cursor-pointer"
                                    title="Insert or convert selected lines into a Numbered List (<ol><li>)"
                                  >
                                    1. Numbered List
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => applyHtmlSnippet('a')}
                                    className="px-2 py-1 text-[10px] font-bold rounded-md bg-gray-100 hover:bg-amber-100 text-gray-700 hover:text-amber-900 dark:bg-stone-800 dark:text-stone-200 transition-colors cursor-pointer"
                                    title="Insert Link (<a>)"
                                  >
                                    Link
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => applyHtmlSnippet('br')}
                                    className="px-2 py-1 text-[10px] font-bold rounded-md bg-gray-100 hover:bg-amber-100 text-gray-700 hover:text-amber-900 dark:bg-stone-800 dark:text-stone-200 transition-colors cursor-pointer"
                                    title="Insert Line Break (<br />)"
                                  >
                                    Break
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => applyHtmlSnippet('hr')}
                                    className="px-2 py-1 text-[10px] font-bold rounded-md bg-gray-100 hover:bg-amber-100 text-gray-700 hover:text-amber-900 dark:bg-stone-800 dark:text-stone-200 transition-colors cursor-pointer"
                                    title="Insert Horizontal Divider (<hr />)"
                                  >
                                    Divider
                                  </button>
                                </div>
                              )}
                              <textarea
                                ref={descTextareaRef}
                                value={editDesc}
                                onChange={(e) => setEditDesc(e.target.value)}
                                placeholder={editIsHtml ? "<p>Describe this product's theme with <strong>HTML tags</strong> like &lt;p&gt;, &lt;strong&gt;, &lt;ul&gt;, &lt;li&gt;, &lt;h3&gt;, etc.</p>" : "Describe this product's theme, premium build quality, or family-matching style context..."}
                                className={cn(
                                  "w-full p-2.5 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-red-500 font-medium leading-relaxed",
                                  editIsHtml && "font-mono"
                                )}
                                rows={editIsHtml ? 6 : 4}
                              />
                              {editIsHtml && (
                                <div className="mt-2 p-3 rounded-xl bg-white dark:bg-stone-900 border border-amber-200/80 dark:border-amber-800/40">
                                  <span className="block text-[8px] font-black uppercase tracking-widest text-amber-700 dark:text-amber-400 mb-1.5">
                                    Live HTML Preview
                                  </span>
                                  {editDesc.trim() ? (
                                    <div
                                      className="text-gray-600 dark:text-stone-300 text-sm leading-relaxed html-description-box"
                                      dangerouslySetInnerHTML={{ __html: formatProductDescriptionHtml(editDesc) }}
                                    />
                                  ) : (
                                    <p className="text-xs italic text-gray-400">
                                      Start typing HTML or click a formatting button above to preview how your listing description will appear.
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                            <div>
                              <label className="block text-[8px] font-black uppercase tracking-widest text-gray-400 mb-1">
                                Features / Bullet Points (One Per Line)
                              </label>
                              <textarea
                                value={editHighlights}
                                onChange={(e) => setEditHighlights(e.target.value)}
                                placeholder="e.g.&#10;100% premium combed ring-spun cotton&#10;Relaxed contemporary retail fit&#10;Ethically manufactured garments"
                                className="w-full p-2.5 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-red-500 font-mono leading-relaxed"
                                rows={3}
                              />
                            </div>
                          </div>

                          {/* PRODUCT TAGGING SECTION */}
                          <div className="p-3 bg-red-50/20 rounded-2xl border border-red-100/50 space-y-2.5">
                            <span className="text-[9px] font-black uppercase tracking-wider text-red-650 block">
                              🏷️ Product Tagging Badges
                            </span>
                            <div>
                              <label className="block text-[8px] font-black uppercase tracking-widest text-gray-400 mb-1">
                                Product Tags (comma-separated list)
                              </label>
                              <input
                                type="text"
                                value={editTags}
                                onChange={(e) => setEditTags(e.target.value)}
                                placeholder="e.g. Best Seller, Summer 2026, Limited Edition, 100% Cotton"
                                className="w-full p-2.5 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-red-500 font-medium"
                              />
                              <p className="text-[9px] text-gray-400 mt-1">
                                Enter tags separated by commas. These will be displayed as decorative pill badges on the product catalog view and details modal.
                              </p>
                            </div>
                          </div>

                          {/* SEO & METADATA CONFIGURATION */}
                          <div className="p-3 bg-blue-50/10 rounded-2xl border border-blue-100/30 space-y-3">
                            <span className="text-[9px] font-black uppercase tracking-wider text-blue-600 block">
                              🌐 Google Search & Crawler SEO Enhancements
                            </span>
                            
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[8px] font-black uppercase tracking-widest text-gray-400 mb-1">
                                  SEO Meta Title (document.title)
                                </label>
                                <input
                                  type="text"
                                  value={editSeoTitle}
                                  onChange={(e) => setEditSeoTitle(e.target.value)}
                                  placeholder="e.g. Sorcerer's Crest Premium Cotton Tee"
                                  className="w-full p-2.5 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-red-500 font-medium"
                                />
                              </div>
                              <div>
                                <label className="block text-[8px] font-black uppercase tracking-widest text-gray-400 mb-1">
                                  Search Friendly URL Slug (SEO Slug)
                                </label>
                                <input
                                  type="text"
                                  value={editSeoSlug}
                                  onChange={(e) => setEditSeoSlug(e.target.value)}
                                  placeholder="e.g. sorcerers-crest-tee"
                                  className="w-full p-2.5 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-red-500 font-medium"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-[8px] font-black uppercase tracking-widest text-gray-400 mb-1">
                                SEO Meta Description
                              </label>
                              <textarea
                                value={editSeoDescription}
                                onChange={(e) => setEditSeoDescription(e.target.value)}
                                placeholder="Crafted with highest density spun cotton yarns..."
                                className="w-full p-2.5 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-red-500 font-medium leading-relaxed"
                                rows={2}
                              />
                            </div>

                            <div>
                              <label className="block text-[8px] font-black uppercase tracking-widest text-gray-400 mb-1">
                                SEO Meta Keywords (comma-separated list)
                              </label>
                              <input
                                type="text"
                                value={editSeoKeywords}
                                onChange={(e) => setEditSeoKeywords(e.target.value)}
                                placeholder="apparel, family clothing, matching tee, sorcerer crest, organic spun cotton"
                                className="w-full p-2.5 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-red-500 font-medium"
                              />
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              const hList = editHighlights.split('\n').map(h => h.trim()).filter(Boolean);
                              const tList = editTags.split(',').map(t => t.trim()).filter(Boolean);
                              handleSaveMeta(
                                editDesc, 
                                hList, 
                                editCustomName, 
                                editCustomFabric, 
                                editIsHtml, 
                                tList, 
                                editSeoTitle, 
                                editSeoDescription, 
                                editSeoKeywords, 
                                editSeoSlug
                              );
                            }}
                            className="w-full py-2.5 bg-red-600 hover:bg-red-700 active:scale-95 text-white font-black text-xs uppercase tracking-widest rounded-xl transition-all shadow-md shadow-red-200/50"
                          >
                            Save custom specs to Firestore
                          </button>
                        </div>
                      ) : (
                        <p className="text-[10px] text-red-600/70 font-medium">
                          You are logged in as <b>{user?.email || 'Admin'}</b>. Live-edit specifications directly in the browser!
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* ONE-CLICK FAMILY BUNDLE CARD */}
                <div className="mb-8 p-6 bg-brand-primary/5 rounded-[30px] border-2 border-brand-primary/10 relative overflow-hidden">
                  <div className="absolute top-0 right-0 bg-brand-primary text-white text-[9px] font-black uppercase px-4 py-1.5 rounded-bl-2xl">
                    🔥 Bundle & Save 15%
                  </div>
                  
                  <h3 className="text-lg font-heading font-black text-gray-900 mb-1 flex items-center gap-2">
                    👨‍👩‍👧‍👦 One-Click Family Bundle
                  </h3>
                  <p className="text-xs text-gray-500 mb-4 leading-relaxed">
                    Instantly add matching outfits for your family with custom sizes.
                  </p>

                  <div className="space-y-2.5 mb-5">
                    {(() => {
                      const hasProfileMembers = profile?.familySizes && profile.familySizes.length > 0;
                      const membersList = hasProfileMembers ? profile.familySizes : guestMembers;
                      const filteredMembers = membersList.filter((m: any) => isCategoryAvailableForProduct(m.category));

                      if (filteredMembers.length === 0) {
                        const availableCategories = ['Adult', 'Kids', 'Toddlers', 'Baby'].filter(cat => isCategoryAvailableForProduct(cat));
                        return (
                          <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100 flex flex-col items-center text-center">
                            <span className="text-2xl mb-1.5">👕</span>
                            <h4 className="text-xs font-black text-amber-800 uppercase tracking-wider">Product Sizing Filter</h4>
                            <p className="text-[11px] text-gray-500 max-w-[260px] mt-1 leading-normal">
                              This custom design is only available in <strong>{availableCategories.join(', ') || 'Adult'}</strong> sizing. No matching members in your closet fit this item's sizes.
                            </p>
                          </div>
                        );
                      }

                      return filteredMembers.map((member: any) => {
                        const matchedSize = selectedFamilySizes[member.name] || (hasProfileMembers ? getMatcherSize(member) : member.topSize);
                        const isChecked = hasProfileMembers ? (activeMembers[member.name] ?? true) : member.active;

                        return (
                          <div key={member.name} className="flex items-center justify-between p-3 rounded-2xl bg-white border border-gray-100 shadow-sm">
                            <label className="flex items-center gap-3 cursor-pointer select-none">
                              <input 
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {
                                  if (hasProfileMembers) {
                                    setActiveMembers(prev => ({ ...prev, [member.name]: !isChecked }));
                                  } else {
                                    setGuestMembers(prev => prev.map(m => m.name === member.name ? { ...m, active: !isChecked } : m));
                                  }
                                }}
                                className="w-5 h-5 rounded border-gray-300 text-brand-primary focus:ring-brand-primary accent-brand-primary cursor-pointer shrink-0"
                              />
                              <div className="flex flex-col">
                                <span className="font-bold text-sm text-gray-800 leading-tight">{member.name}</span>
                                <span className="text-[10px] text-gray-400 uppercase tracking-widest font-black">{member.relationship}</span>
                              </div>
                            </label>
                            
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Size:</span>
                              <select
                                value={matchedSize}
                                onChange={(e) => {
                                  const newSize = e.target.value;
                                  setSelectedFamilySizes(prev => ({ ...prev, [member.name]: newSize }));
                                  handleUpdateMemberSize(member.name, newSize);
                                }}
                                className="text-xs font-black bg-gray-50 border border-gray-250 p-1.5 rounded-xl text-brand-primary focus:outline-none focus:ring-1 focus:ring-brand-primary"
                              >
                                {sizes.map(s => (
                                  <option key={String(s)} value={String(s)}>{String(s)}</option>
                                ))}
                              </select>
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>

                  {(() => {
                    const hasProfileMembers = profile?.familySizes && profile.familySizes.length > 0;
                    const membersList = hasProfileMembers ? profile.familySizes : guestMembers;
                    const filteredMembers = membersList.filter((m: any) => isCategoryAvailableForProduct(m.category));
                    const activeCount = hasProfileMembers 
                      ? filteredMembers.filter((m: any) => activeMembers[m.name] ?? true).length
                      : filteredMembers.filter((m: any) => m.active).length;

                    if (filteredMembers.length === 0) {
                      return (
                        <button
                          type="button"
                          disabled
                          className="w-full py-4 bg-gray-100 text-gray-400 rounded-2xl font-black text-base transition-all flex items-center justify-center gap-2 cursor-not-allowed opacity-60"
                        >
                          <span>🎁 Sizing Category Not Match</span>
                        </button>
                      );
                    }

                    return (
                      <button
                        type="button"
                        onClick={handleAddBundle}
                        className="w-full py-4 bg-brand-primary text-white rounded-2xl font-black text-base shadow-md shadow-brand-primary/10 hover:bg-brand-primary/95 hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-2"
                      >
                        <span>🎁 Add Family Bundle to Bag</span>
                        <span className="text-xs font-bold leading-none bg-white/20 px-2 py-1 rounded-full border border-white/10 shrink-0">
                          {activeCount} Items
                        </span>
                      </button>
                    );
                  })()}

                  <div className="text-center mt-3">
                    <span className="text-[10px] font-bold text-brand-primary uppercase tracking-wider">
                      Auto-qualifies for 15% discount at checkout!
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center gap-2 px-4 py-2 bg-amber-500/5 border border-amber-500/10 rounded-xl mb-4">
                    <div className="w-8 h-8 rounded-full bg-amber-500/10 flex items-center justify-center text-amber-600">
                      <Flame size={16} />
                    </div>
                    <span className="text-sm font-bold text-amber-600">
                      Earn {Math.floor(Number(selectedVariant?.price || 24.99))} Forge Embers for this item!
                    </span>
                  </div>

                  {isOutOfStock ? (
                    <form
                      onSubmit={handleRequestStockAlert}
                      className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/5 space-y-3"
                    >
                      <div className="text-xs font-bold text-amber-700 dark:text-amber-400">
                        Currently Out of Stock — Get Notified When Restocked
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="email"
                          required
                          value={stockAlertEmail}
                          onChange={(e) => setStockAlertEmail(e.target.value)}
                          placeholder="Enter email for back-in-stock alert"
                          className="flex-1 px-3 py-2.5 text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100"
                        />
                        <button
                          type="submit"
                          disabled={stockAlertSubmitting}
                          className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm whitespace-nowrap cursor-pointer disabled:opacity-60"
                        >
                          {stockAlertSubmitting ? 'Saving...' : 'Notify Me'}
                        </button>
                      </div>
                      {stockAlertFeedback && (
                        <div
                          className={cn(
                            'text-xs font-medium',
                            stockAlertFeedback.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'
                          )}
                        >
                          {stockAlertFeedback.text}
                        </div>
                      )}
                    </form>
                  ) : (
                    <div className="flex gap-4">
                      <button 
                        onClick={handleAdd}
                        disabled={!selectedSize || !selectedColor || !selectedVariant}
                        className={cn(
                          "flex-1 py-5 rounded-2xl font-black text-xl transition-all flex items-center justify-center gap-3 cursor-pointer",
                          (!selectedSize || !selectedColor || !selectedVariant)
                            ? "bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200"
                            : "bg-brand-primary text-white shadow-lg shadow-brand-primary/20 hover:scale-[1.02] active:scale-[0.98]"
                        )}
                      >
                        <ShoppingBag size={24} />
                        {!selectedSize 
                          ? "Select Size" 
                          : !selectedColor 
                            ? "Select Color" 
                            : "Add to Bag"}
                      </button>

                      <button
                        type="button"
                        onClick={() => product && toggleWishlist(product)}
                        className="p-5 border-2 border-gray-100 hover:border-red-500 hover:text-red-500 rounded-2xl transition-all flex items-center justify-center bg-white"
                        title="Save to Wishlist"
                      >
                        <Heart size={24} className={product && wishlist.some(item => Number(item.productId) === Number(product.id)) ? "fill-red-500 text-red-500 scale-110" : "text-gray-400"} />
                      </button>
                    </div>
                  )}
                </div>

                {/* Floating Mobile Quick Add Bar */}
                <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border-t border-gray-200 dark:border-stone-800 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-2xl flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {selectedColor && (
                      <div 
                        className="w-7 h-7 rounded-full border border-black/15 shrink-0 shadow-xs"
                        style={{ backgroundColor: getColorHex(selectedColor) }}
                      />
                    )}
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-black text-gray-900 dark:text-stone-100 truncate">
                        {priceDisplay}
                      </span>
                      <span className="text-[10px] text-gray-500 dark:text-stone-400 font-bold truncate">
                        {selectedSize || 'Pick Size'} {selectedColor ? `• ${selectedColor}` : ''}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAdd}
                    disabled={!selectedSize || !selectedColor || !selectedVariant}
                    className={cn(
                      "py-2.5 px-4 rounded-xl font-black text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shrink-0 cursor-pointer",
                      (!selectedSize || !selectedColor || !selectedVariant)
                        ? "bg-gray-100 dark:bg-stone-800 text-gray-400 dark:text-stone-500 border border-gray-200 dark:border-stone-700 cursor-not-allowed"
                        : "bg-brand-primary text-white shadow-md shadow-brand-primary/20 active:scale-95"
                    )}
                  >
                    <ShoppingBag size={14} />
                    <span>{!selectedSize ? "Select Size" : !selectedColor ? "Select Color" : "Add to Bag"}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Product Custom Image Manager Modal */}
        <ProductImageManagerModal
          productId={currentProductId}
          productName={product?.name || 'Shop Item'}
          stockThumbnailUrl={product?.thumbnail_url}
          stockImages={allImages}
          isOpen={showImageManager}
          onClose={() => setShowImageManager(false)}
          onImagesUpdated={(data) => {
            setCustomImageData(data);
            setCurrentImageIdx(0);
          }}
        />

        {/* Product Pricing Adjustment Modal */}
        {showPricingModal && product && (
          <AdminProductPricingModal
            isOpen={showPricingModal}
            onClose={() => setShowPricingModal(false)}
            product={product}
            pricingConfig={localPricingConfig}
            onSaved={() => {
              // Local update triggered
            }}
          />
        )}
      </motion.div>

      {/* High-Resolution Shirt Enlargement Lightbox with Zoom & Pan */}
      <ProductImageLightbox
        isOpen={isLightboxOpen}
        images={carouselImages.map(img => getHighResImageUrl(img))}
        initialIndex={currentImageIdx}
        productName={product?.name || 'Fantasy Forge Shirt'}
        selectedColor={selectedColor}
        onClose={() => setIsLightboxOpen(false)}
        onIndexChange={(newIdx) => handleImageSelect(newIdx)}
      />

      {/* Comprehensive Size Guide & Photo Model Comparisons Modal */}
      <SizeGuideModal
        isOpen={isSizeGuideOpen}
        onClose={() => setIsSizeGuideOpen(false)}
        product={product}
        activeModel={matchedModel}
      />
    </div>
  );
}
