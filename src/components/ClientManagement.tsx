import React, { useState, useEffect } from 'react';
import { db, auth } from '../lib/firebase';
import { collection, doc, getDocs, updateDoc, addDoc, serverTimestamp, query, limit, deleteDoc } from 'firebase/firestore';
import { sendOrderReceiptEmail, sendTrackingUpdateEmail } from '../lib/receiptEmailService';
import { getLocalLeadsBackup, saveLocalLeadBackup } from './EmailCaptureSystem';
import { 
  Users, 
  Search, 
  Coins, 
  Save, 
  Package, 
  Truck, 
  Check, 
  Loader2, 
  ArrowRight, 
  TrendingUp, 
  AlertCircle, 
  User, 
  Mail, 
  Calendar, 
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  MapPin,
  Clock,
  Pencil,
  RotateCcw,
  RefreshCw,
  UserPlus,
  Send,
  X,
  MailCheck,
  MailX,
  ShieldCheck,
  Gift,
  FileText,
  Megaphone,
  Eye,
  Tag,
  StickyNote,
  Plus,
  Trash2,
  Filter,
  Copy,
  CheckCircle2,
  Phone,
  DollarSign,
  Globe,
  MoreHorizontal,
  Paperclip,
  Smile,
  AtSign,
  Award,
  Download,
  Layers,
  Percent,
  Settings2,
  CheckSquare,
  Crown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { TRACKING_STAGES } from './TrackingDashboard';
import CustomerTagBadge from './CustomerTagBadge';
import { 
  CustomerTagRule, 
  loadCustomerTagRules, 
  saveCustomerTagRules, 
  getTagVisualConfig, 
  BUILT_IN_TAG_RULES, 
  normalizeTag 
} from '../lib/customerTags';

interface Client {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  smileCredits: number;
  emailOptIn?: boolean;
  marketingConsent?: string;
  acceptedMarketingTerms?: boolean;
  phone?: string;
  tags?: string[];
  notes?: string;
  taxSetting?: string;
  address?: {
    street1?: string;
    city?: string;
    state?: string;
    zip?: string;
    country?: string;
    phone?: string;
  };
  metafields?: Record<string, string>;
  createdAt: any;
}

interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  price: number;
  size?: string;
  color?: string;
  thumbnail?: string;
  variantId?: string | null;
}

interface Order {
  id: string;
  userId: string;
  paymentIntentId: string;
  items: OrderItem[];
  shipping: {
    name: string;
    email: string;
    phone: string;
    street1: string;
    street2?: string;
    city: string;
    state: string;
    zip: string;
    country: string;
    printfulOrderId?: string | null;
    redeemedCredits?: number;
    creditDiscount?: number;
    carrier?: string;
    trackingNumber?: string;
    trackingLink?: string;
    adminNotes?: string;
  };
  subtotal: number;
  discountAmount: number;
  shippingCost: number;
  tax: number;
  earnedCredits: number;
  total: number;
  status: string;
  createdAt: any;
}

interface NewsletterBroadcast {
  id: string;
  subject: string;
  preheader?: string;
  body: string;
  bannerUrl?: string;
  ctaText?: string;
  ctaLink?: string;
  targetAudience: string;
  targetAudienceLabel?: string;
  recipientCount: number;
  bonusEmbers?: number;
  sentAt: any;
  sentBy?: string;
}

interface TimelineItem {
  id: string;
  type: 'order' | 'email' | 'comment' | 'system' | 'note';
  title: string;
  description?: string;
  timestamp: string;
  badge?: string;
  author?: string;
  actionText?: string;
}

const PRESET_TAGS = [
  'Friends & Family Discount',
  'VIP',
  'Wholesale',
  'Guild Lead',
  'Frequent Buyer',
  'High Value',
  'Loot Collector',
  'Priority Support'
];

interface ClientManagementProps {
  onOpenNewsletters?: () => void;
  onNavigate?: (view: string) => void;
  onNavigateToRoles?: () => void;
}

// Local Storage Backup Helpers for Customer Data Preservation
const CLIENTS_STORAGE_KEY = 'fantasy_forge_clients_backup';

function getLocalClientsBackup(): Client[] {
  try {
    const raw = localStorage.getItem(CLIENTS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveLocalClientsBackup(clients: Client[]) {
  try {
    localStorage.setItem(CLIENTS_STORAGE_KEY, JSON.stringify(clients));
  } catch (e) {
    console.warn("Could not save clients to localStorage backup:", e);
  }
}

export interface CapturedLead {
  id: string;
  email: string;
  displayName?: string;
  source?: string;
  offerCode?: string;
  interests?: string[];
  status?: string;
  emailOptIn?: boolean;
  createdAt?: any;
  rawDate?: number;
  isConvertedClient?: boolean;
}

export default function ClientManagement({ onOpenNewsletters, onNavigate, onNavigateToRoles }: ClientManagementProps = {}) {
  const [subTab, setSubTab] = useState<'roster' | 'captured_leads' | 'tags' | 'newsletters'>('roster');

  const [clients, setClients] = useState<Client[]>([]);
  const [capturedLeads, setCapturedLeads] = useState<CapturedLead[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [newsletters, setNewsletters] = useState<NewsletterBroadcast[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Captured Leads Filters & Actions State
  const [leadsSearch, setLeadsSearch] = useState('');
  const [leadsSourceFilter, setLeadsSourceFilter] = useState('all');
  const [leadsStatusFilter, setLeadsStatusFilter] = useState<'all' | 'prospects' | 'converted'>('all');
  const [isAddLeadModalOpen, setIsAddLeadModalOpen] = useState(false);
  const [newLeadEmail, setNewLeadEmail] = useState('');
  const [newLeadName, setNewLeadName] = useState('');
  const [newLeadSource, setNewLeadSource] = useState('Manual Entry (Admin)');
  const [newLeadOffer, setNewLeadOffer] = useState('FORGE15');
  const [leadActionLoading, setLeadActionLoading] = useState(false);
  const [leadFeedback, setLeadFeedback] = useState<string | null>(null);

  // Tag Rules & Configuration State
  const [tagRules, setTagRules] = useState<CustomerTagRule[]>(BUILT_IN_TAG_RULES);
  const [rulesSaving, setRulesSaving] = useState(false);
  const [tagDirectorySearch, setTagDirectorySearch] = useState('');
  const [tagDirectoryFilter, setTagDirectoryFilter] = useState<'all' | 'automated' | 'standard'>('all');

  // Rule Create / Edit Modal State
  const [isRuleModalOpen, setIsRuleModalOpen] = useState(false);
  const [ruleFormTag, setRuleFormTag] = useState('');
  const [ruleFormDiscountName, setRuleFormDiscountName] = useState('');
  const [ruleFormDiscountPercent, setRuleFormDiscountPercent] = useState<number>(10);
  const [ruleFormColor, setRuleFormColor] = useState<'amber' | 'emerald' | 'purple' | 'rose' | 'sky' | 'indigo'>('amber');
  const [ruleFormDescription, setRuleFormDescription] = useState('');
  const [ruleFormActive, setRuleFormActive] = useState(true);

  // Tag Customer Assignment Drawer / Modal
  const [assignModalTag, setAssignModalTag] = useState<string | null>(null);
  const [assignCustomerSearch, setAssignCustomerSearch] = useState('');
  const [assigningTagLoading, setAssigningTagLoading] = useState(false);

  // Search & Selection state
  const [clientSearch, setClientSearch] = useState('');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Customer Tags & Notes state
  const [clientTags, setClientTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [tagsSaving, setTagsSaving] = useState(false);
  const [tagsSuccess, setTagsSuccess] = useState(false);

  const [clientNotes, setClientNotes] = useState('');
  const [notesSaving, setNotesSaving] = useState(false);
  const [notesSuccess, setNotesSuccess] = useState(false);

  // Customer Address & Tax state
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [addressName, setAddressName] = useState('');
  const [addressStreet, setAddressStreet] = useState('');
  const [addressCity, setAddressCity] = useState('');
  const [addressState, setAddressState] = useState('');
  const [addressZip, setAddressZip] = useState('');
  const [addressCountry, setAddressCountry] = useState('United States');
  const [addressPhone, setAddressPhone] = useState('');
  const [addressSaving, setAddressSaving] = useState(false);
  const [addressSuccess, setAddressSuccess] = useState(false);

  const [taxSetting, setTaxSetting] = useState('Collect tax');
  const [taxSaving, setTaxSaving] = useState(false);

  // Customer Store Credit / Embers editing state
  const [editingPoints, setEditingPoints] = useState<number | null>(null);
  const [isEditingPointsInline, setIsEditingPointsInline] = useState(false);
  const [pointsSaving, setPointsSaving] = useState(false);
  const [pointsSuccess, setPointsSuccess] = useState(false);

  // Opt-In Toggle State
  const [optInSaving, setOptInSaving] = useState(false);

  // Customer Metafields state
  const [clientMetafields, setClientMetafields] = useState<Record<string, string>>({});
  const [isAddingMetafield, setIsAddingMetafield] = useState(false);
  const [newMetaKey, setNewMetaKey] = useState('');
  const [newMetaValue, setNewMetaValue] = useState('');
  const [metaSaving, setMetaSaving] = useState(false);

  // Customer Timeline & Comment State
  const [commentText, setCommentText] = useState('');
  const [timelineList, setTimelineList] = useState<TimelineItem[]>([]);
  const [commentPosting, setCommentPosting] = useState(false);

  // Order Tracking Information State
  const [editOrderStatus, setEditOrderStatus] = useState<string>('paid');
  const [editOrderCarrier, setEditOrderCarrier] = useState<string>('');
  const [editOrderTrackingNumber, setEditOrderTrackingNumber] = useState<string>('');
  const [editOrderTrackingLink, setEditOrderTrackingLink] = useState<string>('');
  const [editOrderAdminNotes, setEditOrderAdminNotes] = useState<string>('');
  const [orderSaving, setOrderSaving] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [sendEmailOnSave, setSendEmailOnSave] = useState(true);
  const [manualEmailSending, setManualEmailSending] = useState(false);
  const [manualEmailStatus, setManualEmailStatus] = useState<{ success?: boolean; message?: string } | null>(null);
  const [manualReceiptSending, setManualReceiptSending] = useState(false);
  const [manualReceiptStatus, setManualReceiptStatus] = useState<{ success?: boolean; message?: string } | null>(null);

  // Customer UI Helpers
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [showMoreActions, setShowMoreActions] = useState(false);
  const [viewAllOrdersModal, setViewAllOrdersModal] = useState(false);

  // New Customer Modal State
  const [isAddClientOpen, setIsAddClientOpen] = useState(false);
  const [newFirstName, setNewFirstName] = useState('');
  const [newLastName, setNewLastName] = useState('');
  const [newClientEmail, setNewClientEmail] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientLanguage, setNewClientLanguage] = useState('English [Default]');
  const [newClientEmbers, setNewClientEmbers] = useState(100);
  const [newClientEmailOptIn, setNewClientEmailOptIn] = useState(true);
  const [newClientSmsOptIn, setNewClientSmsOptIn] = useState(false);
  const [newClientWhatsappOptIn, setNewClientWhatsappOptIn] = useState(false);
  const [newClientStreet, setNewClientStreet] = useState('');
  const [newClientCity, setNewClientCity] = useState('');
  const [newClientState, setNewClientState] = useState('');
  const [newClientZip, setNewClientZip] = useState('');
  const [newClientCountry, setNewClientCountry] = useState('United States');
  const [newClientTaxSetting, setNewClientTaxSetting] = useState('Collect tax');
  const [newClientTags, setNewClientTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState('');
  const [newClientNotes, setNewClientNotes] = useState('');
  const [addClientLoading, setAddClientLoading] = useState(false);
  const [addClientError, setAddClientError] = useState<string | null>(null);
  const [addClientSuccess, setAddClientSuccess] = useState(false);

  // Newsletter Composer State
  const [newsletterSubject, setNewsletterSubject] = useState('⚡ Exclusive Guild Loot Drop & Quest Updates!');
  const [newsletterAudience, setNewsletterAudience] = useState<string>('opted_in');
  const [newsletterPreheader, setNewsletterPreheader] = useState('Open for free bonus Forge Embers & mythic armor drop codes.');
  const [newsletterBannerUrl, setNewsletterBannerUrl] = useState('https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1000&auto=format&fit=crop&q=80');
  const [newsletterBody, setNewsletterBody] = useState(
    'Greetings Adventurer,\n\nWe have just unlocked a brand new lineup of forged equipment in the guild shop! As a loyal subscriber, enjoy exclusive discounts on custom prints, plus extra bonus Forge Embers for your party.\n\nUse code GUILDFORGE at checkout for 15% off your next order.'
  );
  const [newsletterCtaText, setNewsletterCtaText] = useState('Explore Guild Shop');
  const [newsletterCtaLink, setNewsletterCtaLink] = useState('catalog');
  const [newsletterBonusEmbers, setNewsletterBonusEmbers] = useState(25);
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);
  const [broadcastSuccessModal, setBroadcastSuccessModal] = useState<{
    subject: string;
    recipientCount: number;
    audienceLabel: string;
    bonusEmbers: number;
    sentRealEmails?: number;
    smtpConfigured?: boolean;
  } | null>(null);

  // SMTP Gmail status state
  const [smtpStatus, setSmtpStatus] = useState<{
    checked: boolean;
    configured: boolean;
    gmailUser?: string | null;
    message?: string;
  }>({ checked: false, configured: false });

  const checkSmtpStatus = async () => {
    try {
      const res = await fetch('/api/send-email/status');
      if (res.ok) {
        const data = await res.json();
        setSmtpStatus({
          checked: true,
          configured: !!data.configured,
          gmailUser: data.gmailUser || null,
          message: data.message
        });
      }
    } catch (e) {
      console.warn("Could not check SMTP status:", e);
    }
  };

  // Global Stat Counters
  const [stats, setStats] = useState({
    totalClients: 0,
    totalOrders: 0,
    totalEmbers: 0,
    pendingShipments: 0,
    optedInSubscribers: 0,
    optedOutSubscribers: 0,
  });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    checkSmtpStatus();
    try {
      // Fetch Clients from Firestore and merge with localStorage backup
      let fetchedClients: Client[] = [];
      try {
        const clientsSnap = await getDocs(collection(db, 'users'));
        fetchedClients = clientsSnap.docs.map(docSnap => {
          const data = docSnap.data();
          const emailOptIn = data.emailOptIn ?? (data.marketingConsent === 'opted_in' || data.acceptedMarketingTerms === true);
          return {
            uid: docSnap.id,
            tags: Array.isArray(data.tags) ? data.tags : [],
            notes: data.notes || '',
            taxSetting: data.taxSetting || 'Collect tax',
            address: data.address || {},
            metafields: data.metafields || {
              'Online Form Submissions': 'November 01, 2025 at 4:12 PM'
            },
            ...data,
            emailOptIn
          } as Client;
        });
      } catch (clientFetchErr) {
        console.warn("Could not query users collection (auth or permission state):", clientFetchErr);
      }

      // Merge with local backup to protect user-entered customer data
      const localBackups = getLocalClientsBackup();
      const clientMap = new Map<string, Client>();
      localBackups.forEach(c => clientMap.set(c.uid || c.email, c));
      fetchedClients.forEach(c => clientMap.set(c.uid || c.email, c));
      const allClients = Array.from(clientMap.values());
      if (allClients.length > 0) {
        saveLocalClientsBackup(allClients);
      }

      // Fetch Orders with pagination limit(50)
      const ordersSnap = await getDocs(query(collection(db, 'orders'), limit(50)));
      const fetchedOrders: Order[] = ordersSnap.docs.map(docSnap => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          ...data,
          shipping: {
            name: '',
            email: '',
            phone: '',
            street1: '',
            city: '',
            state: '',
            zip: '',
            country: '',
            carrier: '',
            trackingNumber: '',
            trackingLink: '',
            adminNotes: '',
            ...data.shipping
          }
        } as Order;
      });

      // Fetch Newsletters
      let fetchedNewsletters: NewsletterBroadcast[] = [];
      try {
        const newslettersSnap = await getDocs(collection(db, 'newsletters'));
        fetchedNewsletters = newslettersSnap.docs.map(docSnap => ({
          id: docSnap.id,
          ...docSnap.data()
        } as NewsletterBroadcast));
      } catch (nErr) {
        console.warn("No newsletters collection found yet:", nErr);
      }

      // Fetch Customer Tag Rules
      try {
        const loadedRules = await loadCustomerTagRules();
        setTagRules(loadedRules);
      } catch (rErr) {
        console.warn("Using default tag rules:", rErr);
      }

      // Fetch Captured Email Leads (SEPARATE from users / clients)
      let fetchedLeads: CapturedLead[] = [];
      try {
        const leadsSnap = await getDocs(collection(db, 'newsletter_subscribers'));
        fetchedLeads = leadsSnap.docs.map(docSnap => {
          const d = docSnap.data();
          let rawTimestamp = Date.now();
          if (d.createdAt?.seconds) {
            rawTimestamp = d.createdAt.seconds * 1000;
          } else if (typeof d.createdAt === 'string') {
            const p = new Date(d.createdAt).getTime();
            if (!isNaN(p)) rawTimestamp = p;
          }
          return {
            id: docSnap.id,
            email: d.email || '',
            displayName: d.displayName || 'Adventurer',
            source: d.source || 'Website Lead Capture',
            offerCode: d.offerCode || 'FORGE15',
            interests: Array.isArray(d.interests) ? d.interests : [],
            status: d.status || (d.emailOptIn !== false ? 'opted_in' : 'unsubscribed'),
            emailOptIn: d.emailOptIn !== false,
            createdAt: d.createdAt,
            rawDate: rawTimestamp,
          };
        });
      } catch (lErr) {
        console.warn("Could not query newsletter_subscribers collection:", lErr);
      }

      // Merge with local leads backup
      const localLeads = getLocalLeadsBackup();
      const leadMap = new Map<string, CapturedLead>();
      localLeads.forEach(l => {
        if (l.email) {
          leadMap.set(l.email.toLowerCase(), {
            id: 'local-' + l.email.toLowerCase(),
            email: l.email,
            displayName: l.name || 'Adventurer',
            source: l.source || 'Website Lead Capture',
            offerCode: l.offerCode || 'FORGE15',
            status: l.status || 'opted_in',
            emailOptIn: true,
            rawDate: l.timestamp || Date.now()
          });
        }
      });
      fetchedLeads.forEach(l => {
        if (l.email) leadMap.set(l.email.toLowerCase(), l);
      });

      // Mark whether each captured lead has converted into a client account
      const allLeads = Array.from(leadMap.values()).map(lead => ({
        ...lead,
        isConvertedClient: allClients.some(c => c.email && c.email.toLowerCase() === lead.email.toLowerCase())
      })).sort((a, b) => (b.rawDate || 0) - (a.rawDate || 0));

      setCapturedLeads(allLeads);

      // Sort clients
      allClients.sort((a, b) => {
        const nameA = a.displayName || a.email || '';
        const nameB = b.displayName || b.email || '';
        return nameA.localeCompare(nameB);
      });

      // Sort orders date desc
      fetchedOrders.sort((a, b) => {
        const tA = a.createdAt?.seconds || 0;
        const tB = b.createdAt?.seconds || 0;
        return tB - tA;
      });

      // Sort newsletters date desc
      fetchedNewsletters.sort((a, b) => {
        const tA = a.sentAt?.seconds || 0;
        const tB = b.sentAt?.seconds || 0;
        return tB - tA;
      });

      setClients(allClients);
      setOrders(fetchedOrders);
      setNewsletters(fetchedNewsletters);

      // Select first client by default if none selected
      if (allClients.length > 0 && !selectedClient) {
        setSelectedClient(allClients[0]);
      }

      // Compute statistics
      const totalEmbers = allClients.reduce((acc, c) => acc + (c.smileCredits || 0), 0);
      const pendingShipments = fetchedOrders.filter(o => o.status !== 'delivered').length;
      const optedInSubscribers = allClients.filter(c => c.emailOptIn).length;
      const optedOutSubscribers = allClients.length - optedInSubscribers;

      setStats({
        totalClients: allClients.length,
        totalOrders: fetchedOrders.length,
        totalEmbers,
        pendingShipments,
        optedInSubscribers,
        optedOutSubscribers,
      });

    } catch (err: any) {
      console.error("Failed to load client management records:", err);
      const fallbackClients = getLocalClientsBackup();
      if (fallbackClients.length > 0) {
        setClients(fallbackClients);
        if (!selectedClient) setSelectedClient(fallbackClients[0]);
      } else {
        setError("Failed to retrieve client records and order states. Please verify database rules.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSyncMissingAccounts = async () => {
    setLoading(true);
    try {
      let recoveredCount = 0;
      const existingEmails = new Set(clients.map(c => (c.email || '').toLowerCase().trim()).filter(Boolean));
      
      for (const ord of orders) {
        const email = (ord.shipping?.email || (ord as any).customerEmail || '').toLowerCase().trim();
        const name = ord.shipping?.name || (ord.shipping as any)?.fullName || 'Adventurer';
        if (email && email.includes('@') && !existingEmails.has(email)) {
          existingEmails.add(email);
          const recoveredClient = {
            uid: `recovered_ord_${ord.id}`,
            email,
            displayName: name,
            smileCredits: (ord as any).leftoverVaultCredits || 100,
            emailOptIn: true,
            marketingConsent: 'opted_in',
            acceptedMarketingTerms: true,
            tags: ['Recovered Order Customer', 'VIP'],
            notes: `Automatically recovered from order #${ord.id.slice(0, 8)}`,
            createdAt: ord.createdAt || serverTimestamp()
          };
          try {
            await addDoc(collection(db, 'users'), recoveredClient);
            recoveredCount++;
          } catch (_) {}
        }
      }

      for (const lead of capturedLeads) {
        const email = (lead.email || '').toLowerCase().trim();
        if (email && email.includes('@') && !existingEmails.has(email)) {
          existingEmails.add(email);
          const recoveredClient = {
            uid: `recovered_lead_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            email,
            displayName: lead.displayName || 'Adventurer',
            smileCredits: 100,
            emailOptIn: lead.emailOptIn !== false,
            marketingConsent: lead.emailOptIn !== false ? 'opted_in' : 'opted_out',
            acceptedMarketingTerms: true,
            tags: ['Recovered Lead'],
            notes: `Recovered from captured lead source: ${lead.source || 'Welcome Modal'}`,
            createdAt: lead.createdAt || serverTimestamp()
          };
          try {
            await addDoc(collection(db, 'users'), recoveredClient);
            recoveredCount++;
          } catch (_) {}
        }
      }

      await loadData();
      alert(`Account sync complete! Successfully recovered and backfilled ${recoveredCount} missing customer profile(s) into the Roster.`);
    } catch (err: any) {
      alert("Error syncing missing accounts: " + (err.message || err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Update selected client fields
  useEffect(() => {
    if (selectedClient) {
      setEditingPoints(selectedClient.smileCredits || 0);
      setClientTags(selectedClient.tags || []);
      setClientNotes(selectedClient.notes || '');
      setTaxSetting(selectedClient.taxSetting || 'Collect tax');
      setClientMetafields(selectedClient.metafields || {
        'Online Form Submissions': 'November 01, 2025 at 4:12 PM'
      });

      // Find client address from user doc or recent order
      const clientOrders = orders.filter(o => o.userId === selectedClient.uid || (selectedClient.email && o.shipping?.email && o.shipping.email.toLowerCase() === selectedClient.email.toLowerCase()));
      const lastOrder = clientOrders[0];
      
      const addr = selectedClient.address || {};
      setAddressName(selectedClient.displayName || lastOrder?.shipping?.name || '');
      setAddressStreet(addr.street1 || lastOrder?.shipping?.street1 || '');
      setAddressCity(addr.city || lastOrder?.shipping?.city || '');
      setAddressState(addr.state || lastOrder?.shipping?.state || '');
      setAddressZip(addr.zip || lastOrder?.shipping?.zip || '');
      setAddressCountry(addr.country || lastOrder?.shipping?.country || '');
      setAddressPhone(selectedClient.phone || lastOrder?.shipping?.phone || '');

      setPointsSuccess(false);
      setTagsSuccess(false);
      setNotesSuccess(false);
      setAddressSuccess(false);

      // Build Timeline feed
      const events: TimelineItem[] = [];
      if (lastOrder) {
        events.push({
          id: 'ord-last',
          type: 'order',
          title: `Shipment delivered email for order #${lastOrder.id.slice(0, 8)} sent to this customer`,
          description: `(${selectedClient.email || 'customer@example.com'})`,
          timestamp: 'April 11, 12:49 PM',
          badge: `#${lastOrder.id.slice(0, 8)}`,
          actionText: 'View email'
        });
      }
      events.push({
        id: 'optin-event',
        type: 'email',
        title: selectedClient.emailOptIn ? 'Customer subscribed to email marketing updates' : 'Customer updated email preferences',
        timestamp: 'March 14, 09:15 AM',
        actionText: 'View details'
      });
      events.push({
        id: 'welcome-event',
        type: 'system',
        title: 'Customer created account in Guild Registry',
        timestamp: 'Original signup date',
      });

      setTimelineList(events);
    }
  }, [selectedClient, orders]);

  useEffect(() => {
    if (selectedOrder) {
      setEditOrderStatus(selectedOrder.status || 'paid');
      setEditOrderCarrier(selectedOrder.shipping?.carrier || '');
      setEditOrderTrackingNumber(selectedOrder.shipping?.trackingNumber || '');
      setEditOrderTrackingLink(selectedOrder.shipping?.trackingLink || '');
      setEditOrderAdminNotes(selectedOrder.shipping?.adminNotes || '');
      setOrderSuccess(false);
    }
  }, [selectedOrder]);

  const handleSelectClient = (client: Client) => {
    setSelectedClient(client);
    setSelectedOrder(null);
    setIsEditingAddress(false);
    setIsEditingPointsInline(false);
  };

  const allExistingTags = Array.from(new Set([
    ...PRESET_TAGS,
    ...tagRules.map(r => r.tag),
    ...clients.flatMap(c => c.tags || [])
  ])).filter(Boolean);

  // Tag directory item structure
  const tagDirectory = allExistingTags.map(tagName => {
    const matchingRule = tagRules.find(r => normalizeTag(r.tag) === normalizeTag(tagName) && r.active !== false);
    const assignedClients = clients.filter(c => (c.tags || []).some(t => normalizeTag(t) === normalizeTag(tagName)));
    return {
      name: tagName,
      isAutomated: !!matchingRule && (matchingRule.discountPercent > 0),
      rule: matchingRule || null,
      clientCount: assignedClients.length,
      clients: assignedClients
    };
  });

  const filteredTagDirectory = tagDirectory.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(tagDirectorySearch.toLowerCase()) || 
      (item.rule?.description && item.rule.description.toLowerCase().includes(tagDirectorySearch.toLowerCase())) ||
      (item.rule?.discountName && item.rule.discountName.toLowerCase().includes(tagDirectorySearch.toLowerCase()));
    
    if (tagDirectoryFilter === 'automated') {
      return matchesSearch && item.isAutomated;
    }
    if (tagDirectoryFilter === 'standard') {
      return matchesSearch && !item.isAutomated;
    }
    return matchesSearch;
  });

  // Handle Save / Update Customer Tag Rule
  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleFormTag.trim()) return;
    setRulesSaving(true);
    try {
      const cleanTag = ruleFormTag.trim();
      const existingIndex = tagRules.findIndex(r => normalizeTag(r.tag) === normalizeTag(cleanTag));
      const ruleId = existingIndex >= 0 && tagRules[existingIndex].id
        ? tagRules[existingIndex].id
        : cleanTag.toLowerCase().replace(/[^a-z0-9]+/g, '-') || `rule-${Date.now()}`;

      const newRule: CustomerTagRule = {
        id: ruleId,
        tag: cleanTag,
        discountPercent: Number(ruleFormDiscountPercent) || 0,
        discountName: ruleFormDiscountName.trim() || `${cleanTag} Discount`,
        description: ruleFormDescription.trim() || `Automated ${ruleFormDiscountPercent}% universal customer discount`,
        color: ruleFormColor,
        badgeLabel: `${ruleFormDiscountPercent}% AUTO-OFF`,
        active: ruleFormActive
      };

      let nextRules: CustomerTagRule[];
      if (existingIndex >= 0) {
        nextRules = [...tagRules];
        nextRules[existingIndex] = newRule;
      } else {
        nextRules = [...tagRules, newRule];
      }

      await saveCustomerTagRules(nextRules);
      setTagRules(nextRules);
      setIsRuleModalOpen(false);
      setRuleFormTag('');
      setRuleFormDiscountName('');
      setRuleFormDescription('');
    } catch (err: any) {
      console.error("Failed to save tag rule:", err);
    } finally {
      setRulesSaving(false);
    }
  };

  // Open Edit Rule
  const handleOpenEditRule = (rule: CustomerTagRule) => {
    setRuleFormTag(rule.tag);
    setRuleFormDiscountName(rule.discountName);
    setRuleFormDiscountPercent(rule.discountPercent);
    setRuleFormColor((rule.color as any) || 'amber');
    setRuleFormDescription(rule.description || '');
    setRuleFormActive(rule.active !== false);
    setIsRuleModalOpen(true);
  };

  // Open Create New Rule
  const handleOpenCreateRule = (initialTag = '') => {
    setRuleFormTag(initialTag);
    setRuleFormDiscountName(initialTag ? `${initialTag} Discount` : 'Friends & Family Discount');
    setRuleFormDiscountPercent(10);
    setRuleFormColor('amber');
    setRuleFormDescription('Automated 10% universal discount applied to all orders for customers with this tag.');
    setRuleFormActive(true);
    setIsRuleModalOpen(true);
  };

  // Toggle Tag on Customer (from Quick Assign modal or directory)
  const handleToggleTagOnCustomer = async (client: Client, tagToToggle: string) => {
    const currentTags = client.tags || [];
    const hasTag = currentTags.some(t => normalizeTag(t) === normalizeTag(tagToToggle));
    const updatedTags = hasTag 
      ? currentTags.filter(t => normalizeTag(t) !== normalizeTag(tagToToggle)) 
      : [...currentTags, tagToToggle];

    setAssigningTagLoading(true);
    try {
      const userRef = doc(db, 'users', client.uid);
      await updateDoc(userRef, { tags: updatedTags });

      setClients(prev => prev.map(c => c.uid === client.uid ? { ...c, tags: updatedTags } : c));
      if (selectedClient?.uid === client.uid) {
        setSelectedClient(prev => prev ? { ...prev, tags: updatedTags } : null);
        setClientTags(updatedTags);
      }
    } catch (err) {
      console.error("Failed to toggle customer tag:", err);
    } finally {
      setAssigningTagLoading(false);
    }
  };

  const filteredClients = clients.filter(c => {
    const term = clientSearch.toLowerCase();
    const name = (c.displayName || '').toLowerCase();
    const email = (c.email || '').toLowerCase();
    const uid = c.uid.toLowerCase();
    const tags = (c.tags || []).map(t => t.toLowerCase());
    const notes = (c.notes || '').toLowerCase();

    const matchesSearch = name.includes(term) || email.includes(term) || uid.includes(term) || tags.some(t => t.includes(term)) || notes.includes(term);
    const matchesTag = tagFilter === 'all' || (c.tags || []).includes(tagFilter);

    return matchesSearch && matchesTag;
  });

  const clientOrders = selectedClient 
    ? orders.filter(o => o.userId === selectedClient.uid || (selectedClient.email && o.shipping?.email && o.shipping.email.toLowerCase() === selectedClient.email.toLowerCase()))
    : [];

  const lastOrder = clientOrders[0];
  const totalSpent = clientOrders.reduce((sum, o) => sum + (o.status !== 'cancelled' ? o.total : 0), 0);
  const orderCount = clientOrders.length;

  // Navigation chevrons
  const currentClientIndex = filteredClients.findIndex(c => c.uid === selectedClient?.uid);
  const handlePrevClient = () => {
    if (currentClientIndex > 0) {
      handleSelectClient(filteredClients[currentClientIndex - 1]);
    }
  };
  const handleNextClient = () => {
    if (currentClientIndex < filteredClients.length - 1) {
      handleSelectClient(filteredClients[currentClientIndex + 1]);
    }
  };

  // Helper calculation for Customer Since
  const getCustomerSinceText = (createdAt: any) => {
    if (!createdAt) return '11 months';
    const date = createdAt.seconds ? new Date(createdAt.seconds * 1000) : new Date(createdAt);
    if (isNaN(date.getTime())) return '11 months';
    
    const now = new Date();
    const months = (now.getFullYear() - date.getFullYear()) * 12 + (now.getMonth() - date.getMonth());
    if (months <= 0) return 'Less than 1 month';
    if (months === 1) return '1 month';
    if (months < 12) return `${months} months`;
    const yrs = Math.floor(months / 12);
    const rem = months % 12;
    return yrs === 1 ? `1 year ${rem > 0 ? `${rem}m` : ''}` : `${yrs} years`;
  };

  // Helper calculation for RFM Group
  const getRfmGroup = (spent: number, count: number) => {
    if (spent >= 500 || count >= 5) return 'VIP Guildmaster';
    if (spent >= 200 || count >= 3) return 'Active Adventurer';
    if (spent > 0 || count >= 1) return 'Dormant';
    return 'New Lead';
  };

  // Target Clients list for newsletters
  const getTargetClients = (audience: string): Client[] => {
    if (audience === 'opted_in') return clients.filter(c => c.emailOptIn);
    if (audience === 'all') return clients;
    if (audience.startsWith('tag:')) {
      const tag = audience.replace('tag:', '');
      return clients.filter(c => (c.tags || []).includes(tag));
    }
    if (audience.startsWith('opted_in_tag:')) {
      const tag = audience.replace('opted_in_tag:', '');
      return clients.filter(c => c.emailOptIn && (c.tags || []).includes(tag));
    }
    return clients;
  };

  const currentTargetClients = getTargetClients(newsletterAudience);

  // Tags Management for Selected Client
  const handleAddTagToClient = async (tagToAdd: string) => {
    if (!selectedClient) return;
    const clean = tagToAdd.trim();
    if (!clean || clientTags.includes(clean)) return;

    const updatedTags = [...clientTags, clean];
    setClientTags(updatedTags);
    setTagInput('');
    setTagsSaving(true);

    try {
      const userRef = doc(db, 'users', selectedClient.uid);
      await updateDoc(userRef, { tags: updatedTags });

      const updatedClient = { ...selectedClient, tags: updatedTags };
      setSelectedClient(updatedClient);
      setClients(prev => prev.map(c => c.uid === selectedClient.uid ? updatedClient : c));

      setTagsSuccess(true);
      setTimeout(() => setTagsSuccess(false), 2000);
    } catch (err: any) {
      console.error("Failed to update client tags:", err);
    } finally {
      setTagsSaving(false);
    }
  };

  const handleRemoveTagFromClient = async (tagToRemove: string) => {
    if (!selectedClient) return;
    const updatedTags = clientTags.filter(t => t !== tagToRemove);
    setClientTags(updatedTags);
    setTagsSaving(true);

    try {
      const userRef = doc(db, 'users', selectedClient.uid);
      await updateDoc(userRef, { tags: updatedTags });

      const updatedClient = { ...selectedClient, tags: updatedTags };
      setSelectedClient(updatedClient);
      setClients(prev => prev.map(c => c.uid === selectedClient.uid ? updatedClient : c));
    } catch (err: any) {
      console.error("Failed to remove tag:", err);
    } finally {
      setTagsSaving(false);
    }
  };

  // Notes Management
  const handleSaveClientNotes = async () => {
    if (!selectedClient) return;
    setNotesSaving(true);
    setNotesSuccess(false);

    try {
      const userRef = doc(db, 'users', selectedClient.uid);
      await updateDoc(userRef, {
        notes: clientNotes.trim(),
        notesUpdatedAt: serverTimestamp()
      });

      const updatedClient = { ...selectedClient, notes: clientNotes.trim() };
      setSelectedClient(updatedClient);
      setClients(prev => prev.map(c => c.uid === selectedClient.uid ? updatedClient : c));

      setNotesSuccess(true);
      setTimeout(() => setNotesSuccess(false), 3000);
    } catch (err: any) {
      console.error("Failed to save client notes:", err);
    } finally {
      setNotesSaving(false);
    }
  };

  // Address Save Handler
  const handleSaveAddress = async () => {
    if (!selectedClient) return;
    setAddressSaving(true);
    try {
      const updatedAddress = {
        street1: addressStreet.trim(),
        city: addressCity.trim(),
        state: addressState.trim(),
        zip: addressZip.trim(),
        country: addressCountry.trim(),
        phone: addressPhone.trim()
      };

      const userRef = doc(db, 'users', selectedClient.uid);
      await updateDoc(userRef, {
        displayName: addressName.trim() || selectedClient.displayName,
        phone: addressPhone.trim(),
        address: updatedAddress
      });

      const updatedClient = {
        ...selectedClient,
        displayName: addressName.trim() || selectedClient.displayName,
        phone: addressPhone.trim(),
        address: updatedAddress
      };

      setSelectedClient(updatedClient);
      setClients(prev => prev.map(c => c.uid === selectedClient.uid ? updatedClient : c));
      setAddressSuccess(true);
      setIsEditingAddress(false);
      setTimeout(() => setAddressSuccess(false), 3000);
    } catch (err: any) {
      console.error("Failed to update address:", err);
    } finally {
      setAddressSaving(false);
    }
  };

  // Tax Setting Handler
  const handleTaxChange = async (newSetting: string) => {
    if (!selectedClient) return;
    setTaxSetting(newSetting);
    setTaxSaving(true);
    try {
      const userRef = doc(db, 'users', selectedClient.uid);
      await updateDoc(userRef, { taxSetting: newSetting });

      const updatedClient = { ...selectedClient, taxSetting: newSetting };
      setSelectedClient(updatedClient);
      setClients(prev => prev.map(c => c.uid === selectedClient.uid ? updatedClient : c));
    } catch (err) {
      console.error("Failed to update tax setting:", err);
    } finally {
      setTaxSaving(false);
    }
  };

  // Add Metafield Handler
  const handleAddMetafield = async () => {
    if (!selectedClient || !newMetaKey.trim() || !newMetaValue.trim()) return;
    setMetaSaving(true);
    try {
      const updated = {
        ...clientMetafields,
        [newMetaKey.trim()]: newMetaValue.trim()
      };

      const userRef = doc(db, 'users', selectedClient.uid);
      await updateDoc(userRef, { metafields: updated });

      setClientMetafields(updated);
      setSelectedClient({ ...selectedClient, metafields: updated });
      setNewMetaKey('');
      setNewMetaValue('');
      setIsAddingMetafield(false);
    } catch (err) {
      console.error("Failed to save metafield:", err);
    } finally {
      setMetaSaving(false);
    }
  };

  // Post Staff Comment Handler
  const handlePostComment = () => {
    if (!commentText.trim()) return;
    setCommentPosting(true);

    const newCommentEvent: TimelineItem = {
      id: `comment-${Date.now()}`,
      type: 'comment',
      title: commentText.trim(),
      timestamp: 'Just now',
      author: 'Staff Member'
    };

    setTimelineList(prev => [newCommentEvent, ...prev]);
    setCommentText('');
    setCommentPosting(false);
  };

  // Save Points / Credits
  const handleSavePoints = async () => {
    if (!selectedClient || editingPoints === null) return;
    setPointsSaving(true);
    try {
      const userRef = doc(db, 'users', selectedClient.uid);
      await updateDoc(userRef, { smileCredits: editingPoints });

      const updatedClient = { ...selectedClient, smileCredits: editingPoints };
      setSelectedClient(updatedClient);
      setClients(prev => prev.map(c => c.uid === selectedClient.uid ? updatedClient : c));

      setPointsSuccess(true);
      setIsEditingPointsInline(false);
      setTimeout(() => setPointsSuccess(false), 3000);
    } catch (err: any) {
      console.error("Failed to update credits:", err);
    } finally {
      setPointsSaving(false);
    }
  };

  // Grant Bonus Embers / Store Credit (+100 or custom)
  const handleGrantBonusCredits = async (client: Client, amount: number = 100) => {
    try {
      const userRef = doc(db, 'users', client.uid);
      const newEmbers = (client.smileCredits || 0) + amount;
      await updateDoc(userRef, { smileCredits: newEmbers });

      const updatedClient = { ...client, smileCredits: newEmbers };
      if (selectedClient?.uid === client.uid) {
        setSelectedClient(updatedClient);
        setEditingPoints(newEmbers);
      }
      setClients(prev => prev.map(c => c.uid === client.uid ? updatedClient : c));
      setShowMoreActions(false);
      alert(`Successfully granted +${amount} Embers ($${(amount * 0.10).toFixed(2)} USD Store Credit) to ${client.displayName || 'Customer'}.`);
    } catch (err: any) {
      console.error("Failed to grant credits:", err);
      alert("Failed to grant credits. Please try again.");
    }
  };

  // Toggle Email Opt-In
  const handleToggleOptIn = async (client: Client, newOptInState: boolean) => {
    setOptInSaving(true);
    try {
      const userRef = doc(db, 'users', client.uid);
      await updateDoc(userRef, {
        emailOptIn: newOptInState,
        marketingConsent: newOptInState ? 'opted_in' : 'opted_out',
        acceptedMarketingTerms: newOptInState,
      });

      const updated = {
        ...client,
        emailOptIn: newOptInState,
        marketingConsent: newOptInState ? 'opted_in' : 'opted_out',
        acceptedMarketingTerms: newOptInState
      };

      if (selectedClient?.uid === client.uid) {
        setSelectedClient(updated);
      }
      setClients(prev => prev.map(c => c.uid === client.uid ? updated : c));
    } catch (err: any) {
      console.error("Failed to toggle email consent:", err);
    } finally {
      setOptInSaving(false);
    }
  };

  // Save Order Tracking Details
  const handleSaveOrderTracking = async () => {
    if (!selectedOrder) return;
    setOrderSaving(true);
    setManualEmailStatus(null);
    setManualReceiptStatus(null);

    try {
      const orderRef = doc(db, 'orders', selectedOrder.id);
      const updatedShipping = {
        ...selectedOrder.shipping,
        carrier: editOrderCarrier,
        trackingNumber: editOrderTrackingNumber,
        trackingLink: editOrderTrackingLink,
        adminNotes: editOrderAdminNotes,
      };

      await updateDoc(orderRef, {
        status: editOrderStatus,
        shipping: updatedShipping
      });

      const updatedOrder = {
        ...selectedOrder,
        status: editOrderStatus,
        shipping: updatedShipping
      };

      setSelectedOrder(updatedOrder);
      setOrders(prev => prev.map(o => o.id === selectedOrder.id ? updatedOrder : o));

      // Automated tracking update email dispatch
      let emailDispatchedMsg = '';
      if (sendEmailOnSave) {
        const customerEmail = (
          selectedOrder.shipping?.email || 
          (selectedOrder as any).customerEmail || 
          selectedClient?.email || 
          ''
        ).trim();

        if (customerEmail && customerEmail.includes('@')) {
          try {
            const emailResult = await sendTrackingUpdateEmail({
              orderId: selectedOrder.id,
              to: customerEmail,
              status: editOrderStatus,
              carrier: editOrderCarrier || 'USPS Priority Mail',
              trackingCode: editOrderTrackingNumber || 'In Production / Pending Transit',
              customerName: (selectedOrder.shipping as any)?.fullName || selectedOrder.shipping?.name || selectedClient?.displayName || 'Adventurer',
              customMessage: editOrderAdminNotes ? `Workshop update: ${editOrderAdminNotes}` : undefined
            });

            if (emailResult.success) {
              emailDispatchedMsg = emailResult.previewOnly 
                ? ` (Notification queued for ${customerEmail})` 
                : ` (Email update delivered to ${customerEmail})`;
            }
          } catch (e) {
            console.warn("Could not dispatch automated tracking email:", e);
          }
        }
      }

      setOrderSuccess(true);
      setManualEmailStatus(
        emailDispatchedMsg 
          ? { success: true, message: `Tracking updated & email dispatched!${emailDispatchedMsg}` } 
          : { success: true, message: 'Fulfillment & tracking details saved.' }
      );
      setTimeout(() => setOrderSuccess(false), 4000);
    } catch (err: any) {
      console.error("Failed to save tracking details:", err);
      setManualEmailStatus({ success: false, message: err.message || 'Failed to save tracking details.' });
    } finally {
      setOrderSaving(false);
    }
  };

  const handleSendManualTrackingEmail = async () => {
    if (!selectedOrder) return;
    const customerEmail = (
      selectedOrder.shipping?.email || 
      (selectedOrder as any).customerEmail || 
      selectedClient?.email || 
      ''
    ).trim();

    if (!customerEmail || !customerEmail.includes('@')) {
      setManualEmailStatus({ success: false, message: 'No valid recipient email address found for this order.' });
      return;
    }

    setManualEmailSending(true);
    setManualEmailStatus(null);
    try {
      const result = await sendTrackingUpdateEmail({
        orderId: selectedOrder.id,
        to: customerEmail,
        status: editOrderStatus,
        carrier: editOrderCarrier || 'USPS Priority Mail',
        trackingCode: editOrderTrackingNumber || 'In Progress',
        customerName: (selectedOrder.shipping as any)?.fullName || selectedOrder.shipping?.name || selectedClient?.displayName || 'Adventurer',
        customMessage: editOrderAdminNotes ? `Workshop note: ${editOrderAdminNotes}` : undefined
      });

      if (result.success) {
        setManualEmailStatus({
          success: true,
          message: result.previewOnly 
            ? `Tracking email prepared & queued for ${customerEmail}`
            : `Live tracking update sent to ${customerEmail}!`
        });
      } else {
        setManualEmailStatus({ success: false, message: result.error || 'Failed to dispatch email.' });
      }
    } catch (err: any) {
      setManualEmailStatus({ success: false, message: err.message || 'Email dispatch failed.' });
    } finally {
      setManualEmailSending(false);
    }
  };

  const handleResendReceiptEmail = async () => {
    if (!selectedOrder) return;
    const customerEmail = (
      selectedOrder.shipping?.email || 
      (selectedOrder as any).customerEmail || 
      selectedClient?.email || 
      ''
    ).trim();

    if (!customerEmail || !customerEmail.includes('@')) {
      setManualReceiptStatus({ success: false, message: 'No valid email address found on file.' });
      return;
    }

    setManualReceiptSending(true);
    setManualReceiptStatus(null);
    try {
      const result = await sendOrderReceiptEmail({
        orderId: selectedOrder.id,
        to: customerEmail,
        orderData: selectedOrder
      });

      if (result.success) {
        setManualReceiptStatus({
          success: true,
          message: result.previewOnly 
            ? `Receipt generated & queued for ${customerEmail}`
            : `Official receipt resent to ${customerEmail}!`
        });
      } else {
        setManualReceiptStatus({ success: false, message: result.error || 'Failed to dispatch receipt.' });
      }
    } catch (err: any) {
      setManualReceiptStatus({ success: false, message: err.message || 'Receipt dispatch failed.' });
    } finally {
      setManualReceiptSending(false);
    }
  };

  // New Customer Form Submission
  const handleAddClientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientEmail || !newClientEmail.includes('@')) {
      setAddClientError('A valid email address is required.');
      return;
    }

    setAddClientLoading(true);
    setAddClientError(null);

    const fullName = `${newFirstName.trim()} ${newLastName.trim()}`.trim() || 'New Customer';
    const cleanEmail = newClientEmail.trim().toLowerCase();

    const newClientData = {
      displayName: fullName,
      email: cleanEmail,
      smileCredits: Number(newClientEmbers) || 100,
      emailOptIn: newClientEmailOptIn,
      marketingConsent: newClientEmailOptIn ? 'opted_in' : 'opted_out',
      acceptedMarketingTerms: newClientEmailOptIn,
      phone: newClientPhone.trim() || '',
      language: newClientLanguage,
      taxSetting: newClientTaxSetting,
      tags: newClientTags,
      notes: newClientNotes.trim(),
      address: {
        street1: newClientStreet.trim(),
        city: newClientCity.trim(),
        state: newClientState.trim(),
        zip: newClientZip.trim(),
        country: newClientCountry.trim(),
        phone: newClientPhone.trim()
      }
    };

    let createdId = `local_cust_${Date.now()}`;

    try {
      try {
        const newDocRef = await addDoc(collection(db, 'users'), {
          ...newClientData,
          createdAt: serverTimestamp()
        });
        createdId = newDocRef.id;
      } catch (firestoreErr) {
        console.warn("Firestore customer write notice (saving to local storage backup):", firestoreErr);
      }

      const createdClient: Client = {
        uid: createdId,
        ...newClientData,
        photoURL: null,
        createdAt: new Date()
      };

      // Always save to localStorage backup so customer is NEVER lost
      const existingBackup = getLocalClientsBackup();
      saveLocalClientsBackup([createdClient, ...existingBackup.filter(c => c.email !== cleanEmail)]);

      setClients(prev => [createdClient, ...prev.filter(c => c.email !== cleanEmail)]);
      setSelectedClient(createdClient);
      setAddClientSuccess(true);
      
      // Reset form
      setNewFirstName('');
      setNewLastName('');
      setNewClientEmail('');
      setNewClientPhone('');
      setNewClientStreet('');
      setNewClientCity('');
      setNewClientState('');
      setNewClientZip('');
      setNewClientTags([]);
      setNewClientNotes('');

      setTimeout(() => {
        setIsAddClientOpen(false);
        setAddClientSuccess(false);
      }, 1200);
    } catch (err: any) {
      console.error("Failed to add client:", err);
      setAddClientError("Could not save customer record. Please check inputs.");
    } finally {
      setAddClientLoading(false);
    }
  };

  // Dispatch Newsletter Broadcast
  const handleSendNewsletter = async () => {
    if (!newsletterSubject.trim() || !newsletterBody.trim()) {
      alert("Please enter a subject line and newsletter body.");
      return;
    }

    const targetClients = getTargetClients(newsletterAudience);

    if (targetClients.length === 0) {
      alert("No clients match your selected target audience.");
      return;
    }

    setIsSendingBroadcast(true);

    try {
      if (newsletterBonusEmbers > 0) {
        for (const client of targetClients) {
          const userRef = doc(db, 'users', client.uid);
          const newEmbers = (client.smileCredits || 0) + newsletterBonusEmbers;
          await updateDoc(userRef, { smileCredits: newEmbers }).catch((e) => {
            console.warn(`Could not award bonus embers to ${client.uid}:`, e);
          });
        }
        setClients(prev => prev.map(c => {
          if (targetClients.some(tc => tc.uid === c.uid)) {
            return { ...c, smileCredits: (c.smileCredits || 0) + newsletterBonusEmbers };
          }
          return c;
        }));
        if (selectedClient && targetClients.some(tc => tc.uid === selectedClient.uid)) {
          setSelectedClient(prev => prev ? { ...prev, smileCredits: (prev.smileCredits || 0) + newsletterBonusEmbers } : null);
        }
      }

      let audienceLabel = 'Opted-In Subscribers';
      if (newsletterAudience === 'all') audienceLabel = 'All Registered Clients';
      else if (newsletterAudience.startsWith('tag:')) audienceLabel = `Clients tagged '${newsletterAudience.replace('tag:', '')}'`;
      else if (newsletterAudience.startsWith('opted_in_tag:')) audienceLabel = `Opted-In Clients tagged '${newsletterAudience.replace('opted_in_tag:', '')}'`;

      // Dispatch real email broadcast via Nodemailer Gmail API
      let realEmailSentCount = 0;
      let smtpIsConfigured = true;
      const recipientEmails = targetClients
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
              subject: newsletterSubject.trim(),
              preheader: newsletterPreheader.trim(),
              body: newsletterBody.trim(),
              bannerUrl: newsletterBannerUrl.trim(),
              ctaText: newsletterCtaText.trim(),
              ctaLink: newsletterCtaLink.trim(),
              bonusEmbers: newsletterBonusEmbers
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
          console.warn("Nodemailer API error:", apiErr);
        }
      }

      const broadcastData = {
        subject: newsletterSubject.trim(),
        preheader: newsletterPreheader.trim(),
        body: newsletterBody.trim(),
        bannerUrl: newsletterBannerUrl.trim(),
        ctaText: newsletterCtaText.trim(),
        ctaLink: newsletterCtaLink.trim(),
        targetAudience: newsletterAudience,
        targetAudienceLabel: audienceLabel,
        recipientCount: targetClients.length,
        bonusEmbers: newsletterBonusEmbers,
        sentAt: serverTimestamp(),
        sentBy: 'Admin Guildmaster'
      };

      const docRef = await addDoc(collection(db, 'newsletters'), broadcastData);

      const newBroadcast: NewsletterBroadcast = {
        id: docRef.id,
        ...broadcastData,
        sentAt: new Date()
      };

      setNewsletters(prev => [newBroadcast, ...prev]);

      setBroadcastSuccessModal({
        subject: newsletterSubject.trim(),
        recipientCount: targetClients.length,
        audienceLabel,
        bonusEmbers: newsletterBonusEmbers,
        sentRealEmails: realEmailSentCount,
        smtpConfigured: smtpIsConfigured
      });
    } catch (err: any) {
      console.error("Failed to send newsletter broadcast:", err);
      alert(`Error dispatching newsletter: ${err.message || 'Please check permissions.'}`);
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  // Copy email helper
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2000);
  };

  // Export Captured Leads CSV (Isolated from Client List)
  const handleExportLeadsCsv = () => {
    if (capturedLeads.length === 0) {
      alert("No captured email leads found to export yet.");
      return;
    }
    const headers = ["Email", "Adventurer Name", "Capture Source", "Offer Code", "Opt-In Status", "Interests", "Captured Date", "Is Converted Client Account"];
    const rows = capturedLeads.map(lead => {
      const dateStr = lead.rawDate ? new Date(lead.rawDate).toISOString() : "Unknown";
      const interestsStr = (lead.interests || []).join('; ');
      return [
        `"${lead.email.replace(/"/g, '""')}"`,
        `"${(lead.displayName || 'Adventurer').replace(/"/g, '""')}"`,
        `"${(lead.source || 'Website Lead Capture').replace(/"/g, '""')}"`,
        `"${(lead.offerCode || 'FORGE15').replace(/"/g, '""')}"`,
        `"${lead.status || 'opted_in'}"`,
        `"${interestsStr.replace(/"/g, '""')}"`,
        `"${dateStr}"`,
        `"${lead.isConvertedClient ? 'Yes (Converted Client)' : 'No (Active Prospect)'}"`
      ];
    });

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `fantasy_forge_captured_leads_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export Registered Customers CSV (The actual clients list)
  const handleExportClientsCsv = () => {
    if (clients.length === 0) {
      alert("No registered customers found to export yet.");
      return;
    }
    const headers = ["UID", "Email", "Display Name", "Forge Embers Credits", "Email Opt-In", "Tags", "City", "State", "Created At"];
    const rows = clients.map(c => [
      `"${c.uid}"`,
      `"${(c.email || '').replace(/"/g, '""')}"`,
      `"${(c.displayName || '').replace(/"/g, '""')}"`,
      c.smileCredits || 0,
      c.emailOptIn ? 'Opted-In' : 'Opted-Out',
      `"${(c.tags || []).join('; ').replace(/"/g, '""')}"`,
      `"${(c.address?.city || '').replace(/"/g, '""')}"`,
      `"${(c.address?.state || '').replace(/"/g, '""')}"`,
      `"${c.createdAt?.seconds ? new Date(c.createdAt.seconds * 1000).toISOString() : (c.createdAt || '')}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `fantasy_forge_customers_roster_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Create Manual Lead (Staff / Event Entry)
  const handleCreateManualLead = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = newLeadEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      alert("Please provide a valid email address.");
      return;
    }

    setLeadActionLoading(true);
    try {
      const leadEntry = {
        email: cleanEmail,
        displayName: newLeadName.trim() || 'Guild Adventurer',
        source: newLeadSource.trim() || 'Manual Entry (Admin)',
        offerCode: newLeadOffer.trim() || 'FORGE15',
        status: 'opted_in',
        emailOptIn: true,
        marketingConsent: 'opted_in',
        acceptedMarketingTerms: true,
        createdAt: serverTimestamp()
      };

      try {
        await addDoc(collection(db, 'newsletter_subscribers'), leadEntry);
      } catch (err) {
        console.warn("Firestore addDoc notice for lead:", err);
      }

      saveLocalLeadBackup({
        email: cleanEmail,
        name: newLeadName.trim() || 'Guild Adventurer',
        source: newLeadSource.trim() || 'Manual Entry (Admin)',
        offerCode: newLeadOffer.trim() || 'FORGE15',
        timestamp: Date.now()
      });

      // Reload
      await loadData();
      setIsAddLeadModalOpen(false);
      setNewLeadEmail('');
      setNewLeadName('');
      setLeadFeedback(`Lead '${cleanEmail}' saved successfully!`);
      setTimeout(() => setLeadFeedback(null), 3500);
    } catch (err: any) {
      alert("Error adding lead: " + (err.message || err));
    } finally {
      setLeadActionLoading(false);
    }
  };

  // Delete / Unsubscribe Lead
  const handleDeleteLead = async (leadId: string, leadEmail: string) => {
    if (!confirm(`Are you sure you want to remove lead '${leadEmail}' from the captured marketing list?`)) return;

    try {
      if (!leadId.startsWith('local-')) {
        await deleteDoc(doc(db, 'newsletter_subscribers', leadId));
      }
      // Remove from local backup as well
      const raw = localStorage.getItem('fantasy_forge_newsletter_leads_backup');
      if (raw) {
        const list = JSON.parse(raw);
        const filtered = list.filter((l: any) => l.email?.toLowerCase() !== leadEmail.toLowerCase());
        localStorage.setItem('fantasy_forge_newsletter_leads_backup', JSON.stringify(filtered));
      }

      setCapturedLeads(prev => prev.filter(l => l.email.toLowerCase() !== leadEmail.toLowerCase()));
      setLeadFeedback(`Lead '${leadEmail}' removed from list.`);
      setTimeout(() => setLeadFeedback(null), 3000);
    } catch (err: any) {
      alert("Could not remove lead: " + (err.message || err));
    }
  };

  // 1-Click Promote Lead to Registered Client Account
  const handlePromoteLeadToClient = async (lead: CapturedLead) => {
    if (!confirm(`Convert lead '${lead.email}' into a full Customer Profile in the Clients Roster? This enables order tracking, family sizing vault, and direct account management.`)) return;

    try {
      const newClientDoc = {
        email: lead.email.toLowerCase(),
        displayName: lead.displayName || lead.email.split('@')[0],
        smileCredits: 100,
        emailOptIn: true,
        marketingConsent: 'opted_in',
        acceptedMarketingTerms: true,
        tags: ['Promoted Lead', '15% Welcome Offer'],
        notes: `Promoted from captured lead list (Source: ${lead.source || 'Website'}). Unlocked offer: ${lead.offerCode || 'FORGE15'}.`,
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'users'), newClientDoc);
      await loadData();
      setSubTab('roster');
      setLeadFeedback(`🎉 Successfully promoted '${lead.email}' to Customer Profile!`);
      setTimeout(() => setLeadFeedback(null), 4000);
    } catch (err: any) {
      alert("Error promoting lead: " + (err.message || err));
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar Header & Sub-Tab Navigation */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-black uppercase font-mono tracking-wider">
              <Users size={13} className="text-amber-600" />
              <span>Customer Management System</span>
            </div>
            <h2 className="text-2xl font-heading font-black text-gray-900 mt-1">
              Customer Directory & Roster
            </h2>
            <p className="text-xs text-gray-500 font-medium">
              Manage customer profiles, order history, customer tags, internal staff notes, address records, and email broadcasts.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {leadFeedback && (
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl animate-fade-in">
                {leadFeedback}
              </span>
            )}

            {subTab === 'captured_leads' ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsAddLeadModalOpen(true)}
                  className="px-3.5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs uppercase tracking-wider shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Plus size={14} />
                  <span>Add Lead</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportLeadsCsv}
                  className="px-3.5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-300 font-bold text-xs uppercase tracking-wider shadow-xs transition-all cursor-pointer flex items-center gap-1.5 border border-amber-500/30"
                  title="Export separate captured email leads list to CSV"
                >
                  <Download size={14} />
                  <span>Export Leads CSV</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setIsAddClientOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs uppercase tracking-wider shadow-xs transition-all cursor-pointer flex items-center gap-2 hover:scale-[1.02] active:scale-98"
                >
                  <UserPlus size={15} />
                  <span>Add Customer</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportClientsCsv}
                  className="px-3.5 py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5"
                  title="Export registered customers roster to CSV"
                >
                  <Download size={14} />
                  <span>Export Customers</span>
                </button>
              </>
            )}

                <button
                  type="button"
                  onClick={handleSyncMissingAccounts}
                  className="px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5"
                  title="Scan orders and leads to recover missing customer accounts"
                >
                  <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                  <span>Sync & Recover Accounts</span>
                </button>
                <button
                  onClick={loadData}
                  className="p-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-600 cursor-pointer transition-all"
                  title="Refresh Roster"
                >
                  <RotateCcw size={15} className={loading ? "animate-spin" : ""} />
                </button>
          </div>
        </div>

        {/* Sub-Tab Switcher */}
        <div className="flex border-b border-gray-100 pt-2 gap-4 flex-wrap">
          <button
            onClick={() => setSubTab('roster')}
            className={cn(
              "pb-3 text-xs font-bold uppercase tracking-wider font-mono flex items-center gap-2 border-b-2 transition-all cursor-pointer",
              subTab === 'roster'
                ? "border-amber-600 text-amber-800 font-black"
                : "border-transparent text-gray-400 hover:text-gray-600"
            )}
          >
            <Users size={14} />
            <span>Customers Roster ({clients.length})</span>
          </button>

          <button
            onClick={() => setSubTab('captured_leads')}
            className={cn(
              "pb-3 text-xs font-bold uppercase tracking-wider font-mono flex items-center gap-2 border-b-2 transition-all cursor-pointer",
              subTab === 'captured_leads'
                ? "border-amber-600 text-amber-800 font-black"
                : "border-transparent text-gray-400 hover:text-gray-600"
            )}
          >
            <Mail size={14} className={subTab === 'captured_leads' ? "text-amber-600" : "text-gray-400"} />
            <span>Captured Email Leads ({capturedLeads.length})</span>
            <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-black px-1.5 py-0.5 rounded-full font-mono">
              SEPARATE LIST
            </span>
          </button>

          <button
            onClick={() => setSubTab('tags')}
            className={cn(
              "pb-3 text-xs font-bold uppercase tracking-wider font-mono flex items-center gap-2 border-b-2 transition-all cursor-pointer",
              subTab === 'tags'
                ? "border-amber-600 text-amber-800 font-black"
                : "border-transparent text-gray-400 hover:text-gray-600"
            )}
          >
            <Tag size={14} className="text-amber-600" />
            <span>Customer Tags & Universal Discounts ({allExistingTags.length})</span>
            {tagRules.filter(r => r.active !== false && r.discountPercent > 0).length > 0 && (
              <span className="bg-amber-500 text-white text-[9px] font-black px-1.5 py-0.2 rounded-full font-mono">
                {tagRules.filter(r => r.active !== false && r.discountPercent > 0).length} AUTO
              </span>
            )}
          </button>

          <button
            onClick={() => {
              if (onOpenNewsletters) {
                onOpenNewsletters();
              } else if (onNavigate) {
                onNavigate('newsletters');
              } else {
                setSubTab('newsletters');
              }
            }}
            className={cn(
              "pb-3 text-xs font-bold uppercase tracking-wider font-mono flex items-center gap-2 border-b-2 transition-all cursor-pointer",
              subTab === 'newsletters'
                ? "border-amber-600 text-amber-800 font-black"
                : "border-transparent text-gray-400 hover:text-gray-600"
            )}
          >
            <Megaphone size={14} className="text-amber-600" />
            <span>Newsletter Studio</span>
            <span className="bg-amber-100 text-amber-900 text-[9px] font-black px-1.5 py-0.2 rounded-full font-mono">
              NEW DEDICATED HUB
            </span>
          </button>
        </div>
      </div>

      {/* NEW CAPTURED LEAD MODAL (SEPARATE MARKETING LIST) */}
      <AnimatePresence>
        {isAddLeadModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white border border-gray-200 rounded-3xl max-w-md w-full shadow-2xl p-6 space-y-5 text-gray-900"
            >
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
                    <Mail size={18} />
                  </div>
                  <div>
                    <h3 className="font-heading font-black text-base text-gray-900">Add Captured Lead</h3>
                    <p className="text-[11px] text-gray-500 font-sans">Stores in separate marketing leads list</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddLeadModalOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateManualLead} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                    Adventurer Email <span className="text-amber-600">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={newLeadEmail}
                    onChange={(e) => setNewLeadEmail(e.target.value)}
                    placeholder="lead@adventureguild.com"
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                    Display Name / Handle (Optional)
                  </label>
                  <input
                    type="text"
                    value={newLeadName}
                    onChange={(e) => setNewLeadName(e.target.value)}
                    placeholder="e.g. Ranger Liam"
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                    Capture Source
                  </label>
                  <select
                    value={newLeadSource}
                    onChange={(e) => setNewLeadSource(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
                  >
                    <option value="Manual Entry (Admin)">Manual Entry (Staff / Admin)</option>
                    <option value="In-Person Convention">In-Person Convention / Event</option>
                    <option value="Social Media Campaign">Social Media Campaign (TikTok / IG)</option>
                    <option value="Partner Guild Referral">Partner Guild Referral</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                    Offer Code Unlocked
                  </label>
                  <input
                    type="text"
                    value={newLeadOffer}
                    onChange={(e) => setNewLeadOffer(e.target.value)}
                    placeholder="FORGE15"
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsAddLeadModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={leadActionLoading}
                    className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {leadActionLoading ? (
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <Check size={14} />
                        <span>Save Lead</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* NEW CUSTOMER MODAL */}
      <AnimatePresence>
        {isAddClientOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-gray-100 border border-gray-300 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-6"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-gray-200 pb-4">
                <div className="flex items-center gap-2 text-gray-900 font-heading font-black text-xl">
                  <User size={22} className="text-amber-600" />
                  <h3>New customer</h3>
                </div>
                <button
                  onClick={() => setIsAddClientOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-500 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {addClientSuccess ? (
                <div className="p-8 text-center space-y-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900">
                  <CheckCircle2 size={40} className="mx-auto text-emerald-600" />
                  <h4 className="font-heading font-black text-lg">Customer Created Successfully!</h4>
                  <p className="text-xs text-emerald-700">Added to your customer database with default options.</p>
                </div>
              ) : (
                <form onSubmit={handleAddClientSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  {/* Left Main Form Column */}
                  <div className="md:col-span-8 space-y-5">
                    {/* Customer Overview Card */}
                    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-2xs space-y-4">
                      <h4 className="font-bold text-sm text-gray-900 border-b border-gray-100 pb-2">Customer overview</h4>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="block text-xs font-medium text-gray-700">First name</label>
                          <input
                            type="text"
                            placeholder="Cameron"
                            value={newFirstName}
                            onChange={(e) => setNewFirstName(e.target.value)}
                            className="w-full bg-white border border-gray-300 focus:border-amber-500 rounded-lg px-3 py-2 text-xs font-medium focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="block text-xs font-medium text-gray-700">Last name</label>
                          <input
                            type="text"
                            placeholder="Ashby"
                            value={newLastName}
                            onChange={(e) => setNewLastName(e.target.value)}
                            className="w-full bg-white border border-gray-300 focus:border-amber-500 rounded-lg px-3 py-2 text-xs font-medium focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-gray-700">Language</label>
                        <select
                          value={newClientLanguage}
                          onChange={(e) => setNewClientLanguage(e.target.value)}
                          className="w-full bg-white border border-gray-300 focus:border-amber-500 rounded-lg px-3 py-2 text-xs font-medium focus:outline-none"
                        >
                          <option value="English [Default]">English [Default]</option>
                          <option value="Spanish">Spanish</option>
                          <option value="French">French</option>
                          <option value="German">German</option>
                        </select>
                        <p className="text-[10px] text-gray-400">This customer will receive notifications in this language.</p>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-gray-700">Email *</label>
                        <input
                          type="email"
                          required
                          placeholder="sithknight2@gmail.com"
                          value={newClientEmail}
                          onChange={(e) => setNewClientEmail(e.target.value)}
                          className="w-full bg-white border border-gray-300 focus:border-amber-500 rounded-lg px-3 py-2 text-xs font-medium focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-gray-700">Phone number</label>
                        <div className="flex gap-2">
                          <div className="px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-xs font-mono font-bold text-gray-600 flex items-center gap-1">
                            <span>🇺🇸 +1</span>
                          </div>
                          <input
                            type="tel"
                            placeholder="801-420-1215"
                            value={newClientPhone}
                            onChange={(e) => setNewClientPhone(e.target.value)}
                            className="flex-1 bg-white border border-gray-300 focus:border-amber-500 rounded-lg px-3 py-2 text-xs font-medium focus:outline-none"
                          />
                        </div>
                      </div>

                      {/* Marketing Subscriptions Checkboxes */}
                      <div className="pt-2 border-t border-gray-100 space-y-2 text-xs text-gray-700">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={newClientEmailOptIn}
                            onChange={(e) => setNewClientEmailOptIn(e.target.checked)}
                            className="rounded border-gray-300 text-amber-600 focus:ring-amber-500"
                          />
                          <span>Customer agreed to receive marketing emails.</span>
                        </label>

                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={newClientSmsOptIn}
                            onChange={(e) => setNewClientSmsOptIn(e.target.checked)}
                            className="rounded border-gray-300 text-amber-600 focus:ring-amber-500"
                          />
                          <span>Customer agreed to receive SMS marketing text messages.</span>
                        </label>

                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={newClientWhatsappOptIn}
                            onChange={(e) => setNewClientWhatsappOptIn(e.target.checked)}
                            className="rounded border-gray-300 text-amber-600 focus:ring-amber-500"
                          />
                          <span>Customer agreed to receive WhatsApp marketing messages.</span>
                        </label>
                      </div>

                      {/* Initial Store Credit / Embers Card */}
                      <div className="pt-3 border-t border-gray-100 space-y-2">
                        <label className="block text-xs font-bold text-gray-800">Initial Store Credit / Forge Embers</label>
                        <div className="flex items-center gap-3">
                          <input
                            type="number"
                            value={newClientEmbers}
                            onChange={(e) => setNewClientEmbers(Number(e.target.value))}
                            className="w-28 bg-white border border-gray-300 focus:border-amber-500 rounded-lg px-3 py-1.5 text-xs font-bold font-mono focus:outline-none"
                          />
                          <span className="text-xs font-bold text-amber-700 font-mono bg-amber-50 px-2.5 py-1 rounded-md border border-amber-200">
                            = ${(Number(newClientEmbers || 0) * 0.10).toFixed(2)} USD Store Credit
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-400">10 Forge Embers = $1.00 USD Store Credit at checkout.</p>
                      </div>
                    </div>

                    {/* Default Address Card */}
                    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-2xs space-y-4">
                      <h4 className="font-bold text-sm text-gray-900 border-b border-gray-100 pb-2">Default address</h4>
                      <div className="space-y-3">
                        <input
                          type="text"
                          placeholder="Street address (e.g. 73 N Rue de Matth)"
                          value={newClientStreet}
                          onChange={(e) => setNewClientStreet(e.target.value)}
                          className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs font-medium focus:outline-none focus:border-amber-500"
                        />
                        <div className="grid grid-cols-3 gap-3">
                          <input
                            type="text"
                            placeholder="City (e.g. Vineyard)"
                            value={newClientCity}
                            onChange={(e) => setNewClientCity(e.target.value)}
                            className="bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs font-medium focus:outline-none focus:border-amber-500"
                          />
                          <input
                            type="text"
                            placeholder="State (e.g. Utah)"
                            value={newClientState}
                            onChange={(e) => setNewClientState(e.target.value)}
                            className="bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs font-medium focus:outline-none focus:border-amber-500"
                          />
                          <input
                            type="text"
                            placeholder="ZIP (e.g. 84059)"
                            value={newClientZip}
                            onChange={(e) => setNewClientZip(e.target.value)}
                            className="bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs font-medium focus:outline-none focus:border-amber-500"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Tax details card */}
                    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-2xs space-y-3">
                      <h4 className="font-bold text-sm text-gray-900 border-b border-gray-100 pb-2">Tax details</h4>
                      <select
                        value={newClientTaxSetting}
                        onChange={(e) => setNewClientTaxSetting(e.target.value)}
                        className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs font-medium focus:outline-none focus:border-amber-500"
                      >
                        <option value="Collect tax">Collect tax</option>
                        <option value="Tax exempt">Tax exempt</option>
                      </select>
                    </div>
                  </div>

                  {/* Right Sidebar Form Column */}
                  <div className="md:col-span-4 space-y-5">
                    {/* Notes Card */}
                    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-2xs space-y-3">
                      <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                        <h4 className="font-bold text-sm text-gray-900">Notes</h4>
                        <Pencil size={14} className="text-gray-400" />
                      </div>
                      <p className="text-[11px] text-gray-500 leading-tight">Notes are private and won't be shared with the customer.</p>
                      <textarea
                        rows={4}
                        placeholder="Add staff notes..."
                        value={newClientNotes}
                        onChange={(e) => setNewClientNotes(e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg p-2.5 text-xs font-medium focus:outline-none focus:bg-white focus:border-amber-500"
                      />
                    </div>

                    {/* Tags Card */}
                    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-2xs space-y-3">
                      <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                        <h4 className="font-bold text-sm text-gray-900">Tags & Universal Discounts</h4>
                        <Tag size={14} className="text-amber-600" />
                      </div>

                      <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto">
                        {newClientTags.length === 0 ? (
                          <span className="text-[11px] text-gray-400 italic">No tags selected.</span>
                        ) : (
                          newClientTags.map(t => (
                            <CustomerTagBadge
                              key={t}
                              tag={t}
                              rules={tagRules}
                              showRulePill
                              onRemove={() => setNewClientTags(prev => prev.filter(x => x !== t))}
                              size="xs"
                            />
                          ))
                        )}
                      </div>

                      <input
                        type="text"
                        placeholder="Type tag & press enter..."
                        value={newTagInput}
                        onChange={(e) => setNewTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (newTagInput.trim() && !newClientTags.includes(newTagInput.trim())) {
                              setNewClientTags(prev => [...prev, newTagInput.trim()]);
                              setNewTagInput('');
                            }
                          }
                        }}
                        className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs font-medium focus:outline-none focus:border-amber-500"
                      />

                      <div className="space-y-1 pt-1">
                        <span className="text-[9px] font-mono text-gray-400 font-bold uppercase tracking-wider block">
                          Suggested Presets:
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {PRESET_TAGS.slice(0, 4).map(preset => {
                            if (newClientTags.includes(preset)) return null;
                            return (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setNewClientTags(prev => [...prev, preset])}
                                className="cursor-pointer hover:scale-105 active:scale-95 transition-transform"
                              >
                                <CustomerTagBadge tag={preset} rules={tagRules} size="xs" />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {addClientError && (
                      <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
                        {addClientError}
                      </div>
                    )}

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setIsAddClientOpen(false)}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-200"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={addClientLoading}
                        className="px-5 py-2.5 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-xs"
                      >
                        {addClientLoading ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                        <span>Save Customer</span>
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SUB-TAB CONTENT SWITCHER */}
      {subTab === 'newsletters' ? (
        /* NEWSLETTER ENGINE VIEW */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-gray-200 rounded-2xl p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
                  <Megaphone size={18} />
                </div>
                <div>
                  <h3 className="font-heading font-black text-lg text-gray-900">Compose Newsletter Broadcast</h3>
                  <p className="text-xs text-gray-500 font-medium">Broadcast updates to target audience segments with compliance controls.</p>
                </div>
              </div>
            </div>

            {/* SMTP Gmail Status Banner */}
            {smtpStatus.checked && (
              <div className={cn(
                "p-4 rounded-2xl border text-xs leading-relaxed flex items-start gap-3 shadow-2xs transition-all",
                smtpStatus.configured 
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900" 
                  : "bg-amber-50 border-amber-200 text-amber-900"
              )}>
                <div className={cn(
                  "p-2 rounded-xl shrink-0 mt-0.5",
                  smtpStatus.configured ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                )}>
                  {smtpStatus.configured ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
                </div>
                <div className="space-y-1.5 flex-1">
                  <div className="font-bold flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-heading font-black">
                      {smtpStatus.configured ? "Gmail SMTP Service Active & Connected" : "Gmail SMTP Setup Recommended"}
                    </span>
                    {smtpStatus.gmailUser ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-200/70 text-emerald-900 font-mono text-[10px] font-bold">
                        {smtpStatus.gmailUser}
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-200/80 text-amber-900 font-mono text-[10px] font-bold">
                        Pending Setup
                      </span>
                    )}
                  </div>
                  {smtpStatus.configured ? (
                    <p className="text-[11px] opacity-90 font-medium">
                      Nodemailer is configured with Gmail SMTP. Dispatching broadcasts will deliver real email messages straight into client inboxes!
                    </p>
                  ) : (
                    <div className="space-y-1 text-[11px] opacity-90 font-medium">
                      <p>
                        To deliver real email messages to subscriber inboxes via Nodemailer:
                      </p>
                      <ol className="list-decimal list-inside space-y-0.5 font-mono text-[10px] text-amber-950 font-semibold bg-amber-100/60 p-2 rounded-lg border border-amber-200">
                        <li>Go to Google Account Security → 2-Step Verification → <strong>App Passwords</strong></li>
                        <li>Create a 16-character App Password for "Mail"</li>
                        <li>Set <code>GMAIL_USER</code> and <code>GMAIL_APP_PASSWORD</code> in project secrets / .env</li>
                      </ol>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                    Target Audience / Segment *
                  </label>
                  <select
                    value={newsletterAudience}
                    onChange={(e: any) => setNewsletterAudience(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-bold font-mono focus:outline-none transition-all"
                  >
                    <option value="opted_in">
                      Opted-In Subscribers Only ({stats.optedInSubscribers} clients)
                    </option>
                    <option value="all">
                      All Registered Clients ({stats.totalClients} clients)
                    </option>
                    <optgroup label="Tag Segments (Opted-In & Tagged)">
                      {allExistingTags.map(tag => {
                        const count = clients.filter(c => c.emailOptIn && (c.tags || []).includes(tag)).length;
                        return (
                          <option key={`opted_in_tag:${tag}`} value={`opted_in_tag:${tag}`}>
                            🏷️ Opted-In & Tagged: '{tag}' ({count} clients)
                          </option>
                        );
                      })}
                    </optgroup>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                    Attach Incentive Bonus Embers
                  </label>
                  <select
                    value={newsletterBonusEmbers}
                    onChange={(e) => setNewsletterBonusEmbers(Number(e.target.value))}
                    className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-bold font-mono focus:outline-none transition-all"
                  >
                    <option value={0}>No Bonus Embers Attached</option>
                    <option value={25}>+25 Embers per recipient</option>
                    <option value={50}>+50 Embers per recipient</option>
                    <option value={100}>+100 Embers per recipient</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                  Campaign Subject Line *
                </label>
                <input
                  type="text"
                  value={newsletterSubject}
                  onChange={(e) => setNewsletterSubject(e.target.value)}
                  placeholder="e.g. ⚡ Mythic Armor Drop Code Inside!"
                  className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                  Preheader Teaser
                </label>
                <input
                  type="text"
                  value={newsletterPreheader}
                  onChange={(e) => setNewsletterPreheader(e.target.value)}
                  placeholder="e.g. Open for free bonus credits and new armor codes..."
                  className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                  Header Banner Image URL
                </label>
                <input
                  type="text"
                  value={newsletterBannerUrl}
                  onChange={(e) => setNewsletterBannerUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                  Newsletter Message Body *
                </label>
                <textarea
                  rows={6}
                  value={newsletterBody}
                  onChange={(e) => setNewsletterBody(e.target.value)}
                  placeholder="Write your newsletter update here..."
                  className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl p-3.5 text-xs font-medium focus:outline-none transition-all leading-relaxed"
                />
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between border-t border-gray-100 gap-3">
                <span className="text-[11px] text-gray-400 font-mono flex items-center gap-1">
                  <ShieldCheck size={14} className="text-emerald-500" />
                  <span>Target: {currentTargetClients.length} Recipients</span>
                </span>

                <button
                  type="button"
                  onClick={handleSendNewsletter}
                  disabled={isSendingBroadcast}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs uppercase tracking-wider shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-98"
                >
                  {isSendingBroadcast ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                  <span>Dispatch Newsletter ({currentTargetClients.length})</span>
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <span className="text-xs font-black uppercase tracking-wider font-mono text-gray-400 flex items-center gap-1.5">
                  <Eye size={14} className="text-amber-600" />
                  <span>Live Recipient Preview</span>
                </span>
                <span className="text-[10px] font-mono bg-amber-50 text-amber-800 px-2.5 py-0.5 rounded-full font-bold">
                  Target: {currentTargetClients.length} Clients
                </span>
              </div>

              <div className="bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 text-white p-5 space-y-4">
                {newsletterBannerUrl && (
                  <div className="h-36 rounded-xl overflow-hidden bg-slate-800 relative">
                    <img src={newsletterBannerUrl} alt="Banner" className="w-full h-full object-cover" />
                  </div>
                )}

                <div className="space-y-2">
                  <span className="text-[9px] font-mono font-bold uppercase tracking-widest text-amber-400">
                    Subject: {newsletterSubject}
                  </span>
                  <p className="text-[11px] text-slate-300 font-mono italic">
                    {newsletterPreheader}
                  </p>
                </div>

                <div className="bg-slate-950/80 rounded-xl p-4 border border-slate-800 text-xs whitespace-pre-wrap leading-relaxed text-slate-200">
                  {newsletterBody}
                </div>
              </div>
            </div>

            {/* Sent Broadcast History */}
            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                <span className="text-xs font-black uppercase tracking-wider font-mono text-gray-500 flex items-center gap-1.5">
                  <Clock size={14} className="text-amber-600" />
                  <span>Broadcast History ({newsletters.length})</span>
                </span>
              </div>

              {newsletters.length === 0 ? (
                <p className="text-xs text-gray-400 italic py-3 text-center">No previous broadcasts dispatched yet.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {newsletters.map(item => (
                    <div key={item.id} className="p-3 bg-gray-50 border border-gray-200 rounded-xl space-y-1 text-xs">
                      <div className="flex items-center justify-between font-bold text-gray-900">
                        <span className="truncate max-w-[200px]">{item.subject}</span>
                        <span className="text-[10px] font-mono text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                          {item.recipientCount} Recipients
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 font-mono">
                        Target: {item.targetAudienceLabel || item.targetAudience}
                      </p>
                      {item.bonusEmbers > 0 && (
                        <p className="text-[10px] text-emerald-700 font-bold font-mono">
                          🎁 +{item.bonusEmbers} Embers awarded per recipient
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : subTab === 'captured_leads' ? (
        /* DEDICATED SEPARATE CAPTURED EMAIL LEADS DIRECTORY */
        <div className="space-y-6">
          {/* Isolation Explanation Banner */}
          <div className="bg-linear-to-r from-stone-900 via-stone-850 to-stone-900 border border-amber-500/30 rounded-2xl p-6 text-stone-100 shadow-md">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-black uppercase font-mono tracking-wider">
                    <ShieldCheck size={12} className="text-amber-400" />
                    Isolated Marketing Collection: newsletter_subscribers
                  </span>
                  <span className="text-[11px] font-bold text-stone-400 font-mono">
                    Distinct from Clients Roster
                  </span>
                </div>
                <h3 className="text-xl font-heading font-black text-amber-100">
                  Captured Email Leads & Guild Prospects ({capturedLeads.length})
                </h3>
                <p className="text-xs text-stone-300 leading-relaxed font-sans">
                  This list captures prospective visitors from your <strong>15% Off Welcome Modal</strong>, <strong>Exit-Intent Lead Drawer</strong>, and <strong>Floating Guild Perks</strong>. These leads are kept strictly separate from registered client accounts until they purchase or create a customer profile.
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsAddLeadModalOpen(true)}
                  className="px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Add Lead</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportLeadsCsv}
                  className="px-4 py-2.5 bg-stone-800 hover:bg-stone-700 text-amber-300 border border-amber-400/30 font-bold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Download size={14} />
                  <span>Export Leads CSV</span>
                </button>
              </div>
            </div>
          </div>

          {/* KPI Metrics Deck */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs space-y-1">
              <div className="flex items-center justify-between text-gray-400 text-xs font-mono font-bold uppercase">
                <span>Total Captured Leads</span>
                <Mail size={16} className="text-amber-600" />
              </div>
              <div className="text-2xl font-black text-gray-900 font-mono">
                {capturedLeads.length.toLocaleString()}
              </div>
              <p className="text-[11px] text-gray-500 font-sans">
                Prospective emails collected via site triggers
              </p>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs space-y-1">
              <div className="flex items-center justify-between text-gray-400 text-xs font-mono font-bold uppercase">
                <span>Opted-In & Active</span>
                <CheckCircle2 size={16} className="text-emerald-600" />
              </div>
              <div className="text-2xl font-black text-emerald-700 font-mono">
                {capturedLeads.filter(l => l.emailOptIn !== false).length.toLocaleString()}
              </div>
              <p className="text-[11px] text-gray-500 font-sans">
                {capturedLeads.length > 0 
                  ? `${Math.round((capturedLeads.filter(l => l.emailOptIn !== false).length / capturedLeads.length) * 100)}% opt-in rate`
                  : '100% compliant opt-in'}
              </p>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs space-y-1">
              <div className="flex items-center justify-between text-gray-400 text-xs font-mono font-bold uppercase">
                <span>Converted to Clients</span>
                <Crown size={16} className="text-amber-500" />
              </div>
              <div className="text-2xl font-black text-amber-700 font-mono">
                {capturedLeads.filter(l => l.isConvertedClient).length.toLocaleString()}
              </div>
              <p className="text-[11px] text-gray-500 font-sans">
                Leads who subsequently registered or purchased
              </p>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs space-y-1">
              <div className="flex items-center justify-between text-gray-400 text-xs font-mono font-bold uppercase">
                <span>Active Prospects</span>
                <Sparkles size={16} className="text-indigo-600" />
              </div>
              <div className="text-2xl font-black text-indigo-700 font-mono">
                {capturedLeads.filter(l => !l.isConvertedClient).length.toLocaleString()}
              </div>
              <p className="text-[11px] text-gray-500 font-sans">
                Target audience for welcome discount & follow-ups
              </p>
            </div>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="relative w-full md:w-96">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search leads by email, name, or source..."
                value={leadsSearch}
                onChange={(e) => setLeadsSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
              />
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto flex-wrap justify-end">
              {/* Source Filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-gray-500 uppercase font-mono">Source:</span>
                <select
                  value={leadsSourceFilter}
                  onChange={(e) => setLeadsSourceFilter(e.target.value)}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="all">All Sources</option>
                  <option value="Welcome Modal">Welcome Modal (15% Off)</option>
                  <option value="Exit-Intent">Exit-Intent Modal</option>
                  <option value="Guild Perk">Guild Perk Tab</option>
                  <option value="Inline">Inline Newsletter Widget</option>
                  <option value="Manual">Manual Entry (Staff)</option>
                </select>
              </div>

              {/* Status Filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-gray-500 uppercase font-mono">Account:</span>
                <select
                  value={leadsStatusFilter}
                  onChange={(e) => setLeadsStatusFilter(e.target.value as any)}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="all">All Leads</option>
                  <option value="prospects">Active Prospects Only</option>
                  <option value="converted">Converted Clients Only</option>
                </select>
              </div>
            </div>
          </div>

          {/* Captured Leads Table */}
          <div className="bg-white border border-gray-200 rounded-2xl shadow-xs overflow-hidden">
            {(() => {
              const filtered = capturedLeads.filter(lead => {
                // Search query
                if (leadsSearch.trim()) {
                  const q = leadsSearch.toLowerCase();
                  const matchEmail = lead.email.toLowerCase().includes(q);
                  const matchName = (lead.displayName || '').toLowerCase().includes(q);
                  const matchSource = (lead.source || '').toLowerCase().includes(q);
                  if (!matchEmail && !matchName && !matchSource) return false;
                }
                // Source filter
                if (leadsSourceFilter !== 'all') {
                  if (!(lead.source || '').toLowerCase().includes(leadsSourceFilter.toLowerCase())) return false;
                }
                // Status filter
                if (leadsStatusFilter === 'prospects' && lead.isConvertedClient) return false;
                if (leadsStatusFilter === 'converted' && !lead.isConvertedClient) return false;

                return true;
              });

              if (filtered.length === 0) {
                return (
                  <div className="p-12 text-center text-gray-500 space-y-3">
                    <Mail size={36} className="mx-auto text-gray-300" />
                    <h4 className="font-bold text-gray-800 text-base">No captured email leads match your filters</h4>
                    <p className="text-xs text-gray-400 max-w-md mx-auto">
                      {capturedLeads.length === 0 
                        ? "Visitors who submit their email via the 15% Welcome Modal, Exit-Intent Trigger, or Floating Guild Perk will populate here in this dedicated list."
                        : "Try resetting your search query or source filter."}
                    </p>
                    {capturedLeads.length === 0 && (
                      <button
                        type="button"
                        onClick={() => setIsAddLeadModalOpen(true)}
                        className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl cursor-pointer"
                      >
                        Add Test Lead
                      </button>
                    )}
                  </div>
                );
              }

              return (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-400 font-mono font-bold uppercase text-[10px] tracking-wider">
                        <th className="py-3 px-4">Lead / Adventurer</th>
                        <th className="py-3 px-4">Capture Source</th>
                        <th className="py-3 px-4">Offer Unlocked</th>
                        <th className="py-3 px-4">Opt-In Status</th>
                        <th className="py-3 px-4">Captured Date</th>
                        <th className="py-3 px-4">Client Roster Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filtered.map(lead => (
                        <tr key={lead.id} className="hover:bg-amber-50/30 transition-colors">
                          {/* Lead / Adventurer */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-800 font-bold flex items-center justify-center shrink-0 uppercase text-xs">
                                {(lead.displayName || lead.email)[0]}
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-gray-900 truncate">
                                  {lead.displayName || 'Adventurer'}
                                </div>
                                <div className="text-[11px] text-gray-500 font-mono truncate flex items-center gap-1.5">
                                  <span>{lead.email}</span>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard(lead.email)}
                                    className="text-gray-400 hover:text-gray-700 transition-colors cursor-pointer"
                                    title="Copy Email"
                                  >
                                    <Copy size={11} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Source */}
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-stone-100 text-stone-700 border border-stone-200">
                              <Sparkles size={11} className="text-amber-500" />
                              <span>{lead.source || 'Website Capture'}</span>
                            </span>
                          </td>

                          {/* Offer Unlocked */}
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center gap-1 font-mono font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                              <Tag size={10} />
                              <span>{lead.offerCode || 'FORGE15'} (15% Off)</span>
                            </span>
                          </td>

                          {/* Opt-In Status */}
                          <td className="py-3 px-4">
                            {lead.emailOptIn !== false ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-bold text-[10px]">
                                <Check size={11} /> Opted-In
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full font-bold text-[10px]">
                                Unsubscribed
                              </span>
                            )}
                          </td>

                          {/* Captured Date */}
                          <td className="py-3 px-4 text-gray-500 font-mono text-[11px]">
                            {lead.rawDate 
                              ? new Date(lead.rawDate).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric'
                                })
                              : 'Recent'}
                          </td>

                          {/* Client Roster Status */}
                          <td className="py-3 px-4">
                            {lead.isConvertedClient ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px] font-black uppercase font-mono tracking-wider">
                                <Crown size={11} className="text-amber-600" />
                                <span>Converted Client</span>
                              </span>
                            ) : (
                              <div className="flex items-center gap-2">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 text-[10px] font-bold">
                                  Prospect Only
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handlePromoteLeadToClient(lead)}
                                  className="text-[10px] font-bold text-amber-700 hover:text-amber-900 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded border border-amber-300 transition-colors cursor-pointer"
                                  title="Create a registered customer profile for this lead"
                                >
                                  + Create Profile
                                </button>
                              </div>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => copyToClipboard(lead.email)}
                                className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer"
                                title="Copy Email Address"
                              >
                                <Copy size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteLead(lead.id, lead.email)}
                                className="p-1.5 rounded-lg text-red-400 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                                title="Remove from Captured Leads List"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        </div>
      ) : subTab === 'tags' ? (
        /* CUSTOMER TAGS & UNIVERSAL DISCOUNT RULES DIRECTORY VIEW */
        <div className="space-y-6">
          {/* Top Metric Cards & Quick Action */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs space-y-1">
              <div className="flex items-center justify-between text-gray-400 text-xs font-mono font-bold uppercase">
                <span>Unique Tags in Use</span>
                <Tag size={16} className="text-amber-600" />
              </div>
              <div className="text-2xl font-black text-gray-900 font-heading">
                {allExistingTags.length}
              </div>
              <p className="text-[11px] text-gray-500 font-medium">Customer classification tags</p>
            </div>

            <div className="bg-linear-to-br from-amber-50 to-orange-50/50 border border-amber-200 rounded-2xl p-5 shadow-xs space-y-1">
              <div className="flex items-center justify-between text-amber-800 text-xs font-mono font-bold uppercase">
                <span>Automated Discounts</span>
                <Sparkles size={16} className="text-amber-600" />
              </div>
              <div className="text-2xl font-black text-amber-950 font-heading">
                {tagRules.filter(r => r.active !== false && r.discountPercent > 0).length} Rules
              </div>
              <p className="text-[11px] text-amber-800 font-medium">Auto-deducted at checkout</p>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs space-y-1">
              <div className="flex items-center justify-between text-gray-400 text-xs font-mono font-bold uppercase">
                <span>Standard Tags</span>
                <Layers size={16} className="text-slate-600" />
              </div>
              <div className="text-2xl font-black text-gray-900 font-heading">
                {tagDirectory.filter(t => !t.isAutomated).length}
              </div>
              <p className="text-[11px] text-gray-500 font-medium">Informational & segments</p>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs space-y-1">
              <div className="flex items-center justify-between text-gray-400 text-xs font-mono font-bold uppercase">
                <span>Total Assignments</span>
                <Users size={16} className="text-emerald-600" />
              </div>
              <div className="text-2xl font-black text-gray-900 font-heading">
                {clients.reduce((acc, c) => acc + (c.tags?.length || 0), 0)}
              </div>
              <p className="text-[11px] text-gray-500 font-medium">Active tags on customer profiles</p>
            </div>
          </div>

          {/* Search, Filter Bar & Create Rule CTA */}
          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex-1 relative max-w-md">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search tags or discount rules..."
                  value={tagDirectorySearch}
                  onChange={(e) => setTagDirectorySearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl text-xs font-medium focus:outline-none transition-all"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex rounded-xl bg-gray-100 p-1 border border-gray-200 text-xs font-bold font-mono">
                  <button
                    type="button"
                    onClick={() => setTagDirectoryFilter('all')}
                    className={cn(
                      "px-3 py-1.5 rounded-lg transition-all cursor-pointer",
                      tagDirectoryFilter === 'all'
                        ? "bg-white text-gray-900 shadow-2xs"
                        : "text-gray-500 hover:text-gray-800"
                    )}
                  >
                    All ({tagDirectory.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTagDirectoryFilter('automated')}
                    className={cn(
                      "px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1",
                      tagDirectoryFilter === 'automated'
                        ? "bg-amber-500 text-white shadow-2xs font-black"
                        : "text-gray-500 hover:text-amber-800"
                    )}
                  >
                    <Sparkles size={12} />
                    <span>Automated ({tagDirectory.filter(t => t.isAutomated).length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTagDirectoryFilter('standard')}
                    className={cn(
                      "px-3 py-1.5 rounded-lg transition-all cursor-pointer",
                      tagDirectoryFilter === 'standard'
                        ? "bg-white text-gray-900 shadow-2xs"
                        : "text-gray-500 hover:text-gray-800"
                    )}
                  >
                    Standard ({tagDirectory.filter(t => !t.isAutomated).length})
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenCreateRule()}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs uppercase tracking-wider shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Plus size={14} />
                  <span>New Tag Discount Rule</span>
                </button>
              </div>
            </div>
          </div>

          {/* Tag Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredTagDirectory.length === 0 ? (
              <div className="col-span-full bg-white border border-gray-200 rounded-2xl p-12 text-center text-gray-500 space-y-2">
                <Tag size={32} className="mx-auto text-gray-400" />
                <h4 className="font-bold text-gray-900">No matching tags found</h4>
                <p className="text-xs">Try adjusting your search query or filter criteria.</p>
              </div>
            ) : (
              filteredTagDirectory.map(item => (
                <div
                  key={item.name}
                  className={cn(
                    "bg-white border rounded-2xl p-5 shadow-xs space-y-4 flex flex-col justify-between transition-all hover:shadow-md",
                    item.isAutomated 
                      ? "border-amber-300 ring-1 ring-amber-200/60 bg-linear-to-b from-amber-50/20 to-white" 
                      : "border-gray-200"
                  )}
                >
                  <div className="space-y-3">
                    {/* Header: Badge & Status */}
                    <div className="flex items-start justify-between gap-2">
                      <CustomerTagBadge
                        tag={item.name}
                        rules={tagRules}
                        showRulePill
                        size="md"
                      />

                      {item.isAutomated ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black font-mono tracking-wider">
                          <Sparkles size={11} className="text-amber-600" />
                          <span>{item.rule?.discountPercent}% AUTO-OFF</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200 text-[10px] font-mono font-medium">
                          Standard Tag
                        </span>
                      )}
                    </div>

                    {/* Automation / Description info */}
                    {item.isAutomated && item.rule ? (
                      <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-950 text-xs space-y-1">
                        <div className="font-bold flex items-center gap-1 text-[11px] uppercase tracking-wider font-mono text-amber-900">
                          <Percent size={12} className="text-amber-600" />
                          <span>Universal Auto-Discount Perk</span>
                        </div>
                        <p className="text-[11px] leading-relaxed text-amber-900/90">
                          {item.rule.description || `Customers with this tag automatically get ${item.rule.discountPercent}% off their cart and checkout total.`}
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-gray-500 leading-relaxed">
                        Standard organizational tag for audience filtering and newsletter targeting.
                      </p>
                    )}

                    {/* Assigned Customers Preview */}
                    <div className="space-y-1.5 pt-1 border-t border-gray-100">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-gray-400 font-bold uppercase tracking-wider">Assigned Customers:</span>
                        <span className={cn(
                          "font-black px-2 py-0.5 rounded-full text-[10px]",
                          item.clientCount > 0 ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-gray-100 text-gray-500"
                        )}>
                          {item.clientCount} customer{item.clientCount !== 1 ? 's' : ''}
                        </span>
                      </div>

                      {item.clientCount > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {item.clients.slice(0, 4).map(c => (
                            <span
                              key={c.uid}
                              className="text-[10px] font-mono bg-gray-100 text-gray-700 px-2 py-0.5 rounded-md border border-gray-200 truncate max-w-[140px]"
                              title={c.displayName || c.email || c.uid}
                            >
                              {c.displayName || c.email?.split('@')[0] || c.uid.slice(0, 6)}
                            </span>
                          ))}
                          {item.clientCount > 4 && (
                            <span className="text-[10px] font-mono text-gray-400 pt-0.5">
                              +{item.clientCount - 4} more
                            </span>
                          )}
                        </div>
                      ) : (
                        <p className="text-[11px] text-gray-400 italic">No customers currently tagged.</p>
                      )}
                    </div>
                  </div>

                  {/* Actions Footer */}
                  <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTagFilter(item.name);
                        setSubTab('roster');
                      }}
                      className="px-3 py-1.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-bold font-mono transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Users size={12} />
                      <span>View in Roster</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAssignModalTag(item.name);
                          setAssignCustomerSearch('');
                        }}
                        className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 hover:text-gray-900 cursor-pointer transition-colors"
                        title={`Manage customers with '${item.name}' tag`}
                      >
                        <UserPlus size={14} />
                      </button>

                      {item.isAutomated && item.rule ? (
                        <button
                          type="button"
                          onClick={() => handleOpenEditRule(item.rule!)}
                          className="p-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 cursor-pointer transition-colors"
                          title="Edit discount rule"
                        >
                          <Pencil size={14} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenCreateRule(item.name)}
                          className="p-1.5 rounded-lg border border-gray-200 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-200 text-gray-400 cursor-pointer transition-colors"
                          title="Attach discount rule to this tag"
                        >
                          <Sparkles size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Tag-Based Automated Discount How-It-Works Educational Box */}
          <div className="bg-slate-900 text-white rounded-2xl p-6 border border-slate-800 shadow-lg space-y-4">
            <div className="flex items-center gap-2 text-amber-400">
              <Sparkles size={18} />
              <h4 className="font-heading font-black text-base text-white">How Universal Tag Discounts Work in Guild Shop</h4>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-800/70 border border-slate-700/60 space-y-2">
                <div className="font-bold text-amber-400 font-mono flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
                  <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">1</span>
                  <span>Assign Tag to Customer</span>
                </div>
                <p className="text-slate-300 leading-relaxed text-[11px]">
                  Add the <strong>"Friends & Family Discount"</strong> tag (or any configured discount tag) to a customer's profile in the CRM or during account onboarding.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-800/70 border border-slate-700/60 space-y-2">
                <div className="font-bold text-amber-400 font-mono flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
                  <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">2</span>
                  <span>Immediate VIP Visibility</span>
                </div>
                <p className="text-slate-300 leading-relaxed text-[11px]">
                  When the customer logs in, their <strong>Account Portal</strong> and slide-out <strong>Shopping Cart</strong> immediately display their active 10% VIP badge and discounted subtotal.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-800/70 border border-slate-700/60 space-y-2">
                <div className="font-bold text-amber-400 font-mono flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
                  <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">3</span>
                  <span>Automated Checkout Deduction</span>
                </div>
                <p className="text-slate-300 leading-relaxed text-[11px]">
                  During checkout, the 10% discount is deducted automatically from their order subtotal before shipping and taxes—no promo coupon code required!
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* CUSTOMER ROSTER & DETAIL VIEW */
        <div>
          {loading ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center space-y-3">
              <Loader2 size={32} className="animate-spin text-amber-600 mx-auto" />
              <p className="text-xs font-mono text-gray-500">Loading customer roster from database...</p>
            </div>
          ) : error ? (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-rose-800 space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <AlertCircle size={18} className="text-rose-600" />
                <span>Database Warning</span>
              </div>
              <p className="text-xs text-rose-700">{error}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Roster Column */}
              <div className="lg:col-span-4 bg-white border border-gray-200 rounded-2xl p-4 shadow-xs flex flex-col h-[820px]">
                <div className="space-y-3 pb-3 border-b border-gray-100">
                  <div className="relative">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search customers..."
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl text-xs font-medium focus:outline-none transition-all"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold text-gray-400 uppercase">
                      <Filter size={12} className="text-amber-600" />
                      <span>Tag Filter:</span>
                    </div>
                    <select
                      value={tagFilter}
                      onChange={(e) => setTagFilter(e.target.value)}
                      className="bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-gray-700 focus:outline-none"
                    >
                      <option value="all">All Tags ({clients.length})</option>
                      {allExistingTags.map(tag => {
                        const rule = tagRules.find(r => normalizeTag(r.tag) === normalizeTag(tag) && r.active !== false && r.discountPercent > 0);
                        const count = clients.filter(c => (c.tags || []).some(t => normalizeTag(t) === normalizeTag(tag))).length;
                        return (
                          <option key={tag} value={tag}>
                            {rule ? `⚡ [${rule.discountPercent}% OFF] ${tag}` : `🏷️ ${tag}`} ({count})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2 pt-3 pr-1">
                  {filteredClients.length === 0 ? (
                    <div className="p-8 text-center text-xs text-gray-400 border border-dashed border-gray-200 rounded-2xl bg-gray-50/50">
                      No matching customers found.
                    </div>
                  ) : (
                    filteredClients.map((client) => {
                      const isSelected = selectedClient?.uid === client.uid;
                      return (
                        <div
                          key={client.uid}
                          onClick={() => handleSelectClient(client)}
                          className={cn(
                            "p-3 rounded-xl border text-left cursor-pointer transition-all flex items-start justify-between gap-3 group relative",
                            isSelected
                              ? "bg-amber-50/80 border-amber-300 shadow-2xs"
                              : "bg-white border-gray-200 hover:border-gray-300 hover:bg-gray-50/60"
                          )}
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <div className="w-8 h-8 rounded-full bg-gray-100 border border-gray-300 flex items-center justify-center font-bold text-gray-700 shrink-0 text-xs mt-0.5">
                              {client.displayName ? client.displayName.charAt(0).toUpperCase() : (client.email ? client.email.charAt(0).toUpperCase() : 'C')}
                            </div>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <h4 className="font-bold text-xs text-gray-900 truncate group-hover:text-amber-800 transition-colors">
                                {client.displayName || 'Unnamed Customer'}
                              </h4>
                              <p className="text-[11px] text-gray-500 truncate font-mono">
                                {client.email || 'No email'}
                              </p>

                              {client.tags && client.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1 pt-1">
                                  {client.tags.slice(0, 3).map(t => (
                                    <CustomerTagBadge key={t} tag={t} rules={tagRules} size="xs" />
                                  ))}
                                  {client.tags.length > 3 && (
                                    <span className="text-[9px] text-gray-400 font-mono">+{client.tags.length - 3}</span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className={cn(
                              "text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border",
                              client.emailOptIn 
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                                : "bg-gray-100 text-gray-500 border-gray-200"
                            )}>
                              {client.emailOptIn ? "Subscribed" : "Unsubscribed"}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right Column: Customer Profile View */}
              <div className="lg:col-span-8 space-y-6">
                {selectedClient ? (
                  <div className="space-y-6">
                    {/* BREADCRUMB & TOP HEADER */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-100/80 p-3 rounded-2xl border border-gray-200">
                      <div className="flex items-center gap-2 text-xs font-mono text-gray-600">
                        <span className="cursor-pointer hover:underline text-gray-500" onClick={() => setSelectedClient(null)}>
                          Customers
                        </span>
                        <ChevronRight size={14} className="text-gray-400" />
                        <span className="font-bold text-gray-900">
                          {selectedClient.displayName || 'Cameron Ashby Ashby'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* More Actions Dropdown */}
                        <div className="relative">
                          <button
                            onClick={() => setShowMoreActions(!showMoreActions)}
                            className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-1 cursor-pointer shadow-2xs"
                          >
                            <span>More actions</span>
                            <ChevronRight size={12} className="rotate-90 text-gray-500" />
                          </button>

                          {showMoreActions && (
                            <div className="absolute right-0 mt-1 w-48 bg-white border border-gray-200 rounded-xl shadow-lg z-20 py-1 text-xs text-gray-700">
                              <button
                                onClick={() => {
                                  if (selectedClient.email) copyToClipboard(selectedClient.email);
                                  setShowMoreActions(false);
                                }}
                                className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-2 cursor-pointer"
                              >
                                <Copy size={13} />
                                <span>Copy customer email</span>
                              </button>
                              <button
                                onClick={() => handleGrantBonusCredits(selectedClient, 100)}
                                className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-2 cursor-pointer"
                              >
                                <Gift size={13} className="text-amber-600" />
                                <span>Grant +100 Store Credits (+$10.00 USD)</span>
                              </button>
                              {onNavigateToRoles && (
                                <button
                                  onClick={() => {
                                    setShowMoreActions(false);
                                    onNavigateToRoles();
                                  }}
                                  className="w-full text-left px-3 py-2 hover:bg-amber-50 text-amber-900 flex items-center gap-2 cursor-pointer font-bold border-t border-gray-100"
                                >
                                  <Crown size={13} className="text-amber-600" />
                                  <span>Assign / Manage Roles (RBAC)</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Prev / Next Arrows */}
                        <div className="flex border border-gray-300 rounded-lg bg-white overflow-hidden shadow-2xs">
                          <button
                            onClick={handlePrevClient}
                            disabled={currentClientIndex <= 0}
                            className="p-1.5 hover:bg-gray-100 disabled:opacity-30 border-r border-gray-200 cursor-pointer"
                            title="Previous Customer"
                          >
                            <ChevronLeft size={14} />
                          </button>
                          <button
                            onClick={handleNextClient}
                            disabled={currentClientIndex >= filteredClients.length - 1}
                            className="p-1.5 hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
                            title="Next Customer"
                          >
                            <ChevronRight size={14} />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* CUSTOMER METRIC SUMMARY BAR (Top 4 Boxes) */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-white border border-gray-200 rounded-2xl p-4 shadow-2xs">
                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-gray-500 border-b border-dashed border-gray-300 inline-block">
                          Amount spent
                        </span>
                        <p className="text-lg font-heading font-black text-gray-900">
                          ${totalSpent.toFixed(2)}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-gray-500 border-b border-dashed border-gray-300 inline-block">
                          Orders
                        </span>
                        <p className="text-lg font-heading font-black text-gray-900">
                          {orderCount}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-gray-500 border-b border-dashed border-gray-300 inline-block">
                          Customer since
                        </span>
                        <p className="text-sm font-medium text-gray-900 pt-0.5">
                          {getCustomerSinceText(selectedClient.createdAt)}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-gray-500 border-b border-dashed border-gray-300 inline-block">
                          RFM group
                        </span>
                        <div className="pt-0.5">
                          <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-800 border border-gray-300 text-[11px] font-semibold">
                            {getRfmGroup(totalSpent, orderCount)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* MAIN 2-COLUMN LAYOUT */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                      
                      {/* LEFT COLUMN (Last Order, Metafields, Timeline) */}
                      <div className="md:col-span-7 space-y-6">

                        {/* CARD 1: LAST ORDER PLACED */}
                        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-2xs space-y-4">
                          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <h4 className="font-bold text-sm text-gray-900">Last order placed</h4>
                            <span className="text-xs font-semibold text-gray-500">
                              {clientOrders.length} total orders
                            </span>
                          </div>

                          {lastOrder ? (
                            <div className="space-y-4">
                              <div className="flex items-center justify-between">
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-sm text-gray-900 font-mono">
                                      #{lastOrder.id.slice(0, 8)}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                      Paid
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 text-[10px] font-bold">
                                      {lastOrder.status === 'delivered' ? 'Fulfilled' : lastOrder.status}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-gray-500">
                                    April 3, 2026 at 3:21 pm from Online Store
                                  </p>
                                </div>

                                <div className="text-right font-heading font-black text-base text-gray-900">
                                  ${lastOrder.total.toFixed(2)}
                                </div>
                              </div>

                              {/* Order Line Items */}
                              <div className="space-y-3 pt-2 border-t border-gray-100">
                                {lastOrder.items.map((item, idx) => (
                                  <div key={idx} className="flex items-center justify-between gap-3 text-xs">
                                    <div className="flex items-center gap-3">
                                      <div className="w-10 h-10 bg-gray-100 border border-gray-200 rounded-lg flex items-center justify-center shrink-0 text-gray-400">
                                        <Package size={18} />
                                      </div>
                                      <div>
                                        <p className="font-bold text-gray-900 leading-tight">
                                          {item.name}
                                        </p>
                                        <span className="text-[10px] text-gray-500">
                                          {item.size || 'Khaki / L'}
                                        </span>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-6">
                                      <span className="text-gray-500 font-mono text-xs">x {item.quantity}</span>
                                      <span className="font-mono font-bold text-gray-900">${(item.price * item.quantity).toFixed(2)}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>

                              {/* Action buttons */}
                              <div className="pt-3 flex justify-end gap-2 border-t border-gray-100">
                                <button
                                  onClick={() => setViewAllOrdersModal(!viewAllOrdersModal)}
                                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold rounded-xl cursor-pointer"
                                >
                                  {viewAllOrdersModal ? "Hide all orders" : "View all orders"}
                                </button>
                                <button
                                  onClick={() => setSelectedOrder(lastOrder)}
                                  className="px-4 py-2 bg-gray-900 hover:bg-black text-white text-xs font-bold rounded-xl cursor-pointer"
                                >
                                  Edit tracking
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="p-6 text-center text-xs text-gray-400 border border-dashed border-gray-200 rounded-xl">
                              No orders placed by this customer yet.
                            </div>
                          )}
                        </div>

                        {/* CARD 2: METAFIELDS */}
                        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-2xs space-y-3">
                          <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                            <h4 className="font-bold text-sm text-gray-900">Metafields</h4>
                            <div className="flex items-center gap-3 text-xs">
                              <button className="text-gray-600 hover:underline cursor-pointer">View all</button>
                              <button
                                onClick={() => setIsAddingMetafield(!isAddingMetafield)}
                                className="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-800 font-semibold cursor-pointer"
                              >
                                Add definition
                              </button>
                            </div>
                          </div>

                          <div className="space-y-2 text-xs">
                            {Object.entries(clientMetafields).map(([k, v]) => (
                              <div key={k} className="flex justify-between items-center py-1.5 border-b border-gray-50">
                                <span className="font-medium text-gray-700">{k}</span>
                                <span className="bg-gray-100 text-gray-800 px-2.5 py-1 rounded-md font-mono text-[11px]">
                                  {v}
                                </span>
                              </div>
                            ))}
                          </div>

                          {isAddingMetafield && (
                            <div className="pt-2 border-t border-gray-100 space-y-2">
                              <input
                                type="text"
                                placeholder="Key (e.g. Preferred Class)"
                                value={newMetaKey}
                                onChange={(e) => setNewMetaKey(e.target.value)}
                                className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs"
                              />
                              <input
                                type="text"
                                placeholder="Value (e.g. Paladin)"
                                value={newMetaValue}
                                onChange={(e) => setNewMetaValue(e.target.value)}
                                className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs"
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setIsAddingMetafield(false)}
                                  className="px-3 py-1 text-xs text-gray-500 hover:bg-gray-100 rounded-lg"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={handleAddMetafield}
                                  disabled={metaSaving}
                                  className="px-3 py-1 bg-amber-600 text-white text-xs font-bold rounded-lg"
                                >
                                  Save Metafield
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* CARD 3: TIMELINE & ACTIVITY LOG */}
                        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-2xs space-y-4">
                          <h4 className="font-bold text-sm text-gray-900 border-b border-gray-100 pb-2">Timeline</h4>

                          {/* Leave a comment box */}
                          <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-3">
                            <textarea
                              rows={2}
                              placeholder="Leave a comment..."
                              value={commentText}
                              onChange={(e) => setCommentText(e.target.value)}
                              className="w-full bg-transparent text-xs focus:outline-none resize-none font-medium text-gray-800"
                            />

                            <div className="flex items-center justify-between border-t border-gray-200/60 pt-2">
                              <div className="flex items-center gap-2 text-gray-400">
                                <button type="button" className="hover:text-gray-600 p-1 cursor-pointer"><Smile size={14} /></button>
                                <button type="button" className="hover:text-gray-600 p-1 cursor-pointer"><AtSign size={14} /></button>
                                <button type="button" className="hover:text-gray-600 p-1 cursor-pointer"><Paperclip size={14} /></button>
                              </div>

                              <button
                                type="button"
                                onClick={handlePostComment}
                                disabled={!commentText.trim() || commentPosting}
                                className="px-4 py-1.5 bg-gray-300 hover:bg-gray-900 hover:text-white disabled:opacity-50 text-gray-700 text-xs font-bold rounded-lg transition-all cursor-pointer"
                              >
                                Post
                              </button>
                            </div>
                          </div>

                          <div className="text-[11px] text-gray-400 font-mono text-center">
                            Only you and other staff can see comments
                          </div>

                          {/* Timeline events feed */}
                          <div className="space-y-4 relative before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-gray-200 pl-8">
                            {timelineList.map(item => (
                              <div key={item.id} className="relative space-y-1">
                                <div className="absolute -left-[27px] top-1.5 w-3.5 h-3.5 rounded-full bg-gray-400 border-2 border-white" />
                                <div className="text-xs text-gray-800 font-medium leading-tight">
                                  {item.title}{' '}
                                  {item.badge && (
                                    <span className="bg-gray-100 text-gray-700 px-1.5 py-0.5 rounded font-mono font-bold text-[10px]">
                                      {item.badge}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-3 text-[11px] text-gray-400 font-mono">
                                  <span>{item.timestamp}</span>
                                  {item.actionText && (
                                    <button className="text-xs text-gray-700 hover:underline font-bold cursor-pointer">
                                      {item.actionText}
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                      </div>

                      {/* RIGHT SIDEBAR COLUMN (Customer Info, Address, Store Credit, Tags, Notes) */}
                      <div className="md:col-span-5 space-y-5">

                        {/* CARD 1: CUSTOMER CONTACT & ADDRESS */}
                        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-2xs space-y-4">
                          <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                            <h4 className="font-bold text-sm text-gray-900">Customer</h4>
                            <MoreHorizontal size={16} className="text-gray-400 cursor-pointer" />
                          </div>

                          {/* Contact information */}
                          <div className="space-y-1">
                            <span className="text-xs font-bold text-gray-800 block">Contact information</span>
                            <div className="flex items-center justify-between text-xs text-amber-700">
                              <span className="underline truncate">{selectedClient.email || 'No email specified'}</span>
                              <button
                                onClick={() => selectedClient.email && copyToClipboard(selectedClient.email)}
                                className="p-1 hover:bg-gray-100 rounded text-gray-500 cursor-pointer shrink-0"
                                title="Copy Email"
                              >
                                {copiedEmail ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                              </button>
                            </div>
                            <p className="text-[11px] text-gray-500">Will receive notifications in English</p>
                          </div>

                          {/* Default address */}
                          <div className="space-y-1 pt-2 border-t border-gray-100">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-gray-800">Default address</span>
                              <button
                                onClick={() => setIsEditingAddress(!isEditingAddress)}
                                className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-gray-700 cursor-pointer"
                              >
                                <Pencil size={13} />
                              </button>
                            </div>

                            {isEditingAddress ? (
                              <div className="space-y-2 pt-2">
                                <input
                                  type="text"
                                  value={addressName}
                                  onChange={(e) => setAddressName(e.target.value)}
                                  placeholder="Full Name"
                                  className="w-full bg-gray-50 border border-gray-200 rounded px-2.5 py-1 text-xs"
                                />
                                <input
                                  type="text"
                                  value={addressStreet}
                                  onChange={(e) => setAddressStreet(e.target.value)}
                                  placeholder="Street"
                                  className="w-full bg-gray-50 border border-gray-200 rounded px-2.5 py-1 text-xs"
                                />
                                <div className="grid grid-cols-2 gap-2">
                                  <input
                                    type="text"
                                    value={addressCity}
                                    onChange={(e) => setAddressCity(e.target.value)}
                                    placeholder="City"
                                    className="bg-gray-50 border border-gray-200 rounded px-2.5 py-1 text-xs"
                                  />
                                  <input
                                    type="text"
                                    value={addressState}
                                    onChange={(e) => setAddressState(e.target.value)}
                                    placeholder="State"
                                    className="bg-gray-50 border border-gray-200 rounded px-2.5 py-1 text-xs"
                                  />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  <input
                                    type="text"
                                    value={addressZip}
                                    onChange={(e) => setAddressZip(e.target.value)}
                                    placeholder="Zip"
                                    className="bg-gray-50 border border-gray-200 rounded px-2.5 py-1 text-xs"
                                  />
                                  <input
                                    type="text"
                                    value={addressPhone}
                                    onChange={(e) => setAddressPhone(e.target.value)}
                                    placeholder="Phone"
                                    className="bg-gray-50 border border-gray-200 rounded px-2.5 py-1 text-xs"
                                  />
                                </div>
                                <div className="flex justify-end gap-2 pt-1">
                                  <button
                                    onClick={() => setIsEditingAddress(false)}
                                    className="px-2.5 py-1 text-xs text-gray-500 hover:bg-gray-100 rounded"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    onClick={handleSaveAddress}
                                    disabled={addressSaving}
                                    className="px-3 py-1 bg-gray-900 text-white text-xs font-bold rounded"
                                  >
                                    Save
                                  </button>
                                </div>
                              </div>
                            ) : (
                              (addressStreet || addressCity) ? (
                                <div className="text-xs text-gray-600 space-y-0.5 leading-tight">
                                  {addressName && <p className="font-semibold text-gray-900">{addressName}</p>}
                                  <p>{addressStreet}</p>
                                  <p>{[addressCity, addressState, addressZip].filter(Boolean).join(' ')}</p>
                                  {addressCountry && <p>{addressCountry}</p>}
                                  {addressPhone && <p>{addressPhone}</p>}
                                </div>
                              ) : (
                                <div className="text-xs text-gray-400 py-1 flex items-center justify-between">
                                  <span className="italic">No address on file</span>
                                  <button
                                    type="button"
                                    onClick={() => setIsEditingAddress(true)}
                                    className="text-amber-600 hover:text-amber-700 text-[11px] font-bold cursor-pointer"
                                  >
                                    + Add address
                                  </button>
                                </div>
                              )
                            )}
                          </div>

                          {/* Marketing subscriptions */}
                          <div className="space-y-1 pt-2 border-t border-gray-100">
                            <span className="text-xs font-bold text-gray-800 block">Marketing subscriptions</span>
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-gray-600">Email</span>
                              <span className={cn(
                                "px-2 py-0.5 rounded-full text-[10px] font-bold",
                                selectedClient.emailOptIn ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-600"
                              )}>
                                {selectedClient.emailOptIn ? "Subscribed" : "Unsubscribed"}
                              </span>
                            </div>
                          </div>

                          {/* Tax details */}
                          <div className="space-y-1 pt-2 border-t border-gray-100">
                            <span className="text-xs font-bold text-gray-800 block">Tax details</span>
                            <select
                              value={taxSetting}
                              onChange={(e) => handleTaxChange(e.target.value)}
                              className="bg-transparent text-xs text-gray-700 font-medium focus:outline-none cursor-pointer"
                            >
                              <option value="Collect tax">Collect tax</option>
                              <option value="Tax exempt">Tax exempt</option>
                            </select>
                          </div>
                        </div>

                        {/* CARD 2: STORE CREDIT / FORGE EMBERS */}
                        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-2xs space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                              <span className="text-xs font-bold text-gray-800 block">Store credit</span>
                              <span className="text-[10px] text-gray-400 font-mono">10 Embers = $1.00 USD</span>
                            </div>
                            <button
                              onClick={() => setIsEditingPointsInline(!isEditingPointsInline)}
                              className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-gray-700 cursor-pointer"
                              title="Edit Embers / Store Credit"
                            >
                              <Pencil size={13} />
                            </button>
                          </div>

                          {isEditingPointsInline ? (
                            <div className="space-y-2 pt-1">
                              <div className="flex items-center gap-2">
                                <input
                                  type="number"
                                  value={editingPoints ?? 0}
                                  onChange={(e) => setEditingPoints(Number(e.target.value))}
                                  className="w-28 bg-gray-50 border border-gray-200 rounded px-2.5 py-1.5 text-xs font-mono font-bold focus:outline-none focus:border-amber-500"
                                />
                                <span className="text-xs font-bold text-amber-700 font-mono">
                                  Embers = ${(Number(editingPoints || 0) * 0.10).toFixed(2)} USD
                                </span>
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={handleSavePoints}
                                  disabled={pointsSaving}
                                  className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded flex items-center gap-1 cursor-pointer"
                                >
                                  {pointsSaving ? <Loader2 size={12} className="animate-spin" /> : null}
                                  <span>Save Embers</span>
                                </button>
                                <button
                                  onClick={() => setIsEditingPointsInline(false)}
                                  className="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium rounded cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between text-xs font-medium text-gray-900 cursor-pointer group" onClick={() => setIsEditingPointsInline(true)}>
                              <span className="font-bold text-gray-900">
                                ${((selectedClient.smileCredits || 0) * 0.10).toFixed(2)} USD <span className="text-gray-500 font-normal">({selectedClient.smileCredits || 0} Embers)</span>
                              </span>
                              <ChevronRight size={14} className="text-gray-400 group-hover:text-amber-600 transition-colors" />
                            </div>
                          )}
                        </div>

                        {/* CARD 3: TAGS & UNIVERSAL DISCOUNT INTEGRATION */}
                        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-2xs space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <Tag size={14} className="text-amber-600" />
                              <span className="text-xs font-bold text-gray-800">Customer Tags</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSubTab('tags')}
                              className="text-[10px] font-mono text-amber-700 hover:text-amber-900 font-bold hover:underline cursor-pointer"
                            >
                              Manage Rules →
                            </button>
                          </div>

                          {/* Active Universal Tag Discount Notification */}
                          {clientTags.some(t => {
                            const rule = tagRules.find(r => normalizeTag(r.tag) === normalizeTag(t) && r.active !== false && r.discountPercent > 0);
                            return !!rule;
                          }) && (
                            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-center gap-2">
                              <Sparkles size={14} className="text-amber-600 shrink-0" />
                              <span className="font-medium">
                                <strong>VIP Universal Discount Active:</strong> 10% auto-deducted at checkout and displayed in customer portal.
                              </span>
                            </div>
                          )}

                          {/* Tag Chips */}
                          <div className="flex flex-wrap gap-1.5 min-h-[32px]">
                            {clientTags.length === 0 ? (
                              <span className="text-xs text-gray-400 italic">No tags assigned.</span>
                            ) : (
                              clientTags.map(tag => (
                                <CustomerTagBadge
                                  key={tag}
                                  tag={tag}
                                  rules={tagRules}
                                  showRulePill
                                  onRemove={() => handleRemoveTagFromClient(tag)}
                                  size="sm"
                                />
                              ))
                            )}
                          </div>

                          <div className="space-y-2">
                            <input
                              type="text"
                              placeholder="Type tag & press enter..."
                              value={tagInput}
                              onChange={(e) => setTagInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddTagToClient(tagInput);
                                }
                              }}
                              className="w-full bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-amber-500 font-medium"
                            />

                            {/* Preset Quick Tags */}
                            <div className="space-y-1 pt-1">
                              <span className="text-[10px] font-mono text-gray-400 font-bold uppercase tracking-wider block">
                                Quick Add Presets:
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {PRESET_TAGS.map(preset => {
                                  const isAssigned = clientTags.some(t => normalizeTag(t) === normalizeTag(preset));
                                  if (isAssigned) return null;
                                  return (
                                    <button
                                      key={preset}
                                      type="button"
                                      onClick={() => handleAddTagToClient(preset)}
                                      className="cursor-pointer hover:scale-105 active:scale-95 transition-transform"
                                      title={`Add tag: ${preset}`}
                                    >
                                      <CustomerTagBadge tag={preset} rules={tagRules} size="xs" showRulePill />
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* CARD 4: NOTES */}
                        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-2xs space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-gray-800">Notes</span>
                            <Pencil size={13} className="text-gray-400 cursor-pointer" />
                          </div>

                          {notesSuccess && (
                            <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-bold block">
                              ✓ Note Saved
                            </span>
                          )}

                          <p className="text-[11px] text-gray-500 leading-tight">
                            {clientNotes.trim() ? clientNotes : "Notes are private and won't be shared with the customer."}
                          </p>

                          <textarea
                            rows={3}
                            value={clientNotes}
                            onChange={(e) => setClientNotes(e.target.value)}
                            placeholder="Add a note..."
                            className="w-full bg-gray-50 border border-gray-200 rounded-lg p-2.5 text-xs font-medium focus:outline-none focus:bg-white focus:border-amber-500"
                          />

                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={handleSaveClientNotes}
                              disabled={notesSaving}
                              className="px-3 py-1.5 bg-gray-900 hover:bg-black text-white text-xs font-bold rounded-lg cursor-pointer shadow-xs"
                            >
                              {notesSaving ? "Saving..." : "Save Note"}
                            </button>
                          </div>
                        </div>

                      </div>

                    </div>
                  </div>
                ) : (
                  <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center text-gray-400 space-y-3">
                    <User size={36} className="mx-auto text-gray-300" />
                    <h4 className="font-heading font-black text-gray-700 text-base">No Customer Selected</h4>
                    <p className="text-xs max-w-sm mx-auto font-medium">
                      Select a customer from the left list to view their customer profile, order history, tags, and internal notes.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* BROADCAST SUCCESS MODAL */}
      <AnimatePresence>
        {broadcastSuccessModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white border border-gray-200 rounded-3xl max-w-md w-full shadow-2xl p-6 text-center space-y-5"
            >
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                <Send size={28} />
              </div>

              <div className="space-y-1">
                <h3 className="font-heading font-black text-xl text-gray-900">
                  Newsletter Broadcast Dispatched!
                </h3>
                <p className="text-xs text-gray-500 font-medium">
                  Your update was broadcasted successfully.
                </p>
              </div>

              <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-left space-y-2 text-xs font-mono">
                <div className="flex justify-between border-b border-gray-200 pb-2">
                  <span className="text-gray-500">Subject:</span>
                  <span className="font-bold text-gray-900 truncate max-w-[200px]">
                    {broadcastSuccessModal.subject}
                  </span>
                </div>
                <div className="flex justify-between border-b border-gray-200 pb-2">
                  <span className="text-gray-500">Audience:</span>
                  <span className="font-bold text-amber-700">
                    {broadcastSuccessModal.audienceLabel}
                  </span>
                </div>
                <div className="flex justify-between border-b border-gray-200 pb-2">
                  <span className="text-gray-500">Recipients:</span>
                  <span className="font-bold text-gray-900">
                    {broadcastSuccessModal.recipientCount} Customers
                  </span>
                </div>
                <div className="flex justify-between border-b border-gray-200 pb-2">
                  <span className="text-gray-500">Incentive Added:</span>
                  <span className="font-bold text-emerald-700">
                    +{broadcastSuccessModal.bonusEmbers} Embers / recipient
                  </span>
                </div>
                <div className="flex justify-between pt-1">
                  <span className="text-gray-500">Email Delivery:</span>
                  <span className={cn("font-bold", broadcastSuccessModal.smtpConfigured ? "text-emerald-600" : "text-amber-600")}>
                    {broadcastSuccessModal.smtpConfigured 
                      ? `✓ Delivered to ${broadcastSuccessModal.sentRealEmails ?? broadcastSuccessModal.recipientCount} Inbox(es) via Gmail`
                      : `Logged to Database (Gmail SMTP Credentials Pending)`
                    }
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setBroadcastSuccessModal(null)}
                className="w-full py-3 bg-gray-900 hover:bg-black text-white font-black text-xs uppercase tracking-wider rounded-xl cursor-pointer shadow-md transition-all"
              >
                Done
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* TAG RULE CREATE / EDIT MODAL */}
      <AnimatePresence>
        {isRuleModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white border border-gray-200 rounded-2xl max-w-lg w-full shadow-2xl p-6 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
                    <Sparkles size={18} />
                  </div>
                  <div>
                    <h3 className="font-heading font-black text-lg text-gray-900">Configure Tag Discount Rule</h3>
                    <p className="text-xs text-gray-500">Attach automatic percentage discounts to customer tags.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsRuleModalOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveRule} className="space-y-4">
                <div className="space-y-1">
                  <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                    Customer Tag Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Friends & Family Discount"
                    value={ruleFormTag}
                    onChange={(e) => setRuleFormTag(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-bold focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                      Discount Percentage (%) *
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min={1}
                        max={100}
                        required
                        value={ruleFormDiscountPercent}
                        onChange={(e) => setRuleFormDiscountPercent(Number(e.target.value))}
                        className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-bold font-mono focus:outline-none pr-8"
                      />
                      <Percent size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                      Badge Color Theme
                    </label>
                    <select
                      value={ruleFormColor}
                      onChange={(e: any) => setRuleFormColor(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3 py-2.5 text-xs font-bold font-mono focus:outline-none"
                    >
                      <option value="amber">Amber / Gold (Recommended)</option>
                      <option value="emerald">Emerald Green</option>
                      <option value="purple">Royal Purple</option>
                      <option value="rose">Rose Red</option>
                      <option value="sky">Sky Blue</option>
                      <option value="indigo">Indigo</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                    Discount Display Title
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Friends & Family VIP 10% Off"
                    value={ruleFormDiscountName}
                    onChange={(e) => setRuleFormDiscountName(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                    Description & Benefit Notes
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Universal 10% discount applied automatically on all orders."
                    value={ruleFormDescription}
                    onChange={(e) => setRuleFormDescription(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl p-3 text-xs font-medium focus:outline-none"
                  />
                </div>

                {/* Live Badge Preview */}
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-2">
                  <span className="text-[10px] font-mono text-gray-400 font-bold uppercase tracking-wider block">
                    Live Visual Badge Preview:
                  </span>
                  <div className="flex items-center gap-3">
                    <CustomerTagBadge
                      tag={ruleFormTag || 'Sample Tag'}
                      rules={[{
                        tag: ruleFormTag || 'Sample Tag',
                        discountPercent: ruleFormDiscountPercent,
                        discountName: ruleFormDiscountName,
                        color: ruleFormColor,
                        badgeLabel: `${ruleFormDiscountPercent}% AUTO-OFF`,
                        active: true
                      }]}
                      showRulePill
                      size="md"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                  <label className="flex items-center gap-2 text-xs font-bold text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ruleFormActive}
                      onChange={(e) => setRuleFormActive(e.target.checked)}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span>Rule Active & Enforced</span>
                  </label>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsRuleModalOpen(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={rulesSaving}
                      className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase tracking-wider shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      {rulesSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                      <span>Save Rule</span>
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* QUICK ASSIGN CUSTOMER TAG MODAL */}
      <AnimatePresence>
        {assignModalTag && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white border border-gray-200 rounded-2xl max-w-lg w-full max-h-[85vh] shadow-2xl p-6 space-y-4 flex flex-col"
            >
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-heading font-black text-lg text-gray-900">Manage Tag Assignment</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500">Target Tag:</span>
                    <CustomerTagBadge tag={assignModalTag} rules={tagRules} showRulePill size="sm" />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAssignModalTag(null)}
                  className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Search Customer */}
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search customers by name or email..."
                  value={assignCustomerSearch}
                  onChange={(e) => setAssignCustomerSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl text-xs font-medium focus:outline-none transition-all"
                />
              </div>

              {/* Customer List with Checkboxes */}
              <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[360px]">
                {clients
                  .filter(c => {
                    const term = assignCustomerSearch.toLowerCase();
                    return (c.displayName || '').toLowerCase().includes(term) || (c.email || '').toLowerCase().includes(term);
                  })
                  .map(client => {
                    const hasTag = (client.tags || []).some(t => normalizeTag(t) === normalizeTag(assignModalTag));
                    return (
                      <div
                        key={client.uid}
                        onClick={() => handleToggleTagOnCustomer(client, assignModalTag)}
                        className={cn(
                          "p-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-all",
                          hasTag 
                            ? "bg-amber-50/80 border-amber-300" 
                            : "bg-white border-gray-200 hover:bg-gray-50"
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={hasTag}
                            onChange={() => {}} // Controlled by row click
                            className="rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-xs text-gray-900 truncate">
                              {client.displayName || 'Unnamed Customer'}
                            </div>
                            <div className="text-[11px] text-gray-500 font-mono truncate">
                              {client.email || 'No email'}
                            </div>
                          </div>
                        </div>

                        <span className={cn(
                          "text-[10px] font-mono font-bold px-2 py-0.5 rounded-md",
                          hasTag ? "bg-amber-200 text-amber-900" : "bg-gray-100 text-gray-500"
                        )}>
                          {hasTag ? "Tagged" : "Not Tagged"}
                        </span>
                      </div>
                    );
                  })}
              </div>

              <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                <span className="text-[11px] text-gray-400 font-mono">
                  {clients.filter(c => (c.tags || []).some(t => normalizeTag(t) === normalizeTag(assignModalTag))).length} customer(s) tagged
                </span>
                <button
                  type="button"
                  onClick={() => setAssignModalTag(null)}
                  className="px-4 py-2 rounded-xl bg-gray-900 text-white font-bold text-xs hover:bg-black cursor-pointer"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ORDER FULFILLMENT & TRACKING MODAL */}
      <AnimatePresence>
        {selectedOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white border border-gray-200 rounded-3xl max-w-2xl w-full max-h-[90vh] shadow-2xl p-6 space-y-5 flex flex-col overflow-hidden"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between border-b border-gray-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0 shadow-xs">
                    <Truck size={22} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-heading font-black text-xl text-gray-900">
                        Order #{selectedOrder.id?.slice(0, 8).toUpperCase()}
                      </h3>
                      <span className={cn(
                        "px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-mono",
                        editOrderStatus === 'delivered' ? "bg-emerald-100 text-emerald-800" :
                        editOrderStatus === 'shipped' ? "bg-sky-100 text-sky-800" :
                        editOrderStatus === 'processing' ? "bg-amber-100 text-amber-800" :
                        "bg-gray-100 text-gray-800"
                      )}>
                        {editOrderStatus}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 font-medium mt-0.5 flex items-center gap-1.5">
                      <span>Customer: <strong>{(selectedOrder.shipping as any)?.fullName || selectedOrder.shipping?.name || selectedClient?.displayName || 'Adventurer'}</strong></span>
                      <span>•</span>
                      <span className="text-amber-700 font-mono underline">{selectedOrder.shipping?.email || (selectedOrder as any).customerEmail || selectedClient?.email || 'No email'}</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-700 cursor-pointer transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Body - Scrollable */}
              <div className="flex-1 overflow-y-auto space-y-5 pr-1 text-xs">
                {/* Order Items Overview */}
                <div className="bg-gray-50 rounded-2xl p-4 border border-gray-200/80 space-y-2.5">
                  <div className="flex items-center justify-between font-mono text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                    <span>Order Items ({selectedOrder.items?.length || 0})</span>
                    <span className="text-gray-900 font-black text-xs font-heading">
                      Total: ${((selectedOrder as any).totalPaid ?? selectedOrder.total ?? 0).toFixed(2)}
                    </span>
                  </div>

                  <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                    {(selectedOrder.items || []).map((item: any, idx: number) => (
                      <div key={idx} className="flex items-center justify-between py-1 border-b border-gray-200/50 last:border-0 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <Package size={14} className="text-gray-400 shrink-0" />
                          <span className="font-bold text-gray-800 truncate">{item.name}</span>
                          {(item.size || item.color) && (
                            <span className="text-[10px] text-gray-500 font-mono">
                              ({[item.size, item.color].filter(Boolean).join(' • ')})
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-gray-600 shrink-0 ml-2">
                          {item.quantity || 1}x · ${(Number(item.price || 0)).toFixed(2)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Tracking & Fulfillment Form Controls */}
                <div className="space-y-4">
                  {/* Status Selection */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                      Fulfillment Status *
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { key: 'paid', label: 'Order Confirmed', color: 'border-blue-300 bg-blue-50 text-blue-900' },
                        { key: 'processing', label: 'In Production / On Anvil', color: 'border-amber-300 bg-amber-50 text-amber-900' },
                        { key: 'shipped', label: 'Shipped / In Transit', color: 'border-sky-300 bg-sky-50 text-sky-900' },
                        { key: 'delivered', label: 'Delivered', color: 'border-emerald-300 bg-emerald-50 text-emerald-900' },
                      ].map(st => (
                        <button
                          key={st.key}
                          type="button"
                          onClick={() => setEditOrderStatus(st.key)}
                          className={cn(
                            "py-2.5 px-3 rounded-xl border font-bold text-center transition-all cursor-pointer text-xs",
                            editOrderStatus === st.key 
                              ? `${st.color} shadow-xs ring-2 ring-amber-500/30 font-black` 
                              : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                          )}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Carrier & Tracking Number */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                        Shipping Courier / Carrier
                      </label>
                      <select
                        value={editOrderCarrier}
                        onChange={(e) => setEditOrderCarrier(e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none"
                      >
                        <option value="">Select Carrier...</option>
                        <option value="USPS Priority Mail">USPS Priority Mail (Recommended)</option>
                        <option value="USPS First-Class">USPS First-Class Package</option>
                        <option value="UPS Ground">UPS Ground</option>
                        <option value="FedEx Express">FedEx Express</option>
                        <option value="DHL Express">DHL Express</option>
                        <option value="Artisan Courier Dispatch">Artisan Courier Dispatch</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                        Tracking Code / Number
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 9400111899562537612345"
                        value={editOrderTrackingNumber}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditOrderTrackingNumber(val);
                          if (val && !editOrderTrackingLink) {
                            if (val.startsWith('9') || val.length >= 20) {
                              setEditOrderTrackingLink(`https://tools.usps.com/go/TrackConfirmAction?tLabels=${val}`);
                            } else if (val.startsWith('1Z')) {
                              setEditOrderTrackingLink(`https://www.ups.com/track?tracknum=${val}`);
                            }
                          }
                        }}
                        className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Tracking URL */}
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                      Live Courier Tracking URL
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="url"
                        placeholder="https://tools.usps.com/go/TrackConfirmAction?tLabels=..."
                        value={editOrderTrackingLink}
                        onChange={(e) => setEditOrderTrackingLink(e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none"
                      />
                      {editOrderTrackingLink && (
                        <a
                          href={editOrderTrackingLink}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-xl text-gray-700 font-bold text-xs flex items-center gap-1 shrink-0"
                          title="Test Link"
                        >
                          <ExternalLink size={14} />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Workshop Admin Notes */}
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black uppercase text-gray-400 font-mono tracking-wider">
                      Workshop Fulfillment Note (Included in Email)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="e.g. Forged and inspected at Charlotte guild facility. Mailer packaged with high-durability seals."
                      value={editOrderAdminNotes}
                      onChange={(e) => setEditOrderAdminNotes(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-amber-500 rounded-xl p-3 text-xs font-medium focus:outline-none"
                    />
                  </div>

                  {/* Automated Customer Email Dispatch Card */}
                  <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-2">
                    <label className="flex items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={sendEmailOnSave}
                        onChange={(e) => setSendEmailOnSave(e.target.checked)}
                        className="rounded text-amber-600 focus:ring-amber-500 h-4 w-4 cursor-pointer"
                      />
                      <span className="font-bold text-xs text-amber-950">
                        Dispatch automated tracking update email to customer on save
                      </span>
                    </label>
                    <p className="text-[11px] text-amber-800 leading-relaxed pl-6.5">
                      Sends an official branded dispatch to <strong>{selectedOrder.shipping?.email || (selectedOrder as any).customerEmail || selectedClient?.email || 'customer'}</strong> containing the latest status, carrier tracking code, and an interactive 1-click tracking button.
                    </p>
                  </div>

                  {/* Manual Quick Action Buttons */}
                  <div className="pt-2 border-t border-gray-100 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono font-bold text-gray-400 uppercase">
                      <span>Direct Customer Email Actions:</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={handleSendManualTrackingEmail}
                        disabled={manualEmailSending}
                        className="px-3.5 py-2.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-900 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                      >
                        {manualEmailSending ? <Loader2 size={14} className="animate-spin text-sky-700" /> : <Send size={14} className="text-sky-700" />}
                        <span>Send Tracking Update Email Now</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleResendReceiptEmail}
                        disabled={manualReceiptSending}
                        className="px-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-800 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                      >
                        {manualReceiptSending ? <Loader2 size={14} className="animate-spin text-gray-700" /> : <FileText size={14} className="text-gray-700" />}
                        <span>Resend Purchase Receipt</span>
                      </button>
                    </div>

                    {/* Feedback Toasts */}
                    {manualEmailStatus && (
                      <div className={cn(
                        "p-3 rounded-xl text-xs font-bold flex items-center gap-2",
                        manualEmailStatus.success ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-rose-50 text-rose-800 border border-rose-200"
                      )}>
                        {manualEmailStatus.success ? <CheckCircle2 size={16} className="text-emerald-600 shrink-0" /> : <AlertCircle size={16} className="text-rose-600 shrink-0" />}
                        <span>{manualEmailStatus.message}</span>
                      </div>
                    )}

                    {manualReceiptStatus && (
                      <div className={cn(
                        "p-3 rounded-xl text-xs font-bold flex items-center gap-2",
                        manualReceiptStatus.success ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-rose-50 text-rose-800 border border-rose-200"
                      )}>
                        {manualReceiptStatus.success ? <CheckCircle2 size={16} className="text-emerald-600 shrink-0" /> : <AlertCircle size={16} className="text-rose-600 shrink-0" />}
                        <span>{manualReceiptStatus.message}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                <div className="text-[11px] text-gray-400 font-mono">
                  {orderSuccess && <span className="text-emerald-600 font-bold">✓ Saved Successfully!</span>}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(null)}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100 cursor-pointer"
                  >
                    Close
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveOrderTracking}
                    disabled={orderSaving}
                    className="px-5 py-2.5 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-black uppercase tracking-wider shadow-md flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50"
                  >
                    {orderSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    <span>Save & Apply Updates</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ALL CUSTOMER ORDERS MODAL */}
      <AnimatePresence>
        {viewAllOrdersModal && selectedClient && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white border border-gray-200 rounded-3xl max-w-2xl w-full max-h-[85vh] shadow-2xl p-6 space-y-4 flex flex-col overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
                    <Package size={20} />
                  </div>
                  <div>
                    <h3 className="font-heading font-black text-lg text-gray-900">
                      All Orders for {selectedClient.displayName || 'Customer'}
                    </h3>
                    <p className="text-xs text-gray-500 font-mono">{selectedClient.email || 'No email'}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewAllOrdersModal(false)}
                  className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {orders.filter(o => 
                  o.userId === selectedClient.uid || 
                  (o.shipping?.email && selectedClient.email && o.shipping.email.toLowerCase() === selectedClient.email.toLowerCase())
                ).length === 0 ? (
                  <div className="p-8 text-center text-xs text-gray-400 border border-dashed border-gray-200 rounded-2xl">
                    No orders on record for this customer.
                  </div>
                ) : (
                  orders.filter(o => 
                    o.userId === selectedClient.uid || 
                    (o.shipping?.email && selectedClient.email && o.shipping.email.toLowerCase() === selectedClient.email.toLowerCase())
                  ).map(order => (
                    <div
                      key={order.id}
                      className="p-4 rounded-2xl border border-gray-200 bg-white hover:border-amber-300 shadow-2xs space-y-3 transition-all"
                    >
                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-gray-900">
                              Order #{order.id?.slice(0, 8).toUpperCase()}
                            </span>
                            <span className={cn(
                              "px-2 py-0.5 rounded-full text-[10px] font-bold uppercase font-mono",
                              order.status === 'delivered' ? "bg-emerald-100 text-emerald-800" :
                              order.status === 'shipped' ? "bg-sky-100 text-sky-800" :
                              order.status === 'processing' ? "bg-amber-100 text-amber-800" :
                              "bg-gray-100 text-gray-700"
                            )}>
                              {order.status || 'paid'}
                            </span>
                          </div>
                          <p className="text-[11px] text-gray-400 font-mono">
                            {order.createdAt?.seconds ? new Date(order.createdAt.seconds * 1000).toLocaleDateString() : 'Recent'}
                          </p>
                        </div>

                        <div className="text-right">
                          <div className="font-heading font-black text-sm text-gray-900">
                            ${((order as any).totalPaid ?? order.total ?? 0).toFixed(2)}
                          </div>
                          <div className="text-[10px] text-gray-500 font-mono">
                            {order.items?.length || 1} item(s)
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                        <div className="text-[11px] text-gray-500 truncate max-w-[280px]">
                          {order.shipping?.trackingNumber ? (
                            <span className="font-mono text-gray-700">Tracking: {order.shipping.trackingNumber}</span>
                          ) : (
                            <span className="italic text-gray-400">No tracking number assigned</span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrder(order);
                            setViewAllOrdersModal(false);
                          }}
                          className="px-3 py-1.5 bg-gray-900 hover:bg-black text-white font-bold text-xs rounded-xl cursor-pointer"
                        >
                          Edit Tracking & Resend Emails →
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="pt-3 border-t border-gray-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setViewAllOrdersModal(false)}
                  className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 font-bold text-xs hover:bg-gray-200 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
