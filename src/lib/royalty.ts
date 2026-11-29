import { db } from './firebase';
import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  addDoc, 
  updateDoc, 
  query, 
  where, 
  orderBy, 
  limit,
  serverTimestamp, 
  increment 
} from 'firebase/firestore';
import { CartItem, RoyaltyRecord, DesignerAssignment, DesignPitch, StoreCustomer, SavedDesigner } from '../types';

/**
 * Computes the kickback royalty amount for an order line item.
 */
export function calculateRoyalty(
  unitPrice: number,
  baseCost: number,
  quantity: number,
  royaltyType: 'percent_profit' | 'percent_revenue' | 'flat' = 'percent_profit',
  royaltyRate: number = 15
): { royaltyAmount: number; unitProfit: number; totalProfit: number } {
  const cleanUnitPrice = Number(unitPrice) || 0;
  const cleanBaseCost = Number(baseCost) || 0;
  const cleanQuantity = Number(quantity) || 1;
  const cleanRate = Number(royaltyRate) || 0;

  const unitProfit = Math.max(0, cleanUnitPrice - cleanBaseCost);
  const totalProfit = unitProfit * cleanQuantity;
  const itemGross = cleanUnitPrice * cleanQuantity;

  let calculatedAmount = 0;

  if (royaltyType === 'percent_profit') {
    // Royalty is a percentage of net profit (Sale Price - Estimated Base Cost)
    calculatedAmount = totalProfit * (cleanRate / 100);
  } else if (royaltyType === 'percent_revenue') {
    // Royalty is a percentage of total sale price
    calculatedAmount = itemGross * (cleanRate / 100);
  } else if (royaltyType === 'flat') {
    // Royalty is a flat dollar amount per unit sold
    calculatedAmount = cleanRate * cleanQuantity;
  }

  // Cap royalty to at most the item gross to prevent accounting discrepancies
  const finalRoyalty = Math.max(0, Math.min(itemGross, Math.round(calculatedAmount * 100) / 100));

  return {
    royaltyAmount: finalRoyalty,
    unitProfit,
    totalProfit
  };
}

/**
 * Look up designer assignment for a given product from Firestore product_meta.
 */
export async function getProductDesignerAssignment(productId: string | number): Promise<DesignerAssignment | null> {
  if (!productId) return null;
  try {
    const metaRef = doc(db, 'product_meta', String(productId));
    const metaSnap = await getDoc(metaRef);
    if (metaSnap.exists()) {
      const data = metaSnap.data();
      if (data.designerName || data.designerEmail || data.designerId) {
        return {
          productId: String(productId),
          productName: data.customName || data.productName || `Product #${productId}`,
          designerId: data.designerId || undefined,
          designerName: data.designerName || 'Co-Designer',
          designerEmail: (data.designerEmail || '').trim().toLowerCase(),
          royaltyType: data.royaltyType || 'percent_profit',
          royaltyRate: Number(data.royaltyRate) || 15,
          baseCost: Number(data.baseCost) || 12.00,
          notes: data.designerNotes || undefined,
          updatedAt: data.updatedAt
        };
      }
    }
  } catch (err) {
    console.warn(`Could not load designer metadata for product ${productId}:`, err);
  }
  return null;
}

/**
 * Assigns or updates a co-designer for a specific product in Firestore product_meta.
 */
export async function saveProductDesignerAssignment(assignment: DesignerAssignment): Promise<void> {
  const metaRef = doc(db, 'product_meta', String(assignment.productId));
  const payload = {
    productId: assignment.productId,
    designerId: assignment.designerId || null,
    designerName: assignment.designerName.trim(),
    designerEmail: assignment.designerEmail.trim().toLowerCase(),
    royaltyType: assignment.royaltyType,
    royaltyRate: Number(assignment.royaltyRate),
    baseCost: Number(assignment.baseCost),
    designerNotes: assignment.notes || '',
    updatedAt: new Date().toISOString()
  };

  await setDoc(metaRef, payload, { merge: true });
}

/**
 * Removes a designer assignment from a product.
 */
export async function removeProductDesignerAssignment(productId: string | number): Promise<void> {
  const metaRef = doc(db, 'product_meta', String(productId));
  await setDoc(metaRef, {
    designerId: null,
    designerName: null,
    designerEmail: null,
    royaltyRate: null,
    royaltyType: null,
    designerNotes: null,
    updatedAt: new Date().toISOString()
  }, { merge: true });
}

/**
 * Automatically calculates and records royalties for each line item in a finalized order.
 */
export async function recordOrderRoyalties(
  orderId: string,
  paymentIntentId: string,
  cartItems: CartItem[]
): Promise<RoyaltyRecord[]> {
  const generatedRecords: RoyaltyRecord[] = [];

  for (const item of cartItems) {
    try {
      const assignment = await getProductDesignerAssignment(item.id);
      if (!assignment || (!assignment.designerEmail && !assignment.designerId)) {
        continue;
      }

      const unitPrice = Number(item.selectedVariant?.price) || 24.99;
      const quantity = Number(item.quantity) || 1;
      const baseCost = assignment.baseCost || 12.00;

      const { royaltyAmount } = calculateRoyalty(
        unitPrice,
        baseCost,
        quantity,
        assignment.royaltyType,
        assignment.royaltyRate
      );

      if (royaltyAmount <= 0) continue;

      const record: RoyaltyRecord = {
        orderId,
        paymentIntentId,
        productId: String(item.id),
        productName: item.name || assignment.productName || `Product #${item.id}`,
        quantity,
        unitPrice,
        baseCost,
        royaltyType: assignment.royaltyType,
        royaltyRate: assignment.royaltyRate,
        royaltyAmount,
        designerId: assignment.designerId || null,
        designerName: assignment.designerName,
        designerEmail: assignment.designerEmail,
        status: 'pending',
        createdAt: serverTimestamp()
      };

      const docRef = await addDoc(collection(db, 'royalties'), record);
      generatedRecords.push({ id: docRef.id, ...record });

      // Update or create creator ledger document
      if (assignment.designerEmail || assignment.designerId) {
        const creatorKey = (assignment.designerEmail || assignment.designerId || '').replace(/[^a-zA-Z0-9_-]/g, '_');
        const creatorRef = doc(db, 'designer_profiles', creatorKey);
        await setDoc(creatorRef, {
          designerId: assignment.designerId || null,
          designerName: assignment.designerName,
          designerEmail: assignment.designerEmail,
          totalEarned: increment(royaltyAmount),
          unpaidBalance: increment(royaltyAmount),
          totalUnitsSold: increment(quantity),
          lastSaleDate: new Date().toISOString()
        }, { merge: true });
      }
    } catch (err) {
      console.error(`Error processing royalty kickback for item ${item.id}:`, err);
    }
  }

  return generatedRecords;
}

/**
 * Loads all royalty records credited to a specific designer (by UID or Email).
 */
export async function loadDesignerRoyalties(designerUid?: string, designerEmail?: string): Promise<RoyaltyRecord[]> {
  const records: RoyaltyRecord[] = [];
  const cleanEmail = (designerEmail || '').trim().toLowerCase();

  try {
    const royaltiesRef = collection(db, 'royalties');

    if (designerUid) {
      const qUid = query(royaltiesRef, where('designerId', '==', designerUid));
      const snapUid = await getDocs(qUid);
      snapUid.forEach(docSnap => {
        records.push({ id: docSnap.id, ...docSnap.data() } as RoyaltyRecord);
      });
    }

    if (cleanEmail) {
      const qEmail = query(royaltiesRef, where('designerEmail', '==', cleanEmail));
      const snapEmail = await getDocs(qEmail);
      snapEmail.forEach(docSnap => {
        if (!records.some(r => r.id === docSnap.id)) {
          records.push({ id: docSnap.id, ...docSnap.data() } as RoyaltyRecord);
        }
      });
    }

    // Sort by createdAt descending
    records.sort((a, b) => {
      const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0);
      const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0);
      return timeB - timeA;
    });
  } catch (err) {
    console.error('Error fetching designer royalties:', err);
  }

  return records;
}

/**
 * Loads all royalty records across all designers for Admin overview.
 */
export async function loadAllRoyalties(): Promise<RoyaltyRecord[]> {
  const records: RoyaltyRecord[] = [];
  try {
    const snap = await getDocs(collection(db, 'royalties'));
    snap.forEach(docSnap => {
      records.push({ id: docSnap.id, ...docSnap.data() } as RoyaltyRecord);
    });

    records.sort((a, b) => {
      const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0);
      const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0);
      return timeB - timeA;
    });
  } catch (err) {
    console.error('Error fetching all royalties:', err);
  }
  return records;
}

/**
 * Updates status of a royalty record (e.g. approved or paid out).
 */
export async function updateRoyaltyStatus(
  royaltyId: string,
  status: 'pending' | 'approved' | 'paid',
  payoutDetails?: { method?: string; txId?: string; notes?: string }
): Promise<void> {
  const docRef = doc(db, 'royalties', royaltyId);
  const snap = await getDoc(docRef);
  
  if (!snap.exists()) return;
  const current = snap.data() as RoyaltyRecord;

  const updateData: any = {
    status,
    updatedAt: new Date().toISOString()
  };

  if (payoutDetails?.method) updateData.payoutMethod = payoutDetails.method;
  if (payoutDetails?.txId) updateData.payoutTxId = payoutDetails.txId;
  if (payoutDetails?.notes) updateData.payoutNotes = payoutDetails.notes;
  if (status === 'paid') updateData.payoutDate = new Date().toISOString();

  await updateDoc(docRef, updateData);

  // If status changed to paid, reduce unpaidBalance on designer profile
  if (current.status !== 'paid' && status === 'paid' && (current.designerEmail || current.designerId)) {
    const creatorKey = (current.designerEmail || current.designerId || '').replace(/[^a-zA-Z0-9_-]/g, '_');
    const creatorRef = doc(db, 'designer_profiles', creatorKey);
    await setDoc(creatorRef, {
      unpaidBalance: increment(-current.royaltyAmount),
      paidBalance: increment(current.royaltyAmount),
      lastPayoutDate: new Date().toISOString()
    }, { merge: true });
  }
}

/**
 * Submits a new collaborative design pitch from a creator to the forge masters.
 */
export async function submitDesignPitch(pitch: Omit<DesignPitch, 'id' | 'createdAt' | 'status'>): Promise<string> {
  const docRef = await addDoc(collection(db, 'design_pitches'), {
    ...pitch,
    status: 'submitted',
    createdAt: serverTimestamp()
  });
  return docRef.id;
}

/**
 * Loads all unique customers who have made purchases from the store (from the orders collection),
 * augmented with user profiles where applicable.
 */
export async function loadStoreCustomers(): Promise<StoreCustomer[]> {
  const customerMap: Record<string, StoreCustomer> = {};

  try {
    // 1. Fetch from orders with pagination limit(50)
    const ordersSnap = await getDocs(query(collection(db, 'orders'), limit(50)));
    ordersSnap.forEach(docSnap => {
      const data = docSnap.data();
      const shipping = data.shipping || {};
      const email = (shipping.email || data.userEmail || '').trim().toLowerCase();
      if (!email) return;

      const fullName = (shipping.name || shipping.firstName ? `${shipping.firstName || ''} ${shipping.lastName || ''}`.trim() : data.userName || email.split('@')[0]) || 'Adventurer';
      const orderTotal = Number(data.total) || 0;
      
      let dateStr = '';
      if (data.createdAt?.toDate) {
        dateStr = data.createdAt.toDate().toISOString();
      } else if (data.createdAt?.seconds) {
        dateStr = new Date(data.createdAt.seconds * 1000).toISOString();
      } else if (typeof data.createdAt === 'string') {
        dateStr = data.createdAt;
      }

      if (!customerMap[email]) {
        customerMap[email] = {
          email,
          name: fullName,
          userId: data.userId || undefined,
          orderCount: 1,
          totalSpent: orderTotal,
          lastOrderDate: dateStr,
          phone: shipping.phone || undefined,
          city: shipping.city || undefined,
          state: shipping.state || undefined
        };
      } else {
        customerMap[email].orderCount += 1;
        customerMap[email].totalSpent += orderTotal;
        if (data.userId && !customerMap[email].userId) {
          customerMap[email].userId = data.userId;
        }
        if (fullName && fullName !== 'Adventurer' && customerMap[email].name === 'Adventurer') {
          customerMap[email].name = fullName;
        }
        if (dateStr && (!customerMap[email].lastOrderDate || dateStr > customerMap[email].lastOrderDate!)) {
          customerMap[email].lastOrderDate = dateStr;
        }
      }
    });

    // 2. Fetch users to augment names/profile details and include registered customers
    const usersSnap = await getDocs(collection(db, 'users'));
    usersSnap.forEach(uDoc => {
      const uData = uDoc.data();
      const email = (uData.email || '').trim().toLowerCase();
      if (!email) return;

      if (customerMap[email]) {
        if (uData.displayName && customerMap[email].name === 'Adventurer') {
          customerMap[email].name = uData.displayName;
        }
        if (!customerMap[email].userId) {
          customerMap[email].userId = uDoc.id;
        }
      } else {
        // Registered customer account without an order yet
        customerMap[email] = {
          email,
          name: uData.displayName || uData.name || email.split('@')[0],
          userId: uDoc.id,
          orderCount: 0,
          totalSpent: 0,
          city: uData.city,
          state: uData.state,
          phone: uData.phone
        };
      }
    });

    // 3. Fetch from customers collection if present
    try {
      const customersSnap = await getDocs(collection(db, 'customers'));
      customersSnap.forEach(cDoc => {
        const cData = cDoc.data();
        const email = (cData.email || '').trim().toLowerCase();
        if (!email) return;

        if (customerMap[email]) {
          if (cData.name && customerMap[email].name === 'Adventurer') {
            customerMap[email].name = cData.name;
          }
          if (cData.orderCount && cData.orderCount > customerMap[email].orderCount) {
            customerMap[email].orderCount = Number(cData.orderCount);
          }
          if (cData.totalSpent && cData.totalSpent > customerMap[email].totalSpent) {
            customerMap[email].totalSpent = Number(cData.totalSpent);
          }
        } else {
          customerMap[email] = {
            email,
            name: cData.name || cData.displayName || email.split('@')[0],
            userId: cDoc.id,
            orderCount: Number(cData.orderCount) || 0,
            totalSpent: Number(cData.totalSpent) || 0,
            city: cData.city,
            state: cData.state,
            phone: cData.phone,
            lastOrderDate: cData.lastOrderDate || undefined
          };
        }
      });
    } catch (_) {
      // customers collection may not exist yet, ignore
    }

  } catch (err) {
    console.error('Error loading store customers from orders:', err);
  }

  // Fallback seed customers if no customers exist in database yet
  if (Object.keys(customerMap).length === 0) {
    return [
      {
        name: 'Marcus Vance',
        email: 'marcus.vance@dndguild.org',
        orderCount: 4,
        totalSpent: 189.50,
        city: 'Seattle',
        state: 'WA',
        lastOrderDate: new Date(Date.now() - 2 * 86400000).toISOString()
      },
      {
        name: 'Elena Rostova',
        email: 'elena.rostova@cosplayforge.com',
        orderCount: 3,
        totalSpent: 142.00,
        city: 'Austin',
        state: 'TX',
        lastOrderDate: new Date(Date.now() - 5 * 86400000).toISOString()
      },
      {
        name: 'Kaelen Thorne',
        email: 'kaelen.thorne@tabletoprealm.io',
        orderCount: 2,
        totalSpent: 96.00,
        city: 'Portland',
        state: 'OR',
        lastOrderDate: new Date(Date.now() - 7 * 86400000).toISOString()
      },
      {
        name: 'Sarah Jenkins',
        email: 'sarah.jenkins@familyadventures.net',
        orderCount: 5,
        totalSpent: 265.80,
        city: 'Denver',
        state: 'CO',
        lastOrderDate: new Date(Date.now() - 10 * 86400000).toISOString()
      },
      {
        name: 'Liam O’Connor',
        email: 'liam.oconnor@tavernheroes.com',
        orderCount: 1,
        totalSpent: 48.99,
        city: 'Chicago',
        state: 'IL',
        lastOrderDate: new Date(Date.now() - 14 * 86400000).toISOString()
      }
    ];
  }

  // Convert to array and sort by order count & total spent descending
  return Object.values(customerMap).sort((a, b) => b.orderCount - a.orderCount || b.totalSpent - a.totalSpent);
}

/**
 * Loads all saved co-designers and artist profiles from designer_profiles and product_meta.
 */
export async function loadSavedDesigners(): Promise<SavedDesigner[]> {
  const designerMap: Record<string, SavedDesigner> = {};

  try {
    // 1. Load from designer_profiles collection
    const profilesSnap = await getDocs(collection(db, 'designer_profiles'));
    profilesSnap.forEach(d => {
      const data = d.data();
      const email = (data.designerEmail || '').trim().toLowerCase();
      const key = email || d.id;
      if (!key) return;

      designerMap[key] = {
        id: d.id,
        designerId: data.designerId || undefined,
        designerName: data.designerName || email.split('@')[0] || 'Co-Designer',
        designerEmail: email,
        totalEarned: Number(data.totalEarned) || 0,
        unpaidBalance: Number(data.unpaidBalance) || 0,
        paidBalance: Number(data.paidBalance) || 0,
        totalUnitsSold: Number(data.totalUnitsSold) || 0,
        payoutMethod: data.payoutMethod || 'PayPal',
        payoutHandle: data.payoutHandle || '',
        bio: data.bio || '',
        specialty: data.specialty || '',
        defaultRoyaltyType: data.defaultRoyaltyType || 'percent_profit',
        defaultRoyaltyRate: Number(data.defaultRoyaltyRate) || 20,
        assignedProductCount: 0,
        createdAt: data.createdAt || undefined
      };
    });

    // 2. Cross-reference with product_meta to count assigned products and discover unindexed designers
    const metaSnap = await getDocs(collection(db, 'product_meta'));
    metaSnap.forEach(d => {
      const data = d.data();
      const email = (data.designerEmail || '').trim().toLowerCase();
      if (!email && !data.designerName) return;

      const key = email || data.designerName.toLowerCase().replace(/\s+/g, '_');
      if (!designerMap[key]) {
        designerMap[key] = {
          id: key,
          designerId: data.designerId || undefined,
          designerName: data.designerName || email.split('@')[0] || 'Co-Designer',
          designerEmail: email,
          totalEarned: 0,
          unpaidBalance: 0,
          paidBalance: 0,
          totalUnitsSold: 0,
          payoutMethod: 'PayPal',
          payoutHandle: email,
          defaultRoyaltyType: data.royaltyType || 'percent_profit',
          defaultRoyaltyRate: Number(data.royaltyRate) || 20,
          assignedProductCount: 1
        };
      } else {
        designerMap[key].assignedProductCount = (designerMap[key].assignedProductCount || 0) + 1;
        if (!designerMap[key].designerName && data.designerName) {
          designerMap[key].designerName = data.designerName;
        }
      }
    });

  } catch (err) {
    console.error('Error loading saved designers:', err);
  }

  return Object.values(designerMap).sort((a, b) => a.designerName.localeCompare(b.designerName));
}

/**
 * Creates or updates a Co-Designer entry in Firestore designer_profiles.
 */
export async function saveDesignerProfile(designer: SavedDesigner): Promise<void> {
  const cleanEmail = (designer.designerEmail || '').trim().toLowerCase();
  const docKey = (cleanEmail || designer.designerId || designer.designerName.toLowerCase().replace(/[^a-z0-9_-]/g, '_'));
  const profileRef = doc(db, 'designer_profiles', docKey);

  const payload: any = {
    designerName: designer.designerName.trim(),
    designerEmail: cleanEmail,
    designerId: designer.designerId || null,
    payoutMethod: designer.payoutMethod || 'PayPal',
    payoutHandle: designer.payoutHandle?.trim() || cleanEmail,
    bio: designer.bio || '',
    specialty: designer.specialty || '',
    defaultRoyaltyType: designer.defaultRoyaltyType || 'percent_profit',
    defaultRoyaltyRate: Number(designer.defaultRoyaltyRate) || 20,
    updatedAt: new Date().toISOString()
  };

  if (designer.totalEarned !== undefined) payload.totalEarned = designer.totalEarned;
  if (designer.unpaidBalance !== undefined) payload.unpaidBalance = designer.unpaidBalance;
  if (designer.paidBalance !== undefined) payload.paidBalance = designer.paidBalance;
  if (designer.totalUnitsSold !== undefined) payload.totalUnitsSold = designer.totalUnitsSold;

  await setDoc(profileRef, payload, { merge: true });
}
