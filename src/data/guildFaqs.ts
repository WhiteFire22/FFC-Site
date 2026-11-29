export interface FaqItem {
  id: string;
  category: 'sizing' | 'party-kit' | 'quality' | 'shipping' | 'embers' | 'policy';
  categoryLabel: string;
  categoryIcon: string;
  question: string;
  answer: string;
  cta?: {
    label: string;
    action: string;
  };
}

export const GUILD_FAQS: FaqItem[] = [
  {
    id: 'sizing-and-fit',
    category: 'sizing',
    categoryLabel: 'Sizing & Vault',
    categoryIcon: '🛡️',
    question: 'How do Fantasy Forge shirts and hoodies fit compared to standard retail sizing?',
    answer: 'Our garments feature a modern unisex retail fit from XS through 5XL, alongside matching youth (S-XL), toddler (2T-5T), and infant onesies (0-24M). Garments are crafted from pre-shrunk cotton so they stay true to size. If you prefer a loose, relaxed fit for long campaign sessions around the tabletop, we recommend sizing up one level. You can also save your entire party\'s exact measurements into your secure Family Sizing Vault for instant 1-click sizing on every order.',
    cta: {
      label: 'Open Family Sizing Vault',
      action: 'account'
    }
  },
  {
    id: 'party-kit-bundler',
    category: 'party-kit',
    categoryLabel: 'Party Adventure Kits',
    categoryIcon: '⚔️',
    question: 'How does the Mix & Match Build Your Party Adventure Kit work?',
    answer: 'Our Mix & Match Party Kit builder lets you handpick custom gear for every member of your tabletop campaign or family guild. You can assign hero roles (such as Dungeon Master, Spellcaster, Warrior, Rogue, Paladin, Bard, Healer, or Halfling Apprentice), pick any combination of tees, heavy hoodies, bags of holding, or tavern mugs, and customize exact sizes and colors. Bundling 2 items unlocks 10% off, 3 items unlocks 15% off and Free Courier Delivery, and 4 or more items unlocks 20% off plus 100 bonus Forge Embers.',
    cta: {
      label: 'Build Your Party Kit Now',
      action: 'party-kit'
    }
  },
  {
    id: 'fabrics-and-materials',
    category: 'quality',
    categoryLabel: 'Craftsmanship & Inks',
    categoryIcon: '🧵',
    question: 'What fabric materials and construction standards do you use?',
    answer: 'All Fantasy Forge Creations apparel is crafted with 100% Airlume combed and ring-spun cotton (32 singles yarn) or heavy 50/50 cotton-poly fleece for hoodies. Every piece features side-seamed retail tailoring, pre-shrunk weave, and platinum WRAP sweatshop-free certification.',
    cta: {
      label: 'Explore Masterwork Catalog',
      action: 'catalog'
    }
  },
  {
    id: 'dtg-printing-inks',
    category: 'quality',
    categoryLabel: 'Craftsmanship & Inks',
    categoryIcon: '🧵',
    question: 'What printing technology and inks are used for Fantasy Forge artwork?',
    answer: 'We use high-definition Direct-to-Garment (DTG) printing with OEKO-TEX certified, non-toxic, eco-friendly water-based inks. The artwork is cured directly into the cotton fibers at 350°F for vibrant colors that resist cracking and fading over dozens of dungeon crawls and wash cycles. Our inks are 100% kid-safe and gentle on sensitive skin.'
  },
  {
    id: 'garment-care-washing',
    category: 'quality',
    categoryLabel: 'Craftsmanship & Inks',
    categoryIcon: '🧼',
    question: 'How should I care for and wash my fantasy graphic tees and hoodies?',
    answer: 'Machine wash cold inside-out on gentle cycle with like colors and mild detergent. Tumble dry on low or hang dry. Avoid fabric softeners and never iron directly onto printed graphics to maintain pristine print durability.'
  },
  {
    id: 'shipping-and-delivery',
    category: 'shipping',
    categoryLabel: 'Courier & Shipping',
    categoryIcon: '🚚',
    question: 'How long does realm shipping take and how much does it cost?',
    answer: 'Orders are custom printed on demand through our Printful fulfillment network and dispatched within 1-3 business days. Realm Standard Courier delivery takes 3-6 business days ($4.95 standard rate). Griffin Express Courier priority delivery takes 1-3 business days transit ($14.95 expedited rate). Full doorstep tracking is provided via email and in your Guild Account portal.',
    cta: {
      label: 'Track Active Courier Orders',
      action: 'account'
    }
  },
  {
    id: 'forge-embers-rewards',
    category: 'embers',
    categoryLabel: 'Forge Embers & Credits',
    categoryIcon: '🔥',
    question: 'How do Forge Embers rewards and store credits work?',
    answer: 'Every dollar spent on merchandise earns you 1 Forge Ember point. Every 10 Forge Embers can be redeemed for $1.00 in store credit toward eligible merchandise during checkout. You also receive 100 free bonus Forge Embers upon joining our adventurer guild, plus points for sharing customer photos in our Community Artifact Gallery.',
    cta: {
      label: 'View Embers Balance & Rewards',
      action: 'account'
    }
  },
  {
    id: 'tax-and-shipping-policy',
    category: 'embers',
    categoryLabel: 'Forge Embers & Credits',
    categoryIcon: '⚖️',
    question: 'How are sales tax and shipping calculated when redeeming Forge Embers?',
    answer: 'Sales tax is calculated strictly on the original taxable merchandise amount before Forge Ember credits are applied. Forge Embers discount the merchandise subtotal directly. Taxes and shipping are non-creditable government and carrier fees and must be settled in full.'
  },
  {
    id: 'happiness-guarantee-returns',
    category: 'policy',
    categoryLabel: 'Happiness Guarantee',
    categoryIcon: '📜',
    question: 'What is your Guild Happiness Guarantee and return policy?',
    answer: 'We stand behind our blacksmithing craftsmanship with a 30-Day Guild Happiness Guarantee. If your gear arrives defective, misprinted, damaged in transit, or fits incorrectly, contact our guild master support or submit a request in your account portal. We will promptly dispatch a replacement free of charge or issue a full refund.',
    cta: {
      label: 'Guild Support & Inquiries',
      action: 'account'
    }
  },
  {
    id: 'party-vault-sizing-profiles',
    category: 'sizing',
    categoryLabel: 'Sizing & Vault',
    categoryIcon: '🛡️',
    question: 'Can I save multiple sizing profiles for my tabletop party or family?',
    answer: 'Yes! The Family & Party Sizing Vault in your Account Portal allows you to create and save individual profiles for your GM, gaming friends, partner, and kids with their preferred shirt, hoodie, and shoe sizes. When ordering gifts or matching guild sets, you can select their profile to automatically apply their exact size.',
    cta: {
      label: 'Manage Party Sizing Profiles',
      action: 'account'
    }
  }
];
