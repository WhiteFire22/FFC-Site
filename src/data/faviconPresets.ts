export interface FaviconPreset {
  id: string;
  name: string;
  description: string;
  svgDataUrl: string;
}

export const FAVICON_PRESETS: FaviconPreset[] = [
  {
    id: 'd20-die',
    name: 'D20 Critical Die',
    description: 'Polyhedral twenty-sided gaming die (Default - Independent from logo)',
    svgDataUrl: `/favicon.svg`
  },
  {
    id: 'crossed-blades',
    name: 'Crossed Mythic Blades',
    description: 'Dual forged steel broadswords with golden pommels',
    svgDataUrl: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="%23181512" stroke="%23d97706" stroke-width="2.5"/><path d="M16 16 L48 48 M48 16 L16 48" stroke="%23d6d3d1" stroke-width="4" stroke-linecap="round"/><path d="M12 52 L18 46 M52 52 L46 46 M12 12 L18 18 M52 12 L46 18" stroke="%23fbbf24" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="32" r="4.5" fill="%23f59e0b" stroke="%23fff" stroke-width="1.5"/></svg>`
  },
  {
    id: 'dragon-shield',
    name: 'Dragon Guardian Shield',
    description: 'Ancient dragon crest framed in gold-embossed steel',
    svgDataUrl: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="%23181512" stroke="%23d97706" stroke-width="2.5"/><path d="M32 10 L48 18 C48 36, 32 52, 32 52 C32 52, 16 36, 16 18 Z" fill="%23b91c1c" stroke="%23fbbf24" stroke-width="2"/><path d="M26 24 C30 20, 38 22, 36 29 C34 35, 25 38, 32 44" fill="none" stroke="%23fef08a" stroke-width="2.5" stroke-linecap="round"/></svg>`
  },
  {
    id: 'arcane-rune',
    name: 'Arcane Flame Sigil',
    description: 'Glowing sorcerer sigil radiating guild energy',
    svgDataUrl: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="%23181512" stroke="%23d97706" stroke-width="2.5"/><circle cx="32" cy="32" r="18" fill="none" stroke="%23f59e0b" stroke-width="2.5"/><polygon points="32,18 44,39 20,39" fill="none" stroke="%23fbbf24" stroke-width="2"/><polygon points="32,46 44,25 20,25" fill="none" stroke="%23fbbf24" stroke-width="2"/><circle cx="32" cy="32" r="4" fill="%23fef08a"/></svg>`
  },
  {
    id: 'tavern-potion',
    name: 'Tavern Elixir Flask',
    description: 'Health & mana potion bubbling with enchantment',
    svgDataUrl: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="%23181512" stroke="%23d97706" stroke-width="2.5"/><path d="M28 14 L36 14 L36 22 C42 25, 46 34, 46 42 C46 50, 40 54, 32 54 C24 54, 18 50, 18 42 C18 34, 22 25, 28 22 Z" fill="%237c2d12" stroke="%23fbbf24" stroke-width="2"/><circle cx="32" cy="40" r="10" fill="%23ea580c"/><circle cx="30" cy="38" r="3" fill="%23fde047"/><rect x="27" y="10" width="10" height="4" rx="1" fill="%23d97706"/></svg>`
  },
  {
    id: 'tactical-hex',
    name: 'Guild Grid Hex',
    description: 'Tabletop tactical battle hex with compass star',
    svgDataUrl: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="%23181512" stroke="%23d97706" stroke-width="2.5"/><polygon points="32,10 52,21.5 52,44.5 32,56 12,44.5 12,21.5" fill="%23292524" stroke="%23fbbf24" stroke-width="2"/><path d="M32 18 L32 48 M17 33 L47 33" stroke="%23f59e0b" stroke-width="1.5" stroke-dasharray="2,2"/><circle cx="32" cy="33" r="5" fill="%23ea580c" stroke="%23fde047" stroke-width="1.5"/></svg>`
  },
  {
    id: 'forge-anvil',
    name: 'Blacksmith Anvil Motif',
    description: 'Traditional anvil icon (Optional preset - not default)',
    svgDataUrl: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="%23181512" stroke="%23d97706" stroke-width="2.5"/><path d="M14 36 L48 36 C50 36, 52 33, 52 31 L24 31 C18 31, 14 34, 14 36 Z" fill="%2378716c"/><path d="M26 48 C27 43, 26 39, 24 36 L40 36 C38 39, 37 43, 38 48 Z" fill="%2357534e"/><path d="M18 52 L46 52 C44 49, 42 48, 39 48 L25 48 C22 49, 20 49, 18 52 Z" fill="%23292524"/><path d="M32 12 C36 18, 42 22, 40 30 C39 34, 35 37, 32 38 C29 37, 25 34, 24 30 C22 22, 28 18, 32 12 Z" fill="%23ea580c"/></svg>`
  }
];
