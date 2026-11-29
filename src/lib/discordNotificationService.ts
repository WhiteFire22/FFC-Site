import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { DiscordNotificationConfig, DiscordStatusResponse, DiscordTestResult } from '../types/discordNotification';

export const DEFAULT_DISCORD_CONFIG: DiscordNotificationConfig = {
  webhookUrl: '',
  enabled: true,
  notifyOnPaidOrders: true,
  notifyOnTestOrders: true,
  includeCustomerEmail: true,
  includeCustomerAddress: true,
  includeItemsList: true
};

/**
 * Check if Discord order notifications are configured (via ENV or Firestore)
 */
export async function getDiscordNotificationStatus(): Promise<DiscordStatusResponse> {
  try {
    const idToken = await auth.currentUser?.getIdToken();
    const res = await fetch('/api/notifications/discord/status', {
      headers: {
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {})
      }
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err: any) {
    console.warn('Could not fetch Discord notification status:', err);
    return {
      success: false,
      configured: false,
      source: 'none',
      maskedWebhookUrl: null
    };
  }
}

/**
 * Load Discord notification config from Firestore settings/discord_notifications
 */
export async function loadDiscordConfigFromFirestore(): Promise<DiscordNotificationConfig> {
  try {
    const ref = doc(db, 'settings', 'discord_notifications');
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return {
        ...DEFAULT_DISCORD_CONFIG,
        ...(snap.data() as Partial<DiscordNotificationConfig>)
      };
    }
  } catch (err) {
    console.warn('Could not load Discord notification config from Firestore:', err);
  }
  return DEFAULT_DISCORD_CONFIG;
}

/**
 * Save Discord notification config to Firestore settings/discord_notifications
 */
export async function saveDiscordConfigToFirestore(
  config: Partial<DiscordNotificationConfig>
): Promise<{ success: boolean; error?: string }> {
  try {
    const ref = doc(db, 'settings', 'discord_notifications');
    const existing = await loadDiscordConfigFromFirestore();
    const payload: DiscordNotificationConfig = {
      ...existing,
      ...config,
      updatedAt: new Date().toISOString(),
      updatedBy: auth.currentUser?.email || 'admin'
    };

    await setDoc(ref, payload, { merge: true });
    return { success: true };
  } catch (error: any) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/discord_notifications');
    return { success: false, error: error.message || 'Failed to save Discord notification settings.' };
  }
}

/**
 * Send a test notification to Discord
 */
export async function testDiscordWebhook(customWebhookUrl?: string): Promise<DiscordTestResult> {
  try {
    const idToken = await auth.currentUser?.getIdToken();
    const res = await fetch('/api/notifications/discord/test', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {})
      },
      body: JSON.stringify({
        webhookUrl: customWebhookUrl?.trim() || undefined
      })
    });

    const data = await res.json();
    return data;
  } catch (err: any) {
    return {
      success: false,
      message: 'Failed to dispatch test Discord alert.',
      error: err.message || 'Network error'
    };
  }
}

/**
 * Dispatch an actual order notification to Discord
 */
export async function notifyDiscordNewOrder(params: {
  orderId: string;
  orderData: any;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch('/api/notifications/discord/order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: params.orderId,
        orderData: params.orderData
      })
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return { success: false, error: data.error || `HTTP ${res.status}` };
    }

    const data = await res.json();
    return data;
  } catch (err: any) {
    console.warn('Notice: Discord order notification request skipped/failed:', err);
    return { success: false, error: err.message };
  }
}
