import { db, handleFirestoreError, OperationType } from './firebase';
import { collection, query, where, getDocs, addDoc, updateDoc, doc, serverTimestamp, increment } from 'firebase/firestore';

const AFFILIATE_REF_KEY = 'fantasy_forge_affiliate_ref';
const AFFILIATE_CLICK_TIME_KEY = 'fantasy_forge_affiliate_click_time';

/**
 * Parses URL query parameters for referral or affiliate codes (?ref=CODE or ?aff=CODE)
 * and records a unique click in Firestore.
 */
export async function captureAffiliateRefFromUrl(): Promise<string | null> {
  try {
    const params = new URLSearchParams(window.location.search);
    const refCode = (params.get('ref') || params.get('aff') || '').trim().toUpperCase();

    if (!refCode) return null;

    const storedCode = localStorage.getItem(AFFILIATE_REF_KEY);
    const lastClickTime = localStorage.getItem(AFFILIATE_CLICK_TIME_KEY);
    const now = Date.now();

    // Store in localStorage
    localStorage.setItem(AFFILIATE_REF_KEY, refCode);

    // Debounce click logging (only log once per 10 minutes for the same code to avoid refresh spam)
    if (storedCode === refCode && lastClickTime && now - Number(lastClickTime) < 10 * 60 * 1000) {
      return refCode;
    }

    localStorage.setItem(AFFILIATE_CLICK_TIME_KEY, String(now));

    // Log click event in Firestore
    try {
      await addDoc(collection(db, 'affiliate_clicks'), {
        affiliateCode: refCode,
        referrerUrl: document.referrer || window.location.href,
        createdAt: new Date().toISOString()
      });

      // Find affiliate doc and increment totalClicks
      const q = query(collection(db, 'affiliates'), where('code', '==', refCode));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const affDoc = snap.docs[0];
        const currentClicks = Number(affDoc.data().totalClicks) || 0;
        await updateDoc(doc(db, 'affiliates', affDoc.id), {
          totalClicks: currentClicks + 1
        });
      }
    } catch (err) {
      console.warn("Affiliate click logging notice:", err);
    }

    return refCode;
  } catch (err) {
    console.error("Failed to process affiliate ref URL:", err);
    return null;
  }
}

/**
 * Retrieves the active stored affiliate ref code from local storage
 */
export function getStoredAffiliateRef(): string | null {
  try {
    return localStorage.getItem(AFFILIATE_REF_KEY);
  } catch {
    return null;
  }
}

/**
 * Clears stored affiliate referral code from local storage
 */
export function clearStoredAffiliateRef(): void {
  try {
    localStorage.removeItem(AFFILIATE_REF_KEY);
    localStorage.removeItem(AFFILIATE_CLICK_TIME_KEY);
  } catch {
    // ignore
  }
}

/**
 * Records an affiliate referral conversion upon successful checkout
 */
export async function recordAffiliateConversion(
  orderId: string,
  orderTotal: number,
  subtotal: number,
  customerEmail: string
): Promise<boolean> {
  const refCode = getStoredAffiliateRef();
  if (!refCode) return false;

  try {
    // Find active affiliate matching this code
    const q = query(collection(db, 'affiliates'), where('code', '==', refCode));
    const snap = await getDocs(q);

    if (snap.empty) {
      console.log(`No active affiliate found for code: ${refCode}`);
      return false;
    }

    const affDoc = snap.docs[0];
    const affData = affDoc.data();

    if (affData.status === 'suspended') {
      console.log(`Affiliate ${refCode} is suspended.`);
      return false;
    }

    const commissionRate = Number(affData.commissionRate) || 0.10; // Default 10%
    const commissionAmount = Math.round(subtotal * commissionRate * 100) / 100;

    // 1. Add referral conversion log
    await addDoc(collection(db, 'affiliate_referrals'), {
      affiliateCode: refCode,
      affiliateUserId: affData.userId || '',
      orderId,
      orderTotal,
      subtotal,
      commissionAmount,
      customerEmail: customerEmail || 'guest',
      status: 'pending',
      createdAt: new Date().toISOString()
    });

    // 2. Update affiliate totals
    const currentConversions = Number(affData.totalConversions) || 0;
    const currentTotalEarnings = Number(affData.totalEarnings) || 0;
    const currentUnpaidBalance = Number(affData.unpaidBalance) || 0;

    await updateDoc(doc(db, 'affiliates', affDoc.id), {
      totalConversions: currentConversions + 1,
      totalEarnings: Math.round((currentTotalEarnings + commissionAmount) * 100) / 100,
      unpaidBalance: Math.round((currentUnpaidBalance + commissionAmount) * 100) / 100
    });

    console.log(`Affiliate conversion recorded for ${refCode}: $${commissionAmount} commission on order #${orderId}`);
    return true;
  } catch (err) {
    console.error("Failed to record affiliate conversion:", err);
    return false;
  }
}
