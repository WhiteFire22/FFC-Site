import React, { useMemo } from 'react';
import { ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
  href?: string;
  icon?: React.ReactNode;
  active?: boolean;
}

export interface BreadcrumbProps {
  items: BreadcrumbItem[];
  className?: string;
  variant?: 'light' | 'dark' | 'glass';
}

export default function Breadcrumb({ items, className = '', variant = 'light' }: BreadcrumbProps) {
  if (!items || items.length === 0) return null;

  // Generate Schema.org BreadcrumbList JSON-LD structured data for Google Search & AI Crawlers
  const jsonLd = useMemo(() => {
    const origin = 'https://fantasyforge.pro';
    const itemListElement = items.map((item, index) => {
      let itemUrl = item.href 
        ? (item.href.startsWith('http') ? item.href : `${origin}${item.href.startsWith('/') ? '' : '/'}${item.href}`).split('?')[0].split('#')[0]
        : undefined;

      if (!itemUrl) {
        const lower = item.label.toLowerCase();
        if (index === 0 || lower === 'home') {
          itemUrl = `${origin}/`;
        } else if (lower.includes('catalog') || lower.includes('armory') || lower.includes('shop')) {
          itemUrl = `${origin}/catalog`;
        } else if (lower.includes('anvil')) {
          itemUrl = `${origin}/blogs/anvil-and-scroll`;
        } else if (lower.includes('blog') || lower.includes('chronicles')) {
          itemUrl = `${origin}/blogs`;
        } else if (lower.includes('contact')) {
          itemUrl = `${origin}/pages/contact`;
        } else if (lower.includes('gallery') || lower.includes('artifacts')) {
          itemUrl = `${origin}/gallery`;
        } else if (lower.includes('story') || lower.includes('about')) {
          itemUrl = `${origin}/pages/story`;
        } else if (lower.includes('faq') || lower.includes('codex')) {
          itemUrl = `${origin}/pages/faq`;
        } else if (lower.includes('party') || lower.includes('kit') || lower.includes('customizer')) {
          itemUrl = `${origin}/customizer`;
        } else {
          const cleanPathname = typeof window !== 'undefined' ? window.location.pathname.split('?')[0].split('#')[0] : '/';
          itemUrl = `${origin}${cleanPathname || '/'}`;
        }
      }

      return {
        "@type": "ListItem",
        "position": index + 1,
        "name": item.label,
        "item": itemUrl
      };
    });

    return {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": itemListElement
    };
  }, [items]);

  const getVariantStyles = () => {
    switch (variant) {
      case 'dark':
        return {
          container: 'text-stone-300',
          separator: 'text-stone-500',
          link: 'hover:text-amber-300 hover:underline text-stone-300 font-medium',
          active: 'font-bold text-amber-200 bg-amber-950/60 border border-amber-800/60 px-2.5 py-1 rounded-md'
        };
      case 'glass':
        return {
          container: 'text-stone-700 dark:text-stone-300 bg-white/80 dark:bg-stone-900/80 backdrop-blur-md border border-stone-200/80 dark:border-stone-800 px-3 py-1.5 rounded-full shadow-sm',
          separator: 'text-stone-400 dark:text-stone-600',
          link: 'hover:text-amber-800 dark:hover:text-amber-400 hover:underline text-stone-700 dark:text-stone-300 font-medium',
          active: 'font-bold text-amber-900 dark:text-amber-300 bg-amber-100/90 dark:bg-amber-950/60 px-2.5 py-0.5 rounded-full border border-amber-300/80 dark:border-amber-800/80'
        };
      case 'light':
      default:
        return {
          container: 'text-stone-600 dark:text-stone-400',
          separator: 'text-stone-400 dark:text-stone-600',
          link: 'hover:text-amber-800 dark:hover:text-amber-400 hover:underline text-stone-600 dark:text-stone-400 font-medium',
          active: 'font-bold text-stone-900 dark:text-stone-100 bg-stone-100 dark:bg-stone-800 px-2.5 py-0.5 rounded-md border border-stone-200/80 dark:border-stone-700/80'
        };
    }
  };

  const styles = getVariantStyles();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <nav
        aria-label="Breadcrumb"
        className={`flex items-center text-xs overflow-x-auto whitespace-nowrap py-1.5 no-scrollbar ${styles.container} ${className}`}
      >
      <ol className="flex items-center gap-1.5 sm:gap-2">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1 || item.active;

          return (
            <li key={idx} className="inline-flex items-center gap-1.5 sm:gap-2">
              {idx > 0 && (
                <ChevronRight size={13} className={`${styles.separator} shrink-0`} aria-hidden="true" />
              )}

              {isLast ? (
                <span
                  className={`${styles.active} truncate max-w-[160px] sm:max-w-[260px] md:max-w-[360px] inline-flex items-center gap-1`}
                  aria-current="page"
                  title={item.label}
                >
                  {item.icon && <span className="shrink-0">{item.icon}</span>}
                  <span className="truncate">{item.label}</span>
                </span>
              ) : item.onClick ? (
                <button
                  type="button"
                  onClick={item.onClick}
                  className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer max-w-[130px] sm:max-w-[180px] truncate min-h-[44px] py-2 px-1 ${styles.link}`}
                  title={item.label}
                >
                  {item.icon && <span className="shrink-0">{item.icon}</span>}
                  <span className="truncate">{item.label}</span>
                </button>
              ) : item.href ? (
                <a
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 transition-colors max-w-[130px] sm:max-w-[180px] truncate min-h-[44px] py-2 px-1 ${styles.link}`}
                  title={item.label}
                >
                  {item.icon && <span className="shrink-0">{item.icon}</span>}
                  <span className="truncate">{item.label}</span>
                </a>
              ) : (
                <span className={`inline-flex items-center gap-1.5 max-w-[130px] sm:max-w-[180px] truncate font-medium ${styles.container}`}>
                  {item.icon && <span className="shrink-0">{item.icon}</span>}
                  <span className="truncate">{item.label}</span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
    </>
  );
}
