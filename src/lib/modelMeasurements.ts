/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PhotoModelProfile, Product } from '../types';
import { db } from './firebase';
import { collection, doc, getDocs, setDoc, deleteDoc } from 'firebase/firestore';

export const PHOTO_MODELS_CACHE_KEY = 'fantasy_forge_photo_models_cache';

const LEGACY_DEFAULT_MODEL_IDS = new Set(['model-marcus', 'model-elena', 'model-jax']);

export const DEFAULT_PHOTO_MODELS: PhotoModelProfile[] = [];

/**
 * Loads cached models immediately (0ms), stripping any legacy default models
 */
export function getLocalPhotoModels(): PhotoModelProfile[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PHOTO_MODELS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter(
          (m: any) => m && typeof m === 'object' && m.id && !LEGACY_DEFAULT_MODEL_IDS.has(String(m.id))
        );
        if (cleaned.length !== parsed.length) {
          localStorage.setItem(PHOTO_MODELS_CACHE_KEY, JSON.stringify(cleaned));
        }
        return cleaned;
      }
    }
  } catch (err) {
    console.warn('Failed to parse cached photo models:', err);
  }
  return [];
}

export function saveLocalPhotoModels(models: PhotoModelProfile[]): void {
  if (typeof window === 'undefined') return;
  try {
    const cleaned = (Array.isArray(models) ? models : []).filter(
      (m) => m && m.id && !LEGACY_DEFAULT_MODEL_IDS.has(String(m.id))
    );
    localStorage.setItem(PHOTO_MODELS_CACHE_KEY, JSON.stringify(cleaned));
    window.dispatchEvent(new CustomEvent('fantasy_forge_photo_models_updated', { detail: cleaned }));
  } catch (err) {
    console.warn('Failed to save photo models to localStorage:', err);
  }
}

/**
 * Load models from Firestore with local fallback, purging any legacy default models
 */
export async function fetchPhotoModels(): Promise<PhotoModelProfile[]> {
  const cached = getLocalPhotoModels();
  try {
    const colRef = collection(db, 'photo_models');
    const snapshot = await getDocs(colRef);
    if (!snapshot.empty) {
      const remoteModels: PhotoModelProfile[] = [];
      for (const d of snapshot.docs) {
        if (LEGACY_DEFAULT_MODEL_IDS.has(d.id)) {
          // Purge legacy default model from Firestore automatically
          try {
            await deleteDoc(doc(db, 'photo_models', d.id));
          } catch {
            // Ignore permission issues if non-admin visitor
          }
          continue;
        }
        remoteModels.push({
          id: d.id,
          ...(d.data() as Omit<PhotoModelProfile, 'id'>)
        });
      }
      // Sort by displayOrder or name
      remoteModels.sort((a, b) => (a.displayOrder || 99) - (b.displayOrder || 99));
      saveLocalPhotoModels(remoteModels);
      return remoteModels;
    } else {
      saveLocalPhotoModels([]);
      return [];
    }
  } catch (err) {
    console.warn('Error fetching photo models from Firestore, using cache:', err);
    return cached;
  }
}

/**
 * Save or update a single photo model
 */
export async function savePhotoModelProfile(model: PhotoModelProfile): Promise<PhotoModelProfile> {
  const now = new Date().toISOString();
  const updatedModel: PhotoModelProfile = {
    ...model,
    updatedAt: now,
    createdAt: model.createdAt || now
  };

  // 1. Update local cache immediately
  const existing = getLocalPhotoModels();
  const index = existing.findIndex(m => m.id === updatedModel.id);
  let updatedList: PhotoModelProfile[];
  if (index >= 0) {
    updatedList = [...existing];
    updatedList[index] = updatedModel;
  } else {
    updatedList = [...existing, updatedModel];
  }
  saveLocalPhotoModels(updatedList);

  // 2. Persist to Firestore
  try {
    const docRef = doc(db, 'photo_models', updatedModel.id);
    await setDoc(docRef, updatedModel, { merge: true });
  } catch (err) {
    console.error('Failed to persist photo model to Firestore:', err);
  }

  return updatedModel;
}

/**
 * Delete a photo model profile from both local storage and Firestore
 */
export async function deletePhotoModelProfile(modelId: string): Promise<PhotoModelProfile[]> {
  // 1. Remove from local cache immediately
  const existing = getLocalPhotoModels();
  const filtered = existing.filter(m => String(m.id) !== String(modelId));
  saveLocalPhotoModels(filtered);

  // 2. Remove from Firestore
  try {
    const docRef = doc(db, 'photo_models', String(modelId));
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Failed to delete photo model from Firestore:', err);
  }

  return filtered;
}

/**
 * Clear all models (no default models seeded)
 */
export async function resetPhotoModelsToDefaults(): Promise<PhotoModelProfile[]> {
  const existing = getLocalPhotoModels();
  saveLocalPhotoModels([]);
  try {
    for (const m of existing) {
      await deleteDoc(doc(db, 'photo_models', m.id));
    }
  } catch (err) {
    console.warn('Could not clear models in Firestore:', err);
  }
  return [];
}

/**
 * Universal Matching Engine:
 * Matches a product to a photo model based on:
 * 1. Direct explicit product.modelId
 * 2. Manual product ID inclusion in model.manualProductIds
 * 3. Matching tags against product name, category, badge, or tags
 * 4. Image filename/URL pattern matching
 * 5. Default model fallback
 */
export function findMatchingModelForProduct(
  product: Partial<Product> | null | undefined,
  models?: PhotoModelProfile[]
): PhotoModelProfile | null {
  if (!product) return null;
  const sourceModels = models !== undefined ? models : getLocalPhotoModels();
  const list = sourceModels.filter(m => m.isActive);
  if (list.length === 0) return null;

  const prodIdStr = product.id !== undefined ? String(product.id) : '';

  // 1. Explicit modelId on product
  if (product.modelId) {
    const direct = list.find(m => m.id === product.modelId);
    if (direct) return direct;
  }

  // 2. Manual product ID listing in model profile
  if (prodIdStr) {
    const manualMatch = list.find(m => m.manualProductIds?.some(id => String(id) === prodIdStr));
    if (manualMatch) return manualMatch;
  }

  // 3. Score matching based on tags, category, name, and images
  const searchBag: string[] = [];
  if (product.name) searchBag.push(product.name.toLowerCase());
  if (product.category) searchBag.push(product.category.toLowerCase());
  if (product.badge) searchBag.push(product.badge.toLowerCase());
  if (product.tags && Array.isArray(product.tags)) {
    product.tags.forEach(t => searchBag.push(String(t).toLowerCase()));
  }
  if (product.thumbnail_url) searchBag.push(product.thumbnail_url.toLowerCase());
  if (product.images && Array.isArray(product.images)) {
    product.images.forEach(img => searchBag.push(String(img).toLowerCase()));
  }

  const searchableText = searchBag.join(' ');

  let bestModel: PhotoModelProfile | null = null;
  let bestScore = 0;

  for (const model of list) {
    let score = 0;

    // Direct model name match in product title or tags (e.g. "Marcus Unisex Tee")
    if (searchableText.includes(model.name.toLowerCase())) {
      score += 15;
    }

    // Matching tags
    if (model.matchingTags && Array.isArray(model.matchingTags)) {
      for (const tag of model.matchingTags) {
        const cleanTag = tag.trim().toLowerCase();
        if (!cleanTag) continue;
        if (searchableText.includes(cleanTag)) {
          score += 3;
        }
      }
    }

    // Image pattern substrings
    if (model.matchingImageSubstrings && Array.isArray(model.matchingImageSubstrings)) {
      for (const pattern of model.matchingImageSubstrings) {
        const cleanPat = pattern.trim().toLowerCase();
        if (!cleanPat) continue;
        if (product.thumbnail_url?.toLowerCase().includes(cleanPat)) {
          score += 5;
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestModel = model;
    }
  }

  if (bestModel && bestScore >= 3) {
    return bestModel;
  }

  // 4. Fallback to default model or first active model
  const defaultModel = list.find(m => m.isDefault);
  return defaultModel || list[0] || null;
}

/**
 * Returns formatted size worn and fit description for a specific product category
 */
export function getModelCategoryFit(model: PhotoModelProfile, categoryOrName: string) {
  const normalized = (categoryOrName || '').toLowerCase();
  let categoryKey = 'tshirts';
  let categoryLabel = 'T-Shirt';

  if (normalized.includes('hoodie') || normalized.includes('pullover') || normalized.includes('fleece')) {
    categoryKey = 'hoodies';
    categoryLabel = 'Hoodie';
  } else if (normalized.includes('sweatshirt') || normalized.includes('crewneck')) {
    categoryKey = 'sweatshirts';
    categoryLabel = 'Sweatshirt';
  } else if (normalized.includes('tank') || normalized.includes('sleeveless')) {
    categoryKey = 'tanktops';
    categoryLabel = 'Tank Top';
  } else if (normalized.includes('long sleeve') || normalized.includes('longsleeve')) {
    categoryKey = 'longsleeves';
    categoryLabel = 'Long Sleeve';
  } else {
    categoryKey = 'tshirts';
    categoryLabel = 'T-Shirt';
  }

  const sizeWorn = model.categorySizes?.[categoryKey] || model.categorySizes?.tshirts || 'L';
  return {
    categoryKey,
    categoryLabel,
    sizeWorn
  };
}

/**
 * Calculates which products in a catalog currently match a given model
 */
export function getMatchedProductsForModel(model: PhotoModelProfile, allProducts: Product[]): Product[] {
  return (allProducts || []).filter(product => {
    const matched = findMatchingModelForProduct(product, [model]);
    return matched?.id === model.id;
  });
}

export const AUTOMATCH_SETTINGS_CACHE_KEY = 'fantasy_forge_automatch_settings';
export const AUTOMATCH_LOGS_CACHE_KEY = 'fantasy_forge_automatch_audit_logs';

export interface AutoMatchAutomationSettings {
  enabled: boolean;
  intervalMinutes: number;
  matchSources: {
    imageIdentifiers: boolean;
    tags: boolean;
    modelNamesInTitle: boolean;
    variantImages: boolean;
  };
  overrideExisting: boolean;
  autoCommit: boolean;
  lastRunTimestamp?: string;
  lastScannedCount?: number;
  lastMatchedCount?: number;
}

export interface AutoMatchAuditLog {
  id: string;
  productId: string | number;
  productName: string;
  thumbnailUrl?: string;
  modelId: string;
  modelName: string;
  matchSource: 'image_identifier' | 'tag' | 'model_name' | 'variant_image';
  matchedIdentifier: string;
  confidence: 'exact' | 'high' | 'medium';
  timestamp: string;
  applied: boolean;
}

export interface AutomationRunResult {
  timestamp: string;
  scannedCount: number;
  matchedCount: number;
  newMatchesCount: number;
  logs: AutoMatchAuditLog[];
}

export const DEFAULT_AUTOMATCH_SETTINGS: AutoMatchAutomationSettings = {
  enabled: true,
  intervalMinutes: 5,
  matchSources: {
    imageIdentifiers: true,
    tags: true,
    modelNamesInTitle: true,
    variantImages: true
  },
  overrideExisting: false,
  autoCommit: true,
  lastScannedCount: 0,
  lastMatchedCount: 0
};

export function getAutoMatchSettings(): AutoMatchAutomationSettings {
  try {
    const raw = localStorage.getItem(AUTOMATCH_SETTINGS_CACHE_KEY);
    if (raw) {
      return { ...DEFAULT_AUTOMATCH_SETTINGS, ...JSON.parse(raw) };
    }
  } catch (e) {
    console.warn('Failed to parse automatch settings from localStorage:', e);
  }
  return DEFAULT_AUTOMATCH_SETTINGS;
}

export async function saveAutoMatchSettings(settings: AutoMatchAutomationSettings): Promise<void> {
  try {
    localStorage.setItem(AUTOMATCH_SETTINGS_CACHE_KEY, JSON.stringify(settings));
    window.dispatchEvent(new CustomEvent('fantasy_forge_automatch_settings_updated', { detail: settings }));
    const docRef = doc(db, 'settings', 'photo_model_automatch');
    await setDoc(docRef, { ...settings, updatedAt: new Date().toISOString() }, { merge: true });
  } catch (e) {
    console.warn('Failed to persist automatch settings:', e);
  }
}

export function getAutoMatchAuditLogs(): AutoMatchAuditLog[] {
  try {
    const raw = localStorage.getItem(AUTOMATCH_LOGS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.warn('Failed to parse automatch logs from localStorage:', e);
  }
  return [];
}

export async function saveAutoMatchAuditLogs(logs: AutoMatchAuditLog[]): Promise<void> {
  try {
    const trimmed = logs.slice(0, 150); // Keep last 150 log entries
    localStorage.setItem(AUTOMATCH_LOGS_CACHE_KEY, JSON.stringify(trimmed));
    window.dispatchEvent(new CustomEvent('fantasy_forge_automatch_logs_updated', { detail: trimmed }));
    const docRef = doc(db, 'settings', 'photo_model_audit_logs');
    await setDoc(docRef, { logs: trimmed, updatedAt: new Date().toISOString() }, { merge: true });
  } catch (e) {
    console.warn('Failed to persist automatch audit logs:', e);
  }
}

export async function clearAutoMatchAuditLogs(): Promise<void> {
  localStorage.removeItem(AUTOMATCH_LOGS_CACHE_KEY);
  window.dispatchEvent(new CustomEvent('fantasy_forge_automatch_logs_updated', { detail: [] }));
  try {
    const docRef = doc(db, 'settings', 'photo_model_audit_logs');
    await setDoc(docRef, { logs: [], updatedAt: new Date().toISOString() }, { merge: true });
  } catch (e) {
    console.warn('Failed to clear logs in Firestore:', e);
  }
}

/**
 * Core Automation Script:
 * Automatically matches model profiles to product listings if the listing's images
 * or tags contain specific model names or image identifiers.
 */
export async function runAutoMatchAutomationScript(
  products: Product[],
  modelsList?: PhotoModelProfile[],
  customSettings?: Partial<AutoMatchAutomationSettings>
): Promise<AutomationRunResult> {
  const settings: AutoMatchAutomationSettings = {
    ...getAutoMatchSettings(),
    ...(customSettings || {})
  };

  const models = (modelsList && modelsList.length > 0 ? modelsList : getLocalPhotoModels()).filter(m => m.isActive);
  const now = new Date().toISOString();

  if (products.length === 0 || models.length === 0) {
    return {
      timestamp: now,
      scannedCount: products.length,
      matchedCount: 0,
      newMatchesCount: 0,
      logs: []
    };
  }

  const generatedLogs: AutoMatchAuditLog[] = [];
  const modelManualAdditions: Record<string, Set<string | number>> = {};
  for (const m of models) {
    modelManualAdditions[m.id] = new Set(m.manualProductIds || []);
  }

  let totalMatched = 0;
  let newMatches = 0;

  for (const product of products) {
    const prodIdStr = String(product.id);

    // Skip if already assigned and overrideExisting is false
    if (!settings.overrideExisting && product.modelId) {
      continue;
    }

    let matchedModel: PhotoModelProfile | null = null;
    let matchSource: AutoMatchAuditLog['matchSource'] = 'tag';
    let matchedIdentifier = '';
    let confidence: AutoMatchAuditLog['confidence'] = 'medium';

    // 1. Scan Image Identifiers & Filenames
    if (settings.matchSources.imageIdentifiers) {
      const imageSources: string[] = [];
      if (product.thumbnail_url) imageSources.push(product.thumbnail_url);
      if (product.images && Array.isArray(product.images)) {
        imageSources.push(...product.images);
      }
      if (settings.matchSources.variantImages && product.variants) {
        product.variants.forEach(v => {
          if (v.image_url) imageSources.push(v.image_url);
          if (v.files) {
            v.files.forEach(f => {
              if (f.preview_url) imageSources.push(f.preview_url);
              if (f.thumbnail_url) imageSources.push(f.thumbnail_url);
              if (f.filename) imageSources.push(f.filename);
            });
          }
        });
      }

      for (const imgUrl of imageSources) {
        const lowerUrl = imgUrl.toLowerCase();
        for (const model of models) {
          // Direct model name in image filename (e.g. "marcus_black_mockup.jpg")
          const modelNameToken = model.name.toLowerCase();
          if (lowerUrl.includes(`model_${modelNameToken}`) || lowerUrl.includes(`_${modelNameToken}_`) || lowerUrl.includes(`/${modelNameToken}-`)) {
            matchedModel = model;
            matchSource = 'image_identifier';
            matchedIdentifier = `image_name: ${modelNameToken}`;
            confidence = 'exact';
            break;
          }

          // Specific image substring patterns configured on the model
          if (model.matchingImageSubstrings && model.matchingImageSubstrings.length > 0) {
            for (const sub of model.matchingImageSubstrings) {
              const cleanSub = sub.trim().toLowerCase();
              if (cleanSub && lowerUrl.includes(cleanSub)) {
                matchedModel = model;
                matchSource = 'image_identifier';
                matchedIdentifier = `identifier: "${cleanSub}"`;
                confidence = 'high';
                break;
              }
            }
          }
          if (matchedModel) break;
        }
        if (matchedModel) break;
      }
    }

    // 2. Scan Listing Tags
    if (!matchedModel && settings.matchSources.tags) {
      const tagsToScan: string[] = [];
      if (product.tags && Array.isArray(product.tags)) {
        tagsToScan.push(...product.tags.map(t => String(t).toLowerCase()));
      }
      if (product.badge) tagsToScan.push(product.badge.toLowerCase());

      for (const model of models) {
        // Tag matching model name
        if (tagsToScan.includes(model.name.toLowerCase())) {
          matchedModel = model;
          matchSource = 'tag';
          matchedIdentifier = `tag: #${model.name.toLowerCase()}`;
          confidence = 'exact';
          break;
        }

        // Configured model matching tags
        if (model.matchingTags && model.matchingTags.length > 0) {
          for (const modelTag of model.matchingTags) {
            const cleanTag = modelTag.trim().toLowerCase();
            if (cleanTag && tagsToScan.includes(cleanTag)) {
              matchedModel = model;
              matchSource = 'tag';
              matchedIdentifier = `tag: #${cleanTag}`;
              confidence = 'high';
              break;
            }
          }
        }
        if (matchedModel) break;
      }
    }

    // 3. Scan Model Names in Product Title / Description
    if (!matchedModel && settings.matchSources.modelNamesInTitle) {
      const nameWords = (product.name || '').toLowerCase();
      for (const model of models) {
        const mName = model.name.toLowerCase();
        // Check for standalone word boundary or specific keyword in title
        if (nameWords.includes(` ${mName} `) || nameWords.startsWith(`${mName} `) || nameWords.endsWith(` ${mName}`) || nameWords.includes(`(${mName})`)) {
          matchedModel = model;
          matchSource = 'model_name';
          matchedIdentifier = `title_keyword: "${model.name}"`;
          confidence = 'exact';
          break;
        }
      }
    }

    if (matchedModel) {
      totalMatched++;
      const isNew = !modelManualAdditions[matchedModel.id].has(product.id) && product.modelId !== matchedModel.id;
      if (isNew) {
        newMatches++;
      }

      if (settings.autoCommit) {
        modelManualAdditions[matchedModel.id].add(product.id);
        product.modelId = matchedModel.id;
      }

      generatedLogs.unshift({
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId: product.id,
        productName: product.name,
        thumbnailUrl: product.thumbnail_url,
        modelId: matchedModel.id,
        modelName: matchedModel.name,
        matchSource,
        matchedIdentifier,
        confidence,
        timestamp: now,
        applied: settings.autoCommit
      });
    }
  }

  // If autoCommit is enabled, save updated manualProductIds back to model profiles
  if (settings.autoCommit) {
    for (const model of models) {
      const updatedList = Array.from(modelManualAdditions[model.id]);
      if (updatedList.length !== (model.manualProductIds || []).length) {
        const updatedProfile: PhotoModelProfile = {
          ...model,
          manualProductIds: updatedList
        };
        await savePhotoModelProfile(updatedProfile);
      }
    }
  }

  // Update Settings with last run stats
  const updatedSettings: AutoMatchAutomationSettings = {
    ...settings,
    lastRunTimestamp: now,
    lastScannedCount: products.length,
    lastMatchedCount: totalMatched
  };
  await saveAutoMatchSettings(updatedSettings);

  // Save audit logs
  const existingLogs = getAutoMatchAuditLogs();
  const allLogs = [...generatedLogs, ...existingLogs];
  await saveAutoMatchAuditLogs(allLogs);

  // Dispatch completion event
  window.dispatchEvent(new CustomEvent('fantasy_forge_automatch_completed', {
    detail: {
      timestamp: now,
      scannedCount: products.length,
      matchedCount: totalMatched,
      newMatchesCount: newMatches,
      logs: generatedLogs
    }
  }));

  return {
    timestamp: now,
    scannedCount: products.length,
    matchedCount: totalMatched,
    newMatchesCount: newMatches,
    logs: generatedLogs
  };
}

/**
 * Unlink a specific product from a model
 */
export async function unlinkProductFromModel(
  productId: string | number,
  modelId: string
): Promise<void> {
  const models = getLocalPhotoModels();
  const model = models.find(m => m.id === modelId);
  if (!model) return;

  const updatedManual = (model.manualProductIds || []).filter(id => String(id) !== String(productId));
  const updatedModel: PhotoModelProfile = {
    ...model,
    manualProductIds: updatedManual
  };
  await savePhotoModelProfile(updatedModel);
}
