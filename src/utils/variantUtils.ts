import { ProductVariant } from '../types';

/**
 * Known size tokens and patterns for apparel, mugs, posters, and accessories
 */
const KNOWN_SIZE_TOKENS = new Set([
  'xxs', 'xs', 's', 'm', 'l', 'xl', '2xl', 'xxl', '3xl', 'xxxl', '4xl', '5xl', '6xl',
  'small', 'medium', 'large', 'x-large', 'extra large', '2x-large', '3x-large',
  'yxs', 'ys', 'ym', 'yl', 'yxl', 'youth xs', 'youth s', 'youth m', 'youth l', 'youth xl',
  '0-3m', '3-6m', '6-12m', '12-18m', '18-24m', '0-3 months', '3-6 months', '6-12 months',
  '2t', '3t', '4t', '5t', '5-6t', '6t', '2y', '3y', '4y', '5y', '6y', '5-6y',
  '11oz', '12oz', '15oz', '16oz', '20oz', '11 oz', '15 oz',
  'one size', 'os', 'standard', 'one-size'
]);

/**
 * Standard size sort priority index
 */
const SIZE_ORDER: Record<string, number> = {
  '0-3m': 1, '3-6m': 2, '6-12m': 3, '12-18m': 4, '18-24m': 5,
  '2t': 10, '3t': 11, '4t': 12, '5t': 13, '5-6t': 14, '6t': 15,
  '2y': 10, '3y': 11, '4y': 12, '5y': 13, '5-6y': 14, '6y': 15,
  'yxs': 20, 'ys': 21, 'ym': 22, 'yl': 23, 'yxl': 24,
  'youth xs': 20, 'youth s': 21, 'youth m': 22, 'youth l': 23, 'youth xl': 24,
  'xxs': 30, 'xs': 31, 's': 32, 'm': 33, 'l': 34, 'xl': 35, '2xl': 36, 'xxl': 36, '3xl': 37, 'xxxl': 37, '4xl': 38, '5xl': 39, '6xl': 40,
  'small': 32, 'medium': 33, 'large': 34, 'x-large': 35, '2x-large': 36, '3x-large': 37,
  '11oz': 50, '12oz': 51, '15oz': 52, '16oz': 53, '20oz': 54,
  'one size': 60, 'os': 60, 'standard': 61
};

/**
 * Curated color palette mapping to accurate, vibrant hex codes for UI swatches
 */
export const COLOR_HEX_MAP: Record<string, string> = {
  // Halloween / Spooky
  'midnight pumpkin': '#EA580C',
  'pumpkin orange': '#F97316',
  'spooky orange': '#FB923C',
  'shadow purple': '#7C3AED',
  'haunted violet': '#6D28D9',
  'witch purple': '#581C87',
  'obsidian black': '#18181B',
  'cauldron black': '#09090B',
  'crypt black': '#1C1917',
  'ghost white': '#F8FAFC',
  'bone white': '#F1F5F9',
  'slime green': '#84CC16',
  'toxic green': '#65A30D',

  // Thanksgiving / Autumn Harvest
  'burnt amber': '#D97706',
  'roasted oak': '#78350F',
  'harvest forest': '#166534',
  'autumn gold': '#F59E0B',
  'heather autumn': '#B45309',
  'vintage sand': '#D4B996',
  'natural sand': '#E2D9C8',
  'stoneware sand': '#D6D3D1',
  'stoneware grey': '#78716C',
  'cider cinnamon': '#9A3412',
  'harvest wheat': '#FDE68A',

  // Christmas / Winter Solstice
  'festive red': '#DC2626',
  'crimson frost': '#B91C1C',
  'holiday red': '#EF4444',
  'evergreen forest': '#15803D',
  'evergreen pine': '#166534',
  'pine green': '#14532D',
  'snow white': '#FFFFFF',
  'blizzard heather': '#CBD5E1',
  'frost blue': '#38BDF8',
  'midnight charcoal': '#27272A',
  'holiday red rim': '#DC2626',

  // Valentine / Romance
  'rose pink': '#FB7185',
  'ruby heart': '#E11D48',
  'sweetheart red': '#F43F5E',

  // Classic Standard & Printful / Printify / Gelato Apparel Colors
  'black': '#18181B',
  'black heather': '#222222',
  'vintage black': '#222222',
  'oxblood black': '#2C1D24',
  'faded black': '#2D2D2D',
  'faded coal': '#373737',
  'faded indigo': '#3A4B5C',
  'faded grey': '#7D8489',
  'faded gray': '#7D8489',
  'faded khaki': '#8D8775',
  'faded eucalyptus': '#73867B',
  'faded bone': '#DCD5C6',
  'white': '#FFFFFF',
  'vintage white': '#F5F2EB',
  'soft cream': '#FFFDD0',
  'natural': '#EFE6D5',
  'heather natural': '#E3DDD3',
  'bone': '#E3DAC9',
  'french navy': '#1B2838',
  'navy': '#1E3A8A',
  'navy blue': '#1E3A8A',
  'navy blazer': '#1D2951',
  'heather navy': '#233446',
  'heather midnight navy': '#16213E',
  'heather sport dark navy': '#1B263B',
  'dark heather blue': '#2C3E50',
  'royal blue': '#2563EB',
  'true royal': '#1B439B',
  'royal': '#1E40AF',
  'blue': '#3B82F6',
  'carolina blue': '#7BAFD4',
  'sky blue': '#87CEEB',
  'light blue': '#93C5FD',
  'heather columbia blue': '#709BC1',
  'heather blue lagoon': '#2E86AB',
  'harbor blue': '#2C5E7A',
  'light washed denim': '#788FA6',
  'steel blue': '#4682B4',
  'heather prism dusty blue': '#6E8898',
  'red': '#DC2626',
  'cardinal': '#991B1B',
  'burgundy': '#6B1D2F',
  'maroon': '#831843',
  'washed maroon': '#5C242E',
  'heather red': '#C2410C',
  'red sorbet': '#E05353',
  'dark heather': '#374151',
  'dark heather grey': '#374151',
  'dark heather gray': '#374151',
  'dark grey heather': '#3E4444',
  'dark gray heather': '#3E4444',
  'charcoal': '#374151',
  'charcoal heather': '#3E4147',
  'washed charcoal': '#363636',
  'anthracite': '#293133',
  'asphalt': '#334155',
  'carbon grey': '#43464B',
  'carbon gray': '#43464B',
  'athletic heather': '#9CA3AF',
  'sport grey': '#9CA3AF',
  'sport gray': '#9CA3AF',
  'heather gray': '#9CA3AF',
  'heather grey': '#9CA3AF',
  'graphite heather': '#4B5563',
  'heather dust': '#D5CFC9',
  'ash': '#D1D5DB',
  'silver': '#C0C0C0',
  'heather slate': '#556877',
  'heather stone': '#C4B5A5',
  'pebble': '#9E978E',
  'stargazer': '#2B4C55',
  'heather deep teal': '#19535F',
  'teal': '#0D9488',
  'agave': '#5E8276',
  'artichoke': '#8F9779',
  'sage': '#87A96B',
  'forest green': '#15803D',
  'forest': '#15803D',
  'heather forest': '#2C4736',
  'pine': '#1D3B2E',
  'military green': '#4D5B43',
  'army': '#4B5320',
  'olive': '#4D7C0F',
  'kelly': '#2E8B57',
  'kelly green': '#2E8B57',
  'khaki': '#A08F68',
  'desert dust': '#D8C3A5',
  'sand': '#D6C7A1',
  'tan': '#D2B48C',
  'cream': '#FEF3C7',
  'squire cream': '#FDF4DC',
  'latte': '#C5A059',
  'gold': '#EAB308',
  'mustard': '#E1AD01',
  'yellow': '#FACC15',
  'orange': '#F97316',
  'heather clay': '#B65D46',
  'adobe': '#BD6B4C',
  'heather brown': '#5A3825',
  'brown': '#5C4033',
  'dark chocolate': '#3D2314',
  'purple': '#9333EA',
  'berry': '#8F2D56',
  'heather mauve': '#9B6A7B',
  'dusty rose': '#DCAE96',
  'pink': '#F8B9D4',
  'light pink': '#F8B9D4',
  'cotton pink': '#F4C2C2',
  'fraiche peche': '#FFB7A5',
  'fraiche pêche': '#FFB7A5',
  'azalea': '#F472B6',
  'lavender': '#BDB0D0',
  'indigo blue': '#264653',
  // Triblends
  'charcoal-black triblend': '#2B2D2F',
  'solid black triblend': '#18181B',
  'emerald triblend': '#097969',
  'brown triblend': '#5C4033',
  'true royal triblend': '#1B439B',
  'navy triblend': '#1E293B',
  'teal triblend': '#0E7490',
  'maroon triblend': '#581825',
  'berry triblend': '#7E22CE',
  'clay triblend': '#A85A48',
  'red triblend': '#DC2626',
  'blue triblend': '#2563EB',
  'aqua triblend': '#06B6D4',
  'grey triblend': '#64748B',
  'gray triblend': '#64748B',
  'olive triblend': '#556B2F',
  'mauve triblend': '#9D7480',
  'athletic grey triblend': '#A1A1AA',
  'athletic gray triblend': '#A1A1AA',
  'white fleck triblend': '#F4F4F5',
  'fire amber': '#F59E0B',
  'mage gold': '#EAB308',
  'ranger navy': '#1E3A8A'
};

/**
 * Returns a crystal-clear high resolution URL for preview/mockup rendering
 */
export function getHighResImageUrl(url?: string): string {
  if (!url) return '';
  // Upgrade Printful low-res thumbnails to high-res previews
  if (url.includes('files.cdn.printful.com') || url.includes('printful.com')) {
    return url.replace(/_thumb\.(png|jpg|jpeg|webp)/i, '_preview.$1');
  }
  // Upgrade Unsplash dimensions for maximum crispness
  if (url.includes('images.unsplash.com')) {
    return url.replace(/w=\d+/g, 'w=1400').replace(/q=\d+/g, 'q=90');
  }
  return url;
}

/**
 * Determines if a hex color code is bright/light (needs dark text/icon on top)
 */
export function isLightHex(hex: string): boolean {
  if (!hex || hex === 'transparent') return true;
  const clean = hex.replace('#', '');
  if (clean.length < 6) return true;
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  if (isNaN(r) || isNaN(g) || isNaN(b)) return true;
  // Perceived brightness formula
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 160;
}

/**
 * Returns a hex color code for any color name, with intelligent string matching and fallback
 */
export function getColorHex(colorName?: string): string {
  if (!colorName) return '#78716C';
  const clean = colorName.trim().toLowerCase();
  
  if (COLOR_HEX_MAP[clean]) {
    return COLOR_HEX_MAP[clean];
  }

  // Partial search in map
  for (const [key, hex] of Object.entries(COLOR_HEX_MAP)) {
    if (clean.includes(key) || key.includes(clean)) {
      return hex;
    }
  }

  // If words contain common colors
  if (clean.includes('black') || clean.includes('obsidian') || clean.includes('onyx') || clean.includes('dark')) return '#18181B';
  if (clean.includes('white') || clean.includes('snow') || clean.includes('ivory')) return '#FFFFFF';
  if (clean.includes('red') || clean.includes('crimson') || clean.includes('ruby')) return '#DC2626';
  if (clean.includes('orange') || clean.includes('pumpkin') || clean.includes('amber')) return '#EA580C';
  if (clean.includes('green') || clean.includes('pine') || clean.includes('forest') || clean.includes('emerald')) return '#15803D';
  if (clean.includes('blue') || clean.includes('navy') || clean.includes('sapphire')) return '#1E3A8A';
  if (clean.includes('purple') || clean.includes('violet') || clean.includes('plum')) return '#7C3AED';
  if (clean.includes('pink') || clean.includes('rose')) return '#FB7185';
  if (clean.includes('yellow') || clean.includes('gold')) return '#F59E0B';
  if (clean.includes('gray') || clean.includes('grey') || clean.includes('heather') || clean.includes('charcoal') || clean.includes('silver')) return '#64748B';
  if (clean.includes('brown') || clean.includes('sand') || clean.includes('tan') || clean.includes('oak')) return '#78350F';

  // Fallback hash color
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = clean.charCodeAt(i) + ((hash << 5) - hash);
  }
  const c = (hash & 0x00ffffff).toString(16).toUpperCase();
  return `#${'00000'.substring(0, 6 - c.length)}${c}`;
}

/**
 * Checks whether a given string is a size descriptor
 */
export function isSizeToken(str?: string): boolean {
  if (!str) return false;
  const clean = str.trim().toLowerCase();
  if (KNOWN_SIZE_TOKENS.has(clean)) return true;
  if (/^\d+(\.\d+)?(oz|m|t|xl|x)$/i.test(clean)) return true;
  if (/^\d+\s*x\s*\d+$/i.test(clean)) return true; // dimensions like 18x24
  return false;
}

export interface ParsedVariantDetails {
  size: string;
  color: string;
  cleanName: string;
  raw: ProductVariant;
}

/**
 * Robustly parses size and color from any ProductVariant across Printful, Gelato, Printify, or custom formats.
 */
export function parseVariantDetails(variant: ProductVariant): ParsedVariantDetails {
  let size = (variant.size || '').trim();
  let color = (variant.color || '').trim();

  // If size is actually a color, or color is actually a size token, swap them
  if (isSizeToken(color) && !isSizeToken(size) && size && size.toLowerCase() !== 'default') {
    const temp = size;
    size = color;
    color = temp;
  }

  // If size or color are generic 'Default' or missing, attempt deep parse from variant name / title
  const rawName = variant.name || '';
  
  if ((!size || size.toLowerCase() === 'default' || !color || color.toLowerCase() === 'default') && rawName) {
    // Strip common product prefixes like "Unisex T-Shirt - " or "Bella + Canvas 3001 | "
    let clean = rawName;
    if (clean.includes(' - ')) {
      const parts = clean.split(' - ');
      clean = parts[parts.length - 1]; // take trailing variant segment
    }

    if (clean.includes('/')) {
      const segments = clean.split('/').map(s => s.trim()).filter(Boolean);
      if (segments.length >= 2) {
        const seg0 = segments[0];
        const seg1 = segments[1];

        if (isSizeToken(seg0)) {
          if (!size || size.toLowerCase() === 'default') size = seg0;
          if (!color || color.toLowerCase() === 'default') color = seg1;
        } else if (isSizeToken(seg1)) {
          if (!size || size.toLowerCase() === 'default') size = seg1;
          if (!color || color.toLowerCase() === 'default') color = seg0;
        } else {
          // Neither is a strict size token: assume Seg0 is Size if shorter or starts with standard letters, else Seg0 is Color
          if (seg0.length <= 4 && !color) {
            size = size || seg0;
            color = color || seg1;
          } else {
            color = color || seg0;
            size = size || seg1;
          }
        }
      } else if (segments.length === 1) {
        if (isSizeToken(segments[0])) {
          size = size || segments[0];
        } else {
          color = color || segments[0];
        }
      }
    } else if (clean.includes(',')) {
      const segments = clean.split(',').map(s => s.trim()).filter(Boolean);
      for (const seg of segments) {
        if (isSizeToken(seg)) {
          size = size || seg;
        } else if (!color) {
          color = seg;
        }
      }
    } else {
      if (isSizeToken(clean)) {
        size = size || clean;
      } else if (!color && clean.toLowerCase() !== 'default') {
        color = clean;
      }
    }
  }

  // Clean and normalize final outputs
  if (!size || size.toLowerCase() === 'default') {
    size = 'Standard';
  }
  if (!color || color.toLowerCase() === 'default') {
    color = 'Default';
  }

  // Format clean human-readable name
  let cleanName = '';
  if (color !== 'Default' && size !== 'Standard') {
    cleanName = `${color} / ${size}`;
  } else if (color !== 'Default') {
    cleanName = color;
  } else if (size !== 'Standard') {
    cleanName = size;
  } else {
    cleanName = 'Standard';
  }

  return {
    size,
    color,
    cleanName,
    raw: variant
  };
}

/**
 * Extracts distinct unique colors from a list of product variants
 */
export function getDistinctColors(variants?: ProductVariant[]): string[] {
  if (!variants || variants.length === 0) return [];
  const colorSet = new Set<string>();

  for (const v of variants) {
    const parsed = parseVariantDetails(v);
    if (parsed.color && parsed.color.toLowerCase() !== 'default') {
      colorSet.add(parsed.color);
    }
  }

  return Array.from(colorSet);
}

/**
 * Extracts distinct unique sizes from a list of product variants, optionally filtered by active color
 */
export function getDistinctSizes(variants?: ProductVariant[], selectedColor?: string): string[] {
  if (!variants || variants.length === 0) return [];

  const sizeSet = new Set<string>();

  for (const v of variants) {
    const parsed = parseVariantDetails(v);
    if (selectedColor && parsed.color !== 'Default') {
      if (parsed.color.toLowerCase() === selectedColor.toLowerCase()) {
        sizeSet.add(parsed.size);
      }
    } else {
      sizeSet.add(parsed.size);
    }
  }

  // If filtering by color yielded no sizes, fall back to all available sizes
  if (sizeSet.size === 0) {
    for (const v of variants) {
      const parsed = parseVariantDetails(v);
      sizeSet.add(parsed.size);
    }
  }

  const list = Array.from(sizeSet);

  // Sort by standard size hierarchy
  list.sort((a, b) => {
    const orderA = SIZE_ORDER[a.toLowerCase()] ?? 99;
    const orderB = SIZE_ORDER[b.toLowerCase()] ?? 99;
    if (orderA !== orderB) return orderA - orderB;
    return a.localeCompare(b);
  });

  return list;
}

/**
 * Finds the best matching variant for a specified color and size
 */
export function findMatchingVariant(
  variants: ProductVariant[] | undefined,
  selectedColor?: string,
  selectedSize?: string
): ProductVariant | undefined {
  if (!variants || variants.length === 0) return undefined;

  const parsedList = variants.map(v => ({ v, ...parseVariantDetails(v) }));

  // 1. Exact match for both color AND size
  if (selectedColor && selectedSize) {
    const exact = parsedList.find(
      p => p.color.toLowerCase() === selectedColor.toLowerCase() && 
           p.size.toLowerCase() === selectedSize.toLowerCase()
    );
    if (exact) return exact.v;
  }

  // 2. Match color + first available size
  if (selectedColor) {
    const colorMatch = parsedList.find(p => p.color.toLowerCase() === selectedColor.toLowerCase());
    if (colorMatch) return colorMatch.v;
  }

  // 3. Match size + first available color
  if (selectedSize) {
    const sizeMatch = parsedList.find(p => p.size.toLowerCase() === selectedSize.toLowerCase());
    if (sizeMatch) return sizeMatch.v;
  }

  // 4. Default to first variant
  return variants[0];
}

/**
 * Generates a full matrix of ProductVariant items given an array of colors and sizes
 */
export function generateVariantMatrix(
  colors: string[],
  sizes: string[],
  basePrice: string | number,
  baseImageUrl?: string
): ProductVariant[] {
  const cleanColors = colors.filter(c => c.trim().length > 0);
  const cleanSizes = sizes.filter(s => s.trim().length > 0);
  const priceStr = typeof basePrice === 'number' ? basePrice.toFixed(2) : String(basePrice || '27.99');

  if (cleanColors.length === 0 && cleanSizes.length === 0) {
    return [
      {
        id: `v-${Date.now()}-std`,
        name: 'Standard',
        size: 'Standard',
        color: 'Default',
        price: priceStr,
        image_url: baseImageUrl
      }
    ];
  }

  const effectiveColors = cleanColors.length > 0 ? cleanColors : ['Default'];
  const effectiveSizes = cleanSizes.length > 0 ? cleanSizes : ['Standard'];

  const results: ProductVariant[] = [];

  for (const color of effectiveColors) {
    for (const size of effectiveSizes) {
      const slugColor = color.toLowerCase().replace(/[^a-z0-9]/g, '');
      const slugSize = size.toLowerCase().replace(/[^a-z0-9]/g, '');
      const varId = `v-${Date.now()}-${slugColor}-${slugSize}-${Math.random().toString(36).substring(2, 5)}`;
      
      const displayName = color !== 'Default' && size !== 'Standard'
        ? `${color} / ${size}`
        : color !== 'Default'
          ? color
          : size;

      results.push({
        id: varId,
        name: displayName,
        size: size,
        color: color !== 'Default' ? color : undefined,
        color_code: COLOR_HEX_MAP[color.toLowerCase()] || getColorHex(color),
        price: priceStr,
        image_url: baseImageUrl
      });
    }
  }

  return results;
}
