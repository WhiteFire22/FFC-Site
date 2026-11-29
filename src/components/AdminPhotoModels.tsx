/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, Edit3, Trash2, Copy, Search, Check, X, Tag, Image as ImageIcon, 
  Shirt, RotateCcw, Info, UserCheck, Ruler, ArrowRight, Eye, Sparkles,
  Play, Cpu, History, Settings2, Sliders, CheckCircle, RefreshCw, Unlink, CheckCircle2, ChevronRight
} from 'lucide-react';
import { PhotoModelProfile, Product } from '../types';
import { 
  getLocalPhotoModels, 
  fetchPhotoModels,
  savePhotoModelProfile, 
  deletePhotoModelProfile, 
  findMatchingModelForProduct, 
  getModelCategoryFit,
  getAutoMatchSettings,
  saveAutoMatchSettings,
  getAutoMatchAuditLogs,
  clearAutoMatchAuditLogs,
  runAutoMatchAutomationScript,
  unlinkProductFromModel,
  AutoMatchAutomationSettings,
  AutoMatchAuditLog,
  AutomationRunResult
} from '../lib/modelMeasurements';

interface AdminPhotoModelsProps {
  availableProducts?: Product[];
}

const PRESET_AVATARS = [
  { label: 'Athletic Male (Marcus)', url: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&auto=format&fit=crop&q=80' },
  { label: 'Slender Female (Elena)', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80' },
  { label: 'Broad / Tall (Jax)', url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80' },
  { label: 'Casual Unisex (Robin)', url: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=400&auto=format&fit=crop&q=80' },
  { label: 'Petite / Fit (Maya)', url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400&auto=format&fit=crop&q=80' },
  { label: 'Classic Streetwear (Leo)', url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80' }
];

export default function AdminPhotoModels({ availableProducts = [] }: AdminPhotoModelsProps) {
  const [models, setModels] = useState<PhotoModelProfile[]>(getLocalPhotoModels);
  const [editingModel, setEditingModel] = useState<PhotoModelProfile | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [imgSubInput, setImgSubInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [testSelectedProductId, setTestSelectedProductId] = useState<string>('');
  const [expandedMatchedModelId, setExpandedMatchedModelId] = useState<string | null>(null);
  const [confirmDeleteModelId, setConfirmDeleteModelId] = useState<string | null>(null);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  // Automation script state & background daemon
  const [autoMatchSettings, setAutoMatchSettings] = useState<AutoMatchAutomationSettings>(getAutoMatchSettings);
  const [auditLogs, setAuditLogs] = useState<AutoMatchAuditLog[]>(getAutoMatchAuditLogs);
  const [isAutomationRunning, setIsAutomationRunning] = useState(false);
  const [isAutomationSettingsOpen, setIsAutomationSettingsOpen] = useState(false);
  const [isAuditLogsDrawerOpen, setIsAuditLogsDrawerOpen] = useState(false);
  const [lastAutoRunResult, setLastAutoRunResult] = useState<AutomationRunResult | null>(null);

  // Fetch models from Firestore on mount
  useEffect(() => {
    let mounted = true;
    fetchPhotoModels().then((loaded) => {
      if (mounted) {
        setModels(loaded);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Sync automation settings and logs across events
  useEffect(() => {
    const handleLogs = (e: any) => { if (e.detail) setAuditLogs(e.detail); };
    const handleSettings = (e: any) => { if (e.detail) setAutoMatchSettings(e.detail); };
    window.addEventListener('fantasy_forge_automatch_logs_updated', handleLogs);
    window.addEventListener('fantasy_forge_automatch_settings_updated', handleSettings);
    return () => {
      window.removeEventListener('fantasy_forge_automatch_logs_updated', handleLogs);
      window.removeEventListener('fantasy_forge_automatch_settings_updated', handleSettings);
    };
  }, []);

  // Background automation interval daemon
  useEffect(() => {
    if (!autoMatchSettings.enabled || availableProducts.length === 0) return;

    const intervalMs = Math.max(1, autoMatchSettings.intervalMinutes || 5) * 60 * 1000;

    const runBackgroundCheck = async () => {
      try {
        setIsAutomationRunning(true);
        const result = await runAutoMatchAutomationScript(availableProducts, models, autoMatchSettings);
        setLastAutoRunResult(result);
        setAuditLogs(getAutoMatchAuditLogs());
        setModels(getLocalPhotoModels());
      } catch (err) {
        console.error('Background automatch script execution error:', err);
      } finally {
        setIsAutomationRunning(false);
      }
    };

    // Run automatically if last run is older than interval or never executed
    const lastRunTime = autoMatchSettings.lastRunTimestamp ? new Date(autoMatchSettings.lastRunTimestamp).getTime() : 0;
    if (Date.now() - lastRunTime > intervalMs) {
      runBackgroundCheck();
    }

    const timer = setInterval(runBackgroundCheck, intervalMs);
    return () => clearInterval(timer);
  }, [autoMatchSettings.enabled, autoMatchSettings.intervalMinutes, availableProducts.length]);

  const handleRunAutomationNow = async () => {
    if (availableProducts.length === 0) {
      showToast('No products loaded in catalog to scan');
      return;
    }
    setIsAutomationRunning(true);
    try {
      const res = await runAutoMatchAutomationScript(availableProducts, models, autoMatchSettings);
      setLastAutoRunResult(res);
      setAuditLogs(getAutoMatchAuditLogs());
      setModels(getLocalPhotoModels());
      showToast(`Automation complete: Scanned ${res.scannedCount} items, matched ${res.matchedCount} (${res.newMatchesCount} new)`);
    } catch (err) {
      console.error('Manual automation run error:', err);
      showToast('Automation script encountered an error');
    } finally {
      setIsAutomationRunning(false);
    }
  };

  const handleToggleAutomationEnabled = async (enabled: boolean) => {
    const updated = { ...autoMatchSettings, enabled };
    setAutoMatchSettings(updated);
    await saveAutoMatchSettings(updated);
    showToast(enabled ? 'Background model auto-matching enabled' : 'Background model auto-matching paused');
  };

  const handleSaveAutomationSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveAutoMatchSettings(autoMatchSettings);
    setIsAutomationSettingsOpen(false);
    showToast('Automation configuration saved');
  };

  const handleUnlink = async (productId: string | number, modelId: string, productName: string) => {
    await unlinkProductFromModel(productId, modelId);
    setModels(getLocalPhotoModels());
    setAuditLogs(getAutoMatchAuditLogs());
    showToast(`Unlinked "${productName}" from model`);
  };

  const handleClearLogs = async () => {
    await clearAutoMatchAuditLogs();
    setAuditLogs([]);
    showToast('Cleared automation audit logs');
  };

  // Sync state when photo models change locally or remotely
  useEffect(() => {
    const handleUpdate = (e: any) => {
      if (e.detail) setModels(e.detail);
    };
    window.addEventListener('fantasy_forge_photo_models_updated', handleUpdate);
    return () => window.removeEventListener('fantasy_forge_photo_models_updated', handleUpdate);
  }, []);

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  // Open Add Modal
  const handleAddNew = () => {
    const newModel: PhotoModelProfile = {
      id: `model-${Date.now()}`,
      name: '',
      pronouns: 'They/Them',
      avatarUrl: PRESET_AVATARS[0].url,
      heightFeetInches: `5'10"`,
      heightCm: 178,
      chestInches: 38,
      waistInches: 31,
      hipsInches: 37,
      weightLbs: 165,
      buildDescription: 'Athletic / Regular Fit',
      categorySizes: {
        tshirts: 'L (Relaxed)',
        hoodies: 'L (Cozy)',
        sweatshirts: 'L',
        tanktops: 'M',
        longsleeves: 'L'
      },
      matchingTags: ['tee', 'unisex'],
      matchingImageSubstrings: [],
      manualProductIds: [],
      fitNotes: 'True to size with standard US retail drape.',
      isActive: true,
      isDefault: models.length === 0,
      displayOrder: models.length + 1
    };
    setEditingModel(newModel);
    setTagInput('');
    setImgSubInput('');
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleEdit = (model: PhotoModelProfile) => {
    setEditingModel({ ...model });
    setTagInput('');
    setImgSubInput('');
    setIsModalOpen(true);
  };

  // Duplicate Model
  const handleDuplicate = async (model: PhotoModelProfile) => {
    const copy: PhotoModelProfile = {
      ...model,
      id: `model-${Date.now()}`,
      name: `${model.name} (Copy)`,
      isDefault: false,
      displayOrder: models.length + 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    await savePhotoModelProfile(copy);
    setModels(getLocalPhotoModels());
    showToast(`Duplicated model profile "${model.name}"`);
  };

  // Delete Model (iframe-safe without window.confirm)
  const handleDelete = async (id: string, name: string) => {
    setIsDeletingId(id);
    try {
      const updated = await deletePhotoModelProfile(id);
      setModels(updated);
      setConfirmDeleteModelId(null);
      if (editingModel?.id === id) {
        setIsModalOpen(false);
        setEditingModel(null);
      }
      showToast(`Deleted model profile "${name}"`);
    } finally {
      setIsDeletingId(null);
    }
  };

  // Set Default
  const handleSetDefault = async (model: PhotoModelProfile) => {
    const updated = models.map(m => ({
      ...m,
      isDefault: m.id === model.id
    }));
    for (const m of updated) {
      await savePhotoModelProfile(m);
    }
    setModels(getLocalPhotoModels());
    showToast(`Set "${model.name}" as default model for unmatched listings`);
  };

  // Save from Modal
  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingModel || !editingModel.name.trim()) {
      showToast('Please enter a model name');
      return;
    }

    await savePhotoModelProfile(editingModel);
    setModels(getLocalPhotoModels());
    setIsModalOpen(false);
    setEditingModel(null);
    showToast(`Saved photo model "${editingModel.name}"`);
  };

  // Tag helper
  const addTag = () => {
    if (!tagInput.trim() || !editingModel) return;
    const clean = tagInput.trim().toLowerCase();
    if (!editingModel.matchingTags.includes(clean)) {
      setEditingModel({
        ...editingModel,
        matchingTags: [...editingModel.matchingTags, clean]
      });
    }
    setTagInput('');
  };

  const removeTag = (tag: string) => {
    if (!editingModel) return;
    setEditingModel({
      ...editingModel,
      matchingTags: editingModel.matchingTags.filter(t => t !== tag)
    });
  };

  // Image substring helper
  const addImageSubstring = () => {
    if (!imgSubInput.trim() || !editingModel) return;
    const clean = imgSubInput.trim().toLowerCase();
    const existing = editingModel.matchingImageSubstrings || [];
    if (!existing.includes(clean)) {
      setEditingModel({
        ...editingModel,
        matchingImageSubstrings: [...existing, clean]
      });
    }
    setImgSubInput('');
  };

  const removeImageSubstring = (sub: string) => {
    if (!editingModel) return;
    setEditingModel({
      ...editingModel,
      matchingImageSubstrings: (editingModel.matchingImageSubstrings || []).filter(s => s !== sub)
    });
  };

  // Map each model to matched products
  const modelMatchCounts = useMemo(() => {
    const counts: Record<string, Product[]> = {};
    for (const m of models) {
      counts[m.id] = [];
    }
    for (const p of availableProducts) {
      const matched = findMatchingModelForProduct(p, models);
      if (matched && counts[matched.id]) {
        counts[matched.id].push(p);
      }
    }
    return counts;
  }, [models, availableProducts]);

  // Total unique products matched
  const totalMatchedCount = useMemo(() => {
    return Object.values(modelMatchCounts).reduce((acc, list) => acc + list.length, 0);
  }, [modelMatchCounts]);

  // Filtered models
  const filteredModels = useMemo(() => {
    if (!searchQuery.trim()) return models;
    const q = searchQuery.toLowerCase();
    return models.filter(m => 
      m.name.toLowerCase().includes(q) ||
      m.buildDescription?.toLowerCase().includes(q) ||
      m.matchingTags.some(t => t.toLowerCase().includes(q))
    );
  }, [models, searchQuery]);

  // Live test product resolution
  const testProduct = useMemo(() => {
    if (!testSelectedProductId) {
      return availableProducts[0] || null;
    }
    return availableProducts.find(p => String(p.id) === String(testSelectedProductId)) || null;
  }, [testSelectedProductId, availableProducts]);

  const testMatchedModel = useMemo(() => {
    if (!testProduct) return null;
    return findMatchingModelForProduct(testProduct, models);
  }, [testProduct, models]);

  return (
    <div className="space-y-8 max-w-7xl mx-auto px-4 sm:px-6 py-6">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed bottom-6 right-6 z-50 bg-stone-900 text-stone-100 dark:bg-stone-100 dark:text-stone-900 px-5 py-3 rounded-lg shadow-xl border border-amber-500/30 text-sm font-medium flex items-center gap-3 animate-fade-in">
          <Check size={18} className="text-amber-500" />
          <span>{notification}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <UserCheck size={26} />
              </span>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
                  Photo Model Profiles &amp; Sizing Sync
                </h1>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Universal Model Measurements &amp; Automated Listing Assignment
                </p>
              </div>
            </div>
            <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed pt-1">
              Add your photo model's exact measurements once. The system automatically links the model's height, chest, waist, and typical sizes across every listing using that model or image tag—regardless of what graphic artwork is printed on it.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={handleAddNew}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg shadow-sm transition-colors cursor-pointer"
            >
              <Plus size={16} />
              <span>Add Model Profile</span>
            </button>
          </div>
        </div>

        {/* Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-stone-100 dark:border-stone-800">
          <div>
            <div className="text-xs text-stone-500 dark:text-stone-400">Configured Models</div>
            <div className="text-xl font-bold text-stone-900 dark:text-stone-100 font-mono tabular-nums">
              {models.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-stone-500 dark:text-stone-400">Active in Store</div>
            <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
              {models.filter(m => m.isActive).length}
            </div>
          </div>
          <div>
            <div className="text-xs text-stone-500 dark:text-stone-400">Total Matched Listings</div>
            <div className="text-xl font-bold text-amber-600 dark:text-amber-400 font-mono tabular-nums">
              {totalMatchedCount} <span className="text-xs font-normal text-stone-500">/ {availableProducts.length} listings</span>
            </div>
          </div>
          <div>
            <div className="text-xs text-stone-500 dark:text-stone-400">Default Model</div>
            <div className="text-sm font-semibold text-stone-800 dark:text-stone-200 truncate">
              {models.find(m => m.isDefault)?.name || 'None Selected'}
            </div>
          </div>
        </div>
      </div>

      {/* Background Automation Script Engine */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-stone-100 dark:border-stone-800">
          <div className="flex items-start sm:items-center gap-3">
            <span className={`p-2.5 rounded-xl ${
              isAutomationRunning 
                ? 'bg-amber-500/20 text-amber-500 animate-pulse' 
                : autoMatchSettings.enabled 
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' 
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-400'
            }`}>
              <Cpu size={22} className={isAutomationRunning ? 'animate-spin' : ''} />
            </span>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  Background Auto-Matching Engine
                </h2>
                <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                  isAutomationRunning
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 animate-pulse'
                    : autoMatchSettings.enabled
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40'
                      : 'bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400'
                }`}>
                  {isAutomationRunning 
                    ? 'Scanning Catalog...' 
                    : autoMatchSettings.enabled 
                      ? `Active · Every ${autoMatchSettings.intervalMinutes}m` 
                      : 'Paused'}
                </span>
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Automatically scans image filenames, mockup identifiers, and listing tags in the background to link model measurements across listings.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => handleToggleAutomationEnabled(!autoMatchSettings.enabled)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                autoMatchSettings.enabled
                  ? 'border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20'
              }`}
            >
              {autoMatchSettings.enabled ? 'Pause Daemon' : 'Enable Daemon'}
            </button>
            <button
              onClick={() => setIsAutomationSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-stone-700 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 rounded-lg transition-colors cursor-pointer"
            >
              <Settings2 size={14} />
              <span>Configure</span>
            </button>
            <button
              onClick={() => setIsAuditLogsDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-stone-700 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 rounded-lg transition-colors cursor-pointer"
            >
              <History size={14} />
              <span>Audit Logs ({auditLogs.length})</span>
            </button>
            <button
              onClick={handleRunAutomationNow}
              disabled={isAutomationRunning}
              className="inline-flex items-center gap-2 px-4 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-50 rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              <Play size={13} className={isAutomationRunning ? 'hidden' : 'fill-white'} />
              {isAutomationRunning ? (
                <>
                  <RefreshCw size={13} className="animate-spin" />
                  <span>Scanning...</span>
                </>
              ) : (
                <span>Run Automation Now</span>
              )}
            </button>
          </div>
        </div>

        {/* Live Execution Status Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 text-xs">
          <div className="flex items-center gap-2 text-stone-600 dark:text-stone-400">
            <span className="font-semibold text-stone-800 dark:text-stone-200">Last Execution:</span>
            <span>
              {autoMatchSettings.lastRunTimestamp 
                ? new Date(autoMatchSettings.lastRunTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                : 'Never executed'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-stone-600 dark:text-stone-400">
            <span className="font-semibold text-stone-800 dark:text-stone-200">Items Evaluated:</span>
            <span className="font-mono tabular-nums">
              {autoMatchSettings.lastScannedCount || 0} listings ({autoMatchSettings.lastMatchedCount || 0} matched)
            </span>
          </div>
          <div className="flex items-center gap-2 text-stone-600 dark:text-stone-400">
            <span className="font-semibold text-stone-800 dark:text-stone-200">Active Match Sources:</span>
            <div className="flex items-center gap-1 text-[11px]">
              {autoMatchSettings.matchSources.imageIdentifiers && <span className="text-amber-600 dark:text-amber-400">Images ·</span>}
              {autoMatchSettings.matchSources.tags && <span className="text-amber-600 dark:text-amber-400">Tags ·</span>}
              {autoMatchSettings.matchSources.modelNamesInTitle && <span className="text-amber-600 dark:text-amber-400">Titles</span>}
            </div>
          </div>
        </div>

        {/* Recent Automated Matches Strip (if logs exist) */}
        {auditLogs.length > 0 && (
          <div className="mt-4 pt-4 border-t border-stone-100 dark:border-stone-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                Recent Automated Match Detections:
              </span>
              <button
                onClick={() => setIsAuditLogsDrawerOpen(true)}
                className="text-xs text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
              >
                View all {auditLogs.length} matches →
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {auditLogs.slice(0, 3).map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 bg-stone-50 dark:bg-stone-800/60 rounded-xl border border-stone-200/70 dark:border-stone-700/70 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {log.thumbnailUrl ? (
                      <img src={log.thumbnailUrl} alt="" className="w-8 h-8 rounded-lg object-cover shrink-0 border border-stone-200/50" />
                    ) : (
                      <div className="w-8 h-8 rounded-lg bg-stone-200 dark:bg-stone-700 flex items-center justify-center shrink-0">
                        <Shirt size={14} className="text-stone-400" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {log.productName}
                      </div>
                      <div className="text-[11px] text-stone-500 truncate flex items-center gap-1">
                        <span>→ {log.modelName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-amber-600 dark:text-amber-400">{log.matchedIdentifier}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => handleUnlink(log.productId, log.modelId, log.productName)}
                    className="p-1 text-stone-400 hover:text-red-500 transition-colors shrink-0 cursor-pointer"
                    title="Unlink automated match"
                  >
                    <Unlink size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Interactive Matcher & Preview Tester */}
      <div className="bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-amber-500" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-stone-900 dark:text-stone-100">
              Live Product Matcher &amp; Storefront Preview
            </h2>
          </div>
          <span className="text-xs text-stone-500">
            Pick a listing to verify how its tags automatically resolve to a photo model
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Picker column */}
          <div className="lg:col-span-5 space-y-3">
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
              Select Product Listing:
            </label>
            <select
              value={testSelectedProductId}
              onChange={(e) => setTestSelectedProductId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              {availableProducts.length === 0 ? (
                <option value="">No products loaded in catalog</option>
              ) : (
                availableProducts.map(p => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name} {p.category ? `(${p.category})` : ''}
                  </option>
                ))
              )}
            </select>

            {testProduct && (
              <div className="p-3 bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 text-xs space-y-1.5">
                <div className="font-semibold text-stone-800 dark:text-stone-200">Listing Metadata:</div>
                <div className="text-stone-500">
                  <span className="font-medium text-stone-700 dark:text-stone-300">Category:</span> {testProduct.category || 'Unisex Apparel'}
                </div>
                {testProduct.badge && (
                  <div className="text-stone-500">
                    <span className="font-medium text-stone-700 dark:text-stone-300">Badge:</span> {testProduct.badge}
                  </div>
                )}
                {testProduct.tags && testProduct.tags.length > 0 && (
                  <div className="text-stone-500">
                    <span className="font-medium text-stone-700 dark:text-stone-300">Tags:</span> {testProduct.tags.join(', ')}
                  </div>
                )}
                <div className="text-stone-500 truncate">
                  <span className="font-medium text-stone-700 dark:text-stone-300">Thumbnail:</span> {testProduct.thumbnail_url}
                </div>
              </div>
            )}
          </div>

          {/* Result & Customer View column */}
          <div className="lg:col-span-7">
            {testMatchedModel ? (
              <div className="bg-white dark:bg-stone-800 rounded-xl border border-amber-500/40 p-5 shadow-xs">
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-stone-100 dark:border-stone-700 text-xs">
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold">
                    <Check size={16} />
                    <span>Matched: {testMatchedModel.name}</span>
                    {testMatchedModel.isDefault && (
                      <span className="text-[10px] bg-stone-100 dark:bg-stone-700 text-stone-600 dark:text-stone-300 px-1.5 py-0.5 rounded">
                        Default Fallback
                      </span>
                    )}
                  </div>
                  <span className="text-stone-400">Storefront Preview</span>
                </div>

                {/* Customer card layout as seen in ProductModal */}
                <div className="p-4 bg-stone-50 dark:bg-stone-900/80 rounded-xl border border-stone-200 dark:border-stone-700/80 space-y-3">
                  <div className="flex items-start gap-3.5">
                    <img
                      src={testMatchedModel.avatarUrl}
                      alt={testMatchedModel.name}
                      className="w-12 h-12 rounded-full object-cover border border-amber-500/30 shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="space-y-1">
                      <div className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        Fit &amp; Model Reference
                      </div>
                      <div className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        {testMatchedModel.name} is {testMatchedModel.heightFeetInches} wearing Size {getModelCategoryFit(testMatchedModel, testProduct?.category || testProduct?.name || '').sizeWorn}
                      </div>
                      <div className="text-xs text-stone-500 dark:text-stone-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>Height: {testMatchedModel.heightFeetInches} ({testMatchedModel.heightCm} cm)</span>
                        <span aria-hidden="true">·</span>
                        {testMatchedModel.chestInches && (
                          <>
                            <span>Chest: {testMatchedModel.chestInches}"</span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        {testMatchedModel.waistInches && (
                          <>
                            <span>Waist: {testMatchedModel.waistInches}"</span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span>{testMatchedModel.buildDescription}</span>
                      </div>
                    </div>
                  </div>

                  {testMatchedModel.fitNotes && (
                    <div className="text-xs text-stone-600 dark:text-stone-300 italic pt-1 pl-1 border-l-2 border-amber-500/30">
                      "{testMatchedModel.fitNotes}"
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-6 bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 text-center text-stone-500 text-sm">
                No active model matched this product. Add model tags or designate a default model.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Model Roster Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              placeholder="Search model name, tags, or measurements..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div className="text-xs text-stone-500 self-center">
            Showing {filteredModels.length} of {models.length} model profiles
          </div>
        </div>

        {filteredModels.length === 0 ? (
          <div className="p-12 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800">
            <UserCheck size={40} className="mx-auto text-stone-300 dark:text-stone-700 mb-3" />
            <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">No model profiles configured yet</h3>
            <p className="text-xs text-stone-500 mt-1 max-w-sm mx-auto">
              Click "Add Model Profile" to create your own custom model measurements and automatic listing match rules.
            </p>
            <button
              onClick={handleAddNew}
              className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg cursor-pointer"
            >
              Add Model Profile
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredModels.map((model) => {
              const matchedProducts = modelMatchCounts[model.id] || [];
              const isExpanded = expandedMatchedModelId === model.id;

              return (
                <div 
                  key={model.id}
                  className={`bg-white dark:bg-stone-900 border rounded-2xl p-5 shadow-xs flex flex-col justify-between transition-all ${
                    model.isDefault 
                      ? 'border-amber-500/60 ring-1 ring-amber-500/20' 
                      : 'border-stone-200 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700'
                  }`}
                >
                  <div className="space-y-4">
                    {/* Top Row: Avatar, Name, Default Badge */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={model.avatarUrl || PRESET_AVATARS[0].url}
                          alt={model.name}
                          className="w-14 h-14 rounded-full object-cover border-2 border-stone-100 dark:border-stone-800 shadow-xs"
                          referrerPolicy="no-referrer"
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                              {model.name}
                            </h3>
                            {model.pronouns && (
                              <span className="text-xs text-stone-400">({model.pronouns})</span>
                            )}
                          </div>
                          <div className="text-xs text-stone-500">
                            {model.buildDescription || 'Standard build'}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1">
                        {model.isDefault ? (
                          <span className="text-[10px] font-semibold uppercase tracking-wider bg-amber-500/10 text-amber-600 dark:text-amber-400 px-2 py-0.5 rounded-full border border-amber-500/20">
                            Default
                          </span>
                        ) : (
                          <button
                            onClick={() => handleSetDefault(model)}
                            className="text-[10px] text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 transition-colors cursor-pointer"
                            title="Set as fallback model for unmatched listings"
                          >
                            Make Default
                          </button>
                        )}
                        <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                          model.isActive 
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400' 
                            : 'bg-stone-100 text-stone-500'
                        }`}>
                          {model.isActive ? 'Active' : 'Draft'}
                        </span>
                      </div>
                    </div>

                    {/* Measurements Matrix */}
                    <div className="p-3 bg-stone-50 dark:bg-stone-800/60 rounded-xl space-y-2 border border-stone-100 dark:border-stone-800/80">
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="bg-white dark:bg-stone-800 p-2 rounded-lg border border-stone-200/60 dark:border-stone-700/60">
                          <div className="text-[10px] uppercase font-bold text-stone-400">Height</div>
                          <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 font-mono tabular-nums">
                            {model.heightFeetInches}
                          </div>
                          {model.heightCm && (
                            <div className="text-[9px] text-stone-400 font-mono">{model.heightCm} cm</div>
                          )}
                        </div>
                        <div className="bg-white dark:bg-stone-800 p-2 rounded-lg border border-stone-200/60 dark:border-stone-700/60">
                          <div className="text-[10px] uppercase font-bold text-stone-400">Chest</div>
                          <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 font-mono tabular-nums">
                            {model.chestInches ? `${model.chestInches}"` : '—'}
                          </div>
                          <div className="text-[9px] text-stone-400">inches</div>
                        </div>
                        <div className="bg-white dark:bg-stone-800 p-2 rounded-lg border border-stone-200/60 dark:border-stone-700/60">
                          <div className="text-[10px] uppercase font-bold text-stone-400">Waist</div>
                          <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 font-mono tabular-nums">
                            {model.waistInches ? `${model.waistInches}"` : '—'}
                          </div>
                          <div className="text-[9px] text-stone-400">inches</div>
                        </div>
                      </div>

                      {/* Category Size Badges */}
                      <div className="text-xs text-stone-600 dark:text-stone-300 pt-1 space-y-1">
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-stone-400">T-Shirts Size:</span>
                          <span className="font-semibold text-stone-800 dark:text-stone-200">{model.categorySizes?.tshirts || 'L'}</span>
                        </div>
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-stone-400">Hoodies Size:</span>
                          <span className="font-semibold text-stone-800 dark:text-stone-200">{model.categorySizes?.hoodies || 'XL'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Matching Tags */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                        Auto-Match Tags:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {model.matchingTags && model.matchingTags.length > 0 ? (
                          model.matchingTags.map((tag) => (
                            <span 
                              key={tag}
                              className="text-xs px-2 py-0.5 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 rounded-md font-mono"
                            >
                              #{tag}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-stone-400 italic">No tags assigned</span>
                        )}
                      </div>
                    </div>

                    {/* Matched Listings Accordion */}
                    <div className="pt-2 border-t border-stone-100 dark:border-stone-800">
                      <button
                        onClick={() => setExpandedMatchedModelId(isExpanded ? null : model.id)}
                        className="w-full flex items-center justify-between text-xs font-medium text-amber-600 dark:text-amber-400 hover:text-amber-700 cursor-pointer"
                      >
                        <span>
                          {matchedProducts.length} {matchedProducts.length === 1 ? 'listing' : 'listings'} linked to this model
                        </span>
                        <span className="text-[10px] text-stone-400">
                          {isExpanded ? 'Hide' : 'View Listings'}
                        </span>
                      </button>

                      {isExpanded && (
                        <div className="mt-3 p-2 bg-stone-50 dark:bg-stone-800/80 rounded-xl space-y-2 max-h-48 overflow-y-auto">
                          {matchedProducts.length === 0 ? (
                            <div className="text-xs text-stone-400 italic p-1">No products currently matched to this model.</div>
                          ) : (
                            matchedProducts.map(p => (
                              <div key={p.id} className="flex items-center gap-2 text-xs text-stone-700 dark:text-stone-300 p-1 bg-white dark:bg-stone-800 rounded-lg border border-stone-200/50 dark:border-stone-700/50">
                                <img src={p.thumbnail_url} alt="" className="w-6 h-6 rounded object-cover shrink-0" />
                                <span className="truncate flex-1 font-medium">{p.name}</span>
                                <span className="text-[10px] text-stone-400 shrink-0 font-mono">${p.price}</span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions Footer */}
                  <div className="flex items-center justify-end gap-2 pt-4 mt-4 border-t border-stone-100 dark:border-stone-800">
                    {confirmDeleteModelId === model.id ? (
                      <div className="flex items-center justify-between w-full gap-2 bg-red-50 dark:bg-red-950/40 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-800/60">
                        <span className="text-xs font-semibold text-red-700 dark:text-red-300">
                          Delete "{model.name}"?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isDeletingId === model.id}
                            onClick={() => handleDelete(model.id, model.name)}
                            className="px-2.5 py-1 text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {isDeletingId === model.id ? 'Deleting...' : 'Yes, Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteModelId(null)}
                            className="px-2 py-1 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-800 rounded-md transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(model)}
                          className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 transition-colors cursor-pointer"
                          title="Duplicate Model"
                        >
                          <Copy size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteModelId(model.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors cursor-pointer"
                          title="Delete Model"
                        >
                          <Trash2 size={14} />
                          <span>Delete</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEdit(model)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-stone-700 dark:text-stone-200 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 rounded-lg transition-colors cursor-pointer"
                        >
                          <Edit3 size={14} />
                          <span>Edit Model</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Model Modal */}
      {isModalOpen && editingModel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto shadow-2xl">
            <form onSubmit={handleSaveModal} className="p-6 space-y-6">
              {/* Header */}
              <div className="flex items-center justify-between pb-4 border-b border-stone-100 dark:border-stone-800">
                <div className="flex items-center gap-3">
                  <span className="p-2 bg-amber-500/10 text-amber-600 rounded-lg">
                    <Ruler size={20} />
                  </span>
                  <div>
                    <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                      {editingModel.createdAt ? `Edit ${editingModel.name}` : 'Create Photo Model Profile'}
                    </h2>
                    <p className="text-xs text-stone-500">
                      Configure body measurements and automatic product linking rules
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Section 1: Basic Identity & Photo */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  1. Model Identity &amp; Portrait
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      Model Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Marcus, Elena, Liam"
                      value={editingModel.name}
                      onChange={(e) => setEditingModel({ ...editingModel, name: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      Pronouns
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. He/Him, She/Her, They/Them"
                      value={editingModel.pronouns || ''}
                      onChange={(e) => setEditingModel({ ...editingModel, pronouns: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      Build Description
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Athletic / Broad Shoulders"
                      value={editingModel.buildDescription || ''}
                      onChange={(e) => setEditingModel({ ...editingModel, buildDescription: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100"
                    />
                  </div>
                </div>

                {/* Avatar URL + Quick Presets */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Portrait Photo URL
                  </label>
                  <div className="flex items-center gap-3">
                    <img
                      src={editingModel.avatarUrl}
                      alt="Preview"
                      className="w-10 h-10 rounded-full object-cover border border-amber-500/30 shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <input
                      type="url"
                      value={editingModel.avatarUrl}
                      onChange={(e) => setEditingModel({ ...editingModel, avatarUrl: e.target.value })}
                      placeholder="https://..."
                      className="flex-1 px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-[11px] text-stone-400">Quick presets:</span>
                    {PRESET_AVATARS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setEditingModel({ ...editingModel, avatarUrl: p.url })}
                        className="text-[11px] px-2 py-0.5 bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 rounded hover:bg-stone-200 cursor-pointer"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Section 2: Body Measurements */}
              <div className="space-y-4 pt-4 border-t border-stone-100 dark:border-stone-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  2. Body Measurements
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      Height (Ft/In) *
                    </label>
                    <input
                      type="text"
                      placeholder={`e.g. 6'1"`}
                      required
                      value={editingModel.heightFeetInches}
                      onChange={(e) => setEditingModel({ ...editingModel, heightFeetInches: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      Height (cm)
                    </label>
                    <input
                      type="number"
                      placeholder="185"
                      value={editingModel.heightCm || ''}
                      onChange={(e) => setEditingModel({ ...editingModel, heightCm: Number(e.target.value) || undefined })}
                      className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      Chest / Bust (in)
                    </label>
                    <input
                      type="number"
                      placeholder="40"
                      value={editingModel.chestInches || ''}
                      onChange={(e) => setEditingModel({ ...editingModel, chestInches: Number(e.target.value) || undefined })}
                      className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      Waist (in)
                    </label>
                    <input
                      type="number"
                      placeholder="32"
                      value={editingModel.waistInches || ''}
                      onChange={(e) => setEditingModel({ ...editingModel, waistInches: Number(e.target.value) || undefined })}
                      className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      Weight (lbs)
                    </label>
                    <input
                      type="number"
                      placeholder="195"
                      value={editingModel.weightLbs || ''}
                      onChange={(e) => setEditingModel({ ...editingModel, weightLbs: Number(e.target.value) || undefined })}
                      className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Typical Sizes Worn by Garment Category */}
              <div className="space-y-4 pt-4 border-t border-stone-100 dark:border-stone-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  3. Size &amp; Fit Worn by Category
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                      T-Shirts Size Worn
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. L (Relaxed fit)"
                      value={editingModel.categorySizes?.tshirts || ''}
                      onChange={(e) => setEditingModel({
                        ...editingModel,
                        categorySizes: { ...editingModel.categorySizes, tshirts: e.target.value }
                      })}
                      className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                      Hoodies Size Worn
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. XL (Oversized)"
                      value={editingModel.categorySizes?.hoodies || ''}
                      onChange={(e) => setEditingModel({
                        ...editingModel,
                        categorySizes: { ...editingModel.categorySizes, hoodies: e.target.value }
                      })}
                      className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                      Sweatshirts / Crewnecks
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. L (True to size)"
                      value={editingModel.categorySizes?.sweatshirts || ''}
                      onChange={(e) => setEditingModel({
                        ...editingModel,
                        categorySizes: { ...editingModel.categorySizes, sweatshirts: e.target.value }
                      })}
                      className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Customer Fit Notes &amp; Recommendations
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Sleeves rest mid-bicep. True to size for a clean retail drape, size up for streetwear."
                    value={editingModel.fitNotes || ''}
                    onChange={(e) => setEditingModel({ ...editingModel, fitNotes: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              {/* Section 4: Automated Matching Rules */}
              <div className="space-y-4 pt-4 border-t border-stone-100 dark:border-stone-800">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400">
                    4. Universal Listing Auto-Match Rules
                  </h3>
                  <span className="text-[11px] text-amber-600 dark:text-amber-400">
                    Matches listings regardless of graphic printed on them
                  </span>
                </div>

                {/* Tag Matcher */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Matching Tags &amp; Keywords
                  </label>
                  <p className="text-[11px] text-stone-500">
                    If a product's name, category, or tags contain any of these keywords, it automatically receives this model's measurements.
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Type a tag (e.g. marcus, male-model, unisex-tee) and press Enter"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addTag();
                        }
                      }}
                      className="flex-1 px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100"
                    />
                    <button
                      type="button"
                      onClick={addTag}
                      className="px-3 py-2 text-xs font-semibold bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 rounded-lg cursor-pointer"
                    >
                      Add Tag
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {editingModel.matchingTags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 rounded-md border border-amber-200 dark:border-amber-900/40"
                      >
                        #{t}
                        <button
                          type="button"
                          onClick={() => removeTag(t)}
                          className="hover:text-red-500 cursor-pointer"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Image Substring Matcher */}
                <div className="space-y-2 pt-2">
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Matching Mockup Image Substrings (Optional)
                  </label>
                  <p className="text-[11px] text-stone-500">
                    If the product image URL contains any of these substrings (e.g. <code className="font-mono text-stone-600">model_marcus</code> or <code className="font-mono text-stone-600">male_heavy</code>), it links automatically.
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="e.g. model_marcus, athletic_mockup"
                      value={imgSubInput}
                      onChange={(e) => setImgSubInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addImageSubstring();
                        }
                      }}
                      className="flex-1 px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100"
                    />
                    <button
                      type="button"
                      onClick={addImageSubstring}
                      className="px-3 py-2 text-xs font-semibold bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 rounded-lg cursor-pointer"
                    >
                      Add Pattern
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(editingModel.matchingImageSubstrings || []).map((s) => (
                      <span
                        key={s}
                        className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 rounded-md"
                      >
                        {s}
                        <button
                          type="button"
                          onClick={() => removeImageSubstring(s)}
                          className="hover:text-red-500 cursor-pointer"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Default & Active checkboxes */}
                <div className="flex flex-wrap items-center gap-6 pt-3">
                  <label className="flex items-center gap-2 text-xs text-stone-800 dark:text-stone-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingModel.isDefault || false}
                      onChange={(e) => setEditingModel({ ...editingModel, isDefault: e.target.checked })}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span>Set as store default model (used whenever no specific tag matches)</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-stone-800 dark:text-stone-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingModel.isActive}
                      onChange={(e) => setEditingModel({ ...editingModel, isActive: e.target.checked })}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span>Active profile (visible to customers)</span>
                  </label>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between gap-3 pt-6 border-t border-stone-100 dark:border-stone-800">
                {editingModel.createdAt ? (
                  <button
                    type="button"
                    onClick={() => handleDelete(editingModel.id, editingModel.name || 'Model')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/60 rounded-lg cursor-pointer"
                  >
                    <Trash2 size={14} />
                    <span>Delete Profile</span>
                  </button>
                ) : <div />}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 bg-stone-100 dark:bg-stone-800 rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg shadow-sm cursor-pointer"
                  >
                    Save Model Profile
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Automation Configuration Modal */}
      {isAutomationSettingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden">
            <form onSubmit={handleSaveAutomationSettings} className="p-6 space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
                <div className="flex items-center gap-2.5">
                  <span className="p-2 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-lg">
                    <Settings2 size={18} />
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                      Auto-Match Automation Settings
                    </h2>
                    <p className="text-xs text-stone-500">
                      Configure rules and frequency for background model identification
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAutomationSettingsOpen(false)}
                  className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Master Toggle */}
              <div className="p-3.5 bg-stone-50 dark:bg-stone-800/60 rounded-xl border border-stone-200 dark:border-stone-700/80 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-stone-900 dark:text-stone-100">
                    Background Automation Daemon
                  </div>
                  <div className="text-[11px] text-stone-500">
                    Periodically scans new catalog listings and links model profiles automatically
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={autoMatchSettings.enabled}
                  onChange={(e) => setAutoMatchSettings({ ...autoMatchSettings, enabled: e.target.checked })}
                  className="rounded text-amber-600 focus:ring-amber-500 h-4 w-4"
                />
              </div>

              {/* Execution Interval */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Background Scan Frequency
                </label>
                <select
                  value={autoMatchSettings.intervalMinutes}
                  onChange={(e) => setAutoMatchSettings({ ...autoMatchSettings, intervalMinutes: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100"
                >
                  <option value={2}>Every 2 minutes (High frequency)</option>
                  <option value={5}>Every 5 minutes (Recommended)</option>
                  <option value={15}>Every 15 minutes</option>
                  <option value={30}>Every 30 minutes</option>
                  <option value={60}>Every hour</option>
                </select>
              </div>

              {/* Match Criteria */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider">
                  Active Identification Sources
                </div>
                <div className="space-y-2 text-xs text-stone-700 dark:text-stone-300">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoMatchSettings.matchSources.imageIdentifiers}
                      onChange={(e) => setAutoMatchSettings({
                        ...autoMatchSettings,
                        matchSources: { ...autoMatchSettings.matchSources, imageIdentifiers: e.target.checked }
                      })}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span><strong>Image Mockup Filenames &amp; Substrings:</strong> Checks image URLs for patterns like <code className="font-mono text-stone-500">model_marcus</code></span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoMatchSettings.matchSources.tags}
                      onChange={(e) => setAutoMatchSettings({
                        ...autoMatchSettings,
                        matchSources: { ...autoMatchSettings.matchSources, tags: e.target.checked }
                      })}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span><strong>Listing Product Tags:</strong> Matches product tags against model names and keywords</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoMatchSettings.matchSources.modelNamesInTitle}
                      onChange={(e) => setAutoMatchSettings({
                        ...autoMatchSettings,
                        matchSources: { ...autoMatchSettings.matchSources, modelNamesInTitle: e.target.checked }
                      })}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span><strong>Product Title Keywords:</strong> Identifies if a model's name appears directly in the product title</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoMatchSettings.matchSources.variantImages}
                      onChange={(e) => setAutoMatchSettings({
                        ...autoMatchSettings,
                        matchSources: { ...autoMatchSettings.matchSources, variantImages: e.target.checked }
                      })}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span><strong>Variant Image Previews:</strong> Deep scans each variant and color preview file for model tokens</span>
                  </label>
                </div>
              </div>

              {/* Commit Rules */}
              <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                <div className="text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider">
                  Commit Behavior
                </div>
                <div className="space-y-2 text-xs text-stone-700 dark:text-stone-300">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoMatchSettings.autoCommit}
                      onChange={(e) => setAutoMatchSettings({ ...autoMatchSettings, autoCommit: e.target.checked })}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span><strong>Auto-Commit to Cloud Database:</strong> Persist matched product assignments immediately to model profiles</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoMatchSettings.overrideExisting}
                      onChange={(e) => setAutoMatchSettings({ ...autoMatchSettings, overrideExisting: e.target.checked })}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span><strong>Override Existing Links:</strong> Re-assign products that already have a model link if a stronger match is found</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsAutomationSettingsOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 bg-stone-100 dark:bg-stone-800 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg shadow-sm cursor-pointer"
                >
                  Save Configuration
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Audit Logs Drawer / Modal */}
      {isAuditLogsDrawerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl w-full max-w-4xl max-h-[88vh] shadow-2xl flex flex-col overflow-hidden">
            {/* Header */}
            <div className="p-5 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="p-2 bg-amber-500/10 text-amber-600 rounded-lg">
                  <History size={18} />
                </span>
                <div>
                  <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    Automation Match Audit Trail
                  </h2>
                  <p className="text-xs text-stone-500">
                    Showing all automatic model identifications and links
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {auditLogs.length > 0 && (
                  <button
                    onClick={handleClearLogs}
                    className="px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors cursor-pointer"
                  >
                    Clear History
                  </button>
                )}
                <button
                  onClick={() => setIsAuditLogsDrawerOpen(false)}
                  className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Content List */}
            <div className="p-5 overflow-y-auto flex-1 space-y-2.5">
              {auditLogs.length === 0 ? (
                <div className="p-12 text-center text-stone-400">
                  <Cpu size={36} className="mx-auto mb-2 text-stone-300 dark:text-stone-700" />
                  <p className="text-sm font-semibold">No automation logs yet</p>
                  <p className="text-xs mt-1">Click "Run Automation Now" to trigger a background scan across your catalog.</p>
                </div>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 bg-stone-50 dark:bg-stone-800/60 rounded-xl border border-stone-200/80 dark:border-stone-700/80 flex items-center justify-between gap-4 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {log.thumbnailUrl ? (
                        <img src={log.thumbnailUrl} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0 border border-stone-200/60" />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-stone-200 dark:bg-stone-700 flex items-center justify-center shrink-0">
                          <Shirt size={16} className="text-stone-400" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-bold text-stone-900 dark:text-stone-100 truncate">
                          {log.productName}
                        </div>
                        <div className="text-[11px] text-stone-500 flex items-center gap-1.5 mt-0.5">
                          <span className="font-semibold text-amber-600 dark:text-amber-400">
                            → Linked to {log.modelName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono bg-white dark:bg-stone-800 px-1.5 py-0.5 rounded border border-stone-200 dark:border-stone-700">
                            {log.matchedIdentifier}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60">
                          {log.confidence} Match
                        </span>
                        <div className="text-[10px] text-stone-400 font-mono mt-0.5">
                          {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>

                      <button
                        onClick={() => handleUnlink(log.productId, log.modelId, log.productName)}
                        className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-stone-200 dark:hover:bg-stone-700 rounded-lg transition-colors cursor-pointer"
                        title="Unlink product"
                      >
                        <Unlink size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="p-4 bg-stone-50 dark:bg-stone-800/40 border-t border-stone-100 dark:border-stone-800 flex justify-between items-center text-xs text-stone-500">
              <span>{auditLogs.length} total automated match records</span>
              <button
                onClick={() => setIsAuditLogsDrawerOpen(false)}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
