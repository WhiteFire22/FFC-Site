import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, auth } from './firebase';
import { AiChatMemory, ConversationSnippet, OrderStatusContext, UserAiPreferences } from '../types/aiMemory';

const SESSION_STORAGE_KEY = 'fantasy_forge_ai_session_id';
const LOCAL_CACHE_KEY = 'fantasy_forge_ai_memory_cache';

/**
 * Get or create a persistent session ID for guest visitors
 */
export function getOrCreateAiSessionId(): string {
  try {
    let sessionId = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!sessionId) {
      sessionId = `sess_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      localStorage.setItem(SESSION_STORAGE_KEY, sessionId);
    }
    return sessionId;
  } catch {
    return `sess_${Date.now()}`;
  }
}

/**
 * Derive the Firestore memory document ID
 */
export function getAiMemoryDocId(userId?: string | null): string {
  if (userId) {
    return `user_${userId}`;
  }
  const currentUid = auth.currentUser?.uid;
  if (currentUid) {
    return `user_${currentUid}`;
  }
  return `session_${getOrCreateAiSessionId()}`;
}

/**
 * Load existing AI memory from Firestore (with local cache fallback)
 */
export async function loadAiChatMemory(): Promise<AiChatMemory> {
  const user = auth.currentUser;
  const docId = getAiMemoryDocId(user?.uid);
  const sessionId = getOrCreateAiSessionId();

  // Try loading from Firestore
  try {
    const memoryRef = doc(db, 'ai_chat_memories', docId);
    const snap = await getDoc(memoryRef);

    if (snap.exists()) {
      const data = snap.data() as Partial<AiChatMemory>;
      const fullMemory: AiChatMemory = {
        id: docId,
        userId: user?.uid || null,
        sessionId,
        userEmail: user?.email || null,
        preferences: data.preferences || {},
        orderStatusContext: data.orderStatusContext,
        conversationSnippets: Array.isArray(data.conversationSnippets) ? data.conversationSnippets : [],
        updatedAt: data.updatedAt || new Date().toISOString(),
        createdAt: data.createdAt || new Date().toISOString()
      };

      // Cache locally
      try {
        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(fullMemory));
      } catch {}

      return fullMemory;
    }
  } catch (err) {
    console.warn("[Forge Scribe AI Memory Notice]: Unable to fetch remote memory, using cache:", err);
  }

  // Check local cache
  try {
    const cached = localStorage.getItem(LOCAL_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as AiChatMemory;
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch {}

  // Initialize fresh memory record
  const freshMemory: AiChatMemory = {
    id: docId,
    userId: user?.uid || null,
    sessionId,
    userEmail: user?.email || null,
    preferences: {},
    conversationSnippets: [],
    updatedAt: new Date().toISOString(),
    createdAt: new Date().toISOString()
  };

  return freshMemory;
}

/**
 * Persist AI Memory to Firestore and local storage
 */
export async function saveAiChatMemory(memory: AiChatMemory): Promise<void> {
  const updatedMemory: AiChatMemory = {
    ...memory,
    updatedAt: new Date().toISOString()
  };

  // 1. Local Cache
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(updatedMemory));
    window.dispatchEvent(new CustomEvent('fantasy_forge_ai_memory_updated', { detail: updatedMemory }));
  } catch {}

  // 2. Firestore Document
  try {
    const memoryRef = doc(db, 'ai_chat_memories', memory.id);
    await setDoc(memoryRef, updatedMemory, { merge: true });
  } catch (err) {
    console.warn("[Forge Scribe AI Memory Notice]: Firestore save notice:", err);
  }
}

/**
 * Inspect conversation exchange and extract memorable facts, order numbers, sizing preferences
 */
export function extractMemoryEntities(userQuery: string, assistantReply: string) {
  const combined = `${userQuery} ${assistantReply}`;
  const entities: string[] = [];

  // 1. Order numbers (e.g. ORD-12345, ORD-2026-X)
  const orderMatches = combined.match(/\b(ORD-[A-Za-z0-9-]+)\b/gi);
  let detectedOrderNumber: string | undefined;
  if (orderMatches && orderMatches.length > 0) {
    detectedOrderNumber = orderMatches[0].toUpperCase();
    entities.push(`Order: ${detectedOrderNumber}`);
  }

  // 2. Sizing keywords
  const sizeMatch = userQuery.match(/\b(XS|S|M|L|XL|2XL|3XL|4XL)\b/i);
  let detectedSize: string | undefined;
  if (sizeMatch) {
    detectedSize = sizeMatch[1].toUpperCase();
    entities.push(`Size: ${detectedSize}`);
  }

  // 3. Fit preference
  let fitPreference: string | undefined;
  if (/oversized|baggy|roomy/i.test(userQuery)) {
    fitPreference = 'oversized';
    entities.push('Prefers: Oversized fit');
  } else if (/fitted|true to size|slim/i.test(userQuery)) {
    fitPreference = 'true_to_size';
    entities.push('Prefers: True to size');
  }

  // 4. Topic categorization
  let topic: ConversationSnippet['topic'] = 'general';
  if (/order|track|package|delivery status|ORD-/i.test(userQuery)) {
    topic = 'order_status';
  } else if (/size|fit|sizing|measure/i.test(userQuery)) {
    topic = 'sizing';
  } else if (/ship|delivery|how long|usps/i.test(userQuery)) {
    topic = 'shipping';
  } else if (/return|refund|guarantee|exchange/i.test(userQuery)) {
    topic = 'return_guarantee';
  } else if (/kit|bundle|party/i.test(userQuery)) {
    topic = 'bundle_kit';
  } else if (/hoodie|shirt|tee|mug|fleece/i.test(userQuery)) {
    topic = 'product_inquiry';
  }

  return {
    detectedOrderNumber,
    detectedSize,
    fitPreference,
    topic,
    entities
  };
}

/**
 * Record a new conversation exchange into persistent AI memory
 */
export async function recordConversationSnippet(params: {
  userQuery: string;
  assistantReply: string;
  explicitOrderContext?: OrderStatusContext;
}): Promise<AiChatMemory> {
  const { userQuery, assistantReply, explicitOrderContext } = params;
  const currentMemory = await loadAiChatMemory();

  const { detectedOrderNumber, detectedSize, fitPreference, topic, entities } = extractMemoryEntities(userQuery, assistantReply);

  // Generate concise summary for prompt efficiency
  const cleanReply = assistantReply.replace(/\*\*/g, '').replace(/\n+/g, ' ').slice(0, 140);
  const assistantSummary = cleanReply.length > 135 ? `${cleanReply.slice(0, 135)}...` : cleanReply;

  const newSnippet: ConversationSnippet = {
    id: `snip-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    timestamp: new Date().toISOString(),
    userQuery: userQuery.trim().slice(0, 200),
    assistantSummary,
    topic,
    keyEntities: entities.length > 0 ? entities : undefined
  };

  // Append snippet (keep up to 12 most recent snippets)
  const updatedSnippets = [newSnippet, ...(currentMemory.conversationSnippets || [])].slice(0, 12);

  // Update preferences if discovered
  const updatedPreferences: UserAiPreferences = {
    ...currentMemory.preferences,
    ...(detectedSize ? { hoodieSize: detectedSize, topSize: detectedSize } : {}),
    ...(fitPreference ? { fitPreference } : {})
  };

  // Update order status context
  let updatedOrderContext = currentMemory.orderStatusContext;
  if (explicitOrderContext) {
    updatedOrderContext = {
      ...currentMemory.orderStatusContext,
      ...explicitOrderContext,
      lastUpdated: new Date().toISOString()
    };
  } else if (detectedOrderNumber) {
    updatedOrderContext = {
      ...currentMemory.orderStatusContext,
      lastOrderNumber: detectedOrderNumber,
      lastUpdated: new Date().toISOString()
    };
  }

  const updatedMemory: AiChatMemory = {
    ...currentMemory,
    conversationSnippets: updatedSnippets,
    preferences: updatedPreferences,
    orderStatusContext: updatedOrderContext,
    updatedAt: new Date().toISOString()
  };

  await saveAiChatMemory(updatedMemory);
  return updatedMemory;
}

/**
 * Directly update user preferences in AI memory
 */
export async function updateUserAiPreferences(preferences: Partial<UserAiPreferences>): Promise<AiChatMemory> {
  const currentMemory = await loadAiChatMemory();
  const updatedMemory: AiChatMemory = {
    ...currentMemory,
    preferences: {
      ...currentMemory.preferences,
      ...preferences
    },
    updatedAt: new Date().toISOString()
  };
  await saveAiChatMemory(updatedMemory);
  return updatedMemory;
}

/**
 * Clear or reset persistent AI memory
 */
export async function resetAiChatMemory(): Promise<AiChatMemory> {
  const currentMemory = await loadAiChatMemory();
  const cleared: AiChatMemory = {
    ...currentMemory,
    preferences: {},
    orderStatusContext: undefined,
    conversationSnippets: [],
    updatedAt: new Date().toISOString()
  };
  await saveAiChatMemory(cleared);
  return cleared;
}
