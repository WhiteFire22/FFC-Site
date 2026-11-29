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
      'p', 'b', 'i', 'strong', 'em', 'u', 's', 'strike',
      'ul', 'ol', 'li', 'blockquote', 'code', 'pre',
      'a', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
      'span', 'div', 'hr', 'br', 'figure', 'figcaption'
    ],
    ALLOWED_ATTR: [
      'href', 'src', 'alt', 'title', 'class', 'target', 'rel',
      'width', 'height', 'align', 'valign', 'loading', 'download'
    ],
    ALLOWED_URI_REGEXP: /^(?:(?:(?:https?|mailto|tel|blob):|data:image\/(?:png|jpe?g|gif|webp|avif);base64,)|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
    ADD_ATTR: ['target', 'rel'],
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'svg', 'math'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur', 'style']
  });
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
