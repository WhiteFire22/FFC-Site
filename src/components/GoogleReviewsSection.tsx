import React, { useState } from 'react';
import { 
  Star, 
  ExternalLink, 
  ShieldCheck, 
  ChevronRight, 
  MessageSquare, 
  Sparkles, 
  Award, 
  Settings, 
  CheckCircle2,
  ThumbsUp,
  ArrowRight
} from 'lucide-react';
import { GoogleReview, GoogleReviewsSettings } from '../lib/googleReviews';
import { GoogleGIcon } from './GoogleReviewsModal';
import { cn } from '../lib/utils';

interface GoogleReviewsSectionProps {
  reviews: GoogleReview[];
  settings: GoogleReviewsSettings;
  onOpenModal: () => void;
  isAdmin?: boolean;
  onOpenAdminManager?: () => void;
  layoutVariant?: 'cards' | 'compact' | 'badge';
  showRatingSummary?: boolean;
  showReviewButton?: boolean;
  badgeText?: string;
  maxReviewsToShow?: number;
  filterFeaturedOnly?: boolean;
}

export default function GoogleReviewsSection({
  reviews,
  settings,
  onOpenModal,
  isAdmin = false,
  onOpenAdminManager,
  layoutVariant = 'cards',
  showRatingSummary = true,
  showReviewButton = true,
  badgeText = 'Google Customer Reviews',
  maxReviewsToShow = 6,
  filterFeaturedOnly = false
}: GoogleReviewsSectionProps) {
  const [activeTab, setActiveTab] = useState<'featured' | 'recent'>(filterFeaturedOnly ? 'featured' : 'featured');

  if (!settings.enabled) return null;

  // Filter reviews for showcase
  const actualReviewCount = reviews.length;
  const baseList = filterFeaturedOnly ? reviews.filter(r => r.featured) : reviews;
  const displayedReviews = (activeTab === 'featured' 
    ? baseList.filter(r => r.featured) 
    : baseList
  ).slice(0, maxReviewsToShow);

  // If no featured reviews, fallback to first N reviews
  const listToRender = displayedReviews.length > 0 ? displayedReviews : baseList.slice(0, maxReviewsToShow);

  const renderPlatformBadge = (platform?: string) => {
    const p = platform || 'google';
    if (p === 'etsy') {
      return (
        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-400 border border-orange-500/30 flex items-center gap-1 shadow-2xs">
          <span>Etsy Review</span>
        </span>
      );
    }
    if (p === 'trustpilot') {
      return (
        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1 shadow-2xs">
          <span>Trustpilot</span>
        </span>
      );
    }
    if (p === 'facebook') {
      return (
        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30 flex items-center gap-1 shadow-2xs">
          <span>Facebook</span>
        </span>
      );
    }
    if (p === 'store') {
      return (
        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 flex items-center gap-1 shadow-2xs">
          <ShieldCheck size={10} />
          <span>Verified Order</span>
        </span>
      );
    }
    return (
      <div 
        className="p-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 group-hover:border-amber-500/30 transition-colors flex items-center justify-center shadow-2xs"
        title="Google Verified Review"
      >
        <GoogleGIcon className="w-3.5 h-3.5" />
      </div>
    );
  };

  // Layout 1: Minimal Trust Badge Bar
  if (layoutVariant === 'badge') {
    return (
      <section 
        aria-label="Google Customer Rating"
        className={cn(
          "py-6 px-4 transition-colors relative border-y",
          "bg-stone-100 text-stone-900 border-amber-900/15",
          "dark:bg-stone-950 dark:text-stone-100 dark:border-amber-500/20"
        )}
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-sm flex items-center justify-center">
              <GoogleGIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-serif font-black text-lg text-stone-900 dark:text-stone-100">
                  {settings.showcaseTitle || "Google Customer Rating"}
                </span>
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                  Verified
                </span>
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <div className="flex text-amber-400 gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={14} className="fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <span className="font-bold text-xs text-stone-800 dark:text-stone-200">
                  {settings.googleRating.toFixed(1)} / 5.0
                </span>
                <span className="text-xs text-stone-500 dark:text-stone-400">
                  ({actualReviewCount} verified adventurer {actualReviewCount === 1 ? 'review' : 'reviews'})
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={onOpenModal}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-800 transition-all cursor-pointer shadow-sm"
            >
              Read Customer Reviews
            </button>
            {showReviewButton && (
              <a
                href={settings.googleReviewDirectUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-sm transition-all"
              >
                <GoogleGIcon className="w-3.5 h-3.5" />
                <span>Review Us on Google</span>
                <ExternalLink size={12} />
              </a>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section 
      aria-label="Customer Reviews on Google"
      className={cn(
        "py-16 sm:py-20 px-4 transition-colors relative overflow-hidden border-t",
        // Dual Theme Support: Parchment / Light vs Dark / Forge
        "bg-stone-100 text-stone-900 border-amber-900/15",
        "dark:bg-stone-950 dark:text-stone-100 dark:border-amber-500/20"
      )}
    >
      {/* Google Rich Snippet AggregateRating Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            "name": settings.businessName || "Fantasy Forge Creations",
            "aggregateRating": {
              "@type": "AggregateRating",
              "ratingValue": settings.googleRating || 4.9,
              "reviewCount": actualReviewCount || 1,
              "bestRating": "5",
              "worstRating": "1"
            }
          })
        }}
      />

      {/* Subtle Background Glow Decoration */}
      <div 
        className="absolute top-0 right-1/4 w-96 h-96 bg-amber-400/5 dark:bg-amber-500/10 rounded-full blur-3xl pointer-events-none -z-0"
        aria-hidden="true" 
      />
      <div 
        className="absolute bottom-0 left-1/4 w-80 h-80 bg-orange-400/5 dark:bg-orange-500/10 rounded-full blur-3xl pointer-events-none -z-0"
        aria-hidden="true" 
      />

      <div className="max-w-7xl mx-auto relative z-10">
        
        {/* Top Header & Trust Banner */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-sm">
                <GoogleGIcon className="w-4 h-4" />
                <span className="text-[11px] font-black uppercase tracking-wider text-stone-700 dark:text-stone-300">
                  {badgeText}
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              </div>

              {isAdmin && onOpenAdminManager && (
                <button
                  type="button"
                  onClick={onOpenAdminManager}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/30 transition-all cursor-pointer"
                  title="Configure Google Reviews & Place ID"
                >
                  <Settings size={12} />
                  <span>Admin Settings</span>
                </button>
              )}
            </div>

            <h2 className="font-serif font-black text-2xl sm:text-3xl md:text-4xl text-stone-900 dark:text-stone-100 tracking-tight">
              {settings.showcaseTitle}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-stone-600 dark:text-stone-400 max-w-2xl leading-relaxed">
              {settings.showcaseSubtitle}
            </p>
          </div>

          {/* Rating Summary Card & Action Pill */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {showRatingSummary && (
              <div 
                onClick={onOpenModal}
                className="group cursor-pointer flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white dark:bg-stone-900/90 border border-stone-200/90 dark:border-stone-800 shadow-sm hover:border-amber-500/50 hover:shadow-md transition-all"
              >
                <div className="text-center pr-3 border-r border-stone-200 dark:border-stone-800">
                  <div className="font-serif font-black text-2xl text-stone-900 dark:text-amber-400 leading-none">
                    {settings.googleRating.toFixed(1)}
                  </div>
                  <div className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">
                    Rating
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-0.5 text-amber-400 mb-0.5">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} size={14} className="fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <div className="text-xs font-bold text-stone-700 dark:text-stone-300 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors flex items-center gap-1">
                    <span>{actualReviewCount} verified {actualReviewCount === 1 ? 'review' : 'reviews'}</span>
                    <ChevronRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </div>
            )}

            {/* Leave a Review CTA */}
            {showReviewButton && (
              <a
                href={settings.googleReviewDirectUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl font-bold text-xs bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-md shadow-amber-500/10 hover:shadow-amber-500/20 transition-all hover:scale-105 active:scale-95"
              >
                <GoogleGIcon className="w-4 h-4" />
                <span>Review Us on Google</span>
                <ExternalLink size={13} />
              </a>
            )}
          </div>
        </div>

        {/* Tab Selector: Featured vs All */}
        <div className="flex items-center justify-between gap-4 mb-8 pb-3 border-b border-stone-200 dark:border-stone-800">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('featured')}
              className={cn(
                "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
                activeTab === 'featured'
                  ? "bg-amber-500 text-stone-950 shadow-sm"
                  : "bg-white/80 dark:bg-stone-900 text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 border border-stone-200 dark:border-stone-800"
              )}
            >
              Curated Highlights ({reviews.filter(r => r.featured).length})
            </button>
            <button
              onClick={() => setActiveTab('recent')}
              className={cn(
                "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
                activeTab === 'recent'
                  ? "bg-amber-500 text-stone-950 shadow-sm"
                  : "bg-white/80 dark:bg-stone-900 text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 border border-stone-200 dark:border-stone-800"
              )}
            >
              Recent Chronicles ({reviews.length})
            </button>
          </div>

          <button
            onClick={onOpenModal}
            className="text-xs font-bold text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>View All Reviews Modal</span>
            <ArrowRight size={13} />
          </button>
        </div>

        {/* Reviews Grid */}
        <div className={cn(
          layoutVariant === 'compact'
            ? "flex overflow-x-auto pb-4 gap-4 snap-x no-scrollbar"
            : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        )}>
          {listToRender.map(rev => (
            <article 
              key={rev.id}
              className={cn(
                layoutVariant === 'compact' && "w-80 shrink-0 snap-start",
                "p-6 rounded-2xl border transition-all duration-300 flex flex-col justify-between group",
                // Light parchment card
                "bg-white/90 border-stone-200/90 shadow-sm hover:shadow-md hover:border-amber-500/40",
                // Dark forge card
                "dark:bg-stone-900/85 dark:border-stone-800/90 dark:shadow-none dark:hover:border-amber-500/50"
              )}
            >
              <div>
                {/* Header: Author & Google Badge */}
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3">
                    {rev.authorPhotoUrl ? (
                      <img 
                        src={rev.authorPhotoUrl} 
                        alt={rev.authorName} 
                        className="w-11 h-11 rounded-full object-cover border border-amber-500/30 group-hover:scale-105 transition-transform"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-black flex items-center justify-center text-base border border-amber-500/30">
                        {rev.authorName.charAt(0).toUpperCase()}
                      </div>
                    )}

                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-sm text-stone-900 dark:text-stone-100">
                          {rev.authorName}
                        </span>
                        {rev.isLocalGuide && (
                          <span 
                            className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-700 dark:text-orange-400 border border-orange-500/30"
                            title={`Google Local Guide (Level ${rev.localGuideLevel || 5})`}
                          >
                            <Award size={9} />
                            Guide
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
                        <span>{rev.relativeTimeDescription}</span>
                        {rev.verifiedCustomer && (
                          <>
                            <span>•</span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-0.5">
                              <ShieldCheck size={11} />
                              Verified Order
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Platform Badge (Google, Etsy, Trustpilot, Store Order, etc.) */}
                  <div className="shrink-0 flex items-center gap-1.5">
                    {rev.sourceUrl ? (
                      <a
                        href={rev.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="transition-transform hover:scale-105"
                        title={`View original review on ${rev.platformSource || 'Google'}`}
                      >
                        {renderPlatformBadge(rev.platformSource)}
                      </a>
                    ) : (
                      renderPlatformBadge(rev.platformSource)
                    )}
                  </div>
                </div>

                {/* Star rating */}
                <div className="flex items-center gap-1 mb-3 text-amber-400">
                  {[...Array(5)].map((_, i) => (
                    <Star 
                      key={i} 
                      size={15} 
                      className={cn(
                        i < rev.rating 
                          ? "fill-amber-400 text-amber-400" 
                          : "text-stone-300 dark:text-stone-700"
                      )} 
                    />
                  ))}
                  <span className="ml-1.5 text-xs font-black text-stone-700 dark:text-stone-300">
                    {rev.rating}.0
                  </span>
                </div>

                {/* Review Text */}
                <p className="text-stone-700 dark:text-stone-300 text-xs sm:text-sm leading-relaxed italic font-serif line-clamp-4">
                  "{rev.text}"
                </p>

                {/* Customer Uploaded Gear Photos */}
                {rev.photos && rev.photos.length > 0 && (
                  <div className="flex gap-2 mt-3 pt-2.5 border-t border-stone-100 dark:border-stone-800/80 overflow-x-auto">
                    {rev.photos.map((photo, pIdx) => (
                      <img
                        key={pIdx}
                        src={photo}
                        alt="Customer gear photo"
                        className="w-12 h-12 rounded-lg object-cover border border-amber-500/20 hover:scale-110 transition-transform cursor-pointer shadow-xs shrink-0"
                        onClick={onOpenModal}
                        title="Click to view all photos & reviews"
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Bottom details & optional owner response */}
              <div className="mt-4 pt-3.5 border-t border-stone-100 dark:border-stone-800/80">
                {rev.productMentioned && (
                  <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 truncate mb-1">
                    <span className="text-amber-600 dark:text-amber-400 font-bold">Item: </span>
                    <span>{rev.productMentioned}</span>
                  </div>
                )}

                {rev.responseFromOwner && (
                  <div className="text-[10px] text-stone-500 dark:text-stone-400 italic line-clamp-1 flex items-center gap-1">
                    <Sparkles size={10} className="text-amber-500 shrink-0" />
                    <span className="font-semibold text-amber-700 dark:text-amber-300">Owner replied:</span>
                    <span>"{rev.responseFromOwner.text}"</span>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>

        {/* Bottom Callout & Direct Links */}
        <div className="mt-12 p-6 rounded-2xl bg-white/70 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
              <CheckCircle2 size={20} />
            </div>
            <div>
              <h4 className="font-bold text-sm text-stone-900 dark:text-stone-100">
                100% Genuine Reviews from Real Adventurers
              </h4>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Powered by Google Business Profile & verified store order fulfillment.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onOpenModal}
              className="px-5 py-2.5 rounded-xl font-bold text-xs bg-stone-900 text-white hover:bg-stone-800 dark:bg-stone-800 dark:text-stone-100 dark:hover:bg-stone-700 transition-all cursor-pointer shadow-sm"
            >
              Read All {actualReviewCount} {actualReviewCount === 1 ? 'Review' : 'Reviews'}
            </button>
            <a
              href={settings.googleReviewDirectUrl}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2.5 rounded-xl font-bold text-xs border border-stone-300 dark:border-stone-700 hover:border-amber-500 text-stone-700 dark:text-stone-300 hover:text-amber-600 dark:hover:text-amber-400 transition-all flex items-center gap-1.5"
            >
              <span>Write a Review</span>
              <ExternalLink size={12} />
            </a>
          </div>
        </div>

      </div>
    </section>
  );
}
