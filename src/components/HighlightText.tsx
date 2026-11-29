import React from 'react';

interface HighlightTextProps {
  text: string;
  highlight: string;
  className?: string;
  highlightClassName?: string;
}

/**
 * Splits text into non-matching and matching segments based on search query.
 */
export function highlightTextParts(text: string, highlight: string) {
  const strText = String(text ?? '');
  if (!strText || !highlight || !highlight.trim()) {
    return [{ text: strText, isMatch: false }];
  }

  // Escape special regex characters in the search term
  const escapedTerms = highlight
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

  if (escapedTerms.length === 0) {
    return [{ text: strText, isMatch: false }];
  }

  const pattern = new RegExp(`(${escapedTerms.join('|')})`, 'gi');
  const parts: { text: string; isMatch: boolean }[] = [];
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(strText)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: strText.substring(lastIndex, match.index), isMatch: false });
    }
    parts.push({ text: match[0], isMatch: true });
    lastIndex = pattern.lastIndex;
    if (match[0].length === 0) {
      pattern.lastIndex++;
    }
  }

  if (lastIndex < strText.length) {
    parts.push({ text: strText.substring(lastIndex), isMatch: false });
  }

  return parts;
}

/**
 * HighlightText component highlights matched search keywords within text.
 */
export default function HighlightText({
  text,
  highlight,
  className = '',
  highlightClassName = 'bg-amber-300 dark:bg-amber-500/30 text-amber-950 dark:text-amber-200 font-black px-1 py-0.5 rounded border-b-2 border-amber-500 dark:border-amber-400 shadow-2xs'
}: HighlightTextProps) {
  if (!text) return null;
  if (!highlight || !highlight.trim()) {
    return <span className={className}>{text}</span>;
  }

  const parts = highlightTextParts(text, highlight);

  return (
    <span className={className}>
      {parts.map((part, index) =>
        part.isMatch ? (
          <mark key={index} className={highlightClassName}>
            {part.text}
          </mark>
        ) : (
          <React.Fragment key={index}>{part.text}</React.Fragment>
        )
      )}
    </span>
  );
}
