import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, auth } from './firebase';
import { AiTrainingConfig, AiTrainingPair, AiTrainingRule } from '../types/aiTraining';

export const DEFAULT_AI_TRAINING_CONFIG: AiTrainingConfig = {
  systemPersona: 'You are "Forge Scribe", the friendly, polite, and knowledgeable AI artisan concierge for FantasyForge (Fantasy Forge Creations), an artisan craft & tabletop fantasy apparel shop.',
  toneGuidance: 'Warm, helpful, tavern-artisan flavored, concise and direct. Keep responses under 3 short paragraphs or bullet points. Always prioritize clear facts over lore.',
  orderStatusGuidance: `Handling Order Status Inquiries:
1. When a customer asks "What is the status of my previous order?" or similar:
   - Check the Customer Profile & Recent Orders provided in the context.
   - If an order exists: State the Order ID (e.g. ORD-...), order date, current status (In Production / Dispatched / Delivered), items, and direct them to the Order Status Tracker.
   - If the customer is authenticated but has no orders: Kindly explain that no orders are registered under their current email yet, and offer to look up any guest order by Order ID or checkout email.
   - If the customer is NOT authenticated (guest): Prompt them politely for their Order ID (starts with ORD-...) or checkout email, or encourage them to log in to access automated order history.
2. Never invent fake order numbers or fake statuses.
3. Always include a tip to use the Order Status Tracker in the store navigation.`,
  rules: [
    {
      id: 'rule-order-lookup',
      title: 'Previous Order Intelligence',
      rule: 'If authenticated and recent orders are known, immediately report the latest order ID, its status, items, and offer tracking. If guest or no order found, ask for ORD- code or email.',
      isActive: true,
      category: 'order_status'
    },
    {
      id: 'rule-shipping-threshold',
      title: 'Printful Shipping Rates Policy',
      rule: 'Standard realm courier delivery via Printful is $4.95 (3-6 business days). Griffin Express Courier is $14.95 (1-3 business days transit). Free shipping is only granted when a specific free shipping promo code or exclusive guild perk is entered.',
      isActive: true,
      category: 'shipping'
    },
    {
      id: 'rule-30day-guarantee',
      title: '30-Day Realm Guarantee Policy',
      rule: '100% free replacement or full refund for any sizing issue or print defect reported within 30 days. No return friction.',
      isActive: true,
      category: 'returns'
    },
    {
      id: 'rule-sizing-recommendation',
      title: 'Hoodie & Tee Sizing Standards',
      rule: 'Graphic tees are 100% ring-spun cotton and true to US unisex size. Mythic Hoodies are heavyweight 400+ GSM fleece regular fit; recommend ordering 1 size up for oversized streetwear fit.',
      isActive: true,
      category: 'sizing'
    },
    {
      id: 'rule-embers-loyalty',
      title: 'Guild Embers Program',
      rule: 'New accounts receive 100 bonus Embers upon sign-up. Embers are earned on every purchase and redeemable directly for checkout discounts.',
      isActive: true,
      category: 'discounts'
    }
  ],
  pairs: [
    {
      id: 'pair-prev-order',
      userQuery: 'What is the status of my previous order?',
      idealReply: 'If you are signed into your Guild account, I can check your order history automatically! If you have an order on file, I will show your latest Order ID, items, and current crafting/shipping status.\n\nIf you checked out as a guest or used a different email, simply share your **Order ID** (e.g., `ORD-...` from your receipt) or checkout email, and I will track it down in our workshop archives right away!',
      category: 'order_status',
      keywords: ['status', 'previous order', 'my order', 'order status', 'past order', 'last order', 'check order'],
      isActive: true,
      source: 'system_default',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    },
    {
      id: 'pair-where-is-order',
      userQuery: 'Where is my order and how do I track it?',
      idealReply: 'You can track real-time delivery status using our **Order Status Tracker** in the store navigation! Simply input your Order ID (starts with `ORD-`) from your email confirmation. Custom artisan printing takes 1–3 business days, followed by 3–5 day USPS Ground Advantage delivery.',
      category: 'order_status',
      keywords: ['where', 'track', 'tracking', 'package', 'delivery status'],
      isActive: true,
      source: 'system_default',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    },
    {
      id: 'pair-shipping-speed',
      userQuery: 'How long does shipping take and is it free?',
      idealReply: 'We offer **Free USPS Ground Advantage shipping on all orders over $75** across the United States! For orders under $75, standard shipping is a flat $4.99.\n\nFulfillment: Custom printing takes 1–3 business days, then USPS arrives within 3–5 business days with full door-to-door tracking.',
      category: 'shipping',
      keywords: ['shipping', 'how long', 'fast', 'free shipping', 'cost', 'delivery time'],
      isActive: true,
      source: 'system_default',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    },
    {
      id: 'pair-sizing-guide',
      userQuery: 'How do your shirts and hoodies fit?',
      idealReply: '• **Graphic Adventure Tees:** Crafted from 100% combed ring-spun cotton. True to standard US unisex sizing with a soft, retail drape.\n• **Mythic Hoodies:** Heavyweight 400+ GSM Spellcaster Fleece with plush brushed interior. Regular unisex fit—if you love a relaxed or oversized streetwear look, order **one size up**!\n• Available from XS through 3XL.',
      category: 'sizing',
      keywords: ['size', 'fit', 'sizing', 'hoodie size', 'shirt fit', 'measurements'],
      isActive: true,
      source: 'system_default',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    },
    {
      id: 'pair-guarantee-policy',
      userQuery: 'What is your return or exchange policy?',
      idealReply: 'Every purchase is backed by our **30-Day Realm Guarantee**! If you encounter any printing defect, transit damage, or sizing mismatch, reach out to our team within 30 days of delivery and we will provide a **100% free replacement or a full refund**—no hassle or stress.',
      category: 'returns',
      keywords: ['return', 'refund', 'exchange', 'guarantee', 'damaged', 'policy'],
      isActive: true,
      source: 'system_default',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    },
    {
      id: 'pair-discounts-rewards',
      userQuery: 'Are there any discounts or promo codes available?',
      idealReply: 'Yes! Here are great ways to save:\n• **Guild Signup:** New accounts automatically get **100 Free Guild Embers**!\n• **Party Adventure Kit:** Bundle 3+ gear items (tees, hoodies, mugs) to trigger instant bundle discounts.\n• Check our site banners and announcements for active flash sales and promo codes!',
      category: 'discounts',
      keywords: ['discount', 'coupon', 'promo', 'code', 'sale', 'embers', 'points'],
      isActive: true,
      source: 'system_default',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    }
  ],
  allowInChatLearning: true,
  lastTrainedAt: new Date().toISOString()
};

/**
 * Fetch the latest AI training configuration from backend / Firestore
 */
export async function loadAiTrainingConfig(): Promise<AiTrainingConfig> {
  // 1. Try server API first
  try {
    const res = await fetch('/api/ai/training');
    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.pairs) && data.pairs.length > 0) {
        return data as AiTrainingConfig;
      }
    }
  } catch (err) {
    console.warn("Notice: /api/ai/training fetch fallback to Firestore:", err);
  }

  // 2. Try Firestore settings/ai_training
  try {
    const docRef = doc(db, 'settings', 'ai_training');
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as AiTrainingConfig;
      if (data && Array.isArray(data.pairs)) {
        return data;
      }
    }
  } catch (err) {
    console.warn("Notice: Firestore ai_training read warning:", err);
  }

  // 3. Fallback to LocalStorage or Default Config
  try {
    const cached = localStorage.getItem('fantasy_forge_ai_training_config');
    if (cached) {
      return JSON.parse(cached);
    }
  } catch {}

  return DEFAULT_AI_TRAINING_CONFIG;
}

/**
 * Save full AI training configuration to server API, Firestore, and local cache
 */
export async function saveAiTrainingConfig(config: AiTrainingConfig): Promise<boolean> {
  const updatedConfig: AiTrainingConfig = {
    ...config,
    lastTrainedAt: new Date().toISOString()
  };

  let savedServer = false;
  let savedFirestore = false;

  // 1. Post to Server API
  try {
    const idToken = await auth.currentUser?.getIdToken();
    const res = await fetch('/api/ai/training', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
      },
      body: JSON.stringify(updatedConfig)
    });
    if (res.ok) {
      savedServer = true;
    }
  } catch (err) {
    console.warn("Failed to sync AI training to server endpoint:", err);
  }

  // 2. Save to Firestore
  try {
    const docRef = doc(db, 'settings', 'ai_training');
    await setDoc(docRef, updatedConfig, { merge: true });
    savedFirestore = true;
  } catch (err) {
    console.warn("Failed to sync AI training to Firestore:", err);
  }

  // 3. Always store locally in cache
  try {
    localStorage.setItem('fantasy_forge_ai_training_config', JSON.stringify(updatedConfig));
    window.dispatchEvent(new CustomEvent('fantasyforge_ai_training_updated', { detail: updatedConfig }));
  } catch {}

  return savedServer || savedFirestore;
}

/**
 * Quick method to add or update an in-chat learning pair
 */
export async function submitInChatTrainingPair(pair: Omit<AiTrainingPair, 'id' | 'createdAt' | 'updatedAt' | 'source'>): Promise<AiTrainingPair> {
  const newPair: AiTrainingPair = {
    ...pair,
    id: `pair-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    source: 'in_chat_learning',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  // Try quick server endpoint
  try {
    const idToken = await auth.currentUser?.getIdToken();
    await fetch('/api/ai/training/pair', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
      },
      body: JSON.stringify(newPair)
    });
  } catch (err) {
    console.warn("Quick pair endpoint warning:", err);
  }

  // Also update full config in Firestore
  try {
    const current = await loadAiTrainingConfig();
    const existingIndex = current.pairs.findIndex(
      p => p.userQuery.toLowerCase().trim() === pair.userQuery.toLowerCase().trim()
    );
    let updatedPairs = [...current.pairs];
    if (existingIndex >= 0) {
      updatedPairs[existingIndex] = { ...updatedPairs[existingIndex], ...newPair };
    } else {
      updatedPairs.unshift(newPair);
    }

    await saveAiTrainingConfig({
      ...current,
      pairs: updatedPairs
    });
  } catch (err) {
    console.warn("Notice: Failed updating training pairs in config:", err);
  }

  return newPair;
}
