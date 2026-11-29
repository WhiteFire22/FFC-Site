export interface PageLayout {
  id: string;
  name: string;
  sections: any[];
  isCustom?: boolean;
  isHidden?: boolean;
  isLandingPage?: boolean;
  slug?: string;
  metaTitle?: string;
  metaDescription?: string;
  hideNavbar?: boolean;
  hideFooter?: boolean;
  isSecret?: boolean;
  secretAccessCode?: string;
  // Launch Page & Early Access Gate fields
  isLaunchPage?: boolean;
  earlyAccessEnabled?: boolean;
  earlyAccessRewardEmbers?: number;
  launchDate?: string;
  launchExpirationEnabled?: boolean;
  launchExpiresAt?: string;
  earlyAccessHeadline?: string;
  earlyAccessSubtitle?: string;
  partnerBadge?: string;
}

export const DEFAULT_PAGES: PageLayout[] = [
  {
    id: 'home',
    name: 'Home Page',
    sections: [
      {
        id: 'home-hero',
        type: 'hero',
        layoutStyle: 'carousel-fullbleed',
        title: "You didn't outgrow the hobby. You outgrew the merch.",
        subtitle: "Original fantasy art on tees and hoodies, in your choice of fit, with youth sizes for the next generation of players. Designed by a DM who wears and washes every piece.",
        buttonText: 'Shop Party Packs',
        buttonLink: 'party-kit',
        imageUrl: '/uploads/Person_wearing_necromaners_dice_club.jpg',
        imageUrls: [
          '/uploads/Person_wearing_necromaners_dice_club.jpg',
          'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=1400&auto=format&fit=crop&q=80'
        ],
        backgroundColor: '#FAF8F5',
        textColor: '#1C1917',
        cycleInterval: 8000
      },
      {
        id: 'home-bento',
        type: 'bento',
        title: 'Why Guilds Choose the Forge',
        subtitle: 'Crafting premium custom-printed gears directly using masterwork blacksmith forging.',
        columns: [
          { title: "Dungeon Durable", subtitle: "Using high-grade thick textiles designed to withstand wild monster crawls.", icon: "🛡️", bg: "#D97706" },
          { title: "Party Sizing", subtitle: "Easily register and select sizes for full adventurer parties from newborn halflings to giants.", icon: "🧙‍♂️", bg: "#DC2626" },
          { title: "Fast Teleport Delivery", subtitle: "Ethically custom printed, packed, and delivered worldwide in record time.", icon: "⚡", bg: "#059669" }
        ]
      },
      {
        id: 'home-catalog',
        type: 'catalog',
        title: 'Guild Armory Favorites',
        subtitle: 'Guild certified and dungeon ready. See our top trending custom equipment drops.'
      },
      {
        id: 'home-gallery',
        type: 'gallery',
        title: 'Legendary Artifact Gallery',
        subtitle: 'See how heroes across the realm style their customs. Share yours to get 20 gold credits!'
      }
    ]
  },
  {
    id: 'story',
    name: 'Our Story',
    sections: [
      {
        id: 'story-text',
        type: 'text',
        title: 'Our Legendary Forge Journey',
        subtitle: 'How a humble anvil of ideas grew into a world-renowned armory.',
        content: 'Fantasy Forge Creations was founded in 2024 by campaign veterans who wanted high-quality gear for dungeon crawls and tavern meets. Today, we equip thousands of parties with custom-crafted, durable armor and relics.'
      }
    ]
  },
  {
    id: 'catalog',
    name: 'Shop Page',
    sections: [
      {
        id: 'shop-hero',
        type: 'hero',
        title: 'Browse Our Full Shop',
        subtitle: 'Cozy, high-quality styles for newborns, toddlers, parents, and friends.',
        buttonText: '',
        buttonLink: '',
        imageUrl: 'https://images.unsplash.com/photo-1515488042361-404e9250afef?w=1200&auto=format&fit=crop&q=80',
        backgroundColor: '#FAF8F0',
        textColor: '#254152'
      },
      {
        id: 'shop-catalog',
        type: 'catalog',
        title: 'All Playground Apparel',
        subtitle: 'Ethically spun and safely printed on demand.'
      }
    ]
  },
  {
    id: 'gallery',
    name: 'Gallery Page',
    sections: [
      {
        id: 'gallery-hero',
        type: 'hero',
        title: 'The Mythic Artifact Gallery',
        subtitle: 'Share snapshots of your custom-forged apparel, heroic gear, and campaign builds to claim 20 Forge Embers!',
        buttonText: 'Submit Guild Artifact',
        buttonLink: 'upload',
        imageUrl: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?w=1200&auto=format&fit=crop&q=80',
        backgroundColor: '#1C1917',
        textColor: '#F5EFE6'
      },
      {
        id: 'gallery-grid',
        type: 'gallery',
        title: 'Explore Guild Artifacts',
        subtitle: 'Submit snapshots of your forged armor and gear to claim 20 Forge Embers!'
      }
    ]
  },
  {
    id: 'terms',
    name: 'Terms of Service',
    isHidden: true,
    sections: [
      {
        id: 'terms-text',
        type: 'text',
        title: 'Terms of Service',
        subtitle: 'Please review our guild standards and guidelines.',
        content: 'Welcome to Fantasy Forge Creations. By browsing or purchasing from our shop, you agree to treat adventurers with respect, use premium guild-safe fabrics, and enjoy custom orders responsibly. All orders are ethically custom forged and shipped on demand with masterwork care.'
      }
    ]
  },
  {
    id: 'privacy',
    name: 'Privacy Policy',
    isHidden: true,
    sections: [
      {
        id: 'privacy-text',
        type: 'text',
        title: 'Privacy Policy & Forge Ethics',
        subtitle: 'Your adventurer guild privacy and safety are our highest priorities.',
        content: 'We only collect essential hero details necessary to customize and ship your matching custom gear safely. We will never sell, rent, or distribute your email or campaign coordinates to third parties. We comply strictly with all adventurer confidentiality treaties.'
      }
    ]
  },
  {
    id: 'blog',
    name: 'Blog Page',
    isHidden: true,
    sections: [
      {
        id: 'blog-feed',
        type: 'blogs',
        title: 'Featured Blog Posts',
        subtitle: 'Secrets of custom blacksmith printing, magical fabric enchantments, and survival guides written directly by legendary quest veterans.'
      }
    ]
  },
  {
    id: 'contact',
    name: 'Contact Guild Support',
    slug: 'contact',
    metaTitle: 'Contact Guild Support | Fantasy Forge Creations',
    metaDescription: 'Have questions about your tabletop apparel order or custom guild gear? Contact Fantasy Forge Creations support. We respond within 24 hours Monday through Friday.',
    sections: [
      {
        id: 'contact-hero',
        type: 'hero',
        title: 'Contact Fantasy Forge Creations Support',
        subtitle: 'Questions about your order, sizing, or custom guild gear? Our forge masters respond within 24 hours Monday through Friday.',
        imageUrl: 'https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=1200&auto=format&fit=crop&q=80',
        backgroundColor: '#1E1B18',
        textColor: '#FFFFFF'
      },
      {
        id: 'contact-text',
        type: 'text',
        title: 'Customer Service & Support Channels',
        subtitle: 'Direct channels to reach our support team',
        content: `### How to Reach Guild Support

* **Email Support:** support@fantasyforge.pro
* **Customer Hotline:** 1-800-555-FORGE (+1-800-555-3674)
* **Expected Response Time:** Under 24 hours on business days (Monday – Friday).

### Business & Support Hours

* **Monday – Friday:** 9:00 AM – 6:00 PM EST
* **Saturday – Sunday:** Closed for campaign sessions
* **Direct-to-Garment Production:** Orders process within 1–3 business days. Live courier tracking dispatched via email on all shipped packages.

### Frequent Inquiries

* **Sizing Advice:** Unisex Adult (XS–5XL), Youth, Toddler (2T–5T), and Infant bodysuits.
* **30-Day Guild Warranty:** Hassle-free returns and exchanges within 30 days of delivery.
* **Custom & Wholesale:** Custom party kits and retail bulk orders available.`
      }
    ]
  },
  {
    id: 'exclusive-launch',
    name: 'Guild Founder Launch & Early Access',
    slug: 'exclusive-launch',
    isLandingPage: true,
    isLaunchPage: true,
    earlyAccessEnabled: true,
    earlyAccessRewardEmbers: 50,
    launchDate: '2026-11-25T18:00:00Z',
    partnerBadge: 'Exclusive Guild Founder Release',
    earlyAccessHeadline: 'Unlock Early Access: The Limited Guild Founder Collection',
    earlyAccessSubtitle: 'Enter your email below to unlock the limited launch collection before the general public, plus claim an instant one-time reward of $5.00 Store Credit ($5 off your order) automatically.',
    metaTitle: 'Guild Founder Launch & Early Access | Fantasy Forge Creations',
    metaDescription: 'Exclusive early access launch. Claim $5.00 instant store credit and explore limited-run custom tabletop gaming apparel and artifacts.',
    sections: [
      {
        id: 'cap-hero',
        type: 'hero',
        title: "Fantasy Forge Founder's Run",
        subtitle: 'Engineered for legendary adventurers. Premium heavyweight medieval apparel and dice-tower armor handcrafted for master players.',
        buttonText: 'Equip Founder Gear',
        buttonLink: 'catalog',
        imageUrl: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1200&auto=format&fit=crop&q=80',
        backgroundColor: '#141210',
        textColor: '#FAF8F5'
      },
      {
        id: 'cap-bento',
        type: 'bento',
        title: 'The 3 Pillars of the Founder Launch',
        subtitle: 'Every piece in this limited run is manufactured to heirloom-grade tabletop battle standards.',
        columns: [
          {
            title: "Founder-Grade Cotton",
            subtitle: "320 GSM combed battle-tested ring-spun cotton with reinforced collar and sleeves. Built to endure 100+ dungeon campaigns without fading.",
            icon: "👑",
            bg: "#B45309"
          },
          {
            title: "Teleport Dispatch",
            subtitle: "First-run priority courier shipping across the entire realm with live parcel tracking directly to your fortress.",
            icon: "⚡",
            bg: "#047857"
          },
          {
            title: "$5.00 Credit & VIP Code",
            subtitle: "Your early access registration credited an instant $5.00 store credit (50 Forge Embers) to your account! (10 Embers = $1.00 credit). Plus use checkout code FOUNDER50 for 15% off bundles.",
            icon: "🔥",
            bg: "#9333EA"
          }
        ]
      },
      {
        id: 'cap-catalog',
        type: 'catalog',
        title: 'Founder Edition Artifacts',
        subtitle: 'Limited batch releases reserved for early access VIPs. Secure yours before public release.'
      },
      {
        id: 'cap-story',
        type: 'text',
        title: 'The Vision Behind the Guild Founder Launch',
        subtitle: 'Crafting the definitive tabletop gaming brand for entrepreneurs, masters, and players.',
        content: `### The Vision Behind the Launch

When we set out to create the **Founder's Edition**, our goal was simple: prove that physical e-commerce brands in tabletop gaming can deliver luxury-grade, custom-forged apparel that rivals top streetwear brands.

Our master artisans audited every step of our workshop supply chain:
- **Zero Shrinkage:** Pre-washed combed ring-spun cotton that stays soft and true to size wash after wash.
- **Direct-to-Garment Precision:** Micro-detail enchanted ink that won't crack, peel, or stiffen on the fabric.
- **Audience-First Loyalty:** Every early access subscriber gets a **$5.00 Store Credit (50 Forge Embers)** deposited directly into their wallet to thank you for backing our vision. *(Loyalty Embers rule: Every 10 Forge Embers = $1.00 USD store credit at checkout).*

Thank you for being part of this milestone founder launch!`
      },
      {
        id: 'cap-testimonials',
        type: 'testimonials',
        title: 'Founder Circle Testimonials',
        subtitle: 'Early reviews from Dungeon Masters, and guild leaders.',
        reviews: [
          {
            author: "Marcus Vance, Tabletop Founder",
            quote: "The quality of this hoodie blew my party away. The exclusive launch formula in action—superb attention to detail and instant delivery.",
            rating: 5
          },
          {
            author: "Elena Rostova, Campaign Streamer",
            quote: "The $5.00 store credit bonus made ordering a no-brainer. The print vibrancy on the dragon crest is phenomenal.",
            rating: 5
          }
        ]
      },
      {
        id: 'cap-faq',
        type: 'faq',
        title: 'Launch & Early Access FAQ',
        subtitle: 'Everything you need to know about early access orders, $5.00 store credit rewards, and courier fulfillment.',
        faqs: [
          {
            q: "How does my $5.00 Store Credit reward work?",
            a: "When you entered your email to unlock early access, an instant $5.00 store credit (50 Forge Embers) was automatically reserved for your email. Our loyalty rewards work simply: Every 10 Forge Embers = $1.00 USD credit. If you are signed in, they are immediately visible in your Forge wallet and apply at checkout to discount any merchandise!"
          },
          {
            q: "When does the general public get access?",
            a: "Public launch occurs in 5 days. As an Early Access VIP, you have exclusive privilege to browse and purchase today before the limited batch sells out."
          },
          {
            q: "What is the return and exchange policy?",
            a: "We back every custom forged garment with our 30-day Guild Warranty. If sizing isn't 100% perfect for your character build, we replace it hassle-free."
          }
        ]
      }
    ]
  }
];
