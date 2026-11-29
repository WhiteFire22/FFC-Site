import { Product, ProductVariant } from '../types';

export interface FabricStyle {
  productId: number | string;
  productName: string;
  styleName: string; // e.g. "Classic Tee", "Cozy Hoodie"
  fabricDescription: string; // e.g. "Premium 100% Soft-Spun Cotton", "Cozy Cotton/Poly Blend"
  thumbnailUrl: string;
  variants: ProductVariant[];
}

export interface GroupedProduct {
  id: number | string; // Use the ID of the primary/first product in the group
  name: string; // The base design name, e.g. "Playful Dino"
  thumbnail_url: string;
  fabrics: FabricStyle[];
  originalProducts: Product[]; // Keep reference to original products for other calculations
  
  // Compatibility helpers for Catalog UI
  primaryProductId: number | string;
  baseName: string;
  thumbnailUrl: string;
  products: Product[];
  availableGarments: string[];
  startingPrice: number;
}

// Words to strip out when finding the base design name
const STRIP_WORDS = [
  'tee', 't-shirt', 'tshirt', 'shirt', 'hoodie', 'sweatshirt', 'sweater',
  'cap', 'hat', 'tote', 'bag', 'mug', 'cup', 'onesie', 'bodysuit',
  'baby', 'kids', 'youth', 'toddler', 'newborn',
  'classic', 'premium', 'organic', 'tri-blend', 'cotton', 'polyester', 'performance', 'athletic'
];

/**
 * Returns the base design name of a product by stripping out garment type and fabric descriptor words.
 */
export function getBaseDesignName(name?: string): string {
  if (!name) return 'Adventure Apparel';
  let cleaned = name.trim();
  
  // Keep stripping words from the end of the string
  let changed = true;
  while (changed) {
    changed = false;
    const words = cleaned.split(/\s+/);
    if (words.length <= 1) break;
    
    const lastWord = (words[words.length - 1] || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (STRIP_WORDS.includes(lastWord)) {
      words.pop();
      cleaned = words.join(' ');
      changed = true;
    }
  }
  
  // If we ended up stripping too much, fall back to the original name
  if (cleaned.trim().length < 3) {
    return name;
  }
  
  return cleaned.trim();
}

/**
 * Infers the premium fabric description and custom style name based on the original product's name.
 */
export function inferFabricAndStyle(productName?: string): { styleName: string; fabricDescription: string } {
  const nameLower = (productName || '').toLowerCase();
  
  // Default values
  let styleName = 'Classic Tee';
  let fabricDescription = 'Premium 100% Soft-Spun Cotton';

  if (nameLower.includes('hoodie') || nameLower.includes('sweatshirt') || nameLower.includes('sweater')) {
    styleName = nameLower.includes('hoodie') ? 'Cozy Hoodie' : 'Premium Sweater';
    fabricDescription = 'Cozy Cotton/Poly Blend (80% Cotton / 20% Polyester)';
  } else if (nameLower.includes('tri-blend') || nameLower.includes('heather')) {
    styleName = 'Premium Tri-Blend Tee';
    fabricDescription = 'Ultra-Soft Tri-Blend (50% Polyester / 25% Cotton / 25% Rayon)';
  } else if (nameLower.includes('performance') || nameLower.includes('athletic') || nameLower.includes('polyester')) {
    styleName = 'Athletic Performance Tee';
    fabricDescription = '100% Moisture-Wicking Recycled Polyester';
  } else if (nameLower.includes('onesie') || nameLower.includes('baby') || nameLower.includes('bodysuit')) {
    styleName = 'Infant Bodysuit';
    fabricDescription = '100% Organic Ring-Spun Cotton Interlock';
  } else if (nameLower.includes('tote') || nameLower.includes('bag')) {
    styleName = 'Canvas Tote Bag';
    fabricDescription = '100% Heavyweight Natural Cotton Canvas';
  } else if (nameLower.includes('mug') || nameLower.includes('cup')) {
    styleName = 'Ceramic Coffee Mug';
    fabricDescription = 'Durable Ceramic Stoneware (Dishwasher & Microwave Safe)';
  } else if (nameLower.includes('cap') || nameLower.includes('hat')) {
    styleName = 'Vintage Snapback Cap';
    fabricDescription = '100% Brushed Cotton Twill';
  } else if (nameLower.includes('long sleeve') || nameLower.includes('longsleeve')) {
    styleName = 'Premium Long Sleeve';
    fabricDescription = '100% Ring-Spun combed Cotton';
  } else {
    // If it's a general shirt/tee
    if (nameLower.includes('t-shirt') || nameLower.includes('tshirt') || nameLower.includes('tee') || nameLower.includes('shirt')) {
      styleName = 'Classic T-Shirt';
      fabricDescription = 'Premium 100% Combed Ring-Spun Cotton';
    } else {
      // General fallback
      styleName = 'Default Edition';
      fabricDescription = 'Premium Quality Garment';
    }
  }

  return { styleName, fabricDescription };
}

/**
 * Groups raw products list by design base name to create Combined listings with Fabric choices.
 */
export function groupProductsByDesign(products: Product[]): GroupedProduct[] {
  const groupsMap = new Map<string, Product[]>();
  
  products.forEach(p => {
    const designName = getBaseDesignName(p.name);
    if (!groupsMap.has(designName)) {
      groupsMap.set(designName, []);
    }
    groupsMap.get(designName)!.push(p);
  });
  
  const groupedProducts: GroupedProduct[] = [];
  
  groupsMap.forEach((subProducts, designName) => {
    // Determine the primary product of the group (often the shirt, or just the first one)
    const primaryProduct = subProducts.find(p => {
      const name = (p?.name || '').toLowerCase();
      return name.includes('tee') || name.includes('shirt');
    }) || subProducts[0];
    
    const fabrics: FabricStyle[] = subProducts.map(sp => {
      const { styleName, fabricDescription } = inferFabricAndStyle(sp.name);
      return {
        productId: sp.id,
        productName: sp.name,
        styleName,
        fabricDescription,
        thumbnailUrl: sp.thumbnail_url,
        variants: sp.variants || []
      };
    });

    groupedProducts.push({
      id: primaryProduct.id,
      name: designName,
      thumbnail_url: primaryProduct.thumbnail_url,
      fabrics,
      originalProducts: subProducts,
      // Compatibility helpers for Catalog UI
      primaryProductId: primaryProduct.id,
      baseName: designName,
      thumbnailUrl: primaryProduct.thumbnail_url,
      products: subProducts,
      availableGarments: Array.from(new Set(fabrics.map(f => f.styleName))),
      startingPrice: Math.min(
        ...subProducts.flatMap(sp => 
          (sp.variants || []).map(v => Number(v.price)).filter(pr => !isNaN(pr) && pr > 0)
        ),
        24.99 // default starting price if no variants have a valid price
      )
    });
  });
  
  return groupedProducts;
}
