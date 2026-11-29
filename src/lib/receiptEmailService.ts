import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from 'firebase/firestore';
import { db } from './firebase';

export type LootStyleTheme = 'wotc' | 'pathfinder' | 'classic';
export type EmailTemplateType = 'receipt' | 'form_response' | 'general' | 'tracking';

export interface BonusLootItem {
  id: string;
  type: 'npc' | 'magic_item' | 'monster' | 'quest_hook' | 'tavern_rumor';
  title: string;
  rarity?: 'Common' | 'Uncommon' | 'Rare' | 'Very Rare' | 'Legendary' | 'Artifact';
  subtitle?: string;
  description: string;
  statSnippet?: string;
  quoteOrHook?: string;
  imageUrl?: string;
  styleTheme?: LootStyleTheme;
  active: boolean;
}

export interface EmailTemplateConfig {
  id: string;
  name: string;
  type: EmailTemplateType;
  description?: string;
  isDefault?: boolean;
  updatedAt?: string;

  // General & Form settings
  subjectTemplate: string;
  storeName: string;
  storeTagline: string;
  headerTitle: string;
  greetingTemplate: string;
  thankYouMessage: string;
  bodyMessage?: string;
  includeSubmittedDataSummary?: boolean; // Form submissions
  guaranteeNotice: string;
  supportEmail: string;
  supportHours: string;
  brandColor: string;
  headerBgColor: string;
  accentColor: string;

  // Loyalty, Perks & Launch Explainer
  showForgeEmbers: boolean;
  embersExplainerNote?: string;
  showDollarDiscount?: boolean;
  dollarDiscountText?: string;

  // Receipt & Commerce details
  showDiscountsBreakdown: boolean;
  showItemVariants: boolean;
  showTrackingButton: boolean;
  showShippingAddress: boolean;
  includeNextOrderCoupon: boolean;
  promoCouponCode: string;
  promoCouponDiscount: string;
  footerSignoff: string;
  footerDisclaimer?: string;

  // Bonus Loot & Lore Inclusions
  includeBonusLoot: boolean;
  bonusLootDefaultStyle?: LootStyleTheme;
  bonusLootPool?: BonusLootItem[];

  // Tracking Update Templates
  subjectInProduction: string;
  subjectShipped: string;
  subjectDelivered: string;
  messageInProduction: string;
  messageShipped: string;
  messageDelivered: string;
  customTrackingNote: string;
}

export type ReceiptTemplateConfig = EmailTemplateConfig;


export const DEFAULT_BONUS_LOOT_POOL: BonusLootItem[] = [
  {
    id: 'loot-1',
    type: 'magic_item',
    title: 'Ring of the Ember Guild',
    rarity: 'Rare',
    subtitle: 'Ring, Requires Attunement',
    description: 'Forged from volcanic basalt and inlaid with shimmering brass runes. While wearing this ring, you have resistance to fire damage, and your weapon attacks flare with +1d4 fire damage on critical strikes.',
    statSnippet: 'Properties: Fire Resistance • Spark Strike (+1d4 Fire on Crit)',
    quoteOrHook: '“The ember never dies as long as the bellows breathe.” — Master Armorer Torvun',
    imageUrl: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=400&q=80',
    styleTheme: 'wotc',
    active: true
  },
  {
    id: 'loot-2',
    type: 'npc',
    title: 'Brakhar Ironjaw (Dwarven Blacksmith & Guildmaster)',
    rarity: 'Uncommon',
    subtitle: 'Medium Humanoid (Shield Dwarf), Neutral Good',
    description: 'A boisterous blacksmith who lost his left eye to a red dragon\'s breath. He runs an underground guild foundry, offering masterwork weapons, repair discounts, and rumors about sunken dwarven vaults.',
    statSnippet: 'AC 17, HP 78 • Master Armorer: Enhances mundane gear to masterwork tier.',
    quoteOrHook: '“Gold buys ale, but good steel keeps your head attached to your shoulders.”',
    imageUrl: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?auto=format&fit=crop&w=400&q=80',
    styleTheme: 'pathfinder',
    active: true
  },
  {
    id: 'loot-3',
    type: 'monster',
    title: 'Cinder-Claw Wyrmling',
    rarity: 'Rare',
    subtitle: 'Small Dragon, Chaotic Neutral • CR 3',
    description: 'A mischievous volcanic whelp that dwells in the flue of great forge chimneys. It hoards polished buttons, shiny coins, and heated iron rivets. If fed fresh charcoal and meat, it becomes a loyal camp guardian.',
    statSnippet: 'AC 16, HP 45 • Breath Weapon: 15-ft Cone of Slag (3d6 Fire, DC 13 Dex save)',
    quoteOrHook: '“Careful reaching into the coal bin—sometimes the coals bite back.”',
    imageUrl: 'https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=400&q=80',
    styleTheme: 'wotc',
    active: true
  },
  {
    id: 'loot-4',
    type: 'magic_item',
    title: 'Cloak of the Misty Artisan',
    rarity: 'Uncommon',
    subtitle: 'Wondrous Item, Requires Attunement',
    description: 'Woven with threads of stormcloud silk and ash. Once per dawn, when struck in combat, the wearer can dissolve into a 10-foot puff of fragrant woodsmoke and teleport up to 30 feet to an unoccupied space.',
    statSnippet: 'Charges: 1/day • Reaction: Ash-Step (30 ft teleport upon taking damage)',
    quoteOrHook: '“Step through the smoke, strike from the shadows.”',
    imageUrl: 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=400&q=80',
    styleTheme: 'wotc',
    active: true
  },
  {
    id: 'loot-5',
    type: 'quest_hook',
    title: 'The Lost Schematics of Kar-Drakor',
    rarity: 'Very Rare',
    subtitle: 'Guild Quest Rumor & Map Fragment',
    description: 'A charcoal sketch on vellum outlining the lost blueprints of an ancient flame-dampened war wagon. The ruins are said to be buried beneath the Smoldering Crags, guarded by iron automatons.',
    statSnippet: 'Reward: Guild Masterwork Blueprint & 1,500 Gold Guild Bounty',
    quoteOrHook: '“He who recovers the third cog shall hold dominion over the iron rivers.”',
    imageUrl: 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=400&q=80',
    styleTheme: 'pathfinder',
    active: true
  },
  {
    id: 'loot-6',
    type: 'npc',
    title: 'Lyra Nightwhisper (Elven Arcane Cartographer)',
    rarity: 'Rare',
    subtitle: 'Medium Humanoid (Moon Elf), Chaotic Good',
    description: 'An enigmatic wanderer who charts subterranean ley lines and secret planar gates. She trades enchanted navigational compasses for rare teas and forgotten dungeon folklore.',
    statSnippet: 'Spells: Locate Object, Pass Without Trace, Dimension Door',
    quoteOrHook: '“The map is never finished; the realm breathes and shifts while we sleep.”',
    imageUrl: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=400&q=80',
    styleTheme: 'pathfinder',
    active: true
  }
];

export const DEFAULT_EMAIL_TEMPLATES: EmailTemplateConfig[] = [
  {
    id: 'template-default-receipt',
    name: 'Standard Order Receipt & Guild Warrant',
    type: 'receipt',
    description: 'Dispatched automatically to patrons upon completing equipment checkout.',
    isDefault: true,
    subjectTemplate: "Fantasy Forge Order #{orderId} - Official Receipt & Guild Warrant",
    storeName: "Fantasy Forge Guildhall",
    storeTagline: "Handcrafted Gothic Apparel & Adventurer Equipment",
    headerTitle: "Adventurer Guild Purchase Receipt",
    greetingTemplate: "Hail, {customerName}! Your forge order has been confirmed.",
    thankYouMessage: "Thank you for commissioning equipment from our blacksmiths and artisans. Your order has entered our enchanted workshop and will soon be forged and prepared for shipment.",
    bodyMessage: "Our blacksmiths and clothiers are currently forging and stitching your items. You will receive real-time Raven updates as each parcel progresses through our anvil and fulfillment chambers.",
    includeSubmittedDataSummary: false,
    guaranteeNotice: "Every piece is backed by our 30-Day Adventurer Guild Guarantee. If your order arrives damaged, defective, or with sizing anomalies, reply directly to this dispatch or contact our guild support.",
    supportEmail: "support@fantasyforge.pro",
    supportHours: "Mon - Fri, 9am - 6pm MST",
    brandColor: "#d97706",
    headerBgColor: "#0f172a",
    accentColor: "#f59e0b",
    showForgeEmbers: true,
    embersExplainerNote: "Loyalty Embers Note: Every 100 Forge Embers converts into $10 of direct cash savings at checkout. Accumulate them on all commissions!",
    showDollarDiscount: false,
    dollarDiscountText: "$10 off next commission",
    showDiscountsBreakdown: true,
    showItemVariants: true,
    showTrackingButton: true,
    showShippingAddress: true,
    includeNextOrderCoupon: true,
    promoCouponCode: "FORGE10",
    promoCouponDiscount: "10% OFF Next Commission",
    footerSignoff: "May your courage never falter, — The Master Blacksmiths of Fantasy Forge",
    footerDisclaimer: "Sent with fire & steel from the Fantasy Forge Workshop in Salt Lake City, UT • All adventurer items crafted with pride",
    includeBonusLoot: true,
    bonusLootDefaultStyle: 'wotc',
    bonusLootPool: DEFAULT_BONUS_LOOT_POOL,
    subjectInProduction: "⚒️ Order #{orderId} is on the Anvil! (In Production)",
    subjectShipped: "📦 Order #{orderId} Has Shipped! Tracking Code: {trackingCode}",
    subjectDelivered: "✨ Order #{orderId} Has Arrived! Adventurer Gear Delivered",
    messageInProduction: "Your custom apparel and gear have been queued for precision printing, embroidery, and custom forging by our artisan team.",
    messageShipped: "Good news, adventurer! Your package has left our workshop and is currently traveling to your coordinates. Track its journey live using the link below.",
    messageDelivered: "Your package has arrived at its destination coordinates! Inspect your new equipment and prepare for your next campaign.",
    customTrackingNote: "Carrier tracking coordinates typically become active within 12 to 24 hours after departure from the guildhall."
  },
  {
    id: 'template-form-contact',
    name: 'General Contact & Inquiries Auto-Responder',
    type: 'form_response',
    description: 'Sent automatically when visitors submit the general contact, support, or inquiry forms.',
    isDefault: false,
    subjectTemplate: "We Received Your Inquiry: {formTitle} [Ref #{formRef}]",
    storeName: "Fantasy Forge Guildhall",
    storeTagline: "Handcrafted Gothic Apparel & Adventurer Equipment",
    headerTitle: "Guild Inquiries & Communiqué Received",
    greetingTemplate: "Hail, {name}!",
    thankYouMessage: "We have safely logged your transmission in the Fantasy Forge guild archives. Our support team and master crafters review new communiqués daily.",
    bodyMessage: "A verification transcript of your submission is documented below for your reference. A guild officer will follow up with you directly within one business day.",
    includeSubmittedDataSummary: true,
    guaranteeNotice: "Questions about past commissions or active shipments? Include your Order ID when replying directly to this dispatch.",
    supportEmail: "support@fantasyforge.pro",
    supportHours: "Mon - Fri, 9am - 6pm MST",
    brandColor: "#d97706",
    headerBgColor: "#1e293b",
    accentColor: "#f59e0b",
    showForgeEmbers: true,
    embersExplainerNote: "Loyalty Embers Note: Fantasy Forge members earn 50 Embers ($5 credit) on new newsletter and guild accounts, usable for direct dollar discounts.",
    showDollarDiscount: false,
    dollarDiscountText: "$5 Off Your Commission",
    showDiscountsBreakdown: false,
    showItemVariants: false,
    showTrackingButton: false,
    showShippingAddress: false,
    includeNextOrderCoupon: true,
    promoCouponCode: "WELCOME10",
    promoCouponDiscount: "10% OFF Your First Commission",
    footerSignoff: "In service of the guild, — Scribe Directorate, Fantasy Forge",
    footerDisclaimer: "You received this confirmation because a message was submitted with this address on fantasyforge.pro.",
    includeBonusLoot: false,
    subjectInProduction: "",
    subjectShipped: "",
    subjectDelivered: "",
    messageInProduction: "",
    messageShipped: "",
    messageDelivered: "",
    customTrackingNote: ""
  },
  {
    id: 'template-form-wholesale',
    name: 'Artisan & Wholesale Commission Submission',
    type: 'form_response',
    description: 'Auto-responder dispatched to creators pitching designs, custom relics, or wholesale partnerships.',
    isDefault: false,
    subjectTemplate: "Commission Proposal Filed: {formTitle} [Ref #{formRef}]",
    storeName: "Fantasy Forge Guildhall",
    storeTagline: "Artisan Co-Op & Gothic Apparel Workshop",
    headerTitle: "Artisan & Designer Proposal Logged",
    greetingTemplate: "Greetings, Master Crafter {name}!",
    thankYouMessage: "Your commission proposal has been delivered to the Fantasy Forge Artisan Council. We applaud your initiative to forge new relics alongside our guild.",
    bodyMessage: "Our curatorial committee reviews prospective designer blueprints, sample requests, and wholesale inquiries every Tuesday and Thursday. A transcript of your proposed specifications is provided below.",
    includeSubmittedDataSummary: true,
    guaranteeNotice: "Designers retain 100% intellectual property ownership of their submitted original artwork and concepts.",
    supportEmail: "artisans@fantasyforge.pro",
    supportHours: "Mon - Fri, 9am - 6pm MST",
    brandColor: "#7c3aed",
    headerBgColor: "#0f172a",
    accentColor: "#a855f7",
    showForgeEmbers: false,
    showDollarDiscount: true,
    dollarDiscountText: "$15 Sample Credit",
    showDiscountsBreakdown: false,
    showItemVariants: false,
    showTrackingButton: false,
    showShippingAddress: false,
    includeNextOrderCoupon: true,
    promoCouponCode: "ARTISAN15",
    promoCouponDiscount: "15% Sample Allowance",
    footerSignoff: "May your anvil ring true, — The Artisan Council of Fantasy Forge",
    footerDisclaimer: "Sent securely from the Fantasy Forge Creator Studio • Confidential Artisan Review",
    includeBonusLoot: false,
    subjectInProduction: "",
    subjectShipped: "",
    subjectDelivered: "",
    messageInProduction: "",
    messageShipped: "",
    messageDelivered: "",
    customTrackingNote: ""
  },
  {
    id: 'template-form-launch-vip',
    name: 'VIP Launch & Early Access Welcome',
    type: 'form_response',
    description: 'Tailored for exclusive VIP launch pages featuring cash dollar savings, early access portal, and loyalty ember rewards.',
    isDefault: false,
    subjectTemplate: "✨ Welcome to the Inner Forge: Your VIP Launch Access is Active!",
    storeName: "Fantasy Forge Guildhall",
    storeTagline: "Handcrafted Gothic Apparel & Adventurer Equipment",
    headerTitle: "Early Access VIP Portal Unlocked",
    greetingTemplate: "Welcome to the Front of the Line, {name}!",
    thankYouMessage: "You are officially enrolled in our Exclusive VIP Launch Group! Your email grants you priority entry before the general public release.",
    bodyMessage: "You've earned 50 Loyalty Embers ($5 in real store credit) for joining the inner guild list today. Plus, enjoy an instant $10 cash discount when the collection opens.",
    includeSubmittedDataSummary: false,
    guaranteeNotice: "VIP early access orders receive priority queue placement in our workshop and expedited fulfillment.",
    supportEmail: "vip@fantasyforge.pro",
    supportHours: "Mon - Sun, 24/7 VIP Concierge",
    brandColor: "#10b981",
    headerBgColor: "#064e3b",
    accentColor: "#34d399",
    showForgeEmbers: true,
    embersExplainerNote: "Loyalty Embers Primer: Forge Embers are our guild store credits. 50 Embers = $5, 100 Embers = $10 off. You can apply them directly at checkout like cash on top of any sale prices!",
    showDollarDiscount: true,
    dollarDiscountText: "$10 Cash Savings On Launch Day",
    showDiscountsBreakdown: false,
    showItemVariants: false,
    showTrackingButton: false,
    showShippingAddress: false,
    includeNextOrderCoupon: true,
    promoCouponCode: "VIPLAUNCH",
    promoCouponDiscount: "$10 Instant Launch Discount",
    footerSignoff: "To high adventure and great fortune, — The Fantasy Forge Founders",
    footerDisclaimer: "Exclusive VIP dispatch for launch subscribers • Non-transferable early access privileges",
    includeBonusLoot: true,
    bonusLootDefaultStyle: 'wotc',
    bonusLootPool: DEFAULT_BONUS_LOOT_POOL,
    subjectInProduction: "",
    subjectShipped: "",
    subjectDelivered: "",
    messageInProduction: "",
    messageShipped: "",
    messageDelivered: "",
    customTrackingNote: ""
  }
];

export const DEFAULT_RECEIPT_TEMPLATE: ReceiptTemplateConfig = DEFAULT_EMAIL_TEMPLATES[0];

/**
 * Fetch all available email templates from Firestore and localStorage
 */
export async function getAllEmailTemplates(): Promise<EmailTemplateConfig[]> {
  const templatesMap = new Map<string, EmailTemplateConfig>();

  // 1. Seed defaults first
  DEFAULT_EMAIL_TEMPLATES.forEach(tpl => templatesMap.set(tpl.id, { ...tpl }));

  // 2. Check localStorage cache
  try {
    const localRaw = localStorage.getItem('fantasy_forge_email_templates_library');
    if (localRaw) {
      const parsed: EmailTemplateConfig[] = JSON.parse(localRaw);
      if (Array.isArray(parsed)) {
        parsed.forEach(item => {
          if (item && item.id) {
            templatesMap.set(item.id, { ...(templatesMap.get(item.id) || DEFAULT_RECEIPT_TEMPLATE), ...item });
          }
        });
      }
    }
  } catch (e) {
    console.warn("Could not read templates from localStorage:", e);
  }

  // 3. Check legacy receipt template cache
  try {
    const legacyReceipt = localStorage.getItem('fantasy_forge_receipt_template');
    if (legacyReceipt) {
      const parsed = JSON.parse(legacyReceipt);
      if (parsed) {
        const existing = templatesMap.get('template-default-receipt') || DEFAULT_RECEIPT_TEMPLATE;
        templatesMap.set('template-default-receipt', { ...existing, ...parsed, id: 'template-default-receipt' });
      }
    }
  } catch (e) {}

  // 4. Query Firestore `email_templates` collection
  try {
    const snap = await getDocs(collection(db, 'email_templates'));
    snap.forEach(d => {
      const data = d.data() as EmailTemplateConfig;
      if (data && d.id) {
        const id = data.id || d.id;
        templatesMap.set(id, { ...(templatesMap.get(id) || DEFAULT_RECEIPT_TEMPLATE), ...data, id });
      }
    });
  } catch (err) {
    console.warn("Notice: Firestore email_templates collection read (operating with cache):", err);
  }

  // 5. Check legacy Firestore `settings/email_receipt_template`
  try {
    const receiptSnap = await getDoc(doc(db, 'settings', 'email_receipt_template'));
    if (receiptSnap.exists()) {
      const data = receiptSnap.data();
      const existing = templatesMap.get('template-default-receipt') || DEFAULT_RECEIPT_TEMPLATE;
      templatesMap.set('template-default-receipt', { ...existing, ...data, id: 'template-default-receipt' });
    }
  } catch (err) {}

  const result = Array.from(templatesMap.values());
  // Sort with default templates first, then by name
  result.sort((a, b) => {
    if (a.isDefault && !b.isDefault) return -1;
    if (!a.isDefault && b.isDefault) return 1;
    return (a.name || '').localeCompare(b.name || '');
  });

  return result;
}

/**
 * Fetch a single email template by ID
 */
export async function getEmailTemplateById(id: string): Promise<EmailTemplateConfig | null> {
  const all = await getAllEmailTemplates();
  return all.find(t => t.id === id) || null;
}

/**
 * Save or update an email template
 */
export async function saveEmailTemplate(template: EmailTemplateConfig): Promise<void> {
  const tplId = template.id || `template-${Date.now()}`;
  const completeTemplate: EmailTemplateConfig = {
    ...DEFAULT_RECEIPT_TEMPLATE,
    ...template,
    id: tplId,
    updatedAt: new Date().toISOString()
  };

  // 1. Write to Firestore `email_templates`
  try {
    await setDoc(doc(db, 'email_templates', tplId), completeTemplate, { merge: true });
  } catch (err) {
    console.warn("Notice: Firestore email_templates write fallback:", err);
  }

  // 2. If this is the default receipt template or type 'receipt', also sync legacy settings doc
  if (tplId === 'template-default-receipt' || (completeTemplate.type === 'receipt' && completeTemplate.isDefault)) {
    try {
      await setDoc(doc(db, 'settings', 'email_receipt_template'), completeTemplate, { merge: true });
    } catch (e) {}
  }

  // 3. Update localStorage library
  try {
    const all = await getAllEmailTemplates();
    const map = new Map<string, EmailTemplateConfig>();
    all.forEach(t => map.set(t.id, t));
    map.set(tplId, completeTemplate);
    const updatedList = Array.from(map.values());
    localStorage.setItem('fantasy_forge_email_templates_library', JSON.stringify(updatedList));

    if (tplId === 'template-default-receipt') {
      localStorage.setItem('fantasy_forge_receipt_template', JSON.stringify(completeTemplate));
    }
  } catch (e) {
    console.warn("Could not save to localStorage:", e);
  }
}

/**
 * Duplicate an existing email template
 */
export async function duplicateEmailTemplate(sourceId: string): Promise<EmailTemplateConfig> {
  const source = await getEmailTemplateById(sourceId);
  if (!source) {
    throw new Error(`Template with ID "${sourceId}" not found for duplication.`);
  }

  const newId = `template-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const duplicated: EmailTemplateConfig = {
    ...source,
    id: newId,
    name: `${source.name} (Copy)`,
    isDefault: false,
    updatedAt: new Date().toISOString()
  };

  await saveEmailTemplate(duplicated);
  return duplicated;
}

/**
 * Delete an email template (protected against deleting the master default)
 */
export async function deleteEmailTemplate(templateId: string): Promise<boolean> {
  if (templateId === 'template-default-receipt') {
    throw new Error("The default master receipt template cannot be deleted.");
  }

  // 1. Delete from Firestore
  try {
    await deleteDoc(doc(db, 'email_templates', templateId));
  } catch (err) {
    console.warn("Notice: Firestore template deletion fallback:", err);
  }

  // 2. Remove from localStorage
  try {
    const localRaw = localStorage.getItem('fantasy_forge_email_templates_library');
    if (localRaw) {
      const list: EmailTemplateConfig[] = JSON.parse(localRaw);
      const filtered = list.filter(t => t.id !== templateId);
      localStorage.setItem('fantasy_forge_email_templates_library', JSON.stringify(filtered));
    }
  } catch (e) {}

  return true;
}

/**
 * Backward compatibility: Load primary receipt template
 */
export async function getReceiptTemplate(): Promise<ReceiptTemplateConfig> {
  const all = await getAllEmailTemplates();
  const receipt = all.find(t => t.id === 'template-default-receipt') || all.find(t => t.type === 'receipt') || DEFAULT_RECEIPT_TEMPLATE;
  return receipt;
}

/**
 * Backward compatibility: Save primary receipt template
 */
export async function saveReceiptTemplate(config: Partial<ReceiptTemplateConfig>): Promise<void> {
  const current = await getReceiptTemplate();
  const merged: EmailTemplateConfig = {
    ...current,
    ...config,
    id: current.id || 'template-default-receipt',
    updatedAt: new Date().toISOString()
  };
  await saveEmailTemplate(merged);
}

/**
 * Select a bonus loot item deterministically based on order ID or at random
 */
export function getRandomBonusLoot(pool?: BonusLootItem[], orderId?: string): BonusLootItem | null {
  const activeItems = (pool && pool.length > 0 ? pool : DEFAULT_BONUS_LOOT_POOL).filter(i => i.active !== false);
  if (activeItems.length === 0) return null;
  if (orderId) {
    let hash = 0;
    for (let i = 0; i < orderId.length; i++) {
      hash = (hash << 5) - hash + orderId.charCodeAt(i);
      hash |= 0;
    }
    const idx = Math.abs(hash) % activeItems.length;
    return activeItems[idx];
  }
  return activeItems[Math.floor(Math.random() * activeItems.length)];
}

/**
 * Render an HTML card for bonus loot in receipts, supporting WotC 5e, Pathfinder 2e, and Classic styles with optional artwork image
 */
export function renderBonusLootCardHtml(bonus: BonusLootItem, defaultStyle: LootStyleTheme = 'wotc'): string {
  const style = bonus.styleTheme || defaultStyle || 'wotc';
  const typeLabels: Record<string, string> = {
    npc: 'NPC Dossier',
    magic_item: 'Magic Item',
    monster: 'Monster Encounter',
    quest_hook: 'Campaign Quest Hook',
    tavern_rumor: 'Tavern Rumor & Lore'
  };
  const typeBadge = typeLabels[bonus.type] || 'Guild Lore Scroll';
  const rarity = bonus.rarity || 'Rare';

  if (style === 'wotc') {
    // WotC 5e D&D Style: Parchment texture, crimson headers, gold trim, serif typography
    return `
      <div style="background-color: #fdf3df; border: 2px solid #58180d; border-radius: 8px; padding: 18px; margin: 24px 0; text-align: left; box-shadow: 0 4px 14px rgba(88,24,13,0.12); font-family: Georgia, 'Times New Roman', serif;">
        <!-- WotC 5e Header Ribbon -->
        <div style="background: #58180d; color: #fdf1dc; margin: -18px -18px 14px -18px; padding: 10px 18px; border-radius: 6px 6px 0 0; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; border-bottom: 2px solid #c99a3f;">
          <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #f6d28b; display: flex; align-items: center; gap: 6px;">
            <span>⚔️</span> <span>WotC 5e Compendium • ${typeBadge}</span>
          </div>
          <div style="font-size: 10px; font-weight: 800; background: #c99a3f; color: #381008; padding: 2px 8px; border-radius: 4px; text-transform: uppercase; letter-spacing: 0.8px;">
            ${rarity}
          </div>
        </div>

        <div style="display: flex; flex-direction: row; gap: 16px; align-items: flex-start; flex-wrap: wrap;">
          ${bonus.imageUrl ? `
            <div style="flex-shrink: 0; text-align: center; margin-bottom: 8px;">
              <img src="${bonus.imageUrl}" alt="${bonus.title}" style="width: 120px; height: 120px; object-fit: cover; border-radius: 6px; border: 2px solid #c99a3f; box-shadow: 0 2px 8px rgba(88,24,13,0.25); display: block;" />
            </div>
          ` : ''}

          <div style="flex: 1; min-width: 220px;">
            <h3 style="margin: 0 0 2px; font-size: 18px; font-weight: 900; color: #58180d; letter-spacing: 0.3px; font-family: Georgia, serif;">
              ${bonus.title}
            </h3>
            ${bonus.subtitle ? `
              <div style="font-size: 12px; color: #7a200d; font-style: italic; margin-bottom: 8px; font-weight: 600;">
                ${bonus.subtitle}
              </div>
            ` : ''}

            <!-- 5e Tapering Rule Bar -->
            <div style="height: 2px; background: linear-gradient(90deg, #7a200d 0%, #c99a3f 50%, #fdf3df 100%); margin: 6px 0 10px;"></div>

            <p style="margin: 0 0 10px; font-size: 13px; color: #2e1509; line-height: 1.6;">
              ${bonus.description}
            </p>
          </div>
        </div>

        ${bonus.statSnippet ? `
          <div style="background: #f4e4c1; border-left: 4px solid #7a200d; padding: 8px 12px; margin: 12px 0 8px; font-family: 'Courier New', Courier, monospace; font-size: 11px; color: #381008; border-radius: 0 6px 6px 0;">
            <strong style="color: #58180d;">Statblock / Traits:</strong> ${bonus.statSnippet}
          </div>
        ` : ''}

        ${bonus.quoteOrHook ? `
          <div style="font-size: 11px; color: #7a200d; font-style: italic; border-top: 1px dashed #d5b98a; padding-top: 8px; margin-top: 8px;">
            ${bonus.quoteOrHook}
          </div>
        ` : ''}
      </div>
    `;
  }

  if (style === 'pathfinder') {
    // Pathfinder 2e Style: Deep slate & crimson, signature trait badges, crisp modern tabular mechanics
    return `
      <div style="background-color: #f8fafc; border: 2px solid #1e293b; border-radius: 8px; padding: 18px; margin: 24px 0; text-align: left; box-shadow: 0 4px 14px rgba(30,41,59,0.12); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
        <!-- Pathfinder Top Header Ribbon -->
        <div style="background: #4a1525; color: #ffffff; margin: -18px -18px 14px -18px; padding: 10px 18px; border-radius: 6px 6px 0 0; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; border-bottom: 2px solid #d4af37;">
          <div style="font-size: 11px; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; color: #f8fafc; display: flex; align-items: center; gap: 6px;">
            <span>🛡️</span> <span>PATHFINDER 2E • ${typeBadge.toUpperCase()}</span>
          </div>
          <span style="background: #d4af37; color: #1e1b18; font-size: 9px; font-weight: 900; padding: 2px 7px; border-radius: 3px; text-transform: uppercase; letter-spacing: 0.5px;">
            ${rarity}
          </span>
        </div>

        <!-- Trait Badges Characteristic to Pathfinder 2e -->
        <div style="display: flex; gap: 5px; flex-wrap: wrap; margin-bottom: 12px;">
          <span style="background: #5b172a; color: #ffffff; border: 1px solid #d4af37; font-size: 9px; font-weight: 800; text-transform: uppercase; padding: 2px 6px; border-radius: 3px; letter-spacing: 0.5px;">
            ${bonus.type.replace('_', ' ').toUpperCase()}
          </span>
          <span style="background: #1e293b; color: #ffffff; border: 1px solid #94a3b8; font-size: 9px; font-weight: 800; text-transform: uppercase; padding: 2px 6px; border-radius: 3px; letter-spacing: 0.5px;">
            ${rarity.toUpperCase()}
          </span>
          <span style="background: #0f766e; color: #ffffff; border: 1px solid #2dd4bf; font-size: 9px; font-weight: 800; text-transform: uppercase; padding: 2px 6px; border-radius: 3px; letter-spacing: 0.5px;">
            MAGICAL
          </span>
        </div>

        <div style="display: flex; flex-direction: row; gap: 16px; align-items: flex-start; flex-wrap: wrap;">
          ${bonus.imageUrl ? `
            <div style="flex-shrink: 0; text-align: center; margin-bottom: 8px;">
              <img src="${bonus.imageUrl}" alt="${bonus.title}" style="width: 120px; height: 120px; object-fit: cover; border-radius: 4px; border: 2px solid #1e293b; box-shadow: 0 2px 8px rgba(0,0,0,0.15); display: block;" />
            </div>
          ` : ''}

          <div style="flex: 1; min-width: 220px;">
            <h3 style="margin: 0 0 2px; font-size: 18px; font-weight: 900; color: #0f172a; letter-spacing: -0.2px;">
              ${bonus.title}
            </h3>
            ${bonus.subtitle ? `
              <div style="font-size: 12px; color: #475569; margin-bottom: 8px; font-weight: 600;">
                ${bonus.subtitle}
              </div>
            ` : ''}

            <p style="margin: 0 0 10px; font-size: 13px; color: #334155; line-height: 1.6;">
              ${bonus.description}
            </p>
          </div>
        </div>

        ${bonus.statSnippet ? `
          <div style="background: #ffffff; border: 1px solid #cbd5e1; border-top: 2px solid #5b172a; padding: 9px 12px; margin: 12px 0 8px; font-size: 11px; color: #0f172a; border-radius: 4px;">
            <strong style="color: #5b172a;">Pathfinder Mechanics & Stats:</strong> ${bonus.statSnippet}
          </div>
        ` : ''}

        ${bonus.quoteOrHook ? `
          <div style="font-size: 11px; color: #64748b; font-style: italic; border-top: 1px solid #e2e8f0; padding-top: 8px; margin-top: 8px;">
            "${bonus.quoteOrHook}"
          </div>
        ` : ''}
      </div>
    `;
  }

  // Classic Fantasy Forge style
  return `
    <div style="background: #fdfbf7; border: 2px solid #e7dfcf; border-radius: 14px; padding: 20px; margin: 24px 0; text-align: left; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; flex-wrap: wrap; gap: 6px;">
        <span style="display: inline-block; background: #fef3c7; color: #92400e; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; padding: 4px 10px; border-radius: 999px; border: 1px solid #fde68a;">
          🎁 Bonus Adventurer Lore • ${typeBadge}
        </span>
        ${bonus.rarity ? `<span style="font-size: 11px; font-weight: 800; color: #b45309; text-transform: uppercase; letter-spacing: 0.5px;">${bonus.rarity}</span>` : ''}
      </div>

      <div style="display: flex; flex-direction: row; gap: 16px; align-items: flex-start; flex-wrap: wrap;">
        ${bonus.imageUrl ? `
          <div style="flex-shrink: 0; text-align: center; margin-bottom: 8px;">
            <img src="${bonus.imageUrl}" alt="${bonus.title}" style="width: 110px; height: 110px; object-fit: cover; border-radius: 10px; border: 1px solid #e7dfcf; box-shadow: 0 2px 8px rgba(0,0,0,0.05); display: block;" />
          </div>
        ` : ''}

        <div style="flex: 1; min-width: 220px;">
          <h3 style="margin: 6px 0 2px; font-size: 17px; font-weight: 900; color: #1c1917; font-family: Georgia, serif;">${bonus.title}</h3>
          ${bonus.subtitle ? `<div style="font-size: 12px; color: #78716c; font-style: italic; margin-bottom: 10px;">${bonus.subtitle}</div>` : ''}
          <p style="margin: 0 0 10px; font-size: 13px; color: #44403c; line-height: 1.6;">${bonus.description}</p>
        </div>
      </div>

      ${bonus.statSnippet ? `
        <div style="background: #f5f5f4; border-left: 3px solid #d97706; padding: 8px 12px; margin: 10px 0; font-family: monospace; font-size: 11px; color: #292524; border-radius: 0 6px 6px 0;">
          ${bonus.statSnippet}
        </div>
      ` : ''}
      ${bonus.quoteOrHook ? `
        <div style="font-size: 11px; color: #78716c; font-style: italic; border-top: 1px dashed #e7e5e4; padding-top: 8px; margin-top: 8px;">
          ${bonus.quoteOrHook}
        </div>
      ` : ''}
    </div>
  `;
}

/**
 * Generate client-side HTML representation for live interactive preview
 */
export function generateReceiptPreviewHtml(template: ReceiptTemplateConfig, order: any, baseUrl = window.location.origin): string {
  const orderId = order?.id || 'ORD-94821';
  const shortId = orderId.slice(0, 8).toUpperCase();
  const customerName = order?.shipping?.fullName || order?.shipping?.name || 'Valued Adventurer';
  const orderDate = new Date(order?.createdAt?.seconds ? order.createdAt.seconds * 1000 : Date.now()).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });

  const items = (order?.items && order.items.length > 0) ? order.items : [
    { name: 'Heavy Gothic Blacksmith Hoodie', quantity: 1, price: 54.99, size: 'XL', color: 'Midnight Charcoal' },
    { name: 'Bag of Holding Adventure Canvas Tote', quantity: 1, price: 29.99, size: 'Standard', color: 'Natural Canvas' }
  ];

  const subtotal = Number(order?.subtotal ?? 84.98);
  const bundleDiscount = Number(order?.bundleDiscount ?? 0);
  const tagDiscount = Number(order?.tagDiscountAmount ?? 0);
  const couponDiscount = Number(order?.couponDiscount ?? 0);
  const creditDiscount = Number(order?.creditDiscount ?? 0);
  const redeemedCredits = Number(order?.redeemedCredits ?? 0);
  const shippingCost = Number(order?.shippingCost ?? 4.99);
  const tax = Number(order?.tax ?? 6.25);
  const totalPaid = Number(order?.totalPaid ?? (subtotal - bundleDiscount - tagDiscount - couponDiscount - creditDiscount + shippingCost + tax));
  const earnedCredits = Number(order?.earnedCredits ?? Math.round(totalPaid * 0.5));

  const greeting = template.greetingTemplate.replace('{customerName}', customerName);
  const trackingUrl = `${baseUrl}/tracking?orderId=${orderId}`;

  const itemsRows = items.map((item: any) => {
    const itemPrice = Number(item.price || item.selectedVariant?.price || 24.99);
    const lineTotal = (item.quantity * itemPrice).toFixed(2);
    const variantDesc = template.showItemVariants && (item.size || item.color) 
      ? `<div style="font-size: 11px; color: #64748b; margin-top: 2px;">${[item.size, item.color].filter(Boolean).join(' • ')}</div>` 
      : '';

    return `
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 8px; text-align: left;">
          <div style="font-weight: 700; color: #1e293b; font-size: 14px;">${item.name}</div>
          ${variantDesc}
        </td>
        <td style="padding: 12px 8px; text-align: center; color: #475569; font-size: 13px;">${item.quantity}</td>
        <td style="padding: 12px 8px; text-align: right; color: #64748b; font-size: 13px;">$${itemPrice.toFixed(2)}</td>
        <td style="padding: 12px 8px; text-align: right; font-weight: 700; color: #0f172a; font-size: 14px;">$${lineTotal}</td>
      </tr>
    `;
  }).join('');

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${template.storeName} Receipt</title>
      <style>
        body { margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
        .wrapper { max-width: 600px; margin: 20px auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
        .header { background-color: ${template.headerBgColor}; color: #ffffff; padding: 32px 24px; text-align: center; }
        .content { padding: 32px 24px; color: #334155; line-height: 1.6; }
        .btn { display: inline-block; background-color: ${template.brandColor}; color: #0f172a; font-weight: 800; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; padding: 14px 28px; border-radius: 9999px; text-decoration: none; margin: 20px 0; }
        .table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        .totals-row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 13px; color: #475569; }
        .totals-final { display: flex; justify-content: space-between; padding: 12px 0 0; border-top: 2px solid #0f172a; font-size: 18px; font-weight: 900; color: #0f172a; }
        .badge { display: inline-block; padding: 4px 12px; background: rgba(217, 119, 6, 0.15); color: #d97706; border-radius: 999px; font-size: 11px; font-weight: 800; }
        .footer { background-color: #f8fafc; padding: 24px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
      </style>
    </head>
    <body>
      <div class="wrapper">
        <div class="header">
          <div style="font-size: 28px; margin-bottom: 6px;">⚒️</div>
          <h1 style="margin: 0; font-size: 24px; font-weight: 900; letter-spacing: -0.5px; color: #ffffff;">${template.storeName}</h1>
          <p style="margin: 6px 0 0; font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 1px; font-weight: 700;">${template.storeTagline}</p>
        </div>

        <div class="content">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; border-bottom: 1px solid #e2e8f0; pb: 16px;">
            <div>
              <span class="badge">Verified Order Confirmed</span>
              <h2 style="margin: 8px 0 2px; font-size: 18px; font-weight: 800; color: #0f172a;">${template.headerTitle}</h2>
              <div style="font-size: 12px; color: #64748b;">Order Ref: <strong style="color: #0f172a;">#${shortId}</strong> • ${orderDate}</div>
            </div>
          </div>

          <p style="font-size: 15px; font-weight: 600; color: #0f172a; margin-top: 0;">${greeting}</p>
          <p style="font-size: 13px; color: #475569; margin-bottom: 24px;">${template.thankYouMessage}</p>

          <table class="table">
            <thead>
              <tr style="border-bottom: 2px solid #cbd5e1; text-transform: uppercase; font-size: 11px; color: #64748b; letter-spacing: 0.5px;">
                <th style="padding: 8px; text-align: left;">Item</th>
                <th style="padding: 8px; text-align: center;">Qty</th>
                <th style="padding: 8px; text-align: right;">Price</th>
                <th style="padding: 8px; text-align: right;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${itemsRows}
            </tbody>
          </table>

          <div style="background-color: #f8fafc; border-radius: 12px; padding: 16px; margin: 20px 0; border: 1px solid #e2e8f0;">
            <div style="width: 100%;">
              <div style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px; color: #475569;">
                <span>Subtotal</span>
                <span>$${subtotal.toFixed(2)}</span>
              </div>
              ${(template.showDiscountsBreakdown && bundleDiscount > 0) ? `
                <div style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px; color: #059669; font-weight: 600;">
                  <span>Family Bundle Savings (15%)</span>
                  <span>-$${bundleDiscount.toFixed(2)}</span>
                </div>
              ` : ''}
              ${(template.showDiscountsBreakdown && tagDiscount > 0) ? `
                <div style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px; color: #059669; font-weight: 600;">
                  <span>Customer Tier Discount</span>
                  <span>-$${tagDiscount.toFixed(2)}</span>
                </div>
              ` : ''}
              ${(template.showDiscountsBreakdown && couponDiscount > 0) ? `
                <div style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px; color: #059669; font-weight: 600;">
                  <span>Coupon Discount (${order?.couponCode || 'PROMO'})</span>
                  <span>-$${couponDiscount.toFixed(2)}</span>
                </div>
              ` : ''}
              ${(template.showForgeEmbers && redeemedCredits > 0) ? `
                <div style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px; color: #d97706; font-weight: 700;">
                  <span>🔥 Forge Embers Redeemed (${redeemedCredits} pts)</span>
                  <span>-$${creditDiscount.toFixed(2)}</span>
                </div>
              ` : ''}
              <div style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px; color: #475569;">
                <span>Shipping (${order?.shippingMethod === 'magic' ? 'Teleport Express' : 'Standard Raven'})</span>
                <span>${shippingCost === 0 ? 'FREE' : `$${shippingCost.toFixed(2)}`}</span>
              </div>
              <div style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px; color: #475569;">
                <span>State & Local Sales Tax</span>
                <span>$${tax.toFixed(2)}</span>
              </div>
              <div style="display: flex; justify-content: space-between; padding-top: 10px; margin-top: 6px; border-top: 2px solid #0f172a; font-size: 16px; font-weight: 900; color: #0f172a;">
                <span>Total Paid</span>
                <span style="color: #0f172a;">$${totalPaid.toFixed(2)}</span>
              </div>
            </div>
          </div>

          ${template.showForgeEmbers ? `
            <div style="background: linear-gradient(135deg, rgba(217, 119, 6, 0.1), rgba(245, 158, 11, 0.05)); border: 1px solid rgba(217, 119, 6, 0.25); border-radius: 12px; padding: 14px 18px; margin: 20px 0; text-align: left;">
              <div style="font-weight: 800; font-size: 13px; color: #b45309; display: flex; align-items: center; gap: 6px;">
                <span>🔥 Forge Embers Loyalty Reward</span>
              </div>
              <p style="margin: 4px 0 0; font-size: 12px; color: #78350f;">
                You earned <strong style="color: #b45309;">+${earnedCredits} Forge Embers</strong> on this commission! Use them on your next order for direct cash discounts.
              </p>
            </div>
          ` : ''}

          ${template.showTrackingButton ? `
            <div style="text-align: center; margin: 28px 0 16px;">
              <a href="${trackingUrl}" target="_blank" class="btn">
                Track Order Status Live ➔
              </a>
              <div style="font-size: 11px; color: #94a3b8;">Click above to view real-time production, fulfillment, and delivery coordinates.</div>
            </div>
          ` : ''}

          ${(() => {
            if (template.includeBonusLoot === false) return '';
            const bonus = getRandomBonusLoot(template.bonusLootPool, orderId);
            if (!bonus) return '';
            return renderBonusLootCardHtml(bonus, template.bonusLootDefaultStyle || 'wotc');
          })()}

          ${template.includeNextOrderCoupon ? `
            <div style="background-color: #f1f5f9; border: 2px dashed #cbd5e1; border-radius: 12px; padding: 14px; text-align: center; margin: 24px 0;">
              <div style="font-size: 10px; text-transform: uppercase; font-weight: 800; color: #64748b; letter-spacing: 1px;">Adventurer Guild Courtesy Gift</div>
              <div style="font-size: 16px; font-weight: 900; color: #0f172a; margin: 4px 0;">Use Code: <span style="color: #d97706; font-family: monospace; letter-spacing: 1.5px;">${template.promoCouponCode}</span></div>
              <div style="font-size: 12px; color: #475569;">Enjoy <strong>${template.promoCouponDiscount}</strong> on your next artisan commission.</div>
            </div>
          ` : ''}

          <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; line-height: 1.5;">
            <p style="margin: 0 0 8px;"><strong>Guild Guarantee:</strong> ${template.guaranteeNotice}</p>
            <p style="margin: 0;">Need quest assistance? Contact Guild Support at <a href="mailto:${template.supportEmail}" style="color: #d97706; font-weight: 700; text-decoration: none;">${template.supportEmail}</a> (${template.supportHours}).</p>
          </div>
        </div>

        <div class="footer">
          <p style="margin: 0 0 6px; font-weight: 600; color: #475569;">${template.footerSignoff}</p>
          ${template.footerDisclaimer ? `<p style="margin: 0 0 6px; font-size: 11px; color: #64748b;">${template.footerDisclaimer}</p>` : ''}
          <p style="margin: 0; font-size: 11px; color: #94a3b8;">© ${new Date().getFullYear()} ${template.storeName}. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Generate client-side HTML representation for Tracking update preview
 */
export function generateTrackingPreviewHtml(template: ReceiptTemplateConfig, trackingData: any, baseUrl = window.location.origin): string {
  const orderId = trackingData?.orderId || 'ORD-94821';
  const shortId = orderId.slice(0, 8).toUpperCase();
  const customerName = trackingData?.customerName || 'Valued Adventurer';
  const status = trackingData?.status || 'shipped';
  const carrier = trackingData?.carrier || 'USPS';
  const trackingCode = trackingData?.trackingCode || '9400111899562548972101';
  const trackingUrl = `${baseUrl}/tracking?orderId=${orderId}`;

  let subject = template.subjectShipped.replace('{orderId}', shortId).replace('{trackingCode}', trackingCode);
  let statusBadge = "Shipped / In Transit";
  let statusIcon = "📦";
  let message = template.messageShipped.replace('{carrier}', carrier);

  if (status === 'printing' || status === 'production') {
    subject = template.subjectInProduction.replace('{orderId}', shortId);
    statusBadge = "In Production / On the Anvil";
    statusIcon = "⚒️";
    message = template.messageInProduction;
  } else if (status === 'delivered') {
    subject = template.subjectDelivered.replace('{orderId}', shortId);
    statusBadge = "Delivered";
    statusIcon = "✨";
    message = template.messageDelivered;
  }

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${subject}</title>
      <style>
        body { margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
        .wrapper { max-width: 600px; margin: 20px auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
        .header { background-color: ${template.headerBgColor}; color: #ffffff; padding: 32px 24px; text-align: center; }
        .content { padding: 32px 24px; color: #334155; line-height: 1.6; }
        .btn { display: inline-block; background-color: ${template.brandColor}; color: #0f172a; font-weight: 800; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; padding: 14px 28px; border-radius: 9999px; text-decoration: none; margin: 20px 0; }
        .tracking-card { background: #f8fafc; border: 2px dashed #cbd5e1; border-radius: 12px; padding: 18px; text-align: center; margin: 20px 0; }
        .footer { background-color: #f8fafc; padding: 24px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
      </style>
    </head>
    <body>
      <div class="wrapper">
        <div class="header">
          <div style="font-size: 32px; margin-bottom: 8px;">${statusIcon}</div>
          <h1 style="margin: 0; font-size: 22px; font-weight: 900; color: #ffffff;">Order Tracking Update</h1>
          <p style="margin: 6px 0 0; font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 1px;">${template.storeName}</p>
        </div>

        <div class="content">
          <div style="display: inline-block; padding: 4px 12px; background: rgba(217, 119, 6, 0.15); color: #d97706; border-radius: 999px; font-size: 11px; font-weight: 800; text-transform: uppercase; margin-bottom: 12px;">
            ${statusBadge}
          </div>

          <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 800; color: #0f172a;">Hail, ${customerName}!</h2>
          <p style="font-size: 14px; color: #475569; margin-bottom: 20px;">${message}</p>

          ${trackingCode ? `
            <div class="tracking-card">
              <div style="font-size: 11px; text-transform: uppercase; font-weight: 800; color: #64748b; letter-spacing: 1px;">Tracking Identifier (${carrier})</div>
              <div style="font-size: 18px; font-weight: 900; color: #0f172a; font-family: monospace; letter-spacing: 1.5px; margin: 8px 0;">${trackingCode}</div>
              <div style="font-size: 12px; color: #64748b;">Carrier: <strong style="color: #0f172a;">${carrier}</strong></div>
            </div>
          ` : ''}

          <div style="text-align: center; margin: 24px 0;">
            <a href="${trackingUrl}" target="_blank" class="btn">
              View Live Coordinates on Guild Map ➔
            </a>
          </div>

          <div style="background-color: #f1f5f9; border-radius: 12px; padding: 14px; margin: 20px 0; font-size: 12px; color: #64748b;">
            💡 <strong>Note:</strong> ${template.customTrackingNote}
          </div>

          <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
            <p style="margin: 0;">Have a question about this shipment? Contact Guild Support at <a href="mailto:${template.supportEmail}" style="color: #d97706; font-weight: 700; text-decoration: none;">${template.supportEmail}</a>.</p>
          </div>
        </div>

        <div class="footer">
          <p style="margin: 0 0 6px; font-weight: 600; color: #475569;">${template.footerSignoff}</p>
          ${template.footerDisclaimer ? `<p style="margin: 0 0 6px; font-size: 11px; color: #64748b;">${template.footerDisclaimer}</p>` : ''}
          <p style="margin: 0; font-size: 11px; color: #94a3b8;">© ${new Date().getFullYear()} ${template.storeName}. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Trigger sending an order receipt email via server endpoint
 */
export async function sendOrderReceiptEmail(params: {
  orderId: string;
  to: string;
  accountEmail?: string;
  orderData: any;
  template?: Partial<ReceiptTemplateConfig>;
  idToken?: string;
}): Promise<{ success: boolean; messageId?: string; previewOnly?: boolean; error?: string }> {
  try {
    const res = await fetch('/api/send-order-receipt', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(params.idToken ? { 'Authorization': `Bearer ${params.idToken}` } : {})
      },
      body: JSON.stringify({
        orderId: params.orderId,
        to: params.to,
        accountEmail: params.accountEmail,
        orderData: params.orderData,
        template: params.template
      })
    });

    const data = await res.json();
    return data;
  } catch (err: any) {
    console.error("Failed to send order receipt email:", err);
    return { success: false, error: err.message || "Network error dispatching receipt email." };
  }
}

/**
 * Trigger sending a tracking update email via server endpoint
 */
export async function sendTrackingUpdateEmail(params: {
  orderId: string;
  to: string;
  status: string;
  carrier?: string;
  trackingCode?: string;
  customerName?: string;
  customMessage?: string;
  idToken?: string;
}): Promise<{ success: boolean; messageId?: string; previewOnly?: boolean; error?: string }> {
  try {
    const res = await fetch('/api/send-tracking-update', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(params.idToken ? { 'Authorization': `Bearer ${params.idToken}` } : {})
      },
      body: JSON.stringify(params)
    });

    const data = await res.json();
    return data;
  } catch (err: any) {
    console.error("Failed to send tracking update email:", err);
    return { success: false, error: err.message || "Network error dispatching tracking update." };
  }
}

/**
 * Generate client-side HTML preview representation for form auto-responder emails
 */
export function generateFormResponsePreviewHtml(
  template: EmailTemplateConfig, 
  submissionData: any = {}, 
  baseUrl = (typeof window !== 'undefined' ? window.location.origin : 'https://fantasyforge.pro')
): string {
  const formTitle = submissionData?.formTitle || 'Adventurer Inquiry';
  const name = submissionData?.name || submissionData?.data?.name || submissionData?.data?.fullName || 'Valued Adventurer';
  const refCode = submissionData?.id ? submissionData.id.slice(0, 8).toUpperCase() : 'FF-74921';
  const greeting = (template.greetingTemplate || 'Hail, {name}!').replace('{name}', name).replace('{customerName}', name);
  const dataMap = submissionData?.data || {
    "Your Name": name,
    "Email Address": submissionData?.userEmail || "adventurer@realm.com",
    "Subject": "Custom Dragon Scale Armor Commission",
    "Proposed Project Details": "Inquiry regarding custom gothic embroidery and heavy canvas battle gear."
  };

  const fieldsRows = Object.entries(dataMap).map(([key, val]) => {
    let displayVal = 'N/A';
    if (Array.isArray(val)) displayVal = val.join(', ');
    else if (val !== null && val !== undefined) displayVal = String(val);
    return `
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 10px 8px; font-weight: 700; color: #475569; font-size: 13px; width: 35%; text-transform: capitalize;">
          ${key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim()}
        </td>
        <td style="padding: 10px 8px; color: #0f172a; font-size: 13px; font-weight: 500;">
          ${displayVal}
        </td>
      </tr>
    `;
  }).join('');

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${template.storeName} - Form Confirmation</title>
      <style>
        body { margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
        .wrapper { max-width: 600px; margin: 20px auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
        .header { background-color: ${template.headerBgColor || '#0f172a'}; color: #ffffff; padding: 32px 24px; text-align: center; }
        .content { padding: 32px 24px; color: #334155; line-height: 1.6; }
        .btn { display: inline-block; background-color: ${template.brandColor || '#d97706'}; color: #0f172a; font-weight: 800; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; padding: 14px 28px; border-radius: 9999px; text-decoration: none; margin: 20px 0; }
        .table { width: 100%; border-collapse: collapse; margin: 16px 0; }
        .footer { background-color: #f8fafc; padding: 24px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
      </style>
    </head>
    <body>
      <div class="wrapper">
        <div class="header">
          <div style="font-size: 28px; margin-bottom: 6px;">📜</div>
          <h1 style="margin: 0; font-size: 24px; font-weight: 900; letter-spacing: -0.5px; color: #ffffff;">${template.storeName}</h1>
          <p style="margin: 6px 0 0; font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 1px; font-weight: 700;">${template.storeTagline}</p>
        </div>

        <div class="content">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px; border-bottom: 1px solid #e2e8f0; padding-bottom: 16px;">
            <div>
              <span style="display: inline-block; padding: 4px 12px; background: rgba(217, 119, 6, 0.15); color: #d97706; border-radius: 999px; font-size: 11px; font-weight: 800; text-transform: uppercase;">
                ${template.headerTitle}
              </span>
              <h2 style="margin: 8px 0 2px; font-size: 18px; font-weight: 800; color: #0f172a;">${formTitle}</h2>
              <div style="font-size: 12px; color: #64748b;">Transmission Code: <strong style="color: #0f172a;">#${refCode}</strong></div>
            </div>
          </div>

          <p style="font-size: 16px; font-weight: 800; color: #0f172a; margin-top: 0;">${greeting}</p>
          <p style="font-size: 14px; color: #334155; margin-bottom: 16px; line-height: 1.6;">${template.thankYouMessage}</p>
          
          ${template.bodyMessage ? `
            <p style="font-size: 13px; color: #475569; margin-bottom: 20px; line-height: 1.6;">${template.bodyMessage}</p>
          ` : ''}

          ${template.showDollarDiscount && template.dollarDiscountText ? `
            <div style="background: linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(5, 150, 105, 0.05)); border: 2px solid #10b981; border-radius: 12px; padding: 16px 20px; margin: 20px 0; text-align: left;">
              <div style="font-weight: 900; font-size: 14px; color: #065f46; display: flex; align-items: center; gap: 8px;">
                <span>💵 Exclusive Launch Savings</span>
              </div>
              <p style="margin: 6px 0 0; font-size: 14px; font-weight: 800; color: #047857;">
                ${template.dollarDiscountText}
              </p>
            </div>
          ` : ''}

          ${template.includeSubmittedDataSummary !== false ? `
            <div style="background-color: #f8fafc; border-radius: 14px; padding: 18px; margin: 20px 0; border: 1px solid #e2e8f0;">
              <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: #64748b; letter-spacing: 0.8px; margin-bottom: 8px;">
                Verified Submission Transcript
              </div>
              <table class="table">
                <tbody>
                  ${fieldsRows}
                </tbody>
              </table>
            </div>
          ` : ''}

          ${template.showForgeEmbers ? `
            <div style="background: linear-gradient(135deg, rgba(217, 119, 6, 0.1), rgba(245, 158, 11, 0.05)); border: 1px solid rgba(217, 119, 6, 0.25); border-radius: 12px; padding: 14px 18px; margin: 20px 0; text-align: left;">
              <div style="font-weight: 800; font-size: 13px; color: #b45309; display: flex; align-items: center; gap: 6px;">
                <span>🔥 Loyalty Embers Reward</span>
              </div>
              <p style="margin: 4px 0 0; font-size: 12px; color: #78350f;">
                ${template.embersExplainerNote || "You have earned 50 Forge Embers! Embers convert directly into cash discounts ($5 per 50 embers) on all adventurer apparel and accessories."}
              </p>
            </div>
          ` : ''}

          ${template.includeNextOrderCoupon ? `
            <div style="background-color: #f1f5f9; border: 2px dashed #cbd5e1; border-radius: 12px; padding: 16px; text-align: center; margin: 24px 0;">
              <div style="font-size: 10px; text-transform: uppercase; font-weight: 800; color: #64748b; letter-spacing: 1px;">Adventurer Courtesy Voucher</div>
              <div style="font-size: 18px; font-weight: 900; color: #0f172a; margin: 6px 0;">Use Code: <span style="color: #d97706; font-family: monospace; letter-spacing: 1.5px;">${template.promoCouponCode}</span></div>
              <div style="font-size: 12px; color: #475569;">Enjoy <strong>${template.promoCouponDiscount}</strong> on your next artisan commission.</div>
            </div>
          ` : ''}

          <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; line-height: 1.5;">
            <p style="margin: 0 0 8px;"><strong>Guild Guarantee:</strong> ${template.guaranteeNotice}</p>
            <p style="margin: 0;">Need quest assistance? Contact Guild Support at <a href="mailto:${template.supportEmail}" style="color: #d97706; font-weight: 700; text-decoration: none;">${template.supportEmail}</a> (${template.supportHours}).</p>
          </div>
        </div>

        <div class="footer">
          <p style="margin: 0 0 6px; font-weight: 600; color: #475569;">${template.footerSignoff}</p>
          ${template.footerDisclaimer ? `<p style="margin: 0 0 6px; font-size: 11px; color: #64748b;">${template.footerDisclaimer}</p>` : ''}
          <p style="margin: 0; font-size: 11px; color: #94a3b8;">© ${new Date().getFullYear()} ${template.storeName}. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Trigger sending a form confirmation email via server endpoint
 */
export async function sendFormConfirmationEmail(params: {
  templateId?: string;
  to: string;
  name?: string;
  formTitle?: string;
  pageId?: string;
  formData: Record<string, any>;
  fileAttachments?: Array<{ name: string; url: string; size?: string }>;
  template?: Partial<EmailTemplateConfig>;
}): Promise<{ success: boolean; messageId?: string; previewOnly?: boolean; error?: string }> {
  try {
    const res = await fetch('/api/forms/dispatch-confirmation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });

    const data = await res.json();
    return data;
  } catch (err: any) {
    console.error("Failed to dispatch form confirmation email:", err);
    return { success: false, error: err.message || "Network error dispatching form confirmation email." };
  }
}

