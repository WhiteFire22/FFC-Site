/**
 * Sanitizes blog post tags by stripping raw HTML fragments, Tailwind/CSS utility
 * class names (both hyphenated and stripped-punctuation forms like "classfontbold"
 * or "textstone700"), and duplicate entries so only clean topic tags are stored or shown.
 */

const EXACT_CSS_HTML_TOKENS = new Set([
  'class',
  'style',
  'strong',
  'em',
  'span',
  'div',
  'blockquote',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'td',
  'th',
  'table',
  'ul',
  'ol',
  'li',
  'pre',
  'code',
  'img',
  'href',
  'src',
  'alt',
  'rel',
  'target',
  'nbsp',
  'amp',
  'quot',
  'italic',
  'bold',
  'semibold',
  'extrabold',
  'underline',
  'nounderline',
  'uppercase',
  'lowercase',
  'capitalize',
  'antialiased',
  'block',
  'inline',
  'inlineblock',
  'flex',
  'inlineflex',
  'grid',
  'hidden',
  'relative',
  'absolute',
  'fixed',
  'sticky',
  'listdisc',
  'listdecimal',
  'listnone',
  'bordercollapse',
  'overflowxauto',
  'overflowhidden',
  'leadingrelaxed',
  'leadingtight',
  'leadingsnug',
  'leadingnormal',
  'leadingnone',
  'trackingwider',
  'trackingwidest',
  'trackingtight',
  'fontbold',
  'fontblack',
  'fontsemibold',
  'fontmedium',
  'fontnormal',
  'fontmono',
  'fontserif',
  'fontsans',
  'fontheading',
  'shadowsm',
  'shadowmd',
  'shadowlg',
  'shadowxl',
  'shadowinner',
  'roundedxl',
  'rounded2xl',
  'rounded3xl',
  'roundedfull',
  'roundedrxl',
  'roundedlxl',
  'roundedlg',
  'roundedmd',
  'transitioncolors',
  'transitionall',
  'cursorpointer',
]);

const CSS_COLOR_NAMES =
  '(?:stone|slate|gray|grey|zinc|neutral|amber|orange|red|rose|emerald|green|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|yellow|lime|white|black|transparent|inherit|current)';

const SINGLE_TOKEN_CSS_PATTERNS: RegExp[] = [
  // HTML attribute syntax with explicit separator (e.g. class-foo, aria-label, data-id, href:...)
  /^(?:class|style|href|src|alt|aria|data)[-_:=][a-z0-9]/i,
  // Smashed "class..." tokens produced when punctuation is stripped from class="..."
  // e.g. classfontbold, classml4, classmy3, classtextxl, classbgamber50, classp4
  /^class(?:font|text|bg|my|mx|mt|mb|ml|mr|px|py|pt|pb|pl|pr|border|rounded|list|italic|flex|grid|overflow|shadow|leading|tracking|space|gap|divide|hover|dark|w\d|h\d|p\d|m\d)[a-z0-9]*$/i,
  // Tailwind color utilities (hyphenated or smashed): text-stone-700, textstone700, bg-amber-50/60, bgamber5060
  new RegExp(
    `^(?:text|bg|border|ring|from|via|to|divide|placeholder|fill|stroke)-?${CSS_COLOR_NAMES}(?:-?\\d{2,3}(?:\\/?\\d{2,3})?)?$`,
    'i'
  ),
  // Tailwind spacing utilities with optional glued HTML tag suffix (e.g. my-3, ml-4, my1strong, px4, py25)
  /^(?:m|p)[xytrbl]?-?\d+(?:\.\d+)?(?:strong|em|span|div|li|ul|ol|h[1-6]|p|a|img|blockquote|table|tr|td|th|pre|code)?$/i,
  // Tailwind font / text / list / leading / tracking / rounded / shadow / border utilities
  /^(?:font)-?(?:thin|extralight|light|normal|medium|semibold|bold|extrabold|black|sans|serif|mono|heading)$/i,
  /^(?:text)-?(?:xs|sm|base|lg|xl|[2-9]xl|left|center|right|justify|wrap|nowrap|balance)$/i,
  /^(?:list)-?(?:disc|decimal|none|inside|outside)$/i,
  /^(?:leading)-?(?:none|tight|snug|normal|relaxed|loose|\d+)$/i,
  /^(?:tracking)-?(?:tighter|tight|normal|wide|wider|widest)$/i,
  /^(?:rounded)-?(?:none|sm|md|lg|xl|2xl|3xl|full|[trbl](?:sm|md|lg|xl|2xl|3xl|full))$/i,
  /^(?:shadow)-?(?:none|2xs|xs|sm|md|lg|xl|2xl|inner)$/i,
  /^(?:border)-?(?:l|r|t|b|x|y|collapse|separate|none|solid|dashed|dotted)(?:-?\d+)?$/i,
  /^border-\d+$/i,
  /^(?:w|h|min-?w|min-?h|max-?w|max-?h|gap|space-?x|space-?y)-?(?:full|screen|auto|fit|min|max|\d+(?:px|rem|em)?)$/i,
  /^(?:overflow)-?(?:auto|hidden|clip|visible|scroll|x-?auto|y-?auto|x-?hidden|y-?hidden)$/i,
  /^(?:divide)-?(?:x|y|solid|dashed|dotted|none)(?:-?\d+)?$/i,
  /^(?:backdrop)-?(?:blur|brightness|contrast|grayscale|invert|opacity|saturate|sepia)(?:-?[a-z0-9]+)?$/i,
  /^(?:transition)-?(?:none|all|colors|opacity|shadow|transform)$/i,
  /^(?:duration|delay|opacity|scale|rotate|translate-?[xy]?|z)-?\d+$/i,
  /^(?:hover|focus|active|dark|sm|md|lg|xl|2xl):/i,
  /^(?:hover|focus|dark)(?:bg|text|border)[a-z0-9]+$/i,
  // Number glued directly to an HTML tag name (e.g. my1strong, 700em, 900span)
  /\d+(?:strong|blockquote|thead|tbody|span|div|code|pre|table)$/i,
];

function isSingleCssOrHtmlToken(token: string): boolean {
  const lower = token.toLowerCase();
  const compactLower = lower.replace(/[_-]+/g, '');
  if (EXACT_CSS_HTML_TOKENS.has(compactLower)) return true;

  for (const pattern of SINGLE_TOKEN_CSS_PATTERNS) {
    if (pattern.test(lower) || pattern.test(compactLower)) {
      return true;
    }
  }
  return false;
}

/**
 * Strips HTML tags, entities, and raw URLs from content before keyword/tag extraction.
 */
export function stripHtmlForKeywordExtraction(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Returns true if the given tag string looks like a raw CSS/Tailwind class or HTML fragment.
 */
export function isRawCssOrHtmlTag(raw: string): boolean {
  if (!raw || typeof raw !== 'string') return true;
  const cleaned = raw.trim().replace(/^#+/, '').trim();
  if (!cleaned || cleaned.length < 2 || cleaned.length > 48) return true;

  // Reject purely numeric tags or raw HTML/attribute characters
  if (/^\d+$/.test(cleaned)) return true;
  if (/[<>="']/.test(cleaned)) return true;

  // Multi-word topic tags (e.g. "Classic Fantasy", "Boss Encounters") are only rejected
  // if every individual word is a CSS/HTML utility token (e.g. "font-bold text-stone-700").
  if (/\s/.test(cleaned)) {
    const parts = cleaned.split(/\s+/).filter(Boolean);
    return parts.length > 0 && parts.every((part) => isSingleCssOrHtmlToken(part));
  }

  return isSingleCssOrHtmlToken(cleaned);
}

/**
 * Normalizes a single tag string and returns null if it is invalid or a CSS/HTML artifact.
 */
export function sanitizeBlogTag(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;
  if (isRawCssOrHtmlTag(cleaned)) return null;
  return cleaned;
}

/**
 * Filters and deduplicates a blog post's tag array, stripping raw CSS class names and HTML artifacts.
 */
export function sanitizeBlogTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of tags) {
    const clean = sanitizeBlogTag(item);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }

  return result;
}
