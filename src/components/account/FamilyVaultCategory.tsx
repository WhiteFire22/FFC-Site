import React, { useState } from 'react';
import { Shield, Plus, Edit3, Trash2, Cake, Share2, Settings, Lock, Sparkles, Copy, Check, Download } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { cn } from '../../lib/utils';

const SIZES = {
  Adult: {
    Men: {
      tops: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'],
      bottoms: ['28', '30', '32', '34', '36', '38', '40', '42'],
      shoes: ['6', '7', '8', '9', '10', '11', '12', '13', '14']
    },
    Women: {
      tops: ['XXS', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'],
      bottoms: ['0 (24)', '2 (25)', '4 (26)', '6 (27)', '8 (28)', '10 (30)', '12 (32)', '14 (34)', '16 (36)'],
      shoes: ['5', '5.5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11']
    }
  },
  Kids: {
    tops: ['XS (4-5)', 'S (6-7)', 'M (8)', 'L (10-12)', 'XL (14-16)'],
    bottoms: ['4', '5', '6', '7', '8', '10', '12', '14', '16'],
    shoes: ['11C', '12C', '13C', '1Y', '2Y', '3Y', '4Y', '5Y', '6Y']
  },
  Toddlers: {
    tops: ['2T', '3T', '4T', '5T'],
    bottoms: ['2T', '3T', '4T', '5T'],
    shoes: ['5C', '6C', '7C', '8C', '9C', '10C']
  },
  Baby: {
    tops: ['0-3M', '3-6M', '6-9M', '12M', '18M', '24M'],
    bottoms: ['0-3M', '3-6M', '6-9M', '12M', '18M', '24M'],
    shoes: ['0-3M', '3-6M', '6-12M', '12-18M', '18-24M']
  }
};

const getTopsList = (category: string, gender?: string) => {
  const catData = (SIZES as any)[category];
  if (!catData) return [];
  if (category === 'Adult') {
    const gen = gender === 'Women' ? 'Women' : 'Men';
    return catData[gen]?.tops || [];
  }
  return catData.tops || [];
};

const getBottomsList = (category: string, gender?: string) => {
  const catData = (SIZES as any)[category];
  if (!catData) return [];
  if (category === 'Adult') {
    const gen = gender === 'Women' ? 'Women' : 'Men';
    return catData[gen]?.bottoms || [];
  }
  return catData.bottoms || [];
};

const getShoesList = (category: string, gender?: string) => {
  const catData = (SIZES as any)[category];
  if (!catData) return [];
  if (category === 'Adult') {
    const gen = gender === 'Women' ? 'Women' : 'Men';
    return catData[gen]?.shoes || [];
  }
  return catData.shoes || [];
};

interface FamilyVaultCategoryProps {
  activeSubcategory: string;
  effectiveFamilySizes: any[];
  profile: any;
  user: any;
  updateFamilySizes: (sizes: any[]) => Promise<any>;
  updateBirthdays: (birthdays: any[]) => Promise<any>;
  onNavigate?: (view: string) => void;
}

export default function FamilyVaultCategory({
  activeSubcategory,
  effectiveFamilySizes,
  profile,
  user,
  updateFamilySizes,
  updateBirthdays
}: FamilyVaultCategoryProps) {
  // Vault Form state
  const [showVaultForm, setShowVaultForm] = useState(false);
  const [editingVaultIndex, setEditingVaultIndex] = useState<number | null>(null);
  const [vaultEntry, setVaultEntry] = useState({
    name: '',
    relationship: '',
    category: 'Adult',
    topSize: '',
    bottomSize: '',
    bottomLength: '',
    shoeSize: '',
    birthday: '',
    favoriteColors: '',
    fitPreference: 'Regular',
    gender: 'Men'
  });

  // Birthday state
  const [newBdayName, setNewBdayName] = useState('');
  const [newBdayDate, setNewBdayDate] = useState('');
  const [showBdayForm, setShowBdayForm] = useState(false);

  // Share & Import state
  const [shareCode, setShareCode] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [importCodeInput, setImportCodeInput] = useState('');
  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleAddVaultEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultEntry.name || !vaultEntry.relationship) return;
    const current = [...effectiveFamilySizes];
    
    if (editingVaultIndex !== null) {
      current[editingVaultIndex] = vaultEntry;
    } else {
      current.push(vaultEntry);
    }
    
    await updateFamilySizes(current);
    setVaultEntry({
      name: '',
      relationship: '',
      category: 'Adult',
      topSize: '',
      bottomSize: '',
      bottomLength: '',
      shoeSize: '',
      birthday: '',
      favoriteColors: '',
      fitPreference: 'Regular',
      gender: 'Men'
    });
    setEditingVaultIndex(null);
    setShowVaultForm(false);
  };

  const handleRemoveVaultEntry = async (index: number) => {
    const current = [...effectiveFamilySizes];
    current.splice(index, 1);
    await updateFamilySizes(current);
  };

  const handleAddBirthday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBdayName || !newBdayDate) return;
    const current = profile?.childBirthdays || [];
    await updateBirthdays([...current, { name: newBdayName, date: newBdayDate }]);
    setNewBdayName('');
    setNewBdayDate('');
    setShowBdayForm(false);
  };

  const handleRemoveBirthday = async (index: number) => {
    const current = [...(profile?.childBirthdays || [])];
    current.splice(index, 1);
    await updateBirthdays(current);
  };

  const handleGenerateShareCode = async (member: any) => {
    try {
      const randHex = Math.random().toString(36).substring(2, 8).toUpperCase();
      const code = `SM-${randHex}`;
      const docRef = doc(db, 'shared_members', code);
      await setDoc(docRef, {
        senderId: user?.uid || 'guest',
        senderName: profile?.displayName || user?.displayName || 'Family Adventurer',
        ...member,
        createdAt: new Date().toISOString()
      });
      setShareCode(code);
    } catch (err) {
      console.error("Failed to share member:", err);
    }
  };

  const handleExecuteImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importCodeInput.trim() || !user) return;
    setImporting(true);
    setImportStatus(null);
    try {
      let code = importCodeInput.trim().toUpperCase();
      if (code.includes('SHARE_MEMBER=')) {
        const m = code.match(/SHARE_MEMBER=([^&]+)/i);
        if (m && m[1]) code = m[1];
      }
      const snap = await getDoc(doc(db, 'shared_members', code));
      if (!snap.exists()) {
        setImportStatus({ type: 'error', message: 'No member capsule found with code ' + code });
        return;
      }
      const data = snap.data();
      const current = profile?.familySizes || [];
      const newMember = {
        name: data.name ? `${data.name} (Imported)` : 'Imported Member',
        relationship: data.relationship || 'Other',
        category: data.category || 'Adult',
        topSize: data.topSize || '',
        bottomSize: data.bottomSize || '',
        bottomLength: data.bottomLength || '',
        shoeSize: data.shoeSize || '',
        birthday: data.birthday || '',
        favoriteColors: data.favoriteColors || '',
        fitPreference: data.fitPreference || 'Regular',
        gender: data.gender || 'Men'
      };
      await updateFamilySizes([...current, newMember]);
      setImportStatus({ type: 'success', message: `Imported ${data.name || 'member'} profile successfully!` });
      setImportCodeInput('');
    } catch (err: any) {
      setImportStatus({ type: 'error', message: err?.message || 'Failed to import profile' });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* SUBCATEGORY: SIZING PROFILES */}
      {activeSubcategory === 'profiles' && (
        <div id="vault-section" className="bg-white dark:bg-stone-900 p-6 sm:p-8 rounded-[40px] border border-gray-100 dark:border-stone-800 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-amber-500/10 rounded-2xl flex items-center justify-center text-amber-600 dark:text-amber-400">
                <Shield size={24} />
              </div>
              <div>
                <h3 className="text-xl font-heading font-black text-gray-900 dark:text-stone-100">Family Size Vault</h3>
                <p className="text-xs text-gray-500 dark:text-stone-400">Store apparel and footwear sizing for instant 1-click matching bundles.</p>
              </div>
            </div>
            <button
              onClick={() => {
                setEditingVaultIndex(null);
                setVaultEntry({
                  name: '',
                  relationship: '',
                  category: 'Adult',
                  topSize: '',
                  bottomSize: '',
                  bottomLength: '',
                  shoeSize: '',
                  birthday: '',
                  favoriteColors: '',
                  fitPreference: 'Regular',
                  gender: 'Men'
                });
                setShowVaultForm(!showVaultForm);
              }}
              className="px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-bold text-xs shadow-md transition-all flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Plus size={16} />
              <span>{showVaultForm ? 'Close Form' : 'Add Family Member'}</span>
            </button>
          </div>

          {/* Hub Settings */}
          <div className="p-5 bg-stone-50 dark:bg-stone-850 rounded-2xl border border-stone-200/60 dark:border-stone-750 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-bold text-stone-700 dark:text-stone-300">
              <Settings size={15} className="text-amber-600 dark:text-amber-400" />
              <span>Family Hub Surname:</span>
            </div>
            <input
              type="text"
              value={profile?.familySettings?.familyName || ''}
              onChange={async (e) => {
                const userRef = doc(db, 'users', user.uid);
                await setDoc(userRef, { familySettings: { ...(profile?.familySettings || {}), familyName: e.target.value } }, { merge: true });
              }}
              placeholder="e.g. The Vance Family, Leo's Crew"
              className="w-full sm:max-w-xs text-xs px-3.5 py-2 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl font-bold text-stone-900 dark:text-stone-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          {/* Form */}
          <AnimatePresence>
            {showVaultForm && (
              <motion.form 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handleAddVaultEntry}
                className="p-6 bg-stone-50 dark:bg-stone-850 rounded-3xl border border-stone-200 dark:border-stone-700 space-y-4"
              >
                <h4 className="font-heading font-black text-sm text-stone-900 dark:text-stone-100">
                  {editingVaultIndex !== null ? 'Edit Family Member Presets' : 'Add New Family Member'}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-stone-400 mb-1">Name</label>
                    <input
                      type="text"
                      required
                      value={vaultEntry.name}
                      onChange={(e) => setVaultEntry({ ...vaultEntry, name: e.target.value })}
                      placeholder="e.g. Leo"
                      className="w-full p-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-stone-400 mb-1">Relationship</label>
                    <select
                      required
                      value={vaultEntry.relationship}
                      onChange={(e) => {
                        const rel = e.target.value;
                        let autoGender = vaultEntry.gender || 'Men';
                        if (['Son', 'Father', 'Brother'].includes(rel)) autoGender = 'Men';
                        else if (['Daughter', 'Mother', 'Sister'].includes(rel)) autoGender = 'Women';
                        setVaultEntry({ ...vaultEntry, relationship: rel, gender: autoGender });
                      }}
                      className="w-full p-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold"
                    >
                      <option value="">Select Relationship</option>
                      <option value="Self">Self</option>
                      <option value="Spouse">Spouse</option>
                      <option value="Son">Son</option>
                      <option value="Daughter">Daughter</option>
                      <option value="Father">Father</option>
                      <option value="Mother">Mother</option>
                      <option value="Brother">Brother</option>
                      <option value="Sister">Sister</option>
                      <option value="Grandparent">Grandparent</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {Object.keys(SIZES).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setVaultEntry({ ...vaultEntry, category: cat, topSize: '', bottomSize: '', shoeSize: '' })}
                      className={cn(
                        "py-2 rounded-xl font-bold text-xs border transition-all cursor-pointer",
                        vaultEntry.category === cat
                          ? "bg-amber-600 text-white border-amber-600"
                          : "bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300"
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-stone-400 mb-1">Top Size</label>
                    <select
                      value={vaultEntry.topSize}
                      onChange={(e) => setVaultEntry({ ...vaultEntry, topSize: e.target.value })}
                      className="w-full p-2 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold"
                    >
                      <option value="">Size</option>
                      {getTopsList(vaultEntry.category, vaultEntry.gender).map((s: string) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-stone-400 mb-1">Bottom Size</label>
                    <select
                      value={vaultEntry.bottomSize}
                      onChange={(e) => setVaultEntry({ ...vaultEntry, bottomSize: e.target.value })}
                      className="w-full p-2 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold"
                    >
                      <option value="">Size</option>
                      {getBottomsList(vaultEntry.category, vaultEntry.gender).map((s: string) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-stone-400 mb-1">Shoe Size</label>
                    <select
                      value={vaultEntry.shoeSize}
                      onChange={(e) => setVaultEntry({ ...vaultEntry, shoeSize: e.target.value })}
                      className="w-full p-2 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold"
                    >
                      <option value="">Size</option>
                      {getShoesList(vaultEntry.category, vaultEntry.gender).map((s: string) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-stone-400 mb-1">Fit Preference</label>
                    <select
                      value={vaultEntry.fitPreference}
                      onChange={(e) => setVaultEntry({ ...vaultEntry, fitPreference: e.target.value })}
                      className="w-full p-2 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold"
                    >
                      <option value="Regular">Regular Fit</option>
                      <option value="Slim">Slim / Snug</option>
                      <option value="Relaxed">Comfy & Relaxed</option>
                    </select>
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowVaultForm(false)}
                    className="flex-1 py-2.5 bg-stone-200 dark:bg-stone-750 text-stone-700 dark:text-stone-300 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer"
                  >
                    {editingVaultIndex !== null ? 'Save Sizing Setup' : 'Lock into Vault'}
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Members List */}
          {effectiveFamilySizes.length === 0 ? (
            <div className="py-12 text-center text-stone-400 border border-dashed border-stone-200 dark:border-stone-750 rounded-3xl space-y-3">
              <Shield size={36} className="mx-auto opacity-30" />
              <p className="text-xs font-bold">No family members registered yet.</p>
              <button
                type="button"
                onClick={() => setShowVaultForm(true)}
                className="px-4 py-2 bg-amber-600 text-white rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus size={14} /> Add First Member
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {effectiveFamilySizes.map((member: any, idx: number) => (
                <div
                  key={idx}
                  className="p-5 bg-stone-50 dark:bg-stone-850 rounded-2xl border border-stone-200/80 dark:border-stone-750 space-y-3 relative group"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-heading font-black text-stone-900 dark:text-stone-100 text-base">{member.name}</h4>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300">
                          {member.relationship}
                        </span>
                        <span className="text-[10px] font-bold text-stone-400 uppercase">
                          {member.category} • {member.fitPreference || 'Regular'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleGenerateShareCode(member)}
                        className="p-1.5 text-stone-400 hover:text-amber-600 dark:hover:text-amber-400 rounded-lg cursor-pointer"
                        title="Share member"
                      >
                        <Share2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingVaultIndex(idx);
                          setVaultEntry({ ...member });
                          setShowVaultForm(true);
                        }}
                        className="p-1.5 text-stone-400 hover:text-stone-800 dark:hover:text-stone-100 rounded-lg cursor-pointer"
                        title="Edit member"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveVaultEntry(idx)}
                        className="p-1.5 text-stone-400 hover:text-red-500 rounded-lg cursor-pointer"
                        title="Remove member"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-stone-200/60 dark:border-stone-750 text-center">
                    <div className="p-2 bg-white dark:bg-stone-900 rounded-xl">
                      <span className="block text-[9px] font-black uppercase tracking-wider text-stone-400">Top</span>
                      <span className="text-xs font-black text-stone-800 dark:text-stone-200">{member.topSize || '—'}</span>
                    </div>
                    <div className="p-2 bg-white dark:bg-stone-900 rounded-xl">
                      <span className="block text-[9px] font-black uppercase tracking-wider text-stone-400">Bottom</span>
                      <span className="text-xs font-black text-stone-800 dark:text-stone-200">{member.bottomSize || '—'}</span>
                    </div>
                    <div className="p-2 bg-white dark:bg-stone-900 rounded-xl">
                      <span className="block text-[9px] font-black uppercase tracking-wider text-stone-400">Shoe</span>
                      <span className="text-xs font-black text-stone-800 dark:text-stone-200">{member.shoeSize || '—'}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBCATEGORY: BIRTHDAYS & CELEBRATIONS */}
      {activeSubcategory === 'birthdays' && (
        <div className="bg-white dark:bg-stone-900 p-6 sm:p-8 rounded-[40px] border border-gray-100 dark:border-stone-800 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-100 dark:border-stone-800">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-pink-500/10 rounded-2xl flex items-center justify-center text-pink-600 dark:text-pink-400">
                <Cake size={24} />
              </div>
              <div>
                <h3 className="text-xl font-heading font-black text-gray-900 dark:text-stone-100">
                  Birthdays & Celebrations Codex
                </h3>
                <p className="text-xs text-gray-500 dark:text-stone-400">
                  Track upcoming family celebrations, get reminder notifications, and receive surprise gift discounts.
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowBdayForm(!showBdayForm)}
              className="px-4 py-2.5 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Plus size={16} />
              <span>{showBdayForm ? 'Close Form' : 'Add Birthday'}</span>
            </button>
          </div>

          <AnimatePresence>
            {showBdayForm && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handleAddBirthday}
                className="p-5 bg-pink-50/50 dark:bg-stone-850 rounded-2xl border border-pink-200/60 dark:border-stone-700 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-stone-500 mb-1">Celebrant Name</label>
                    <input
                      type="text"
                      required
                      value={newBdayName}
                      onChange={(e) => setNewBdayName(e.target.value)}
                      placeholder="e.g. Maya"
                      className="w-full text-xs p-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-stone-500 mb-1">Celebration Date</label>
                    <input
                      type="date"
                      required
                      value={newBdayDate}
                      onChange={(e) => setNewBdayDate(e.target.value)}
                      className="w-full text-xs p-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl font-bold"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowBdayForm(false)}
                    className="px-4 py-2 bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Save Birthday
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {(profile?.childBirthdays || []).length === 0 ? (
            <div className="py-12 text-center text-stone-400 border border-dashed border-stone-200 dark:border-stone-750 rounded-3xl space-y-3">
              <Cake size={36} className="mx-auto opacity-30 text-pink-500" />
              <p className="text-xs font-bold">No birthdays pinned to your calendar yet.</p>
              <button
                type="button"
                onClick={() => setShowBdayForm(true)}
                className="px-4 py-2 bg-pink-600 text-white rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus size={14} /> Add Family Birthday
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {(profile?.childBirthdays || []).map((b: any, idx: number) => (
                <div
                  key={idx}
                  className="p-4 bg-stone-50 dark:bg-stone-850 rounded-2xl border border-stone-200 dark:border-stone-750 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-pink-100 dark:bg-pink-950/50 text-pink-600 dark:text-pink-400 flex items-center justify-center font-bold">
                      🎂
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100">{b.name}</h4>
                      <p className="text-xs text-stone-400 font-mono">
                        {new Date(b.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveBirthday(idx)}
                    className="p-1.5 text-stone-400 hover:text-red-500 rounded-lg cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBCATEGORY: SHARE & IMPORT VAULT */}
      {activeSubcategory === 'share' && (
        <div className="bg-white dark:bg-stone-900 p-6 sm:p-8 rounded-[40px] border border-gray-100 dark:border-stone-800 shadow-sm space-y-6">
          <div className="flex items-center gap-3 pb-6 border-b border-gray-100 dark:border-stone-800">
            <div className="w-12 h-12 bg-indigo-500/10 rounded-2xl flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <Share2 size={24} />
            </div>
            <div>
              <h3 className="text-xl font-heading font-black text-gray-900 dark:text-stone-100">
                Share & Import Vault
              </h3>
              <p className="text-xs text-gray-500 dark:text-stone-400">
                Generate secure sharing capsules for family members or import presets from another adventurer.
              </p>
            </div>
          </div>

          {shareCode && (
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  🎉 Member Capsule Code Ready: <span className="font-mono text-sm underline">{shareCode}</span>
                </p>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                  Give this code to friends or family so they can import this profile with 1 click!
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(shareCode);
                  setCopiedShare(true);
                  setTimeout(() => setCopiedShare(false), 2000);
                }}
                className="px-3 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                {copiedShare ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedShare ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>
          )}

          <div className="p-6 bg-stone-50 dark:bg-stone-850 rounded-3xl border border-stone-200 dark:border-stone-750 space-y-4">
            <h4 className="font-heading font-black text-sm text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <Download size={16} className="text-indigo-600 dark:text-indigo-400" />
              <span>Import Shared Member Capsule</span>
            </h4>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Paste a capsule code (e.g., <code className="font-mono bg-stone-200 dark:bg-stone-750 px-1 py-0.5 rounded">SM-AB12CD</code>) or share URL:
            </p>

            <form onSubmit={handleExecuteImport} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={importCodeInput}
                onChange={(e) => setImportCodeInput(e.target.value)}
                placeholder="SM-XXXXXX or share URL"
                className="flex-1 text-xs px-3.5 py-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl font-mono uppercase focus:outline-none focus:border-indigo-500 min-h-[42px]"
              />
              <button
                type="submit"
                disabled={importing}
                className="w-full sm:w-auto px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold cursor-pointer transition-all shadow-md shrink-0 min-h-[42px] flex items-center justify-center gap-1.5"
              >
                {importing ? 'Importing...' : 'Import Profile'}
              </button>
            </form>

            {importStatus && (
              <p className={cn(
                "text-xs font-bold",
                importStatus.type === 'success' ? "text-emerald-600" : "text-red-500"
              )}>
                {importStatus.message}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
