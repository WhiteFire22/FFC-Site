/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Instagram, Copy, Check, Sparkles, Shirt, Flame, Dices, ExternalLink, Hash, Star } from 'lucide-react';
import { GalleryItem } from '../types';
import { getGalleryItemMetadata, getPrintFinishBadge } from '../App';
import { cn } from '../lib/utils';

interface InstagramCaptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: GalleryItem | null;
}

export default function InstagramCaptionModal({ isOpen, onClose, item }: InstagramCaptionModalProps) {
  const [copied, setCopied] = useState(false);
  const [activePresetIndex, setActivePresetIndex] = useState(0);
  const [editedCaption, setEditedCaption] = useState('');

  if (!item) return null;

  const metadata = getGalleryItemMetadata(item);
  const finishBadge = getPrintFinishBadge(metadata.printFinish);
  const itemName = item.name || 'Custom Guild Armor';
  const finishName = finishBadge.shortLabel || metadata.printFinish || 'Guild Screenprint';
  const garmentBase = metadata.baseProduct || 'Artisan Garment';
  const adventurerName = item.userDisplayName || 'Adventurer';

  // Context-aware dynamic caption templates crafted specifically for this artifact
  const generatePresets = () => [
    {
      id: 'campaign',
      label: '🎲 Tabletop Campaign',
      title: 'D&D Campaign Session',
      caption: `Rolled a Nat 20 on the armor upgrade! 🎲⚔️ Just equipped my custom ${itemName} crafted by @fantasyforge with ${finishName} detailing on ${garmentBase}. Ready to slay dragons at tonight's tabletop session!\n\nTagging @fantasyforge for the Hall of Heroes 🛡️✨\n\n#dnd #tabletopgaming #dnd5e #ttrpg #fantasyforge #tabletopaesthetic #geekfashion #dungeonmaster #critrole #tabletoprpg`
    },
    {
      id: 'craftsmanship',
      label: '✨ Artisan Craftsmanship',
      title: 'Print Detail & Quality',
      caption: `The level of craft on this ${itemName} is unmatched. Hand-cured with ${finishBadge.label} on rugged ${garmentBase}—the shine and crisp linework under guild tavern light is unreal! 🔥⚒️\n\nForge your own party equipment with @fantasyforge\n\n#fantasyforge #screenprinting #artisancraft #geekmerch #tabletopapparel #customapparel #dndgear #gamerstyle #fantasyart`
    },
    {
      id: 'flex',
      label: '⚡ Punchy Drip Flex',
      title: 'Short & Punchy',
      caption: `Equipped +5 Charisma with this new ${itemName} drip from @fantasyforge 🛡️✨ What class does this fit best?\n\n#fantasyforge #tabletopdrip #dnd #geekfashion #ttrpg`
    },
    {
      id: 'lore',
      label: '📜 Guild Lore Chronicle',
      title: 'In-Character Guild Log',
      caption: `[Guild Dispatch: Entry #2026]\nAdventurer ${adventurerName} has successfully attuned to the legendary ${itemName}. Forged with ${finishName} enchantments to withstand the harshest dungeon crawls.\n\nCrafted at the guild anvils of @fantasyforge ⚔️🍺\n\n#fantasyforge #tabletoproleplaying #guildarmory #fantasygear #dndcharacter #rpgmerch`
    }
  ];

  const presets = generatePresets();

  useEffect(() => {
    if (presets[activePresetIndex]) {
      setEditedCaption(presets[activePresetIndex].caption);
    }
  }, [activePresetIndex, item]);

  const handleCopy = () => {
    navigator.clipboard.writeText(editedCaption);
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  const handleOpenInstagram = () => {
    // Copy first so user can paste immediately into caption or story
    navigator.clipboard.writeText(editedCaption);
    setCopied(true);
    window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
  };

  const handleReroll = () => {
    const nextIdx = (activePresetIndex + 1) % presets.length;
    setActivePresetIndex(nextIdx);
  };

  // Extract hashtag count
  const hashtagCount = (editedCaption.match(/#[a-zA-Z0-9_]+/g) || []).length;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-stone-950/80 backdrop-blur-sm cursor-pointer"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative w-full max-w-xl bg-white dark:bg-stone-900 rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden z-10 my-8 text-stone-900 dark:text-stone-100"
          >
            {/* Header with Instagram Gradient Accent */}
            <div className="relative bg-gradient-to-r from-purple-600 via-rose-600 to-amber-500 p-5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center shadow-inner">
                  <Instagram size={20} className="text-white" />
                </div>
                <div>
                  <h3 className="font-heading font-black text-base sm:text-lg flex items-center gap-2">
                    <span>Share to Instagram</span>
                    <span className="bg-white/25 text-[10px] font-mono uppercase px-2 py-0.5 rounded-full font-bold">
                      Caption Forge
                    </span>
                  </h3>
                  <p className="text-white/80 text-xs">
                    Context-crafted captions ready to paste into your Post or Story
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center text-white transition-all cursor-pointer"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Product Preview Card */}
              <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-stone-50 dark:bg-stone-800/70 border border-stone-200/80 dark:border-stone-700/60">
                <img
                  src={item.url}
                  alt={item.name}
                  className="w-14 h-14 rounded-xl object-cover border border-stone-200 dark:border-stone-700 shrink-0 shadow-sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-[10px] font-mono font-bold uppercase text-amber-600 dark:text-amber-400">
                      Gear Tagged
                    </span>
                    <span className={cn("text-[9px] font-black uppercase px-2 py-0.5 rounded-full border shadow-xs", finishBadge.badgeClass)}>
                      {finishBadge.shortLabel}
                    </span>
                  </div>
                  <h4 className="text-sm font-black text-stone-900 dark:text-white truncate">
                    {itemName}
                  </h4>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                    Base: <strong className="font-medium text-stone-700 dark:text-stone-300">{garmentBase}</strong> • Handcrafted for {adventurerName}
                  </p>
                </div>
              </div>

              {/* Preset Selector */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-black uppercase tracking-wider text-stone-500 dark:text-stone-400 font-mono flex items-center gap-1.5">
                    <Sparkles size={12} className="text-amber-500" />
                    <span>Choose Caption Tone:</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleReroll}
                    className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:text-amber-500 flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Dices size={12} />
                    <span>Cycle Style</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {presets.map((preset, idx) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setActivePresetIndex(idx)}
                      className={cn(
                        "p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between h-14",
                        activePresetIndex === idx
                          ? "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700/80 shadow-xs ring-1 ring-amber-400/50"
                          : "bg-white dark:bg-stone-800/60 border-stone-200 dark:border-stone-700 hover:border-amber-200"
                      )}
                    >
                      <span className="text-[11px] font-bold truncate block">
                        {preset.label}
                      </span>
                      <span className="text-[9px] text-stone-400 truncate font-mono">
                        {preset.title}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Editable Textarea */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
                  <span className="font-semibold">Edit or customize before copying:</span>
                  <div className="flex items-center gap-2 font-mono text-[10px]">
                    <span className="flex items-center gap-0.5 text-stone-500">
                      <Hash size={11} />
                      {hashtagCount} tags
                    </span>
                    <span>•</span>
                    <span>{editedCaption.length} chars</span>
                  </div>
                </div>

                <div className="relative">
                  <textarea
                    rows={6}
                    value={editedCaption}
                    onChange={(e) => setEditedCaption(e.target.value)}
                    className="w-full p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 text-xs sm:text-sm font-sans leading-relaxed focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors resize-none text-stone-800 dark:text-stone-200 font-medium"
                    placeholder="Crafting your caption..."
                  />
                  {copied && (
                    <div className="absolute top-3 right-3 bg-emerald-500 text-white text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full shadow-md flex items-center gap-1 animate-fadeIn">
                      <Check size={12} />
                      <span>Copied!</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Hall of Heroes Tagging Tip */}
              <div className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/60 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                <Star size={15} className="text-amber-500 shrink-0 mt-0.5 fill-amber-500" />
                <p className="leading-snug">
                  <strong>Tavern Herald Tip:</strong> Tag <strong>@fantasyforge</strong> and hashtag <strong>#fantasyforge</strong> in your Instagram Post or Story! Our guild heralds regularly feature adventurers in our official Hall of Heroes and reward <strong>50 bonus Forge Embers</strong>.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleCopy}
                  className={cn(
                    "w-full sm:flex-1 py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm",
                    copied
                      ? "bg-emerald-600 text-white"
                      : "bg-stone-900 hover:bg-stone-800 text-white dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white"
                  )}
                >
                  {copied ? (
                    <>
                      <Check size={16} />
                      <span>Caption Copied to Clipboard!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={16} />
                      <span>Copy Caption & Hashtags</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleOpenInstagram}
                  className="w-full sm:w-auto py-3 px-5 rounded-xl font-bold text-xs bg-gradient-to-r from-purple-600 via-rose-600 to-amber-500 text-white hover:opacity-95 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md hover:scale-103 active:scale-97 shrink-0"
                  title="Copy caption and open Instagram in a new tab"
                >
                  <Instagram size={16} />
                  <span>Open Instagram</span>
                  <ExternalLink size={12} className="opacity-70" />
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
