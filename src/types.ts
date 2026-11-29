/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface PasskeyCredential {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt?: string;
}

export interface Product {
  id: number | string;
  name: string;
  thumbnail_url: string;
  price?: number | string;
  variants?: ProductVariant[];
  lastSynced?: number;
  createdAt?: string | number | any;
  created_at?: string | number;
  updatedAt?: string | number | any;
  provider?: 'printful' | 'gelato' | 'printify';
  designerId?: string;
  designerName?: string;
  designerEmail?: string;
  royaltyType?: 'percent_profit' | 'percent_revenue' | 'flat';
  royaltyRate?: number;
  baseCost?: number;
  designerNotes?: string;
  // Seasonal & Themed item support
  seasonalThemeId?: string;
  isSeasonalOnly?: boolean;
  seasonalBadge?: string;
  seasonalTagline?: string;
  // Secret & Exclusive item support
  isSecretOnly?: boolean;
  secretAccessCodes?: string[];
  secretRecipientNotes?: string;
  exclusiveOptionIdeas?: string[];
  description?: string;
  badge?: string;
  category?: string;
  originalPrice?: number | string;
  retail_price?: number | string;
  provider_base_price?: number | string;
  startingPrice?: number;
  emberBonus?: number;
  modelId?: string;
  tags?: string[];
  images?: string[];
}

export interface ProductPricingOverride {
  price?: string | number; // adjusted default retail price
  compareAtPrice?: string | number; // original MSRP / strike-through
  variantPrices?: Record<string, string | number>; // variantId -> custom price
  providerBasePrice?: string | number; // captured from Printful, Printify, or Gelato
  providerCost?: string | number; // base production cost if known
  lastVerifiedAt?: string;
  verifiedStatus?: 'verified' | 'mock' | 'unverified';
  provider?: 'printful' | 'gelato' | 'printify' | string;
  notes?: string;
  updatedAt?: string;
}

export interface PricingRuleConfig {
  globalMarkupType: 'none' | 'percent' | 'fixed';
  globalMarkupValue: number; // e.g. 25 for 25% or 5 for $5.00
  roundTo99: boolean;
  useProviderPriceByDefault?: boolean;
  providerRules?: {
    printful?: { markupType: 'none' | 'percent' | 'fixed'; markupValue: number; defaultBasePrice?: number };
    printify?: { markupType: 'none' | 'percent' | 'fixed'; markupValue: number; defaultBasePrice?: number };
    gelato?: { markupType: 'none' | 'percent' | 'fixed'; markupValue: number; defaultBasePrice?: number };
  };
  categoryDefaults?: Record<string, number>; // e.g. 'T-Shirts': 24.99, 'Hoodies': 39.99
  productOverrides: Record<string, ProductPricingOverride>;
  updatedAt?: string;
}

export interface SeasonalTheme {
  id: string;
  name: string;
  category: 'halloween' | 'thanksgiving' | 'christmas' | 'winter' | 'autumn' | 'spring' | 'summer' | 'holiday' | 'custom';
  tagline: string;
  description: string;
  bannerImageUrl: string;
  accentColor: string;
  secondaryColor?: string;
  badgeText: string;
  iconName?: string;
  discountCode?: string;
  discountPercent?: number;
  showEventPromo?: boolean;
  isActive: boolean;
  isFeatured: boolean;
  exclusiveOnly: boolean; // if true, items are secluded to the themed showcase
  startDate?: string;
  endDate?: string;
  productIds?: (string | number)[];
  standaloneProducts?: ThemedProductItem[];
  order?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ThemedVaultConfig {
  isEnabled: boolean; // Master toggle: whether Themed Vault is accessible to customers
  displayMode: 'upcoming_only' | 'all_active'; // 'upcoming_only' shows single upcoming holiday drop; 'all_active' shows all
  activeHolidayId: string; // The ID of the single active upcoming holiday (e.g. 'halloween', 'thanksgiving', 'christmas')
  showInNavbar: boolean; // Show "Themed Vault" item in header navigation
  showInCatalogBanner: boolean; // Show promotional callout in catalog
  customVaultTitle?: string;
  autoSelectNextUpcoming?: boolean;
  hideSeasonalFromMainShop?: boolean; // When true, items selected for seasonal & themed events are secluded and do not appear on the regular Shop page
  showEventPromo?: boolean; // When false, hides the Event Promo voucher box across the Themed Vault
}

export interface ThemedProductItem {
  id: string | number;
  themeId: string;
  name: string;
  subtitle?: string;
  description: string;
  price: number | string;
  originalPrice?: number | string;
  thumbnail_url: string;
  category: string; // e.g. "Tees & Tops", "Hoodies & Sweats", "Loot & Mugs", "Accessories & Loot", "Baby & Halfling"
  badge?: string;
  variants?: ProductVariant[];
  isExclusive?: boolean;
  emberBonus?: number;
  inStock?: boolean;
  holidayIcon?: string;
  provider?: 'printful' | 'gelato' | 'printify';
  printfulSyncProductId?: number | string;
  customImageUrl?: string;
  images?: string[];
  isCombination?: boolean;
  productIds?: (string | number)[];
  products?: Product[];
}

export interface RoyaltyRecord {
  id?: string;
  orderId: string;
  paymentIntentId?: string;
  productId: string | number;
  productName: string;
  quantity: number;
  unitPrice: number;
  baseCost: number;
  royaltyType: 'percent_profit' | 'percent_revenue' | 'flat';
  royaltyRate: number;
  royaltyAmount: number;
  designerId?: string | null;
  designerName: string;
  designerEmail: string;
  status: 'pending' | 'approved' | 'paid';
  payoutMethod?: string;
  payoutTxId?: string;
  payoutNotes?: string;
  payoutDate?: string;
  createdAt: any;
}

export interface DesignerAssignment {
  productId: string | number;
  productName: string;
  designerId?: string;
  designerName: string;
  designerEmail: string;
  royaltyType: 'percent_profit' | 'percent_revenue' | 'flat';
  royaltyRate: number;
  baseCost: number;
  notes?: string;
  updatedAt?: string;
}

export interface StoreCustomer {
  email: string;
  name: string;
  userId?: string;
  orderCount: number;
  totalSpent: number;
  lastOrderDate?: string;
  phone?: string;
  city?: string;
  state?: string;
}

export interface SavedDesigner {
  id?: string;
  designerId?: string;
  designerName: string;
  designerEmail: string;
  totalEarned?: number;
  unpaidBalance?: number;
  paidBalance?: number;
  totalUnitsSold?: number;
  payoutMethod?: string;
  payoutHandle?: string;
  assignedProductCount?: number;
  bio?: string;
  specialty?: string;
  defaultRoyaltyType?: 'percent_profit' | 'percent_revenue' | 'flat';
  defaultRoyaltyRate?: number;
  createdAt?: string;
}

export interface DesignPitch {
  id?: string;
  userId?: string;
  userName: string;
  userEmail: string;
  portfolioUrl?: string;
  socialHandle?: string;
  title: string;
  description: string;
  targetCategory?: string;
  proposedRoyaltyRate?: number;
  imageUrl?: string;
  status: 'submitted' | 'under_review' | 'accepted' | 'declined';
  adminFeedback?: string;
  reviewedAt?: string;
  createdAt: any;
}

export interface VariantFile {
  id: number | string;
  type: string;
  preview_url: string;
  thumbnail_url: string;
  visible?: boolean;
  filename?: string;
  [key: string]: any;
}

export interface ProductVariant {
  id: number | string;
  name: string;
  size?: string;
  color?: string;
  color_code?: string;
  price?: string;
  image_url?: string;
  files?: VariantFile[];
  provider?: 'printful' | 'gelato' | 'printify';
}

export interface CartItem extends Product {
  quantity: number;
  selectedVariant?: ProductVariant;
  customDesignChoice?: string;
  assignedHeroRole?: string;
  appliedBundleDiscount?: number;
  addedAt?: string;
}

export interface GalleryItem {
  id?: string;
  url: string;
  name: string;
  caption: string;
  altText?: string;
  userDisplayName: string;
  userPhotoURL: string;
  userId?: string;
  isUserSubmission: boolean;
  featured: boolean;
  [key: string]: any;
}

export type ForgeTheme = 'parchment' | 'dark';

export interface UserProfileSettings {
  forgeEnergyTheme?: ForgeTheme;
  theme?: ForgeTheme;
  [key: string]: any;
}

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL?: string | null;
  smileCredits?: number;
  marketingConsent?: 'none' | 'selected' | 'all';
  forgeEnergyTheme?: ForgeTheme;
  theme?: ForgeTheme;
  profileSettings?: UserProfileSettings;
  [key: string]: any;
}

export interface ReadingListItem {
  postId: string;
  title: string;
  excerpt?: string;
  coverImage?: string;
  author?: string;
  category?: string;
  date?: string;
  readTime?: string;
  savedAt: string;
}

export interface BlogDownloadAsset {
  id?: string;
  title?: string;
  description?: string;
  url: string;
  downloadUrl?: string;
  filename?: string;
  buttonText?: string;
  assetType?: 'battlemap' | 'map' | 'image' | 'handout' | 'artwork' | string;
  resolution?: string;
  fileSize?: string;
  licenseNote?: string;
  gridInfo?: string;
}

export interface BlogPost {
  id: string;
  slug?: string;
  legacySlugs?: string[];
  title: string;
  excerpt: string;
  coverImage: string;
  author: string;
  category: string;
  date: string;
  readTime: string;
  status: 'draft' | 'published' | 'scheduled';
  scheduledAt?: string;
  sections: any[];
  tags?: string[];
  likes?: number;
  likesCount?: number;
  views?: number;
  createdAt?: string;
  updatedAt?: string;
  downloadAsset?: BlogDownloadAsset;
  downloadAssets?: BlogDownloadAsset[];
  [key: string]: any;
}

export interface SecretLinkPerks {
  discountPercent?: number | null;
  freeShipping?: boolean;
  priorityForging?: boolean;
  customGift?: string | null;
}

export type SecretLinkRecipientType = 'person' | 'group' | 'general_secret';
export type SecretLinkTargetType = 'special_page' | 'exclusive_item' | 'exclusive_collection' | 'custom_view';
export type SecretLinkBannerTheme = 'obsidian_gold' | 'emerald_mystic' | 'ruby_ember' | 'royal_amethyst' | 'parchment_scroll';

export interface SecretLink {
  id: string;
  token: string;
  title: string;
  description?: string;
  recipientType: SecretLinkRecipientType;
  recipientName: string;
  recipientEmail?: string | null;
  targetType: SecretLinkTargetType;
  targetPageId?: string | null;
  targetPageSlug?: string | null;
  targetProductId?: number | string | null;
  unlockedProductIds?: (number | string)[];
  exclusiveOptionsNotes?: string | null;
  exclusivePerks?: SecretLinkPerks;
  welcomeHeadline?: string;
  welcomeMessage?: string;
  bannerTheme?: SecretLinkBannerTheme;
  passcode?: string | null;
  requirePasscode?: boolean;
  isActive: boolean;
  expiresAt?: string | null;
  maxUses?: number | null;
  useCount: number;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

declare global {
  interface ImportMetaEnv {
    readonly VITE_STRIPE_PUBLISHABLE_KEY: string;
    // more env variables...
  }

  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }
}

export type AffiliateLandingTemplate = 'hero-lore' | 'loot-showcase' | 'guild-recruit' | 'armory-gear';

export interface AffiliateProfile {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  code: string;
  commissionRate: number;
  totalClicks?: number;
  totalConversions?: number;
  totalEarnings?: number;
  unpaidBalance?: number;
  paidBalance?: number;
  payoutInfo?: string;
  status: 'active' | 'pending' | 'suspended';
  createdAt: string;
  customTrackingUrl?: string;
  targetLandingPath?: string;
  paramType?: 'ref' | 'aff';
  customUrlParams?: string;
  landingPageTemplate?: AffiliateLandingTemplate;
  landingHeadline?: string;
  landingBio?: string;
  landingMotto?: string;
  featuredProductIds?: (string | number)[];
  avatarUrl?: string;
}

export interface FormFieldConfig {
  id: string;
  label: string;
  type: 'text' | 'email' | 'phone' | 'textarea' | 'select' | 'checkbox' | 'radio' | 'file' | 'date' | 'rating';
  placeholder?: string;
  required?: boolean;
  options?: string[];
  defaultValue?: string;
  helpText?: string;
  stepIndex?: number;
  conditionalFieldId?: string;
  conditionalValue?: string;
}

export interface FormSubmission {
  id?: string;
  formId: string;
  formTitle: string;
  pageId?: string;
  data: Record<string, any>;
  status: 'new' | 'in_review' | 'replied' | 'archived';
  userUid?: string | null;
  userEmail?: string | null;
  notificationEmail?: string | null;
  assignedEmailTemplateId?: string | null;
  confirmationEmailSent?: boolean;
  submittedAt: string;
  fileAttachments?: Array<{ name: string; url: string; size?: string }>;
}

export interface PhotoModelProfile {
  id: string;
  name: string;
  pronouns?: string;
  avatarUrl: string;
  heightFeetInches: string; // e.g. "6'1\""
  heightCm?: number;        // e.g. 185
  chestInches?: number;     // e.g. 40
  waistInches?: number;     // e.g. 32
  hipsInches?: number;      // e.g. 38
  weightLbs?: number;       // e.g. 195
  buildDescription?: string;// e.g. "Athletic Build"
  categorySizes: {
    tshirts?: string;       // e.g. "L (Relaxed fit)"
    hoodies?: string;       // e.g. "XL (Oversized)"
    sweatshirts?: string;   // e.g. "L (True to size)"
    tanktops?: string;      // e.g. "M (Fitted)"
    longsleeves?: string;   // e.g. "L (True to size)"
    [category: string]: string | undefined;
  };
  matchingTags: string[];   // e.g. ["marcus", "male-model", "unisex-tee"]
  matchingImageSubstrings?: string[]; // e.g. ["model_marcus", "athletic_male"]
  manualProductIds?: (string | number)[];
  fitNotes?: string;        // e.g. "Sleeves hit mid-bicep; hem falls just below belt line"
  isActive: boolean;
  isDefault?: boolean;
  displayOrder?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface EmailBlockLink {
  id: string;
  label: string;
  url: string;
  style?: 'button' | 'link' | 'outline';
  color?: string;
}

export interface EmailBlockGalleryItem {
  id: string;
  imageUrl: string;
  title?: string;
  subtitle?: string;
  linkUrl?: string;
}

export interface EmailBlockSocialLink {
  platform: 'website' | 'instagram' | 'tiktok' | 'youtube' | 'discord' | 'twitter';
  url: string;
  label?: string;
}

export interface EmailBlock {
  id: string;
  type: 'header' | 'hero' | 'text' | 'image' | 'links' | 'button' | 'perk' | 'product' | 'gallery' | 'quote' | 'social' | 'richHtml' | 'divider' | 'footer';
  title?: string;
  content?: string;
  imageUrl?: string;
  imageAlt?: string;
  imageLinkUrl?: string;
  imageCaption?: string;
  imageWidth?: string;
  buttonText?: string;
  buttonUrl?: string;
  perkCode?: string;
  perkValue?: string | number;
  perkType?: 'embers' | 'coupon' | 'badge';
  linksList?: EmailBlockLink[];
  galleryItems?: EmailBlockGalleryItem[];
  quoteAuthor?: string;
  quoteAvatarUrl?: string;
  socialLinks?: EmailBlockSocialLink[];
  htmlSnippet?: string;
  useCustomHtml?: boolean;
  styles?: {
    backgroundColor?: string;
    textColor?: string;
    textAlign?: 'left' | 'center' | 'right';
    padding?: string;
    fontSize?: string;
    fontFamily?: string;
  };
}

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  category: 'account' | 'form' | 'order' | 'perk' | 'custom';
  editorMode: 'visual' | 'html';
  htmlContent: string;
  blocks?: EmailBlock[];
  fontFamily?: string;
  outerBackgroundColor?: string;
  cardBackgroundColor?: string;
  accentColor?: string;
  textColor?: string;
  borderColor?: string;
  borderRadius?: string;
  attachedPerk?: {
    perkType: 'embers' | 'coupon' | 'badge';
    perkValue: string | number;
    description?: string;
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface EmailTrigger {
  id: string;
  eventType: 'account_signup' | 'form_submitted' | 'order_placed' | 'perk_drop';
  formId?: string;
  templateId: string;
  isActive: boolean;
  updatedAt?: string;
}

export interface EmailLog {
  id: string;
  triggerEvent: string;
  recipientEmail: string;
  templateId: string;
  templateName?: string;
  subject: string;
  renderedHtml: string;
  perkGranted?: string;
  status: 'delivered' | 'test';
  sentAt: string;
}



