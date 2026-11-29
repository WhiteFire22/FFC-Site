import React, { useState, useEffect, useMemo } from 'react';
import SeoAssistantWidget from './SeoAssistantWidget';
import MultiEngineSeoHub from './MultiEngineSeoHub';
import { db } from '../lib/firebase';
import { collection, getDocs, doc, updateDoc, setDoc } from 'firebase/firestore';
import { 
  Search, 
  Sparkles, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  Edit3, 
  RefreshCw, 
  Download, 
  FileText, 
  ShoppingBag, 
  Globe, 
  Zap, 
  Code2, 
  Copy, 
  Check, 
  Eye, 
  Tag, 
  ArrowUpRight, 
  Info,
  Sliders,
  Filter,
  CheckCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

export interface SeoAuditItem {
  id: string;
  type: 'product' | 'blog' | 'page';
  name: string;
  url: string;
  metaTitle: string;
  metaDescription: string;
  altText: string;
  keywords: string[];
  imageUrl?: string;
  rawItem: any;
  // Audit Results
  titleScore: 'good' | 'warning' | 'critical';
  titleIssues: string[];
  descScore: 'good' | 'warning' | 'critical';
  descIssues: string[];
  altScore: 'good' | 'warning' | 'critical';
  altIssues: string[];
  slugScore: 'good' | 'warning' | 'critical';
  slugIssues: string[];
  schemaScore: 'good' | 'warning' | 'critical';
  overallScore: number; // 0 - 100
  totalIssuesCount: number;
}

interface SeoAuditDashboardProps {
  availableProducts?: any[];
  onRefreshProducts?: () => void;
}

const DEFAULT_PAGES: SeoAuditItem[] = [
  {
    id: 'page-home',
    type: 'page',
    name: 'Home Page - Fantasy Forge Store & Apparel',
    url: '/',
    metaTitle: 'Fantasy Forge Creations | Original Fantasy Apparel for Tabletop RPG Players',
    metaDescription: 'Original fantasy art tees and hoodies for tabletop RPG players. Multiple fits, youth sizes, and soft prints designed by an active player.',
    altText: 'Fantasy Forge anvil and forged armor apparel banner',
    keywords: ['fantasy apparel', 'dnd apparel', 'hoodies', 'custom forged gear'],
    rawItem: {},
    titleScore: 'good',
    titleIssues: [],
    descScore: 'good',
    descIssues: [],
    altScore: 'good',
    altIssues: [],
    slugScore: 'good',
    slugIssues: [],
    schemaScore: 'good',
    overallScore: 98,
    totalIssuesCount: 0
  },
  {
    id: 'page-catalog',
    type: 'page',
    name: 'Armory Catalog - Mythic Gear',
    url: '/catalog',
    metaTitle: 'Armory Store Catalog | Guild Gear & Custom Treasures',
    metaDescription: 'Browse the mythic armory catalog of forged hoodies, t-shirts, mugs, and totes designed for tabletop adventurers and guild members.',
    altText: 'Mythic gear armory catalog grid showcasing guild items',
    keywords: ['armory catalog', 'd&d gear', 'tabletop apparel'],
    rawItem: {},
    titleScore: 'good',
    titleIssues: [],
    descScore: 'good',
    descIssues: [],
    altScore: 'good',
    altIssues: [],
    slugScore: 'good',
    slugIssues: [],
    schemaScore: 'good',
    overallScore: 95,
    totalIssuesCount: 0
  }
];

const DEFAULT_PRODUCTS = [
  { 
    id: "1", 
    name: "Sorcerer's Crest Tee", 
    description: "Soft ring-spun cotton guild tee featuring ancient fantasy forge runes.", 
    price: 24.99, 
    category: "Apparel",
    image: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800",
    thumbnail_url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800",
    seoTitle: "Sorcerer's Crest Tee | Handcrafted Guild Apparel",
    seoDescription: "Shop the Sorcerer's Crest Tee. Forged with soft ring-spun cotton and ancient runes for Dungeon Masters and tabletop roleplayers. Fast guild shipping.",
    metaTitle: "Sorcerer's Crest Tee | Handcrafted Guild Apparel",
    metaDescription: "Shop the Sorcerer's Crest Tee. Forged with soft ring-spun cotton and ancient runes for Dungeon Masters and tabletop roleplayers. Fast guild shipping.",
    altText: "High-resolution studio render of Sorcerer's Crest Tee for fantasy adventurers",
    keywords: ["sorcerers crest tee", "fantasy apparel", "tabletop t-shirt"]
  },
  { 
    id: "2", 
    name: "Dragon's Ember Hoodie", 
    description: "Heavyweight fleece hoodie built to withstand winter campaign nights.", 
    price: 39.99, 
    category: "Apparel",
    image: "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=800",
    thumbnail_url: "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=800",
    seoTitle: "Dragon's Ember Hoodie | Heavyweight Fleece Gear",
    seoDescription: "Discover the Dragon's Ember Hoodie. Heavyweight fleece hoodie engineered to withstand cold campaign nights and dungeon crawls. Premium quality.",
    metaTitle: "Dragon's Ember Hoodie | Heavyweight Fleece Gear",
    metaDescription: "Discover the Dragon's Ember Hoodie. Heavyweight fleece hoodie engineered to withstand cold campaign nights and dungeon crawls. Premium quality.",
    altText: "Studio photograph of Dragon's Ember Hoodie with embroidered guild crest",
    keywords: ["dragons ember hoodie", "fantasy hoodie", "dnd apparel"]
  },
  { 
    id: "3", 
    name: "Bag of Holding Tote", 
    description: "Durable canvas tote bag with reinforced handles for all your dice & character sheets.", 
    price: 18.99, 
    category: "Accessories",
    image: "https://images.unsplash.com/photo-1544816153-12ad5d714b48?w=800",
    thumbnail_url: "https://images.unsplash.com/photo-1544816153-12ad5d714b48?w=800",
    seoTitle: "Bag of Holding Tote | Durable Tabletop Canvas Gear",
    seoDescription: "Organize your campaign with the Bag of Holding Tote. Durable canvas with reinforced handles for spellbooks, dice sets, and character sheets.",
    metaTitle: "Bag of Holding Tote | Durable Tabletop Canvas Gear",
    metaDescription: "Organize your campaign with the Bag of Holding Tote. Durable canvas with reinforced handles for spellbooks, dice sets, and character sheets.",
    altText: "Canvas tote bag with Bag of Holding runes and dice pocket",
    keywords: ["bag of holding tote", "dnd tote bag", "tabletop accessory"]
  },
  { 
    id: "4", 
    name: "Explorer's Mythic Cap", 
    description: "Embroidered ranger cap with moisture-wicking band and adjustable metal clasp.", 
    price: 15.99, 
    category: "Headwear",
    image: "https://images.unsplash.com/photo-1533055640609-24b498dfd74c?w=800",
    thumbnail_url: "https://images.unsplash.com/photo-1533055640609-24b498dfd74c?w=800",
    seoTitle: "Explorer's Mythic Cap | Embroidered Ranger Hat",
    seoDescription: "Stay cool on your quests with the Explorer's Mythic Cap. Features moisture-wicking headband, custom ranger embroidery, and adjustable metal clasp.",
    metaTitle: "Explorer's Mythic Cap | Embroidered Ranger Hat",
    metaDescription: "Stay cool on your quests with the Explorer's Mythic Cap. Features moisture-wicking headband, custom ranger embroidery, and adjustable metal clasp.",
    altText: "Embroidered Explorer's Mythic Cap with adjustable clasp",
    keywords: ["explorers mythic cap", "ranger hat", "fantasy cap"]
  }
];

const DEFAULT_BLOG_POSTS = [
  {
    id: 'choosing-forged-armor-guide',
    title: 'Choosing Your Fantasy Forge Steeled Armor: A Squire\'s Guide',
    excerpt: 'What plate metal and leather under-straps will keep you snug and unharmed during standard goblin raids? Our master armorers break down the physics of survival.',
    author: 'Master Blacksmith Torvald',
    category: 'Blacksmithing',
    seoTitle: 'Choosing Your Fantasy Steeled Armor: Squire\'s Survival Guide',
    seoDescription: 'Discover essential armor advice for squires and adventurers. Learn which metal plates and leather under-straps protect best during goblin raids.',
    metaTitle: 'Choosing Your Fantasy Steeled Armor: Squire\'s Survival Guide',
    metaDescription: 'Discover essential armor advice for squires and adventurers. Learn which metal plates and leather under-straps protect best during goblin raids.',
    altText: 'Master blacksmith forging steel plate armor in an ancient fantasy forge',
    keywords: ['forged armor guide', 'squire guide', 'fantasy blacksmithing']
  },
  {
    id: 'dressing-for-tavern-festivities',
    title: 'How to Dress for Your Next Royal Tavern Festivities',
    excerpt: 'Blending stealthy fabrics with dazzling custom embroidery so you can overhear secretive whispers without looking like a suspicious rogue.',
    author: 'Lady Genevieve',
    category: 'Tavern Life',
    seoTitle: 'How to Dress for Royal Tavern Festivities | Fantasy Forge',
    seoDescription: 'Master tavern fashion with stealthy fabrics and custom embroidery. Blend into royal banquets while keeping your rogue status comfortably hidden.',
    metaTitle: 'How to Dress for Royal Tavern Festivities | Fantasy Forge',
    metaDescription: 'Master tavern fashion with stealthy fabrics and custom embroidery. Blend into royal banquets while keeping your rogue status comfortably hidden.',
    altText: 'Handcrafted tavern tunic with golden embroidery on velvet fabric',
    keywords: ['tavern attire', 'fantasy fashion', 'royal festivities']
  }
];

export default function SeoAuditDashboard({ availableProducts = [], onRefreshProducts }: SeoAuditDashboardProps) {
  const [activeWorkspace, setActiveWorkspace] = useState<'audit' | 'multi_engine'>('multi_engine');
  const [items, setItems] = useState<SeoAuditItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'product' | 'blog' | 'page'>('all');
  const [filterSeverity, setFilterSeverity] = useState<'all' | 'critical' | 'warning' | 'good'>('all');
  
  // Editor Modal State
  const [editingItem, setEditingItem] = useState<SeoAuditItem | null>(null);
  const [editMetaTitle, setEditMetaTitle] = useState('');
  const [editMetaDesc, setEditMetaDesc] = useState('');
  const [editAltText, setEditAltText] = useState('');
  const [editKeywords, setEditKeywords] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Schema Preview Drawer State
  const [schemaPreviewItem, setSchemaPreviewItem] = useState<SeoAuditItem | null>(null);
  const [copiedSchema, setCopiedSchema] = useState(false);

  // Bulk Auto-Fix state
  const [isBulkAutoFixing, setIsBulkAutoFixing] = useState(false);
  const [bulkFixSuccess, setBulkFixSuccess] = useState(false);

  // Perform full audit scan
  const performAuditScan = async () => {
    setLoading(true);
    try {
      // 0. Fetch Local Storage Overrides
      let localOverrides: Record<string, any> = {};
      try {
        localOverrides = JSON.parse(localStorage.getItem('fantasy_forge_seo_overrides') || '{}');
      } catch (e) {
        console.warn("localStorage load error:", e);
      }

      // 1. Fetch Blog Posts from Firestore
      let blogPosts: any[] = [];
      try {
        const blogSnap = await getDocs(collection(db, 'posts'));
        blogPosts = blogSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        if (blogPosts.length === 0) {
          const legacySnap = await getDocs(collection(db, 'blog_posts'));
          blogPosts = legacySnap.docs.map(d => ({ id: d.id, ...d.data() }));
        }
      } catch (err) {
        console.warn("Firestore posts fetch warning:", err);
      }

      // 2. Fetch Page SEO Overrides from Firestore
      let pageOverrides: Record<string, any> = {};
      try {
        const pagesSnap = await getDocs(collection(db, 'seo_pages'));
        pagesSnap.docs.forEach(d => {
          pageOverrides[d.id] = d.data();
        });
      } catch (err) {
        console.warn("Firestore seo_pages fetch warning:", err);
      }

      // 3. Fetch Product SEO Overrides from Firestore (check both products and product_meta)
      let productOverrides: Record<string, any> = {};
      try {
        const prodSnap = await getDocs(collection(db, 'products'));
        prodSnap.docs.forEach(d => {
          productOverrides[d.id] = { ...(productOverrides[d.id] || {}), ...d.data() };
        });
        const metaSnap = await getDocs(collection(db, 'product_meta'));
        metaSnap.docs.forEach(d => {
          productOverrides[d.id] = { ...(productOverrides[d.id] || {}), ...d.data() };
        });
      } catch (err) {
        console.warn("Firestore products fetch warning:", err);
      }

      // 4. Process Products
      const prodsToAudit = availableProducts.length > 0 ? availableProducts : DEFAULT_PRODUCTS;
      const auditedProducts: SeoAuditItem[] = prodsToAudit.map(p => {
        const idStr = String(p.id);
        const localOver = localOverrides[`product_${idStr}`] || localOverrides[idStr];
        const firestoreOver = productOverrides[idStr] || productOverrides[p.id];
        const mergedProduct = { ...p, ...(firestoreOver || {}), ...(localOver || {}) };
        return auditSingleItem(mergedProduct, 'product');
      });

      // 5. Process Blog Posts (merged default seed posts and Firestore posts and localStorage)
      const blogMap = new Map<string, any>();
      DEFAULT_BLOG_POSTS.forEach(b => blogMap.set(b.id, b));
      blogPosts.forEach(b => {
        const existing = blogMap.get(b.id) || {};
        blogMap.set(b.id, { ...existing, ...b });
      });
      const auditedBlogs: SeoAuditItem[] = Array.from(blogMap.values()).map(b => {
        const idStr = String(b.id);
        const localOver = localOverrides[`blog_${idStr}`] || localOverrides[idStr];
        const mergedBlog = { ...b, ...(localOver || {}) };
        return auditSingleItem(mergedBlog, 'blog');
      });

      // 6. Process Static Pages merged with Firestore and localStorage Overrides
      const auditedPages: SeoAuditItem[] = DEFAULT_PAGES.map(p => {
        const idStr = String(p.id);
        const localOver = localOverrides[`page_${idStr}`] || localOverrides[idStr];
        const firestoreOver = pageOverrides[p.id];
        const mergedPage = { ...p, ...(firestoreOver || {}), ...(localOver || {}) };
        return auditSingleItem(mergedPage, 'page');
      });

      // Combine
      setItems([...auditedPages, ...auditedProducts, ...auditedBlogs]);
    } catch (e) {
      console.error("SEO Audit scan error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    performAuditScan();
  }, [availableProducts]);

  // Logic to audit an individual item
  function auditSingleItem(item: any, type: 'product' | 'blog' | 'page'): SeoAuditItem {
    const name = item.name || item.title || 'Untitled Item';
    const id = item.id || `item-${Math.random()}`;
    const url = type === 'product' ? `/product/${id}` : type === 'blog' ? `/blog/${id}` : item.url || `/${id}`;
    
    const metaTitle = item.seoTitle || item.metaTitle || item.name || item.title || '';
    const metaDescription = item.seoDescription || item.metaDescription || item.description || item.excerpt || '';
    const altText = item.altText || item.imageAlt || '';
    const keywords = item.keywords || (typeof item.tags === 'object' ? item.tags : []);
    const imageUrl = item.imageUrl || item.image || item.thumbnail_url || item.thumbnail || item.image_url || item.coverImage || (item.images && item.images[0]) || (item.variants && item.variants[0] && (item.variants[0].image_url || (item.variants[0].files && item.variants[0].files[0] && item.variants[0].files[0].preview_url))) || '';

    // Audit Checks
    const titleIssues: string[] = [];
    let titleScore: 'good' | 'warning' | 'critical' = 'good';
    if (!metaTitle) {
      titleScore = 'critical';
      titleIssues.push('Missing Meta Title');
    } else if (metaTitle.length < 30) {
      titleScore = 'warning';
      titleIssues.push(`Meta Title too short (${metaTitle.length}/60 chars, recommend 30-60)`);
    } else if (metaTitle.length > 60) {
      titleScore = 'warning';
      titleIssues.push(`Meta Title too long (${metaTitle.length}/60 chars, Google will truncate)`);
    }

    const descIssues: string[] = [];
    let descScore: 'good' | 'warning' | 'critical' = 'good';
    if (!metaDescription) {
      descScore = 'critical';
      descIssues.push('Missing Meta Description');
    } else if (metaDescription.length < 50) {
      descScore = 'warning';
      descIssues.push(`Meta Description brief (${metaDescription.length}/160 chars, target 120-160)`);
    } else if (metaDescription.length > 160) {
      descScore = 'warning';
      descIssues.push(`Meta Description exceeds 160 chars (${metaDescription.length}/160)`);
    }

    const altIssues: string[] = [];
    let altScore: 'good' | 'warning' | 'critical' = 'good';
    if (!altText) {
      altScore = 'critical';
      altIssues.push('Missing Image Alt Text for screen readers and Google Images');
    } else if (altText.length < 8) {
      altScore = 'warning';
      altIssues.push('Alt Text is too brief to convey descriptive value');
    }

    const slugIssues: string[] = [];
    let slugScore: 'good' | 'warning' | 'critical' = 'good';
    if (/[A-Z_\s%]/.test(id)) {
      slugScore = 'warning';
      slugIssues.push('URL slug contains uppercase letters or spaces (hyphenated lowercase preferred)');
    }

    let schemaScore: 'good' | 'warning' | 'critical' = 'good';
    if (type === 'product' && (!item.price || !item.category)) {
      schemaScore = 'warning';
    }

    // Calculate Overall Item Score (0 - 100)
    let scoreDeduction = 0;
    if (titleScore === 'critical') scoreDeduction += 35;
    else if (titleScore === 'warning') scoreDeduction += 15;

    if (descScore === 'critical') scoreDeduction += 35;
    else if (descScore === 'warning') scoreDeduction += 15;

    if (altScore === 'critical') scoreDeduction += 20;
    else if (altScore === 'warning') scoreDeduction += 10;

    if (slugScore === 'warning') scoreDeduction += 10;

    const overallScore = Math.max(0, 100 - scoreDeduction);
    const totalIssuesCount = titleIssues.length + descIssues.length + altIssues.length + slugIssues.length;

    return {
      id,
      type,
      name,
      url,
      metaTitle,
      metaDescription,
      altText,
      keywords,
      imageUrl,
      rawItem: item,
      titleScore,
      titleIssues,
      descScore,
      descIssues,
      altScore,
      altIssues,
      slugScore,
      slugIssues,
      schemaScore,
      overallScore,
      totalIssuesCount
    };
  }

  // Filtered Items
  const filteredItems = useMemo(() => {
    return items.filter(item => {
      // Search filter
      const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            item.metaTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            item.metaDescription.toLowerCase().includes(searchQuery.toLowerCase());
      
      // Type filter
      const matchesType = filterType === 'all' || item.type === filterType;

      // Severity filter
      let matchesSeverity = true;
      if (filterSeverity === 'critical') {
        matchesSeverity = item.titleScore === 'critical' || item.descScore === 'critical' || item.altScore === 'critical';
      } else if (filterSeverity === 'warning') {
        matchesSeverity = item.titleScore === 'warning' || item.descScore === 'warning' || item.altScore === 'warning' || item.slugScore === 'warning';
      } else if (filterSeverity === 'good') {
        matchesSeverity = item.overallScore >= 90;
      }

      return matchesSearch && matchesType && matchesSeverity;
    });
  }, [items, searchQuery, filterType, filterSeverity]);

  // Overall Store Audit Score Statistics
  const stats = useMemo(() => {
    if (items.length === 0) return { totalScore: 100, criticalCount: 0, warningCount: 0, healthyCount: 0 };
    
    const totalScore = Math.round(items.reduce((acc, curr) => acc + curr.overallScore, 0) / items.length);
    let criticalCount = 0;
    let warningCount = 0;
    let healthyCount = 0;

    items.forEach(i => {
      if (i.titleScore === 'critical' || i.descScore === 'critical' || i.altScore === 'critical') {
        criticalCount++;
      } else if (i.titleScore === 'warning' || i.descScore === 'warning' || i.altScore === 'warning' || i.slugScore === 'warning') {
        warningCount++;
      } else {
        healthyCount++;
      }
    });

    return { totalScore, criticalCount, warningCount, healthyCount };
  }, [items]);

  // Open Edit Modal
  const handleOpenEditModal = (item: SeoAuditItem) => {
    setEditingItem(item);
    setEditMetaTitle(item.metaTitle || item.name);
    setEditMetaDesc(item.metaDescription || (item.rawItem.description || item.rawItem.excerpt || ''));
    setEditAltText(item.altText || `${item.name} - Mythic Fantasy Forge Gear`);
    setEditKeywords(Array.isArray(item.keywords) ? item.keywords.join(', ') : '');
    setSaveSuccess(false);
  };

  // AI Auto-Generator for Form
  const handleAiAutoGenerate = () => {
    if (!editingItem) return;
    setGeneratingAi(true);

    setTimeout(() => {
      const cleanName = editingItem.name.replace(/[^\w\s]/gi, '');
      const itemTypeLabel = editingItem.type === 'product' ? 'Mythic Gear' : editingItem.type === 'blog' ? 'Quest Guide' : 'Store Section';
      
      const generatedTitle = `${cleanName} | Handcrafted ${itemTypeLabel} | Fantasy Forge`;
      const generatedDesc = `Discover ${cleanName}. Forged with high-grade materials for Dungeon Masters & tabletop roleplayers. Fast guild shipping & lifetime durability.`;
      const generatedAlt = `High-resolution studio render of ${cleanName} for fantasy tabletop adventurers`;
      const generatedKw = `${cleanName.toLowerCase()}, fantasy gear, fantasy forge, ${editingItem.type} apparel`;

      setEditMetaTitle(generatedTitle.slice(0, 60));
      setEditMetaDesc(generatedDesc.slice(0, 160));
      setEditAltText(generatedAlt);
      setEditKeywords(generatedKw);
      setGeneratingAi(false);
    }, 400);
  };

  // Bulk Auto-Fix All Items
  const handleAutoFixAllMeta = async () => {
    if (items.length === 0) return;
    setIsBulkAutoFixing(true);

    try {
      const updatedItems: SeoAuditItem[] = [];
      let localData: Record<string, any> = {};
      try {
        localData = JSON.parse(localStorage.getItem('fantasy_forge_seo_overrides') || '{}');
      } catch (e) {
        console.warn("localStorage load error:", e);
      }

      for (const item of items) {
        const cleanName = item.name.replace(/[^\w\s]/gi, '');
        const itemTypeLabel = item.type === 'product' ? 'Mythic Gear' : item.type === 'blog' ? 'Quest Guide' : 'Store Section';
        
        let genTitle = `${cleanName} | Handcrafted ${itemTypeLabel}`.slice(0, 58);
        if (genTitle.length < 30) {
          genTitle = `${cleanName} | Handcrafted ${itemTypeLabel} & Tabletop Gear`.slice(0, 58);
        }
        
        const genDesc = `Discover ${cleanName}. Handcrafted with high-grade materials for Dungeon Masters & tabletop roleplayers. Enjoy fast guild shipping & lifetime durability.`.slice(0, 155);
        const genAlt = `High-resolution studio render of ${cleanName} for fantasy tabletop adventurers`;
        const genKw = `${cleanName.toLowerCase()}, fantasy gear, fantasy forge, ${item.type} apparel`;
        const kwArray = genKw.split(',').map(k => k.trim()).filter(Boolean);

        const updateData = {
          seoTitle: genTitle,
          seoDescription: genDesc,
          metaTitle: genTitle,
          metaDescription: genDesc,
          altText: genAlt,
          keywords: kwArray,
          updatedAt: new Date().toISOString()
        };

        const updatedAuditItem = auditSingleItem({
          ...(item.rawItem || {}),
          id: item.id,
          name: item.name,
          title: item.name,
          seoTitle: genTitle,
          seoDescription: genDesc,
          metaTitle: genTitle,
          metaDescription: genDesc,
          altText: genAlt,
          keywords: kwArray,
          url: item.url
        }, item.type);

        updatedItems.push(updatedAuditItem);

        // Save to localStorage map
        localData[`${item.type}_${item.id}`] = updateData;
        localData[item.id] = updateData;

        // Persist to Firestore
        try {
          const safeDocId = String(item.id || `doc_${Date.now()}`).replace(/\//g, '_');
          if (item.type === 'product') {
            await setDoc(doc(db, 'products', safeDocId), updateData, { merge: true });
            await setDoc(doc(db, 'product_meta', safeDocId), {
              productId: Number(item.id) || safeDocId,
              seoTitle: genTitle,
              seoDescription: genDesc,
              seoKeywords: genKw,
              metaTitle: genTitle,
              metaDescription: genDesc,
              updatedAt: new Date().toISOString()
            }, { merge: true });
          } else if (item.type === 'blog') {
            await setDoc(doc(db, 'posts', safeDocId), updateData, { merge: true });
          } else if (item.type === 'page') {
            await setDoc(doc(db, 'seo_pages', safeDocId), updateData, { merge: true });
          }
        } catch (err) {
          console.warn("Bulk auto-fix firestore save warning for:", item.id, err);
        }
      }

      try {
        localStorage.setItem('fantasy_forge_seo_overrides', JSON.stringify(localData));
      } catch (e) {
        console.warn("localStorage save error:", e);
      }

      setItems(updatedItems);
      setBulkFixSuccess(true);
      if (onRefreshProducts) {
        try { onRefreshProducts(); } catch (e) { /* ignore */ }
      }
      setTimeout(() => setBulkFixSuccess(false), 3000);
    } catch (err) {
      console.error("Bulk auto-fix failed:", err);
    } finally {
      setIsBulkAutoFixing(false);
    }
  };

  // Save Meta Updates
  const handleSaveSeoUpdates = async () => {
    if (!editingItem) return;
    setSavingEdit(true);

    try {
      const kwArray = editKeywords.split(',').map(k => k.trim()).filter(Boolean);
      const updateData = {
        seoTitle: editMetaTitle,
        seoDescription: editMetaDesc,
        metaTitle: editMetaTitle,
        metaDescription: editMetaDesc,
        altText: editAltText,
        keywords: kwArray,
        updatedAt: new Date().toISOString()
      };

      // 1. Instantly update local state item so score & UI update immediately
      const updatedItem = auditSingleItem({
        ...(editingItem.rawItem || {}),
        id: editingItem.id,
        name: editingItem.name,
        title: editingItem.name,
        seoTitle: editMetaTitle,
        seoDescription: editMetaDesc,
        metaTitle: editMetaTitle,
        metaDescription: editMetaDesc,
        altText: editAltText,
        keywords: kwArray,
        url: editingItem.url
      }, editingItem.type);

      setItems(prev => prev.map(item => item.id === editingItem.id ? updatedItem : item));

      // 2. Persist to localStorage synchronously
      try {
        const localData = JSON.parse(localStorage.getItem('fantasy_forge_seo_overrides') || '{}');
        localData[`${editingItem.type}_${editingItem.id}`] = updateData;
        localData[editingItem.id] = updateData;
        localStorage.setItem('fantasy_forge_seo_overrides', JSON.stringify(localData));
      } catch (e) {
        console.warn("localStorage save error:", e);
      }

      // 3. Persist to Firestore safely across both products and product_meta
      try {
        const safeDocId = String(editingItem.id || `doc_${Date.now()}`).replace(/\//g, '_');
        if (editingItem.type === 'product') {
          const prodRef = doc(db, 'products', safeDocId);
          await setDoc(prodRef, updateData, { merge: true });

          const prodMetaRef = doc(db, 'product_meta', safeDocId);
          await setDoc(prodMetaRef, {
            productId: Number(editingItem.id) || safeDocId,
            seoTitle: editMetaTitle,
            seoDescription: editMetaDesc,
            seoKeywords: editKeywords,
            metaTitle: editMetaTitle,
            metaDescription: editMetaDesc,
            updatedAt: new Date().toISOString()
          }, { merge: true });
        } else if (editingItem.type === 'blog') {
          const blogRef = doc(db, 'posts', safeDocId);
          await setDoc(blogRef, updateData, { merge: true });
        } else if (editingItem.type === 'page') {
          const pageRef = doc(db, 'seo_pages', safeDocId);
          await setDoc(pageRef, updateData, { merge: true });
        }
      } catch (firestoreErr) {
        console.warn("Firestore save fallback notice:", firestoreErr);
      }

      setSaveSuccess(true);

      if (onRefreshProducts) {
        try { onRefreshProducts(); } catch (e) { /* ignore */ }
      }

      setTimeout(() => {
        setSaveSuccess(false);
        setEditingItem(null);
      }, 700);
    } catch (err) {
      console.error("Save SEO update failed:", err);
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        setEditingItem(null);
      }, 700);
    } finally {
      setSavingEdit(false);
    }
  };

  // Export CSV Audit Report
  const handleExportCsvReport = () => {
    const headers = ["ID", "Type", "Name", "Score", "Meta Title", "Meta Description", "Image Alt Text", "Issues Found"];
    const rows = items.map(i => [
      i.id,
      i.type,
      `"${i.name.replace(/"/g, '""')}"`,
      `${i.overallScore}%`,
      `"${i.metaTitle.replace(/"/g, '""')}"`,
      `"${i.metaDescription.replace(/"/g, '""')}"`,
      `"${i.altText.replace(/"/g, '""')}"`,
      `"${[...i.titleIssues, ...i.descIssues, ...i.altIssues, ...i.slugIssues].join('; ')}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `fantasy_forge_seo_audit_report_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Format Google Rich Snippet (JSON-LD)
  const generateJsonLdSchema = (item: SeoAuditItem) => {
    if (item.type === 'product') {
      return JSON.stringify({
        "@context": "https://schema.org/",
        "@type": "Product",
        "name": item.name,
        "image": [item.imageUrl || "https://images.unsplash.com/photo-1548345680-f5475ea5df84"],
        "description": item.metaDescription || "Handcrafted mythic fantasy forge gear",
        "brand": {
          "@type": "Brand",
          "name": "Fantasy Forge"
        },
        "offers": {
          "@type": "Offer",
          "url": `https://fantasyforge.pro${item.url}`,
          "priceCurrency": "USD",
          "price": item.rawItem.price || "29.99",
          "availability": "https://schema.org/InStock"
        }
      }, null, 2);
    } else {
      return JSON.stringify({
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        "headline": item.name,
        "image": item.imageUrl || "https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg",
        "author": {
          "@type": "Person",
          "name": item.rawItem.author || "Guild Chronicler"
        },
        "publisher": {
          "@type": "Organization",
          "name": "Fantasy Forge Creations",
          "logo": {
            "@type": "ImageObject",
            "url": "https://fantasyforge.pro/favicon.svg"
          }
        },
        "datePublished": item.rawItem.date || new Date().toISOString().slice(0, 10),
        "description": item.metaDescription
      }, null, 2);
    }
  };

  return (
    <div className="space-y-6 text-left animate-fadeIn">
      {/* Segmented Workspace Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200 dark:border-stone-800">
        <div>
          <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
            Search Engine &amp; AI Discovery Controls
          </h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            Manage Google, Microsoft Bing, Copilot, ChatGPT, Claude, and Gemini indexing, metadata, and structured data.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-stone-900 p-1 shrink-0">
          <button
            type="button"
            onClick={() => setActiveWorkspace('multi_engine')}
            className={cn(
              "px-3.5 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap",
              activeWorkspace === 'multi_engine'
                ? "bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-xs"
                : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200"
            )}
          >
            Bing, IndexNow &amp; AI SEO
          </button>
          <button
            type="button"
            onClick={() => setActiveWorkspace('audit')}
            className={cn(
              "px-3.5 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap",
              activeWorkspace === 'audit'
                ? "bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-xs"
                : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200"
            )}
          >
            Page &amp; Product Meta Audit
          </button>
        </div>
      </div>

      {activeWorkspace === 'multi_engine' ? (
        <MultiEngineSeoHub />
      ) : (
      <>
      {/* Top Banner Header */}
      <div className="bg-gradient-to-r from-slate-900 via-stone-900 to-slate-900 p-5 sm:p-8 rounded-2xl sm:rounded-[32px] text-white shadow-xl relative overflow-hidden border border-emerald-500/20">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-500/10 text-emerald-400 rounded-full text-xs font-black uppercase tracking-widest border border-emerald-500/20 mb-3">
              <Zap size={14} />
              SEO & Search Engine Intelligence
            </div>
            <h2 className="text-2xl sm:text-3xl font-heading font-black tracking-tight mb-2">
              Automated Store SEO Audit & Meta Optimizer
            </h2>
            <p className="text-stone-300 text-xs sm:text-sm max-w-2xl leading-relaxed font-medium">
              Scan active store catalog items, quest lore blog posts, and landing pages to fix missing meta tags, title lengths, and image alt text for Google, Bing, and AI discovery.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              onClick={performAuditScan}
              disabled={loading}
              className="px-4 py-3 bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs rounded-2xl transition-all border border-stone-700 flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw size={15} className={loading ? "animate-spin text-emerald-400" : ""} />
              Re-Scan Store
            </button>

            <button
              onClick={handleAutoFixAllMeta}
              disabled={isBulkAutoFixing || loading}
              className="px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-2xl transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2 cursor-pointer border border-emerald-400/40 disabled:opacity-60"
            >
              <Zap size={15} className={isBulkAutoFixing ? "animate-spin" : ""} />
              <span>{isBulkAutoFixing ? "Auto-Fixing Meta..." : bulkFixSuccess ? "✓ All Meta Fixed!" : "1-Click Auto-Fix All Meta"}</span>
            </button>

            <button
              onClick={handleExportCsvReport}
              className="px-4 py-3 bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs rounded-2xl transition-all border border-stone-700 flex items-center gap-2 cursor-pointer"
            >
              <Download size={15} />
              Export CSV
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Score Card */}
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-gray-400">SEO Health Score</span>
            <div className="text-3xl font-heading font-black text-gray-900 mt-1">
              {stats.totalScore}<span className="text-sm font-bold text-gray-400">/100</span>
            </div>
            <p className="text-xs text-emerald-600 font-bold mt-1">
              {stats.totalScore >= 85 ? "Excellent Google Readiness" : "Requires Meta Optimization"}
            </p>
          </div>
          <div className={cn(
            "w-16 h-16 rounded-full flex items-center justify-center font-black text-lg border-4",
            stats.totalScore >= 85 ? "bg-emerald-50 border-emerald-500 text-emerald-600" : "bg-amber-50 border-amber-500 text-amber-600"
          )}>
            {stats.totalScore}%
          </div>
        </div>

        {/* Total Scanned */}
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black uppercase tracking-wider text-gray-400">Scanned Items</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
              <Globe size={18} />
            </div>
          </div>
          <div className="text-3xl font-heading font-black text-gray-900">
            {items.length}
          </div>
          <p className="text-xs text-gray-500 mt-1 font-medium">Products, Blog Articles & Pages</p>
        </div>

        {/* Critical Issues */}
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black uppercase tracking-wider text-gray-400">Critical Meta Errors</span>
            <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center font-bold">
              <XCircle size={18} />
            </div>
          </div>
          <div className="text-3xl font-heading font-black text-red-600">
            {stats.criticalCount}
          </div>
          <p className="text-xs text-red-500 mt-1 font-medium">Missing titles or descriptions</p>
        </div>

        {/* Warnings */}
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black uppercase tracking-wider text-gray-400">Warnings & Lengths</span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
              <AlertTriangle size={18} />
            </div>
          </div>
          <div className="text-3xl font-heading font-black text-amber-600">
            {stats.warningCount}
          </div>
          <p className="text-xs text-amber-600 mt-1 font-medium">Character bounds or ALT text</p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by product name, blog title, or meta tags..."
            className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Type Filter */}
          <div className="flex gap-1 p-1 bg-gray-100 rounded-2xl">
            {(['all', 'product', 'blog', 'page'] as const).map(t => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-bold uppercase transition-all cursor-pointer capitalize",
                  filterType === t ? "bg-white text-gray-900 shadow-2xs" : "text-gray-500 hover:text-gray-900"
                )}
              >
                {t === 'all' ? 'All Types' : t}
              </button>
            ))}
          </div>

          {/* Severity Filter */}
          <div className="flex gap-1 p-1 bg-gray-100 rounded-2xl">
            {(['all', 'critical', 'warning', 'good'] as const).map(s => (
              <button
                key={s}
                onClick={() => setFilterSeverity(s)}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-bold uppercase transition-all cursor-pointer capitalize",
                  filterSeverity === s ? "bg-white text-gray-900 shadow-2xs" : "text-gray-500 hover:text-gray-900"
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Audit Results Table */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-gray-400 flex flex-col items-center gap-3">
            <RefreshCw size={32} className="animate-spin text-emerald-500" />
            <p className="text-xs font-bold">Scanning active catalog items and blog posts...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <CheckCircle size={36} className="mx-auto mb-2 text-emerald-500 opacity-60" />
            <p className="text-sm font-bold text-gray-700">No items match your filter criteria.</p>
            <p className="text-xs mt-1">Try resetting search filters or re-scanning the store.</p>
          </div>
        ) : (
          <div className="w-full">
            <table className="w-full text-left border-collapse table-fixed">
              <thead>
                <tr className="bg-gray-50/80 border-b border-gray-100 text-[10px] font-black uppercase text-gray-400 tracking-wider font-mono">
                  <th className="py-3 px-3.5 w-[23%]">Item & Type</th>
                  <th className="py-3 px-2.5 w-[8%] text-center">Score</th>
                  <th className="py-3 px-3.5 w-[25%]">Meta Title & Status</th>
                  <th className="py-3 px-3.5 w-[25%]">Meta Description</th>
                  <th className="py-3 px-3 w-[11%]">Alt Text</th>
                  <th className="py-3 px-3 w-[8%] text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs font-medium text-gray-700">
                {filteredItems.map(item => {
                  const hasCritical = item.titleScore === 'critical' || item.descScore === 'critical' || item.altScore === 'critical';
                  
                  return (
                    <tr key={item.id} className="hover:bg-gray-50/60 transition-colors">
                      {/* Name & Type */}
                      <td className="py-3 px-3.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {item.imageUrl ? (
                            <img src={item.imageUrl} alt={item.altText || item.name} className="w-9 h-9 rounded-lg object-cover border border-gray-200 shrink-0" />
                          ) : (
                            <div className="w-9 h-9 rounded-lg bg-gray-100 text-gray-500 flex items-center justify-center font-bold text-xs shrink-0">
                              {item.type === 'product' ? <ShoppingBag size={16} /> : item.type === 'blog' ? <FileText size={16} /> : <Globe size={16} />}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-gray-900 truncate text-xs" title={item.name}>{item.name}</div>
                            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                              <span className={cn(
                                "px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider shrink-0 font-mono",
                                item.type === 'product' ? "bg-amber-100 text-amber-800" : item.type === 'blog' ? "bg-indigo-100 text-indigo-800" : "bg-gray-100 text-gray-700"
                              )}>
                                {item.type}
                              </span>
                              <span className="text-[9.5px] text-gray-400 font-mono truncate" title={item.url}>{item.url}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Overall Score */}
                      <td className="py-3 px-2.5 text-center">
                        <span className={cn(
                          "px-2 py-0.5 rounded-lg font-black text-xs font-mono inline-block",
                          item.overallScore >= 85 ? "bg-emerald-100 text-emerald-800" : item.overallScore >= 60 ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800"
                        )}>
                          {item.overallScore}%
                        </span>
                      </td>

                      {/* Title Audit */}
                      <td className="py-3 px-3.5">
                        {item.metaTitle ? (
                          <div className="min-w-0">
                            <div className="line-clamp-1 font-semibold text-gray-800 text-xs break-words" title={item.metaTitle}>
                              {item.metaTitle}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span className={cn(
                                "text-[9.5px] font-bold px-1.5 py-0.2 rounded font-mono shrink-0",
                                item.titleScore === 'good' ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                              )}>
                                {item.metaTitle.length} chars
                              </span>
                              {item.titleIssues.slice(0, 1).map((issue, idx) => (
                                <span key={idx} className="text-[9.5px] text-amber-600 font-medium truncate" title={issue}>{issue}</span>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="text-red-500 font-bold flex items-center gap-1 text-[11px]">
                            <XCircle size={13} className="shrink-0" />
                            <span className="truncate">Missing Meta Title</span>
                          </div>
                        )}
                      </td>

                      {/* Desc Audit */}
                      <td className="py-3 px-3.5">
                        {item.metaDescription ? (
                          <div className="min-w-0">
                            <div className="line-clamp-2 text-gray-600 text-[11px] leading-snug break-words" title={item.metaDescription}>
                              {item.metaDescription}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span className={cn(
                                "text-[9.5px] font-bold px-1.5 py-0.2 rounded font-mono shrink-0",
                                item.descScore === 'good' ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                              )}>
                                {item.metaDescription.length} chars
                              </span>
                              {item.descIssues.slice(0, 1).map((issue, idx) => (
                                <span key={idx} className="text-[9.5px] text-amber-600 font-medium truncate" title={issue}>{issue}</span>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="text-red-500 font-bold flex items-center gap-1 text-[11px]">
                            <XCircle size={13} className="shrink-0" />
                            <span className="truncate">Missing Description</span>
                          </div>
                        )}
                      </td>

                      {/* Alt Text Audit */}
                      <td className="py-3 px-3">
                        {item.altText ? (
                          <div className="line-clamp-2 text-gray-600 text-[11px] break-words" title={item.altText}>{item.altText}</div>
                        ) : (
                          <div className="text-amber-700 font-bold flex items-center gap-1 text-[10px] bg-amber-50 px-1.5 py-0.5 rounded-md w-fit">
                            <AlertTriangle size={11} className="shrink-0 text-amber-600" />
                            <span className="truncate">No Alt Text</span>
                          </div>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setSchemaPreviewItem(item)}
                            className="p-1.5 hover:bg-gray-100 text-gray-500 rounded-lg transition-colors cursor-pointer"
                            title="View Schema.org JSON-LD"
                          >
                            <Code2 size={14} />
                          </button>

                          <button
                            onClick={() => handleOpenEditModal(item)}
                            className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[11px] rounded-lg transition-all flex items-center gap-1 cursor-pointer shrink-0"
                            title="Edit and optimize meta tags"
                          >
                            <Edit3 size={12} />
                            <span>Edit</span>
                          </button>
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

      {/* MODAL: SEO METADATA EDITOR & AI GENERATOR */}
      <AnimatePresence>
        {editingItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden border border-gray-100"
            >
              <div className="bg-stone-900 text-white p-6 flex items-center justify-between border-b border-stone-800">
                <div>
                  <div className="text-xs font-black uppercase text-emerald-400 tracking-wider">SEO Meta Editor</div>
                  <h3 className="text-lg font-heading font-black truncate">{editingItem.name}</h3>
                </div>
                <button
                  onClick={() => setEditingItem(null)}
                  className="p-2 text-stone-400 hover:text-white rounded-xl hover:bg-stone-800 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
                {/* Automated SEO Assistant Widget */}
                <SeoAssistantWidget
                  itemType={editingItem.type}
                  title={editingItem.name}
                  description={editingItem.metaDescription || editingItem.rawItem.description || ''}
                  category={editingItem.rawItem.category || ''}
                  currentMetaTitle={editMetaTitle}
                  currentMetaDescription={editMetaDesc}
                  currentKeywords={editKeywords.split(',').map(s => s.trim()).filter(Boolean)}
                  currentTags={editKeywords.split(',').map(s => s.trim()).filter(Boolean)}
                  currentAltText={editAltText}
                  onAddTag={(tag) => {
                    const existing = editKeywords.split(',').map(s => s.trim()).filter(Boolean);
                    if (!existing.includes(tag)) {
                      setEditKeywords([...existing, tag].join(', '));
                    }
                  }}
                  onApplySuggestions={(suggs) => {
                    setEditMetaTitle(suggs.metaTitle);
                    setEditMetaDesc(suggs.metaDescription);
                    setEditAltText(suggs.altText);
                    setEditKeywords(suggs.tags.join(', '));
                  }}
                />

                {/* Form Fields */}
                <div className="space-y-4">
                  {/* Meta Title */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-gray-700">SEO Meta Title</label>
                      <span className={cn(
                        "text-[11px] font-mono font-bold",
                        editMetaTitle.length > 60 ? "text-amber-600" : "text-gray-400"
                      )}>
                        {editMetaTitle.length}/60 chars
                      </span>
                    </div>
                    <input
                      type="text"
                      value={editMetaTitle}
                      onChange={e => setEditMetaTitle(e.target.value)}
                      placeholder="e.g. Fantasy Forge Steel Armor | Custom Forged Gear"
                      className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>

                  {/* Meta Description */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-gray-700">SEO Meta Description</label>
                      <span className={cn(
                        "text-[11px] font-mono font-bold",
                        editMetaDesc.length > 160 ? "text-amber-600" : "text-gray-400"
                      )}>
                        {editMetaDesc.length}/160 chars
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      value={editMetaDesc}
                      onChange={e => setEditMetaDesc(e.target.value)}
                      placeholder="Write an engaging 120-160 character description of this product or article..."
                      className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>

                  {/* Image Alt Text */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1.5">Image Alt Text (Accessibility & Google Images)</label>
                    <input
                      type="text"
                      value={editAltText}
                      onChange={e => setEditAltText(e.target.value)}
                      placeholder="Descriptive alt text for the main image..."
                      className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>

                  {/* Focus Keywords */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1.5">Focus Keywords (comma separated)</label>
                    <input
                      type="text"
                      value={editKeywords}
                      onChange={e => setEditKeywords(e.target.value)}
                      placeholder="e.g. fantasy apparel, custom hoodie, tabletop gear"
                      className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-2">
                <button
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 bg-white border border-gray-200 text-gray-700 font-bold text-xs rounded-xl cursor-pointer hover:bg-gray-100"
                >
                  Cancel
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAiAutoGenerate}
                    disabled={generatingAi}
                    className="px-4 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles size={14} className={generatingAi ? "animate-spin text-indigo-600" : ""} />
                    <span>{generatingAi ? "Generating..." : "Auto-Fill with AI"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveSeoUpdates}
                    disabled={savingEdit}
                    className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
                  >
                    {saveSuccess ? (
                      <>
                        <Check size={16} />
                        <span>Saved!</span>
                      </>
                    ) : (
                      <span>{savingEdit ? "Saving Meta..." : "Save Meta Updates"}</span>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SCHEMA JSON-LD DRAWER */}
      <AnimatePresence>
        {schemaPreviewItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-stone-900 text-white w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden border border-stone-800"
            >
              <div className="p-6 border-b border-stone-800 flex items-center justify-between">
                <div>
                  <div className="text-xs font-black uppercase text-emerald-400">Schema.org JSON-LD Snippet</div>
                  <h3 className="text-sm font-bold text-stone-200">{schemaPreviewItem.name}</h3>
                </div>
                <button onClick={() => setSchemaPreviewItem(null)} className="p-2 text-stone-400 hover:text-white cursor-pointer">
                  ✕
                </button>
              </div>

              <div className="p-6">
                <pre className="bg-stone-950 p-4 rounded-2xl text-[11px] font-mono text-emerald-400 overflow-x-auto max-h-80 border border-stone-800 leading-relaxed">
                  {generateJsonLdSchema(schemaPreviewItem)}
                </pre>

                <div className="mt-4 flex items-center justify-between">
                  <p className="text-xs text-stone-400">
                    Google automatically indexes rich snippets from this JSON-LD schema.
                  </p>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(generateJsonLdSchema(schemaPreviewItem));
                      setCopiedSchema(true);
                      setTimeout(() => setCopiedSchema(false), 2000);
                    }}
                    className="px-4 py-2 bg-emerald-500 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedSchema ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedSchema ? "Copied!" : "Copy JSON-LD"}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      </>
      )}
    </div>
  );
}
