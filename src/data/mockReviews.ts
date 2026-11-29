export interface Review {
  id: string;
  productId: string;
  rating: number;
  title: string;
  comment: string;
  authorName: string;
  authorEmail?: string;
  authorUid?: string;
  createdAt: string;
  isInitial?: boolean;
  status?: 'pending' | 'approved' | 'rejected';
  safetyScore?: 'clean' | 'flagged' | 'rejected';
  safetyFlags?: string[];
  moderationNotes?: string;
  rejectReason?: string;
}

// Highly relevant, immersive reviews matching the themes of Fantasy Forge products
const THEMED_REVIEWS: Record<string, Array<{ rating: number; title: string; comment: string; authorName: string; daysAgo: number }>> = {
  dragon: [
    {
      rating: 5,
      title: "Epic Scale Detail!",
      comment: "The colors on this dragon are incredibly vibrant. The scaling looks almost three-dimensional. Wore it to our session zero and everyone immediately asked where I got it forged.",
      authorName: "Mage_Aethelgard",
      daysAgo: 2
    },
    {
      rating: 5,
      title: "Slayer of Comfort",
      comment: "Super soft material that holds up to multiple washes. The fabric is cozy but breathable, which is perfect when the DM drops a surprise ancient red dragon on the party.",
      authorName: "Valerie_Ironheart",
      daysAgo: 4
    },
    {
      rating: 4,
      title: "Incredibly Detailed Print",
      comment: "The print quality is top notch. It doesn't crack or peel. I bought the Bloomguard version and the floral accents around the dragon are beautifully rendered. Highly recommend!",
      authorName: "ElvenArcher_99",
      daysAgo: 8
    },
    {
      rating: 5,
      title: "Worthy of the Dragon's Hoard",
      comment: "This is easily my new favorite shirt. It feels like high-grade linen but with modern stretch. Feels premium and worth every single forge ember!",
      authorName: "Gimli_The_Great",
      daysAgo: 11
    },
    {
      rating: 5,
      title: "Crit Success!",
      comment: "Great fit, wonderful print, and extremely fast delivery. The sizing vault instructions helped me lock down the perfect size for my halfling-esque build.",
      authorName: "SneakyHalfling",
      daysAgo: 15
    },
    {
      rating: 5,
      title: "Stunning Artwork",
      comment: "Often fantasy merch can look cheap, but this design is gorgeous and highly professional. Wearing this gives me a +2 to charisma, no doubt.",
      authorName: "Bard_Symphonia",
      daysAgo: 20
    },
    {
      rating: 4,
      title: "Great Tee",
      comment: "Really happy with the weight of the fabric. Fits snug around the chest and looser around the waist. Perfect casual wear for TTRPG night.",
      authorName: "DorkKnight",
      daysAgo: 24
    }
  ],
  clockwork: [
    {
      rating: 5,
      title: "A Masterpiece of Gear & Cogs",
      comment: "The steampunk cartography design is breathtaking. Every little line of the compass and gears is printed with laser-like precision. It looks like an authentic airship blueprint!",
      authorName: "ClockworkCaleb",
      daysAgo: 1
    },
    {
      rating: 5,
      title: "Outstanding Quality!",
      comment: "Excellent oversized drape. Thick, premium cotton that feels heavy but stays cool. Fits the modern aesthetic while keeping that vintage explorer vibe.",
      authorName: "Tinkerer_Tess",
      daysAgo: 3
    },
    {
      rating: 4,
      title: "Incredibly Unique",
      comment: "Received so many compliments on the long sleeve version! The gears down the sleeves are such a cool touch. Perfect for chilly evenings in the workshop.",
      authorName: "AirshipCaptain",
      daysAgo: 5
    },
    {
      rating: 5,
      title: "No Fault in these Cogs",
      comment: "An absolute home run of a design. The copper and brass tones in the print look incredibly realistic. Fits true to size, but buy one size up if you want that cozy oversized tavern feel.",
      authorName: "SteamScribe",
      daysAgo: 9
    },
    {
      rating: 5,
      title: "The Cartographer Approves",
      comment: "As a map lover, this was an instant purchase. I was skeptical about the screen print, but it is super soft and doesn't feel like a heavy plastic sticker. Masterful forging!",
      authorName: "GuildCartographer",
      daysAgo: 12
    },
    {
      rating: 5,
      title: "Brilliant Artistry",
      comment: "Superb linework. Shows off my love for fantasy RPGs without being overly loud. Classy and extremely comfortable for long drawing sessions.",
      authorName: "SketchyWizard",
      daysAgo: 18
    },
    {
      rating: 4,
      title: "Very Impressed",
      comment: "Fits perfect and holds up nicely. The fabric feels premium-grade, not like cheap promotional tees. Definitely returning to the forge for more.",
      authorName: "Gearhead_Garrison",
      daysAgo: 22
    }
  ],
  dungeon: [
    {
      rating: 5,
      title: "The Ultimate DM Armor",
      comment: "When I put this on, my players immediately sit up straighter and stop questioning my house rules. The 'You Can Certainly Try' print is legendary. Extremely comfortable.",
      authorName: "DM_Matt",
      daysAgo: 1
    },
    {
      rating: 5,
      title: "Incredibly Snarky & Comfortable",
      comment: "The quote is perfect. Every DM knows the sheer panic and thrill of saying 'You can certainly try.' The shirt itself is thick, cozy, and perfectly styled. A tabletop classic.",
      authorName: "Dice_Hoarder_Dan",
      daysAgo: 3
    },
    {
      rating: 5,
      title: "Cozy Lore Master Hoodie",
      comment: "This hoodie is warm enough for cold tavern nights and soft enough to sleep in. The print on the back is stunningly detailed. It has earned a permanent slot in my inventory.",
      authorName: "Scribe_Alyn",
      daysAgo: 6
    },
    {
      rating: 4,
      title: "My Players Flee in Terror",
      comment: "Great quality print. The lettering is bold and easy to read. Fits nicely and didn't shrink in the dryer. Makes a fantastic gift for any dungeon master.",
      authorName: "Crit_Miss_Chris",
      daysAgo: 10
    },
    {
      rating: 5,
      title: "100% Cotton, 100% Power",
      comment: "Super premium organic cotton feels amazing. You can feel the craftsmanship in every seam. Gives me a major charisma and wisdom buff when behind the screen.",
      authorName: "Dungeon_Maestro",
      daysAgo: 14
    },
    {
      rating: 5,
      title: "Outstanding Lore Keeper Gear",
      comment: "I live in this hoodie now. It has a generous hood size (perfect for hiding my wizard eyes) and spacious pockets for holding extra dice bags.",
      authorName: "GreyMage",
      daysAgo: 19
    },
    {
      rating: 5,
      title: "Perfect Table Wear",
      comment: "Excellent fit, super soft, and instantly iconic. Got high praise from my party members right before I rolled a natural 20 against them.",
      authorName: "Merciless_DM",
      daysAgo: 25
    }
  ],
  initiative: [
    {
      rating: 5,
      title: "Rolled a Natural 20 on Comfort",
      comment: "This hoodie is insanely soft. The 'Roll for Initiative' graphic is beautiful and sharp. Fits perfectly and keeps me cozy during our long 8-hour sessions.",
      authorName: "Crit_Hit_Holly",
      daysAgo: 2
    },
    {
      rating: 5,
      title: "Superior Tri-Blend Quality",
      comment: "The tri-blend fabric is lightweight, stretchy, and feels like a second skin. Excellent for gaming table setup, snack fetching, and enthusiastic dice rolling.",
      authorName: "Rogue_Silverhand",
      daysAgo: 4
    },
    {
      rating: 4,
      title: "Kids Love It!",
      comment: "Bought the youth version for my 10-year-old squire. He wears it to school every week and says it makes him run faster. Extremely durable construction.",
      authorName: "RPG_Dad_86",
      daysAgo: 7
    },
    {
      rating: 5,
      title: "Table-Ready Apparel",
      comment: "Fantastic fit, true to size, and beautiful screen printing. The graphics don't fade in the wash. Highly recommend for any seasoned adventurer.",
      authorName: "Paladin_Arthur",
      daysAgo: 11
    },
    {
      rating: 5,
      title: "Coziest Garb in the Realm",
      comment: "Excellent warmth and stylish fit. The sleeve prints are dynamic and eye-catching. This is how you roll initiative in maximum style.",
      authorName: "Sorcerer_Seth",
      daysAgo: 15
    },
    {
      rating: 4,
      title: "Exceptional Gaming Tee",
      comment: "Very breathable and soft. The blend feels expensive. Definitely premium gaming apparel that looks subtle enough for everyday grocery run wizardry.",
      authorName: "TabletopTycoon",
      daysAgo: 21
    },
    {
      rating: 5,
      title: "A Heroic Purchase",
      comment: "If you love D&D, you need this in your wardrobe. Outstanding service and speedy shipping. The Forge Embers loyalty reward is a fantastic bonus!",
      authorName: "Pathfinder_Pete",
      daysAgo: 26
    }
  ],
  loot: [
    {
      rating: 5,
      title: "Perfect Outfit for my Tiny Halfling!",
      comment: "Bought the 'Just Here for the Loot' bodysuit for my newborn. The material is incredibly soft and safe on sensitive skin. Best squire outfit ever!",
      authorName: "Newborn_Druid",
      daysAgo: 1
    },
    {
      rating: 5,
      title: "Sovereign Squire Garb",
      comment: "Absolutely hilarious and adorable! Fits our toddler beautifully. She loves the bright red dragon design and points at it saying 'Rawr!' constantly. High-quality print.",
      authorName: "DragonMama",
      daysAgo: 3
    },
    {
      rating: 5,
      title: "Extremely Soft for Tender Squires",
      comment: "Excellent thick cotton that stretches comfortably as they crawl. The red dragon graphic is super detailed. Will definitely buy the next size up when he levels up!",
      authorName: "Paladin_Parent",
      daysAgo: 6
    },
    {
      rating: 4,
      title: "Loot Hoarder Approved",
      comment: "Very durable snap buttons. Holds up to heavy crawling, toddler tantrums, and diaper explosions (the ultimate hazard). Adorable design!",
      authorName: "MageMimi",
      daysAgo: 9
    },
    {
      rating: 5,
      title: "Gold-Tier Quality",
      comment: "My toddler refused to take this off for two days. The print is soft, not stiff or sticky. Very high quality ink and robust stitching.",
      authorName: "GuildParent_101",
      daysAgo: 13
    },
    {
      rating: 5,
      title: "Super Cute & Giftable",
      comment: "Got this for a fellow player's baby shower and it was the star of the night! Everyone loved the 'Loot' gag. Highly recommended gift for gamers.",
      authorName: "Cleric_Of_Cuteness",
      daysAgo: 17
    },
    {
      rating: 5,
      title: "Awesome Kid Armor",
      comment: "Looks amazing, fits great, and washes easily. Doesn't shrink or fade. Best gear for a toddler ready to raid the kitchen cookie hoard.",
      authorName: "CookieRogue",
      daysAgo: 23
    }
  ],
  mug: [
    {
      rating: 5,
      title: "Holds Dwarven Mead and Coffee Alike!",
      comment: "This mug is incredibly thick and hefty. Feels like an actual stoneware chalice forged in the deep mines of Moria. Dishwasher and microwave safe too!",
      authorName: "Dwarven_Smith",
      daysAgo: 2
    },
    {
      rating: 5,
      title: "The Heart of the Tavern",
      comment: "Absolutely beautiful grey stoneware glaze. It has a great grip and retains heat beautifully. Keeping my coffee piping hot during long 4 AM lore writing sessions.",
      authorName: "Scribe_Eldritch",
      daysAgo: 4
    },
    {
      rating: 4,
      title: "Robust Table Artifact",
      comment: "A proper sturdy tankard! Doesn't tip over easily (crucial when you are waving your hands explaining combat coordinates). Looks perfect next to my leather grimoire.",
      authorName: "Wizard_Garlon",
      daysAgo: 8
    },
    {
      rating: 5,
      title: "Outstanding Craftsmanship",
      comment: "It is thick, durable, and has that perfect artisan handmade look. The emblem of the forge is beautifully embedded. A proud addition to my desk.",
      authorName: "Master_Artisan",
      daysAgo: 11
    },
    {
      rating: 5,
      title: "Tavern Mug Perfection",
      comment: "Excellent volume, perfect handle shape that actually fits adult hands, and looks amazing. Highly recommend drinking cider, tea, or health potions from this.",
      authorName: "TavernMaster_Bill",
      daysAgo: 16
    },
    {
      rating: 5,
      title: "Indestructible!",
      comment: "Dropped it on my wooden floor and it didn't even chip! Dwarven forge quality is real. Holds my tea securely and looks incredibly badass.",
      authorName: "IronClad_Fighter",
      daysAgo: 22
    }
  ],
  generic: [
    {
      rating: 5,
      title: "Top-Tier Guild Apparel",
      comment: "Excellent quality garment from Fantasy Forge. The sewing is clean, the print is solid and bright, and the shipping was incredibly prompt.",
      authorName: "Guild_Vanguard",
      daysAgo: 2
    },
    {
      rating: 5,
      title: "Truly Premium Gear",
      comment: "Feels like high-quality boutique clothing rather than cheap mass-produced merch. Sizing is spot on and the comfort level is unmatched.",
      authorName: "LoreSeeker",
      daysAgo: 5
    },
    {
      rating: 4,
      title: "Highly Satisfied Adventurer",
      comment: "Very cool design, fits nicely, and the support team is outstanding. They answered my sizing queries within minutes. Will definitely forge more gear here.",
      authorName: "Ranger_Robin",
      daysAgo: 9
    },
    {
      rating: 5,
      title: "Exceeded My Expectations",
      comment: "The garment arrived beautifully folded with a custom lore insert. Attention to detail is amazing. This shop truly respects the fantasy community.",
      authorName: "QuestGiver",
      daysAgo: 13
    },
    {
      rating: 5,
      title: "Instant Buff to Comfort",
      comment: "Fits like a glove and feels incredibly soft. The organic material makes a noticeable difference. 10/10 will buy from the next forging run.",
      authorName: "Paladin_Faithful",
      daysAgo: 19
    },
    {
      rating: 4,
      title: "Great Gift Idea",
      comment: "Bought this for my party's Cleric and she was thrilled. Perfect styling and very cozy. Highly recommend this forge to any adventuring party.",
      authorName: "PartyHealer",
      daysAgo: 24
    }
  ]
};

// Generates between 5 and 15 highly custom reviews for any product deterministically
export function getInitialReviews(productId: string | number, productName?: string): Review[] {
  const nameLower = (productName || '').toLowerCase();
  let themeKeys = ["generic"];
  
  if (nameLower.includes("dragon") || nameLower.includes("bloomguard") || nameLower.includes("d20")) {
    themeKeys = ["dragon", "generic"];
  } else if (nameLower.includes("clockwork") || nameLower.includes("cartographer") || nameLower.includes("steampunk")) {
    themeKeys = ["clockwork", "generic"];
  } else if (nameLower.includes("dungeon") || nameLower.includes("lore") || nameLower.includes("try")) {
    themeKeys = ["dungeon", "generic"];
  } else if (nameLower.includes("initiative")) {
    themeKeys = ["initiative", "generic"];
  } else if (nameLower.includes("loot")) {
    themeKeys = ["loot", "generic"];
  } else if (nameLower.includes("mug") || nameLower.includes("tavern")) {
    themeKeys = ["mug", "generic"];
  }

  // Flatten templates from identified themes
  const templates = themeKeys.flatMap(k => THEMED_REVIEWS[k] || []);
  
  // Deterministic seed based on product ID to make sure we always generate the same reviews for the same product
  const idStr = String(productId);
  let seed = 0;
  for (let i = 0; i < idStr.length; i++) {
    seed += idStr.charCodeAt(i);
  }

  // Select between 6 and 12 reviews deterministically
  const count = 6 + (seed % 7); // 6 to 12 reviews
  const selected: Review[] = [];
  const usedIndices = new Set<number>();

  for (let i = 0; i < count; i++) {
    // Pick template
    const tIdx = (seed + i * 17) % templates.length;
    let fallbackIdx = tIdx;
    while (usedIndices.has(fallbackIdx)) {
      fallbackIdx = (fallbackIdx + 1) % templates.length;
      if (fallbackIdx === tIdx) break; // prevent infinite loop
    }
    usedIndices.add(fallbackIdx);
    const temp = templates[fallbackIdx];

    // Compute deterministic date
    const date = new Date();
    date.setDate(date.getDate() - temp.daysAgo - (seed % 3));

    selected.push({
      id: `initial_${idStr}_${i}`,
      productId: idStr,
      rating: temp.rating,
      title: temp.title,
      comment: temp.comment,
      authorName: temp.authorName,
      createdAt: date.toISOString(),
      isInitial: true
    });
  }

  // Sort reviews by date descending
  return selected.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}
