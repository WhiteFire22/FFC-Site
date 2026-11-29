import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Palette, 
  DollarSign, 
  CheckCircle2, 
  Clock, 
  Search, 
  Filter, 
  Plus, 
  Edit, 
  Trash2, 
  Download, 
  ExternalLink, 
  UserCheck, 
  Sparkles, 
  Layers, 
  Loader2, 
  AlertCircle, 
  Check, 
  X,
  CreditCard,
  MessageSquare,
  ShoppingBag,
  Users,
  UserPlus,
  ArrowRight,
  Shield,
  Send,
  Award,
  RefreshCw,
  MapPin,
  TrendingUp
} from 'lucide-react';
import { RoyaltyRecord, DesignerAssignment, DesignPitch, Product, StoreCustomer, SavedDesigner } from '../types';
import { 
  loadAllRoyalties, 
  updateRoyaltyStatus, 
  saveProductDesignerAssignment, 
  removeProductDesignerAssignment,
  loadStoreCustomers,
  loadSavedDesigners,
  saveDesignerProfile
} from '../lib/royalty';
import { db } from '../lib/firebase';
import { collection, getDocs, doc, setDoc, updateDoc } from 'firebase/firestore';
import { cn } from '../lib/utils';

interface AdminRoyaltyManagementProps {
  catalogProducts?: Product[];
}

const DEFAULT_FALLBACK_PRODUCTS: Product[] = [
  {
    id: 1,
    name: 'Mythic Guild Cotton Adventure Tee',
    thumbnail_url: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80',
    variants: [{ id: 101, name: 'S', price: '24.99' }]
  },
  {
    id: 2,
    name: 'Dragon Forged Fleece Hoodie',
    thumbnail_url: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=800&auto=format&fit=crop&q=80',
    variants: [{ id: 201, name: 'M', price: '48.99' }]
  },
  {
    id: 3,
    name: 'Artisan Canvas Shoulder Tote',
    thumbnail_url: 'https://images.unsplash.com/photo-1544816153-12ad5d714b48?w=800&auto=format&fit=crop&q=80',
    variants: [{ id: 301, name: 'One Size', price: '19.99' }]
  },
  {
    id: 4,
    name: 'Highland Explorer Embroidered Cap',
    thumbnail_url: 'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?w=800&auto=format&fit=crop&q=80',
    variants: [{ id: 401, name: 'Adjustable', price: '22.50' }]
  },
  {
    id: 5,
    name: 'Little Halfling Organic Bodysuit',
    thumbnail_url: 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=800&auto=format&fit=crop&q=80',
    variants: [{ id: 501, name: '3-6M', price: '18.99' }]
  },
  {
    id: 6,
    name: 'Campfire Enamel Ceramic Guild Mug',
    thumbnail_url: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=800&auto=format&fit=crop&q=80',
    variants: [{ id: 601, name: '11oz', price: '16.50' }]
  }
];

export function getProductThumbnail(productId: string | number, productName?: string, customThumb?: string, catalogList?: Product[]): string {
  if (customThumb && typeof customThumb === 'string' && customThumb.startsWith('http')) {
    return customThumb;
  }
  
  if (catalogList && catalogList.length > 0) {
    const found = catalogList.find(p => String(p.id) === String(productId));
    if (found?.thumbnail_url && found.thumbnail_url.startsWith('http')) return found.thumbnail_url;
    if (found?.variants?.[0]?.image_url && found.variants[0].image_url.startsWith('http')) return found.variants[0].image_url;
    if ((found?.variants?.[0] as any)?.image && typeof (found.variants[0] as any).image === 'string') return (found.variants[0] as any).image;
  }

  const name = (productName || '').toLowerCase();
  const idStr = String(productId).toLowerCase();

  if (name.includes('hoodie') || name.includes('sweatshirt') || idStr.includes('hoodie') || idStr === '2') {
    return 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=800&auto=format&fit=crop&q=80';
  }
  if (name.includes('tote') || name.includes('bag') || idStr.includes('tote') || idStr === '3') {
    return 'https://images.unsplash.com/photo-1544816153-12ad5d714b48?w=800&auto=format&fit=crop&q=80';
  }
  if (name.includes('cap') || name.includes('hat') || name.includes('beanie') || idStr.includes('cap') || idStr === '4') {
    return 'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?w=800&auto=format&fit=crop&q=80';
  }
  if (name.includes('onesie') || name.includes('baby') || name.includes('infant') || idStr.includes('baby') || idStr === '5') {
    return 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=800&auto=format&fit=crop&q=80';
  }
  if (name.includes('mug') || name.includes('cup') || name.includes('tumbler') || idStr.includes('mug') || idStr === '6') {
    return 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=800&auto=format&fit=crop&q=80';
  }
  if (name.includes('poster') || name.includes('print') || name.includes('canvas') || idStr.includes('poster')) {
    return 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?w=800&auto=format&fit=crop&q=80';
  }
  if (name.includes('dino') || name.includes('tee') || name.includes('t-shirt') || name.includes('shirt') || idStr === '1') {
    return 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80';
  }

  return 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80';
}

export default function AdminRoyaltyManagement({ catalogProducts = [] }: AdminRoyaltyManagementProps) {
  const effectiveCatalog = catalogProducts && catalogProducts.length > 0 ? catalogProducts : DEFAULT_FALLBACK_PRODUCTS;
  const [activeTab, setActiveTab] = useState<'assignments' | 'designers' | 'customers' | 'ledger' | 'pitches'>('assignments');
  const [loading, setLoading] = useState(true);
  const [royalties, setRoyalties] = useState<RoyaltyRecord[]>([]);
  const [assignedMeta, setAssignedMeta] = useState<Record<string, DesignerAssignment>>({});
  const [pitches, setPitches] = useState<DesignPitch[]>([]);
  const [storeCustomers, setStoreCustomers] = useState<StoreCustomer[]>([]);
  const [savedDesigners, setSavedDesigners] = useState<SavedDesigner[]>([]);

  // Customer Directory Tab States
  const [customerDirectorySearch, setCustomerDirectorySearch] = useState('');
  const [customerFilterMode, setCustomerFilterMode] = useState<'all' | 'repeat' | 'high_value' | 'assigned'>('all');
  const [refreshingCustomers, setRefreshingCustomers] = useState(false);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'paid'>('all');

  // Assignment Modal State
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | number>('');
  const [designerName, setDesignerName] = useState('');
  const [designerEmail, setDesignerEmail] = useState('');
  const [designerId, setDesignerId] = useState('');
  const [royaltyType, setRoyaltyType] = useState<'percent_profit' | 'percent_revenue' | 'flat'>('percent_profit');
  const [royaltyRate, setRoyaltyRate] = useState<number>(20);
  const [baseCost, setBaseCost] = useState<number>(12.00);
  const [designerNotes, setDesignerNotes] = useState('');
  const [savingAssignment, setSavingAssignment] = useState(false);

  // Designer Selection Sub-tab inside modal
  const [designerPickerTab, setDesignerPickerTab] = useState<'customers' | 'saved' | 'new'>('customers');
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [savedDesignerSearchQuery, setSavedDesignerSearchQuery] = useState('');
  const [selectedOriginLabel, setSelectedOriginLabel] = useState<string | null>(null);

  // Quick Create New Designer Form inside Modal
  const [newDesignerName, setNewDesignerName] = useState('');
  const [newDesignerEmail, setNewDesignerEmail] = useState('');
  const [newDesignerSpecialty, setNewDesignerSpecialty] = useState('');
  const [newDesignerBio, setNewDesignerBio] = useState('');
  const [newDesignerPayoutMethod, setNewDesignerPayoutMethod] = useState('PayPal');
  const [newDesignerPayoutHandle, setNewDesignerPayoutHandle] = useState('');
  const [newDesignerDefaultRate, setNewDesignerDefaultRate] = useState<number>(20);
  const [newDesignerDefaultType, setNewDesignerDefaultType] = useState<'percent_profit' | 'percent_revenue' | 'flat'>('percent_profit');
  const [creatingDesigner, setCreatingDesigner] = useState(false);

  // Standalone "Create Designer" Modal (from Roster tab)
  const [showStandaloneNewDesignerModal, setShowStandaloneNewDesignerModal] = useState(false);
  const [standaloneModalMode, setStandaloneModalMode] = useState<'customer' | 'manual'>('customer');
  const [standaloneCustomerSearch, setStandaloneCustomerSearch] = useState('');
  const [selectedCustomerForRoster, setSelectedCustomerForRoster] = useState<StoreCustomer | null>(null);

  // Payout Action Modal State
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [targetRoyalty, setTargetRoyalty] = useState<RoyaltyRecord | null>(null);
  const [payoutTxId, setPayoutTxId] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('PayPal');
  const [payoutNotes, setPayoutNotes] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Load all data
  const fetchData = async () => {
    setLoading(true);
    try {
      // 1. Royalties
      const allR = await loadAllRoyalties();
      setRoyalties(allR);

      // 2. Product Meta Assignments
      const metaSnap = await getDocs(collection(db, 'product_meta'));
      const metaMap: Record<string, DesignerAssignment> = {};
      metaSnap.forEach(d => {
        const data = d.data();
        if (data.designerEmail || data.designerName) {
          metaMap[d.id] = {
            productId: d.id,
            productName: data.customName || data.productName || `Product #${d.id}`,
            designerId: data.designerId,
            designerName: data.designerName || '',
            designerEmail: data.designerEmail || '',
            royaltyType: data.royaltyType || 'percent_profit',
            royaltyRate: Number(data.royaltyRate) || 20,
            baseCost: Number(data.baseCost) || 12.00,
            notes: data.designerNotes || '',
            updatedAt: data.updatedAt
          };
        }
      });
      setAssignedMeta(metaMap);

      // 3. Pitches
      const pitchSnap = await getDocs(collection(db, 'design_pitches'));
      const pitchList: DesignPitch[] = [];
      pitchSnap.forEach(d => {
        pitchList.push({ id: d.id, ...d.data() } as DesignPitch);
      });
      pitchList.sort((a, b) => {
        const tA = a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0;
        const tB = b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0;
        return tB - tA;
      });
      setPitches(pitchList);

      // 4. Store Customers (Purchasers)
      const customers = await loadStoreCustomers();
      setStoreCustomers(customers);

      // 5. Saved Co-Designers
      const designers = await loadSavedDesigners();
      setSavedDesigners(designers);

    } catch (err) {
      console.error('Error fetching admin royalty data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Open modal to assign/edit designer
  const handleOpenAssignModal = (productId?: string | number) => {
    if (productId && assignedMeta[String(productId)]) {
      const existing = assignedMeta[String(productId)];
      setSelectedProductId(productId);
      setDesignerName(existing.designerName);
      setDesignerEmail(existing.designerEmail);
      setDesignerId(existing.designerId || '');
      setRoyaltyType(existing.royaltyType);
      setRoyaltyRate(existing.royaltyRate);
      setBaseCost(existing.baseCost);
      setDesignerNotes(existing.notes || '');
      setSelectedOriginLabel('Current Assigned Co-Designer');
    } else {
      setSelectedProductId(productId || (effectiveCatalog[0]?.id || '1'));
      setDesignerName('');
      setDesignerEmail('');
      setDesignerId('');
      setRoyaltyType('percent_profit');
      setRoyaltyRate(20);
      setBaseCost(12.00);
      setDesignerNotes('');
      setSelectedOriginLabel(null);
    }
    setDesignerPickerTab('customers');
    setShowAssignModal(true);
  };

  // Convert a submitted pitch directly to a product assignment
  const handlePitchToAssignment = (pitch: DesignPitch) => {
    setSelectedProductId(effectiveCatalog[0]?.id || '1');
    setDesignerName(pitch.userName || 'Artisan');
    setDesignerEmail(pitch.userEmail || '');
    setDesignerId(pitch.userId || '');
    setRoyaltyType('percent_profit');
    setRoyaltyRate(pitch.proposedRoyaltyRate || 20);
    setBaseCost(12.00);
    setDesignerNotes(`From Artisan Pitch "${pitch.title}" (${pitch.targetCategory || 'Custom'}): ${pitch.description}`);
    setSelectedOriginLabel(`Artisan Pitch Author: "${pitch.title}"`);
    setShowAssignModal(true);
  };

  const handleSelectCustomer = (customer: StoreCustomer) => {
    setDesignerName(customer.name);
    setDesignerEmail(customer.email);
    setDesignerId(customer.userId || '');
    setSelectedOriginLabel(`Store Customer (${customer.orderCount} order${customer.orderCount > 1 ? 's' : ''}, $${customer.totalSpent.toFixed(2)})`);
  };

  const handleOpenAddDesignerFromCustomer = () => {
    setStandaloneModalMode('customer');
    setSelectedCustomerForRoster(null);
    setStandaloneCustomerSearch('');
    setNewDesignerName('');
    setNewDesignerEmail('');
    setNewDesignerSpecialty('');
    setNewDesignerBio('');
    setNewDesignerPayoutHandle('');
    setShowStandaloneNewDesignerModal(true);
  };

  const handleSelectCustomerForRoster = (customer: StoreCustomer) => {
    setSelectedCustomerForRoster(customer);
    setNewDesignerName(customer.name);
    setNewDesignerEmail(customer.email);
    setNewDesignerPayoutHandle(customer.email);
    if (!newDesignerSpecialty) {
      setNewDesignerSpecialty('Community Co-Designer');
    }
    setNewDesignerBio(`Store customer with ${customer.orderCount} order${customer.orderCount === 1 ? '' : 's'} ($${customer.totalSpent.toFixed(2)} total spend).`);
  };

  const handleRefreshCustomers = async () => {
    setRefreshingCustomers(true);
    try {
      const customers = await loadStoreCustomers();
      setStoreCustomers(customers);
    } catch (err) {
      console.error('Error refreshing customers:', err);
    } finally {
      setRefreshingCustomers(false);
    }
  };

  const handleAssignCustomerToProduct = (customer: StoreCustomer) => {
    handleSelectCustomer(customer);
    setSelectedProductId(effectiveCatalog[0]?.id || '1');
    setDesignerPickerTab('customers');
    setShowAssignModal(true);
  };

  const handleEnrollCustomerInRoster = (customer: StoreCustomer) => {
    handleSelectCustomerForRoster(customer);
    setStandaloneModalMode('customer');
    setShowStandaloneNewDesignerModal(true);
  };

  const handleSelectSavedDesigner = (designer: SavedDesigner) => {
    setDesignerName(designer.designerName);
    setDesignerEmail(designer.designerEmail);
    setDesignerId(designer.designerId || '');
    if (designer.defaultRoyaltyRate) setRoyaltyRate(designer.defaultRoyaltyRate);
    if (designer.defaultRoyaltyType) setRoyaltyType(designer.defaultRoyaltyType);
    setSelectedOriginLabel(`Registered Co-Designer (${designer.assignedProductCount || 0} items)`);
  };

  const handleCreateNewDesigner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDesignerName.trim() || !newDesignerEmail.trim()) return;
    setCreatingDesigner(true);
    try {
      const newEntry: SavedDesigner = {
        designerId: selectedCustomerForRoster?.userId || undefined,
        designerName: newDesignerName.trim(),
        designerEmail: newDesignerEmail.trim().toLowerCase(),
        specialty: newDesignerSpecialty.trim() || (selectedCustomerForRoster ? 'Community Co-Designer' : ''),
        bio: newDesignerBio.trim(),
        payoutMethod: newDesignerPayoutMethod,
        payoutHandle: newDesignerPayoutHandle.trim() || newDesignerEmail.trim().toLowerCase(),
        defaultRoyaltyRate: Number(newDesignerDefaultRate) || 20,
        defaultRoyaltyType: newDesignerDefaultType,
        totalEarned: 0,
        unpaidBalance: 0,
        paidBalance: 0,
        totalUnitsSold: 0
      };

      await saveDesignerProfile(newEntry);
      
      // Auto select into the current assignment form
      setDesignerName(newEntry.designerName);
      setDesignerEmail(newEntry.designerEmail);
      setDesignerId(newEntry.designerId || '');
      setRoyaltyRate(newEntry.defaultRoyaltyRate || 20);
      setRoyaltyType(newEntry.defaultRoyaltyType || 'percent_profit');
      setSelectedOriginLabel(
        selectedCustomerForRoster 
          ? `Store Customer as Co-Designer (${newEntry.designerName})` 
          : `Newly Created Co-Designer (${newEntry.designerName})`
      );

      // Refresh list
      const updated = await loadSavedDesigners();
      setSavedDesigners(updated);

      // Reset new form
      setNewDesignerName('');
      setNewDesignerEmail('');
      setNewDesignerSpecialty('');
      setNewDesignerBio('');
      setNewDesignerPayoutHandle('');
      setSelectedCustomerForRoster(null);

      if (showStandaloneNewDesignerModal) {
        setShowStandaloneNewDesignerModal(false);
      }
    } catch (err) {
      console.error('Failed to create new designer:', err);
    } finally {
      setCreatingDesigner(false);
    }
  };

  const handleSaveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId || !designerEmail.trim()) return;
    setSavingAssignment(true);
    try {
      const productObj = catalogProducts.find(p => String(p.id) === String(selectedProductId));
      const assignment: DesignerAssignment = {
        productId: selectedProductId,
        productName: productObj?.name || `Product #${selectedProductId}`,
        designerName: designerName.trim() || 'Co-Designer',
        designerEmail: designerEmail.trim().toLowerCase(),
        designerId: designerId.trim() || undefined,
        royaltyType,
        royaltyRate: Number(royaltyRate),
        baseCost: Number(baseCost),
        notes: designerNotes.trim()
      };

      await saveProductDesignerAssignment(assignment);
      setShowAssignModal(false);
      await fetchData();
    } catch (err) {
      console.error('Failed to save designer assignment:', err);
    } finally {
      setSavingAssignment(false);
    }
  };

  const handleRemoveAssignment = async (productId: string | number) => {
    if (!window.confirm('Remove designer kickback assignment from this product?')) return;
    try {
      await removeProductDesignerAssignment(productId);
      await fetchData();
    } catch (err) {
      console.error('Failed to remove assignment:', err);
    }
  };

  const handleUpdateStatus = async (royaltyId: string, status: 'approved' | 'paid') => {
    try {
      await updateRoyaltyStatus(royaltyId, status);
      await fetchData();
    } catch (err) {
      console.error('Failed to update status:', err);
    }
  };

  const handlePitchStatus = async (pitchId: string, status: 'accepted' | 'declined') => {
    try {
      const pRef = doc(db, 'design_pitches', pitchId);
      await updateDoc(pRef, {
        status,
        reviewedAt: new Date().toISOString()
      });
      await fetchData();
    } catch (err) {
      console.error('Failed to update pitch status:', err);
    }
  };

  const handleOpenPayoutModal = (r: RoyaltyRecord) => {
    setTargetRoyalty(r);
    setPayoutTxId('');
    setPayoutMethod('PayPal');
    setPayoutNotes('');
    setShowPayoutModal(true);
  };

  const handleConfirmPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetRoyalty?.id || !payoutTxId.trim()) return;
    setUpdatingStatus(true);
    try {
      await updateRoyaltyStatus(targetRoyalty.id, 'paid', {
        method: payoutMethod,
        txId: payoutTxId.trim(),
        notes: payoutNotes.trim()
      });
      setShowPayoutModal(false);
      await fetchData();
    } catch (err) {
      console.error('Failed to confirm payout:', err);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleExportCsv = () => {
    if (royalties.length === 0) return;
    const headers = ['Royalty ID', 'Order ID', 'Product', 'Designer Name', 'Designer Email', 'Qty', 'Unit Price', 'Base Cost', 'Rate', 'Royalty Amount', 'Status', 'Date'];
    const rows = royalties.map(r => [
      r.id || '',
      r.orderId,
      `"${r.productName.replace(/"/g, '""')}"`,
      `"${r.designerName.replace(/"/g, '""')}"`,
      r.designerEmail,
      r.quantity,
      r.unitPrice,
      r.baseCost,
      `${r.royaltyRate}%`,
      r.royaltyAmount.toFixed(2),
      r.status,
      r.createdAt?.seconds ? new Date(r.createdAt.seconds * 1000).toISOString() : ''
    ]);

    const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `royalties-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Filtered Royalties
  const filteredRoyalties = royalties.filter(r => {
    const matchSearch = 
      r.designerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.designerEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.orderId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.productName.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchStatus = statusFilter === 'all' || r.status === statusFilter;
    return matchSearch && matchStatus;
  });

  // Filtered Customers for Modal
  const filteredStoreCustomers = storeCustomers.filter(c => 
    (c.name || '').toLowerCase().includes(customerSearchQuery.toLowerCase()) ||
    (c.email || '').toLowerCase().includes(customerSearchQuery.toLowerCase())
  );

  // Filtered Customers for Standalone Register Modal
  const filteredStandaloneCustomers = storeCustomers.filter(c => 
    (c.name || '').toLowerCase().includes(standaloneCustomerSearch.toLowerCase()) ||
    (c.email || '').toLowerCase().includes(standaloneCustomerSearch.toLowerCase()) ||
    (c.city || '').toLowerCase().includes(standaloneCustomerSearch.toLowerCase())
  );

  // Filtered Saved Designers for Modal
  const filteredSavedDesigners = savedDesigners.filter(d => 
    (d.designerName || '').toLowerCase().includes(savedDesignerSearchQuery.toLowerCase()) ||
    (d.designerEmail || '').toLowerCase().includes(savedDesignerSearchQuery.toLowerCase()) ||
    (d.specialty && d.specialty.toLowerCase().includes(savedDesignerSearchQuery.toLowerCase()))
  );

  // Filtered Customer Directory for Store Customer List Tab
  const filteredCustomerDirectory = storeCustomers.filter(c => {
    const q = customerDirectorySearch.toLowerCase().trim();
    const matchesSearch = !q || 
      (c.name || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q) ||
      (c.city || '').toLowerCase().includes(q) ||
      (c.state || '').toLowerCase().includes(q);
    if (!matchesSearch) return false;

    const isAssigned = Object.values(assignedMeta).some((a: any) => 
      (a.designerEmail || '').toLowerCase() === c.email.toLowerCase()
    );
    const isInRoster = savedDesigners.some(d => 
      (d.designerEmail || '').toLowerCase() === c.email.toLowerCase()
    );

    if (customerFilterMode === 'repeat') return c.orderCount >= 2;
    if (customerFilterMode === 'high_value') return c.totalSpent >= 100;
    if (customerFilterMode === 'assigned') return isAssigned || isInRoster;
    return true;
  });

  const repeatCustomersCount = storeCustomers.filter(c => c.orderCount >= 2).length;
  const highValueCustomersCount = storeCustomers.filter(c => c.totalSpent >= 100).length;
  const totalStoreCustomerSpend = storeCustomers.reduce((acc, c) => acc + (c.totalSpent || 0), 0);
  const linkedCustomersCount = storeCustomers.filter(c => {
    const isAssigned = Object.values(assignedMeta).some((a: any) => 
      (a.designerEmail || '').toLowerCase() === c.email.toLowerCase()
    );
    const isInRoster = savedDesigners.some(d => 
      (d.designerEmail || '').toLowerCase() === c.email.toLowerCase()
    );
    return isAssigned || isInRoster;
  }).length;

  // Metrics
  const totalAccrued = royalties.reduce((sum, r) => sum + r.royaltyAmount, 0);
  const totalPaid = royalties.filter(r => r.status === 'paid').reduce((sum, r) => sum + r.royaltyAmount, 0);
  const pendingPayouts = royalties.filter(r => r.status !== 'paid').reduce((sum, r) => sum + r.royaltyAmount, 0);
  const assignedProductsCount = Object.keys(assignedMeta).length;

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-5">
        <div>
          <h2 className="text-2xl font-heading font-black text-gray-900 flex items-center gap-2.5">
            <Palette className="text-amber-500" />
            Co-Design & Royalties Management
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Assign artisan kickbacks, pick from past customers or saved creators, manage balances, and review submitted pitches.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setActiveTab('customers')}
            className="px-3.5 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 rounded-xl text-xs font-black shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
          >
            <ShoppingBag size={15} className="text-amber-600" />
            <span>Choose from Customer List ({storeCustomers.length})</span>
          </button>

          <button
            onClick={() => handleOpenAssignModal()}
            className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-black shadow-md transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Plus size={15} />
            <span>Assign Co-Designer</span>
          </button>

          <button
            onClick={handleExportCsv}
            disabled={royalties.length === 0}
            className="px-3.5 py-2.5 bg-gray-100 hover:bg-gray-200 disabled:opacity-50 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Metrics Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
            <Layers size={14} className="text-amber-500" />
            <span>Assigned Products</span>
          </div>
          <p className="text-2xl font-heading font-black text-gray-900">{assignedProductsCount}</p>
          <span className="text-[10px] text-gray-400 mt-1 block">Live catalog profit shares</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
            <Users size={14} className="text-teal-500" />
            <span>Artisan Roster</span>
          </div>
          <p className="text-2xl font-heading font-black text-teal-700">{savedDesigners.length}</p>
          <span className="text-[10px] text-gray-400 mt-1 block">{storeCustomers.length} past store buyers</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
            <Clock size={14} className="text-amber-500" />
            <span>Pending Royalties</span>
          </div>
          <p className="text-2xl font-heading font-black text-amber-600">${pendingPayouts.toFixed(2)}</p>
          <span className="text-[10px] text-gray-400 mt-1 block">Awaiting monthly payout</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
            <CheckCircle2 size={14} className="text-emerald-500" />
            <span>Total Paid Out</span>
          </div>
          <p className="text-2xl font-heading font-black text-emerald-600">${totalPaid.toFixed(2)}</p>
          <span className="text-[10px] text-gray-400 mt-1 block">${totalAccrued.toFixed(2)} total generated</span>
        </div>
      </div>

      {/* Tabs Switcher */}
      <div className="flex items-center gap-2 border-b border-gray-200 overflow-x-auto no-scrollbar">
        {[
          { id: 'assignments', label: 'Assigned Products & Rates', icon: Layers, count: assignedProductsCount },
          { id: 'designers', label: 'Co-Designer Roster', icon: Users, count: savedDesigners.length },
          { id: 'customers', label: 'Store Customer List', icon: ShoppingBag, count: storeCustomers.length },
          { id: 'ledger', label: 'Royalties Ledger & Payouts', icon: DollarSign, count: royalties.length },
          { id: 'pitches', label: 'Artisan Pitches', icon: Sparkles, count: pitches.length },
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-3 border-b-2 font-bold text-xs transition-all cursor-pointer -mb-[2px] whitespace-nowrap ${
                isActive 
                  ? 'border-amber-500 text-amber-900 bg-amber-50/50 rounded-t-xl' 
                  : 'border-transparent text-gray-500 hover:text-gray-900'
              }`}
            >
              <Icon size={16} className={isActive ? 'text-amber-600' : 'text-gray-400'} />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  isActive ? 'bg-amber-200 text-amber-900' : 'bg-gray-100 text-gray-600'
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Product Assignments */}
      {activeTab === 'assignments' && (
        <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-heading font-black text-lg text-gray-900">
                Catalog Product Kickback Assignments
              </h3>
              <p className="text-xs text-gray-500">
                Linked merchandise automatically calculates profit-share kickbacks whenever an order is completed.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
              <button
                onClick={() => setActiveTab('customers')}
                className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5"
              >
                <ShoppingBag size={14} className="text-amber-600" />
                <span>Choose from Customer List</span>
              </button>

              <button
                onClick={() => handleOpenAssignModal()}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Plus size={14} />
                <span>Link Product to Co-Designer</span>
              </button>
            </div>
          </div>

          {Object.keys(assignedMeta).length === 0 ? (
            <div className="py-14 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
              <Layers size={36} className="text-gray-300 mx-auto mb-2" />
              <p className="text-xs font-bold text-gray-600">No Co-Designers Assigned to Products</p>
              <p className="text-[10px] text-gray-400 mt-1 max-w-sm mx-auto">
                Click "Assign Co-Designer" to choose a store purchaser, existing artisan, or create a new co-designer profile.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.entries(assignedMeta).map(([pId, assign]: [string, any]) => {
                const prod = effectiveCatalog.find(p => String(p.id) === String(pId));
                const thumb = getProductThumbnail(pId, assign.productName, prod?.thumbnail_url, effectiveCatalog);
                const price = Number(prod?.variants?.[0]?.price) || 24.99;
                const baseCostVal = Number(assign.baseCost) || 12.00;
                const estProfit = Math.max(0, price - baseCostVal);
                const estRoyalty = assign.royaltyType === 'flat' 
                  ? Number(assign.royaltyRate) || 0 
                  : (estProfit * ((Number(assign.royaltyRate) || 0) / 100));

                return (
                  <div 
                    key={pId} 
                    className="p-5 rounded-2xl border border-gray-100 bg-slate-50/50 hover:bg-white hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      {/* Product Header with Thumbnail */}
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-16 h-16 rounded-2xl bg-white border border-amber-200/70 overflow-hidden shrink-0 flex items-center justify-center relative shadow-sm">
                          <img 
                            src={thumb} 
                            alt={assign.productName} 
                            className="w-full h-full object-cover" 
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const target = e.currentTarget as HTMLImageElement;
                              target.src = 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80';
                            }}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-[9px] font-black uppercase text-amber-700 tracking-wider font-mono">
                            SKU #{pId}
                          </span>
                          <h4 className="font-heading font-black text-sm text-gray-900 truncate">
                            {assign.productName}
                          </h4>
                          <span className="text-[11px] text-gray-500 font-bold">
                            Retail: ${price.toFixed(2)}
                          </span>
                        </div>
                      </div>

                      {/* Designer Badge */}
                      <div className="p-3 bg-white rounded-xl border border-gray-100 space-y-1.5 mb-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black uppercase tracking-wider text-gray-400">Co-Designer</span>
                          <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md font-mono">
                            {assign.royaltyRate}% {assign.royaltyType === 'flat' ? 'Flat' : 'Profit'}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-gray-900">{assign.designerName}</p>
                        <p className="text-[11px] text-gray-500 font-mono truncate">{assign.designerEmail}</p>
                      </div>

                      {/* Math Summary */}
                      <div className="text-[10px] text-gray-500 space-y-0.5 mb-3 px-1">
                        <div className="flex justify-between">
                          <span>Base Cost:</span>
                          <span className="font-mono font-bold text-gray-700">${assign.baseCost.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Est. Kickback / Unit:</span>
                          <span className="font-mono font-black text-emerald-600">${estRoyalty.toFixed(2)}</span>
                        </div>
                      </div>

                      {assign.notes && (
                        <p className="text-[10px] text-gray-400 italic bg-gray-50 p-2 rounded-lg mb-3">
                          "{assign.notes}"
                        </p>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                      <button
                        onClick={() => handleOpenAssignModal(pId)}
                        className="p-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer text-xs font-bold flex items-center gap-1"
                      >
                        <Edit size={13} />
                        <span>Edit Terms</span>
                      </button>
                      <button
                        onClick={() => handleRemoveAssignment(pId)}
                        className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="Remove Assignment"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Co-Designer Roster */}
      {activeTab === 'designers' && (
        <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-heading font-black text-lg text-gray-900">
                Registered Co-Designers & Artisans
              </h3>
              <p className="text-xs text-gray-500">
                View balances, payment preferences, assigned items, or register new co-designers.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                onClick={handleOpenAddDesignerFromCustomer}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95"
              >
                <ShoppingBag size={14} />
                <span>+ Choose from Customer List</span>
              </button>
              <button
                onClick={() => {
                  setStandaloneModalMode('manual');
                  setSelectedCustomerForRoster(null);
                  setNewDesignerName('');
                  setNewDesignerEmail('');
                  setNewDesignerSpecialty('');
                  setNewDesignerBio('');
                  setNewDesignerPayoutHandle('');
                  setShowStandaloneNewDesignerModal(true);
                }}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95"
              >
                <UserPlus size={14} />
                <span>+ Manual Co-Designer</span>
              </button>
            </div>
          </div>

          {savedDesigners.length === 0 ? (
            <div className="py-14 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
              <Users size={36} className="text-gray-300 mx-auto mb-2" />
              <p className="text-xs font-bold text-gray-600">No Co-Designers in Roster</p>
              <p className="text-[10px] text-gray-400 mt-1 mb-4 max-w-sm mx-auto">
                Choose someone from your customer list or register an artisan profile to start calculating and tracking creator royalties.
              </p>
              <div className="flex items-center justify-center gap-2">
                <button
                  onClick={handleOpenAddDesignerFromCustomer}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
                >
                  <ShoppingBag size={14} />
                  <span>Choose Someone from Customer List</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {savedDesigners.map((designer, dIdx) => (
                <div 
                  key={designer.id || dIdx} 
                  className="p-5 rounded-2xl border border-gray-100 bg-slate-50/50 hover:bg-white hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <h4 className="font-heading font-black text-base text-gray-900">
                          {designer.designerName}
                        </h4>
                        <p className="text-xs text-gray-500 font-mono">{designer.designerEmail}</p>
                      </div>
                      <span className="px-2 py-0.5 bg-amber-100 text-amber-900 text-[10px] font-black uppercase rounded-full">
                        {designer.assignedProductCount || 0} items
                      </span>
                    </div>

                    {designer.specialty && (
                      <p className="text-[11px] text-amber-800 font-medium bg-amber-50/80 px-2.5 py-1 rounded-lg inline-block mb-3">
                        🎨 {designer.specialty}
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-xs bg-white p-3 rounded-xl border border-gray-100 mb-3">
                      <div>
                        <span className="text-[9px] uppercase font-bold text-gray-400 block">Total Earned</span>
                        <span className="font-black text-emerald-600 font-mono">${(designer.totalEarned || 0).toFixed(2)}</span>
                      </div>
                      <div>
                        <span className="text-[9px] uppercase font-bold text-gray-400 block">Unpaid Balance</span>
                        <span className="font-black text-amber-600 font-mono">${(designer.unpaidBalance || 0).toFixed(2)}</span>
                      </div>
                    </div>

                    <div className="text-[10px] text-gray-500 space-y-1">
                      <div className="flex justify-between">
                        <span>Payout Preference:</span>
                        <span className="font-bold text-gray-800">{designer.payoutMethod || 'PayPal'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Account/Handle:</span>
                        <span className="font-mono text-gray-700 truncate max-w-[150px]">{designer.payoutHandle || designer.designerEmail}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Default Rate:</span>
                        <span className="font-bold text-gray-800">{designer.defaultRoyaltyRate || 20}%</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-gray-100 flex items-center justify-end">
                    <button
                      onClick={() => {
                        handleSelectSavedDesigner(designer);
                        setSelectedProductId(effectiveCatalog[0]?.id || '1');
                        setShowAssignModal(true);
                      }}
                      className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Plus size={13} />
                      <span>Assign to Catalog Product</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Store Customer List & Co-Design Directory */}
      {activeTab === 'customers' && (
        <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-heading font-black text-lg text-gray-900">
                  Store Customer List & Co-Design Directory
                </h3>
                <span className="px-2.5 py-0.5 bg-amber-100 text-amber-900 text-xs font-black rounded-full">
                  {storeCustomers.length} Customers
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Choose someone from your customer list to assign them to catalog merchandise royalties or enroll them into the artisan roster.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handleRefreshCustomers}
                disabled={refreshingCustomers}
                className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw size={13} className={refreshingCustomers ? "animate-spin text-amber-600" : ""} />
                <span>{refreshingCustomers ? 'Refreshing...' : 'Refresh Customers'}</span>
              </button>

              <button
                onClick={() => {
                  setDesignerPickerTab('customers');
                  setShowAssignModal(true);
                }}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-black shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Plus size={14} />
                <span>Assign to Product</span>
              </button>
            </div>
          </div>

          {/* Quick Metrics Bar for Customers */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">
                <Users size={12} className="text-amber-500" />
                <span>Total Customers</span>
              </div>
              <p className="text-xl font-heading font-black text-gray-900">{storeCustomers.length}</p>
              <span className="text-[10px] text-gray-400">Buyers & registered accounts</span>
            </div>

            <div className="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-100">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-700 uppercase tracking-wider mb-0.5">
                <Sparkles size={12} className="text-amber-600" />
                <span>Repeat Buyers</span>
              </div>
              <p className="text-xl font-heading font-black text-amber-900">{repeatCustomersCount}</p>
              <span className="text-[10px] text-amber-700/80">Placed 2 or more orders</span>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-50/50 border border-emerald-100">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-700 uppercase tracking-wider mb-0.5">
                <DollarSign size={12} className="text-emerald-600" />
                <span>Store Purchases</span>
              </div>
              <p className="text-xl font-heading font-black text-emerald-700">${totalStoreCustomerSpend.toFixed(2)}</p>
              <span className="text-[10px] text-emerald-700/80">{highValueCustomersCount} high-value ($100+)</span>
            </div>

            <div className="p-3.5 rounded-2xl bg-teal-50/50 border border-teal-100">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-teal-700 uppercase tracking-wider mb-0.5">
                <Palette size={12} className="text-teal-600" />
                <span>Active Artisans</span>
              </div>
              <p className="text-xl font-heading font-black text-teal-800">{linkedCustomersCount}</p>
              <span className="text-[10px] text-teal-700/80">Linked as co-designers</span>
            </div>
          </div>

          {/* Search & Filter Controls */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search customers by name, email, city, state..."
                value={customerDirectorySearch}
                onChange={e => setCustomerDirectorySearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-amber-500 font-medium"
              />
              {customerDirectorySearch && (
                <button
                  onClick={() => setCustomerDirectorySearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs font-bold cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 bg-gray-100/80 p-1 rounded-xl self-start md:self-auto overflow-x-auto no-scrollbar">
              {[
                { id: 'all', label: `All (${storeCustomers.length})` },
                { id: 'repeat', label: `Repeat (${repeatCustomersCount})` },
                { id: 'high_value', label: `High Value (${highValueCustomersCount})` },
                { id: 'assigned', label: `Linked (${linkedCustomersCount})` }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setCustomerFilterMode(f.id as any)}
                  className={`px-3 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                    customerFilterMode === f.id
                      ? 'bg-white text-gray-900 shadow-xs'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Customer Cards Grid */}
          {filteredCustomerDirectory.length === 0 ? (
            <div className="py-14 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
              <ShoppingBag size={36} className="text-gray-300 mx-auto mb-2" />
              <p className="text-xs font-bold text-gray-600">No Customers Found</p>
              <p className="text-[10px] text-gray-400 mt-1 max-w-sm mx-auto">
                {customerDirectorySearch ? 'Try a different search query or clear the filter.' : 'When users register or place orders on your store, they will automatically appear here.'}
              </p>
              {customerDirectorySearch && (
                <button
                  onClick={() => setCustomerDirectorySearch('')}
                  className="mt-3 px-3 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-lg text-xs font-bold cursor-pointer"
                >
                  Clear Search
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCustomerDirectory.map((customer, cIdx) => {
                const assignedCount = Object.values(assignedMeta).filter((a: any) => 
                  (a.designerEmail || '').toLowerCase() === customer.email.toLowerCase()
                ).length;
                const isRosterMember = savedDesigners.some(d => 
                  (d.designerEmail || '').toLowerCase() === customer.email.toLowerCase()
                );

                return (
                  <div
                    key={customer.email || cIdx}
                    className="p-5 rounded-2xl border border-gray-100 bg-slate-50/50 hover:bg-white hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                  >
                    <div>
                      {/* Customer Header */}
                      <div className="flex items-start justify-between gap-3 mb-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 text-white flex items-center justify-center font-heading font-black text-sm shrink-0 shadow-xs">
                            {customer.name ? customer.name.charAt(0).toUpperCase() : 'C'}
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-heading font-black text-sm text-gray-900 truncate">
                              {customer.name}
                            </h4>
                            <p className="text-[11px] text-gray-500 font-mono truncate">
                              {customer.email}
                            </p>
                          </div>
                        </div>

                        {customer.orderCount >= 2 && (
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-900 text-[10px] font-black rounded-full shrink-0">
                            ⭐ Repeat
                          </span>
                        )}
                      </div>

                      {/* Location & Orders info */}
                      <div className="flex items-center gap-2 flex-wrap mb-3 text-[10px]">
                        {(customer.city || customer.state) && (
                          <span className="text-gray-500 flex items-center gap-1 bg-white px-2 py-0.5 rounded-md border border-gray-200">
                            <MapPin size={10} className="text-gray-400" />
                            {[customer.city, customer.state].filter(Boolean).join(', ')}
                          </span>
                        )}
                        <span className="bg-amber-50 text-amber-900 font-bold px-2 py-0.5 rounded-md border border-amber-200/60">
                          🛒 {customer.orderCount} {customer.orderCount === 1 ? 'Order' : 'Orders'}
                        </span>
                        <span className="bg-emerald-50 text-emerald-900 font-bold px-2 py-0.5 rounded-md border border-emerald-200/60 font-mono">
                          ${customer.totalSpent.toFixed(2)} Spent
                        </span>
                      </div>

                      {/* Status Badges */}
                      <div className="space-y-1 mb-2">
                        {assignedCount > 0 ? (
                          <div className="p-2 bg-amber-50 rounded-xl border border-amber-200/80 flex items-center justify-between text-[11px]">
                            <span className="font-bold text-amber-900 flex items-center gap-1.5">
                              <Palette size={12} className="text-amber-600" />
                              Linked to {assignedCount} Catalog Item{assignedCount === 1 ? '' : 's'}
                            </span>
                            <span className="text-[9px] font-black text-amber-700 uppercase">Active</span>
                          </div>
                        ) : (
                          <p className="text-[11px] text-gray-400 italic">
                            Not yet linked to any product royalties.
                          </p>
                        )}

                        {isRosterMember && (
                          <div className="p-1.5 bg-teal-50 rounded-lg border border-teal-200/60 flex items-center gap-1.5 text-[10px] text-teal-800 font-bold">
                            <CheckCircle2 size={11} className="text-teal-600" />
                            <span>Enrolled in Co-Designer Roster</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="pt-3 border-t border-gray-100 flex flex-col sm:flex-row items-center gap-2">
                      <button
                        onClick={() => handleAssignCustomerToProduct(customer)}
                        className="w-full sm:flex-1 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-98"
                      >
                        <Layers size={13} />
                        <span>Assign to Product</span>
                      </button>

                      <button
                        onClick={() => handleEnrollCustomerInRoster(customer)}
                        className="w-full sm:flex-1 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-98"
                      >
                        <UserPlus size={13} />
                        <span>Add to Roster</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Royalties Ledger & Payouts */}
      {activeTab === 'ledger' && (
        <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search designer, order ID, product..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-brand-primary"
              />
            </div>

            <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl">
              {(['all', 'pending', 'approved', 'paid'] as const).map(st => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 text-[10px] font-black uppercase rounded-lg transition-all cursor-pointer ${
                    statusFilter === st
                      ? 'bg-white text-gray-900 shadow-xs'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {filteredRoyalties.length === 0 ? (
            <div className="py-12 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
              <DollarSign size={32} className="text-gray-300 mx-auto mb-2" />
              <p className="text-xs font-bold text-gray-600">No Royalty Events Found</p>
              <p className="text-[10px] text-gray-400 mt-0.5">
                When customers purchase gear linked to a designer, transactions log here automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="pb-3">Order / Product</th>
                    <th className="pb-3">Co-Designer</th>
                    <th className="pb-3">Qty & Price</th>
                    <th className="pb-3">Net Profit</th>
                    <th className="pb-3">Kickback Amount</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredRoyalties.map((r, idx) => {
                    const gross = r.unitPrice * r.quantity;
                    const totalCost = r.baseCost * r.quantity;
                    const profit = Math.max(0, gross - totalCost);
                    const prodMatch = effectiveCatalog.find(p => String(p.id) === String(r.productId));
                    const thumb = getProductThumbnail(r.productId, r.productName, prodMatch?.thumbnail_url, effectiveCatalog);

                    return (
                      <tr key={r.id || idx} className="hover:bg-gray-50/60 transition-colors">
                        <td className="py-3.5 pr-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-11 h-11 rounded-xl bg-gray-100 overflow-hidden shrink-0 border border-gray-200 flex items-center justify-center relative shadow-2xs">
                              <img 
                                src={thumb} 
                                alt={r.productName} 
                                className="w-full h-full object-cover" 
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  const target = e.currentTarget as HTMLImageElement;
                                  target.src = 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80';
                                }}
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-gray-900 truncate">{r.productName}</p>
                              <span className="text-[10px] text-gray-400 font-mono">
                                Order #{r.orderId?.slice(0, 8)}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5">
                          <p className="font-bold text-gray-900">{r.designerName}</p>
                          <p className="text-[10px] text-gray-500 font-mono">{r.designerEmail}</p>
                        </td>
                        <td className="py-3.5 text-gray-700">
                          {r.quantity}x @ ${r.unitPrice.toFixed(2)}
                        </td>
                        <td className="py-3.5 text-gray-600">
                          ${profit.toFixed(2)}
                        </td>
                        <td className="py-3.5">
                          <span className="font-black text-emerald-600 text-sm">
                            ${r.royaltyAmount.toFixed(2)}
                          </span>
                          <span className="block text-[9px] text-gray-400">
                            {r.royaltyRate}% of {r.royaltyType === 'flat' ? 'flat' : 'profit'}
                          </span>
                        </td>
                        <td className="py-3.5">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            r.status === 'paid'
                              ? 'bg-teal-100 text-teal-800'
                              : r.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {r.status}
                          </span>
                          {r.payoutTxId && (
                            <span className="block text-[9px] font-mono text-gray-400 mt-0.5">
                              Tx: {r.payoutTxId}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 text-right space-x-1.5">
                          {r.status === 'pending' && (
                            <button
                              onClick={() => r.id && handleUpdateStatus(r.id, 'approved')}
                              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] font-bold rounded-lg transition-colors cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          {r.status !== 'paid' && (
                            <button
                              onClick={() => handleOpenPayoutModal(r)}
                              className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-black rounded-lg transition-colors cursor-pointer"
                            >
                              Disburse Payout
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Artisan Pitches & Proposals */}
      {activeTab === 'pitches' && (
        <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-6">
          <div>
            <h3 className="font-heading font-black text-lg text-gray-900 mb-1">
              Submitted Artisan Pitches & Proposals
            </h3>
            <p className="text-xs text-gray-500">
              Review concepts submitted by guild members and instantly convert them into product assignments.
            </p>
          </div>

          {pitches.length === 0 ? (
            <div className="py-14 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
              <Sparkles size={36} className="text-gray-300 mx-auto mb-2" />
              <p className="text-xs font-bold text-gray-600">No Pitches Submitted Yet</p>
              <p className="text-[10px] text-gray-400 mt-1">
                Artisans can submit design proposals anytime via their Creator Studio or the Artisan Pitch Portal.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {pitches.map(pitch => (
                <div key={pitch.id} className="p-5 rounded-2xl border border-gray-100 bg-slate-50/50 space-y-3.5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <h4 className="font-heading font-black text-base text-gray-900">{pitch.title}</h4>
                        <p className="text-[11px] text-gray-500">
                          By <strong className="text-gray-800">{pitch.userName}</strong> ({pitch.userEmail}) • <span className="font-bold text-amber-700">{pitch.targetCategory || 'Custom'}</span>
                        </p>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        pitch.status === 'accepted' ? 'bg-emerald-100 text-emerald-800' :
                        pitch.status === 'declined' ? 'bg-rose-100 text-rose-800' :
                        'bg-amber-100 text-amber-800'
                      }`}>
                        {pitch.status}
                      </span>
                    </div>

                    {pitch.imageUrl && (
                      <div className="w-full h-44 rounded-xl overflow-hidden bg-gray-100 border border-gray-200 shadow-2xs mb-3">
                        <img 
                          src={pitch.imageUrl} 
                          alt={pitch.title} 
                          className="w-full h-full object-cover" 
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                        />
                      </div>
                    )}

                    <p className="text-xs text-gray-700 bg-white p-3.5 rounded-xl border border-gray-100 leading-relaxed mb-3">
                      {pitch.description}
                    </p>

                    {(pitch.portfolioUrl || pitch.socialHandle) && (
                      <div className="flex items-center gap-3 text-[11px] text-gray-500 mb-2 font-mono">
                        {pitch.portfolioUrl && (
                          <a href={pitch.portfolioUrl} target="_blank" rel="noreferrer" className="text-cyan-600 hover:underline flex items-center gap-1">
                            <ExternalLink size={12} /> Portfolio
                          </a>
                        )}
                        {pitch.socialHandle && (
                          <span>Handle: {pitch.socialHandle}</span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs pt-2 border-t border-gray-200">
                    <span className="font-black text-amber-900 bg-amber-100 px-2.5 py-1 rounded-lg text-xs">
                      Proposed Split: {pitch.proposedRoyaltyRate || 20}%
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handlePitchToAssignment(pitch)}
                        className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white font-black text-xs rounded-xl shadow-xs cursor-pointer flex items-center gap-1"
                      >
                        <Plus size={13} />
                        <span>Assign to Product</span>
                      </button>

                      {pitch.status === 'submitted' && pitch.id && (
                        <>
                          <button
                            onClick={() => handlePitchStatus(pitch.id!, 'accepted')}
                            className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs rounded-xl cursor-pointer"
                          >
                            Accept
                          </button>
                          <button
                            onClick={() => handlePitchStatus(pitch.id!, 'declined')}
                            className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl cursor-pointer"
                          >
                            Decline
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Assign Designer Modal */}
      <AnimatePresence>
        {showAssignModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-2xl bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-gray-100 max-h-[92vh] overflow-y-auto my-6"
            >
              <div className="flex items-center justify-between mb-5 pb-3 border-b border-gray-100">
                <div>
                  <h3 className="font-heading font-black text-xl text-gray-900 flex items-center gap-2">
                    <Palette size={20} className="text-amber-500" />
                    Assign Co-Designer to Product
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Pick a store purchaser, select from registered artisans, or create a new co-designer entry.
                  </p>
                </div>
                <button 
                  onClick={() => setShowAssignModal(false)}
                  className="text-gray-400 hover:text-gray-600 font-bold text-sm cursor-pointer p-1.5 hover:bg-gray-100 rounded-full"
                >
                  ✕
                </button>
              </div>

              {/* Designer Selection Tabs */}
              <div className="mb-5 bg-gray-50 p-1.5 rounded-2xl border border-gray-200/80">
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() => setDesignerPickerTab('customers')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      designerPickerTab === 'customers'
                        ? 'bg-white text-gray-900 shadow-xs'
                        : 'text-gray-500 hover:text-gray-800'
                    }`}
                  >
                    <ShoppingBag size={14} className={designerPickerTab === 'customers' ? 'text-amber-600' : 'text-gray-400'} />
                    <span>Store Customers ({storeCustomers.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDesignerPickerTab('saved')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      designerPickerTab === 'saved'
                        ? 'bg-white text-gray-900 shadow-xs'
                        : 'text-gray-500 hover:text-gray-800'
                    }`}
                  >
                    <Users size={14} className={designerPickerTab === 'saved' ? 'text-amber-600' : 'text-gray-400'} />
                    <span>Saved Artisans ({savedDesigners.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDesignerPickerTab('new')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      designerPickerTab === 'new'
                        ? 'bg-white text-gray-900 shadow-xs'
                        : 'text-gray-500 hover:text-gray-800'
                    }`}
                  >
                    <UserPlus size={14} className={designerPickerTab === 'new' ? 'text-amber-600' : 'text-gray-400'} />
                    <span>+ Quick Add New</span>
                  </button>
                </div>
              </div>

              {/* Sub-tab 1: Past Store Customers */}
              {designerPickerTab === 'customers' && (
                <div className="p-4 bg-amber-50/40 rounded-2xl border border-amber-200/50 mb-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                      <ShoppingBag size={13} className="text-amber-600" />
                      Choose Someone Who Purchased from Your Store
                    </span>
                    <span className="text-[10px] text-amber-700 font-bold">
                      {filteredStoreCustomers.length} match{filteredStoreCustomers.length === 1 ? '' : 'es'}
                    </span>
                  </div>

                  <div className="relative">
                    <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search store buyers by customer name or email..."
                      value={customerSearchQuery}
                      onChange={e => setCustomerSearchQuery(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-gray-200 rounded-xl outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                    {filteredStoreCustomers.length === 0 ? (
                      <p className="text-[11px] text-gray-500 py-3 text-center">
                        No customer purchase records matching search.
                      </p>
                    ) : (
                      filteredStoreCustomers.map((cust, cIdx) => (
                        <div
                          key={cust.email || cIdx}
                          className="p-2.5 bg-white rounded-xl border border-gray-200/80 flex items-center justify-between gap-3 hover:border-amber-400 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-gray-900 truncate">{cust.name}</p>
                            <p className="text-[10px] text-gray-500 font-mono truncate">{cust.email}</p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="px-2 py-0.5 bg-amber-100 text-amber-900 rounded-md text-[10px] font-bold">
                              🛒 {cust.orderCount} {cust.orderCount > 1 ? 'orders' : 'order'} • ${cust.totalSpent.toFixed(2)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleSelectCustomer(cust)}
                              className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-[10px] font-black cursor-pointer shadow-xs"
                            >
                              Select
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Sub-tab 2: Saved Co-Designers */}
              {designerPickerTab === 'saved' && (
                <div className="p-4 bg-teal-50/40 rounded-2xl border border-teal-200/50 mb-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-teal-900 flex items-center gap-1.5">
                      <Users size={13} className="text-teal-600" />
                      Select from Saved Co-Designers
                    </span>
                    <span className="text-[10px] text-teal-700 font-bold">
                      {filteredSavedDesigners.length} designer{filteredSavedDesigners.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="relative">
                    <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search registered creators by name, specialty, email..."
                      value={savedDesignerSearchQuery}
                      onChange={e => setSavedDesignerSearchQuery(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-gray-200 rounded-xl outline-none focus:border-teal-500"
                    />
                  </div>

                  <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                    {filteredSavedDesigners.length === 0 ? (
                      <p className="text-[11px] text-gray-500 py-3 text-center">
                        No saved co-designers found. Use "+ Quick Add New" to register a creator!
                      </p>
                    ) : (
                      filteredSavedDesigners.map((des, dIdx) => (
                        <div
                          key={des.designerEmail || dIdx}
                          className="p-2.5 bg-white rounded-xl border border-gray-200/80 flex items-center justify-between gap-3 hover:border-teal-400 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-gray-900 truncate">{des.designerName}</p>
                            <p className="text-[10px] text-gray-500 font-mono truncate">{des.designerEmail}</p>
                            {des.specialty && (
                              <span className="text-[9px] text-teal-700 font-semibold">{des.specialty}</span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="px-2 py-0.5 bg-teal-100 text-teal-900 rounded-md text-[10px] font-bold font-mono">
                              {des.defaultRoyaltyRate || 20}% Rate
                            </span>
                            <button
                              type="button"
                              onClick={() => handleSelectSavedDesigner(des)}
                              className="px-2.5 py-1 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-[10px] font-black cursor-pointer shadow-xs"
                            >
                              Select
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Sub-tab 3: Quick Add New Co-Designer */}
              {designerPickerTab === 'new' && (
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 mb-5 space-y-3">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <UserPlus size={13} className="text-amber-500" />
                    Quickly Register a New Co-Designer
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-black uppercase text-gray-500 mb-0.5">
                        Designer Full Name *
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Eldrin Swiftquill"
                        value={newDesignerName}
                        onChange={e => setNewDesignerName(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-gray-200 rounded-xl outline-none focus:border-amber-500 font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase text-gray-500 mb-0.5">
                        Designer Email *
                      </label>
                      <input
                        type="email"
                        placeholder="eldrin@artisan.guild"
                        value={newDesignerEmail}
                        onChange={e => setNewDesignerEmail(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-gray-200 rounded-xl outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-black uppercase text-gray-500 mb-0.5">
                        Specialty / Craft
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Dragon Runes"
                        value={newDesignerSpecialty}
                        onChange={e => setNewDesignerSpecialty(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-gray-200 rounded-xl outline-none focus:border-amber-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase text-gray-500 mb-0.5">
                        Payout Method
                      </label>
                      <select
                        value={newDesignerPayoutMethod}
                        onChange={e => setNewDesignerPayoutMethod(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-gray-200 rounded-xl outline-none focus:border-amber-500"
                      >
                        <option value="PayPal">PayPal</option>
                        <option value="Venmo">Venmo</option>
                        <option value="Store Credit">Store Credit (Embers)</option>
                        <option value="Direct ACH">Bank ACH</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase text-gray-500 mb-0.5">
                        Default Cut (%)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={newDesignerDefaultRate}
                        onChange={e => setNewDesignerDefaultRate(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-gray-200 rounded-xl outline-none focus:border-amber-500 font-bold"
                      />
                    </div>
                  </div>

                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      disabled={creatingDesigner || !newDesignerName.trim() || !newDesignerEmail.trim()}
                      onClick={handleCreateNewDesigner}
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
                    >
                      {creatingDesigner ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                      <span>Save & Choose this Co-Designer</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Active Selected Designer Summary Card */}
              {designerEmail && (
                <div className="p-3.5 bg-emerald-50/80 border border-emerald-200 rounded-2xl mb-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black text-xs shrink-0">
                      {designerName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="font-heading font-black text-xs text-gray-900 truncate">{designerName}</p>
                        {selectedOriginLabel && (
                          <span className="text-[9px] font-bold text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded-full">
                            {selectedOriginLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-gray-500 font-mono truncate">{designerEmail}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setDesignerName('');
                      setDesignerEmail('');
                      setSelectedOriginLabel(null);
                    }}
                    className="text-[10px] text-gray-400 hover:text-rose-600 font-bold underline cursor-pointer shrink-0"
                  >
                    Clear / Change
                  </button>
                </div>
              )}

              {/* Main Assignment Form */}
              <form onSubmit={handleSaveAssignment} className="space-y-4">
                {/* Product Selection */}
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                    Catalog Product to Link
                  </label>
                  <select
                    value={selectedProductId}
                    onChange={e => setSelectedProductId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500 font-bold"
                    required
                  >
                    {effectiveCatalog.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} (SKU #{p.id} - ${p.variants?.[0]?.price || '24.99'})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Product preview banner */}
                {(() => {
                  const currentP = effectiveCatalog.find(p => String(p.id) === String(selectedProductId));
                  if (!currentP) return null;
                  const thumb = getProductThumbnail(currentP.id, currentP.name, currentP.thumbnail_url, effectiveCatalog);
                  return (
                    <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-white border border-gray-200 overflow-hidden shrink-0">
                        <img 
                          src={thumb} 
                          alt={currentP.name} 
                          className="w-full h-full object-cover" 
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const target = e.currentTarget as HTMLImageElement;
                            target.src = 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80';
                          }}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-xs text-gray-900 truncate">{currentP.name}</p>
                        <p className="text-[10px] text-gray-500">Retail price: ${currentP.variants?.[0]?.price || '24.99'}</p>
                      </div>
                    </div>
                  );
                })()}

                {/* Option to choose directly from the store customer list */}
                <div className="p-3.5 bg-amber-50/70 border border-amber-200/90 rounded-2xl">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[11px] font-black uppercase tracking-wider text-amber-950 flex items-center gap-1.5">
                      <ShoppingBag size={13} className="text-amber-600" />
                      Choose Someone from Customer List
                    </label>
                    <span className="text-[10px] text-amber-800 font-bold">
                      {storeCustomers.length} registered customers
                    </span>
                  </div>
                  <select
                    value={storeCustomers.some(c => c.email.toLowerCase() === designerEmail.toLowerCase()) ? designerEmail.toLowerCase() : ''}
                    onChange={e => {
                      const selected = storeCustomers.find(c => c.email.toLowerCase() === e.target.value.toLowerCase());
                      if (selected) {
                        handleSelectCustomer(selected);
                      }
                    }}
                    className="w-full px-3 py-2 text-xs bg-white border border-amber-300 rounded-xl outline-none focus:border-amber-500 font-medium text-gray-900 cursor-pointer shadow-2xs"
                  >
                    <option value="">-- Choose someone from customer list ({storeCustomers.length} available) --</option>
                    {storeCustomers.map((cust, idx) => (
                      <option key={cust.email || idx} value={cust.email.toLowerCase()}>
                        {cust.name} ({cust.email}) — {cust.orderCount} {cust.orderCount === 1 ? 'order' : 'orders'} • ${cust.totalSpent.toFixed(2)}{cust.city ? ` • ${cust.city}` : ''}
                      </option>
                    ))}
                  </select>

                  {/* Visual confirmation if chosen from customer list */}
                  {storeCustomers.some(c => c.email.toLowerCase() === designerEmail.toLowerCase()) && (
                    <div className="mt-2.5 p-2 bg-white/90 border border-amber-300 rounded-xl flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 text-amber-950 min-w-0">
                        <Check size={13} className="text-emerald-600 shrink-0" />
                        <span className="truncate">
                          Chosen: <strong className="font-bold">{designerName}</strong> ({designerEmail})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDesignerName('');
                          setDesignerEmail('');
                          setDesignerId('');
                          setSelectedOriginLabel(null);
                        }}
                        className="text-[10px] text-amber-800 hover:text-amber-950 font-bold underline cursor-pointer shrink-0 ml-2"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                      Designer Name *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Roland Emberforge"
                      value={designerName}
                      onChange={e => setDesignerName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500 font-bold"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                      Designer Email *
                    </label>
                    <input
                      type="email"
                      placeholder="creator@gmail.com"
                      value={designerEmail}
                      onChange={e => setDesignerEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                      Royalty Model
                    </label>
                    <select
                      value={royaltyType}
                      onChange={e => setRoyaltyType(e.target.value as any)}
                      className="w-full px-3 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500 font-bold"
                    >
                      <option value="percent_profit">% of Profit</option>
                      <option value="percent_revenue">% of Revenue</option>
                      <option value="flat">Flat $ Fee</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                      Rate {royaltyType === 'flat' ? '($)' : '(%)'}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="100"
                      value={royaltyRate}
                      onChange={e => setRoyaltyRate(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500 font-bold"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                      Base Cost ($)
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      min="0"
                      value={baseCost}
                      onChange={e => setBaseCost(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500 font-bold"
                      required
                    />
                  </div>
                </div>

                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 leading-snug">
                  💡 <strong>Calculation Preview:</strong> For a $34.99 sale with a ${baseCost.toFixed(2)} base cost, net profit is ${(34.99 - baseCost).toFixed(2)}. The designer receives <strong>${((34.99 - baseCost) * (royaltyRate / 100)).toFixed(2)}</strong> per unit sold.
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                    Internal Notes / Deal Contract Terms
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g. 50-50 art collaboration agreement finalized May 2026."
                    value={designerNotes}
                    onChange={e => setDesignerNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowAssignModal(false)}
                    className="px-4 py-2.5 text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingAssignment || !designerEmail.trim()}
                    className="px-6 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
                  >
                    {savingAssignment ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                    <span>Save Assignment</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Standalone Create Co-Designer Modal (with Customer List Option) */}
      <AnimatePresence>
        {showStandaloneNewDesignerModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-xl bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-gray-100 my-8 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 flex items-center justify-center font-black">
                    <UserPlus size={18} />
                  </div>
                  <div>
                    <h3 className="font-heading font-black text-lg text-gray-900 leading-tight">
                      Register New Co-Designer
                    </h3>
                    <p className="text-[11px] text-gray-500">
                      Choose someone from your customer list or enter artisan details manually.
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowStandaloneNewDesignerModal(false)}
                  className="text-gray-400 hover:text-gray-600 font-bold text-sm cursor-pointer p-1"
                >
                  ✕
                </button>
              </div>

              {/* Mode Switcher: Choose from Customer List vs Manual Input */}
              <div className="mb-5 bg-gray-100/80 p-1 rounded-2xl flex gap-1">
                <button
                  type="button"
                  onClick={() => setStandaloneModalMode('customer')}
                  className={cn(
                    "flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer",
                    standaloneModalMode === 'customer'
                      ? "bg-white text-amber-950 shadow-xs border border-amber-200/60"
                      : "text-gray-600 hover:text-gray-900"
                  )}
                >
                  <ShoppingBag size={14} className={standaloneModalMode === 'customer' ? "text-amber-600" : "text-gray-400"} />
                  <span>Choose from Customer List ({storeCustomers.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStandaloneModalMode('manual')}
                  className={cn(
                    "flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer",
                    standaloneModalMode === 'manual'
                      ? "bg-white text-gray-900 shadow-xs border border-gray-200"
                      : "text-gray-600 hover:text-gray-900"
                  )}
                >
                  <UserPlus size={14} className={standaloneModalMode === 'manual' ? "text-amber-600" : "text-gray-400"} />
                  <span>Manual Input</span>
                </button>
              </div>

              {/* Sub-view: Customer Picker */}
              {standaloneModalMode === 'customer' && !selectedCustomerForRoster && (
                <div className="p-4 bg-amber-50/50 rounded-2xl border border-amber-200/70 mb-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                      <ShoppingBag size={13} className="text-amber-600" />
                      Pick an Existing Store Customer
                    </span>
                    <span className="text-[10px] text-amber-700 font-bold">
                      {filteredStandaloneCustomers.length} match{filteredStandaloneCustomers.length === 1 ? '' : 'es'}
                    </span>
                  </div>

                  <div className="relative">
                    <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search customer by name, email, or city..."
                      value={standaloneCustomerSearch}
                      onChange={e => setStandaloneCustomerSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-gray-200 rounded-xl outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="max-h-52 overflow-y-auto space-y-2 pr-1">
                    {filteredStandaloneCustomers.length === 0 ? (
                      <p className="text-[11px] text-gray-500 py-4 text-center">
                        No store customers match your search query.
                      </p>
                    ) : (
                      filteredStandaloneCustomers.map((cust, cIdx) => (
                        <div
                          key={cust.email || cIdx}
                          className="p-3 bg-white rounded-xl border border-gray-200/80 flex items-center justify-between gap-3 hover:border-amber-400 hover:shadow-xs transition-all"
                        >
                          <div className="min-w-0 flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-800 font-black text-xs flex items-center justify-center shrink-0">
                              {cust.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-xs text-gray-900 truncate">{cust.name}</p>
                              <p className="text-[10px] text-gray-500 font-mono truncate">{cust.email}</p>
                              {(cust.city || cust.state) && (
                                <p className="text-[9px] text-gray-400 truncate">
                                  📍 {[cust.city, cust.state].filter(Boolean).join(', ')}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="px-2 py-0.5 bg-amber-100 text-amber-900 rounded-md text-[10px] font-bold">
                              🛒 {cust.orderCount} {cust.orderCount === 1 ? 'order' : 'orders'} • ${cust.totalSpent.toFixed(2)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleSelectCustomerForRoster(cust)}
                              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-black cursor-pointer shadow-xs active:scale-95"
                            >
                              Select
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Active Linked Customer Badge */}
              {selectedCustomerForRoster && (
                <div className="p-3.5 bg-emerald-50/90 border border-emerald-200 rounded-2xl mb-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black text-xs shrink-0">
                      <Check size={14} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-xs text-gray-900">{selectedCustomerForRoster.name}</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[9px] font-black">
                          Linked Store Customer
                        </span>
                      </div>
                      <p className="text-[10px] text-gray-500 font-mono truncate">
                        {selectedCustomerForRoster.email} &bull; {selectedCustomerForRoster.orderCount} orders (${selectedCustomerForRoster.totalSpent.toFixed(2)})
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCustomerForRoster(null);
                      setNewDesignerName('');
                      setNewDesignerEmail('');
                    }}
                    className="text-[10px] text-gray-500 hover:text-rose-600 font-bold underline cursor-pointer shrink-0"
                  >
                    Change Customer
                  </button>
                </div>
              )}

              <form onSubmit={handleCreateNewDesigner} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                      Designer Full Name *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Eldrin Swiftquill"
                      value={newDesignerName}
                      onChange={e => setNewDesignerName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500 font-bold"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                      Designer Contact Email *
                    </label>
                    <input
                      type="email"
                      placeholder="eldrin@artisan.guild"
                      value={newDesignerEmail}
                      onChange={e => setNewDesignerEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                      Artisan Specialty / Craft
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Heavy Hoodies & Dragon Sigils"
                      value={newDesignerSpecialty}
                      onChange={e => setNewDesignerSpecialty(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                      Default Profit Cut (%)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={newDesignerDefaultRate}
                      onChange={e => setNewDesignerDefaultRate(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500 font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                      Payout Method
                    </label>
                    <select
                      value={newDesignerPayoutMethod}
                      onChange={e => setNewDesignerPayoutMethod(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500 font-bold"
                    >
                      <option value="PayPal">PayPal</option>
                      <option value="Venmo">Venmo</option>
                      <option value="Store Credit">Store Credit (Forge Embers)</option>
                      <option value="Direct ACH">Direct ACH / Wire</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                      Payout Account / Handle
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. @artisan or paypal@gmail.com"
                      value={newDesignerPayoutHandle}
                      onChange={e => setNewDesignerPayoutHandle(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                    Bio & Background Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Artisan background, tabletop campaign designer, or studio partner details..."
                    value={newDesignerBio}
                    onChange={e => setNewDesignerBio(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowStandaloneNewDesignerModal(false)}
                    className="px-4 py-2.5 text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingDesigner || !newDesignerName.trim() || !newDesignerEmail.trim()}
                    className="px-6 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-md cursor-pointer flex items-center gap-1.5 active:scale-95"
                  >
                    {creatingDesigner ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
                    <span>Save to Roster</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Disburse Payout Modal */}
      <AnimatePresence>
        {showPayoutModal && targetRoyalty && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-gray-100"
            >
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
                <h3 className="font-heading font-black text-lg text-gray-900 flex items-center gap-2">
                  <CreditCard size={18} className="text-teal-600" />
                  Disburse Royalty Payout
                </h3>
                <button 
                  onClick={() => setShowPayoutModal(false)}
                  className="text-gray-400 hover:text-gray-600 font-bold text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleConfirmPayout} className="space-y-4">
                <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl text-xs text-teal-900 space-y-1">
                  <div className="flex justify-between font-bold">
                    <span>Payee:</span>
                    <span>{targetRoyalty.designerName} ({targetRoyalty.designerEmail})</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Amount:</span>
                    <span className="font-black text-sm text-teal-700">${targetRoyalty.royaltyAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-teal-800/80">
                    <span>Product / Order:</span>
                    <span>{targetRoyalty.productName} (#{targetRoyalty.orderId.slice(0, 8)})</span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                    Payout Method
                  </label>
                  <select
                    value={payoutMethod}
                    onChange={e => setPayoutMethod(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-teal-500 font-bold"
                  >
                    <option value="PayPal">PayPal</option>
                    <option value="Venmo">Venmo</option>
                    <option value="Instore Credit">Instore Credit (Forge Embers)</option>
                    <option value="Stripe Connect">Stripe Transfer</option>
                    <option value="Direct ACH / Wire">Direct ACH / Wire</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                    Transaction ID / Reference Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. PP-9847192837"
                    value={payoutTxId}
                    onChange={e => setPayoutTxId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-teal-500 font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                    Payout Notes (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="May 2026 cycle disbursement"
                    value={payoutNotes}
                    onChange={e => setPayoutNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-teal-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowPayoutModal(false)}
                    className="px-4 py-2.5 text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updatingStatus || !payoutTxId.trim()}
                    className="px-6 py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
                  >
                    {updatingStatus ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                    <span>Record Paid Transfer</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
