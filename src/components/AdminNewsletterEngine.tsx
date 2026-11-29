import React, { useState, useEffect, useMemo } from 'react';
import { db, auth } from '../lib/firebase';
import { 
  collection, 
  getDocs, 
  addDoc, 
  doc, 
  getDoc,
  setDoc,
  updateDoc, 
  serverTimestamp, 
  query, 
  where 
} from 'firebase/firestore';
import { 
  Mail, 
  Send, 
  Sparkles, 
  Eye, 
  EyeOff,
  Users, 
  ShieldCheck, 
  AlertCircle, 
  CheckCircle2, 
  Smartphone, 
  Monitor, 
  Code, 
  Copy, 
  Check, 
  RefreshCw, 
  Palette, 
  Tag, 
  Gift, 
  ExternalLink, 
  HelpCircle, 
  Inbox, 
  Settings, 
  Flame, 
  ShoppingBag, 
  FileText, 
  Sliders, 
  Search, 
  Filter, 
  Download, 
  ArrowRight, 
  CheckSquare, 
  Square, 
  Trash2, 
  Layers, 
  Share2, 
  BookOpen, 
  ChevronRight, 
  Zap, 
  CheckCheck, 
  Loader2, 
  X,
  MessageSquare,
  Globe,
  Radio,
  Star,
  Plus,
  Edit2
} from 'lucide-react';
import { cn } from '../lib/utils';
import NewsletterAnalyticsDashboard from './NewsletterAnalyticsDashboard';
import AdminLeadCaptureAutomation from './AdminLeadCaptureAutomation';
import AdminEmailAutomationsHub from './AdminEmailAutomationsHub';

interface AdminNewsletterEngineProps {
  availableProducts?: any[];
  onNavigate?: (view: string) => void;
}

export interface NewsletterRecipient {
  uid: string;
  email: string;
  displayName?: string;
  emailOptIn?: boolean;
  marketingConsent?: string;
  tags?: string[];
  smileCredits?: number;
  ordersCount?: number;
  totalSpent?: number;
  createdAt?: any;
}

export interface NewsletterCampaignRecord {
  id: string;
  subject: string;
  preheader?: string;
  body: string;
  bannerUrl?: string;
  eyebrow?: string;
  ctaText?: string;
  ctaLink?: string;
  secondaryCtaText?: string;
  secondaryCtaLink?: string;
  themeStyle?: string;
  promoCode?: string;
  promoDiscount?: string;
  featuredProductIds?: (string | number)[];
  quoteText?: string;
  targetAudience: string;
  targetAudienceLabel: string;
  recipientCount: number;
  bonusEmbers?: number;
  sentAt: any;
  sentBy?: string;
  fromName?: string;
  replyTo?: string;
  status?: string;
  isHidden?: boolean;
}

export interface ThemePreset {
  id: string;
  name: string;
  badge: string;
  headerBg: string;
  headerTextColor: string;
  accentColor: string;
  accentTextColor: string;
  buttonBg: string;
  buttonTextColor: string;
  cardBg: string;
  fontFamily: 'sans' | 'serif' | 'mono';
  bannerPreset: string;
  isCustom?: boolean;
}

const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'mythic-gold',
    name: '🛡️ Mythic Forge Gold',
    badge: 'Classic Fantasy',
    headerBg: '#1e293b',
    headerTextColor: '#f59e0b',
    accentColor: '#f59e0b',
    accentTextColor: '#78350f',
    buttonBg: '#f59e0b',
    buttonTextColor: '#0f172a',
    cardBg: '#ffffff',
    fontFamily: 'sans',
    bannerPreset: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1000&auto=format&fit=crop&q=80'
  },
  {
    id: 'crimson-ember',
    name: '🔥 Obsidian & Dragon Flame',
    badge: 'Epic Quest Drop',
    headerBg: '#0f172a',
    headerTextColor: '#ef4444',
    accentColor: '#dc2626',
    accentTextColor: '#7f1d1d',
    buttonBg: '#dc2626',
    buttonTextColor: '#ffffff',
    cardBg: '#ffffff',
    fontFamily: 'sans',
    bannerPreset: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1000&auto=format&fit=crop&q=80'
  },
  {
    id: 'emerald-forest',
    name: '🌲 Elfwood Lore & Harvest',
    badge: 'Seasonal Nature',
    headerBg: '#064e3b',
    headerTextColor: '#34d399',
    accentColor: '#059669',
    accentTextColor: '#064e3b',
    buttonBg: '#10b981',
    buttonTextColor: '#ffffff',
    cardBg: '#ffffff',
    fontFamily: 'sans',
    bannerPreset: 'https://images.unsplash.com/photo-1511497584788-87676104235f?w=1000&auto=format&fit=crop&q=80'
  },
  {
    id: 'royal-parchment',
    name: '📜 Royal Parchment Chronicle',
    badge: 'Artisan Lore',
    headerBg: '#451a03',
    headerTextColor: '#fbbf24',
    accentColor: '#d97706',
    accentTextColor: '#78350f',
    buttonBg: '#b45309',
    buttonTextColor: '#ffffff',
    cardBg: '#fffbeb',
    fontFamily: 'serif',
    bannerPreset: 'https://images.unsplash.com/photo-1461360370896-922624d12aa1?w=1000&auto=format&fit=crop&q=80'
  },
  {
    id: 'arcane-violet',
    name: '⚡ Arcane Starlight & Rune',
    badge: 'Magic Relics',
    headerBg: '#2e1065',
    headerTextColor: '#c084fc',
    accentColor: '#9333ea',
    accentTextColor: '#581c87',
    buttonBg: '#a855f7',
    buttonTextColor: '#ffffff',
    cardBg: '#ffffff',
    fontFamily: 'sans',
    bannerPreset: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=1000&auto=format&fit=crop&q=80'
  },
  {
    id: 'minimal-modern',
    name: '✨ Modern Minimal Silver',
    badge: 'Clean Retail',
    headerBg: '#0f172a',
    headerTextColor: '#ffffff',
    accentColor: '#2563eb',
    accentTextColor: '#1e3a8a',
    buttonBg: '#0f172a',
    buttonTextColor: '#ffffff',
    cardBg: '#ffffff',
    fontFamily: 'sans',
    bannerPreset: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1000&auto=format&fit=crop&q=80'
  }
];

const BANNER_PRESETS = [
  { label: 'Fantasy Forge Weapons', url: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1000&auto=format&fit=crop&q=80' },
  { label: 'Dragon Castle Fire', url: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1000&auto=format&fit=crop&q=80' },
  { label: 'Forest Ancient Quest', url: 'https://images.unsplash.com/photo-1511497584788-87676104235f?w=1000&auto=format&fit=crop&q=80' },
  { label: 'Artisan Relic Workshop', url: 'https://images.unsplash.com/photo-1461360370896-922624d12aa1?w=1000&auto=format&fit=crop&q=80' },
  { label: 'Runic Starlight Sky', url: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=1000&auto=format&fit=crop&q=80' },
  { label: 'Leather & Heavy Armor', url: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=1000&auto=format&fit=crop&q=80' }
];

const SUBJECT_SPARKS = [
  "⚡ [ALERT] New Mythic Armor Drop & Guild Loot Code",
  "🛡️ Guildmaster Dispatch: 15% Off Heavy Relics This Weekend",
  "🔥 Claim Your +50 Bonus Forge Embers & Exclusive Quest Rewards",
  "✨ Artisan Co-Design Reveal: Limited Edition Legendary Hoodies",
  "⚔️ Adventurer's Weekly Chronicle: New Gear & Community Builds"
];

export default function AdminNewsletterEngine({
  availableProducts = [],
  onNavigate
}: AdminNewsletterEngineProps) {
  // Top-Level Navigation
  const [activeEngineTab, setActiveEngineTab] = useState<'composer' | 'lead_automation' | 'automations' | 'campaigns' | 'subscribers' | 'themes' | 'inbox' | 'analytics'>('composer');

  // Real Database Data
  const [subscribers, setSubscribers] = useState<NewsletterRecipient[]>([]);
  const [campaigns, setCampaigns] = useState<NewsletterCampaignRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // SMTP & Collaborative Inbox Service Status
  const [smtpStatus, setSmtpStatus] = useState<{
    checked: boolean;
    configured: boolean;
    gmailUser?: string;
    collaborativeInbox?: string;
    message?: string;
  }>({ checked: false, configured: false });

  // Composer Form States
  const [subject, setSubject] = useState('⚡ Exclusive Guild Loot Drop & Quest Updates!');
  const [preheader, setPreheader] = useState('Open for free bonus Forge Embers & mythic armor drop codes.');
  const [eyebrow, setEyebrow] = useState('⚔️ OFFICIAL GUILDMASTER DISPATCH');
  const [bannerUrl, setBannerUrl] = useState(BANNER_PRESETS[0].url);
  const [body, setBody] = useState(
    `Greetings, Adventurers of the Realm!\n\nThe embers of the forge burn hot this week as new legendary crafts have arrived from our artisan blacksmiths. Whether you are traversing dark dungeon depths or relaxing at the guild tavern, gear up with our heavy-weight custom armor and apparel.\n\nClaim your special bonus store credit below and explore the newest drops before they vanish back into myth!`
  );
  const [quoteText, setQuoteText] = useState('"True armor is not just steel and leather, but the spirit of the maker forged within." — Master Smith Torvald');
  
  // Custom Call to Action
  const [ctaText, setCtaText] = useState('Explore Guild Shop');
  const [ctaLink, setCtaLink] = useState('catalog');
  const [secondaryCtaText, setSecondaryCtaText] = useState('Read Lore Chronicles');
  const [secondaryCtaLink, setSecondaryCtaLink] = useState('blog');

  // Promo Code Block
  const [includePromo, setIncludePromo] = useState(true);
  const [promoCode, setPromoCode] = useState('GUILDEMBER15');
  const [promoDiscount, setPromoDiscount] = useState('15% OFF STOREWIDE');

  // Featured Products Block
  const [includeProducts, setIncludeProducts] = useState(true);
  const [selectedProductIds, setSelectedProductIds] = useState<(string | number)[]>([]);

  // Bonus Embers
  const [bonusEmbers, setBonusEmbers] = useState<number>(25);

  // Sender & Collaborative Inbox Settings
  const [fromName, setFromName] = useState('Fantasy Forge Guildmaster');
  const [replyToEmail, setReplyToEmail] = useState('inbox@fantasyforge.com');
  const [targetAudience, setTargetAudience] = useState<string>('opted_in');

  // Theme & Styling Customization & Defaults
  const [customThemes, setCustomThemes] = useState<ThemePreset[]>(() => {
    try {
      const cached = localStorage.getItem('fantasy_forge_newsletter_custom_themes');
      return cached ? JSON.parse(cached) : [];
    } catch (e) {
      return [];
    }
  });
  const [defaultThemeId, setDefaultThemeId] = useState<string>(() => {
    try {
      return localStorage.getItem('fantasy_forge_newsletter_default_theme') || 'mythic-gold';
    } catch (e) {
      return 'mythic-gold';
    }
  });
  const [selectedThemeId, setSelectedThemeId] = useState<string>(() => {
    try {
      return localStorage.getItem('fantasy_forge_newsletter_default_theme') || 'mythic-gold';
    } catch (e) {
      return 'mythic-gold';
    }
  });

  const allThemes = useMemo(() => {
    return [...THEME_PRESETS, ...customThemes];
  }, [customThemes]);

  const currentTheme = useMemo(() => {
    return allThemes.find(t => t.id === selectedThemeId) || allThemes.find(t => t.id === defaultThemeId) || THEME_PRESETS[0];
  }, [allThemes, selectedThemeId, defaultThemeId]);

  // Theme Editor Modal State
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [editingTheme, setEditingTheme] = useState<ThemePreset | null>(null);
  const [themeModalName, setThemeModalName] = useState('');
  const [themeModalBadge, setThemeModalBadge] = useState('');
  const [themeModalHeaderBg, setThemeModalHeaderBg] = useState('#1e293b');
  const [themeModalHeaderTextColor, setThemeModalHeaderTextColor] = useState('#f59e0b');
  const [themeModalAccentColor, setThemeModalAccentColor] = useState('#f59e0b');
  const [themeModalAccentTextColor, setThemeModalAccentTextColor] = useState('#78350f');
  const [themeModalButtonBg, setThemeModalButtonBg] = useState('#f59e0b');
  const [themeModalButtonTextColor, setThemeModalButtonTextColor] = useState('#0f172a');
  const [themeModalCardBg, setThemeModalCardBg] = useState('#ffffff');
  const [themeModalFontFamily, setThemeModalFontFamily] = useState<'sans' | 'serif' | 'mono'>('sans');
  const [themeModalBannerPreset, setThemeModalBannerPreset] = useState(BANNER_PRESETS[0].url);
  const [themeModalSetDefault, setThemeModalSetDefault] = useState(false);
  const [themeSuccessMsg, setThemeSuccessMsg] = useState<string | null>(null);

  // Campaign Visibility Filter (All, Visible, Hidden)
  const [campaignVisibilityFilter, setCampaignVisibilityFilter] = useState<'all' | 'visible' | 'hidden'>('all');

  // Preview Mode
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile' | 'code'>('desktop');
  const [copiedHtml, setCopiedHtml] = useState(false);

  // Test Blast Modal
  const [testEmailModalOpen, setTestEmailModalOpen] = useState(false);
  const [testEmailAddress, setTestEmailAddress] = useState('');
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testSendResult, setTestSendResult] = useState<{ success: boolean; message: string } | null>(null);

  // Sending Real Broadcast
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);
  const [broadcastSuccessModal, setBroadcastSuccessModal] = useState<any>(null);

  // Past Campaign Inspection Modal
  const [inspectCampaign, setInspectCampaign] = useState<NewsletterCampaignRecord | null>(null);

  // Filter & Search States
  const [subscriberSearch, setSubscriberSearch] = useState('');
  const [subscriberFilter, setSubscriberFilter] = useState<'all' | 'opted_in' | 'opted_out'>('all');
  const [campaignSearch, setCampaignSearch] = useState('');

  // Initial Data Fetch
  const fetchData = async () => {
    setLoadingData(true);
    try {
      // 1. Fetch Themes settings from Firestore
      try {
        const themesSnap = await getDoc(doc(db, 'settings', 'newsletter_themes'));
        if (themesSnap.exists()) {
          const tData = themesSnap.data();
          if (tData.customThemes && Array.isArray(tData.customThemes)) {
            setCustomThemes(tData.customThemes);
            localStorage.setItem('fantasy_forge_newsletter_custom_themes', JSON.stringify(tData.customThemes));
          }
          if (tData.defaultThemeId) {
            setDefaultThemeId(tData.defaultThemeId);
            localStorage.setItem('fantasy_forge_newsletter_default_theme', tData.defaultThemeId);
          }
        }
      } catch (e) {
        console.warn("Could not load newsletter themes from firestore:", e);
      }

      // 2. Fetch Users & Subscribers
      let userList: NewsletterRecipient[] = [];
      try {
        const usersSnap = await getDocs(collection(db, 'users'));
        userList = usersSnap.docs.map(docSnap => {
          const d = docSnap.data();
          return {
            uid: docSnap.id,
            email: d.email || '',
            displayName: d.displayName || d.name || 'Adventurer',
            emailOptIn: d.emailOptIn === true || d.marketingConsent === 'opted_in',
            marketingConsent: d.marketingConsent || (d.emailOptIn ? 'opted_in' : 'unknown'),
            tags: d.tags || [],
            smileCredits: Number(d.smileCredits || d.embers || 0),
            ordersCount: Number(d.ordersCount || 0),
            totalSpent: Number(d.totalSpent || 0),
            createdAt: d.createdAt
          };
        }).filter(u => Boolean(u.email && u.email.includes('@')));
      } catch (err) {
        console.warn("Could not fetch users collection for newsletter:", err);
      }

      try {
        const subSnap = await getDocs(collection(db, 'newsletter_subscribers'));
        subSnap.docs.forEach(docSnap => {
          const d = docSnap.data();
          if (d.email && d.email.includes('@') && !userList.some(u => u.email.toLowerCase() === d.email.toLowerCase())) {
            const isLaunchSub = Boolean(d.launchPageId || d.source?.includes('Launch') || d.source?.includes('Early Access'));
            userList.push({
              uid: docSnap.id,
              email: d.email,
              displayName: d.displayName || 'Guild Visitor',
              emailOptIn: true,
              marketingConsent: 'opted_in',
              tags: isLaunchSub ? ['visitor', 'subscriber', 'launch_vip', 'early_access'] : ['visitor', 'subscriber'],
              smileCredits: d.bonusClaimed ? 50 : 0,
              ordersCount: 0,
              totalSpent: 0,
              createdAt: d.createdAt
            });
          }
        });
      } catch (subErr) {
        console.warn("Could not fetch newsletter_subscribers:", subErr);
      }

      setSubscribers(userList);

      // 3. Fetch Dispatched Newsletters
      const newsSnap = await getDocs(collection(db, 'newsletters'));
      const newsList: NewsletterCampaignRecord[] = newsSnap.docs.map(docSnap => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          subject: d.subject || 'Guild Broadcast',
          preheader: d.preheader,
          body: d.body || '',
          bannerUrl: d.bannerUrl,
          eyebrow: d.eyebrow,
          ctaText: d.ctaText,
          ctaLink: d.ctaLink,
          secondaryCtaText: d.secondaryCtaText,
          secondaryCtaLink: d.secondaryCtaLink,
          themeStyle: d.themeStyle,
          promoCode: d.promoCode,
          promoDiscount: d.promoDiscount,
          featuredProductIds: d.featuredProductIds || [],
          quoteText: d.quoteText,
          targetAudience: d.targetAudience || 'opted_in',
          targetAudienceLabel: d.targetAudienceLabel || 'Subscribers',
          recipientCount: Number(d.recipientCount || 0),
          bonusEmbers: Number(d.bonusEmbers || 0),
          sentAt: d.sentAt?.toDate ? d.sentAt.toDate() : (d.sentAt ? new Date(d.sentAt) : new Date()),
          sentBy: d.sentBy || 'Admin Guildmaster',
          fromName: d.fromName,
          replyTo: d.replyTo,
          status: 'Delivered',
          isHidden: d.isHidden === true
        };
      });

      newsList.sort((a, b) => {
        const tA = a.sentAt instanceof Date ? a.sentAt.getTime() : 0;
        const tB = b.sentAt instanceof Date ? b.sentAt.getTime() : 0;
        return tB - tA;
      });

      setCampaigns(newsList);

      // 4. Set default featured products if available
      if (availableProducts.length > 0 && selectedProductIds.length === 0) {
        setSelectedProductIds(availableProducts.slice(0, 2).map(p => p.id));
      }
    } catch (err) {
      console.error("Error fetching newsletter engine data:", err);
    } finally {
      setLoadingData(false);
    }
  };

  // Set default theme
  const handleSetDefaultTheme = async (themeId: string) => {
    try {
      setDefaultThemeId(themeId);
      localStorage.setItem('fantasy_forge_newsletter_default_theme', themeId);
      await setDoc(doc(db, 'settings', 'newsletter_themes'), {
        defaultThemeId: themeId,
        customThemes: customThemes,
        updatedAt: serverTimestamp()
      }, { merge: true });
      const themeObj = allThemes.find(t => t.id === themeId);
      setThemeSuccessMsg(`'${themeObj?.name || themeId}' is now the default Campaign Theme & Palette!`);
      setTimeout(() => setThemeSuccessMsg(null), 3500);
    } catch (e) {
      console.warn("Failed to persist default theme to Firestore:", e);
    }
  };

  // Open Add Theme Modal
  const handleOpenAddThemeModal = () => {
    setEditingTheme(null);
    setThemeModalName('✨ Custom Campaign Palette');
    setThemeModalBadge('Custom Archetype');
    setThemeModalHeaderBg('#0f172a');
    setThemeModalHeaderTextColor('#f59e0b');
    setThemeModalAccentColor('#d97706');
    setThemeModalAccentTextColor('#78350f');
    setThemeModalButtonBg('#d97706');
    setThemeModalButtonTextColor('#ffffff');
    setThemeModalCardBg('#ffffff');
    setThemeModalFontFamily('sans');
    setThemeModalBannerPreset(BANNER_PRESETS[0].url);
    setThemeModalSetDefault(false);
    setIsThemeModalOpen(true);
  };

  // Open Edit Theme Modal
  const handleOpenEditThemeModal = (theme: ThemePreset) => {
    setEditingTheme(theme);
    setThemeModalName(theme.name);
    setThemeModalBadge(theme.badge);
    setThemeModalHeaderBg(theme.headerBg);
    setThemeModalHeaderTextColor(theme.headerTextColor);
    setThemeModalAccentColor(theme.accentColor);
    setThemeModalAccentTextColor(theme.accentTextColor);
    setThemeModalButtonBg(theme.buttonBg);
    setThemeModalButtonTextColor(theme.buttonTextColor);
    setThemeModalCardBg(theme.cardBg);
    setThemeModalFontFamily(theme.fontFamily);
    setThemeModalBannerPreset(theme.bannerPreset || BANNER_PRESETS[0].url);
    setThemeModalSetDefault(theme.id === defaultThemeId);
    setIsThemeModalOpen(true);
  };

  // Save Theme Modal
  const handleSaveThemeModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!themeModalName.trim()) {
      alert("Please enter a name for your campaign theme.");
      return;
    }

    const themeId = editingTheme ? editingTheme.id : `custom-theme-${Date.now()}`;
    const newTheme: ThemePreset = {
      id: themeId,
      name: themeModalName.trim(),
      badge: themeModalBadge.trim() || 'Custom Archetype',
      headerBg: themeModalHeaderBg,
      headerTextColor: themeModalHeaderTextColor,
      accentColor: themeModalAccentColor,
      accentTextColor: themeModalAccentTextColor,
      buttonBg: themeModalButtonBg,
      buttonTextColor: themeModalButtonTextColor,
      cardBg: themeModalCardBg,
      fontFamily: themeModalFontFamily,
      bannerPreset: themeModalBannerPreset.trim(),
      isCustom: true
    };

    let updatedCustom = [...customThemes];
    const existingIndex = updatedCustom.findIndex(t => t.id === themeId);
    if (existingIndex >= 0) {
      updatedCustom[existingIndex] = newTheme;
    } else {
      updatedCustom.push(newTheme);
    }

    setCustomThemes(updatedCustom);
    localStorage.setItem('fantasy_forge_newsletter_custom_themes', JSON.stringify(updatedCustom));

    let newDefaultId = defaultThemeId;
    if (themeModalSetDefault || customThemes.length === 0) {
      newDefaultId = themeId;
      setDefaultThemeId(themeId);
      localStorage.setItem('fantasy_forge_newsletter_default_theme', themeId);
    }

    setSelectedThemeId(themeId);
    if (newTheme.bannerPreset) {
      setBannerUrl(newTheme.bannerPreset);
    }

    try {
      await setDoc(doc(db, 'settings', 'newsletter_themes'), {
        defaultThemeId: newDefaultId,
        customThemes: updatedCustom,
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch (err) {
      console.warn("Failed to save themes to firestore:", err);
    }

    setIsThemeModalOpen(false);
    setThemeSuccessMsg(`Campaign Theme '${newTheme.name}' saved successfully!`);
    setTimeout(() => setThemeSuccessMsg(null), 3500);
  };

  // Delete Custom Theme
  const handleDeleteCustomTheme = async (themeId: string) => {
    if (!window.confirm("Are you sure you want to delete this custom theme?")) return;
    const updatedCustom = customThemes.filter(t => t.id !== themeId);
    setCustomThemes(updatedCustom);
    localStorage.setItem('fantasy_forge_newsletter_custom_themes', JSON.stringify(updatedCustom));

    let newDef = defaultThemeId;
    if (defaultThemeId === themeId) {
      newDef = 'mythic-gold';
      setDefaultThemeId('mythic-gold');
      localStorage.setItem('fantasy_forge_newsletter_default_theme', 'mythic-gold');
    }
    if (selectedThemeId === themeId) {
      setSelectedThemeId(newDef);
    }

    try {
      await setDoc(doc(db, 'settings', 'newsletter_themes'), {
        defaultThemeId: newDef,
        customThemes: updatedCustom,
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch (err) {
      console.warn("Failed to delete theme from firestore:", err);
    }
  };

  // Toggle Hide / Unhide Dispatched Campaign
  const handleToggleHideCampaign = async (camp: NewsletterCampaignRecord) => {
    const nextHidden = !camp.isHidden;
    setCampaigns(prev => prev.map(c => c.id === camp.id ? { ...c, isHidden: nextHidden } : c));
    try {
      await setDoc(doc(db, 'newsletters', camp.id), { isHidden: nextHidden }, { merge: true });
    } catch (err) {
      console.error("Failed to toggle campaign visibility in firestore:", err);
    }
  };

  // Check SMTP & Delivery Status
  const checkSmtpStatus = async () => {
    try {
      const res = await fetch('/api/send-email/status');
      if (res.ok) {
        const data = await res.json();
        setSmtpStatus({
          checked: true,
          configured: data.configured === true,
          gmailUser: data.gmailUser,
          collaborativeInbox: data.collaborativeInbox || 'inbox@fantasyforge.com',
          message: data.message
        });
        if (data.gmailUser) {
          setTestEmailAddress(data.gmailUser.includes('***') ? '' : data.gmailUser);
        }
      }
    } catch (e) {
      setSmtpStatus({
        checked: true,
        configured: false,
        message: "Failed to connect to email verification endpoint."
      });
    }
  };

  useEffect(() => {
    fetchData();
    checkSmtpStatus();
  }, []);

  // Compute Target Clients based on current audience selection
  const currentTargetClients = useMemo(() => {
    if (targetAudience === 'all') {
      return subscribers;
    }
    if (targetAudience === 'opted_in') {
      return subscribers.filter(c => c.emailOptIn);
    }
    if (targetAudience === 'vip') {
      return subscribers.filter(c => c.emailOptIn && ((c.totalSpent || 0) > 100 || (c.tags || []).includes('VIP') || (c.tags || []).includes('High Value')));
    }
    if (targetAudience.startsWith('tag:')) {
      const tag = targetAudience.replace('tag:', '');
      return subscribers.filter(c => (c.tags || []).includes(tag));
    }
    if (targetAudience.startsWith('opted_in_tag:')) {
      const tag = targetAudience.replace('opted_in_tag:', '');
      return subscribers.filter(c => c.emailOptIn && (c.tags || []).includes(tag));
    }
    return subscribers.filter(c => c.emailOptIn);
  }, [subscribers, targetAudience]);

  // Extract all unique customer tags
  const allExistingTags = useMemo(() => {
    const set = new Set<string>();
    subscribers.forEach(c => {
      (c.tags || []).forEach(t => set.add(t));
    });
    return Array.from(set);
  }, [subscribers]);

  // Featured Products objects
  const featuredProductsList = useMemo(() => {
    return availableProducts.filter(p => selectedProductIds.some(id => String(id) === String(p.id)));
  }, [availableProducts, selectedProductIds]);

  // Toggle product in featured list
  const toggleProductSelection = (productId: string | number) => {
    setSelectedProductIds(prev => {
      if (prev.some(id => String(id) === String(productId))) {
        return prev.filter(id => String(id) !== String(productId));
      } else {
        if (prev.length >= 4) {
          alert("You can feature up to 4 products per newsletter.");
          return prev;
        }
        return [...prev, productId];
      }
    });
  };

  // Generate Email HTML string
  const generateEmailHtml = (recipientEmail: string = 'adventurer@example.com') => {
    const unsubUrl = `${window.location.origin}/api/unsubscribe?email=${encodeURIComponent(recipientEmail)}`;
    const shopUrl = ctaLink.startsWith('http') ? ctaLink : `${window.location.origin}/?view=${ctaLink}`;
    const secondaryUrl = secondaryCtaLink.startsWith('http') ? secondaryCtaLink : `${window.location.origin}/?view=${secondaryCtaLink}`;

    const formattedParagraphs = body.split('\n\n').map(p => `<p style="margin: 0 0 16px 0; line-height: 1.65; color: #334155; font-size: 15px;">${p.replace(/\n/g, '<br/>')}</p>`).join('');

    const productsHtml = includeProducts && featuredProductsList.length > 0 ? `
      <div style="margin: 28px 0; padding: 20px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 16px;">
        <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: ${currentTheme.accentColor}; margin-bottom: 12px; font-family: sans-serif;">
          ⚔️ Featured Forge Armory
        </div>
        <table width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            ${featuredProductsList.map(prod => `
              <td width="${Math.floor(100 / featuredProductsList.length)}%" valign="top" style="padding: 6px;">
                <div style="background: #ffffff; border: 1px solid #cbd5e1; border-radius: 12px; padding: 12px; text-align: center;">
                  ${prod.thumbnail_url ? `<img src="${prod.thumbnail_url}" style="width: 100%; max-height: 120px; object-fit: cover; border-radius: 8px; margin-bottom: 8px;" alt="${prod.name}" />` : ''}
                  <div style="font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 4px; line-height: 1.3;">${prod.name}</div>
                  <div style="font-size: 14px; font-weight: 800; color: ${currentTheme.accentColor}; margin-bottom: 8px;">$${(Number(prod.variants?.[0]?.price) || 24.99).toFixed(2)} USD</div>
                  <a href="${shopUrl}" style="display: inline-block; padding: 6px 14px; background: ${currentTheme.buttonBg}; color: ${currentTheme.buttonTextColor}; font-size: 11px; font-weight: 700; text-decoration: none; border-radius: 6px;">View Item</a>
                </div>
              </td>
            `).join('')}
          </tr>
        </table>
      </div>
    ` : '';

    const promoHtml = includePromo && promoCode ? `
      <div style="margin: 24px 0; padding: 18px 24px; background: linear-gradient(135deg, ${currentTheme.accentColor}15, #fef3c7); border: 2px dashed ${currentTheme.accentColor}; border-radius: 14px; text-align: center;">
        <div style="font-size: 12px; font-weight: 800; text-transform: uppercase; color: ${currentTheme.accentTextColor}; letter-spacing: 0.5px;">
          🎟️ SPECIAL GUILD PROMO VOUCHER
        </div>
        <div style="font-size: 20px; font-weight: 900; color: #0f172a; margin: 4px 0;">${promoDiscount || 'Exclusive Guild Discount'}</div>
        <div style="display: inline-block; margin-top: 6px; padding: 8px 18px; background: #ffffff; border: 1px solid ${currentTheme.accentColor}; border-radius: 8px; font-family: monospace; font-size: 16px; font-weight: 800; color: ${currentTheme.accentColor}; letter-spacing: 1px;">
          ${promoCode}
        </div>
      </div>
    ` : '';

    const quoteHtml = quoteText ? `
      <div style="margin: 20px 0; padding: 16px 20px; border-left: 4px solid ${currentTheme.accentColor}; background-color: #f1f5f9; border-radius: 0 12px 12px 0; font-style: italic; color: #475569; font-size: 13.5px; line-height: 1.5;">
        ${quoteText}
      </div>
    ` : '';

    const bonusHtml = bonusEmbers > 0 ? `
      <div style="margin: 20px 0; padding: 14px 20px; background-color: #fef3c7; border: 1px solid #fde68a; border-radius: 12px; color: #92400e; font-weight: bold; font-size: 13.5px; text-align: center;">
        🔥 Attached Gift: +${bonusEmbers} Forge Embers ($${(bonusEmbers * 0.10).toFixed(2)} USD Store Credit) added directly to your account!
      </div>
    ` : '';

    return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${subject}</title>
    <style>
      body { margin: 0; padding: 20px; background-color: #f1f5f9; font-family: ${currentTheme.fontFamily === 'serif' ? 'Georgia, Cambria, serif' : currentTheme.fontFamily === 'mono' ? 'SFMono-Regular, Consolas, monospace' : "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"}; color: #0f172a; }
      .container { max-width: 600px; margin: 0 auto; background: ${currentTheme.cardBg}; border-radius: 20px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.05); }
      .banner-img { width: 100%; max-height: 260px; object-fit: cover; display: block; }
      .header-bar { padding: 24px 28px; background-color: ${currentTheme.headerBg}; color: ${currentTheme.headerTextColor}; }
      .eyebrow { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1.2px; color: ${currentTheme.accentColor}; margin-bottom: 6px; }
      .header-title { margin: 0; font-size: 22px; font-weight: 900; line-height: 1.25; }
      .preheader-text { margin: 6px 0 0 0; font-size: 13px; opacity: 0.85; line-height: 1.4; }
      .content-body { padding: 32px 28px; }
      .cta-wrap { margin-top: 28px; text-align: center; }
      .primary-btn { display: inline-block; padding: 14px 34px; background-color: ${currentTheme.buttonBg}; color: ${currentTheme.buttonTextColor}; font-size: 15px; font-weight: 800; text-decoration: none; border-radius: 12px; box-shadow: 0 4px 12px ${currentTheme.buttonBg}40; }
      .secondary-link { display: block; margin-top: 14px; font-size: 13px; font-weight: 700; color: ${currentTheme.accentColor}; text-decoration: underline; }
      .footer-box { padding: 28px 24px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; text-align: center; font-size: 11.5px; color: #64748b; line-height: 1.6; }
      .footer-box a { color: ${currentTheme.accentColor}; text-decoration: underline; font-weight: 700; }
    </style>
  </head>
  <body>
    <div class="container">
      ${bannerUrl ? `<img src="${bannerUrl}" class="banner-img" alt="Guild Newsletter Banner" />` : ''}
      <div class="header-bar">
        ${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ''}
        <h1 class="header-title">🛡️ Fantasy Forge Guild</h1>
        ${preheader ? `<p class="preheader-text">${preheader}</p>` : ''}
      </div>
      <div class="content-body">
        ${formattedParagraphs}
        ${quoteHtml}
        ${bonusHtml}
        ${promoHtml}
        ${productsHtml}
        <div class="cta-wrap">
          <a href="${shopUrl}" class="primary-btn" target="_blank">${ctaText || 'Explore Guild Shop'}</a>
          ${secondaryCtaText ? `<a href="${secondaryUrl}" class="secondary-link" target="_blank">${secondaryCtaText} &rarr;</a>` : ''}
        </div>
      </div>
      <div class="footer-box">
        <div style="font-weight: 800; color: #334155; margin-bottom: 6px;">Sent by ${fromName} • CAN-SPAM & GDPR Compliant</div>
        <div style="margin-bottom: 12px;">Replies directly route to our Google Collaborative Team Inbox: <strong>${replyToEmail}</strong></div>
        <div style="margin-bottom: 8px;">Fantasy Forge Creations, Relics & Custom Gear • Legends Tailored Daily</div>
        <div>
          Received this by mistake? <a href="${unsubUrl}" target="_blank">1-Click Unsubscribe</a> anytime.
        </div>
      </div>
    </div>
  </body>
</html>`;
  };

  // Copy Raw HTML to Clipboard
  const handleCopyHtml = () => {
    const raw = generateEmailHtml();
    navigator.clipboard.writeText(raw);
    setCopiedHtml(true);
    setTimeout(() => setCopiedHtml(false), 2500);
  };

  // Handle Send Test Email
  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmailAddress || !testEmailAddress.includes('@')) {
      alert("Please enter a valid test recipient email address.");
      return;
    }

    setIsSendingTest(true);
    setTestSendResult(null);

    try {
      const emailHtml = generateEmailHtml(testEmailAddress);
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          to: testEmailAddress.trim(),
          subject: `[TEST BLAST] ${subject.trim()}`,
          html: emailHtml,
          fromName: fromName.trim(),
          replyTo: replyToEmail.trim()
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setTestSendResult({
          success: true,
          message: `Test email successfully dispatched to ${testEmailAddress}! Check your inbox.`
        });
      } else {
        setTestSendResult({
          success: false,
          message: data.error || (data.configured === false ? "Gmail SMTP not configured. Please set GMAIL_USER and GMAIL_APP_PASSWORD in project secrets." : "Failed to deliver test email.")
        });
      }
    } catch (err: any) {
      setTestSendResult({
        success: false,
        message: err.message || "Failed to communicate with test email endpoint."
      });
    } finally {
      setIsSendingTest(false);
    }
  };

  // Handle Send Real Newsletter Broadcast
  const handleDispatchBroadcast = async () => {
    if (!subject.trim() || !body.trim()) {
      alert("Please enter a campaign subject line and message body.");
      return;
    }

    if (currentTargetClients.length === 0) {
      alert("No clients match your selected target audience.");
      return;
    }

    const confirmMsg = `Are you sure you want to broadcast this newsletter to ${currentTargetClients.length} recipients?\n\nSubject: "${subject.trim()}"\nAttached Embers: +${bonusEmbers} per recipient`;
    if (!window.confirm(confirmMsg)) {
      return;
    }

    setIsSendingBroadcast(true);

    try {
      // 1. Award Bonus Embers to recipient accounts in Firestore if bonus > 0
      if (bonusEmbers > 0) {
        for (const client of currentTargetClients) {
          const userRef = doc(db, 'users', client.uid);
          const newEmbers = (client.smileCredits || 0) + bonusEmbers;
          await updateDoc(userRef, { smileCredits: newEmbers }).catch((e) => {
            console.warn(`Could not award bonus embers to ${client.uid}:`, e);
          });
        }
        setSubscribers(prev => prev.map(c => {
          if (currentTargetClients.some(tc => tc.uid === c.uid)) {
            return { ...c, smileCredits: (c.smileCredits || 0) + bonusEmbers };
          }
          return c;
        }));
      }

      // 2. Determine Audience Label
      let audienceLabel = 'Opted-In Subscribers';
      if (targetAudience === 'all') audienceLabel = 'All Registered Clients';
      else if (targetAudience === 'vip') audienceLabel = 'VIP & High-Value Adventurers';
      else if (targetAudience.startsWith('tag:')) audienceLabel = `Clients tagged '${targetAudience.replace('tag:', '')}'`;
      else if (targetAudience.startsWith('opted_in_tag:')) audienceLabel = `Opted-In Clients tagged '${targetAudience.replace('opted_in_tag:', '')}'`;

      // 3. Dispatch real email broadcast via Nodemailer Gmail API
      let realEmailSentCount = 0;
      let smtpIsConfigured = true;
      const recipientEmails = currentTargetClients
        .map(c => c.email)
        .filter((e): e is string => Boolean(e && e.includes('@')));

      if (recipientEmails.length > 0) {
        try {
          const token = await auth.currentUser?.getIdToken();
          const apiRes = await fetch('/api/send-newsletter-broadcast', {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              ...(token ? { 'Authorization': `Bearer ${token}` } : {})
            },
            body: JSON.stringify({
              recipients: recipientEmails,
              subject: subject.trim(),
              preheader: preheader.trim(),
              eyebrow: eyebrow.trim(),
              body: body.trim(),
              bannerUrl: bannerUrl.trim(),
              ctaText: ctaText.trim(),
              ctaLink: ctaLink.trim(),
              secondaryCtaText: secondaryCtaText.trim(),
              secondaryCtaLink: secondaryCtaLink.trim(),
              bonusEmbers: bonusEmbers,
              themeStyle: selectedThemeId,
              promoCode: includePromo ? promoCode.trim() : undefined,
              promoDiscount: includePromo ? promoDiscount.trim() : undefined,
              featuredProductIds: includeProducts ? selectedProductIds : undefined,
              quoteText: quoteText.trim(),
              fromName: fromName.trim(),
              replyTo: replyToEmail.trim()
            })
          });

          if (apiRes.ok) {
            const apiData = await apiRes.json();
            realEmailSentCount = apiData.sentCount || 0;
            smtpIsConfigured = apiData.configured !== false;
          } else {
            const errData = await apiRes.json().catch(() => ({}));
            if (errData.configured === false) {
              smtpIsConfigured = false;
            }
          }
        } catch (apiErr) {
          console.warn("Nodemailer API broadcast error:", apiErr);
        }
      }

      // 4. Save campaign record to Firestore 'newsletters' collection
      const broadcastData = {
        subject: subject.trim(),
        preheader: preheader.trim(),
        eyebrow: eyebrow.trim(),
        body: body.trim(),
        bannerUrl: bannerUrl.trim(),
        ctaText: ctaText.trim(),
        ctaLink: ctaLink.trim(),
        secondaryCtaText: secondaryCtaText.trim(),
        secondaryCtaLink: secondaryCtaLink.trim(),
        themeStyle: selectedThemeId,
        promoCode: includePromo ? promoCode.trim() : null,
        promoDiscount: includePromo ? promoDiscount.trim() : null,
        featuredProductIds: includeProducts ? selectedProductIds : [],
        quoteText: quoteText.trim(),
        targetAudience: targetAudience,
        targetAudienceLabel: audienceLabel,
        recipientCount: currentTargetClients.length,
        bonusEmbers: bonusEmbers,
        fromName: fromName.trim(),
        replyTo: replyToEmail.trim(),
        sentAt: serverTimestamp(),
        sentBy: 'Admin Guildmaster'
      };

      const docRef = await addDoc(collection(db, 'newsletters'), broadcastData);

      const newBroadcast: NewsletterCampaignRecord = {
        id: docRef.id,
        ...broadcastData,
        sentAt: new Date()
      };

      setCampaigns(prev => [newBroadcast, ...prev]);

      setBroadcastSuccessModal({
        subject: subject.trim(),
        recipientCount: currentTargetClients.length,
        audienceLabel,
        bonusEmbers: bonusEmbers,
        sentRealEmails: realEmailSentCount,
        smtpConfigured: smtpIsConfigured
      });
    } catch (err: any) {
      console.error("Failed to dispatch newsletter broadcast:", err);
      alert(`Error dispatching newsletter: ${err.message || 'Please check connection.'}`);
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  // Load Past Campaign into Composer
  const handleCloneCampaign = (camp: NewsletterCampaignRecord) => {
    setSubject(camp.subject || '');
    setPreheader(camp.preheader || '');
    setEyebrow(camp.eyebrow || '⚔️ OFFICIAL GUILDMASTER DISPATCH');
    setBody(camp.body || '');
    if (camp.bannerUrl) setBannerUrl(camp.bannerUrl);
    if (camp.ctaText) setCtaText(camp.ctaText);
    if (camp.ctaLink) setCtaLink(camp.ctaLink);
    if (camp.secondaryCtaText) setSecondaryCtaText(camp.secondaryCtaText);
    if (camp.secondaryCtaLink) setSecondaryCtaLink(camp.secondaryCtaLink);
    if (camp.themeStyle) setSelectedThemeId(camp.themeStyle);
    if (camp.promoCode) {
      setIncludePromo(true);
      setPromoCode(camp.promoCode);
      if (camp.promoDiscount) setPromoDiscount(camp.promoDiscount);
    }
    if (camp.quoteText) setQuoteText(camp.quoteText);
    if (camp.bonusEmbers !== undefined) setBonusEmbers(camp.bonusEmbers);
    if (camp.fromName) setFromName(camp.fromName);
    if (camp.replyTo) setReplyToEmail(camp.replyTo);

    setActiveEngineTab('composer');
    setInspectCampaign(null);
  };

  // Export Subscribers to CSV
  const handleExportSubscribersCsv = () => {
    const headers = ["Email", "DisplayName", "OptInStatus", "SmileCredits", "OrdersCount", "TotalSpent", "Tags"];
    const rows = subscribers.map(s => [
      `"${s.email}"`,
      `"${s.displayName || ''}"`,
      s.emailOptIn ? "Subscribed" : "Unsubscribed",
      s.smileCredits || 0,
      s.ordersCount || 0,
      `$${(s.totalSpent || 0).toFixed(2)}`,
      `"${(s.tags || []).join(', ')}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `newsletter_subscribers_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="w-full space-y-6 pb-24 font-sans">
      {/* Top Hero Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 p-8 rounded-[32px] text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 bottom-0 translate-x-12 translate-y-12 opacity-10 pointer-events-none">
          <Mail size={320} />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 bg-amber-500/20 text-amber-300 border border-amber-500/30 px-3.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider font-mono">
              <Sparkles size={12} className="text-amber-400" />
              <span>Dedicated Guild Newsletter & Campaign Hub</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-heading font-black tracking-tight text-white">
              Newsletter Broadcast Studio
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm font-medium leading-relaxed">
              Design high-converting, customizable fantasy email broadcasts with dual-device visual previews, product showcases, promo vouchers, and seamless Google Collaborative Inbox delivery routing.
            </p>
          </div>

          {/* Quick Metrics & Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-white/10 backdrop-blur-md border border-white/15 px-4 py-3 rounded-2xl text-center">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-300 font-mono">Opted-In List</div>
              <div className="text-xl font-black text-amber-400 font-heading">
                {subscribers.filter(s => s.emailOptIn).length}
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md border border-white/15 px-4 py-3 rounded-2xl text-center">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-300 font-mono">Dispatches</div>
              <div className="text-xl font-black text-emerald-400 font-heading">
                {campaigns.length}
              </div>
            </div>

            <button
              onClick={() => setActiveEngineTab('inbox')}
              className={cn(
                "px-4 py-3 rounded-2xl border text-xs font-bold font-mono flex items-center gap-2 transition-all cursor-pointer",
                smtpStatus.configured 
                  ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30" 
                  : "bg-amber-500/20 border-amber-500/40 text-amber-300 hover:bg-amber-500/30"
              )}
            >
              <Inbox size={15} />
              <span>{smtpStatus.configured ? "Gmail / Inbox Active" : "Setup Collaborative Inbox"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Tab Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-gray-200 scrollbar-none">
        <button
          onClick={() => setActiveEngineTab('composer')}
          className={cn(
            "px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all shrink-0 cursor-pointer",
            activeEngineTab === 'composer'
              ? "bg-amber-600 text-white shadow-sm"
              : "bg-gray-100 hover:bg-gray-200 text-gray-700"
          )}
        >
          <Send size={14} />
          <span>Visual Campaign Composer</span>
        </button>

        <button
          onClick={() => setActiveEngineTab('lead_automation')}
          className={cn(
            "px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all shrink-0 cursor-pointer",
            activeEngineTab === 'lead_automation'
              ? "bg-amber-600 text-white shadow-sm"
              : "bg-gray-100 hover:bg-gray-200 text-gray-700"
          )}
        >
          <Tag size={14} />
          <span>⚡ Lead Capture Promo Automation</span>
        </button>

        <button
          onClick={() => setActiveEngineTab('automations')}
          className={cn(
            "px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all shrink-0 cursor-pointer",
            activeEngineTab === 'automations'
              ? "bg-amber-600 text-white shadow-sm"
              : "bg-gray-100 hover:bg-gray-200 text-gray-700"
          )}
        >
          <Zap size={14} />
          <span>Flows & Klaviyo Sync</span>
        </button>

        <button
          onClick={() => setActiveEngineTab('campaigns')}
          className={cn(
            "px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all shrink-0 cursor-pointer",
            activeEngineTab === 'campaigns'
              ? "bg-amber-600 text-white shadow-sm"
              : "bg-gray-100 hover:bg-gray-200 text-gray-700"
          )}
        >
          <Layers size={14} />
          <span>Dispatched Campaigns ({campaigns.length})</span>
        </button>

        <button
          onClick={() => setActiveEngineTab('subscribers')}
          className={cn(
            "px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all shrink-0 cursor-pointer",
            activeEngineTab === 'subscribers'
              ? "bg-amber-600 text-white shadow-sm"
              : "bg-gray-100 hover:bg-gray-200 text-gray-700"
          )}
        >
          <Users size={14} />
          <span>Audience & Subscribers ({subscribers.length})</span>
        </button>

        <button
          onClick={() => setActiveEngineTab('themes')}
          className={cn(
            "px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all shrink-0 cursor-pointer",
            activeEngineTab === 'themes'
              ? "bg-amber-600 text-white shadow-sm"
              : "bg-gray-100 hover:bg-gray-200 text-gray-700"
          )}
        >
          <Palette size={14} />
          <span>Design Themes & Presets</span>
        </button>

        <button
          onClick={() => setActiveEngineTab('inbox')}
          className={cn(
            "px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all shrink-0 cursor-pointer",
            activeEngineTab === 'inbox'
              ? "bg-amber-600 text-white shadow-sm"
              : "bg-gray-100 hover:bg-gray-200 text-gray-700"
          )}
        >
          <Inbox size={14} />
          <span>Google Collaborative Inbox</span>
        </button>

        <button
          onClick={() => setActiveEngineTab('analytics')}
          className={cn(
            "px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all shrink-0 cursor-pointer",
            activeEngineTab === 'analytics'
              ? "bg-amber-600 text-white shadow-sm"
              : "bg-gray-100 hover:bg-gray-200 text-gray-700"
          )}
        >
          <Zap size={14} />
          <span>Engagement Intelligence</span>
        </button>
      </div>

      {/* LEAD CAPTURE PROMO AUTOMATION */}
      {activeEngineTab === 'lead_automation' && (
        <AdminLeadCaptureAutomation
          onNavigateToCoupons={() => onNavigate && onNavigate('coupons')}
          adminEmail={auth.currentUser?.email || 'admin@fantasyforge.com'}
        />
      )}

      {/* KLAVIYO-STYLE FLOWS & EXTERNAL KLAVIYO SYNC */}
      {activeEngineTab === 'automations' && (
        <AdminEmailAutomationsHub />
      )}

      {/* TAB 1: VISUAL CAMPAIGN COMPOSER */}
      {activeEngineTab === 'composer' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
          {/* Left Column: Rich Customization Form */}
          <div className="xl:col-span-6 space-y-6">
            {/* Header / Theme Selection Bar */}
            <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
                    <Palette size={18} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-heading font-black text-base text-gray-900">Campaign Theme & Palette</h3>
                      {defaultThemeId === selectedThemeId && (
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded-md flex items-center gap-1">
                          <Star size={10} className="fill-amber-600 text-amber-600" /> Default Theme
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500 font-medium">Choose a pre-styled visual archetype or create a custom palette for this broadcast.</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  {defaultThemeId !== selectedThemeId && (
                    <button
                      type="button"
                      onClick={() => handleSetDefaultTheme(selectedThemeId)}
                      className="px-2.5 py-1 text-[11px] font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                      title="Make currently selected theme the default for new campaigns"
                    >
                      <Star size={12} />
                      <span>Set as Default</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleOpenAddThemeModal}
                    className="px-3 py-1 text-[11px] font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>New Palette</span>
                  </button>
                  <span className="text-xs font-mono font-bold px-2.5 py-1 bg-amber-100 text-amber-900 rounded-lg">
                    {currentTheme.badge}
                  </span>
                </div>
              </div>

              {themeSuccessMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
                  <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                  <span>{themeSuccessMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {allThemes.map(theme => (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => {
                      setSelectedThemeId(theme.id);
                      if (theme.bannerPreset) setBannerUrl(theme.bannerPreset);
                    }}
                    className={cn(
                      "p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-2 relative group",
                      selectedThemeId === theme.id
                        ? "border-amber-600 bg-amber-50/50 ring-2 ring-amber-500/20 shadow-xs"
                        : "border-gray-200 hover:border-gray-300 bg-gray-50/50"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <div className="w-4 h-4 rounded-full border border-black/10 shadow-xs" style={{ backgroundColor: theme.accentColor }} />
                        <div className="w-3 h-3 rounded-full border border-black/10" style={{ backgroundColor: theme.headerBg }} />
                      </div>
                      <div className="flex items-center gap-1">
                        {defaultThemeId === theme.id && (
                          <span title="Default Theme">
                            <Star size={13} className="fill-amber-500 text-amber-500" />
                          </span>
                        )}
                        {selectedThemeId === theme.id && <Check size={14} className="text-amber-700" />}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-gray-900 leading-tight truncate">{theme.name}</div>
                      <div className="text-[10px] text-gray-400 font-mono mt-0.5 flex items-center justify-between">
                        <span>{theme.badge}</span>
                        {theme.isCustom && <span className="text-indigo-600 font-bold text-[9px] uppercase">Custom</span>}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Campaign Target Audience & Delivery Route */}
            <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-indigo-50 text-indigo-700">
                    <Users size={18} />
                  </div>
                  <div>
                    <h3 className="font-heading font-black text-base text-gray-900">Audience & Sender Routing</h3>
                    <p className="text-[11px] text-gray-500 font-medium">Select recipient cohort and Collaborative Inbox routing.</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                    Target Audience Segment *
                  </label>
                  <select
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-bold font-mono focus:outline-none transition-all cursor-pointer"
                  >
                    <option value="opted_in">
                      🛡️ Opted-In Subscribers ({subscribers.filter(s => s.emailOptIn).length} recipients)
                    </option>
                    <option value="vip">
                      👑 VIP & High-Value Adventurers ({subscribers.filter(s => s.emailOptIn && ((s.totalSpent || 0) > 100 || (s.tags || []).includes('VIP'))).length} recipients)
                    </option>
                    <option value="all">
                      🌐 All Registered Customers ({subscribers.length} total)
                    </option>
                    {allExistingTags.length > 0 && (
                      <optgroup label="Tagged Subscriber Segments">
                        {allExistingTags.map(tag => {
                          const count = subscribers.filter(s => s.emailOptIn && (s.tags || []).includes(tag)).length;
                          return (
                            <option key={`opted_in_tag:${tag}`} value={`opted_in_tag:${tag}`}>
                              🏷️ Opted-In Tagged: '{tag}' ({count})
                            </option>
                          );
                        })}
                      </optgroup>
                    )}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                    Attach Bonus Forge Embers
                  </label>
                  <select
                    value={bonusEmbers}
                    onChange={(e) => setBonusEmbers(Number(e.target.value))}
                    className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-bold font-mono focus:outline-none transition-all cursor-pointer"
                  >
                    <option value={0}>No Bonus Embers (0 pts)</option>
                    <option value={25}>+25 Embers ($2.50 store credit)</option>
                    <option value={50}>+50 Embers ($5.00 store credit)</option>
                    <option value={100}>+100 Embers ($10.00 store credit)</option>
                    <option value={250}>+250 Embers ($25.00 VIP credit)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                    Sender Display Name
                  </label>
                  <input
                    type="text"
                    value={fromName}
                    onChange={(e) => setFromName(e.target.value)}
                    placeholder="e.g. Fantasy Forge Guildmaster"
                    className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none transition-all"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider flex items-center justify-between">
                    <span>Collaborative Inbox / Reply-To</span>
                    <span className="text-amber-600 font-bold">Google Group</span>
                  </label>
                  <input
                    type="email"
                    value={replyToEmail}
                    onChange={(e) => setReplyToEmail(e.target.value)}
                    placeholder="inbox@fantasyforge.com"
                    className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-mono font-semibold focus:outline-none transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Campaign Subject, Preheader & Hero Banner */}
            <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
                    <Sparkles size={18} />
                  </div>
                  <div>
                    <h3 className="font-heading font-black text-base text-gray-900">Subject, Kicker & Hero Banner</h3>
                    <p className="text-[11px] text-gray-500 font-medium">Craft the first impression seen in subscriber inboxes.</p>
                  </div>
                </div>
              </div>

              {/* Subject Line & Sparks */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                    Subject Line *
                  </label>
                  <div className="text-[10px] text-gray-400 font-mono">
                    {subject.length} chars
                  </div>
                </div>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="⚡ Exclusive Guild Loot Drop Inside!"
                  className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-bold focus:outline-none transition-all text-gray-900"
                />

                {/* Preset Sparks */}
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <span className="text-[10px] font-mono text-gray-400 font-bold">Sparks:</span>
                  {SUBJECT_SPARKS.slice(0, 3).map((sp, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSubject(sp)}
                      className="text-[10px] bg-gray-100 hover:bg-amber-100 text-gray-700 hover:text-amber-900 px-2 py-0.5 rounded-md font-medium transition-all cursor-pointer truncate max-w-[200px]"
                      title={sp}
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                    Preheader Teaser (Inbox Snippet)
                  </label>
                  <input
                    type="text"
                    value={preheader}
                    onChange={(e) => setPreheader(e.target.value)}
                    placeholder="Open for bonus credits and new armor codes..."
                    className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none transition-all"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                    Eyebrow / Kicker Badge
                  </label>
                  <input
                    type="text"
                    value={eyebrow}
                    onChange={(e) => setEyebrow(e.target.value)}
                    placeholder="⚔️ OFFICIAL GUILDMASTER DISPATCH"
                    className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none transition-all"
                  />
                </div>
              </div>

              {/* Banner Image URL & Presets */}
              <div className="space-y-2">
                <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                  Header Hero Banner Image URL
                </label>
                <input
                  type="text"
                  value={bannerUrl}
                  onChange={(e) => setBannerUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none transition-all"
                />

                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <span className="text-[10px] font-mono text-gray-400 font-bold">Image Presets:</span>
                  {BANNER_PRESETS.map((bp, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setBannerUrl(bp.url)}
                      className={cn(
                        "text-[10px] px-2 py-0.5 rounded-md font-medium transition-all cursor-pointer",
                        bannerUrl === bp.url
                          ? "bg-amber-600 text-white font-bold"
                          : "bg-gray-100 hover:bg-gray-200 text-gray-700"
                      )}
                    >
                      {bp.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Campaign Message Body & Lore Callouts */}
            <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
                    <FileText size={18} />
                  </div>
                  <div>
                    <h3 className="font-heading font-black text-base text-gray-900">Message Copy & Story</h3>
                    <p className="text-[11px] text-gray-500 font-medium">Paragraphs are automatically formatted with proper email spacing.</p>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                  Newsletter Body Text *
                </label>
                <textarea
                  rows={6}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write your newsletter update here..."
                  className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-2xl p-4 text-xs font-medium focus:outline-none transition-all leading-relaxed"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                  Quest Quote / Lore Callout (Optional)
                </label>
                <input
                  type="text"
                  value={quoteText}
                  onChange={(e) => setQuoteText(e.target.value)}
                  placeholder='"The fires in the forge burn bright tonight..."'
                  className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none transition-all"
                />
              </div>
            </div>

            {/* Modular Blocks: Promo Voucher & Featured Products */}
            <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
                    <ShoppingBag size={18} />
                  </div>
                  <div>
                    <h3 className="font-heading font-black text-base text-gray-900">Modular Commerce Blocks</h3>
                    <p className="text-[11px] text-gray-500 font-medium">Embed promo vouchers and catalog products directly into email.</p>
                  </div>
                </div>
              </div>

              {/* Promo Coupon Toggle & Settings */}
              <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs font-black text-gray-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includePromo}
                      onChange={(e) => setIncludePromo(e.target.checked)}
                      className="rounded text-amber-600 focus:ring-amber-500 h-4 w-4"
                    />
                    <span>Include Promo Voucher Box</span>
                  </label>
                  <span className="text-[10px] font-mono font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                    Discount Block
                  </span>
                </div>

                {includePromo && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-gray-400 font-mono">Promo Code</label>
                      <input
                        type="text"
                        value={promoCode}
                        onChange={(e) => setPromoCode(e.target.value)}
                        placeholder="GUILDEMBER15"
                        className="w-full bg-white border border-gray-300 focus:border-amber-500 rounded-lg px-3 py-2 text-xs font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-gray-400 font-mono">Discount Description</label>
                      <input
                        type="text"
                        value={promoDiscount}
                        onChange={(e) => setPromoDiscount(e.target.value)}
                        placeholder="15% OFF STOREWIDE"
                        className="w-full bg-white border border-gray-300 focus:border-amber-500 rounded-lg px-3 py-2 text-xs font-bold"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Featured Products Toggle & Selector */}
              <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs font-black text-gray-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeProducts}
                      onChange={(e) => setIncludeProducts(e.target.checked)}
                      className="rounded text-amber-600 focus:ring-amber-500 h-4 w-4"
                    />
                    <span>Include Featured Catalog Products ({featuredProductsList.length}/4)</span>
                  </label>
                  <span className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded-full">
                    Store Showcase
                  </span>
                </div>

                {includeProducts && (
                  <div className="space-y-2 pt-2">
                    <p className="text-[11px] text-gray-500 font-medium">Click to select 1 to 4 products to embed into the newsletter layout:</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto p-1">
                      {availableProducts.map(prod => {
                        const isSelected = selectedProductIds.some(id => String(id) === String(prod.id));
                        return (
                          <div
                            key={prod.id}
                            onClick={() => toggleProductSelection(prod.id)}
                            className={cn(
                              "p-2 rounded-xl border text-center transition-all cursor-pointer relative",
                              isSelected
                                ? "border-amber-600 bg-amber-50/70 ring-2 ring-amber-500/20"
                                : "border-gray-200 hover:border-gray-300 bg-white"
                            )}
                          >
                            {isSelected && (
                              <div className="absolute top-1 right-1 bg-amber-600 text-white rounded-full p-0.5">
                                <Check size={10} />
                              </div>
                            )}
                            {prod.thumbnail_url ? (
                              <img src={prod.thumbnail_url} alt={prod.name} className="w-full h-12 object-cover rounded-md mb-1" />
                            ) : (
                              <div className="w-full h-12 bg-gray-100 rounded-md mb-1 flex items-center justify-center text-gray-400">
                                <ShoppingBag size={14} />
                              </div>
                            )}
                            <div className="text-[10px] font-bold text-gray-800 truncate">{prod.name}</div>
                            <div className="text-[10px] text-amber-700 font-mono font-bold">${(Number(prod.variants?.[0]?.price) || 24.99).toFixed(2)}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Call to Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                    Primary CTA Button Text
                  </label>
                  <input
                    type="text"
                    value={ctaText}
                    onChange={(e) => setCtaText(e.target.value)}
                    placeholder="Explore Guild Shop"
                    className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-bold focus:outline-none transition-all"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                    Primary CTA Destination
                  </label>
                  <input
                    type="text"
                    value={ctaLink}
                    onChange={(e) => setCtaLink(e.target.value)}
                    placeholder="catalog or https://..."
                    className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-mono font-semibold focus:outline-none transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Dispatch Action Panel */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl text-white space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="text-xs font-heading font-black text-amber-400">Ready for Broadcast</div>
                  <div className="text-[11px] text-slate-300 font-mono">
                    Target: <strong>{currentTargetClients.length} Recipients</strong> ({currentTargetClients.filter(c => c.emailOptIn).length} Opted-In)
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTestEmailModalOpen(true)}
                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs font-mono flex items-center gap-2 transition-all cursor-pointer"
                  >
                    <Send size={13} className="text-amber-400" />
                    <span>Send Test Blast</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDispatchBroadcast}
                    disabled={isSendingBroadcast || currentTargetClients.length === 0}
                    className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs font-mono uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-amber-500/20 disabled:opacity-50"
                  >
                    {isSendingBroadcast ? <Loader2 size={14} className="animate-spin" /> : <Zap size={14} />}
                    <span>Dispatch to {currentTargetClients.length} Recipients</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Live Interactive Dual-Device Preview */}
          <div className="xl:col-span-6 space-y-4 sticky top-6">
            {/* Preview Toolbar */}
            <div className="bg-white border border-gray-200 rounded-2xl p-3 shadow-xs flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black uppercase tracking-wider font-mono text-gray-400 mr-2 flex items-center gap-1">
                  <Eye size={14} className="text-amber-600" />
                  <span>Preview:</span>
                </span>

                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer",
                    previewDevice === 'desktop'
                      ? "bg-slate-900 text-white shadow-xs"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  )}
                >
                  <Monitor size={13} />
                  <span>Desktop (600px)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer",
                    previewDevice === 'mobile'
                      ? "bg-slate-900 text-white shadow-xs"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  )}
                >
                  <Smartphone size={13} />
                  <span>Mobile (375px)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewDevice('code')}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer",
                    previewDevice === 'code'
                      ? "bg-slate-900 text-white shadow-xs"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  )}
                >
                  <Code size={13} />
                  <span>HTML Code</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyHtml}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  {copiedHtml ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                  <span>{copiedHtml ? "HTML Copied!" : "Copy HTML"}</span>
                </button>
              </div>
            </div>

            {/* Device Frame Viewport */}
            <div className="bg-gray-900/5 border border-gray-300/80 rounded-3xl p-4 sm:p-8 flex items-center justify-center min-h-[680px] overflow-x-auto">
              {previewDevice === 'code' ? (
                <div className="w-full max-h-[640px] overflow-y-auto bg-slate-950 text-slate-200 p-4 rounded-2xl font-mono text-[11px] leading-relaxed border border-slate-800 select-all">
                  <pre>{generateEmailHtml()}</pre>
                </div>
              ) : previewDevice === 'mobile' ? (
                /* Mobile Phone Frame (375px) */
                <div className="w-[375px] max-w-full bg-slate-950 rounded-[44px] p-3 shadow-2xl border-[6px] border-slate-800 relative">
                  {/* Phone Notch */}
                  <div className="w-24 h-4 bg-slate-800 rounded-full mx-auto mb-2" />
                  <div className="bg-white rounded-[32px] overflow-hidden max-h-[600px] overflow-y-auto border border-gray-200">
                    <iframe
                      title="Mobile Email Preview"
                      srcDoc={generateEmailHtml()}
                      className="w-full h-[600px] border-0"
                    />
                  </div>
                </div>
              ) : (
                /* Desktop Standard View (600px) */
                <div className="w-full max-w-[620px] bg-slate-900/10 rounded-2xl p-2 shadow-xl border border-gray-300">
                  <div className="bg-white rounded-xl overflow-hidden max-h-[680px] overflow-y-auto border border-gray-200">
                    <iframe
                      title="Desktop Email Preview"
                      srcDoc={generateEmailHtml()}
                      className="w-full h-[680px] border-0"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DISPATCHED CAMPAIGNS & LOGS */}
      {activeEngineTab === 'campaigns' && (
        <div className="space-y-6">
          <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
              <div>
                <h3 className="font-heading font-black text-lg text-gray-900">Campaign History & Execution Logs</h3>
                <p className="text-xs text-gray-500 font-medium">All recorded broadcasts dispatched across your store's customer database.</p>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                {/* Visibility Filter Tabs */}
                <div className="flex items-center bg-gray-100 p-1 rounded-xl gap-1">
                  <button
                    type="button"
                    onClick={() => setCampaignVisibilityFilter('all')}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                      campaignVisibilityFilter === 'all'
                        ? "bg-white text-gray-900 shadow-xs"
                        : "text-gray-600 hover:text-gray-900"
                    )}
                  >
                    All ({campaigns.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCampaignVisibilityFilter('visible')}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                      campaignVisibilityFilter === 'visible'
                        ? "bg-white text-emerald-800 shadow-xs"
                        : "text-gray-600 hover:text-gray-900"
                    )}
                  >
                    Visible ({campaigns.filter(c => !c.isHidden).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCampaignVisibilityFilter('hidden')}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1",
                      campaignVisibilityFilter === 'hidden'
                        ? "bg-white text-indigo-700 shadow-xs"
                        : "text-gray-600 hover:text-gray-900"
                    )}
                  >
                    <EyeOff size={11} />
                    <span>Hidden ({campaigns.filter(c => c.isHidden).length})</span>
                  </button>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={campaignSearch}
                    onChange={(e) => setCampaignSearch(e.target.value)}
                    placeholder="Search campaigns..."
                    className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </div>

            {campaigns.length === 0 ? (
              <div className="text-center py-16 space-y-3 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                <Mail size={40} className="mx-auto text-gray-300" />
                <h4 className="font-heading font-black text-base text-gray-700">No Dispatched Campaigns Yet</h4>
                <p className="text-xs text-gray-500 max-w-sm mx-auto font-medium">
                  Compose and send your first newsletter broadcast to engage subscribers with new gear drops and quest rewards.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveEngineTab('composer')}
                  className="px-5 py-2 bg-amber-600 text-white rounded-xl font-bold text-xs hover:bg-amber-700 transition-all cursor-pointer"
                >
                  Open Visual Composer
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-gray-200 text-gray-400 font-mono uppercase text-[10px]">
                      <th className="py-3 px-4">Subject & Details</th>
                      <th className="py-3 px-4">Audience Segment</th>
                      <th className="py-3 px-4">Recipients</th>
                      <th className="py-3 px-4">Bonus Embers</th>
                      <th className="py-3 px-4">Dispatched Date</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {campaigns
                      .filter(c => {
                        if (campaignVisibilityFilter === 'visible' && c.isHidden) return false;
                        if (campaignVisibilityFilter === 'hidden' && !c.isHidden) return false;
                        if (campaignSearch) {
                          const q = campaignSearch.toLowerCase();
                          return c.subject.toLowerCase().includes(q) || (c.targetAudienceLabel || '').toLowerCase().includes(q);
                        }
                        return true;
                      })
                      .map(camp => (
                        <tr key={camp.id} className={cn("hover:bg-gray-50/80 transition-colors", camp.isHidden && "bg-gray-50/60 opacity-75")}>
                          <td className="py-4 px-4 font-semibold text-gray-900 max-w-xs">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-bold">{camp.subject}</span>
                              {camp.isHidden && (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-gray-200 text-gray-700 text-[9.5px] font-mono font-bold shrink-0">
                                  <EyeOff size={10} /> Hidden
                                </span>
                              )}
                            </div>
                            {camp.preheader && (
                              <div className="text-[11px] text-gray-400 font-normal truncate mt-0.5">{camp.preheader}</div>
                            )}
                          </td>
                          <td className="py-4 px-4 font-mono text-[11px]">
                            <span className="bg-gray-100 text-gray-700 px-2.5 py-1 rounded-md font-bold">
                              {camp.targetAudienceLabel || 'Subscribers'}
                            </span>
                          </td>
                          <td className="py-4 px-4 font-mono font-bold text-gray-900">
                            {camp.recipientCount} clients
                          </td>
                          <td className="py-4 px-4 font-mono font-bold">
                            {camp.bonusEmbers ? (
                              <span className="text-amber-600">+{camp.bonusEmbers} pts</span>
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>
                          <td className="py-4 px-4 font-mono text-gray-500 text-[11px]">
                            {camp.sentAt instanceof Date ? camp.sentAt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recently'}
                          </td>
                          <td className="py-4 px-4 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleToggleHideCampaign(camp)}
                              className={cn(
                                "px-2.5 py-1.5 rounded-lg font-bold text-[11px] transition-all cursor-pointer inline-flex items-center gap-1",
                                camp.isHidden
                                  ? "bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200"
                                  : "bg-gray-100 hover:bg-gray-200 text-gray-600"
                              )}
                              title={camp.isHidden ? "Unhide this newsletter" : "Hide this newsletter"}
                            >
                              {camp.isHidden ? <Eye size={12} /> : <EyeOff size={12} />}
                              <span>{camp.isHidden ? 'Unhide' : 'Hide'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setInspectCampaign(camp)}
                              className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-bold text-[11px] transition-all cursor-pointer inline-flex items-center gap-1"
                            >
                              <BookOpen size={12} />
                              <span>Inspect</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCloneCampaign(camp)}
                              className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-lg font-bold text-[11px] transition-all cursor-pointer inline-flex items-center gap-1"
                            >
                              <Layers size={12} />
                              <span>Re-use</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SUBSCRIBERS & AUDIENCE DIRECTORY */}
      {activeEngineTab === 'subscribers' && (
        <div className="space-y-6">
          <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
              <div>
                <h3 className="font-heading font-black text-lg text-gray-900">Customer Audience & Subscriber Directory</h3>
                <p className="text-xs text-gray-500 font-medium">Search, filter, and inspect email marketing consent statuses.</p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative w-full sm:w-60">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={subscriberSearch}
                    onChange={(e) => setSubscriberSearch(e.target.value)}
                    placeholder="Search email, name..."
                    className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium focus:outline-none focus:border-amber-500"
                  />
                </div>

                <select
                  value={subscriberFilter}
                  onChange={(e: any) => setSubscriberFilter(e.target.value)}
                  className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold font-mono focus:outline-none"
                >
                  <option value="all">All Statuses ({subscribers.length})</option>
                  <option value="opted_in">Opted-In Only ({subscribers.filter(s => s.emailOptIn).length})</option>
                  <option value="opted_out">Opted-Out ({subscribers.filter(s => !s.emailOptIn).length})</option>
                </select>

                <button
                  type="button"
                  onClick={handleExportSubscribersCsv}
                  className="px-4 py-2 bg-gray-900 hover:bg-black text-white rounded-xl text-xs font-bold font-mono flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Download size={13} />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-400 font-mono uppercase text-[10px]">
                    <th className="py-3 px-4">Adventurer Email</th>
                    <th className="py-3 px-4">Display Name</th>
                    <th className="py-3 px-4">Marketing Consent</th>
                    <th className="py-3 px-4">Tags</th>
                    <th className="py-3 px-4">Embers Balance</th>
                    <th className="py-3 px-4 text-right">Total Spent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {subscribers
                    .filter(s => {
                      if (subscriberFilter === 'opted_in' && !s.emailOptIn) return false;
                      if (subscriberFilter === 'opted_out' && s.emailOptIn) return false;
                      if (subscriberSearch) {
                        const q = subscriberSearch.toLowerCase();
                        return s.email.toLowerCase().includes(q) || (s.displayName || '').toLowerCase().includes(q);
                      }
                      return true;
                    })
                    .map(sub => (
                      <tr key={sub.uid} className="hover:bg-gray-50/80 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-gray-900">
                          {sub.email}
                        </td>
                        <td className="py-3.5 px-4 text-gray-700 font-medium">
                          {sub.displayName || 'Adventurer'}
                        </td>
                        <td className="py-3.5 px-4">
                          {sub.emailOptIn ? (
                            <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold">
                              <Check size={11} className="text-emerald-600" />
                              <span>Subscribed</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 bg-gray-100 text-gray-500 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold">
                              <X size={11} />
                              <span>Opted Out</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1 flex-wrap">
                            {(sub.tags || []).length > 0 ? (
                              sub.tags?.map(t => (
                                <span key={t} className="bg-amber-50 text-amber-900 border border-amber-200/80 px-2 py-0.5 rounded-md font-mono text-[9.5px] font-bold">
                                  {t}
                                </span>
                              ))
                            ) : (
                              <span className="text-gray-400 text-[11px]">—</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-amber-700">
                          {sub.smileCredits || 0} pts
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-bold text-gray-900">
                          ${(sub.totalSpent || 0).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DESIGN THEMES & PRESETS GALLERY */}
      {activeEngineTab === 'themes' && (
        <div className="space-y-6">
          <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-heading font-black text-lg text-gray-900">Campaign Themes & Color Palettes</h3>
                <span className="text-xs font-mono font-bold px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded-md">
                  {allThemes.length} Available
                </span>
              </div>
              <p className="text-xs text-gray-500 font-medium mt-0.5">
                Customize colors, fonts, and banner styles for your newsletter broadcasts. Set any palette as the default for new campaigns.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleOpenAddThemeModal}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold font-mono flex items-center gap-2 shadow-xs transition-all cursor-pointer"
              >
                <Plus size={14} />
                <span>Create New Theme & Palette</span>
              </button>
            </div>
          </div>

          {themeSuccessMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>{themeSuccessMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {allThemes.map(theme => (
              <div
                key={theme.id}
                className={cn(
                  "bg-white border rounded-3xl overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between relative",
                  selectedThemeId === theme.id ? "border-amber-600 ring-2 ring-amber-500/20" : "border-gray-200"
                )}
              >
                <div>
                  <div className="relative">
                    <img src={theme.bannerPreset} alt={theme.name} className="w-full h-36 object-cover" />
                    {defaultThemeId === theme.id && (
                      <div className="absolute top-3 left-3 bg-amber-500 text-slate-950 px-2.5 py-1 rounded-lg text-[10px] font-mono font-black flex items-center gap-1 shadow-md">
                        <Star size={11} className="fill-slate-950" />
                        <span>DEFAULT THEME</span>
                      </div>
                    )}
                    {theme.isCustom && (
                      <div className="absolute top-3 right-3 bg-indigo-600 text-white px-2 py-0.5 rounded-lg text-[9.5px] font-mono font-bold shadow-md">
                        CUSTOM
                      </div>
                    )}
                  </div>

                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700">
                        {theme.badge}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <div className="w-4 h-4 rounded-full border border-black/10 shadow-xs" style={{ backgroundColor: theme.accentColor }} title="Accent color" />
                        <div className="w-3.5 h-3.5 rounded-full border border-black/10" style={{ backgroundColor: theme.headerBg }} title="Header background" />
                        <div className="w-3.5 h-3.5 rounded-full border border-black/10" style={{ backgroundColor: theme.buttonBg }} title="Button background" />
                      </div>
                    </div>

                    <h4 className="font-heading font-black text-lg text-gray-900">{theme.name}</h4>

                    <div className="space-y-1.5 text-xs text-gray-600 font-medium bg-gray-50 p-3 rounded-2xl border border-gray-100">
                      <div className="flex items-center justify-between">
                        <span>Header Background:</span>
                        <code className="font-mono text-[10px] bg-white border px-1.5 py-0.5 rounded text-gray-800">{theme.headerBg}</code>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Accent Highlight:</span>
                        <code className="font-mono text-[10px] bg-white border px-1.5 py-0.5 rounded text-gray-800">{theme.accentColor}</code>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Button Primary:</span>
                        <code className="font-mono text-[10px] bg-white border px-1.5 py-0.5 rounded text-gray-800">{theme.buttonBg}</code>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Typography Font:</span>
                        <span className="font-mono text-[10px] font-bold text-gray-700 uppercase">{theme.fontFamily}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-5 pt-0 space-y-2">
                  <div className="flex items-center gap-2">
                    {defaultThemeId !== theme.id ? (
                      <button
                        type="button"
                        onClick={() => handleSetDefaultTheme(theme.id)}
                        className="flex-1 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer"
                        title="Set this theme as the default for new campaigns"
                      >
                        <Star size={12} />
                        <span>Set as Default</span>
                      </button>
                    ) : (
                      <div className="flex-1 py-2 bg-gray-100 text-gray-500 rounded-xl text-xs font-bold text-center flex items-center justify-center gap-1 cursor-default">
                        <Check size={12} />
                        <span>Active Default</span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => handleOpenEditThemeModal(theme)}
                      className="p-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-all cursor-pointer"
                      title="Edit Palette & Colors"
                    >
                      <Edit2 size={13} />
                    </button>

                    {theme.isCustom && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomTheme(theme.id)}
                        className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl transition-all cursor-pointer"
                        title="Delete Custom Theme"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedThemeId(theme.id);
                      if (theme.bannerPreset) setBannerUrl(theme.bannerPreset);
                      setActiveEngineTab('composer');
                    }}
                    className={cn(
                      "w-full py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-2",
                      selectedThemeId === theme.id
                        ? "bg-amber-600 text-white"
                        : "bg-gray-900 hover:bg-black text-white"
                    )}
                  >
                    <span>{selectedThemeId === theme.id ? "Active in Composer" : "Apply & Open in Composer"}</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: GOOGLE COLLABORATIVE INBOX & SMTP HUB */}
      {activeEngineTab === 'inbox' && (
        <div className="space-y-6">
          {/* Status & Connection Card */}
          <div className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4 flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-indigo-50 text-indigo-700">
                  <Inbox size={24} />
                </div>
                <div>
                  <h3 className="font-heading font-black text-xl text-gray-900">Google Collaborative Inbox Integration</h3>
                  <p className="text-xs text-gray-500 font-medium">Route subscriber inquiries and newsletter replies directly into a shared Google Collaborative Inbox.</p>
                </div>
              </div>

              <span className={cn(
                "px-3 py-1.5 rounded-xl font-mono text-xs font-bold flex items-center gap-1.5",
                smtpStatus.configured ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-amber-50 text-amber-800 border border-amber-200"
              )}>
                {smtpStatus.configured ? <CheckCircle2 size={14} className="text-emerald-600" /> : <AlertCircle size={14} className="text-amber-600" />}
                <span>{smtpStatus.configured ? "SMTP Service Connected" : "Action Required"}</span>
              </span>
            </div>

            {/* Explanatory Architecture Box */}
            <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white p-6 rounded-2xl space-y-4">
              <div className="flex items-center gap-2 text-amber-400 font-mono text-xs font-bold uppercase tracking-wider">
                <Radio size={14} />
                <span>How Google Collaborative Inboxes Work with Newsletters</span>
              </div>
              <h4 className="text-lg font-heading font-black text-white">
                Team Collaboration for Inbound Subscriber Replies
              </h4>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-medium">
                In Google Workspace, a <strong>Google Collaborative Inbox</strong> is a shared Google Group where your entire team can view incoming replies, assign topics to specific staff members, add internal status labels (e.g. <em>Duplicate, In Progress, Resolved</em>), and reply directly as the group identity without sharing account passwords.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                <div className="bg-white/10 p-4 rounded-xl border border-white/10 space-y-1.5">
                  <div className="text-amber-400 font-bold text-xs">1. Automated Reply-To Header</div>
                  <div className="text-[11px] text-slate-300 leading-relaxed">
                    Broadcasts automatically include a <code>Reply-To: {replyToEmail}</code> header pointing directly to your Google Group address.
                  </div>
                </div>
                <div className="bg-white/10 p-4 rounded-xl border border-white/10 space-y-1.5">
                  <div className="text-amber-400 font-bold text-xs">2. Multi-Agent Triage</div>
                  <div className="text-[11px] text-slate-300 leading-relaxed">
                    Whenever an adventurer hits "Reply" to ask about gear sizes or custom lore, the email lands in your team's Collaborative Inbox dashboard.
                  </div>
                </div>
                <div className="bg-white/10 p-4 rounded-xl border border-white/10 space-y-1.5">
                  <div className="text-amber-400 font-bold text-xs">3. Zero Password Sharing</div>
                  <div className="text-[11px] text-slate-300 leading-relaxed">
                    Members respond directly with their own Google Workspace accounts while preserving the unified team sender identity.
                  </div>
                </div>
              </div>
            </div>

            {/* Step-by-Step Setup Guide */}
            <div className="space-y-4">
              <h4 className="font-heading font-black text-base text-gray-900">Step-by-Step Configuration Guide</h4>

              <div className="space-y-3">
                <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200/80 flex items-start gap-3.5">
                  <div className="w-6 h-6 rounded-full bg-amber-600 text-white font-mono text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </div>
                  <div className="space-y-1 text-xs text-gray-700">
                    <div className="font-bold text-gray-900">Create a Google Group in your Google Workspace Admin Console</div>
                    <p className="text-gray-500 font-medium">
                      Visit <strong>admin.google.com &rarr; Directory &rarr; Groups</strong> and create a group (e.g. <code>inbox@yourdomain.com</code> or <code>guild@yourdomain.com</code>).
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200/80 flex items-start gap-3.5">
                  <div className="w-6 h-6 rounded-full bg-amber-600 text-white font-mono text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </div>
                  <div className="space-y-1 text-xs text-gray-700">
                    <div className="font-bold text-gray-900">Enable "Collaborative Inbox" Features for the Group</div>
                    <p className="text-gray-500 font-medium">
                      In <strong>groups.google.com</strong>, open your group settings and toggle <strong>Enable Collaborative Inbox features</strong>. Under Access settings, allow "Public" or "External" users to Post to the group so subscribers can email it.
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200/80 flex items-start gap-3.5">
                  <div className="w-6 h-6 rounded-full bg-amber-600 text-white font-mono text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </div>
                  <div className="space-y-1 text-xs text-gray-700">
                    <div className="font-bold text-gray-900">Set Credentials & Reply-To in Project Secrets</div>
                    <p className="text-gray-500 font-medium">
                      Create an App Password in your primary Google Account and configure:
                    </p>
                    <div className="bg-slate-900 text-slate-200 p-3 rounded-xl font-mono text-[11px] space-y-1 mt-2">
                      <div>GMAIL_USER="your-admin@domain.com"</div>
                      <div>GMAIL_APP_PASSWORD="your-16-char-app-password"</div>
                      <div>COLLABORATIVE_INBOX_EMAIL="inbox@domain.com"</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Test Send Ping Bar */}
            <div className="p-5 bg-gray-50 rounded-2xl border border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold text-gray-900">Test Live Delivery & Reply-To Routing</div>
                <div className="text-[11px] text-gray-500 font-medium">Dispatch a diagnostic ping to confirm email delivery and header configuration.</div>
              </div>

              <button
                type="button"
                onClick={() => setTestEmailModalOpen(true)}
                className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs font-mono flex items-center gap-2 transition-all cursor-pointer"
              >
                <Send size={13} />
                <span>Test Email Delivery</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: INTEGRATED ANALYTICS */}
      {activeEngineTab === 'analytics' && (
        <div className="space-y-6">
          <NewsletterAnalyticsDashboard />
        </div>
      )}

      {/* TEST BLAST MODAL */}
      {testEmailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white border border-gray-200 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
                  <Send size={18} />
                </div>
                <h4 className="font-heading font-black text-base text-gray-900">Send Test Email Blast</h4>
              </div>
              <button
                onClick={() => {
                  setTestEmailModalOpen(false);
                  setTestSendResult(null);
                }}
                className="p-1 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-gray-500 font-medium leading-relaxed">
              Send an exact live copy of this newsletter to a single test inbox to verify typography, banners, button links, and mobile responsiveness.
            </p>

            <form onSubmit={handleSendTestEmail} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                  Test Recipient Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={testEmailAddress}
                  onChange={(e) => setTestEmailAddress(e.target.value)}
                  placeholder="your.email@example.com"
                  className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-mono font-semibold focus:outline-none"
                />
              </div>

              {testSendResult && (
                <div className={cn(
                  "p-3 rounded-xl border text-xs font-medium flex items-start gap-2",
                  testSendResult.success ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-rose-50 border-rose-200 text-rose-900"
                )}>
                  {testSendResult.success ? <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" /> : <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />}
                  <span>{testSendResult.message}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setTestEmailModalOpen(false);
                    setTestSendResult(null);
                  }}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-xs cursor-pointer"
                >
                  Close
                </button>

                <button
                  type="submit"
                  disabled={isSendingTest}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs font-mono flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSendingTest ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                  <span>Send Test Email</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INSPECT PAST CAMPAIGN MODAL */}
      {inspectCampaign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white border border-gray-200 rounded-3xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h4 className="font-heading font-black text-lg text-gray-900">{inspectCampaign.subject}</h4>
                <p className="text-xs text-gray-400 font-mono mt-0.5">
                  Dispatched: {inspectCampaign.sentAt instanceof Date ? inspectCampaign.sentAt.toLocaleString() : 'Past date'}
                </p>
              </div>
              <button
                onClick={() => setInspectCampaign(null)}
                className="p-1 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-gray-50 p-4 rounded-2xl border border-gray-100">
              <div>
                <div className="text-[10px] font-mono text-gray-400 uppercase font-bold">Target Cohort</div>
                <div className="text-xs font-bold text-gray-900 truncate">{inspectCampaign.targetAudienceLabel || 'Subscribers'}</div>
              </div>
              <div>
                <div className="text-[10px] font-mono text-gray-400 uppercase font-bold">Recipients</div>
                <div className="text-xs font-bold text-gray-900">{inspectCampaign.recipientCount} clients</div>
              </div>
              <div>
                <div className="text-[10px] font-mono text-gray-400 uppercase font-bold">Bonus Embers</div>
                <div className="text-xs font-bold text-amber-700">{inspectCampaign.bonusEmbers ? `+${inspectCampaign.bonusEmbers} pts` : 'None'}</div>
              </div>
              <div>
                <div className="text-[10px] font-mono text-gray-400 uppercase font-bold">Sender</div>
                <div className="text-xs font-bold text-gray-900 truncate">{inspectCampaign.fromName || 'Guildmaster'}</div>
              </div>
            </div>

            {inspectCampaign.bannerUrl && (
              <img src={inspectCampaign.bannerUrl} alt="Banner" className="w-full h-44 object-cover rounded-2xl border border-gray-200" />
            )}

            <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 text-xs leading-relaxed text-gray-700 whitespace-pre-wrap font-medium">
              {inspectCampaign.body}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                onClick={() => setInspectCampaign(null)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-xs cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => handleCloneCampaign(inspectCampaign)}
                className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Layers size={13} />
                <span>Clone & Edit in Composer</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUCCESS DISPATCH MODAL */}
      {broadcastSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white border border-gray-200 rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl space-y-5 text-center animate-in fade-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
              <CheckCheck size={32} />
            </div>

            <div className="space-y-1.5">
              <h3 className="font-heading font-black text-xl text-gray-900">Newsletter Dispatched!</h3>
              <p className="text-xs text-gray-500 font-medium">
                "{broadcastSuccessModal.subject}" has been broadcast to <strong>{broadcastSuccessModal.recipientCount} adventurers</strong> in <strong>{broadcastSuccessModal.audienceLabel}</strong>.
              </p>
            </div>

            {broadcastSuccessModal.bonusEmbers > 0 && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs font-bold text-amber-900">
                🔥 Successfully credited +{broadcastSuccessModal.bonusEmbers} Forge Embers to all target recipient accounts!
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setBroadcastSuccessModal(null);
                setActiveEngineTab('campaigns');
              }}
              className="w-full py-3 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-black text-xs font-mono uppercase tracking-wider transition-all cursor-pointer"
            >
              View in Campaign History
            </button>
          </div>
        </div>
      )}

      {/* THEME & PALETTE EDITOR / CREATION MODAL */}
      {isThemeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white border border-gray-200 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
                  <Palette size={20} />
                </div>
                <div>
                  <h4 className="font-heading font-black text-lg text-gray-900">
                    {editingTheme ? 'Edit Campaign Theme & Palette' : 'Create Custom Campaign Theme & Palette'}
                  </h4>
                  <p className="text-xs text-gray-500 font-medium">
                    Configure custom branding colors, typography, and default behavior for your broadcasts.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsThemeModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveThemeModal} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                    Theme Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={themeModalName}
                    onChange={(e) => setThemeModalName(e.target.value)}
                    placeholder="e.g. ⚔️ Frostforge Obsidian"
                    className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2 text-xs font-bold focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                    Archetype Badge Tag *
                  </label>
                  <input
                    type="text"
                    required
                    value={themeModalBadge}
                    onChange={(e) => setThemeModalBadge(e.target.value)}
                    placeholder="e.g. Winter Lore Drop"
                    className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2 text-xs font-bold font-mono focus:outline-none"
                  />
                </div>
              </div>

              {/* Color Controls */}
              <div className="space-y-3 bg-gray-50 p-4 rounded-2xl border border-gray-100">
                <div className="text-[11px] font-black uppercase font-mono text-gray-700">Palette & Color Codes</div>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-gray-500 font-mono">Header Background</label>
                    <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl p-1.5 px-2">
                      <input
                        type="color"
                        value={themeModalHeaderBg}
                        onChange={(e) => setThemeModalHeaderBg(e.target.value)}
                        className="w-7 h-7 rounded-lg border-0 cursor-pointer p-0 bg-transparent"
                      />
                      <input
                        type="text"
                        value={themeModalHeaderBg}
                        onChange={(e) => setThemeModalHeaderBg(e.target.value)}
                        className="w-full text-xs font-mono font-semibold focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-gray-500 font-mono">Accent / Highlight</label>
                    <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl p-1.5 px-2">
                      <input
                        type="color"
                        value={themeModalAccentColor}
                        onChange={(e) => setThemeModalAccentColor(e.target.value)}
                        className="w-7 h-7 rounded-lg border-0 cursor-pointer p-0 bg-transparent"
                      />
                      <input
                        type="text"
                        value={themeModalAccentColor}
                        onChange={(e) => setThemeModalAccentColor(e.target.value)}
                        className="w-full text-xs font-mono font-semibold focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-gray-500 font-mono">Primary Button Color</label>
                    <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl p-1.5 px-2">
                      <input
                        type="color"
                        value={themeModalButtonBg}
                        onChange={(e) => setThemeModalButtonBg(e.target.value)}
                        className="w-7 h-7 rounded-lg border-0 cursor-pointer p-0 bg-transparent"
                      />
                      <input
                        type="text"
                        value={themeModalButtonBg}
                        onChange={(e) => setThemeModalButtonBg(e.target.value)}
                        className="w-full text-xs font-mono font-semibold focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-gray-500 font-mono">Header Title Color</label>
                    <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl p-1.5 px-2">
                      <input
                        type="color"
                        value={themeModalHeaderTextColor}
                        onChange={(e) => setThemeModalHeaderTextColor(e.target.value)}
                        className="w-7 h-7 rounded-lg border-0 cursor-pointer p-0 bg-transparent"
                      />
                      <input
                        type="text"
                        value={themeModalHeaderTextColor}
                        onChange={(e) => setThemeModalHeaderTextColor(e.target.value)}
                        className="w-full text-xs font-mono font-semibold focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-gray-500 font-mono">Button Text Color</label>
                    <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl p-1.5 px-2">
                      <input
                        type="color"
                        value={themeModalButtonTextColor}
                        onChange={(e) => setThemeModalButtonTextColor(e.target.value)}
                        className="w-7 h-7 rounded-lg border-0 cursor-pointer p-0 bg-transparent"
                      />
                      <input
                        type="text"
                        value={themeModalButtonTextColor}
                        onChange={(e) => setThemeModalButtonTextColor(e.target.value)}
                        className="w-full text-xs font-mono font-semibold focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-gray-500 font-mono">Typography Font</label>
                    <select
                      value={themeModalFontFamily}
                      onChange={(e: any) => setThemeModalFontFamily(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl p-2 text-xs font-mono font-bold focus:outline-none"
                    >
                      <option value="sans">Clean Modern Sans</option>
                      <option value="serif">Epic Mythic Serif</option>
                      <option value="mono">Forge Terminal Mono</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Banner Image Selection */}
              <div className="space-y-2">
                <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                  Default Banner Image URL
                </label>
                <input
                  type="url"
                  value={themeModalBannerPreset}
                  onChange={(e) => setThemeModalBannerPreset(e.target.value)}
                  placeholder="https://..."
                  className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2 text-xs font-mono focus:outline-none"
                />
                <div className="flex items-center gap-2 overflow-x-auto py-1">
                  {BANNER_PRESETS.map((bp) => (
                    <button
                      key={bp.url}
                      type="button"
                      onClick={() => setThemeModalBannerPreset(bp.url)}
                      className={cn(
                        "text-[10px] font-mono font-bold px-2.5 py-1 rounded-lg border transition-all shrink-0 cursor-pointer",
                        themeModalBannerPreset === bp.url
                          ? "bg-amber-100 border-amber-400 text-amber-900"
                          : "bg-gray-100 border-gray-200 text-gray-600 hover:bg-gray-200"
                      )}
                    >
                      {bp.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Set as default checkbox */}
              <div className="p-3.5 bg-amber-50/70 border border-amber-200/80 rounded-2xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Star size={16} className="text-amber-600 shrink-0" />
                  <label htmlFor="themeModalDefaultCheck" className="text-xs font-bold text-amber-950 cursor-pointer">
                    Set this as the default Campaign Theme & Palette for all new broadcasts
                  </label>
                </div>
                <input
                  id="themeModalDefaultCheck"
                  type="checkbox"
                  checked={themeModalSetDefault}
                  onChange={(e) => setThemeModalSetDefault(e.target.checked)}
                  className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                />
              </div>

              {/* Live Mini Preview */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">Live Palette Preview</div>
                <div className="border border-gray-200 rounded-2xl p-4 overflow-hidden shadow-xs" style={{ backgroundColor: themeModalCardBg }}>
                  <div className="p-3 rounded-xl flex items-center justify-between text-xs font-bold" style={{ backgroundColor: themeModalHeaderBg, color: themeModalHeaderTextColor }}>
                    <span>Fantasy Forge Realm</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ backgroundColor: themeModalAccentColor, color: themeModalAccentTextColor }}>
                      {themeModalBadge || 'Archetype'}
                    </span>
                  </div>
                  <div className="pt-3 flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-700">{themeModalName || 'Untitled Theme'}</span>
                    <button
                      type="button"
                      className="px-3 py-1 rounded-lg text-xs font-bold shadow-xs cursor-default"
                      style={{ backgroundColor: themeModalButtonBg, color: themeModalButtonTextColor }}
                    >
                      Explore Drop
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsThemeModalOpen(false)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Check size={13} />
                  <span>Save Theme & Palette</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
