/**
 * 18 Curated Fantasy Forge Themed Avatars for Adventurers
 */

export interface ThemedAvatar {
  id: string;
  name: string;
  title: string;
  category: 'arcane' | 'martial' | 'craft' | 'mythic';
  color: string;
  accentBg: string;
  url: string;
  description: string;
}

export const THEMED_AVATARS: ThemedAvatar[] = [
  {
    id: 'arcane_sorcerer',
    name: 'Arcane Sorcerer',
    title: 'Weaver of Astral Embers',
    category: 'arcane',
    color: '#8B5CF6',
    accentBg: 'bg-purple-950/40 text-purple-300 border-purple-800',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=ArcaneSorcerer&eyebrows=variant02&eyes=variant04&hair=long01&hairColor=4a3b69&skinColor=ecad80',
    description: 'Master of celestial sigils and primordial spellcraft.'
  },
  {
    id: 'valiant_paladin',
    name: 'Valiant Paladin',
    title: 'Oathkeeper of Dawn',
    category: 'martial',
    color: '#F59E0B',
    accentBg: 'bg-amber-950/40 text-amber-300 border-amber-800',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=ValiantPaladin&eyebrows=variant01&eyes=variant01&hair=short02&hairColor=2c1b18&skinColor=f2d3b1',
    description: 'Armored crusader bound by ancient chivalric oaths.'
  },
  {
    id: 'shadow_rogue',
    name: 'Shadow Rogue',
    title: 'Whisper in the Dark',
    category: 'martial',
    color: '#64748B',
    accentBg: 'bg-slate-900/60 text-slate-300 border-slate-700',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=ShadowRogue&eyebrows=variant06&eyes=variant07&hair=short04&hairColor=1a1a1a&skinColor=d08b5b',
    description: 'Stealth infiltrator walking the razor edge between darkness and flame.'
  },
  {
    id: 'forge_blacksmith',
    name: 'Forge Blacksmith',
    title: 'Master of Molten Steel',
    category: 'craft',
    color: '#EA580C',
    accentBg: 'bg-orange-950/40 text-orange-300 border-orange-800',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=ForgeBlacksmith&eyebrows=variant03&eyes=variant05&hair=short05&hairColor=4a2c11&skinColor=e0a370',
    description: 'Craftsman who breathes life and enchantments into tempered battle gear.'
  },
  {
    id: 'dragon_lord',
    name: 'Dragon Sovereign',
    title: 'Scion of the Wyrm',
    category: 'mythic',
    color: '#DC2626',
    accentBg: 'bg-red-950/40 text-red-300 border-red-800',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=DragonLord&eyebrows=variant09&eyes=variant08&hair=short06&hairColor=7a1818&skinColor=c68642',
    description: 'Wielder of draconic fury and volcanic breath.'
  },
  {
    id: 'forest_druid',
    name: 'Verdant Druid',
    title: 'Guardian of Deep Groves',
    category: 'arcane',
    color: '#10B981',
    accentBg: 'bg-emerald-950/40 text-emerald-300 border-emerald-800',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=VerdantDruid&eyebrows=variant04&eyes=variant02&hair=long02&hairColor=1b4332&skinColor=f5d0b5',
    description: 'Attuned to ancient sylvan roots and wilderness shapeshifting.'
  },
  {
    id: 'high_elf_ranger',
    name: 'High Elf Ranger',
    title: 'Eagle-Eyed Scout',
    category: 'martial',
    color: '#059669',
    accentBg: 'bg-teal-950/40 text-teal-300 border-teal-800',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=ElfRanger&eyebrows=variant05&eyes=variant03&hair=long03&hairColor=e9c46a&skinColor=ffe0bd',
    description: 'Peerless marksman whose arrows never stray from their mark.'
  },
  {
    id: 'dwarven_berserker',
    name: 'Dwarven Thane',
    title: 'Iron Mountain Defender',
    category: 'martial',
    color: '#B45309',
    accentBg: 'bg-amber-950/50 text-amber-200 border-amber-800',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=DwarvenThane&eyebrows=variant08&eyes=variant06&hair=short08&hairColor=8c3a00&skinColor=f8d5b8',
    description: 'Unflinching juggernaut who holds cavern walls against any horde.'
  },
  {
    id: 'celestial_valkyrie',
    name: 'Celestial Valkyrie',
    title: 'Herald of the High Heavens',
    category: 'mythic',
    color: '#38BDF8',
    accentBg: 'bg-sky-950/40 text-sky-300 border-sky-800',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=CelestialValkyrie&eyebrows=variant01&eyes=variant09&hair=long05&hairColor=fafafa&skinColor=ffdfba',
    description: 'Soaring warrior leading fallen souls to honored halls.'
  },
  {
    id: 'tavern_bard',
    name: 'Tavern Bard',
    title: 'Chronicler of Epics',
    category: 'arcane',
    color: '#EC4899',
    accentBg: 'bg-pink-950/40 text-pink-300 border-pink-800',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=TavernBard&eyebrows=variant07&eyes=variant10&hair=short10&hairColor=9a3412&skinColor=f1c27d',
    description: 'Charismatic storyteller weaving magic into battle ballads.'
  },
  {
    id: 'alchemical_artificer',
    name: 'Clockwork Artificer',
    title: 'Tinkerer of Arcane Gears',
    category: 'craft',
    color: '#D97706',
    accentBg: 'bg-yellow-950/40 text-yellow-300 border-yellow-800',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=ClockworkArtificer&eyebrows=variant02&eyes=variant11&hair=short12&hairColor=78350f&skinColor=ecc5a8',
    description: 'Inventor mixing volatile potions and clockwork marvels.'
  },
  {
    id: 'frost_knight',
    name: 'Glacial Knight',
    title: 'Warden of the Northern Ice',
    category: 'martial',
    color: '#06B6D4',
    accentBg: 'bg-cyan-950/40 text-cyan-300 border-cyan-800',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=GlacialKnight&eyebrows=variant03&eyes=variant12&hair=short14&hairColor=b0c4de&skinColor=d9e5eb',
    description: 'Chilled warrior bearing armor forged from eternal glaciers.'
  },
  {
    id: 'shadow_necromancer',
    name: 'Dread Necromancer',
    title: 'Shepherd of the Nether',
    category: 'arcane',
    color: '#14B8A6',
    accentBg: 'bg-teal-950/50 text-teal-300 border-teal-800',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=DreadNecromancer&eyebrows=variant06&eyes=variant13&hair=long08&hairColor=18181b&skinColor=cfd8dc',
    description: 'Scholar of spectral lore and souls beyond the veil.'
  },
  {
    id: 'phoenix_monarch',
    name: 'Phoenix Monarch',
    title: 'Reborn of Eternal Flame',
    category: 'mythic',
    color: '#F97316',
    accentBg: 'bg-amber-950/40 text-amber-300 border-amber-800',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=PhoenixMonarch&eyebrows=variant05&eyes=variant14&hair=long10&hairColor=c2410c&skinColor=ffc085',
    description: 'Ever-resilient champion who rises stronger from every defeat.'
  },
  {
    id: 'rune_golem',
    name: 'Rune Guardian',
    title: 'Sentinel of Granite',
    category: 'craft',
    color: '#78716C',
    accentBg: 'bg-stone-900 text-stone-300 border-stone-700',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=RuneGuardian&eyebrows=variant10&eyes=variant15&hair=short16&hairColor=57534e&skinColor=a8a29e',
    description: 'Ancient construct empowered with dormant runic matrices.'
  },
  {
    id: 'mystic_oracle',
    name: 'Mystic Oracle',
    title: 'Seer of Looming Fates',
    category: 'arcane',
    color: '#A855F7',
    accentBg: 'bg-purple-950/50 text-purple-300 border-purple-800',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=MysticOracle&eyebrows=variant04&eyes=variant16&hair=long12&hairColor=3b0764&skinColor=ffdec7',
    description: 'Visionary gazing into branching timelines and portents.'
  },
  {
    id: 'sun_cleric',
    name: 'Sun Cleric',
    title: 'Beacon of Cleansing Light',
    category: 'martial',
    color: '#FBBF24',
    accentBg: 'bg-amber-900/40 text-amber-200 border-amber-700',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=SunCleric&eyebrows=variant01&eyes=variant17&hair=short18&hairColor=d97706&skinColor=fbe7d0',
    description: 'Devoted healer restoring vitality to weary raid parties.'
  },
  {
    id: 'guild_master',
    name: 'Guild Master',
    title: 'High Sovereign of the Forge',
    category: 'mythic',
    color: '#D97706',
    accentBg: 'bg-amber-950/60 text-amber-300 border-amber-600',
    url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=FantasyForgeGuildmaster&eyebrows=variant08&eyes=variant18&hair=short20&hairColor=1c1917&skinColor=e8beac',
    description: 'Supreme commander of the guild halls and ledger.'
  }
];
