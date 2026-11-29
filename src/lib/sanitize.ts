import DOMPurify from 'dompurify';

/**
 * Robust HTML sanitizer to prevent Cross-Site Scripting (XSS)
 * across article markdown rendering, page builder sections, and product descriptions.
 */
export function sanitizeHtml(dirty: string | undefined | null): string {
  if (!dirty) return '';

  // Configure DOMPurify hooks or options
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS: [
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 
      'p', 'b', 'i', 'strong', 'em', 'u', 's', 'strike', 'small', 'sub', 'sup', 'mark',
      'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'blockquote', 'code', 'pre',
      'a', 'img', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
      'span', 'div', 'section', 'article', 'hr', 'br', 'figure', 'figcaption'
    ],
    ALLOWED_ATTR: [
      'href', 'src', 'alt', 'title', 'class', 'target', 'rel',
      'width', 'height', 'align', 'valign', 'colspan', 'rowspan', 'loading', 'download'
    ],
    ALLOWED_URI_REGEXP: /^(?:(?:(?:https?|mailto|tel|blob):|data:image\/(?:png|jpe?g|gif|webp|avif);base64,)|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
    ADD_ATTR: ['target', 'rel'],
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'svg', 'math'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur', 'style']
  });
}

const HTML_TAG_REGEX = /<\/?(?:p|br|ul|ol|li|strong|b|em|i|u|s|strike|h[1-6]|div|span|a|blockquote|table|thead|tbody|tr|th|td|hr|code|pre|dl|dt|dd|figure|figcaption|img|small|sub|sup|mark)\b[^>]*>/i;
const ESCAPED_HTML_TAG_REGEX = /&lt;\/?(?:p|br|ul|ol|li|strong|b|em|i|u|s|strike|h[1-6]|div|span|a|blockquote|table|thead|tbody|tr|th|td|hr|code|pre)\b[^&]*&gt;/i;
const BLOCK_HTML_TAG_REGEX = /<(?:p|ul|ol|li|h[1-6]|div|table|blockquote|hr|pre|dl|section|article|figure)\b[^>]*>/i;

/**
 * Detects whether a text string contains HTML markup (raw or entity-escaped).
 */
export function containsHtmlTags(text: string | undefined | null): boolean {
  if (!text) return false;
  return HTML_TAG_REGEX.test(text) || ESCAPED_HTML_TAG_REGEX.test(text);
}

/**
 * Converts plain text (paragraphs, bullet lines, numbered lines) into clean semantic HTML.
 */
export function plainTextToHtml(raw: string): string {
  const normalized = raw.replace(/\r\n/g, '\n').trim();
  if (!normalized) return '';

  const lines = normalized.split('\n');
  const blocks: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    // Unordered list lines: -, *, •
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(`<li>${lines[i].trim().replace(/^[-*•]\s+/, '')}</li>`);
        i++;
      }
      blocks.push(`<ul>\n${items.join('\n')}\n</ul>`);
      continue;
    }

    // Ordered list lines: 1. , 2) , etc.
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(`<li>${lines[i].trim().replace(/^\d+[.)]\s+/, '')}</li>`);
        i++;
      }
      blocks.push(`<ol>\n${items.join('\n')}\n</ol>`);
      continue;
    }

    // Regular paragraph lines until blank line or list start
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+[.)]\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push(`<p>${paraLines.join('<br />')}</p>`);
    }
  }

  return blocks.join('\n');
}

/**
 * Prepares product description HTML for safe rendering across all listings.
 * Handles raw HTML, accidentally escaped HTML entities, and plain-text fallbacks (preserving paragraphs and lists).
 */
export function formatProductDescriptionHtml(raw: string | undefined | null): string {
  if (!raw) return '';

  let working = raw.trim();

  // If the string contains entity-escaped HTML tags but no real tags, decode them first
  if (!HTML_TAG_REGEX.test(working) && ESCAPED_HTML_TAG_REGEX.test(working)) {
    working = working
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&');
  }

  // If no block-level HTML tags are present, convert paragraphs/lists/line breaks so text doesn't collapse into one line
  if (!BLOCK_HTML_TAG_REGEX.test(working)) {
    if (/<br\s*\/?>/i.test(working)) {
      working = `<p>${working}</p>`;
    } else {
      working = plainTextToHtml(working);
    }
  }

  return sanitizeHtml(working);
}

/**
 * Strips HTML tags into clean single-line plain text for SEO metadata and schema tags.
 */
export function stripHtmlToPlainText(html: string | undefined | null): string {
  if (!html) return '';
  return html
    .replace(/<\/(p|div|li|h[1-6]|tr|blockquote)>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * HTML sanitizer for email previews and rich-text editors where inline formatting styles
 * and layout tables are needed while blocking scripts, active content, and event handlers.
 */
export function sanitizeEmailHtml(dirty: string | undefined | null): string {
  if (!dirty) return '';

  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS: [
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'p', 'b', 'i', 'strong', 'em', 'u', 's', 'strike', 'small', 'sub', 'sup', 'font',
      'ul', 'ol', 'li', 'blockquote', 'code', 'pre',
      'a', 'img', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'colgroup', 'col',
      'span', 'div', 'section', 'header', 'footer', 'main', 'article', 'center', 'hr', 'br', 'figure', 'figcaption'
    ],
    ALLOWED_ATTR: [
      'href', 'src', 'alt', 'title', 'class', 'target', 'rel', 'style',
      'width', 'height', 'align', 'valign', 'bgcolor', 'color', 'face', 'size',
      'border', 'cellpadding', 'cellspacing', 'colspan', 'rowspan', 'role', 'dir', 'loading'
    ],
    ALLOWED_URI_REGEXP: /^(?:(?:(?:https?|mailto|tel|blob):|data:image\/(?:png|jpe?g|gif|webp|avif);base64,)|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'svg', 'math', 'base', 'meta', 'link'],
    ALLOW_DATA_ATTR: false,
  });
}
