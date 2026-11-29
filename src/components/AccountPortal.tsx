import React, { useEffect, useState } from 'react';
import { useFirebase } from './FirebaseProvider';
import { db, isQuotaExceededError } from '../lib/firebase';
import { collection, query, where, getDocs, orderBy, Timestamp, doc, getDoc, setDoc, updateDoc, limit } from 'firebase/firestore';
import { Package, Clock, CreditCard, Shield, ChevronRight, Loader2, Smile, AlertCircle, Check, Cake, Award, Plus, Trash2, Lock, Edit3, Share2, Settings, Copy, ExternalLink, X, Gift, Truck, Flame, Hammer, Mail, Sparkles, Percent, Palette, ShieldCheck, KeyRound, ArrowLeft, Sun, Moon, MailCheck, MailX, Bookmark, BookmarkCheck, BookOpen } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { useTheme } from '../context/ThemeContext';
import TrackingDashboard from './TrackingDashboard';
import ShippingDashboard from './ShippingDashboard';
import OrderStatusTimeline from './OrderStatusTimeline';
import CustomerTagBadge from './CustomerTagBadge';
import MfaSecuritySettings from './MfaSecuritySettings';
import CreatorStudioDashboard from './CreatorStudioDashboard';
import AvatarPickerModal from './AvatarPickerModal';
import OnboardingQuestionnaireModal from './OnboardingQuestionnaireModal';
import { getCustomerTagDiscount, loadCustomerTagRules, CustomerTagRule } from '../lib/customerTags';
import OrdersCategory from './account/OrdersCategory';
import FamilyVaultCategory from './account/FamilyVaultCategory';
import PaymentsSecurityCategory from './account/PaymentsSecurityCategory';
import GuildRewardsCategory from './account/GuildRewardsCategory';

const SIZES = {
  Adult: {
    Men: {
      tops: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'],
      bottoms: ['28', '30', '32', '34', '36', '38', '40', '42'],
      shoes: ['6', '7', '8', '9', '10', '11', '12', '13', '14']
    },
    Women: {
      tops: ['XXS', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'],
      bottoms: ['0 (24)', '2 (25)', '4 (26)', '6 (27)', '8 (28)', '10 (30)', '12 (32)', '14 (34)', '16 (36)'],
      shoes: ['5', '5.5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11']
    }
  },
  Kids: {
    tops: ['XS (4-5)', 'S (6-7)', 'M (8)', 'L (10-12)', 'XL (14-16)'],
    bottoms: ['4', '5', '6', '7', '8', '10', '12', '14', '16'],
    shoes: ['11C', '12C', '13C', '1Y', '2Y', '3Y', '4Y', '5Y', '6Y']
  },
  Toddlers: {
    tops: ['2T', '3T', '4T', '5T'],
    bottoms: ['2T', '3T', '4T', '5T'],
    shoes: ['5C', '6C', '7C', '8C', '9C', '10C']
  },
  Baby: {
    tops: ['0-3M', '3-6M', '6-9M', '12M', '18M', '24M'],
    bottoms: ['0-3M', '3-6M', '6-9M', '12M', '18M', '24M'],
    shoes: ['0-3M', '3-6M', '6-12M', '12-18M', '18-24M']
  }
};

const getTopsList = (category: string, gender?: string) => {
  const catData = (SIZES as any)[category];
  if (!catData) return [];
  if (category === 'Adult') {
    const gen = gender === 'Women' ? 'Women' : 'Men';
    return catData[gen]?.tops || [];
  }
  return catData.tops || [];
};

const getBottomsList = (category: string, gender?: string) => {
  const catData = (SIZES as any)[category];
  if (!catData) return [];
  if (category === 'Adult') {
    const gen = gender === 'Women' ? 'Women' : 'Men';
    return catData[gen]?.bottoms || [];
  }
  return catData.bottoms || [];
};

const getShoesList = (category: string, gender?: string) => {
  const catData = (SIZES as any)[category];
  if (!catData) return [];
  if (category === 'Adult') {
    const gen = gender === 'Women' ? 'Women' : 'Men';
    return catData[gen]?.shoes || [];
  }
  return catData.shoes || [];
};

interface AccountPortalProps {
  onNavigate?: (view: string) => void;
  onSelectPost?: (postId: string) => void;
}

export default function AccountPortal({ onNavigate, onSelectPost }: AccountPortalProps) {
  const { user, profile, signIn, updateConsent, updateBirthdays, updateFamilySizes, wishlist, readingList, toggleReadingList, updateNewsletterSubscription, claimNewsletterSubscriptionBonus } = useFirebase();
  const { theme, isDark, setTheme, isTransitioning, isSyncingWithFirebase } = useTheme();

  const loadLocalOrdersBackup = React.useCallback((uid?: string, email?: string): any[] => {
    if (typeof window === 'undefined') return [];
    const list: any[] = [];
    const seen = new Set<string>();
    const tryAdd = (key: string) => {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            parsed.forEach(o => {
              if (o && o.id && !seen.has(o.id)) {
                seen.add(o.id);
                list.push(o);
              }
            });
          }
        }
      } catch (_) {}
    };

    if (uid) tryAdd(`fantasy_forge_orders_${uid}`);
    if (email) tryAdd(`fantasy_forge_orders_${email.toLowerCase().trim()}`);
    tryAdd('fantasy_forge_orders_global');
    return list;
  }, []);

  const [orders, setOrders] = useState<any[]>(() => {
    return loadLocalOrdersBackup(user?.uid, user?.email || undefined);
  });

  const effectiveFamilySizes: any[] = React.useMemo(() => {
    if (Array.isArray(profile?.familySizes) && profile.familySizes.length > 0) {
      return profile.familySizes;
    }
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('fantasy_forge_family_vault_backup') || (user?.uid ? localStorage.getItem('fantasy_forge_family_' + user.uid) : null);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  }, [profile?.familySizes, user?.uid]);
  const [orderTab, setOrderTab] = useState<'current' | 'fulfilled'>('current');
  const [activeCategory, setActiveCategory] = useState<'orders' | 'vault' | 'newsletter' | 'payments-security' | 'rewards'>(() => {
    try {
      const saved = sessionStorage.getItem('fantasy_forge_account_category');
      if (saved) return saved as any;
    } catch (_) {}
    return 'orders';
  });
  const [activeSubcategory, setActiveSubcategory] = useState<string>(() => {
    try {
      const saved = sessionStorage.getItem('fantasy_forge_account_subcategory');
      if (saved) return saved;
    } catch (_) {}
    return 'current';
  });
  const [loading, setLoading] = useState(true);
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [activeTrackingOrderId, setActiveTrackingOrderId] = useState<string | null>(null);
  const [activePortalSection, setActivePortalSection] = useState<'overview' | 'creator' | 'security' | 'newsletter' | 'reading-list' | 'shipping-dashboard'>(() => {
    try {
      const saved = sessionStorage.getItem('fantasy_forge_account_section');
      if (saved) return saved as any;
    } catch (_) {}
    return 'overview';
  });

  useEffect(() => {
    try {
      sessionStorage.setItem('fantasy_forge_account_category', activeCategory);
      sessionStorage.setItem('fantasy_forge_account_subcategory', activeSubcategory);
      sessionStorage.setItem('fantasy_forge_account_section', activePortalSection);
    } catch (_) {}
  }, [activeCategory, activeSubcategory, activePortalSection]);
  const [readingListSearch, setReadingListSearch] = useState('');
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [showOrientationModal, setShowOrientationModal] = useState(false);
  const [newsletterLoading, setNewsletterLoading] = useState(false);
  const [newsletterFeedback, setNewsletterFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [selectedNewsletterTopics, setSelectedNewsletterTopics] = useState<string[]>(() => {
    return Array.isArray(profile?.newsletterPreferences) && profile.newsletterPreferences.length > 0
      ? profile.newsletterPreferences
      : ['drops', 'discounts', 'lore', 'seasonal'];
  });

  // Keep selectedNewsletterTopics in sync with profile safely
  useEffect(() => {
    if (Array.isArray(profile?.newsletterPreferences) && profile.newsletterPreferences.length > 0) {
      setSelectedNewsletterTopics(prev => {
        const next = profile.newsletterPreferences;
        if (prev.length === next.length && prev.every((v, i) => v === next[i])) {
          return prev;
        }
        return next;
      });
    }
  }, [profile?.newsletterPreferences]);

  const handleToggleNewsletter = async (newOptIn: boolean) => {
    setNewsletterLoading(true);
    setNewsletterFeedback(null);
    try {
      const res = await updateNewsletterSubscription(newOptIn, selectedNewsletterTopics);
      if (res.success) {
        if (newOptIn) {
          // Safeguard: Check if bonus was already granted previously
          if (!profile?.newsletterBonusGranted && !profile?.newsletterBonusClaimed && claimNewsletterSubscriptionBonus) {
            const claimRes = await claimNewsletterSubscriptionBonus(25);
            if (claimRes.awarded) {
              setNewsletterFeedback({
                type: 'success',
                message: 'Enrolled successfully! +25 bonus Forge Embers added to your vault.'
              });
            } else {
              setNewsletterFeedback({
                type: 'success',
                message: 'Enrolled successfully! You will receive exclusive guild drops and loot codes.'
              });
            }
          } else {
            // Re-enrolling after unsubscribing: 0 additional embers awarded
            setNewsletterFeedback({
              type: 'success',
              message: 'Re-enrolled in guild dispatches! (Welcome bonus embers are limited to 1 claim and were previously credited).'
            });
          }
        } else {
          setNewsletterFeedback({
            type: 'success',
            message: 'You have been opted out of guild dispatches. You can re-enroll anytime with 1 click.'
          });
        }
      } else {
        setNewsletterFeedback({
          type: 'error',
          message: res.error || 'Failed to update newsletter status.'
        });
      }
    } catch (err: any) {
      setNewsletterFeedback({
        type: 'error',
        message: err?.message || 'Error updating status.'
      });
    } finally {
      setNewsletterLoading(false);
      setTimeout(() => setNewsletterFeedback(null), 4000);
    }
  };

  const handleSaveTopicPreferences = async () => {
    setNewsletterLoading(true);
    setNewsletterFeedback(null);
    try {
      const res = await updateNewsletterSubscription(Boolean(profile?.emailOptIn), selectedNewsletterTopics);
      if (res.success) {
        setNewsletterFeedback({
          type: 'success',
          message: 'Topic preferences saved successfully!'
        });
      } else {
        setNewsletterFeedback({
          type: 'error',
          message: res.error || 'Failed to save topics.'
        });
      }
    } catch (err: any) {
      setNewsletterFeedback({
        type: 'error',
        message: 'Failed to save preferences.'
      });
    } finally {
      setNewsletterLoading(false);
      setTimeout(() => setNewsletterFeedback(null), 3000);
    }
  };

  // Tag rules & customer discount calculation
  const [tagRules, setTagRules] = useState<CustomerTagRule[]>([]);
  useEffect(() => {
    loadCustomerTagRules().then(setTagRules);
  }, []);

  const activeTagDiscount = getCustomerTagDiscount(profile?.tags, tagRules);
  
  // Birthdays
  const [newBdayName, setNewBdayName] = useState('');
  const [newBdayDate, setNewBdayDate] = useState('');
  const [showBdayForm, setShowBdayForm] = useState(false);

  // Edit presets
  const [editingVaultIndex, setEditingVaultIndex] = useState<number | null>(null);

  // Family Sizes
  const [showVaultForm, setShowVaultForm] = useState(false);
  const [vaultEntry, setVaultEntry] = useState({
    name: '',
    relationship: '',
    category: 'Adult',
    topSize: '',
    bottomSize: '',
    bottomLength: '',
    shoeSize: '',
    birthday: '',
    favoriteColors: '',
    fitPreference: 'Regular',
    gender: 'Men'
  });

  // Sharing States
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareSubject, setShareSubject] = useState<any>(null); // Member object being shared
  const [sharePurchasedSelected, setSharePurchasedSelected] = useState<any[]>([]); // Items selected to share
  const [shareWishSelected, setShareWishSelected] = useState<any[]>([]); // Wishlist items selected
  const [generatedShareCode, setGeneratedShareCode] = useState<string | null>(null);
  const [generatingShare, setGeneratingShare] = useState(false);

  // Import States
  const [showImportModal, setShowImportModal] = useState(false);
  const [importCode, setImportCode] = useState('');
  const [searchingImport, setSearchingImport] = useState(false);
  const [importPreview, setImportPreview] = useState<any>(null);
  const [importError, setImportError] = useState<string | null>(null);

  // Stripe Payment Methods States
  const [paymentCards, setPaymentCards] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('fantasy_forge_payment_cards');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('fantasy_forge_payment_cards', JSON.stringify(paymentCards));
    } catch (e) {
      console.error(e);
    }
  }, [paymentCards]);

  const [showAddCardModal, setShowAddCardModal] = useState(false);
  const [newCardName, setNewCardName] = useState('');
  const [newCardNumber, setNewCardNumber] = useState('');
  const [newCardExpiry, setNewCardExpiry] = useState('');
  const [newCardCvc, setNewCardCvc] = useState('');

  // Card Actions
  const handleAddPaymentCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCardName || !newCardNumber || !newCardExpiry) return;
    const last4 = newCardNumber.replace(/\s+/g, '').slice(-4) || '4242';
    const cleanBrand = newCardNumber.trim().startsWith('3') ? 'amex' : (newCardNumber.trim().startsWith('5') ? 'mastercard' : 'visa');
    const newCard = {
      id: `card_${Date.now()}`,
      brand: cleanBrand,
      last4,
      expMonth: newCardExpiry.split('/')[0] || '12',
      expYear: '20' + (newCardExpiry.split('/')[1] || '28'),
      name: newCardName,
      isDefault: paymentCards.length === 0
    };
    setPaymentCards(prev => [...prev, newCard]);
    // reset card fields
    setNewCardName('');
    setNewCardNumber('');
    setNewCardExpiry('');
    setNewCardCvc('');
    setShowAddCardModal(false);
  };

  const handleRemovePaymentCard = (id: string) => {
    setPaymentCards(prev => prev.filter(c => c.id !== id));
  };

  const handleSetDefaultCard = (id: string) => {
    setPaymentCards(prev => prev.map(c => ({
      ...c,
      isDefault: c.id === id
    })));
  };

  // Share Capsule Actions
  const handleOpenShare = (entry: any) => {
    setShareSubject(entry);
    setSharePurchasedSelected([]);
    setShareWishSelected([]);
    setGeneratedShareCode(null);
    setShowShareModal(true);
  };

  const handlePublishCapsule = async () => {
    if (!user || !shareSubject) return;
    setGeneratingShare(true);
    try {
      const randHex = Math.random().toString(36).substring(2, 8).toUpperCase();
      const code = `SM-${randHex}`;
      
      const docRef = doc(db, 'shared_members', code);
      const capsule = {
        senderId: user.uid,
        senderName: profile?.displayName || user.displayName || 'Giver of Smiles',
        name: shareSubject.name,
        relationship: shareSubject.relationship,
        category: shareSubject.category,
        topSize: shareSubject.topSize || '',
        bottomSize: shareSubject.bottomSize || '',
        shoeSize: shareSubject.shoeSize || '',
        birthday: shareSubject.birthday || '',
        favoriteColors: shareSubject.favoriteColors || '',
        fitPreference: shareSubject.fitPreference || 'Regular',
        purchasedItems: sharePurchasedSelected,
        wishlistItems: shareWishSelected,
        createdAt: new Date().toISOString()
      };
      
      await setDoc(docRef, capsule);
      setGeneratedShareCode(code);
    } catch (err) {
      console.error("Failed to generate share capsule:", err);
    } finally {
      setGeneratingShare(false);
    }
  };

  // Import Capsule Actions
  const handleLookUpImport = async () => {
    if (!importCode.trim()) return;
    setSearchingImport(true);
    setImportError(null);
    
    let cleanCode = importCode.trim().toUpperCase();
    if (cleanCode.includes('SHARE_MEMBER=')) {
      const match = cleanCode.match(/SHARE_MEMBER=([^&]+)/i);
      if (match && match[1]) {
        cleanCode = match[1];
      }
    }
    
    try {
      const docRef = doc(db, 'shared_members', cleanCode);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setImportPreview(docSnap.data());
      } else {
        setImportError("Sorry, we couldn't find a shared profile matching that code index. Double check your code and try again.");
      }
    } catch (err: any) {
      console.error("Failed to fetch shared capsule:", err);
      setImportError(`Failed to fetch: ${err.message || err}`);
    } finally {
      setSearchingImport(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview || !user) return;
    const current = profile?.familySizes || [];
    
    let targetName = importPreview.name;
    const exists = current.some((m: any) => m.name.toLowerCase() === targetName.toLowerCase());
    if (exists) {
      targetName = `${targetName} (Imported)`;
    }
    
    const newMember = {
      name: targetName,
      relationship: importPreview.relationship || 'Other',
      category: importPreview.category || 'Adult',
      topSize: importPreview.topSize || '',
      bottomSize: importPreview.bottomSize || '',
      bottomLength: importPreview.bottomLength || '',
      shoeSize: importPreview.shoeSize || '',
      birthday: importPreview.birthday || '',
      favoriteColors: importPreview.favoriteColors || '',
      fitPreference: importPreview.fitPreference || 'Regular'
    };
    
    await updateFamilySizes([...current, newMember]);
    
    if (importPreview.wishlistItems && importPreview.wishlistItems.length > 0) {
      for (const item of importPreview.wishlistItems) {
        if (item.productId) {
          try {
            const itemRef = doc(db, 'users', user.uid, 'savedItems', String(item.productId));
            await setDoc(itemRef, {
              userId: user.uid,
              productId: Number(item.productId),
              name: item.name,
              thumbnail_url: item.thumbnail_url || '',
              createdAt: new Date().toISOString()
            }, { merge: true });
          } catch (e) {
            console.warn("Failed to append wishlist items on import:", e);
          }
        }
      }
    }
    
    setShowImportModal(false);
    setImportCode('');
    setImportPreview(null);
    setImportError(null);
  };

  // Auto detect import param on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shareId = params.get('share_member');
    if (shareId) {
      setImportCode(shareId);
      setShowImportModal(true);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const [tempConsent, setTempConsent] = useState<'none' | 'selected' | 'all'>('none');
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (user && profile) {
      if (!profile.acceptedMarketingTerms) {
        setShowConsentModal(true);
      }
      setTempConsent(profile.marketingConsent || 'none');
    }
  }, [user, profile]);

  const handleConfirmConsent = async () => {
    setUpdating(true);
    try {
      await updateConsent(tempConsent);
      setShowConsentModal(false);
    } catch (error) {
      console.error(error);
    } finally {
      setUpdating(false);
    }
  };

  useEffect(() => {
    async function fetchOrders() {
      if (!user) return;
      setLoading(true);
      try {
        const ordersMap = new Map<string, any>();

        // 1. Fetch strictly by userId with pagination limit(20)
        const qUser = query(
          collection(db, 'orders'),
          where('userId', '==', user.uid),
          limit(20)
        );
        const userSnap = await getDocs(qUser);
        userSnap.docs.forEach(docSnap => {
          ordersMap.set(docSnap.id, { id: docSnap.id, ...docSnap.data() });
        });

        // 2. Proactively fetch matching guest orders by shipping.email if email is available (capped to 20)
        const userEmail = (user.email || '').toLowerCase().trim();
        if (userEmail) {
          try {
            const qEmail = query(
              collection(db, 'orders'),
              where('shipping.email', '==', userEmail),
              limit(20)
            );
            const emailSnap = await getDocs(qEmail);
            emailSnap.docs.forEach(docSnap => {
              if (!ordersMap.has(docSnap.id)) {
                ordersMap.set(docSnap.id, { id: docSnap.id, ...docSnap.data() });
              }
            });
          } catch (emailErr) {
            console.warn("Proactive email lookup query notice:", emailErr);
          }
        }

        const fetchedOrders = Array.from(ordersMap.values());

        // 3. Auto-link guest orders matching this user account in Firestore
        for (const ord of fetchedOrders) {
          if ((!ord.userId || ord.userId === 'guest') && user.uid) {
            try {
              const orderRef = doc(db, 'orders', ord.id);
              await updateDoc(orderRef, { userId: user.uid });
              ord.userId = user.uid;
            } catch (claimErr) {
              console.warn("Proactive order linking warning:", claimErr);
            }
          }
        }

        // Client-side robust sorting by createdAt descending (newest first)
        fetchedOrders.sort((a: any, b: any) => {
          const valA = a.createdAt instanceof Timestamp ? a.createdAt.toMillis() : (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0);
          const valB = b.createdAt instanceof Timestamp ? b.createdAt.toMillis() : (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0);
          return valB - valA;
        });

        setOrders(fetchedOrders);
        try {
          localStorage.setItem(`fantasy_forge_orders_${user.uid}`, JSON.stringify(fetchedOrders));
        } catch (_) {}
      } catch (error) {
        if (!isQuotaExceededError(error)) {
          console.error("Error fetching orders:", error);
        } else {
          console.warn("Firestore quota reached when fetching orders, using cache.");
        }
        const cached = loadLocalOrdersBackup(user.uid, user.email || undefined);
        if (cached.length > 0) {
          setOrders(cached);
        }
      } finally {
        setLoading(false);
      }
    }

    fetchOrders();
  }, [user]);

  const handleAddBirthday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBdayName || !newBdayDate) return;
    const current = profile?.childBirthdays || [];
    await updateBirthdays([...current, { name: newBdayName, date: newBdayDate }]);
    setNewBdayName('');
    setNewBdayDate('');
    setShowBdayForm(false);
  };

  const handleRemoveBirthday = async (index: number) => {
    const current = [...(profile?.childBirthdays || [])];
    current.splice(index, 1);
    await updateBirthdays(current);
  };

  const handleAddVaultEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultEntry.name || !vaultEntry.relationship) return;
    const current = [...effectiveFamilySizes];
    
    if (editingVaultIndex !== null) {
      current[editingVaultIndex] = vaultEntry;
    } else {
      current.push(vaultEntry);
    }
    
    await updateFamilySizes(current);
    setVaultEntry({
      name: '',
      relationship: '',
      category: 'Adult',
      topSize: '',
      bottomSize: '',
      bottomLength: '',
      shoeSize: '',
      birthday: '',
      favoriteColors: '',
      fitPreference: 'Regular',
      gender: 'Men'
    });
    setEditingVaultIndex(null);
    setShowVaultForm(false);
  };

  const handleRemoveVaultEntry = async (index: number) => {
    const current = [...effectiveFamilySizes];
    current.splice(index, 1);
    await updateFamilySizes(current);
  };

  if (activeTrackingOrderId) {
    return (
      <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 2xl:px-10 pt-24 sm:pt-28 md:pt-32 pb-16 sm:pb-20 text-stone-900 dark:text-stone-100 transition-colors duration-200">
        <TrackingDashboard 
          initialOrderId={activeTrackingOrderId === 'guest_lookup' ? null : activeTrackingOrderId} 
          onClose={() => setActiveTrackingOrderId(null)} 
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 2xl:px-10 pt-24 sm:pt-28 md:pt-32 pb-16 sm:pb-20 text-stone-900 dark:text-stone-100 transition-colors duration-200">
        <div className="max-w-lg mx-auto text-center py-16 sm:py-20 px-6 sm:px-8 bg-white dark:bg-stone-900 rounded-[32px] sm:rounded-[40px] shadow-sm border border-gray-100 dark:border-stone-800 my-8 sm:my-10 animate-fade-in">
          <div className="w-20 h-20 bg-brand-primary/10 rounded-full flex items-center justify-center mx-auto mb-6 text-brand-primary">
            <Shield size={40} />
          </div>
          <h2 className="text-3xl font-heading font-black mb-4">Your Guild Hub</h2>
          <p className="text-gray-500 mb-8">Sign in to track your custom purchases, manage your adventurer profiles, and save your checkout details securely.</p>
          <button 
            onClick={signIn}
            className="w-full py-4 bg-brand-primary text-white rounded-2xl font-bold text-lg shadow-lg shadow-brand-primary/20 hover:scale-[1.02] transition-transform cursor-pointer"
          >
            Sign In to Portal
          </button>

          <div className="mt-8 pt-6 border-t border-gray-100 dark:border-stone-800">
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-2">Ordered as Guest?</p>
            <button 
              type="button"
              onClick={() => setActiveTrackingOrderId('guest_lookup')}
              className="text-brand-primary font-black text-sm hover:underline hover:scale-[1.02] transition-all cursor-pointer"
            >
              Track with Order ID →
            </button>
          </div>
        </div>
      </div>
    );
  }

  const renderReadingListManagementCard = () => {
    const list = Array.isArray(readingList) ? readingList : [];
    const filteredList = list.filter((item: any) => {
      if (!readingListSearch.trim()) return true;
      const q = readingListSearch.toLowerCase();
      return (
        (item.title && item.title.toLowerCase().includes(q)) ||
        (item.category && item.category.toLowerCase().includes(q)) ||
        (item.author && item.author.toLowerCase().includes(q)) ||
        (item.excerpt && item.excerpt.toLowerCase().includes(q))
      );
    });

    return (
      <div id="reading-list-section" className="bg-white dark:bg-stone-900 p-6 sm:p-8 rounded-[40px] border border-gray-100 dark:border-stone-800 shadow-sm space-y-6">
        {/* Header & Status */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-100 dark:border-stone-800">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-12 h-12 bg-amber-500/10 dark:bg-amber-950/40 rounded-2xl flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
              <Bookmark size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xl font-heading font-black text-gray-900 dark:text-stone-100">
                  Guild Reading List & Saved Chronicles
                </h3>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-300/60 dark:border-amber-700/60">
                  {list.length} Bookmarked
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-stone-400 mt-1">
                Scrolls, quest logs, and lore dispatches you've pinned to your adventurer codex for quick reference.
              </p>
            </div>
          </div>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('blog')}
              className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shrink-0"
            >
              <BookOpen size={14} className="text-amber-600 dark:text-amber-400" />
              <span>Explore All Chronicles</span>
            </button>
          )}
        </div>

        {/* Filter / Search Bar if items exist */}
        {list.length > 0 && (
          <div className="flex items-center justify-between gap-3">
            <input
              type="text"
              placeholder="Search saved chronicles by title, author, or lore category..."
              value={readingListSearch}
              onChange={(e) => setReadingListSearch(e.target.value)}
              className="w-full sm:max-w-md px-4 py-2.5 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:border-amber-500"
            />
            {readingListSearch && (
              <button
                type="button"
                onClick={() => setReadingListSearch('')}
                className="text-xs text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        )}

        {/* List / Empty State */}
        {list.length === 0 ? (
          <div className="text-center py-16 px-4 bg-stone-50 dark:bg-stone-850 rounded-3xl border border-dashed border-stone-200 dark:border-stone-700 space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <Bookmark size={32} />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h4 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Your reading list is currently empty
              </h4>
              <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                When exploring Anvil & Scroll chronicles, tap the bookmark icon on any post to store it here for later reading or quest reference.
              </p>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('blog')}
                className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer inline-flex items-center gap-2"
              >
                <BookOpen size={14} />
                <span>Browse Anvil & Scroll Chronicles</span>
              </button>
            )}
          </div>
        ) : filteredList.length === 0 ? (
          <div className="text-center py-12 px-4 bg-stone-50 dark:bg-stone-850 rounded-2xl border border-stone-200 dark:border-stone-700">
            <p className="text-xs text-stone-500 dark:text-stone-400">
              No saved chronicles match "{readingListSearch}".
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredList.map((item: any) => {
              const pId = item.postId || item.id;
              return (
                <div
                  key={pId}
                  className="bg-stone-50 dark:bg-stone-850 border border-stone-200/80 dark:border-stone-700/80 rounded-2xl p-4 flex flex-col justify-between gap-3 hover:border-amber-400/60 dark:hover:border-amber-600/60 transition-all shadow-2xs group"
                >
                  <div className="flex gap-3.5">
                    {item.coverImage ? (
                      <img
                        src={item.coverImage}
                        alt={item.title}
                        className="w-20 h-20 rounded-xl object-cover shrink-0 border border-stone-200 dark:border-stone-700 group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-xl bg-amber-500/10 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0 border border-stone-200 dark:border-stone-700">
                        <BookOpen size={24} />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                          {item.category || 'Chronicle'}
                        </span>
                        {item.readTime && (
                          <span className="text-[10px] text-stone-400 font-mono">
                            • {item.readTime}
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100 line-clamp-2 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                        {item.title}
                      </h4>
                      {item.excerpt && (
                        <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2">
                          {item.excerpt}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-stone-200/60 dark:border-stone-750">
                    <span className="text-[10px] text-stone-400 font-mono">
                      By {item.author || 'Guild Chronicler'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleReadingList(item)}
                        className="p-1.5 text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-stone-200/50 dark:hover:bg-stone-700/50 transition-colors cursor-pointer"
                        title="Remove from Reading List"
                      >
                        <Trash2 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (onSelectPost) {
                            onSelectPost(pId);
                          } else if (onNavigate) {
                            onNavigate('blog');
                          }
                        }}
                        className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1"
                      >
                        <span>Read Chronicle</span>
                        <ChevronRight size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderNewsletterManagementCard = () => {
    const isSubscribed = Boolean(profile?.emailOptIn);
    const subDate = profile?.newsletterSubscribedAt 
      ? (typeof profile.newsletterSubscribedAt.toDate === 'function'
          ? profile.newsletterSubscribedAt.toDate().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
          : new Date(profile.newsletterSubscribedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }))
      : null;

    const topics = [
      { id: 'drops', label: 'New Forge Drops & 3D Printed Artifacts', desc: 'Dice towers, modular terrain, armor props, and tabletop minis' },
      { id: 'discounts', label: 'Secret Loot Codes & Member Discounts', desc: 'Private seasonal coupon codes and bonus Forge Embers opportunities' },
      { id: 'lore', label: 'Guild Codex Lore & Maker Stories', desc: 'Behind-the-scenes sculpting logs, resin curing tricks, and painting guides' },
      { id: 'seasonal', label: 'Seasonal Quests & Holiday Bundles', desc: 'Limited edition festival releases, Halloween horrors, and Winter solstice sets' }
    ];

    return (
      <div id="newsletter-section" className="bg-white dark:bg-stone-900 p-6 sm:p-8 rounded-[40px] border border-gray-100 dark:border-stone-800 shadow-sm space-y-6">
        {/* Header & Status */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-100 dark:border-stone-800">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-12 h-12 bg-amber-500/10 dark:bg-amber-950/40 rounded-2xl flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
              <Mail size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xl font-heading font-black text-gray-900 dark:text-stone-100">
                  Guild Dispatches & Newsletter
                </h3>
                {isSubscribed ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50">
                    <Check size={12} className="stroke-[3]" />
                    Active Subscriber
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 border border-stone-200 dark:border-stone-700">
                    <MailX size={12} />
                    Opted-Out
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 dark:text-stone-400 mt-1">
                Manage your newsletter subscription status, topic preferences, and adventurer dispatch frequency.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowOrientationModal(true)}
              className="px-4 py-2.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer border border-amber-500/20"
            >
              <Sparkles size={14} className="text-amber-500" />
              <span>Adventurer Orientation</span>
            </button>
          </div>
        </div>

        {/* Feedback Alert */}
        <AnimatePresence>
          {newsletterFeedback && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className={cn(
                "p-4 rounded-2xl text-xs font-bold flex items-center gap-2.5",
                newsletterFeedback.type === 'success'
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                  : "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800"
              )}
            >
              {newsletterFeedback.type === 'success' ? <Check size={16} /> : <AlertCircle size={16} />}
              <span>{newsletterFeedback.message}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Primary Enrollment Control Box */}
        <div className="p-6 bg-brand-bg dark:bg-stone-850 rounded-3xl border border-gray-100 dark:border-stone-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-gray-500 dark:text-stone-400">
                Registered Dispatch Email
              </span>
            </div>
            <p className="text-base font-bold text-gray-900 dark:text-stone-100 font-mono">
              {user?.email || 'No email attached'}
            </p>
            <p className="text-xs text-gray-500 dark:text-stone-400">
              {isSubscribed 
                ? (subDate ? `Subscribed on ${subDate}. You receive our periodic artisan dispatches.` : 'Enrolled. You will receive periodic artisan dispatches.')
                : 'You are currently opted out. No promotional dispatches or marketing messages will be sent.'}
            </p>
          </div>

          <div className="shrink-0 w-full sm:w-auto">
            {isSubscribed ? (
              <button
                type="button"
                disabled={newsletterLoading}
                onClick={() => handleToggleNewsletter(false)}
                className="w-full sm:w-auto px-5 py-3 rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
              >
                {newsletterLoading ? <Loader2 size={16} className="animate-spin" /> : <MailX size={16} />}
                <span>Unsubscribe / Opt Out</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={newsletterLoading}
                onClick={() => handleToggleNewsletter(true)}
                className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow-md shadow-amber-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {newsletterLoading ? <Loader2 size={16} className="animate-spin" /> : <MailCheck size={16} />}
                <span>{(profile?.newsletterBonusGranted || profile?.newsletterBonusClaimed) ? 'Re-enroll in Newsletter' : 'Enroll in Newsletter (+25 Embers)'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Content Topics Selection */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-heading font-black text-gray-900 dark:text-stone-100">
                Dispatch Topic Preferences
              </h4>
              <p className="text-xs text-gray-500 dark:text-stone-400 mt-0.5">
                Customize which updates make it into your courier pouch.
              </p>
            </div>
            <button
              type="button"
              disabled={newsletterLoading}
              onClick={handleSaveTopicPreferences}
              className="px-3.5 py-1.5 rounded-xl bg-gray-100 dark:bg-stone-800 hover:bg-gray-200 dark:hover:bg-stone-700 text-gray-800 dark:text-stone-200 font-bold text-xs transition-colors cursor-pointer"
            >
              Save Preferences
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {topics.map((topic) => {
              const isChecked = selectedNewsletterTopics.includes(topic.id);
              return (
                <label
                  key={topic.id}
                  className={cn(
                    "p-4 rounded-2xl border transition-all flex items-start gap-3 cursor-pointer select-none",
                    isChecked
                      ? "bg-amber-50/40 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800/50 text-gray-900 dark:text-stone-100"
                      : "bg-white dark:bg-stone-850/50 border-gray-150 dark:border-stone-800 text-gray-500 dark:text-stone-400"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={(e) => {
                      const next = e.target.checked
                        ? [...selectedNewsletterTopics, topic.id]
                        : selectedNewsletterTopics.filter(t => t !== topic.id);
                      setSelectedNewsletterTopics(next);
                    }}
                    className="mt-0.5 w-4 h-4 rounded text-amber-600 focus:ring-amber-500/20 border-gray-300 dark:border-stone-700 cursor-pointer"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold">{topic.label}</p>
                    <p className="text-[11px] text-gray-500 dark:text-stone-400 mt-0.5 leading-snug">
                      {topic.desc}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* Orientation & Sizing summary card */}
        <div className="p-5 rounded-2xl bg-stone-50 dark:bg-stone-850/70 border border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Adventurer Orientation Profile
            </span>
            <p className="text-xs text-gray-700 dark:text-stone-300">
              <strong>Archetype:</strong> {profile?.guildArchetype || 'Not completed yet'} • <strong>Interests:</strong> {Array.isArray(profile?.guildInterests) && profile.guildInterests.length > 0 ? profile.guildInterests.join(', ') : 'None specified'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowOrientationModal(true)}
            className="px-4 py-2 bg-white dark:bg-stone-800 hover:bg-gray-50 dark:hover:bg-stone-750 text-gray-800 dark:text-stone-200 border border-gray-200 dark:border-stone-700 rounded-xl font-bold text-xs transition-colors cursor-pointer shrink-0"
          >
            {profile?.questionnaireCompleted ? 'Update Orientation Answers' : 'Take Orientation Questionnaire (+50 Embers)'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 2xl:px-10 pt-24 sm:pt-28 md:pt-32 pb-16 sm:pb-20 text-stone-900 dark:text-stone-100 transition-colors duration-200">
      <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start w-full">
        {/* Mobile Profile Summary Card (Shown on mobile & tablets, hidden on lg desktop) */}
        <div className="lg:hidden w-full bg-white dark:bg-stone-900 p-4 sm:p-5 rounded-3xl border border-gray-100 dark:border-stone-800 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-14 h-14 rounded-full border-2 border-amber-500/30 overflow-hidden shrink-0 bg-stone-800">
                <img 
                  src={user.photoURL || `https://api.dicebear.com/7.x/adventurer/svg?seed=${user.uid}`} 
                  className="w-full h-full object-cover"
                  alt="Profile"
                  referrerPolicy="no-referrer"
                />
                <button
                  type="button"
                  onClick={() => setIsAvatarModalOpen(true)}
                  className="absolute inset-0 bg-black/50 text-white flex items-center justify-center opacity-0 active:opacity-100 hover:opacity-100 transition-opacity text-[9px] font-bold cursor-pointer"
                >
                  Edit
                </button>
              </div>
              <div className="min-w-0">
                <h3 className="font-heading font-black text-base text-gray-900 dark:text-stone-100 truncate">{user.displayName || 'Adventurer'}</h3>
                <p className="text-xs text-gray-500 dark:text-stone-400 font-mono truncate">{user.email}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                    <Flame size={11} className="text-amber-500 animate-pulse" />
                    <span>{profile?.smileCredits || 0} Embers</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsAvatarModalOpen(true)}
                    className="text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    Avatar (18)
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Theme & Admin Controls on Mobile */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setTheme(isDark ? 'parchment' : 'dark')}
                disabled={isTransitioning}
                className="p-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-200 cursor-pointer shadow-2xs"
                title="Toggle Theme"
              >
                {isDark ? <Sun size={16} className="text-amber-400" /> : <Moon size={16} className="text-stone-600" />}
              </button>
              {user?.email?.toLowerCase() === 'sithknight2@gmail.com' && onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="p-2.5 rounded-xl bg-teal-600 text-white text-xs font-bold shadow-xs cursor-pointer"
                  title="Admin Console"
                >
                  <Shield size={16} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Desktop Sidebar / Control Hub (Hidden on mobile) */}
        <div className="hidden lg:block w-80 shrink-0">
          <div className="space-y-4">
            {/* Primary Profile Card */}
            <div className="space-y-4">
              <div className="bg-white dark:bg-stone-900 p-6 rounded-3xl border border-gray-100 dark:border-stone-800 shadow-sm text-center">
                <div className="relative w-24 h-24 mx-auto mb-4 group">
                  <img 
                    src={user.photoURL || `https://api.dicebear.com/7.x/adventurer/svg?seed=${user.uid}`} 
                    className="w-24 h-24 rounded-full border-4 border-amber-500/30 dark:border-amber-500/20 shadow-inner object-cover bg-stone-800"
                    alt="Profile"
                    referrerPolicy="no-referrer"
                  />
                  <button
                    type="button"
                    onClick={() => setIsAvatarModalOpen(true)}
                    className="absolute inset-0 rounded-full bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[11px] font-bold cursor-pointer backdrop-blur-xs"
                    title="Change Themed Avatar"
                  >
                    <Sparkles size={16} className="text-amber-400 mb-0.5 animate-bounce" />
                    <span>Change</span>
                  </button>
                </div>
                <h3 className="text-xl font-heading font-black text-gray-900 dark:text-stone-100">{user.displayName}</h3>
                <p className="text-gray-500 dark:text-stone-400 text-sm">{user.email}</p>
                
                <button
                  type="button"
                  onClick={() => setIsAvatarModalOpen(true)}
                  className="mt-2.5 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 border border-amber-500/20 transition-all inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles size={12} />
                  <span>Choose Themed Avatar (18)</span>
                </button>

                {/* Customer Tags & Discount Badges */}
                {profile?.tags && profile.tags.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1 justify-center">
                    {profile.tags.map((t: string) => (
                      <CustomerTagBadge 
                        key={t} 
                        tag={t} 
                        rules={tagRules} 
                        size="xs" 
                        showRulePill={false} 
                      />
                    ))}
                  </div>
                )}

                {/* Active Universal Tag Discount Card */}
                {activeTagDiscount && (
                  <div className="mt-3 p-2.5 bg-gradient-to-br from-amber-500/15 via-amber-400/10 to-emerald-500/10 dark:from-amber-950/40 dark:via-amber-900/20 dark:to-emerald-950/20 rounded-xl border border-amber-400/40 dark:border-amber-600/40 text-left shadow-2xs">
                    <div className="flex items-center justify-between gap-1.5 mb-1">
                      <span className="text-[10px] font-heading font-black text-amber-900 dark:text-amber-200 flex items-center gap-1">
                        <Sparkles size={11} className="text-amber-600 animate-pulse" />
                        {activeTagDiscount.discountName}
                      </span>
                      <span className="bg-amber-400 text-slate-950 font-black text-[8px] px-1.5 py-0.2 rounded-full uppercase tracking-wider shadow-2xs">
                        {activeTagDiscount.discountPercent}% OFF
                      </span>
                    </div>
                    <p className="text-[9px] text-amber-950/80 dark:text-amber-200/80 leading-snug font-medium">
                      🎉 <strong>Universal discount active:</strong> Automatic <strong>{activeTagDiscount.discountPercent}% off</strong> at checkout!
                    </p>
                  </div>
                )}
                
                <div className="mt-6 p-4 bg-amber-500/5 dark:bg-amber-500/10 rounded-2xl border border-amber-500/10 dark:border-amber-500/20">
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <Flame className="text-amber-500 animate-pulse" size={20} />
                    <span className="font-heading font-black text-2xl text-amber-600 dark:text-amber-400">{profile?.smileCredits || 0}</span>
                  </div>
                  <p className="text-[10px] font-black text-amber-600 dark:text-amber-400 uppercase tracking-wider mb-3">Forge Embers</p>
                  
                  <div className="space-y-1">
                    <div className="flex justify-between text-[8px] font-black uppercase tracking-tighter text-amber-600/80 dark:text-amber-400/80">
                      <span>Legendary Garb Goal</span>
                      <span>{profile?.smileCredits || 0} / 200</span>
                    </div>
                    <div className="h-1.5 w-full bg-amber-500/10 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, ((profile?.smileCredits || 0) / 200) * 100)}%` }}
                        className="h-full bg-amber-500"
                      />
                    </div>
                    <p className="text-[8px] text-gray-400 dark:text-stone-400 font-medium mt-1">
                      {Math.max(0, 200 - (profile?.smileCredits || 0))} more embers for free legendary gear!
                    </p>
                  </div>

                  <div className="mt-4 pt-4 border-t border-gray-100 dark:border-stone-800 text-left">
                    <p className="text-[10px] text-gray-500 dark:text-stone-400 font-bold leading-normal">
                      🔥 <strong>Dynamic Cashback Savings:</strong> Every 10 Forge Embers equals <strong>$1.00</strong> of real savings! Apply them dynamically via the slider on the cart checkout page.
                    </p>
                  </div>
                </div>

                {/* Forge Energy Theme Profile Setting */}
                <div className="mt-4 p-4 rounded-2xl border text-left transition-all bg-slate-50 border-gray-100 dark:bg-stone-900/60 dark:border-stone-800">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-heading font-black text-gray-900 dark:text-amber-300 flex items-center gap-1.5">
                      <Flame size={14} className="text-amber-500" />
                      Forge Energy Theme
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300/60 dark:border-amber-700/60 shadow-2xs">
                      <Check size={10} className="stroke-[3]" />
                      Firebase Synced
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 dark:text-stone-400 leading-snug mb-3 font-medium">
                    Your visual theme setting is synchronized with your adventurer profile and persists across all devices and page refreshes.
                  </p>
                  
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTheme('parchment')}
                      disabled={isTransitioning}
                      className={cn(
                        "py-2 px-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center justify-center gap-1.5 border shadow-2xs",
                        !isDark
                          ? "bg-amber-100 text-amber-950 border-amber-300 ring-2 ring-amber-400/30"
                          : "bg-white/80 dark:bg-stone-800 text-gray-700 dark:text-stone-300 border-gray-200 dark:border-stone-700 hover:bg-gray-100 dark:hover:bg-stone-750"
                      )}
                    >
                      <Sun size={13} className={!isDark ? "text-amber-700" : "text-gray-400"} />
                      Light Mode
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme('dark')}
                      disabled={isTransitioning}
                      className={cn(
                        "py-2 px-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center justify-center gap-1.5 border shadow-2xs",
                        isDark
                          ? "bg-amber-500/20 text-amber-300 border-amber-500/50 ring-2 ring-amber-400/30"
                          : "bg-white/80 dark:bg-stone-800 text-gray-700 dark:text-stone-300 border-gray-200 dark:border-stone-700 hover:bg-gray-100 dark:hover:bg-stone-750"
                      )}
                    >
                      <Moon size={13} className={isDark ? "text-amber-400" : "text-gray-400"} />
                      Dark Mode
                    </button>
                  </div>
                </div>
              </div>

              {user?.email?.toLowerCase() === 'sithknight2@gmail.com' && onNavigate && (
                <div className="bg-gradient-to-r from-teal-500/10 to-teal-600/5 border border-teal-500/20 p-5 rounded-3xl text-left">
                  <h4 className="font-heading font-black text-teal-955 text-sm mb-1 flex items-center gap-1.5">
                    <Shield className="text-teal-600 animate-pulse" size={15} />
                    Forge Administrator Privileges Active
                  </h4>
                  <p className="text-[11px] text-teal-800 leading-snug mb-3.5">
                    Maintain and moderate the Forge Legends gallery, approve uploads, or remove active customer images.
                  </p>
                  <button
                    onClick={() => onNavigate('admin')}
                    className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs py-2 rounded-xl transition-all shadow-md shadow-teal-600/15 cursor-pointer"
                  >
                    Open Admin Console
                  </button>
                </div>
              )}
            </div>

            {/* Column 2 on Tablets / Navigation Links & Security */}
            <div className="space-y-4">
              {/* Account Navigation Sidebar Links */}
              <div className="bg-white dark:bg-stone-900 rounded-3xl border border-gray-100 dark:border-stone-800 overflow-hidden shadow-sm">
                {[
                  {
                    id: 'orders',
                    label: 'Orders & Tracking',
                    desc: 'Current & Previous Orders, Shipping',
                    icon: Package,
                    count: orders.length,
                    active: activeCategory === 'orders',
                    onClick: () => {
                      setActiveCategory('orders');
                      setActiveSubcategory('current');
                      setActiveTrackingOrderId(null);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  },
                  {
                    id: 'vault',
                    label: 'Family Vault',
                    desc: 'Sizing Profiles, Birthdays, Sharing',
                    icon: Shield,
                    badge: effectiveFamilySizes.length > 0 ? `${effectiveFamilySizes.length} Members` : 'Setup',
                    badgeColor: 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 font-bold',
                    active: activeCategory === 'vault',
                    onClick: () => {
                      setActiveCategory('vault');
                      setActiveSubcategory('profiles');
                      setActiveTrackingOrderId(null);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  },
                  {
                    id: 'newsletter',
                    label: 'Newsletter Preferences',
                    desc: 'Dispatch Topics & Reading List',
                    icon: Mail,
                    badge: profile?.emailOptIn ? 'Subscribed' : 'Opted-Out',
                    badgeColor: profile?.emailOptIn 
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300' 
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400',
                    active: activeCategory === 'newsletter',
                    onClick: () => {
                      setActiveCategory('newsletter');
                      setActiveSubcategory('preferences');
                      setActiveTrackingOrderId(null);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  },
                  {
                    id: 'payments-security',
                    label: 'Payments & Securities',
                    desc: 'Saved Cards, 2FA & Privacy',
                    icon: ShieldCheck,
                    badge: 'AES-256',
                    badgeColor: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300',
                    active: activeCategory === 'payments-security',
                    onClick: () => {
                      setActiveCategory('payments-security');
                      setActiveSubcategory('payments');
                      setActiveTrackingOrderId(null);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  },
                  {
                    id: 'rewards',
                    label: 'Guild Rewards & Perks',
                    desc: 'Embers, Milestones & VIP Perks',
                    icon: Flame,
                    badge: `${profile?.smileCredits || 0} Embers`,
                    badgeColor: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 font-bold',
                    active: activeCategory === 'rewards',
                    onClick: () => {
                      setActiveCategory('rewards');
                      setActiveSubcategory('embers');
                      setActiveTrackingOrderId(null);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    className={cn(
                      "w-full flex items-center justify-between p-4 transition-colors border-b last:border-0 border-gray-50 dark:border-stone-800 cursor-pointer text-left",
                      item.active ? "bg-amber-500/15 text-amber-900 dark:text-amber-300 font-bold" : "hover:bg-gray-50 dark:hover:bg-stone-800 text-gray-700 dark:text-stone-300"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <item.icon size={18} className={item.active ? "text-amber-600 dark:text-amber-400 shrink-0" : "text-gray-400 dark:text-stone-500 shrink-0"} />
                      <div className="min-w-0">
                        <span className="font-semibold text-xs truncate block">{item.label}</span>
                        <span className="text-[10px] text-gray-400 dark:text-stone-500 truncate block font-normal">{item.desc}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.badge && (
                        <span className={cn(
                          "text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-wider",
                          item.badgeColor || "bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300"
                        )}>
                          {item.badge}
                        </span>
                      )}
                      {item.count !== undefined && (
                        <span className="bg-amber-500/10 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs px-2 py-0.5 rounded-full font-bold">
                          {item.count}
                        </span>
                      )}
                      <ChevronRight size={16} className="text-gray-300 dark:text-stone-600" />
                    </div>
                  </button>
                ))}
              </div>

              <div className="p-4 bg-gray-50/50 dark:bg-stone-900/50 rounded-3xl flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-stone-500">
                <Lock className="text-brand-primary dark:text-amber-400" size={10} />
                <span>AES-256 BIT Secured</span>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 w-full min-w-0 flex flex-col gap-6">
          {activeTrackingOrderId ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setActiveTrackingOrderId(null)}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-850 hover:bg-stone-200 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 font-bold text-xs transition-colors cursor-pointer"
              >
                <ArrowLeft size={14} />
                <span>Back to Orders List</span>
              </button>
              <TrackingDashboard 
                initialOrderId={activeTrackingOrderId} 
                onClose={() => setActiveTrackingOrderId(null)} 
              />
            </div>
          ) : (
            <>
              {/* Universal Discount Notification */}
              {activeTagDiscount && (
                <div className="bg-gradient-to-r from-amber-500/10 via-amber-400/15 to-emerald-500/10 dark:from-amber-950/40 dark:via-amber-900/20 dark:to-emerald-950/20 border border-amber-300/80 dark:border-amber-700/60 rounded-2xl p-3.5 sm:p-4 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-400/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 border border-amber-400/30 dark:border-amber-600/30">
                      <Sparkles size={18} className="text-amber-600 dark:text-amber-400 animate-pulse" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-heading font-black text-amber-950 dark:text-amber-200 text-sm">
                          {activeTagDiscount.discountName} Active
                        </h3>
                        <span className="bg-amber-400 text-slate-950 text-[9px] font-black px-2 py-0.2 rounded-full uppercase tracking-wider shadow-2xs">
                          {activeTagDiscount.discountPercent}% OFF ALL ORDERS
                        </span>
                      </div>
                      <p className="text-[11px] text-amber-900/80 dark:text-amber-300/80 mt-0.5">
                        As a valued <strong className="text-amber-950 dark:text-amber-100">{activeTagDiscount.matchingTag}</strong> customer, you automatically save {activeTagDiscount.discountPercent}% on all shop orders!
                      </p>
                    </div>
                  </div>
                  {onNavigate && (
                    <button
                      onClick={() => onNavigate('catalog')}
                      className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-black transition-all shadow-sm hover:scale-105 shrink-0 cursor-pointer"
                    >
                      Shop with {activeTagDiscount.discountPercent}% Off →
                    </button>
                  )}
                </div>
              )}

              {/* MAIN CATEGORIES TAB NAVIGATION */}
              <div id="account-categories-tabs" className="bg-white dark:bg-stone-900 p-1.5 sm:p-2 rounded-2xl sm:rounded-3xl border border-gray-100 dark:border-stone-800 shadow-sm flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth snap-x touch-pan-x w-full">
                {[
                  { id: 'orders', label: 'Orders', icon: Package, count: orders.length },
                  { id: 'vault', label: 'Family Vault', icon: Shield, count: effectiveFamilySizes.length },
                  { id: 'newsletter', label: 'Newsletter Preferences', icon: Mail, badge: profile?.emailOptIn ? 'Subscribed' : undefined },
                  { id: 'payments-security', label: 'Payments & Securities', icon: ShieldCheck, badge: '2FA' },
                  { id: 'rewards', label: 'Guild Rewards & Perks', icon: Flame, count: profile?.smileCredits || 0 },
                ].map((cat) => {
                  const isActive = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setActiveCategory(cat.id as any);
                        if (cat.id === 'orders') setActiveSubcategory('current');
                        else if (cat.id === 'vault') setActiveSubcategory('profiles');
                        else if (cat.id === 'newsletter') setActiveSubcategory('preferences');
                        else if (cat.id === 'payments-security') setActiveSubcategory('payments');
                        else if (cat.id === 'rewards') setActiveSubcategory('embers');
                      }}
                      className={cn(
                        "flex items-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl font-bold text-xs whitespace-nowrap transition-all cursor-pointer shrink-0 min-h-[42px] touch-manipulation snap-start",
                        isActive
                          ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
                          : "text-gray-600 dark:text-stone-400 hover:bg-gray-100 dark:hover:bg-stone-800 bg-stone-50/50 dark:bg-stone-850/50"
                      )}
                    >
                      <cat.icon size={15} />
                      <span>{cat.label}</span>
                      {cat.count !== undefined && (
                        <span className={cn(
                          "text-[10px] px-1.5 py-0.5 rounded-full font-mono font-black",
                          isActive ? "bg-white/20 text-white" : "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400"
                        )}>
                          {cat.count}
                        </span>
                      )}
                      {cat.badge && (
                        <span className={cn(
                          "text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded-full font-black",
                          isActive ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        )}>
                          {cat.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* SUBCATEGORY PILLS */}
              <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar scroll-smooth snap-x touch-pan-x pb-1 w-full">
                {activeCategory === 'orders' && [
                  { id: 'current', label: 'Current Orders', count: orders.filter(o => !['delivered', 'cancelled', 'canceled'].includes((o.status || '').toLowerCase())).length },
                  { id: 'previous', label: 'Previous Orders', count: orders.filter(o => ['delivered', 'cancelled', 'canceled'].includes((o.status || '').toLowerCase())).length },
                  { id: 'shipping', label: 'Live Shipping Hub', badge: 'Carrier Telemetry' }
                ].map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setActiveSubcategory(sub.id)}
                    className={cn(
                      "px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2 shrink-0 border min-h-[38px] touch-manipulation snap-start",
                      activeSubcategory === sub.id
                        ? "bg-amber-50 dark:bg-amber-950/40 border-amber-400 text-amber-900 dark:text-amber-300 shadow-2xs"
                        : "bg-white dark:bg-stone-900 border-stone-200/80 dark:border-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-50 dark:hover:bg-stone-850"
                    )}
                  >
                    <span>{sub.label}</span>
                    {sub.count !== undefined && (
                      <span className="text-[10px] bg-stone-100 dark:bg-stone-800 px-1.5 py-0.2 rounded-full font-mono font-bold">
                        {sub.count}
                      </span>
                    )}
                    {sub.badge && (
                      <span className="text-[9px] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.2 rounded-full font-black uppercase tracking-wider">
                        {sub.badge}
                      </span>
                    )}
                  </button>
                ))}

                {activeCategory === 'vault' && [
                  { id: 'profiles', label: 'Sizing Profiles', count: effectiveFamilySizes.length },
                  { id: 'birthdays', label: 'Birthdays & Celebrations', count: (profile?.childBirthdays || []).length },
                  { id: 'share', label: 'Share & Import Vault' }
                ].map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setActiveSubcategory(sub.id)}
                    className={cn(
                      "px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2 shrink-0 border min-h-[38px] touch-manipulation snap-start",
                      activeSubcategory === sub.id
                        ? "bg-amber-50 dark:bg-amber-950/40 border-amber-400 text-amber-900 dark:text-amber-300 shadow-2xs"
                        : "bg-white dark:bg-stone-900 border-stone-200/80 dark:border-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-50 dark:hover:bg-stone-850"
                    )}
                  >
                    <span>{sub.label}</span>
                    {sub.count !== undefined && (
                      <span className="text-[10px] bg-stone-100 dark:bg-stone-800 px-1.5 py-0.2 rounded-full font-mono font-bold">
                        {sub.count}
                      </span>
                    )}
                  </button>
                ))}

                {activeCategory === 'newsletter' && [
                  { id: 'preferences', label: 'Dispatch & Topics', badge: profile?.emailOptIn ? 'Subscribed' : 'Opted-Out' },
                  { id: 'reading', label: 'Guild Reading List', count: (readingList || []).length }
                ].map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setActiveSubcategory(sub.id)}
                    className={cn(
                      "px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2 shrink-0 border min-h-[38px] touch-manipulation snap-start",
                      activeSubcategory === sub.id
                        ? "bg-amber-50 dark:bg-amber-950/40 border-amber-400 text-amber-900 dark:text-amber-300 shadow-2xs"
                        : "bg-white dark:bg-stone-900 border-stone-200/80 dark:border-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-50 dark:hover:bg-stone-850"
                    )}
                  >
                    <span>{sub.label}</span>
                    {sub.count !== undefined && (
                      <span className="text-[10px] bg-stone-100 dark:bg-stone-800 px-1.5 py-0.2 rounded-full font-mono font-bold">
                        {sub.count}
                      </span>
                    )}
                    {sub.badge && (
                      <span className="text-[9px] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.2 rounded-full font-black uppercase tracking-wider">
                        {sub.badge}
                      </span>
                    )}
                  </button>
                ))}

                {activeCategory === 'payments-security' && [
                  { id: 'payments', label: 'Payment Methods', count: paymentCards.length },
                  { id: 'security', label: '2FA Authentication', badge: 'AES-256' },
                  { id: 'privacy', label: 'Privacy & Marketing Consent' }
                ].map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setActiveSubcategory(sub.id)}
                    className={cn(
                      "px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2 shrink-0 border min-h-[38px] touch-manipulation snap-start",
                      activeSubcategory === sub.id
                        ? "bg-amber-50 dark:bg-amber-950/40 border-amber-400 text-amber-900 dark:text-amber-300 shadow-2xs"
                        : "bg-white dark:bg-stone-900 border-stone-200/80 dark:border-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-50 dark:hover:bg-stone-850"
                    )}
                  >
                    <span>{sub.label}</span>
                    {sub.count !== undefined && (
                      <span className="text-[10px] bg-stone-100 dark:bg-stone-800 px-1.5 py-0.2 rounded-full font-mono font-bold">
                        {sub.count}
                      </span>
                    )}
                    {sub.badge && (
                      <span className="text-[9px] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.2 rounded-full font-black uppercase tracking-wider">
                        {sub.badge}
                      </span>
                    )}
                  </button>
                ))}

                {activeCategory === 'rewards' && [
                  { id: 'embers', label: 'Forge Embers & Cashback', count: profile?.smileCredits || 0 },
                  { id: 'badges', label: 'Milestones & Badges' },
                  { id: 'creator', label: 'Creator Studio' }
                ].map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setActiveSubcategory(sub.id)}
                    className={cn(
                      "px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2 shrink-0 border min-h-[38px] touch-manipulation snap-start",
                      activeSubcategory === sub.id
                        ? "bg-amber-50 dark:bg-amber-950/40 border-amber-400 text-amber-900 dark:text-amber-300 shadow-2xs"
                        : "bg-white dark:bg-stone-900 border-stone-200/80 dark:border-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-50 dark:hover:bg-stone-850"
                    )}
                  >
                    <span>{sub.label}</span>
                    {sub.count !== undefined && (
                      <span className="text-[10px] bg-stone-100 dark:bg-stone-800 px-1.5 py-0.2 rounded-full font-mono font-bold">
                        {sub.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {/* CATEGORY BODY VIEWS */}
              {activeCategory === 'orders' && (
                <OrdersCategory
                  orders={orders}
                  loading={loading}
                  activeSubcategory={activeSubcategory}
                  onSelectOrder={(id) => setActiveTrackingOrderId(id)}
                  onNavigate={onNavigate}
                  onStatusUpdated={(orderId, newStatus, additionalData) => {
                    setOrders(prev => {
                      const updated = prev.map(o => {
                        if (o.id === orderId) {
                          return {
                            ...o,
                            status: newStatus,
                            lastSyncedAt: additionalData?.lastSyncedAt || new Date().toISOString(),
                            shipping: {
                              ...o.shipping,
                              ...(additionalData?.carrier ? { carrier: additionalData.carrier } : {}),
                              ...(additionalData?.trackingNumber ? { trackingNumber: additionalData.trackingNumber } : {}),
                              ...(additionalData?.trackingLink ? { trackingLink: additionalData.trackingLink } : {})
                            }
                          };
                        }
                        return o;
                      });
                      if (user?.uid) {
                        try {
                          localStorage.setItem(`fantasy_forge_orders_${user.uid}`, JSON.stringify(updated));
                        } catch (_) {}
                      }
                      return updated;
                    });
                  }}
                />
              )}

              {activeCategory === 'vault' && (
                <FamilyVaultCategory
                  activeSubcategory={activeSubcategory}
                  effectiveFamilySizes={effectiveFamilySizes}
                  profile={profile}
                  user={user}
                  updateFamilySizes={updateFamilySizes}
                  updateBirthdays={updateBirthdays}
                  onNavigate={onNavigate}
                />
              )}

              {activeCategory === 'newsletter' && (
                <div className="space-y-6">
                  {activeSubcategory === 'preferences'
                    ? renderNewsletterManagementCard()
                    : renderReadingListManagementCard()}
                </div>
              )}

              {activeCategory === 'payments-security' && (
                <PaymentsSecurityCategory
                  activeSubcategory={activeSubcategory}
                  paymentCards={paymentCards}
                  onAddCardClick={() => setShowAddCardModal(true)}
                  onSetDefaultCard={handleSetDefaultCard}
                  onRemoveCard={handleRemovePaymentCard}
                  tempConsent={tempConsent}
                  setTempConsent={setTempConsent}
                  onConfirmConsent={handleConfirmConsent}
                  updatingConsent={updating}
                  profile={profile}
                />
              )}

              {activeCategory === 'rewards' && (
                <GuildRewardsCategory
                  activeSubcategory={activeSubcategory}
                  profile={profile}
                  orders={orders}
                  tagRules={tagRules}
                  activeTagDiscount={activeTagDiscount}
                  onNavigate={onNavigate}
                />
              )}
            </>
          )}
        </div>
      </div>

      {/* Marketing Consent Modal */}
      <AnimatePresence>
        {showConsentModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white w-full max-w-2xl rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-8 md:p-12 overflow-y-auto">
                <div className="text-center mb-8">
                <div className="w-16 h-16 bg-brand-soft/10 rounded-2xl flex items-center justify-center mx-auto mb-6 text-brand-soft">
                  <Smile size={32} />
                </div>
                <h2 className="text-3xl font-heading font-black mb-2">Share Your Legend?</h2>
                <p className="text-gray-500">We'd love to show off your custom gear in our promotional realms!</p>
              </div>

              <div className="bg-brand-bg p-6 rounded-3xl border border-gray-100 mb-8">
                <p className="text-sm text-gray-600 leading-relaxed mb-4">
                  By toggling on, you acknowledge that any images uploaded to Fantasy Forge Creations may be used for promotional quest-boards, guild marketing materials, campaign emails, and our public artifact gallery.
                </p>
                <div className="flex items-center gap-2 text-brand-accent font-bold text-sm">
                  <Check size={16} />
                  <span>Earn up to 100 Ember Credits for sharing!</span>
                </div>
              </div>

              <div className="grid gap-4 mb-10">
                {[
                  { id: 'all', title: 'I Love to Share!', desc: 'All my uploaded images can be used.', bonus: 100 },
                  { id: 'selected', title: 'I\'ll Pick & Choose', desc: 'Only images I specifically flag can be used.', bonus: 50 },
                  { id: 'none', title: 'Keep it Private', desc: 'Do not use any of my images for marketing.', bonus: 0 },
                ].map((option) => {
                  const currentMax = profile?.maxMarketingBonusGranted || 0;
                  const delta = Math.max(0, option.bonus - currentMax);
                  
                  return (
                    <button 
                      key={option.id}
                      onClick={() => setTempConsent(option.id as any)}
                      className={cn(
                        "flex items-center justify-between p-6 rounded-2xl border-2 transition-all text-left",
                        tempConsent === option.id 
                          ? "border-brand-primary bg-brand-primary/5" 
                          : "border-gray-50 hover:border-brand-primary/20 hover:bg-gray-50"
                      )}
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-bold text-gray-900">{option.title}</h4>
                          {delta > 0 && (
                            <span className="text-[10px] bg-brand-accent/20 text-brand-accent px-2 py-0.5 rounded-full font-black">
                              +{delta} CREDITS
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-500">{option.desc}</p>
                      </div>
                      {tempConsent === option.id && <Check className="text-brand-primary" />}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-3">
                <button 
                  onClick={handleConfirmConsent}
                  disabled={updating}
                  className="w-full py-5 bg-brand-primary text-white rounded-2xl font-black text-xl shadow-lg shadow-brand-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {updating && <Loader2 className="animate-spin" size={20} />}
                  Confirm Selection
                </button>
                <button 
                  onClick={() => setShowConsentModal(false)}
                  className="w-full py-4 text-gray-400 font-bold text-sm hover:text-gray-600 transition-colors"
                >
                  Decide Later
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
      {/* Add Payment Method Modal */}
      <AnimatePresence>
        {showAddCardModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-stone-900 w-full max-w-md rounded-[32px] p-6 sm:p-8 shadow-2xl border border-gray-100 dark:border-stone-800"
            >
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center">
                    <CreditCard size={20} />
                  </div>
                  <div>
                    <h3 className="font-heading font-black text-lg text-gray-900 dark:text-stone-100">Add Payment Method</h3>
                    <p className="text-xs text-gray-400 dark:text-stone-400">Tokenized via Stripe Secure Vault</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddCardModal(false)}
                  className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-stone-200 rounded-lg cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleAddPaymentCard} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 mb-1.5">Cardholder Name</label>
                  <input
                    type="text"
                    required
                    value={newCardName}
                    onChange={(e) => setNewCardName(e.target.value)}
                    placeholder="e.g. Leo Vance"
                    className="w-full text-xs p-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 mb-1.5">Card Number</label>
                  <input
                    type="text"
                    required
                    maxLength={19}
                    value={newCardNumber}
                    onChange={(e) => setNewCardNumber(e.target.value)}
                    placeholder="•••• •••• •••• 4242"
                    className="w-full text-xs p-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 mb-1.5">Expires (MM/YY)</label>
                    <input
                      type="text"
                      required
                      maxLength={5}
                      value={newCardExpiry}
                      onChange={(e) => setNewCardExpiry(e.target.value)}
                      placeholder="12/28"
                      className="w-full text-xs p-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono font-bold text-center focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 mb-1.5">CVC / Security Code</label>
                    <input
                      type="password"
                      required
                      maxLength={4}
                      value={newCardCvc}
                      onChange={(e) => setNewCardCvc(e.target.value)}
                      placeholder="•••"
                      className="w-full text-xs p-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono font-bold text-center focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="pt-2 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAddCardModal(false)}
                    className="flex-1 py-3 text-xs font-bold text-stone-500 bg-stone-100 dark:bg-stone-800 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Lock size={12} />
                    <span>Save Card</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    <AvatarPickerModal 
      isOpen={isAvatarModalOpen} 
      onClose={() => setIsAvatarModalOpen(false)} 
    />
    <OnboardingQuestionnaireModal
      isOpen={showOrientationModal}
      onClose={() => setShowOrientationModal(false)}
      initialData={{
        interests: profile?.guildInterests,
        archetype: profile?.guildArchetype,
        emailOptIn: profile?.emailOptIn
      }}
    />
  </div>
);
}
