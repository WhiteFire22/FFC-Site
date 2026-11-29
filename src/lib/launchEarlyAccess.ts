import { db } from './firebase';
import { collection, addDoc, getDocs, query, where, updateDoc, doc, setDoc, increment, serverTimestamp } from 'firebase/firestore';
import { saveLocalLeadBackup, getLocalLeadsBackup } from '../components/EmailCaptureSystem';

export interface LaunchSubscriber {
  email: string;
  name?: string;
  pageId: string;
  source?: string;
  embersAwarded: number;
  bonusClaimed: boolean;
  unlockedAt: string;
}

export const STORAGE_EARLY_ACCESS_PREFIX = 'fantasy_forge_early_access_unlocked_';
export const STORAGE_LAUNCH_BONUS_CLAIMED_PREFIX = 'fantasy_forge_launch_bonus_claimed_';
export const STORAGE_PENDING_LAUNCH_BONUS = 'fantasy_forge_pending_launch_bonus';
export const STORAGE_EARLY_ACCESS_EMAIL = 'fantasy_forge_early_access_email';

/**
 * Checks if early access has been unlocked for a given launch page.
 */
export function isPageEarlyAccessUnlocked(pageId: string, userEmail?: string | null): boolean {
  if (typeof window === 'undefined') return false;

  try {
    // 1. Direct page unlock flag
    const pageUnlock = localStorage.getItem(`${STORAGE_EARLY_ACCESS_PREFIX}${pageId}`);
    if (pageUnlock) return true;

    // 2. Global early access token
    const globalUnlock = localStorage.getItem('fantasy_forge_early_access_unlocked_global');
    if (globalUnlock === 'true') return true;

    // 3. User email check
    const storedEmail = (userEmail || localStorage.getItem(STORAGE_EARLY_ACCESS_EMAIL) || '').trim().toLowerCase();
    if (storedEmail) {
      const emailUnlock = localStorage.getItem(`${STORAGE_EARLY_ACCESS_PREFIX}${pageId}_${storedEmail}`);
      if (emailUnlock) return true;

      // Check local leads backup
      const leads = getLocalLeadsBackup();
      const leadFound = leads.some((lead: any) => 
        lead.email?.toLowerCase() === storedEmail && 
        (lead.source?.includes('Launch') || lead.source?.includes('Early Access'))
      );
      if (leadFound) return true;
    }
  } catch (err) {
    console.warn('[EarlyAccess] Local check warning:', err);
  }

  return false;
}

/**
 * Records an early access unlock in local storage and dispatches an event.
 */
export function recordEarlyAccessUnlock(pageId: string, email: string): void {
  if (typeof window === 'undefined') return;

  const cleanEmail = email.trim().toLowerCase();
  try {
    localStorage.setItem(`${STORAGE_EARLY_ACCESS_PREFIX}${pageId}`, cleanEmail);
    localStorage.setItem(`${STORAGE_EARLY_ACCESS_PREFIX}${pageId}_${cleanEmail}`, 'true');
    localStorage.setItem('fantasy_forge_early_access_unlocked_global', 'true');
    localStorage.setItem(STORAGE_EARLY_ACCESS_EMAIL, cleanEmail);

    window.dispatchEvent(new CustomEvent('fantasy_forge_early_access_unlocked', {
      detail: { pageId, email: cleanEmail }
    }));
  } catch (err) {
    console.warn('[EarlyAccess] Failed to record unlock:', err);
  }
}

/**
 * Checks whether this user or email has already claimed the 50 Embers launch reward.
 */
export function hasClaimedLaunchReward(email: string, pageId = 'exclusive-launch', profile?: any): boolean {
  const cleanEmail = email.trim().toLowerCase();

  // 1. Profile check if logged in
  if (profile) {
    if (profile.launchEarlyAccessBonusClaimed === true) return true;
    if (profile.launchBonusesClaimed && profile.launchBonusesClaimed[pageId] === true) return true;
  }

  // 2. Local storage check
  if (typeof window !== 'undefined') {
    try {
      const claimedFlag = localStorage.getItem(`${STORAGE_LAUNCH_BONUS_CLAIMED_PREFIX}${cleanEmail}`);
      if (claimedFlag === 'claimed') return true;

      const pageClaimedFlag = localStorage.getItem(`${STORAGE_LAUNCH_BONUS_CLAIMED_PREFIX}${pageId}_${cleanEmail}`);
      if (pageClaimedFlag === 'claimed') return true;
    } catch (_) {}
  }

  return false;
}

/**
 * Marks the launch bonus as claimed in local storage.
 */
export function markLaunchRewardClaimedLocally(email: string, pageId = 'exclusive-launch'): void {
  if (typeof window === 'undefined') return;
  const cleanEmail = email.trim().toLowerCase();
  try {
    localStorage.setItem(`${STORAGE_LAUNCH_BONUS_CLAIMED_PREFIX}${cleanEmail}`, 'claimed');
    localStorage.setItem(`${STORAGE_LAUNCH_BONUS_CLAIMED_PREFIX}${pageId}_${cleanEmail}`, 'claimed');
  } catch (_) {}
}

export interface ClaimEarlyAccessParams {
  email: string;
  name?: string;
  pageId: string;
  pageTitle?: string;
  embersReward?: number;
  user?: any;
  profile?: any;
  addCredits?: (amount: number) => Promise<void>;
  updateNewsletterSubscription?: (optIn: boolean, preferences?: string[]) => Promise<any>;
}

export interface ClaimEarlyAccessResult {
  success: boolean;
  awardedEmbers: number;
  reason?: 'awarded_to_account' | 'pending_signup' | 'already_claimed' | 'error';
  message: string;
}

/**
 * Submits the email for early access, subscribes them to the email list,
 * unlocks the launch page, and awards the one-time 50 Embers reward.
 */
export async function claimLaunchEarlyAccess(params: ClaimEarlyAccessParams): Promise<ClaimEarlyAccessResult> {
  const cleanEmail = params.email.trim().toLowerCase();
  const leadName = params.name?.trim() || 'Valued Founder';
  const pageId = params.pageId || 'exclusive-launch';
  const pageTitle = params.pageTitle || 'Exclusive Founder Launch';
  const embersReward = typeof params.embersReward === 'number' ? params.embersReward : 50;

  if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
    return {
      success: false,
      awardedEmbers: 0,
      reason: 'error',
      message: 'Please provide a valid email address to unlock early access.'
    };
  }

  const promoCode = 'FOUNDER50';
  const sourceName = `Launch Page Early Access - ${pageTitle}`;

  // 1. Submit to server-side capture endpoint
  try {
    await fetch('/api/capture-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: cleanEmail,
        name: leadName,
        source: sourceName,
        offerCode: promoCode,
        interests: ['Founder Launch', 'Early Access', 'Tees & Hoodies']
      })
    });
  } catch (apiErr) {
    console.warn('[EarlyAccess] Server capture notice:', apiErr);
  }

  // 2. Direct Firestore fallback write to newsletter_subscribers
  try {
    const subQuery = query(collection(db, 'newsletter_subscribers'), where('email', '==', cleanEmail));
    const subSnap = await getDocs(subQuery);
    if (subSnap.empty) {
      await addDoc(collection(db, 'newsletter_subscribers'), {
        email: cleanEmail,
        displayName: leadName,
        source: sourceName,
        offerCode: promoCode,
        interests: ['Founder Launch', 'Early Access', 'Tees & Hoodies'],
        emailOptIn: true,
        marketingConsent: 'opted_in',
        acceptedMarketingTerms: true,
        status: 'opted_in',
        launchPageId: pageId,
        bonusClaimed: true,
        createdAt: serverTimestamp()
      });
    } else {
      await updateDoc(subSnap.docs[0].ref, {
        status: 'opted_in',
        emailOptIn: true,
        resubscribedAt: serverTimestamp(),
        launchPageId: pageId,
        offerCode: promoCode
      });
    }
  } catch (fsErr) {
    console.warn('[EarlyAccess] Firestore write notice:', fsErr);
  }

  // 3. Save to local leads backup
  saveLocalLeadBackup({
    email: cleanEmail,
    name: leadName,
    source: sourceName,
    offerCode: promoCode,
    timestamp: Date.now()
  });

  // 4. Record unlock
  recordEarlyAccessUnlock(pageId, cleanEmail);

  // 5. Check whether 50 Embers bonus has already been claimed
  const alreadyClaimed = hasClaimedLaunchReward(cleanEmail, pageId, params.profile);

  if (alreadyClaimed) {
    return {
      success: true,
      awardedEmbers: 0,
      reason: 'already_claimed',
      message: 'Early access unlocked! Your previous $5.00 Store Credit (50 Forge Embers) is registered to your account.'
    };
  }

  // 6. Award 50 Embers ($5.00 Store Credit)
  let resultAwardedEmbers = embersReward;
  let resultReason: 'awarded_to_account' | 'pending_signup' = 'pending_signup';
  let resultMessage = `Welcome to Early Access! We've secured your $5.00 Store Credit (${embersReward} Forge Embers) for your email. Sign in or create an account with this email to apply it at checkout! (10 Embers = $1.00 credit).`;

  if (params.user && params.addCredits) {
    try {
      // Award directly to user profile
      await params.addCredits(embersReward);

      // Record in user document in Firestore to prevent duplicate rewards
      const userRef = doc(db, 'users', params.user.uid);
      const updates: any = {
        launchEarlyAccessBonusClaimed: true,
        launchBonusesClaimed: {
          ...(params.profile?.launchBonusesClaimed || {}),
          [pageId]: true
        },
        launchBonusClaimedAt: serverTimestamp()
      };
      await setDoc(userRef, updates, { merge: true });

      if (params.updateNewsletterSubscription) {
        try {
          await params.updateNewsletterSubscription(true, ['Founder Launch', 'Early Access']);
        } catch (_) {}
      }

      resultReason = 'awarded_to_account';
      resultMessage = `🎉 Early access unlocked! $5.00 Store Credit (${embersReward} Forge Embers) has been added to your account! (10 Embers = $1.00 store credit).`;
    } catch (creditErr) {
      console.warn('[EarlyAccess] Failed to award credits directly:', creditErr);
    }
  } else {
    // Store pending reward in localStorage so when the user registers or logs in, it will be automatically credited!
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_PENDING_LAUNCH_BONUS, JSON.stringify({
          email: cleanEmail,
          embers: embersReward,
          pageId,
          timestamp: Date.now()
        }));
      } catch (_) {}
    }
  }

  // Mark locally as claimed
  markLaunchRewardClaimedLocally(cleanEmail, pageId);

  return {
    success: true,
    awardedEmbers: resultAwardedEmbers,
    reason: resultReason,
    message: resultMessage
  };
}

/**
 * Checks for any pending launch embers bonus and credits them when the user logs in.
 */
export async function claimPendingLaunchBonusIfAvailable(
  user: any,
  profile: any,
  addCredits: (amount: number) => Promise<void>
): Promise<number | null> {
  if (!user || typeof window === 'undefined') return null;

  try {
    const raw = localStorage.getItem(STORAGE_PENDING_LAUNCH_BONUS);
    if (!raw) return null;

    const data = JSON.parse(raw);
    const userEmail = (user.email || profile?.email || '').toLowerCase().trim();
    const pendingEmail = (data.email || '').toLowerCase().trim();

    if (!pendingEmail || (userEmail && userEmail !== pendingEmail)) {
      // Not for this user
      return null;
    }

    const embers = typeof data.embers === 'number' ? data.embers : 50;
    const pageId = data.pageId || 'capitalism-launch';

    // Verify hasn't already been granted
    if (profile?.launchBonusesClaimed?.[pageId] === true || profile?.launchEarlyAccessBonusClaimed === true) {
      localStorage.removeItem(STORAGE_PENDING_LAUNCH_BONUS);
      return null;
    }

    // Award embers
    await addCredits(embers);

    // Update firestore document
    const userRef = doc(db, 'users', user.uid);
    await setDoc(userRef, {
      launchEarlyAccessBonusClaimed: true,
      launchBonusesClaimed: {
        ...(profile?.launchBonusesClaimed || {}),
        [pageId]: true
      },
      launchBonusClaimedAt: serverTimestamp()
    }, { merge: true });

    // Clean up pending token
    localStorage.removeItem(STORAGE_PENDING_LAUNCH_BONUS);
    markLaunchRewardClaimedLocally(pendingEmail, pageId);

    return embers;
  } catch (err) {
    console.warn('[EarlyAccess] Error claiming pending bonus on login:', err);
    return null;
  }
}

/**
 * Converts an ISO or local date-time string into local `YYYY-MM-DDTHH:mm` format
 * suitable for `<input type="datetime-local" />` without shifting the local clock.
 */
export function toDatetimeLocalInput(isoOrLocal?: string | null): string {
  if (!isoOrLocal || typeof isoOrLocal !== 'string' || !isoOrLocal.trim()) return '';
  // If already in YYYY-MM-DDTHH:mm without timezone suffix, return directly
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(isoOrLocal.trim())) {
    return isoOrLocal.trim();
  }
  const d = new Date(isoOrLocal);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = d.getFullYear();
  const mm = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const hh = pad(d.getHours());
  const min = pad(d.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

/**
 * Formats an expiration date/time string into a clear human-readable label.
 */
export function formatLaunchExpirationLabel(isoOrLocal?: string | null): string {
  if (!isoOrLocal || typeof isoOrLocal !== 'string' || !isoOrLocal.trim()) return '';
  const d = new Date(isoOrLocal);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

/**
 * Checks whether a Launch Page has passed its configured expiration date & time
 * and should stop showing up on the storefront.
 */
export function isLaunchPageExpired(page: any, nowMs: number = Date.now()): boolean {
  if (!page) return false;
  if (page.launchExpirationEnabled === false) return false;
  const expStr = page.launchExpiresAt || page.expiresAt;
  if (!expStr || typeof expStr !== 'string' || !expStr.trim()) return false;
  const expTime = new Date(expStr).getTime();
  if (isNaN(expTime)) return false;
  return nowMs >= expTime;
}

