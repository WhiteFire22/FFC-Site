import { 
  collection, 
  addDoc, 
  updateDoc, 
  doc, 
  getDocs, 
  query, 
  orderBy, 
  limit, 
  serverTimestamp,
  deleteDoc
} from 'firebase/firestore';
import { db, handleFirestoreError, isQuotaExceededError, OperationType, sanitizeFirestorePayload } from './firebase';
import { RestoredChatMessage } from '../types/chatHistory';

/**
 * Fetches the user's last 5-10 conversation turns from Firestore using their UID.
 * Sub-collection: users/{userId}/chat_history
 */
export async function fetchUserChatTurns(uid: string, turnsCount: number = 10): Promise<RestoredChatMessage[]> {
  if (!uid) return [];

  const subColPath = `users/${uid}/chat_history`;
  const historyRef = collection(db, 'users', uid, 'chat_history');

  try {
    // 5-10 conversation turns usually equals 10-20 individual messages (user message + assistant reply)
    const docLimit = Math.max(10, turnsCount * 2);
    let snapshotDocs: any[] = [];

    try {
      const q = query(historyRef, orderBy('createdAt', 'desc'), limit(docLimit));
      const snap = await getDocs(q);
      snapshotDocs = snap.docs;
    } catch (orderErr) {
      console.warn("Retrying chat history fetch without server timestamp ordering:", orderErr);
      // Fallback query in case documents lack index or have mixed timestamp representations
      const fallbackQ = query(historyRef, limit(docLimit));
      const snap = await getDocs(fallbackQ);
      snapshotDocs = snap.docs;
    }

    if (!snapshotDocs || snapshotDocs.length === 0) {
      return [];
    }

    // Sort documents chronologically (oldest to newest)
    const sortedDocs = [...snapshotDocs].sort((a, b) => {
      const dataA = a.data();
      const dataB = b.data();
      const timeA = dataA.createdAt?.toMillis 
        ? dataA.createdAt.toMillis() 
        : (dataA.timestamp ? new Date(dataA.timestamp).getTime() : 0);
      const timeB = dataB.createdAt?.toMillis 
        ? dataB.createdAt.toMillis() 
        : (dataB.timestamp ? new Date(dataB.timestamp).getTime() : 0);
      return timeA - timeB;
    });

    const parsedMessages: RestoredChatMessage[] = [];

    for (const d of sortedDocs) {
      const data = d.data();
      const docDate = data.createdAt?.toDate 
        ? data.createdAt.toDate() 
        : (data.timestamp ? new Date(data.timestamp) : new Date());

      // If document is a paired turn containing both userMessage and assistantReply
      if (data.userMessage && data.assistantReply && data.role !== 'assistant') {
        parsedMessages.push({
          id: `${d.id}-user`,
          role: 'user',
          text: data.userMessage || data.text,
          timestamp: docDate,
          isOrderLookup: (data.userMessage || data.text || '').toLowerCase().includes('order')
        });
        parsedMessages.push({
          id: `${d.id}-assistant`,
          role: 'assistant',
          text: data.assistantReply,
          timestamp: new Date(docDate.getTime() + 1000),
          isOrderLookup: false
        });
      } else {
        // Individual message document (role: 'user' | 'assistant')
        const role: 'user' | 'assistant' = (data.role === 'assistant') ? 'assistant' : 'user';
        const text: string = data.text || data.userMessage || data.assistantReply || '';
        
        if (text) {
          parsedMessages.push({
            id: d.id,
            role,
            text,
            timestamp: docDate,
            isOrderLookup: text.toLowerCase().includes('order') || text.includes('ORD-')
          });
        }
      }
    }

    // Return the last 5-10 conversation turns (up to max turnsCount * 2 messages)
    const maxMessages = Math.min(parsedMessages.length, turnsCount * 2);
    return parsedMessages.slice(-maxMessages);
  } catch (error) {
    if (!isQuotaExceededError(error)) {
      console.error("Failed to fetch user chat history from Firestore:", error);
      try {
        handleFirestoreError(error, OperationType.LIST, subColPath);
      } catch (_) {}
    } else {
      console.warn("Firestore quota reached when fetching user chat history, defaulting to memory state.");
    }
    return [];
  }
}

/**
 * Saves a new user message document into the user's chat_history sub-collection
 */
export async function saveUserChatMessage(uid: string, text: string): Promise<string | null> {
  if (!uid || !text.trim()) return null;

  const subColPath = `users/${uid}/chat_history`;
  try {
    const payload = sanitizeFirestorePayload({
      userId: uid,
      role: 'user',
      text: text.trim(),
      userMessage: text.trim(),
      createdAt: serverTimestamp(),
      timestamp: new Date().toISOString()
    });

    const docRef = await addDoc(collection(db, 'users', uid, 'chat_history'), payload);
    return docRef.id;
  } catch (error) {
    if (!isQuotaExceededError(error)) {
      console.error("Failed to save user chat message to Firestore:", error);
      try {
        handleFirestoreError(error, OperationType.CREATE, subColPath);
      } catch (_) {}
    } else {
      console.warn("Firestore quota reached when saving user chat message, retained in local session.");
    }
    return null;
  }
}

/**
 * Saves the assistant reply into the user's chat_history sub-collection
 * Also updates the originating user message turn document with assistantReply if userDocId is supplied
 */
export async function saveAssistantChatReply(uid: string, reply: string, userDocId?: string | null): Promise<string | null> {
  if (!uid || !reply.trim()) return null;

  const subColPath = `users/${uid}/chat_history`;
  try {
    const assistantPayload = sanitizeFirestorePayload({
      userId: uid,
      role: 'assistant',
      text: reply.trim(),
      assistantReply: reply.trim(),
      replyToId: userDocId || null,
      createdAt: serverTimestamp(),
      timestamp: new Date().toISOString()
    });

    const docRef = await addDoc(collection(db, 'users', uid, 'chat_history'), assistantPayload);

    // Optionally update the originating turn document
    if (userDocId) {
      try {
        const userDocRef = doc(db, 'users', uid, 'chat_history', userDocId);
        await updateDoc(userDocRef, {
          assistantReply: reply.trim()
        });
      } catch (updateErr) {
        console.warn("Could not update originating user message with reply:", updateErr);
      }
    }

    return docRef.id;
  } catch (error) {
    if (!isQuotaExceededError(error)) {
      console.error("Failed to save assistant reply to Firestore:", error);
      try {
        handleFirestoreError(error, OperationType.CREATE, subColPath);
      } catch (_) {}
    } else {
      console.warn("Firestore quota reached when saving assistant reply, retained in local session.");
    }
    return null;
  }
}

/**
 * Clears all conversation documents from users/{userId}/chat_history
 */
export async function clearUserChatHistory(uid: string): Promise<boolean> {
  if (!uid) return false;

  const subColPath = `users/${uid}/chat_history`;
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'chat_history'));
    const deletePromises = snap.docs.map(d => deleteDoc(doc(db, 'users', uid, 'chat_history', d.id)));
    await Promise.all(deletePromises);
    return true;
  } catch (error) {
    console.error("Failed to clear chat history:", error);
    try {
      handleFirestoreError(error, OperationType.DELETE, subColPath);
    } catch (_) {
      // Logged
    }
    return false;
  }
}
