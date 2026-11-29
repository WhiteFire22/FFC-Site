import React, { useState, useEffect, useRef } from 'react';
import { ShoppingCart, User, Home, Package, LogIn, LogOut, Heart, ShieldCheck, Image, FileText, BookOpen, Menu, X, Sparkles, Gift, ChevronDown, Crown, Sparkle, SlidersHorizontal, Flame, Users, HelpCircle, Truck, Key, Award } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { useFirebase } from './FirebaseProvider';
import { db } from '../lib/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { useTheme } from '../context/ThemeContext';
import { getThemedVaultConfig, DEFAULT_THEMED_VAULT_CONFIG, loadSeasonalThemes, getUpcomingHolidayTheme } from '../lib/seasonal';
import { isLaunchPageExpired } from '../lib/launchEarlyAccess';
import { ThemedVaultConfig, SecretLink } from '../types';
import AuthModal from './AuthModal';
import PlayfulLogo from './PlayfulLogo';
import LogoImage from './LogoImage';
import ThemeToggle from './ThemeToggle';
import AvatarPickerModal from './AvatarPickerModal';
import CurrencySelector from './CurrencySelector';

interface NavbarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  isCartOpen?: boolean;
  isWishlistOpen?: boolean;
  cartCount?: number;
  unlockedSecretLinks?: SecretLink[];
  onOpenSecretGateModal?: () => void;
  activeAffiliateCode?: string | null;
  onOpenAffiliateCodeModal?: () => void;
}

export default function Navbar({ 
  currentView, 
  onNavigate, 
  isCartOpen, 
  isWishlistOpen, 
  cartCount,
  unlockedSecretLinks = [],
  onOpenSecretGateModal,
  activeAffiliateCode,
  onOpenAffiliateCodeModal
}: NavbarProps) {
  const { user, profile, signIn, logout, wishlist, pageLayouts, brandSettings } = useFirebase();
  const { isDark } = useTheme();
  const [vaultConfig, setVaultConfig] = useState<ThemedVaultConfig>(DEFAULT_THEMED_VAULT_CONFIG);
  const [hasActiveTheme, setHasActiveTheme] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalInitialMode, setAuthModalInitialMode] = useState<'login' | 'signup'>('login');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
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

  const isBlogger = Boolean(
    isAdmin ||
    profile?.role === 'blogger' ||
    profile?.role === 'scribe' ||
    profile?.role === 'author' ||
    profile?.isBlogger === true
  );

  const isDeveloper = Boolean(
    isAdmin ||
    profile?.role === 'developer' ||
    profile?.role === 'artificer' ||
    profile?.isDeveloper === true
  );

  const hasStaffAccess = isAdmin || isBlogger || isDeveloper;

  const [isAffiliate, setIsAffiliate] = useState(false);

  useEffect(() => {
    if (!user?.uid) {
      setIsAffiliate(false);
      return;
    }

    if (profile?.isAffiliate || profile?.role === 'affiliate') {
      setIsAffiliate(true);
      return;
    }

    try {
      const q = query(
        collection(db, 'affiliates'),
        where('userId', '==', user.uid)
      );
      const unsubscribe = onSnapshot(q, (snap) => {
        const activeDoc = snap.docs.find(d => d.data().status === 'active');
        setIsAffiliate(Boolean(activeDoc));
      }, (err) => {
        console.warn("Error subscribing to affiliate status in Navbar:", err);
      });
      return () => unsubscribe();
    } catch (e) {
      console.warn("Error checking affiliate status:", e);
    }
  }, [user?.uid, profile]);

  useEffect(() => {
    async function initVaultStatus() {
      try {
        const [cfg, themes] = await Promise.all([
          getThemedVaultConfig(),
          loadSeasonalThemes()
        ]);
        if (cfg) setVaultConfig(cfg);
        const activeTheme = getUpcomingHolidayTheme(themes, cfg || undefined);
        setHasActiveTheme(Boolean(activeTheme));
      } catch (err) {
        console.warn("Error checking active vault theme in navbar:", err);
      }
    }
    initVaultStatus();

    const handleVaultUpdate = () => {
      initVaultStatus();
    };
    window.addEventListener('seasonal-theme-updated', handleVaultUpdate);
    window.addEventListener('storage', handleVaultUpdate);
    return () => {
      window.removeEventListener('seasonal-theme-updated', handleVaultUpdate);
      window.removeEventListener('storage', handleVaultUpdate);
    };
  }, []);

  // Close user dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  
  const navItems: Array<{ id: string; label: string; icon: any }> = [];

  const getIconForId = (id: string) => {
    if (id === 'home') return Home;
    if (id === 'gallery') return Image;
    if (id === 'catalog') return Package;
    if (id === 'account') return User;
    if (id === 'blog') return BookOpen;
    return FileText;
  };

  if (pageLayouts && Array.isArray(pageLayouts)) {
    pageLayouts.forEach(page => {
      // Combine Home with the logo, keep Account strictly under the user avatar dropdown
      if (!page.isHidden && !page.isLandingPage && !page.isSecret && !isLaunchPageExpired(page) && page.id !== 'account' && page.id !== 'home') {
        let label = page.name;
        if (page.id === 'catalog') label = 'Shop Armory';
        if (page.id === 'gallery' && label === 'Shop Gallery') label = 'Gallery';
        if (page.id === 'blog' && label === 'Blog Page') label = 'Blog';
        if (page.id === 'story') label = 'Our Story';

        navItems.push({ 
          id: page.id, 
          label: label, 
          icon: getIconForId(page.id) 
        });
      }
    });
  } else {
    navItems.push(
      { id: 'catalog', label: 'Shop Armory', icon: Package },
      { id: 'gallery', label: 'Gallery', icon: Image },
    );
  }

  // Ensure Shop Armory is positioned first right next to the logo
  const catalogIdx = navItems.findIndex(i => i.id === 'catalog');
  if (catalogIdx > 0) {
    const [catalogItem] = navItems.splice(catalogIdx, 1);
    navItems.unshift(catalogItem);
  }

  // Only show Themed Vault if enabled by admin, set to display in navbar, AND a theme is currently active
  if (vaultConfig.isEnabled !== false && vaultConfig.showInNavbar !== false && hasActiveTheme) {
    if (!navItems.some(i => i.id === 'seasonal')) {
      navItems.push({ id: 'seasonal', label: vaultConfig.customVaultTitle || 'Themed Vault', icon: Sparkles });
    }
  }

  // Check if blog, party-kit, or faq are in pageLayouts and whether they are hidden
  const isPageExplicitlyHidden = (pageId: string) => {
    let layouts = Array.isArray(pageLayouts) && pageLayouts.length > 0 ? pageLayouts : null;
    if (!layouts) {
      try {
        const cached = localStorage.getItem('fantasy_forge_page_layouts');
        if (cached) layouts = JSON.parse(cached);
      } catch (_) {}
    }
    if (!layouts || !Array.isArray(layouts)) {
      // By default if blog isn't defined yet, honor user's choice to hide blog
      if (pageId === 'blog') return true;
      return false;
    }
    const page = layouts.find((p: any) => p.id === pageId);
    if (pageId === 'blog') {
      return Boolean(!page || page.isHidden || page.isLandingPage);
    }
    return Boolean(page && (page.isHidden || page.isLandingPage));
  };

  const isPageInLayouts = (pageId: string) => {
    let layouts = Array.isArray(pageLayouts) && pageLayouts.length > 0 ? pageLayouts : null;
    if (!layouts) {
      try {
        const cached = localStorage.getItem('fantasy_forge_page_layouts');
        if (cached) layouts = JSON.parse(cached);
      } catch (_) {}
    }
    if (!layouts || !Array.isArray(layouts)) return false;
    return layouts.some((p: any) => p.id === pageId);
  };

  // Do NOT add blog if it was hidden or not explicitly active
  if (!isPageExplicitlyHidden('party-kit') && !isPageInLayouts('party-kit') && !navItems.some(i => i.id === 'party-kit')) {
    navItems.push({ id: 'party-kit', label: 'Party Kit', icon: Users });
  }

  if (!isPageExplicitlyHidden('faq') && !isPageInLayouts('faq') && !navItems.some(i => i.id === 'faq')) {
    navItems.push({ id: 'faq', label: 'FAQ', icon: HelpCircle });
  }

  // Filter out blog if it was marked hidden anywhere
  if (isPageExplicitlyHidden('blog')) {
    const bIdx = navItems.findIndex(i => i.id === 'blog');
    if (bIdx >= 0) navItems.splice(bIdx, 1);
  }

  const CANONICAL_NAV_ITEMS = [
    { id: 'catalog', label: 'Shop Armory', icon: Package },
    { id: 'gallery', label: 'Artifact Gallery', icon: Image },
    { id: 'blog', label: 'Anvil & Scroll', icon: BookOpen },
    { id: 'story', label: 'Our Story', icon: FileText },
    { id: 'party-kit', label: 'Party Kit', icon: Users },
    { id: 'faq', label: 'FAQ', icon: HelpCircle },
  ];

  CANONICAL_NAV_ITEMS.forEach(item => {
    if (!navItems.some(i => i.id === item.id)) {
      navItems.push(item);
    }
  });

  // Ensure labels match canonical navigation names
  navItems.forEach(item => {
    if (item.id === 'catalog') item.label = 'Shop Armory';
    if (item.id === 'gallery') item.label = 'Artifact Gallery';
    if (item.id === 'blog') item.label = 'Anvil & Scroll';
    if (item.id === 'story') item.label = 'Our Story';
    if (item.id === 'party-kit') item.label = 'Party Kit';
    if (item.id === 'faq') item.label = 'FAQ';
  });

  if (isAdmin && !navItems.some(i => i.id === 'admin')) {
    navItems.push({ id: 'admin', label: 'Admin', icon: ShieldCheck });
  }

  // Header options fallbacks
  const showAnnouncement = Boolean(brandSettings?.headerAnnouncementText && brandSettings?.headerAnnouncementEnabled);
  const isSticky = brandSettings?.headerSticky !== false;
  const navBg = isDark ? '#141210' : (brandSettings?.headerBgColor || '#FAF8F5');
  const navTextColor = isDark ? '#F5EFE6' : (brandSettings?.headerTextColor || '#1C1917');
  const primaryBrandColor = brandSettings?.primaryColor || '#D97706';

  const handleNavClick = (viewId: string) => {
    onNavigate(viewId);
    setMobileMenuOpen(false);
  };

  return (
    <div className={cn(isSticky ? "fixed top-0 left-0 right-0 z-50" : "relative z-50", "w-full")}>
      {/* Announcement Bar */}
      {showAnnouncement && (
        <div 
          className="text-center py-2 px-4 text-xs font-bold transition-all duration-300"
          style={{ 
            backgroundColor: brandSettings?.headerAnnouncementBg || '#F17E65',
            color: brandSettings?.headerAnnouncementTextColor || '#FFFFFF'
          }}
        >
          {brandSettings.headerAnnouncementText}
        </div>
      )}

      {/* Main Navbar */}
      <nav 
        className={cn(
          "backdrop-blur-md border-b transition-all duration-300 relative z-50",
          isDark ? "border-stone-850 shadow-black/40" : "border-gray-100"
        )}
        style={{ 
          backgroundColor: navBg.startsWith('#') ? `${navBg}F0` : navBg,
          color: navTextColor 
        }}
      >
        <div className="w-full max-w-[1920px] mx-auto px-3 sm:px-5 lg:px-6 xl:px-8 2xl:px-12 h-16 flex flex-nowrap items-center justify-between relative transition-all duration-300 gap-2 xl:gap-4">
          {/* Logo on the left */}
          <div className="flex items-center shrink-0">
            <button 
              type="button"
              className="flex items-center cursor-pointer hover:opacity-90 active:scale-95 transition-all duration-200 select-none group focus:outline-none shrink-0" 
              onClick={() => handleNavClick('home')}
              title={brandSettings?.companyName || "Fantasy Forge"}
              aria-label={brandSettings?.companyName || "Fantasy Forge"}
            >
              {brandSettings?.logoUrl ? (
                <LogoImage src={brandSettings.logoUrl} alt={brandSettings?.companyName || "Logo"} className="h-8 lg:h-9 xl:h-10 object-contain" />
              ) : (
                <PlayfulLogo mode="horizontal" size={34} dark={isDark} />
              )}
            </button>
          </div>

          {/* Single-Row Centered Desktop Navigation Menu */}
          <div className="hidden lg:flex flex-nowrap items-center justify-center flex-1 mx-1 xl:mx-4 2xl:mx-8 gap-0.5 xl:gap-2.5 2xl:gap-5 min-w-0 overflow-x-auto scrollbar-none">
            {navItems.map((item) => {
              const isActive = currentView === item.id;
              
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={cn(
                    "relative py-1.5 px-1.5 xl:px-2.5 text-[12px] xl:text-[13px] 2xl:text-sm font-semibold tracking-normal xl:tracking-wide transition-all duration-150 cursor-pointer whitespace-nowrap rounded-lg shrink-0",
                    isActive 
                      ? "font-bold text-amber-500 dark:text-amber-400" 
                      : isDark ? "text-stone-300 hover:text-white hover:bg-white/5" : "text-stone-700 hover:text-stone-950 hover:bg-black/5"
                  )}
                  style={{
                    color: isActive ? primaryBrandColor : undefined
                  }}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span 
                      className="absolute bottom-0 left-1.5 right-1.5 xl:left-2 xl:right-2 h-0.5 rounded-full"
                      style={{ backgroundColor: primaryBrandColor }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Desktop Right Actions (Wishlist, Cart, Currency, Theme, Account) */}
          <div className="hidden lg:flex flex-nowrap items-center justify-end gap-1 xl:gap-2 shrink-0">
            {/* Active Guild Code / Enter Promoter Code Badge */}
            {brandSettings?.headerShowReferralCodeButton !== false && (
              activeAffiliateCode ? (
                <button
                  type="button"
                  onClick={onOpenAffiliateCodeModal}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-black hover:scale-105 active:scale-95 transition-all cursor-pointer shadow-xs mr-1"
                  title={`Active Guild Referral: ${activeAffiliateCode}. Click to change or enter another code.`}
                >
                  <Award size={13} className="text-amber-500" />
                  <span className="hidden xl:inline text-[10px] uppercase tracking-wider font-mono">Guild</span>
                  <span className="truncate max-w-[80px] text-xs font-bold font-mono uppercase">{activeAffiliateCode}</span>
                </button>
              ) : (
                onOpenAffiliateCodeModal && (
                  <button
                    type="button"
                    onClick={onOpenAffiliateCodeModal}
                    className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-stone-300/80 dark:border-stone-700 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800/90 dark:hover:bg-stone-750 text-stone-700 dark:text-stone-200 hover:text-amber-600 dark:hover:text-amber-400 text-xs font-bold transition-all cursor-pointer mr-1 shadow-xs"
                    title="Enter Guild or Promoter Referral Code"
                  >
                    <Award size={14} className="text-amber-500" />
                    <span className="text-[11px]">Enter Code</span>
                  </button>
                )
              )
            )}

            {/* VIP Secret Access Badge if active */}
            {unlockedSecretLinks && unlockedSecretLinks.length > 0 && (
              <button
                type="button"
                onClick={() => handleNavClick('secret_link')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-500/15 via-amber-500/25 to-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-black hover:scale-105 active:scale-95 transition-all cursor-pointer shadow-xs mr-1"
                title={`VIP Exclusive Access Active: ${unlockedSecretLinks[0]?.recipientName}`}
              >
                <Key size={13} className="text-amber-500 animate-pulse" />
                <span className="hidden lg:inline text-[10px] uppercase tracking-wider font-mono">VIP</span>
                <span className="truncate max-w-[90px] text-xs font-bold">{unlockedSecretLinks[0]?.recipientName}</span>
              </button>
            )}

            {/* VIP Launch Page ($5 Off Discount) Quick Access Removed per User Request */}

            {/* Wishlist Button */}
            <button
              onClick={() => handleNavClick('wishlist')}
              className={cn(
                "relative w-9 h-9 xl:w-10 xl:h-10 rounded-xl transition-all duration-150 cursor-pointer flex items-center justify-center border shadow-xs group shrink-0",
                currentView === 'wishlist'
                  ? "bg-amber-100 text-amber-900 border-amber-400 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-500/60 ring-2 ring-amber-500/30"
                  : isDark
                    ? "bg-stone-800/90 hover:bg-stone-750 text-stone-100 hover:text-white border-stone-700"
                    : "bg-stone-100 hover:bg-stone-200 text-stone-800 hover:text-stone-950 border-stone-300/80"
              )}
              title="Wishlist"
              aria-label="Wishlist"
            >
              <Heart 
                size={18} 
                className={cn(
                  "transition-transform duration-150 group-hover:scale-110",
                  wishlist.length > 0 
                    ? "fill-red-500 text-red-500" 
                    : isDark ? "text-stone-200 group-hover:text-amber-300" : "text-stone-700 group-hover:text-amber-600"
                )} 
              />
              {wishlist.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center shadow-sm ring-2 ring-white dark:ring-stone-900">
                  {wishlist.length}
                </span>
              )}
            </button>

            {/* Shopping Cart Button */}
            <button
              onClick={() => handleNavClick('cart')}
              className={cn(
                "relative w-9 h-9 xl:w-10 xl:h-10 rounded-xl transition-all duration-150 cursor-pointer flex items-center justify-center border shadow-xs group shrink-0",
                currentView === 'cart'
                  ? "bg-amber-100 text-amber-900 border-amber-400 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-500/60 ring-2 ring-amber-500/30"
                  : isDark
                    ? "bg-stone-800/90 hover:bg-stone-750 text-stone-100 hover:text-white border-stone-700"
                    : "bg-stone-100 hover:bg-stone-200 text-stone-800 hover:text-stone-950 border-stone-300/80"
              )}
              title="Shopping Cart"
              aria-label="Shopping Cart"
            >
              <ShoppingCart 
                size={18} 
                className={cn(
                  "transition-transform duration-150 group-hover:scale-110",
                  isDark ? "text-stone-200 group-hover:text-amber-300" : "text-stone-700 group-hover:text-amber-600"
                )} 
              />
              {(cartCount ?? 0) > 0 && (
                <span 
                  className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 text-white text-[10px] font-black rounded-full flex items-center justify-center shadow-sm ring-2 ring-white dark:ring-stone-900"
                  style={{ backgroundColor: primaryBrandColor }}
                >
                  {cartCount}
                </span>
              )}
            </button>

            {/* International Currency Selector */}
            <CurrencySelector className="shrink-0" />

            {/* Dark Mode / Parchment Theme Toggle Button */}
            <ThemeToggle mode="pill" className="shrink-0" />

            {user ? (
              <div className="relative ml-1 pl-2 border-l shrink-0" style={{ borderColor: isDark ? 'rgba(255,255,255,0.1)' : `${navTextColor}20` }} ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className={cn(
                    "flex items-center gap-2 p-1 pl-1.5 pr-2.5 rounded-full border transition-all cursor-pointer group",
                    isDark 
                      ? "bg-stone-900/90 hover:bg-stone-850 border-stone-800 hover:border-amber-500/50" 
                      : "bg-white hover:bg-amber-50/50 border-gray-200 hover:border-amber-400"
                  )}
                  style={{
                    boxShadow: isUserMenuOpen ? `0 0 0 2px ${primaryBrandColor}40` : undefined
                  }}
                  title="Account & Profile Menu"
                  aria-expanded={isUserMenuOpen}
                >
                  <div className="relative w-8 h-8 rounded-full overflow-hidden border-2 shrink-0 bg-stone-800" style={{ borderColor: primaryBrandColor }}>
                    <img 
                      src={user.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${user.uid}`} 
                      alt="Profile" 
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <span className="text-xs font-bold truncate max-w-[100px] hidden 2xl:inline">
                    {user.displayName || user.email?.split('@')[0]}
                  </span>
                  <ChevronDown size={14} className={cn("text-gray-400 transition-transform duration-200", isUserMenuOpen && "rotate-180 text-amber-500")} />
                </button>

                {/* User Dropdown Menu */}
                {isUserMenuOpen && (
                  <div 
                    className={cn(
                      "absolute right-0 mt-2.5 w-72 rounded-2xl shadow-2xl border p-2 z-[90] animate-fadeIn backdrop-blur-xl",
                      isDark 
                        ? "bg-stone-900/95 border-stone-800 text-stone-100 shadow-black/80" 
                        : "bg-white/95 border-gray-200 text-gray-900 shadow-xl"
                    )}
                  >
                    {/* Brand Logo in Dropdown Menu Header */}
                    <div 
                      onClick={() => { handleNavClick('home'); setIsUserMenuOpen(false); }}
                      className={cn(
                        "px-3 py-2 rounded-xl mb-2 flex items-center justify-between cursor-pointer transition-colors border",
                        isDark ? "bg-stone-850/40 border-stone-800/80 hover:bg-stone-800" : "bg-stone-50 border-stone-100 hover:bg-stone-100"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        {brandSettings?.logoUrl ? (
                          <LogoImage src={brandSettings.logoUrl} alt={brandSettings?.companyName || "Logo"} className="h-6 object-contain" />
                        ) : (
                          <PlayfulLogo mode="horizontal" size={24} dark={isDark} />
                        )}
                      </div>
                      <span className="text-[9px] font-mono text-stone-400 dark:text-stone-500 uppercase tracking-wider font-semibold">
                        Armory
                      </span>
                    </div>

                    {/* User Identity Header */}
                    <div className={cn(
                      "p-3 rounded-xl border mb-2 flex items-center gap-3",
                      isDark ? "bg-stone-850/70 border-stone-800" : "bg-gray-50 border-gray-100"
                    )}>
                      <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 shrink-0 bg-stone-800" style={{ borderColor: primaryBrandColor }}>
                        <img 
                          src={user.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${user.uid}`} 
                          alt="Profile" 
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-black truncate font-heading">
                            {user.displayName || user.email?.split('@')[0]}
                          </span>
                          {isAdmin ? (
                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-500/20 text-amber-500 border border-amber-500/30">
                              Admin
                            </span>
                          ) : isBlogger ? (
                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                              Blogger
                            </span>
                          ) : isDeveloper ? (
                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                              Developer
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-stone-700/40 text-stone-300">
                              Adventurer
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-gray-500 dark:text-stone-400 font-mono truncate">
                          {user.email}
                        </p>
                        <button
                          type="button"
                          onClick={() => { setIsAvatarModalOpen(true); setIsUserMenuOpen(false); }}
                          className="mt-1 text-[10px] font-bold text-amber-500 hover:text-amber-400 flex items-center gap-1 cursor-pointer"
                        >
                          <Sparkles size={11} />
                          <span>Change Themed Avatar</span>
                        </button>
                      </div>
                    </div>

                    {/* Navigation Menu Options */}
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => { handleNavClick('account'); setIsUserMenuOpen(false); }}
                        className={cn(
                          "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer text-left",
                          isDark ? "hover:bg-white/10 text-stone-200" : "hover:bg-gray-100 text-gray-800"
                        )}
                      >
                        <User size={16} className="text-amber-500 shrink-0" />
                        <div className="flex-1 flex items-center justify-between">
                          <span>My Account</span>
                          <span className="text-[10px] text-stone-400 font-normal">Profile & Vault</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => { handleNavClick('shipping-dashboard'); setIsUserMenuOpen(false); }}
                        className={cn(
                          "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer text-left",
                          isDark ? "hover:bg-white/10 text-stone-200" : "hover:bg-gray-100 text-gray-800"
                        )}
                      >
                        <Truck size={16} className="text-sky-500 shrink-0" />
                        <div className="flex-1 flex items-center justify-between">
                          <span>Shipping Dashboard</span>
                          <span className="text-[10px] text-emerald-500 font-bold font-mono">Live</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => { setIsAvatarModalOpen(true); setIsUserMenuOpen(false); }}
                        className={cn(
                          "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer text-left",
                          isDark ? "hover:bg-white/10 text-stone-200" : "hover:bg-gray-100 text-gray-800"
                        )}
                      >
                        <Crown size={16} className="text-purple-400 shrink-0" />
                        <div className="flex-1 flex items-center justify-between">
                          <span>Choose Avatar</span>
                          <span className="text-[10px] text-purple-400/80 font-bold font-mono">18 Styles</span>
                        </div>
                      </button>

                      {(isAdmin || isAffiliate) && (
                        <button
                          type="button"
                          onClick={() => { handleNavClick('affiliate'); setIsUserMenuOpen(false); }}
                          className={cn(
                            "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer text-left",
                            isDark ? "hover:bg-amber-500/10 text-amber-300" : "hover:bg-amber-50 text-amber-800"
                          )}
                        >
                          <Award size={16} className="text-amber-500 shrink-0" />
                          <div className="flex-1 flex items-center justify-between">
                            <span>Affiliate Portal</span>
                            <span className="text-[10px] text-amber-500 font-mono font-bold">Active</span>
                          </div>
                        </button>
                      )}

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => { handleNavClick('admin'); setIsUserMenuOpen(false); }}
                          className={cn(
                            "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer text-left",
                            isDark ? "hover:bg-amber-500/10 text-amber-300" : "hover:bg-amber-50 text-amber-800"
                          )}
                        >
                          <ShieldCheck size={16} className="text-amber-500 shrink-0" />
                          <span>Admin Control Console</span>
                        </button>
                      )}

                      {!isAdmin && isBlogger && (
                        <button
                          type="button"
                          onClick={() => { handleNavClick('blog'); setIsUserMenuOpen(false); }}
                          className={cn(
                            "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer text-left",
                            isDark ? "hover:bg-emerald-500/10 text-emerald-300" : "hover:bg-emerald-50 text-emerald-800"
                          )}
                        >
                          <BookOpen size={16} className="text-emerald-500 shrink-0" />
                          <span>Guild Scribe & Blog Studio</span>
                        </button>
                      )}

                      {!isAdmin && isDeveloper && (
                        <button
                          type="button"
                          onClick={() => { handleNavClick('builder'); setIsUserMenuOpen(false); }}
                          className={cn(
                            "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer text-left",
                            isDark ? "hover:bg-cyan-500/10 text-cyan-300" : "hover:bg-cyan-50 text-cyan-800"
                          )}
                        >
                          <FileText size={16} className="text-cyan-500 shrink-0" />
                          <span>Forge Page Builder</span>
                        </button>
                      )}
                      {onOpenSecretGateModal && (
                        <button
                          type="button"
                          onClick={() => { onOpenSecretGateModal(); setIsUserMenuOpen(false); }}
                          className={cn(
                            "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer text-left",
                            isDark ? "hover:bg-amber-500/10 text-amber-300" : "hover:bg-amber-50 text-amber-800"
                          )}
                        >
                          <Key size={16} className="text-amber-500 shrink-0" />
                          <span>Enter Secret Passcode</span>
                        </button>
                      )}
                    </div>

                    {/* Divider & Logout Action */}
                    <div className={cn("my-1.5 border-t", isDark ? "border-stone-800" : "border-gray-100")} />

                    <button 
                      type="button"
                      onClick={() => { logout(); setIsUserMenuOpen(false); }}
                      className={cn(
                        "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer text-left text-red-500",
                        isDark ? "hover:bg-red-950/40" : "hover:bg-red-50"
                      )}
                    >
                      <LogOut size={16} className="shrink-0" />
                      <span>Log Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-nowrap items-center gap-1.5 ml-1 shrink-0">
                <button 
                  onClick={() => {
                    if (onNavigate) {
                      onNavigate('login');
                    } else {
                      setAuthModalInitialMode('login');
                      setIsAuthModalOpen(true);
                    }
                  }}
                  className={cn(
                    "px-2.5 xl:px-3 py-1.5 xl:py-2 rounded-xl font-bold text-xs xl:text-sm transition-all cursor-pointer whitespace-nowrap shrink-0",
                    isDark ? "text-stone-300 hover:text-white hover:bg-white/10" : "text-stone-700 hover:text-stone-900 hover:bg-black/5"
                  )}
                >
                  <span>Sign In</span>
                </button>
                <button 
                  onClick={() => {
                    if (onNavigate) {
                      onNavigate('signup');
                    } else {
                      setAuthModalInitialMode('signup');
                      setIsAuthModalOpen(true);
                    }
                  }}
                  className="text-white px-3 xl:px-3.5 py-1.5 xl:py-2 rounded-xl font-bold text-xs xl:text-sm flex items-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
                  style={{ 
                    backgroundColor: primaryBrandColor,
                    boxShadow: `0 4px 12px ${primaryBrandColor}33`
                  }}
                >
                  <Flame size={14} className="text-amber-300 fill-amber-300 shrink-0" />
                  <span>Sign Up</span>
                  <span className="hidden 2xl:inline-flex text-[10px] bg-white/20 px-1.5 py-0.5 rounded-full font-black uppercase tracking-wider">
                    +100
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Mobile & Tablet Right Controls: Theme Toggle, Wishlist, Cart, Hamburger */}
          <div className="flex lg:hidden items-center gap-1.5">
            {/* Mobile Themed Toggle Button */}
            <ThemeToggle mode="compact" className="mr-0.5" />

            <button
              onClick={() => handleNavClick('wishlist')}
              className={cn(
                "relative w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-full transition-all cursor-pointer",
                currentView === 'wishlist'
                  ? "shadow-sm shadow-amber-600/30 scale-[1.03]"
                  : isDark ? "hover:bg-white/10" : "hover:bg-black/5"
              )}
              style={{
                backgroundColor: currentView === 'wishlist' ? primaryBrandColor : 'transparent',
                color: currentView === 'wishlist' ? '#FFFFFF' : navTextColor
              }}
              aria-label="Wishlist"
            >
              <Heart size={20} className={cn(
                currentView === 'wishlist' 
                  ? "fill-white text-white" 
                  : (wishlist.length > 0 ? "fill-red-500 text-red-500" : "")
              )} />
              {wishlist.length > 0 && currentView !== 'wishlist' && (
                <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full" />
              )}
            </button>

            <button
              onClick={() => handleNavClick('cart')}
              className={cn(
                "relative w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-xl transition-all cursor-pointer",
                currentView === 'cart'
                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                  : isDark ? "hover:bg-white/10" : "hover:bg-black/5"
              )}
              style={{
                color: currentView === 'cart' ? primaryBrandColor : navTextColor
              }}
              aria-label="Cart"
            >
              <ShoppingCart size={20} />
              {(cartCount ?? 0) > 0 && (
                <span 
                  className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 text-white text-[10px] font-black rounded-full flex items-center justify-center shadow-xs"
                  style={{ backgroundColor: primaryBrandColor }}
                >
                  {cartCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className={cn(
                "w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-xl transition-all cursor-pointer",
                isDark ? "hover:bg-white/10" : "hover:bg-black/5"
              )}
              style={{ color: navTextColor }}
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Slide-Down Menu Overlay */}
        {mobileMenuOpen && (
          <div 
            className={cn(
              "lg:hidden border-b shadow-xl px-4 pt-3 pb-6 space-y-3 animate-fadeIn",
              isDark ? "border-stone-800" : "border-gray-100"
            )}
            style={{ 
              backgroundColor: navBg,
              color: navTextColor 
            }}
          >
            {/* Mobile Dropdown Brand Logo Area */}
            <div 
              className={cn(
                "flex items-center justify-between pb-3 pt-0.5 border-b mb-1",
                isDark ? "border-stone-800" : "border-gray-100"
              )}
            >
              <button 
                type="button"
                onClick={() => { handleNavClick('home'); setMobileMenuOpen(false); }}
                className="flex items-center cursor-pointer hover:opacity-90 active:scale-95 transition-all select-none p-1 -ml-1 rounded-xl text-left"
                title={brandSettings?.companyName || "Fantasy Forge"}
              >
                {brandSettings?.logoUrl ? (
                  <LogoImage src={brandSettings.logoUrl} alt={brandSettings?.companyName || "Logo"} className="h-8 sm:h-9 object-contain" />
                ) : (
                  <PlayfulLogo mode="horizontal" size={32} dark={isDark} />
                )}
              </button>
              <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400 dark:text-stone-500 font-bold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-850">
                Menu
              </span>
            </div>

            {/* Mobile VIP Launch Banner (hidden if the launch page is expired) */}
            {(() => {
              const exclusivePage = Array.isArray(pageLayouts)
                ? pageLayouts.find((p: any) => p.id === 'exclusive-launch' || p.slug === 'exclusive-launch')
                : null;
              if (exclusivePage && isLaunchPageExpired(exclusivePage)) return null;
              return (
                <button
                  type="button"
                  onClick={() => handleNavClick('exclusive-launch')}
                  className="w-full mb-1 p-2.5 rounded-2xl bg-gradient-to-r from-amber-600 via-rose-600 to-amber-600 text-white flex items-center justify-between text-xs font-black font-heading shadow-md active:scale-98 transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Flame size={16} className="text-amber-200 fill-amber-200 animate-pulse" />
                    <span>Exclusive Founder Launch</span>
                  </div>
                  <span className="bg-black/30 text-amber-200 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold">$5.00 Off Credit</span>
                </button>
              );
            })()}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = currentView === item.id;
                
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.id)}
                    className={cn(
                      "flex items-center gap-2.5 px-3.5 py-3 rounded-2xl transition-all font-bold text-xs cursor-pointer text-left w-full min-h-[44px]",
                      isActive 
                        ? "shadow-sm shadow-amber-600/30 scale-[1.02]" 
                        : isDark ? "bg-stone-850 hover:bg-stone-800" : "bg-stone-50 hover:bg-stone-100"
                    )}
                    style={{
                      backgroundColor: isActive ? primaryBrandColor : (isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)'),
                      color: isActive ? '#FFFFFF' : navTextColor
                    }}
                  >
                    <Icon size={18} className={isActive ? "text-white" : undefined} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Mobile Themed Drawer Switch */}
            <div className="pt-2 pb-1 space-y-2">
              <ThemeToggle mode="menu" />
              <CurrencySelector variant="mobile" showLabel className="pt-2 border-t border-stone-200/50 dark:border-stone-800/60" />
            </div>

            <div className={cn(
              "pt-3 mt-3 border-t",
              isDark ? "border-stone-800" : "border-gray-100"
            )}>
              {user ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="relative w-10 h-10 rounded-full overflow-hidden border-2 shrink-0" style={{ borderColor: primaryBrandColor }}>
                        <img 
                          src={user.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${user.uid}`} 
                          alt="Profile" 
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="text-left">
                        <div className="text-xs font-black truncate max-w-[150px]">{user.displayName || user.email?.split('@')[0]}</div>
                        <div className="text-[10px] text-gray-400 font-mono truncate max-w-[150px]">{user.email}</div>
                      </div>
                    </div>
                    <button 
                      onClick={() => { setIsAvatarModalOpen(true); setMobileMenuOpen(false); }}
                      className="px-3 py-2 min-h-[44px] bg-amber-500/10 text-amber-500 border border-amber-500/20 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Crown size={13} />
                      <span>Avatar</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      onClick={() => { handleNavClick('account'); setMobileMenuOpen(false); }}
                      className={cn(
                        "py-3 px-3 min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-2 border cursor-pointer",
                        isDark ? "bg-stone-850 border-stone-800 text-stone-200" : "bg-gray-100 border-gray-200 text-gray-800"
                      )}
                    >
                      <User size={14} className="text-amber-500" />
                      <span>My Account</span>
                    </button>

                    {(isAdmin || isAffiliate) && (
                      <button
                        onClick={() => { handleNavClick('affiliate'); setMobileMenuOpen(false); }}
                        className={cn(
                          "py-3 px-3 min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-2 border cursor-pointer",
                          isDark ? "bg-amber-500/15 border-amber-500/40 text-amber-300" : "bg-amber-50 border-amber-300 text-amber-900"
                        )}
                      >
                        <Award size={14} className="text-amber-500" />
                        <span>Affiliate Portal</span>
                      </button>
                    )}

                    <button 
                      onClick={() => { logout(); setMobileMenuOpen(false); }}
                      className="py-3 px-3 min-h-[44px] bg-red-500/10 text-red-500 border border-red-500/20 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer hover:bg-red-500/20"
                    >
                      <LogOut size={14} />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <button 
                    onClick={() => { 
                      setMobileMenuOpen(false);
                      if (onNavigate) {
                        onNavigate('signup');
                      } else {
                        setAuthModalInitialMode('signup');
                        setIsAuthModalOpen(true);
                      }
                    }}
                    className="w-full text-white py-3.5 px-4 min-h-[44px] rounded-2xl font-black text-xs flex items-center justify-center gap-2 transition-all shadow-md active:scale-95 cursor-pointer"
                    style={{ 
                      backgroundColor: primaryBrandColor,
                    }}
                  >
                    <Flame size={16} className="text-amber-300 fill-amber-300" />
                    <span>Join Guild / Sign Up (+100 Embers)</span>
                  </button>
                  <button 
                    onClick={() => { 
                      setMobileMenuOpen(false);
                      if (onNavigate) {
                        onNavigate('login');
                      } else {
                        setAuthModalInitialMode('login');
                        setIsAuthModalOpen(true);
                      }
                    }}
                    className="w-full py-3 px-4 min-h-[44px] rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-all border border-stone-300 dark:border-stone-700 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                    style={{ color: navTextColor }}
                  >
                    <LogIn size={15} />
                    <span>Sign In to Existing Account</span>
                  </button>
                </div>
              )}

              {/* Guild / Promoter Code Entry (Mobile) */}
              {brandSettings?.headerShowReferralCodeButton !== false && onOpenAffiliateCodeModal && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAffiliateCodeModal();
                    }}
                    className={cn(
                      "w-full py-2.5 px-3 min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer",
                      activeAffiliateCode
                        ? "bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-400 font-black"
                        : isDark ? "bg-stone-850/60 border-stone-800 text-stone-300 hover:text-amber-400" : "bg-stone-100 border-stone-200 text-stone-700 hover:text-amber-700"
                    )}
                  >
                    <Award size={15} className="text-amber-500" />
                    <span>{activeAffiliateCode ? `Guild Flag: ${activeAffiliateCode} (Change)` : 'Enter Guild or Promoter Code'}</span>
                  </button>
                </div>
              )}

              {/* Secret Passcode Entry (Mobile) */}
              {onOpenSecretGateModal && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenSecretGateModal();
                    }}
                    className={cn(
                      "w-full py-2.5 px-3 min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer",
                      unlockedSecretLinks && unlockedSecretLinks.length > 0
                        ? "bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-400"
                        : isDark ? "bg-stone-850/60 border-stone-800 text-stone-400 hover:text-amber-400" : "bg-stone-100 border-stone-200 text-stone-600 hover:text-amber-700"
                    )}
                  >
                    <Key size={14} className="text-amber-500" />
                    <span>{unlockedSecretLinks && unlockedSecretLinks.length > 0 ? `Secret Vault Active (${unlockedSecretLinks.length})` : 'Enter Secret Passcode / VIP Rune'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </nav>
      {isAuthModalOpen && (
        <AuthModal 
          initialMode={authModalInitialMode} 
          onClose={() => setIsAuthModalOpen(false)} 
        />
      )}
      <AvatarPickerModal 
        isOpen={isAvatarModalOpen} 
        onClose={() => setIsAvatarModalOpen(false)} 
      />
    </div>
  );
}
