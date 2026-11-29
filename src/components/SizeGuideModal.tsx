/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { X, Ruler, UserCheck, Check, Shield, Sparkles, Shirt } from 'lucide-react';
import { PhotoModelProfile, Product } from '../types';
import { getLocalPhotoModels, fetchPhotoModels, getModelCategoryFit } from '../lib/modelMeasurements';

interface SizeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  product?: Product | null;
  activeModel?: PhotoModelProfile | null;
}

type SizeUnit = 'in' | 'cm';

const TSHIRT_CHART = [
  { size: 'XS', chestIn: 33, lengthIn: 27, sleeveIn: 15.5, chestCm: 84, lengthCm: 68, sleeveCm: 39 },
  { size: 'S', chestIn: 36, lengthIn: 28, sleeveIn: 16.5, chestCm: 91, lengthCm: 71, sleeveCm: 42 },
  { size: 'M', chestIn: 40, lengthIn: 29, sleeveIn: 17.5, chestCm: 102, lengthCm: 74, sleeveCm: 44 },
  { size: 'L', chestIn: 44, lengthIn: 30, sleeveIn: 18.5, chestCm: 112, lengthCm: 76, sleeveCm: 47 },
  { size: 'XL', chestIn: 48, lengthIn: 31, sleeveIn: 19.5, chestCm: 122, lengthCm: 79, sleeveCm: 50 },
  { size: '2XL', chestIn: 52, lengthIn: 32, sleeveIn: 20.5, chestCm: 132, lengthCm: 81, sleeveCm: 52 },
  { size: '3XL', chestIn: 56, lengthIn: 33, sleeveIn: 21.5, chestCm: 142, lengthCm: 84, sleeveCm: 55 }
];

const HOODIE_CHART = [
  { size: 'S', chestIn: 40, lengthIn: 27, sleeveIn: 33.5, chestCm: 102, lengthCm: 68, sleeveCm: 85 },
  { size: 'M', chestIn: 44, lengthIn: 28, sleeveIn: 34.5, chestCm: 112, lengthCm: 71, sleeveCm: 88 },
  { size: 'L', chestIn: 48, lengthIn: 29, sleeveIn: 35.5, chestCm: 122, lengthCm: 74, sleeveCm: 90 },
  { size: 'XL', chestIn: 52, lengthIn: 30, sleeveIn: 36.5, chestCm: 132, lengthCm: 76, sleeveCm: 93 },
  { size: '2XL', chestIn: 56, lengthIn: 31, sleeveIn: 37.5, chestCm: 142, lengthCm: 79, sleeveCm: 95 },
  { size: '3XL', chestIn: 60, lengthIn: 32, sleeveIn: 38.5, chestCm: 152, lengthCm: 81, sleeveCm: 98 }
];

export default function SizeGuideModal({
  isOpen,
  onClose,
  product,
  activeModel
}: SizeGuideModalProps) {
  const [modelsList, setModelsList] = useState<PhotoModelProfile[]>(() => getLocalPhotoModels());
  const allModels = modelsList.filter(m => m.isActive);
  const [activeTab, setActiveTab] = useState<'models' | 'garment' | 'care'>(() =>
    allModels.length > 0 ? 'models' : 'garment'
  );
  const [unit, setUnit] = useState<SizeUnit>('in');

  useEffect(() => {
    if (!isOpen) return;
    fetchPhotoModels().then((loaded) => {
      setModelsList(loaded);
    });
    const handleUpdate = (e: any) => {
      if (e.detail) setModelsList(e.detail);
    };
    window.addEventListener('fantasy_forge_photo_models_updated', handleUpdate);
    return () => window.removeEventListener('fantasy_forge_photo_models_updated', handleUpdate);
  }, [isOpen]);

  // Focus model (default to activeModel or first in list)
  const [selectedModelId, setSelectedModelId] = useState<string>(
    activeModel?.id || allModels[0]?.id || ''
  );

  const displayedModel = allModels.find(m => m.id === selectedModelId) || activeModel || allModels[0] || null;

  if (!isOpen) return null;

  const isHoodie = (product?.category || product?.name || '').toLowerCase().includes('hoodie');
  const currentChart = isHoodie ? HOODIE_CHART : TSHIRT_CHART;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-fade-in overflow-y-auto">
      <div 
        className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="sticky top-0 z-10 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md px-6 py-4 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="p-2 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-xl">
              <Ruler size={20} />
            </span>
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Fit &amp; Sizing Guide
              </h2>
              <p className="text-xs text-stone-500">
                {product?.name ? `Measurements for ${product.name}` : 'Accurate model stats and garment charts'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="px-6 pt-4 pb-2 flex items-center justify-between border-b border-stone-100 dark:border-stone-800">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('models')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                activeTab === 'models'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 bg-stone-100 dark:bg-stone-800'
              }`}
            >
              Photo Model Stats
            </button>
            <button
              onClick={() => setActiveTab('garment')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                activeTab === 'garment'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 bg-stone-100 dark:bg-stone-800'
              }`}
            >
              Garment Dimensions
            </button>
            <button
              onClick={() => setActiveTab('care')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                activeTab === 'care'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 bg-stone-100 dark:bg-stone-800'
              }`}
            >
              Fit &amp; Care
            </button>
          </div>

          {activeTab === 'garment' && (
            <div className="flex items-center bg-stone-100 dark:bg-stone-800 p-0.5 rounded-lg text-xs font-medium">
              <button
                onClick={() => setUnit('in')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  unit === 'in' ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-xs' : 'text-stone-500'
                }`}
              >
                Inches
              </button>
              <button
                onClick={() => setUnit('cm')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  unit === 'cm' ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-xs' : 'text-stone-500'
                }`}
              >
                cm
              </button>
            </div>
          )}
        </div>

        {/* Modal Content */}
        <div className="p-6">
          {/* TAB 1: MODEL STATS */}
          {activeTab === 'models' && (
            <div className="space-y-6">
              {allModels.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-stone-500 mr-1">Select Model:</span>
                  {allModels.map((m) => {
                    const isSelected = m.id === displayedModel?.id;
                    const isCurrentListingMatch = m.id === activeModel?.id;
                    return (
                      <button
                        key={m.id}
                        onClick={() => setSelectedModelId(m.id)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                          isSelected
                            ? 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-2 ring-amber-500/20'
                            : 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:border-stone-300'
                        }`}
                      >
                        <img src={m.avatarUrl} alt="" className="w-5 h-5 rounded-full object-cover" />
                        <span>{m.name}</span>
                        {isCurrentListingMatch && (
                          <span className="text-[10px] bg-amber-200/80 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 px-1.5 py-0.2 rounded font-sans">
                            Current Model
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {!displayedModel ? (
                <div className="p-8 text-center bg-stone-50 dark:bg-stone-800/60 rounded-2xl border border-stone-200 dark:border-stone-700 space-y-2">
                  <UserCheck size={32} className="mx-auto text-stone-400" />
                  <div className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                    No photo model assigned to this listing yet
                  </div>
                  <p className="text-xs text-stone-500 max-w-md mx-auto">
                    Use the Garment Dimensions tab to view flat-lay chest, length, and sleeve measurements for every size.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('garment')}
                    className="mt-2 px-4 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg cursor-pointer"
                  >
                    View Garment Dimensions
                  </button>
                </div>
              ) : (
                <div className="bg-stone-50 dark:bg-stone-800/60 rounded-2xl p-6 border border-stone-200 dark:border-stone-700 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <img
                        src={displayedModel.avatarUrl}
                        alt={displayedModel.name}
                        className="w-18 h-18 rounded-2xl object-cover border-2 border-white dark:border-stone-700 shadow-sm"
                        referrerPolicy="no-referrer"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                            {displayedModel.name}
                          </h3>
                          {displayedModel.pronouns && (
                            <span className="text-xs text-stone-400">({displayedModel.pronouns})</span>
                          )}
                        </div>
                        <div className="text-xs text-stone-500 mt-0.5">
                          {displayedModel.buildDescription}
                        </div>
                        <div className="text-xs font-semibold text-amber-600 dark:text-amber-400 mt-1">
                          Wears Size {getModelCategoryFit(displayedModel, product?.category || product?.name || '').sizeWorn} in {getModelCategoryFit(displayedModel, product?.category || product?.name || '').categoryLabel}
                        </div>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-stone-800 p-3.5 rounded-xl border border-stone-200 dark:border-stone-700 text-right sm:text-center shrink-0">
                      <div className="text-[10px] uppercase font-bold text-stone-400">Recommended Size</div>
                      <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
                        {getModelCategoryFit(displayedModel, product?.category || product?.name || '').sizeWorn.split(' ')[0]}
                      </div>
                      <div className="text-[10px] text-stone-500">for {displayedModel.name}'s build</div>
                    </div>
                  </div>

                  {/* Body Measurements Spec Sheet */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-stone-200/80 dark:border-stone-700/80">
                    <div className="p-2.5 bg-white dark:bg-stone-800 rounded-xl border border-stone-100 dark:border-stone-700">
                      <div className="text-[10px] uppercase font-bold text-stone-400">Height</div>
                      <div className="text-sm font-semibold text-stone-900 dark:text-stone-100 font-mono tabular-nums">
                        {displayedModel.heightFeetInches}
                      </div>
                      {displayedModel.heightCm && (
                        <div className="text-[10px] text-stone-400 font-mono">{displayedModel.heightCm} cm</div>
                      )}
                    </div>

                    <div className="p-2.5 bg-white dark:bg-stone-800 rounded-xl border border-stone-100 dark:border-stone-700">
                      <div className="text-[10px] uppercase font-bold text-stone-400">Chest / Bust</div>
                      <div className="text-sm font-semibold text-stone-900 dark:text-stone-100 font-mono tabular-nums">
                        {displayedModel.chestInches ? `${displayedModel.chestInches}"` : '—'}
                      </div>
                      {displayedModel.chestInches && (
                        <div className="text-[10px] text-stone-400 font-mono">
                          {Math.round(displayedModel.chestInches * 2.54)} cm
                        </div>
                      )}
                    </div>

                    <div className="p-2.5 bg-white dark:bg-stone-800 rounded-xl border border-stone-100 dark:border-stone-700">
                      <div className="text-[10px] uppercase font-bold text-stone-400">Waist</div>
                      <div className="text-sm font-semibold text-stone-900 dark:text-stone-100 font-mono tabular-nums">
                        {displayedModel.waistInches ? `${displayedModel.waistInches}"` : '—'}
                      </div>
                      {displayedModel.waistInches && (
                        <div className="text-[10px] text-stone-400 font-mono">
                          {Math.round(displayedModel.waistInches * 2.54)} cm
                        </div>
                      )}
                    </div>

                    <div className="p-2.5 bg-white dark:bg-stone-800 rounded-xl border border-stone-100 dark:border-stone-700">
                      <div className="text-[10px] uppercase font-bold text-stone-400">Weight / Build</div>
                      <div className="text-sm font-semibold text-stone-900 dark:text-stone-100 font-mono tabular-nums">
                        {displayedModel.weightLbs ? `${displayedModel.weightLbs} lbs` : 'Standard'}
                      </div>
                      <div className="text-[10px] text-stone-400 truncate">
                        {displayedModel.buildDescription}
                      </div>
                    </div>
                  </div>

                  {/* Category Sizing Matrix */}
                  <div className="space-y-2 pt-2">
                    <div className="text-xs font-bold text-stone-700 dark:text-stone-300">
                      What {displayedModel.name} Wears Across Different Garments:
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="p-2 bg-white dark:bg-stone-800 rounded-lg border border-stone-200/60 dark:border-stone-700/60">
                        <span className="text-[10px] text-stone-400 block">T-Shirts:</span>
                        <span className="font-semibold text-stone-800 dark:text-stone-200 font-mono">
                          {displayedModel.categorySizes?.tshirts || 'L'}
                        </span>
                      </div>
                      <div className="p-2 bg-white dark:bg-stone-800 rounded-lg border border-stone-200/60 dark:border-stone-700/60">
                        <span className="text-[10px] text-stone-400 block">Hoodies:</span>
                        <span className="font-semibold text-stone-800 dark:text-stone-200 font-mono">
                          {displayedModel.categorySizes?.hoodies || 'XL'}
                        </span>
                      </div>
                      <div className="p-2 bg-white dark:bg-stone-800 rounded-lg border border-stone-200/60 dark:border-stone-700/60">
                        <span className="text-[10px] text-stone-400 block">Sweatshirts:</span>
                        <span className="font-semibold text-stone-800 dark:text-stone-200 font-mono">
                          {displayedModel.categorySizes?.sweatshirts || 'L'}
                        </span>
                      </div>
                      <div className="p-2 bg-white dark:bg-stone-800 rounded-lg border border-stone-200/60 dark:border-stone-700/60">
                        <span className="text-[10px] text-stone-400 block">Tank Tops:</span>
                        <span className="font-semibold text-stone-800 dark:text-stone-200 font-mono">
                          {displayedModel.categorySizes?.tanktops || 'M'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {displayedModel.fitNotes && (
                    <div className="p-3 bg-amber-500/5 dark:bg-amber-950/20 rounded-xl border border-amber-500/20 text-xs text-stone-700 dark:text-stone-300 space-y-1">
                      <div className="font-semibold text-amber-700 dark:text-amber-400">
                        Personal Fit Note from {displayedModel.name}:
                      </div>
                      <p className="italic leading-relaxed">"{displayedModel.fitNotes}"</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: GARMENT DIMENSIONS */}
          {activeTab === 'garment' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span>
                  {isHoodie ? 'Heavyweight Mythic Hoodie Dimensions' : 'Unisex Graphic Adventure Tee Dimensions'} (Flat-Lay)
                </span>
                <span className="italic">Measured flat across front</span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-400 font-bold border-b border-stone-200 dark:border-stone-700">
                      <th className="py-2.5 px-3">Size</th>
                      <th className="py-2.5 px-3">Chest Width</th>
                      <th className="py-2.5 px-3">Body Length</th>
                      <th className="py-2.5 px-3">Sleeve Length</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                    {currentChart.map((row) => (
                      <tr 
                        key={row.size}
                        className="hover:bg-amber-50/40 dark:hover:bg-stone-800/40 transition-colors"
                      >
                        <td className="py-2.5 px-3 font-bold text-stone-900 dark:text-stone-100 font-mono">
                          {row.size}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-stone-700 dark:text-stone-300">
                          {unit === 'in' ? `${row.chestIn}"` : `${row.chestCm} cm`}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-stone-700 dark:text-stone-300">
                          {unit === 'in' ? `${row.lengthIn}"` : `${row.lengthCm} cm`}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-stone-700 dark:text-stone-300">
                          {unit === 'in' ? `${row.sleeveIn}"` : `${row.sleeveCm} cm`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="text-[11px] text-stone-500 dark:text-stone-400 space-y-1">
                <div>• <strong>Chest Width:</strong> Measured flat 1 inch below armhole across the chest.</div>
                <div>• <strong>Body Length:</strong> Measured from highest point of the shoulder seam down to the bottom hem.</div>
              </div>
            </div>
          )}

          {/* TAB 3: CARE & REALM GUARANTEE */}
          {activeTab === 'care' && (
            <div className="space-y-4 text-xs text-stone-700 dark:text-stone-300">
              <div className="p-4 bg-stone-50 dark:bg-stone-800/60 rounded-2xl border border-stone-200 dark:border-stone-800 space-y-3">
                <div className="font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <Shirt size={16} className="text-amber-500" />
                  <span>Fabric Quality &amp; Pre-Shrunk Fit</span>
                </div>
                <p className="leading-relaxed">
                  Our graphic apparel is crafted from 100% combed ring-spun cotton (or 80/20 cotton-poly fleece for mythic hoodies). All garments undergo a pre-shrunk wash cycle so they stay true to size after laundry day.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 text-[11px]">
                  <div className="p-2 bg-white dark:bg-stone-800 rounded-lg border border-stone-200/50">
                    <strong>Wash:</strong> Machine wash cold, inside out with like colors.
                  </div>
                  <div className="p-2 bg-white dark:bg-stone-800 rounded-lg border border-stone-200/50">
                    <strong>Dry:</strong> Tumble dry low or hang dry for longest print vibrancy.
                  </div>
                  <div className="p-2 bg-white dark:bg-stone-800 rounded-lg border border-stone-200/50">
                    <strong>Iron:</strong> Never iron directly on graphic artwork.
                  </div>
                </div>
              </div>

              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/20 rounded-2xl border border-emerald-200 dark:border-emerald-800/40 flex items-start gap-3">
                <Shield size={20} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold text-emerald-800 dark:text-emerald-300">
                    30-Day Guild Happiness Guarantee
                  </div>
                  <p className="text-emerald-700/90 dark:text-emerald-300/80 leading-relaxed text-[11px]">
                    If your item arrives with an unexpected size fit or printing defect, reach out within 30 days of delivery. We provide a 100% free size replacement with zero return shipping hassle.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-stone-50 dark:bg-stone-800/40 border-t border-stone-100 dark:border-stone-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-xl transition-colors cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
