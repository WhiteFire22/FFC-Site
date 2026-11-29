import React, { useEffect } from 'react';
import { SeoMetadata } from '../utils/seoUtils';

interface PageSEOProps extends Partial<SeoMetadata> {
  title?: string;
  description?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  canonical?: string;
  noindex?: boolean;
}

/**
 * PageSEO component utilizing React 19 built-in <title> and <meta> tags,
 * complemented with direct head synchronization for seamless SPA navigation.
 */
export default function PageSEO({
  title = 'Fantasy Forge Creations | Original Fantasy Apparel for Tabletop RPG Players',
  description = 'Original fantasy art tees and hoodies for tabletop RPG players. Multiple fits, youth sizes, and soft prints designed by an active player.',
  ogTitle,
  ogDescription,
  ogImage = 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
  canonical,
  noindex = false
}: PageSEOProps) {
  const finalOgTitle = ogTitle || title;
  const finalOgDescription = ogDescription || description;
  const cleanCanonical = (canonical || 'https://fantasyforge.pro/').split('?')[0].split('#')[0];

  useEffect(() => {
    if (typeof document === 'undefined') return;

    // Keep track of original values to restore on unmount if needed
    const prevTitle = document.title;
    const descEl = document.querySelector('meta[name="description"]');
    const prevDesc = descEl?.getAttribute('content') || '';
    const ogTitleEl = document.querySelector('meta[property="og:title"]');
    const prevOgTitle = ogTitleEl?.getAttribute('content') || '';
    const ogDescEl = document.querySelector('meta[property="og:description"]');
    const prevOgDesc = ogDescEl?.getAttribute('content') || '';
    const ogImgEl = document.querySelector('meta[property="og:image"]');
    const prevOgImg = ogImgEl?.getAttribute('content') || '';
    const ogUrlEl = document.querySelector('meta[property="og:url"]');
    const prevOgUrl = ogUrlEl?.getAttribute('content') || '';
    const canonicalEl = document.querySelector('link[rel="canonical"]');
    const prevCanonical = canonicalEl?.getAttribute('href') || '';
    const robotsEl = document.querySelector('meta[name="robots"]');
    const prevRobots = robotsEl?.getAttribute('content') || '';

    // Direct synchronous DOM updates for instant address bar & browser tab accuracy
    document.title = title;

    const setMetaTag = (attrName: string, attrVal: string, content: string) => {
      let el = document.querySelector(`meta[${attrName}="${attrVal}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, attrVal);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const removeMetaTag = (attrName: string, attrVal: string) => {
      const el = document.querySelector(`meta[${attrName}="${attrVal}"]`);
      if (el) el.remove();
    };

    const setLinkTag = (relVal: string, hrefVal: string) => {
      let el = document.querySelector(`link[rel="${relVal}"]`);
      if (!el) {
        el = document.createElement('link');
        el.setAttribute('rel', relVal);
        document.head.appendChild(el);
      }
      el.setAttribute('href', hrefVal);
    };

    setMetaTag('name', 'description', description);
    setMetaTag('property', 'og:title', finalOgTitle);
    setMetaTag('property', 'og:description', finalOgDescription);
    setMetaTag('property', 'og:url', cleanCanonical);
    if (ogImage) {
      setMetaTag('property', 'og:image', ogImage);
    }
    setLinkTag('canonical', cleanCanonical);

    if (noindex) {
      setMetaTag('name', 'robots', 'noindex, nofollow');
    } else {
      setMetaTag('name', 'robots', 'index, follow');
    }

    return () => {
      // Revert if component unmounts
      if (prevTitle) document.title = prevTitle;
      if (prevDesc) setMetaTag('name', 'description', prevDesc);
      if (prevOgTitle) setMetaTag('property', 'og:title', prevOgTitle);
      if (prevOgDesc) setMetaTag('property', 'og:description', prevOgDesc);
      if (prevOgImg) setMetaTag('property', 'og:image', prevOgImg);
      if (prevOgUrl) setMetaTag('property', 'og:url', prevOgUrl);
      if (prevCanonical) setLinkTag('canonical', prevCanonical);
      if (prevRobots) {
        setMetaTag('name', 'robots', prevRobots);
      } else {
        removeMetaTag('name', 'robots');
      }
    };
  }, [title, description, finalOgTitle, finalOgDescription, ogImage, cleanCanonical, noindex]);

  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta property="og:title" content={finalOgTitle} />
      <meta property="og:description" content={finalOgDescription} />
      <meta property="og:url" content={cleanCanonical} />
      {ogImage && <meta property="og:image" content={ogImage} />}
      <link rel="canonical" href={cleanCanonical} />
      <meta name="robots" content={noindex ? "noindex, nofollow" : "index, follow"} />
    </>
  );
}

