import { BlogPost } from '../types';
import { sanitizeHtml } from '../lib/sanitize';
import { sanitizeBlogTags } from './blogTagSanitizer';

export function resolveThematicImageUrl(url?: string, contextText?: string): string {
  if (!url || typeof url !== 'string') {
    const lower = (contextText || '').toLowerCase();
    if (lower.includes('dune') || lower.includes('desert') || lower.includes('sand') || lower.includes('wastes') || lower.includes('oasis')) {
      return 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=1200&auto=format&fit=crop&q=80';
    }
    if (lower.includes('water') || lower.includes('font') || lower.includes('pool') || lower.includes('river') || lower.includes('ocean')) {
      return 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1200&auto=format&fit=crop&q=80';
    }
    if (lower.includes('prism') || lower.includes('sun') || lower.includes('solar') || lower.includes('crystal') || lower.includes('light')) {
      return 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1200&auto=format&fit=crop&q=80';
    }
    if (lower.includes('dungeon') || lower.includes('dragon') || lower.includes('battlemap') || lower.includes('dice') || lower.includes('sanctum')) {
      return 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=1200&auto=format&fit=crop&q=80';
    }
    if (lower.includes('hoodie') || lower.includes('apparel') || lower.includes('shirt') || lower.includes('clothing') || lower.includes('fleece')) {
      return 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1200&auto=format&fit=crop&q=80';
    }
    return 'https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=1200&auto=format&fit=crop&q=80';
  }

  const clean = url.trim();
  if (
    (clean.startsWith('http://') ||
     clean.startsWith('https://') ||
     clean.startsWith('//') ||
     clean.startsWith('/') ||
     clean.startsWith('./') ||
     clean.startsWith('uploads/') ||
     clean.startsWith('data:image/') ||
     clean.startsWith('blob:') ||
     clean.startsWith('www.') ||
     /\.(jpe?g|png|webp|gif|svg|avif|bmp)(\?.*)?$/i.test(clean)) &&
    !clean.includes('YOUR_') &&
    !clean.includes('_HERE') &&
    !clean.includes('PLACEHOLDER') &&
    clean !== '#'
  ) {
    if (clean.startsWith('www.')) return `https://${clean}`;
    if (clean.startsWith('uploads/')) return `/${clean}`;
    return clean;
  }

  const lower = ((contextText || '') + ' ' + clean).toLowerCase();
  if (lower.includes('dune') || lower.includes('desert') || lower.includes('sand') || lower.includes('wastes') || lower.includes('oasis')) {
    return 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=1200&auto=format&fit=crop&q=80';
  }
  if (lower.includes('water') || lower.includes('font') || lower.includes('pool') || lower.includes('river') || lower.includes('ocean')) {
    return 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1200&auto=format&fit=crop&q=80';
  }
  if (lower.includes('prism') || lower.includes('sun') || lower.includes('solar') || lower.includes('crystal') || lower.includes('light')) {
    return 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1200&auto=format&fit=crop&q=80';
  }
  if (lower.includes('dungeon') || lower.includes('dragon') || lower.includes('battlemap') || lower.includes('dice') || lower.includes('sanctum')) {
    return 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=1200&auto=format&fit=crop&q=80';
  }
  if (lower.includes('hoodie') || lower.includes('apparel') || lower.includes('shirt') || lower.includes('clothing') || lower.includes('fleece')) {
    return 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1200&auto=format&fit=crop&q=80';
  }
  return 'https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=1200&auto=format&fit=crop&q=80';
}

export function formatMarkdownToHtml(text: string): string {
  if (!text || typeof text !== 'string') return '';
  let html = text;

  // 1. Fenced Code Blocks
  html = html.replace(/```([a-z0-9_-]*)\r?\n([\s\S]*?)```/gim, (_match, _lang, code) => {
    const cleanCode = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `<pre class="my-6 p-4 bg-stone-950 text-amber-300 font-mono text-xs rounded-2xl border border-stone-800 overflow-x-auto leading-relaxed shadow-inner"><code>${cleanCode}</code></pre>`;
  });

  // 2. Markdown Tables
  const tableRegex = /((?:^[ \t]*\|[^\n]+\|[ \t]*\r?\n)(?:^[ \t]*\|[-: |]+[ \t]*\r?\n)(?:^[ \t]*\|[^\n]+\|[ \t]*\r?\n?)+)/gm;
  html = html.replace(tableRegex, (tableMatch) => {
    const lines = tableMatch.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 3) return tableMatch;
    
    const parseRow = (line: string) => line.split('|').map(c => c.trim()).filter((_, idx, arr) => idx > 0 && idx < arr.length - 1);
    const headers = parseRow(lines[0]);
    const dataRows = lines.slice(2).map(parseRow);

    const thead = `<thead class="bg-amber-100/90 text-stone-900 font-bold border-b border-amber-300"><tr>${headers.map(h => `<th class="px-4 py-2.5 text-left text-xs uppercase tracking-wider font-mono">${h}</th>`).join('')}</tr></thead>`;
    const tbody = `<tbody class="divide-y divide-stone-200 text-xs">${dataRows.map(row => `<tr class="hover:bg-amber-50/50 transition-colors">${row.map(cell => `<td class="px-4 py-2.5 text-stone-800">${cell}</td>`).join('')}</tr>`).join('')}</tbody>`;

    return `<div class="overflow-x-auto my-6 rounded-2xl border border-amber-200 shadow-sm bg-white"><table class="w-full border-collapse">${thead}${tbody}</table></div>`;
  });

  // 3. Headings
  html = html.replace(/^### (.*$)/gim, '<h3 class="text-xl font-black text-stone-900 mt-6 mb-2">$1</h3>');
  html = html.replace(/^## (.*$)/gim, '<h2 class="text-2xl font-black text-stone-900 mt-8 mb-3">$1</h2>');
  html = html.replace(/^# (.*$)/gim, '<h1 class="text-3xl font-black text-stone-900 mt-10 mb-4">$1</h1>');

  // 4. Blockquotes
  html = html.replace(/^> (.*$)/gim, '<blockquote class="border-l-4 border-amber-500 pl-4 py-2 my-4 italic text-stone-700 bg-amber-50/60 rounded-r-xl font-serif">$1</blockquote>');

  // 5. Images
  html = html.replace(/!\[(.*?)\]\((.*?)\)/g, (_match, alt, url) => {
    const resolvedUrl = resolveThematicImageUrl(url.trim(), alt);
    const altHtml = alt ? `<p class="text-center text-xs text-stone-400 dark:text-stone-500 mt-1.5 italic font-mono">${alt}</p>` : '';
    const cleanAlt = (alt || '').trim();
    const isMap = cleanAlt.toLowerCase().includes('map') || resolvedUrl.toLowerCase().includes('map') || cleanAlt.toLowerCase().includes('sanctum');
    const safeName = (cleanAlt || 'chronicle-asset').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'campaign-asset';
    const filename = safeName.endsWith('.png') || safeName.endsWith('.jpg') ? safeName : `${safeName}.png`;
    const downloadHref = `/api/download-asset?url=${encodeURIComponent(resolvedUrl)}&filename=${encodeURIComponent(filename)}`;
    const downloadActionHtml = `
      <div class="mt-2.5 flex items-center justify-center gap-2">
        <a href="${downloadHref}" download="${filename}" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold font-mono bg-amber-600 hover:bg-amber-500 text-white transition-all shadow-sm hover:scale-102 active:scale-95 cursor-pointer no-underline">
          <span>📥 Download ${isMap ? 'Map (PNG)' : 'Image (PNG)'}</span>
        </a>
      </div>
    `;
    return `<div class="my-6 space-y-2"><img src="${resolvedUrl}" alt="${alt || 'Story visual'}" class="w-full max-h-[500px] object-cover rounded-2xl border border-stone-200 dark:border-stone-800 shadow-md animate-fadeIn" referrerPolicy="no-referrer"/>${altHtml}${downloadActionHtml}</div>`;
  });

  // 6. Bold & Italics
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-stone-900">$1</strong>');
  html = html.replace(/\*(.*?)\*/g, '<em class="italic">$1</em>');

  // 7. Bullet Lists
  html = html.replace(/^\s*[-*]\s+(.*$)/gim, '<li class="ml-4 list-disc text-stone-700 my-1">$1</li>');

  // 8. Paragraphs
  const parts = html.split(/\n\s*\n/);
  const formatted = parts.map(p => {
    const trimmed = p.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('<h') || trimmed.startsWith('<blockquote') || trimmed.startsWith('<div') || trimmed.startsWith('<li') || trimmed.startsWith('<pre') || trimmed.startsWith('<table')) {
      return trimmed;
    }
    return `<p class="my-3 text-stone-700 leading-relaxed">${trimmed.replace(/\n/g, '<br/>')}</p>`;
  }).join('');

  return sanitizeHtml(formatted);
}

/**
 * Resilient JSON Parser that fixes common copy-paste errors:
 * - Markdown code fences (```json ... ```)
 * - Smart / curly quotes (“ ” ‘ ’)
 * - Trailing commas before } or ]
 * - Unescaped literal newlines in JSON strings
 * - Single quotes or unquoted keys
 * - Leading / trailing comments and extra chatter
 */
export function cleanAndParseJsonString(raw: string): any {
  if (!raw || typeof raw !== 'string') return null;
  let text = raw.trim();

  // Strip markdown code fences
  text = text.replace(/^```[a-z0-9_-]*\s*/i, '').replace(/\s*```$/, '').trim();

  // Normalize all variations of smart/curly quotes
  text = text
    .replace(/[\u201C\u201D\u201E\u201F\u2033\u2036]/g, '"')
    .replace(/[\u2018\u2019\u201A\u201B\u2032\u2035]/g, "'");

  // Extract from outermost braces or brackets
  const firstBrace = text.indexOf('{');
  const firstBracket = text.indexOf('[');
  let startIdx = -1;
  let endIdx = -1;

  if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
    startIdx = firstBrace;
    endIdx = text.lastIndexOf('}');
  } else if (firstBracket !== -1) {
    startIdx = firstBracket;
    endIdx = text.lastIndexOf(']');
  }

  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    text = text.substring(startIdx, endIdx + 1);
  }

  // Remove trailing commas before closing braces/brackets
  text = text.replace(/,\s*([}\]])/g, '$1');

  // Attempt 1: Standard JSON parse
  try {
    return JSON.parse(text);
  } catch (err1) {
    // Attempt 2: Escape literal newlines and control characters inside double-quoted strings
    try {
      const fixedNewlines = text.replace(/"([^"\\]*(?:\\.[^"\\]*)*)"/gs, (match) => {
        return match
          .replace(/\r\n/g, '\\n')
          .replace(/\n/g, '\\n')
          .replace(/\r/g, '\\n')
          .replace(/\t/g, '\\t');
      });
      return JSON.parse(fixedNewlines);
    } catch (err2) {
      // Attempt 3: Safe relaxation for unquoted keys, JS comments, and trailing commas without evaluating code
      try {
        const normalized = text
          .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '')
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .replace(/(^|[^:\\])\/\/.*$/gm, '$1')
          .replace(/([{,]\s*)([A-Za-z_$][A-Za-z0-9_$-]*)(\s*:)/g, '$1"$2"$3')
          .replace(/,\s*([}\]])/g, '$1');
        const result = JSON.parse(normalized);
        if (result && typeof result === 'object') {
          return result;
        }
      } catch (err3) {
        // Attempt 4: If single quotes were used, normalize single-quoted keys/values safely and parse as JSON
        try {
          const doubleQuoted = text
            .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '')
            .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_m, inner) => `"${inner.replace(/"/g, '\\"')}"`)
            .replace(/([{,]\s*)([A-Za-z_$][A-Za-z0-9_$-]*)(\s*:)/g, '$1"$2"$3')
            .replace(/,\s*([}\]])/g, '$1');
          return JSON.parse(doubleQuoted);
        } catch (err4) {
          // Could not parse as JSON
          return null;
        }
      }
    }
  }
  return null;
}

/**
 * Universal article importer:
 * Takes ANY string input (JSON, Markdown, plain text, Word copy-paste)
 * and guarantees a complete, beautifully structured BlogPost!
 */
export function parseAnyArticleInput(rawInput: string, fallbackCategory: string = 'Guild Guides'): BlogPost {
  const trimmed = rawInput.trim();
  const parsedJson = cleanAndParseJsonString(trimmed);

  const nowIso = new Date().toISOString();
  const displayDate = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });

  if (parsedJson) {
    // Unwrap if wrapped in article, post, blogPost, or array
    const target = parsedJson.article || parsedJson.post || parsedJson.data || parsedJson.blogPost || 
      (Array.isArray(parsedJson) ? parsedJson[0] : parsedJson);

    if (target && typeof target === 'object') {
      const title = String(target.title || target.heading || target.name || target.headline || target.articleTitle || 'Guild Chronicle').trim();
      const canonicalSlug = String(target.slug || title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      const docId = target.id || canonicalSlug || `article-${Date.now().toString(36)}`;
      const coverImage = resolveThematicImageUrl(target.coverImage || target.imageUrl || target.image, title);
      const excerpt = String(target.excerpt || target.summary || target.description || target.subtitle || target.intro || '').trim() ||
        'An epic chronicled dispatch saved directly to the guild vault.';
      const author = String(target.author || target.authorName || target.by || 'Guild Chronicler').trim();
      const category = String(target.category || target.topic || fallbackCategory).trim();
      const readTime = String(target.readTime || '4 min read').trim();

      let sections: any[] = [];
      if (Array.isArray(target.sections) && target.sections.length > 0) {
        sections = target.sections.map((sec: any, idx: number) => {
          if (sec.type === 'hero') {
            return {
              id: sec.id || `sec-hero-${idx}-${Date.now()}`,
              type: 'hero',
              title: sec.title || title,
              subtitle: sec.subtitle || excerpt,
              imageUrl: resolveThematicImageUrl(sec.imageUrl || (idx === 0 ? coverImage : undefined), sec.title || title),
              backgroundColor: sec.backgroundColor || '#1E1B18',
              textColor: sec.textColor || '#FFFFFF'
            };
          }
          if (sec.type === 'catalog') {
            return {
              id: sec.id || `sec-cat-${idx}-${Date.now()}`,
              type: 'catalog',
              title: sec.title || 'Featured Guild Items',
              subtitle: sec.subtitle || 'Explore related apparel & gear',
              curationMode: sec.curationMode || 'all'
            };
          }
          if (sec.type === 'download') {
            const mapImg = resolveThematicImageUrl(sec.imageUrl || sec.url, sec.title || title);
            return {
              id: sec.id || `sec-download-${idx}-${Date.now()}`,
              type: 'download',
              title: sec.title || 'Predetermined Map & Asset Download',
              subtitle: sec.subtitle || 'Download this high-resolution resource for your campaign.',
              imageUrl: mapImg,
              downloadUrl: sec.downloadUrl || mapImg,
              downloadFileName: sec.downloadFileName || sec.filename || `${(sec.title || 'campaign-map').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`,
              buttonText: sec.buttonText || 'Download Asset (PNG)',
              assetType: sec.assetType || 'battlemap',
              resolution: sec.resolution || '4096 × 4096 UHD',
              fileSize: sec.fileSize || 'High Resolution',
              gridInfo: sec.gridInfo || '30 × 30 Square Grid',
              licenseNote: sec.licenseNote || 'Free for personal & TTRPG use',
              backgroundColor: sec.backgroundColor || '#1E1B18',
              textColor: sec.textColor || '#FFFFFF'
            };
          }
          return {
            id: sec.id || `sec-text-${idx}-${Date.now()}`,
            type: sec.type || 'text',
            title: sec.title || `Section ${idx + 1}`,
            subtitle: sec.subtitle || '',
            content: formatMarkdownToHtml(sec.content || sec.body || sec.text || ''),
            backgroundColor: sec.backgroundColor || '#FFFFFF',
            textColor: sec.textColor || '#1F2937'
          };
        });
      } else {
        const bodyContent = target.content || target.body || target.articleBody || target.text || target.markdown || excerpt;
        sections = [
          {
            id: `sec-hero-${Date.now()}`,
            type: 'hero',
            title,
            subtitle: excerpt,
            imageUrl: coverImage,
            backgroundColor: '#1E1B18',
            textColor: '#FFFFFF'
          },
          {
            id: `sec-body-${Date.now()}`,
            type: 'text',
            title: 'Article Content',
            content: formatMarkdownToHtml(String(bodyContent))
          }
        ];
      }

      return {
        id: docId,
        slug: canonicalSlug || docId,
        title,
        excerpt,
        coverImage,
        author,
        category,
        date: target.date || displayDate,
        readTime,
        status: target.status === 'published' ? 'published' : 'draft',
        createdAt: target.createdAt || nowIso,
        updatedAt: nowIso,
        tags: (() => {
          const clean = sanitizeBlogTags(target.tags);
          return clean.length > 0 ? clean : [category, 'Guild Chronicle'];
        })(),
        sections,
        likes: typeof target.likes === 'number' ? target.likes : 0,
        views: typeof target.views === 'number' ? target.views : 0,
        downloadAsset: target.downloadAsset || target.downloadMap || target.downloadableAsset || undefined,
        downloadAssets: Array.isArray(target.downloadAssets) ? target.downloadAssets : undefined
      };
    }
  }

  // Fallback for Plain Text / Markdown copy-pasting
  const lines = trimmed.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let title = 'Imported Chronicle';
  let excerpt = '';
  let contentStartIndex = 0;

  if (lines.length > 0) {
    // If first line starts with # or Title:
    const firstLine = lines[0].replace(/^#+\s*/, '').replace(/^Title:\s*/i, '').trim();
    if (firstLine) {
      title = firstLine;
      contentStartIndex = 1;
    }
  }

  if (lines.length > contentStartIndex) {
    const secondLine = lines[contentStartIndex].replace(/^Subtitle:\s*/i, '').replace(/^Excerpt:\s*/i, '').trim();
    if (secondLine && !secondLine.startsWith('#')) {
      excerpt = secondLine;
      contentStartIndex++;
    }
  }

  const remainingBody = lines.slice(contentStartIndex).join('\n\n') || trimmed;
  if (!excerpt) {
    excerpt = remainingBody.slice(0, 160).replace(/[#*`_]/g, '') + '...';
  }

  const canonicalSlug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `chronicle-${Date.now().toString(36)}`;
  const docId = canonicalSlug;
  const coverImage = resolveThematicImageUrl(undefined, title);

  return {
    id: docId,
    slug: canonicalSlug,
    title,
    excerpt,
    coverImage,
    author: 'Guild Chronicler',
    category: fallbackCategory,
    date: displayDate,
    readTime: `${Math.max(2, Math.ceil(remainingBody.split(/\s+/).length / 200))} min read`,
    status: 'draft',
    createdAt: nowIso,
    updatedAt: nowIso,
    tags: [fallbackCategory, 'Imported'],
    sections: [
      {
        id: `sec-hero-${Date.now()}`,
        type: 'hero',
        title,
        subtitle: excerpt,
        imageUrl: coverImage,
        backgroundColor: '#1E1B18',
        textColor: '#FFFFFF'
      },
      {
        id: `sec-body-${Date.now()}`,
        type: 'text',
        title: 'Article Content',
        content: formatMarkdownToHtml(remainingBody)
      }
    ],
    likes: 0,
    views: 0
  };
}
