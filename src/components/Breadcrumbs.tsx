import React, { useMemo } from 'react';
import { ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
  href?: string;
  active?: boolean;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({ items, className = '' }) => {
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

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <nav aria-label="Breadcrumb" className={`flex items-center gap-1.5 text-xs text-stone-500 font-sans py-2 overflow-x-auto no-scrollbar ${className}`}>
        {items.map((item, index) => {
          const isLast = index === items.length - 1 || item.active;
          return (
            <React.Fragment key={index}>
              {index > 0 && (
                <ChevronRight size={12} className="text-stone-300 shrink-0 select-none" />
              )}
              {item.onClick && !isLast ? (
                <button
                  type="button"
                  onClick={item.onClick}
                  className="hover:text-amber-700 transition-colors cursor-pointer flex items-center gap-1 font-medium hover:underline shrink-0"
                >
                  {index === 0 && <Home size={12} className="shrink-0" />}
                  <span className="truncate max-w-[160px] sm:max-w-[240px]">{item.label}</span>
                </button>
              ) : (
                <span className={`flex items-center gap-1 font-semibold shrink-0 ${isLast ? 'text-stone-900 font-bold' : 'text-stone-500'}`}>
                  {index === 0 && <Home size={12} className="shrink-0 text-stone-400" />}
                  <span className="truncate max-w-[180px] sm:max-w-[300px]">{item.label}</span>
                </span>
              )}
            </React.Fragment>
          );
        })}
      </nav>
    </>
  );
};
