import { db } from './firebase';
import { doc, getDoc, setDoc, collection, addDoc, getDocs, query, orderBy, limit, serverTimestamp } from 'firebase/firestore';

export type PodProvider = 'printful' | 'printify' | 'gelato';

export interface PodCredentials {
  printfulApiKey?: string;
  printfulStoreId?: string;
  printifyApiKey?: string;
  printifyShopId?: string;
  gelatoApiKey?: string;
  gelatoStoreId?: string;
  isMockMode?: boolean;
}

export interface PodRoutingRule {
  id: string;
  name: string;
  priority: number; // 1 = highest priority
  isActive: boolean;
  conditions: {
    tags?: string[];                 // e.g. ["pod:printful", "pod:printify", "pod:gelato"]
    providerAttribute?: string;      // "any" | "printful" | "printify" | "gelato"
    skuPrefixes?: string[];          // e.g. ["PF-", "PY-", "GL-"]
    destinationCountries?: string[]; // e.g. ["DE", "FR", "GB", "EU"]
    minPrice?: number;
    maxPrice?: number;
  };
  action: {
    targetProvider: PodProvider;
    fallbackProvider?: PodProvider;
    shippingMethod?: string;
    note?: string;
  };
}

export interface OrderLineItem {
  id: string | number;
  name: string;
  sku?: string;
  quantity: number;
  price: number | string;
  variantId?: string | number;
  printfulSyncVariantId?: string | number;
  tags?: string[];
  provider?: string;
  selectedColor?: string;
  selectedSize?: string;
  printFileUrl?: string;
  productUid?: string;
}

export interface ShippingAddress {
  name: string;
  address1: string;
  address2?: string;
  city: string;
  state?: string;
  zip: string;
  country: string; // ISO 2-letter country code e.g. "US", "DE", "GB"
  email?: string;
  phone?: string;
}

export interface RoutingDecision {
  lineItemId: string | number;
  itemName: string;
  sku: string;
  quantity: number;
  assignedProvider: PodProvider;
  fallbackProvider?: PodProvider;
  matchedRuleId: string;
  matchedRuleName: string;
  matchCriteria: string;
  confidence: 'exact' | 'high' | 'medium' | 'fallback';
  reason: string;
  dispatchPayload: any;
  status: 'pending' | 'dispatched' | 'simulated' | 'failed';
  error?: string;
}

export interface OrderRoutingResult {
  orderId: string;
  timestamp: string;
  recipient: ShippingAddress;
  decisions: RoutingDecision[];
  groupedByProvider: Record<PodProvider, RoutingDecision[]>;
  batchPayloadsByProvider: Record<PodProvider, any | null>;
}

export const DEFAULT_EU_UK_COUNTRIES = [
  'DE', 'FR', 'GB', 'UK', 'IT', 'ES', 'NL', 'SE', 'NO', 'FI', 'DK', 'AT', 'CH', 'BE', 'PL', 'IE', 'PT', 'EU',
];

export const DEFAULT_POD_ROUTING_RULES: PodRoutingRule[] = [
  {
    id: 'rule-explicit-tag',
    name: 'Explicit Metadata Tag Override (pod:provider)',
    priority: 1,
    isActive: true,
    conditions: {
      tags: ['pod:printful', 'pod:gelato', 'pod:printify', 'printful', 'gelato', 'printify'],
    },
    action: {
      targetProvider: 'printful',
      fallbackProvider: 'gelato',
      note: 'Respects explicit item tag or webhook property override before any prefix/geo rule.',
    },
  },
  {
    id: 'rule-provider-field',
    name: 'Catalog Product Provider Metadata',
    priority: 2,
    isActive: true,
    conditions: {
      providerAttribute: 'any',
    },
    action: {
      targetProvider: 'printful',
      fallbackProvider: 'printify',
      note: 'Routes by authoritative catalog provider metadata or item ID prefix (printify_*, gelato_*).',
    },
  },
  {
    id: 'rule-sku-prefix',
    name: 'SKU Prefix Pattern (PF-, PY-, GL-)',
    priority: 3,
    isActive: true,
    conditions: {
      skuPrefixes: ['PF-', 'PY-', 'GL-', 'PRINTFUL-', 'PRINTIFY-', 'GELATO-'],
    },
    action: {
      targetProvider: 'printful',
      fallbackProvider: 'printify',
      note: 'Deterministic routing via SKU naming convention.',
    },
  },
  {
    id: 'rule-europe-gelato',
    name: 'European Regional Fulfillment (Gelato Local Hubs)',
    priority: 4,
    isActive: true,
    conditions: {
      destinationCountries: DEFAULT_EU_UK_COUNTRIES,
    },
    action: {
      targetProvider: 'gelato',
      fallbackProvider: 'printful',
      note: 'Optimizes EU/UK orders to Gelato regional hubs when no explicit supplier tag/prefix overrides.',
    },
  },
];

export const DEFAULT_POD_CREDENTIALS: PodCredentials = {
  printfulApiKey: '',
  printfulStoreId: '',
  printifyApiKey: '',
  printifyShopId: '',
  gelatoApiKey: '',
  gelatoStoreId: '',
  isMockMode: true,
};

function detectProviderFromExplicitHints(item: OrderLineItem): { provider: PodProvider; criteria: string; reason: string } | null {
  const cleanTags = (item.tags || []).map(t => String(t).toLowerCase().trim());
  for (const tag of cleanTags) {
    if (tag === 'pod:printful' || tag.includes('printful')) {
      return {
        provider: 'printful',
        criteria: `Metadata Tag (${tag})`,
        reason: `Item metadata tag "${tag}" explicitly assigns Printful fulfillment`,
      };
    }
    if (tag === 'pod:printify' || tag.includes('printify')) {
      return {
        provider: 'printify',
        criteria: `Metadata Tag (${tag})`,
        reason: `Item metadata tag "${tag}" explicitly assigns Printify fulfillment`,
      };
    }
    if (tag === 'pod:gelato' || tag.includes('gelato')) {
      return {
        provider: 'gelato',
        criteria: `Metadata Tag (${tag})`,
        reason: `Item metadata tag "${tag}" explicitly assigns Gelato fulfillment`,
      };
    }
  }
  return null;
}

function detectProviderFromCatalogMetadata(item: OrderLineItem): { provider: PodProvider; criteria: string; reason: string } | null {
  const provAttr = String(item.provider || '').toLowerCase().trim();
  const idLower = String(item.id || '').toLowerCase();
  const variantLower = String(item.variantId || '').toLowerCase();

  if (provAttr === 'printify' || idLower.startsWith('printify_') || variantLower.startsWith('printify_')) {
    return {
      provider: 'printify',
      criteria: 'Catalog Metadata (printify)',
      reason: 'Product record/ID prefix specifies Printify catalog ownership',
    };
  }
  if (provAttr === 'gelato' || idLower.startsWith('gelato_') || variantLower.startsWith('gelato_')) {
    return {
      provider: 'gelato',
      criteria: 'Catalog Metadata (gelato)',
      reason: 'Product record/ID prefix specifies Gelato catalog ownership',
    };
  }
  if (provAttr === 'printful' || idLower.startsWith('printful_') || idLower.startsWith('pf_')) {
    return {
      provider: 'printful',
      criteria: 'Catalog Metadata (printful)',
      reason: 'Product record/ID prefix specifies Printful catalog ownership',
    };
  }
  return null;
}

function detectProviderFromSku(item: OrderLineItem): { provider: PodProvider; criteria: string; reason: string } | null {
  const cleanSku = String(item.sku || '').trim().toUpperCase();
  if (!cleanSku) return null;
  if (cleanSku.startsWith('PF-') || cleanSku.startsWith('PRINTFUL-')) {
    return {
      provider: 'printful',
      criteria: 'SKU Prefix (PF-*)',
      reason: `SKU "${cleanSku}" matched Printful naming prefix`,
    };
  }
  if (cleanSku.startsWith('PY-') || cleanSku.startsWith('PRINTIFY-')) {
    return {
      provider: 'printify',
      criteria: 'SKU Prefix (PY-*)',
      reason: `SKU "${cleanSku}" matched Printify naming prefix`,
    };
  }
  if (cleanSku.startsWith('GL-') || cleanSku.startsWith('GELATO-')) {
    return {
      provider: 'gelato',
      criteria: 'SKU Prefix (GL-*)',
      reason: `SKU "${cleanSku}" matched Gelato naming prefix`,
    };
  }
  return null;
}

/**
 * Evaluates a single line item against active POD routing rules in strict priority order:
 * Metadata/Tags -> Catalog Provider -> SKU Prefix -> Geo Fallback -> Default Supplier
 */
export function evaluateLineItemRouting(
  item: OrderLineItem,
  recipient: ShippingAddress,
  rules: PodRoutingRule[] = DEFAULT_POD_ROUTING_RULES,
  orderId?: string
): RoutingDecision {
  const countryCode = (recipient.country || 'US').trim().toUpperCase();
  const activeRules = [...rules].filter(r => r.isActive).sort((a, b) => a.priority - b.priority);

  for (const rule of activeRules) {
    // Price bounds check if rule specifies minPrice / maxPrice
    const itemPrice = Number(item.price || 0);
    if (rule.conditions.minPrice !== undefined && itemPrice < rule.conditions.minPrice) continue;
    if (rule.conditions.maxPrice !== undefined && itemPrice > rule.conditions.maxPrice) continue;

    // 1. Tag / Metadata Match
    if (rule.conditions.tags && rule.conditions.tags.length > 0) {
      const explicitHint = detectProviderFromExplicitHints(item);
      if (explicitHint) {
        return buildDecision(
          item,
          explicitHint.provider,
          rule.id,
          explicitHint.criteria,
          'exact',
          explicitHint.reason,
          recipient,
          rule.action.fallbackProvider,
          orderId
        );
      }
      const itemTagsLower = (item.tags || []).map(t => String(t).toLowerCase().trim());
      const customMatched = rule.conditions.tags.find(t => itemTagsLower.includes(t.toLowerCase().trim()));
      if (customMatched) {
        return buildDecision(
          item,
          rule.action.targetProvider,
          rule.id,
          `Custom Tag (${customMatched})`,
          'exact',
          `Item matched configured rule tag "${customMatched}" -> ${rule.action.targetProvider}`,
          recipient,
          rule.action.fallbackProvider,
          orderId
        );
      }
    }

    // 2. Catalog Provider Attribute Match
    if (rule.conditions.providerAttribute) {
      const catMatch = detectProviderFromCatalogMetadata(item);
      if (
        catMatch &&
        (rule.conditions.providerAttribute === 'any' ||
          catMatch.provider === rule.conditions.providerAttribute.toLowerCase())
      ) {
        return buildDecision(
          item,
          catMatch.provider,
          rule.id,
          catMatch.criteria,
          'high',
          catMatch.reason,
          recipient,
          rule.action.fallbackProvider,
          orderId
        );
      }
    }

    // 3. SKU Prefix Pattern Match
    if (rule.conditions.skuPrefixes && rule.conditions.skuPrefixes.length > 0) {
      const skuMatch = detectProviderFromSku(item);
      if (skuMatch) {
        return buildDecision(
          item,
          skuMatch.provider,
          rule.id,
          skuMatch.criteria,
          'exact',
          skuMatch.reason,
          recipient,
          rule.action.fallbackProvider,
          orderId
        );
      }
      const skuUpper = String(item.sku || '').toUpperCase().trim();
      const customPrefix = rule.conditions.skuPrefixes.find(p => skuUpper.startsWith(p.toUpperCase()));
      if (customPrefix) {
        return buildDecision(
          item,
          rule.action.targetProvider,
          rule.id,
          `SKU Prefix (${customPrefix})`,
          'exact',
          `SKU "${skuUpper}" matched rule prefix "${customPrefix}" -> ${rule.action.targetProvider}`,
          recipient,
          rule.action.fallbackProvider,
          orderId
        );
      }
    }

    // 4. Geographic Regional Fallback
    if (rule.conditions.destinationCountries && rule.conditions.destinationCountries.length > 0) {
      const allowedCountries = rule.conditions.destinationCountries.map(c => c.trim().toUpperCase());
      if (allowedCountries.includes(countryCode)) {
        return buildDecision(
          item,
          rule.action.targetProvider,
          rule.id,
          `Geo Fallback (${countryCode})`,
          'medium',
          `Destination country ${countryCode} matched regional hub routing rule (${rule.name})`,
          recipient,
          rule.action.fallbackProvider,
          orderId
        );
      }
    }
  }

  // Final catalog check even if specific rules were disabled
  const directSku = detectProviderFromSku(item);
  if (directSku) {
    return buildDecision(item, directSku.provider, 'rule-sku-direct', directSku.criteria, 'high', directSku.reason, recipient, 'printful', orderId);
  }
  const directCatalog = detectProviderFromCatalogMetadata(item);
  if (directCatalog) {
    return buildDecision(item, directCatalog.provider, 'rule-meta-direct', directCatalog.criteria, 'high', directCatalog.reason, recipient, 'printful', orderId);
  }

  // Default Store Fallback -> Printful
  return buildDecision(
    item,
    'printful',
    'rule-default-fallback',
    'Store Primary Fallback',
    'fallback',
    `No explicit metadata, SKU prefix, or regional rule matched for country ${countryCode}; defaulting to Printful.`,
    recipient,
    'printify',
    orderId
  );
}

function buildDecision(
  item: OrderLineItem,
  provider: PodProvider,
  ruleId: string,
  criteria: string,
  confidence: RoutingDecision['confidence'],
  reason: string,
  recipient: ShippingAddress,
  fallbackProvider?: PodProvider,
  orderId?: string
): RoutingDecision {
  return {
    lineItemId: item.id || `item_${Math.random().toString(36).substring(2, 7)}`,
    itemName: item.name,
    sku: item.sku || `FFC-${item.id}`,
    quantity: Math.max(1, Number(item.quantity) || 1),
    assignedProvider: provider,
    ...(fallbackProvider ? { fallbackProvider } : {}),
    matchedRuleId: ruleId,
    matchedRuleName: criteria,
    matchCriteria: criteria,
    confidence,
    reason,
    dispatchPayload: generateProviderPayload(provider, item, recipient, orderId),
    status: 'pending',
  };
}

function resolveGelatoProductUid(item: OrderLineItem): string {
  const raw = String(item.productUid || item.variantId || item.sku || item.id || '').trim();
  const legacyMap: Record<string, string> = {
    gelato_v1_1: 'canvas_12x12_premium',
    gelato_v1_2: 'canvas_16x16_premium',
    gelato_v2_1: 'poster_8x10_matte',
    gelato_v2_2: 'poster_12x18_matte',
    gelato_v3_1: 'wood_canvas_10x10',
  };
  return legacyMap[raw] || raw;
}

/**
 * Builds native API payload for an array of items assigned to one specific POD supplier
 */
export function generateBatchProviderPayload(
  provider: PodProvider,
  items: OrderLineItem[],
  recipient: ShippingAddress,
  orderId: string = `ORD-${Date.now()}`
) {
  const fullName = (recipient.name || 'Guild Adventurer').trim();
  const nameParts = fullName.split(/\s+/);
  const firstName = nameParts[0] || 'Guild';
  const lastName = nameParts.slice(1).join(' ') || 'Adventurer';
  const cleanCountry = (recipient.country || 'US').trim().toUpperCase();

  if (provider === 'printful') {
    const subtotal = items.reduce((acc, it) => acc + (Number(it.price || 0) * Math.max(1, Number(it.quantity) || 1)), 0);
    return {
      external_id: orderId,
      shipping: 'STANDARD',
      recipient: {
        name: fullName,
        address1: recipient.address1 || '',
        address2: recipient.address2 || '',
        city: recipient.city || '',
        state_code: recipient.state || '',
        country_code: cleanCountry,
        zip: recipient.zip || '',
        email: recipient.email || 'customer@fantasyforge.pro',
        phone: recipient.phone || '',
      },
      items: items.map(it => {
        const numericVariant = Number(it.printfulSyncVariantId || it.variantId || it.id);
        return {
          ...(!isNaN(numericVariant) && numericVariant > 0 ? { sync_variant_id: numericVariant } : {}),
          external_variant_id: it.sku || `FFC-${it.id}`,
          name: it.name,
          quantity: Math.max(1, Number(it.quantity) || 1),
          retail_price: Number(it.price || 24.99).toFixed(2),
          ...(it.printFileUrl ? { files: [{ type: 'default', url: it.printFileUrl }] } : {}),
        };
      }),
      retail_costs: {
        currency: 'USD',
        subtotal: subtotal.toFixed(2),
      },
    };
  }

  if (provider === 'printify') {
    return {
      external_id: orderId,
      label: `Fantasy Forge ${orderId}`,
      line_items: items.map(it => {
        const cleanProdId = String(it.id || '').replace(/^printify_/i, '');
        const rawVar = String(it.variantId || '').replace(/^printify_v/i, '').replace(/^.*_/, '');
        const numericVarId = Number(rawVar);
        return {
          product_id: cleanProdId,
          variant_id: !isNaN(numericVarId) && numericVarId > 0 ? numericVarId : 1,
          quantity: Math.max(1, Number(it.quantity) || 1),
          ...(it.sku ? { sku: it.sku } : {}),
        };
      }),
      shipping_method: 1,
      send_shipping_notification: true,
      address_to: {
        first_name: firstName,
        last_name: lastName,
        email: recipient.email || 'customer@fantasyforge.pro',
        phone: recipient.phone || '',
        country: cleanCountry,
        region: recipient.state || '',
        address1: recipient.address1 || '',
        address2: recipient.address2 || '',
        city: recipient.city || '',
        zip: recipient.zip || '',
      },
    };
  }

  // Gelato Order API v4 Payload
  return {
    orderType: 'order',
    orderReferenceId: orderId,
    customerReferenceId: recipient.email || 'customer@fantasyforge.pro',
    currency: 'USD',
    shipmentMethodUid: 'normal',
    items: items.map((it, idx) => ({
      itemReferenceId: String(it.id || `line_${idx + 1}`),
      productUid: resolveGelatoProductUid(it),
      quantity: Math.max(1, Number(it.quantity) || 1),
      ...(it.printFileUrl ? { files: [{ type: 'default', url: it.printFileUrl }] } : {}),
    })),
    shippingAddress: {
      companyName: 'Fantasy Forge Creations',
      firstName,
      lastName,
      addressLine1: recipient.address1 || '',
      addressLine2: recipient.address2 || '',
      city: recipient.city || '',
      state: recipient.state || '',
      postCode: recipient.zip || '',
      countryIsoCode: cleanCountry,
      email: recipient.email || 'customer@fantasyforge.pro',
      phone: recipient.phone || '',
    },
  };
}

/**
 * Constructs native API payload for a single line item (Printful, Printify, or Gelato v4)
 */
export function generateProviderPayload(
  provider: PodProvider,
  item: OrderLineItem,
  recipient: ShippingAddress,
  orderId?: string
) {
  return generateBatchProviderPayload(provider, [item], recipient, orderId || `FFC-LINE-${item.id}`);
}

/**
 * Route an entire order containing multiple line items to their respective POD suppliers
 */
export function routeOrder(
  orderId: string,
  lineItems: OrderLineItem[],
  recipient: ShippingAddress,
  rules: PodRoutingRule[] = DEFAULT_POD_ROUTING_RULES
): OrderRoutingResult {
  const normalizedRecipient: ShippingAddress = {
    ...recipient,
    country: (recipient.country || 'US').trim().toUpperCase(),
  };

  const decisions = lineItems.map(item => evaluateLineItemRouting(item, normalizedRecipient, rules, orderId));

  const groupedByProvider: Record<PodProvider, RoutingDecision[]> = {
    printful: [],
    printify: [],
    gelato: [],
  };

  const itemsByProvider: Record<PodProvider, OrderLineItem[]> = {
    printful: [],
    printify: [],
    gelato: [],
  };

  decisions.forEach((d, idx) => {
    groupedByProvider[d.assignedProvider].push(d);
    itemsByProvider[d.assignedProvider].push(lineItems[idx]);
  });

  const batchPayloadsByProvider: Record<PodProvider, any | null> = {
    printful: itemsByProvider.printful.length > 0
      ? generateBatchProviderPayload('printful', itemsByProvider.printful, normalizedRecipient, orderId)
      : null,
    printify: itemsByProvider.printify.length > 0
      ? generateBatchProviderPayload('printify', itemsByProvider.printify, normalizedRecipient, orderId)
      : null,
    gelato: itemsByProvider.gelato.length > 0
      ? generateBatchProviderPayload('gelato', itemsByProvider.gelato, normalizedRecipient, orderId)
      : null,
  };

  return {
    orderId,
    timestamp: new Date().toISOString(),
    recipient: normalizedRecipient,
    decisions,
    groupedByProvider,
    batchPayloadsByProvider,
  };
}

function stripUndefinedDeep<T>(val: T): T {
  if (Array.isArray(val)) {
    return val.map(v => stripUndefinedDeep(v)) as unknown as T;
  }
  if (val && typeof val === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return val;
}

/**
 * Fetch credentials from Firestore (client fallback)
 */
export async function getPodCredentials(): Promise<PodCredentials> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'pod_credentials'));
    if (snap.exists()) {
      return { ...DEFAULT_POD_CREDENTIALS, ...(snap.data() as PodCredentials) };
    }
  } catch (e) {
    console.warn('[POD Credentials] Using default mock config:', e);
  }
  return DEFAULT_POD_CREDENTIALS;
}

/**
 * Save credentials to Firestore (client fallback)
 */
export async function savePodCredentials(creds: PodCredentials): Promise<boolean> {
  try {
    await setDoc(doc(db, 'settings', 'pod_credentials'), stripUndefinedDeep(creds), { merge: true });
    return true;
  } catch (e) {
    console.error('[POD Credentials] Save error:', e);
    return false;
  }
}

/**
 * Fetch routing rules from Firestore
 */
export async function getPodRoutingRules(): Promise<PodRoutingRule[]> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'pod_routing_rules'));
    if (snap.exists()) {
      const data = snap.data();
      if (Array.isArray(data.rules) && data.rules.length > 0) {
        return data.rules;
      }
    }
  } catch (e) {
    console.warn('[POD Rules] Using default rules:', e);
  }
  return DEFAULT_POD_ROUTING_RULES;
}

/**
 * Save routing rules to Firestore
 */
export async function savePodRoutingRules(rules: PodRoutingRule[]): Promise<boolean> {
  try {
    await setDoc(
      doc(db, 'settings', 'pod_routing_rules'),
      stripUndefinedDeep({ rules, updatedAt: new Date().toISOString() }),
      { merge: true }
    );
    return true;
  } catch (e) {
    console.error('[POD Rules] Save error:', e);
    return false;
  }
}

/**
 * Log order routing execution in Firestore
 */
export async function logOrderRoutingExecution(result: OrderRoutingResult): Promise<string | null> {
  try {
    const docRef = await addDoc(collection(db, 'pod_order_logs'), {
      ...stripUndefinedDeep(result),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (e) {
    console.debug('[POD Order Log] Firestore log notice:', e);
    return null;
  }
}

/**
 * Get order routing audit logs from Firestore
 */
export async function getPodOrderRoutingLogs(limitCount: number = 50): Promise<any[]> {
  try {
    const q = query(collection(db, 'pod_order_logs'), orderBy('createdAt', 'desc'), limit(limitCount));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    console.warn('[POD Logs] Fetch notice:', e);
    return [];
  }
}
