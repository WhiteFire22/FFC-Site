import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';

const LOCAL_DISABLED_KEY = 'fantasyforge_disabled_products';
const LOCAL_HIDDEN_KEY = 'fantasyforge_hidden_products';

/**
 * Get synchronously cached disabled (OFF) product IDs from localStorage
 */
export function getLocalDisabledProductIds(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_DISABLED_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(String);
    }
  } catch (e) {
    console.warn("Failed to read local disabled products", e);
  }
  return [];
}

/**
 * Get synchronously cached hidden (HIDDEN) product IDs from localStorage
 */
export function getLocalHiddenProductIds(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_HIDDEN_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(String);
    }
  } catch (e) {
    console.warn("Failed to read local hidden products", e);
  }
  return [];
}

/**
 * Fetch item visibility settings (OFF & HIDDEN) from Firestore and update local cache
 */
export async function fetchVisibilitySettings(): Promise<{ disabledProductIds: string[]; hiddenProductIds: string[] }> {
  try {
    const docRef = doc(db, 'site_settings', 'item_sync_visibility');
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      const disabled = Array.isArray(data.disabledProductIds) ? data.disabledProductIds.map(String) : [];
      const hidden = Array.isArray(data.hiddenProductIds) ? data.hiddenProductIds.map(String) : [];
      localStorage.setItem(LOCAL_DISABLED_KEY, JSON.stringify(disabled));
      localStorage.setItem(LOCAL_HIDDEN_KEY, JSON.stringify(hidden));
      return { disabledProductIds: disabled, hiddenProductIds: hidden };
    }
  } catch (e) {
    console.warn("Error fetching item visibility from Firestore:", e);
  }
  return {
    disabledProductIds: getLocalDisabledProductIds(),
    hiddenProductIds: getLocalHiddenProductIds()
  };
}

export async function fetchDisabledProductIds(): Promise<string[]> {
  const settings = await fetchVisibilitySettings();
  return settings.disabledProductIds;
}

/**
 * Set item visibility status: 'on' | 'hidden' | 'off'
 */
export async function setProductVisibilityStatus(
  productId: string | number,
  status: 'on' | 'hidden' | 'off'
): Promise<{ disabledProductIds: string[]; hiddenProductIds: string[] }> {
  const pIdStr = String(productId);
  let disabledList = getLocalDisabledProductIds();
  let hiddenList = getLocalHiddenProductIds();

  if (status === 'on') {
    disabledList = disabledList.filter(id => id !== pIdStr);
    hiddenList = hiddenList.filter(id => id !== pIdStr);
  } else if (status === 'hidden') {
    disabledList = disabledList.filter(id => id !== pIdStr);
    if (!hiddenList.includes(pIdStr)) {
      hiddenList = [...hiddenList, pIdStr];
    }
  } else if (status === 'off') {
    hiddenList = hiddenList.filter(id => id !== pIdStr);
    if (!disabledList.includes(pIdStr)) {
      disabledList = [...disabledList, pIdStr];
    }
  }

  localStorage.setItem(LOCAL_DISABLED_KEY, JSON.stringify(disabledList));
  localStorage.setItem(LOCAL_HIDDEN_KEY, JSON.stringify(hiddenList));

  try {
    const docRef = doc(db, 'site_settings', 'item_sync_visibility');
    await setDoc(docRef, {
      disabledProductIds: disabledList,
      hiddenProductIds: hiddenList,
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (e) {
    console.warn("Failed to sync item visibility to Firestore:", e);
  }

  return { disabledProductIds: disabledList, hiddenProductIds: hiddenList };
}

/**
 * Toggle product on (enabled) or off (disabled) in catalog for legacy callers
 */
export async function setProductVisibility(
  productId: string | number,
  isEnabled: boolean
): Promise<string[]> {
  const res = await setProductVisibilityStatus(productId, isEnabled ? 'on' : 'off');
  return res.disabledProductIds;
}

/**
 * Real-time subscription to item visibility settings (OFF & HIDDEN)
 */
export function subscribeToItemVisibility(
  callback: (disabledIds: string[], hiddenIds: string[]) => void
): () => void {
  // Call immediately with local cache
  callback(getLocalDisabledProductIds(), getLocalHiddenProductIds());

  try {
    const docRef = doc(db, 'site_settings', 'item_sync_visibility');
    return onSnapshot(docRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        const disabled = Array.isArray(data.disabledProductIds) ? data.disabledProductIds.map(String) : [];
        const hidden = Array.isArray(data.hiddenProductIds) ? data.hiddenProductIds.map(String) : [];
        localStorage.setItem(LOCAL_DISABLED_KEY, JSON.stringify(disabled));
        localStorage.setItem(LOCAL_HIDDEN_KEY, JSON.stringify(hidden));
        callback(disabled, hidden);
      }
    }, (err) => {
      console.warn("Item visibility snapshot error:", err);
    });
  } catch (e) {
    console.warn("Item visibility listener error:", e);
    return () => {};
  }
}
