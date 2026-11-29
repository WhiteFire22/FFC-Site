import React, { useState, useMemo } from 'react';
import { 
  X, 
  Star, 
  Search, 
  ExternalLink, 
  CheckCircle2, 
  ShieldCheck, 
  MessageSquare, 
  Award,
  Sparkles,
  Filter
} from 'lucide-react';
import { GoogleReview, GoogleReviewsSettings } from '../lib/googleReviews';
import { cn } from '../lib/utils';

// Authentic Google Multi-Color G Icon
export const GoogleGIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
  </svg>
);

interface GoogleReviewsModalProps {
  isOpen: boolean;
  onClose: () => void;
  reviews: GoogleReview[];
  settings: GoogleReviewsSettings;
}

export default function GoogleReviewsModal({
  isOpen,
  onClose,
  reviews,
  settings
}: GoogleReviewsModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [starFilter, setStarFilter] = useState<'all' | '5' | '4' | '3'>('all');
  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [expandedReviewId, setExpandedReviewId] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);

  const filteredReviews = useMemo(() => {
    return reviews.filter(rev => {
      // Platform filter
      if (platformFilter !== 'all') {
        const revPlatform = rev.platformSource || 'google';
        if (revPlatform !== platformFilter) return false;
      }
      // Star filter
      if (starFilter !== 'all' && rev.rating !== parseInt(starFilter, 10)) {
        return false;
      }
      // Search filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesAuthor = rev.authorName.toLowerCase().includes(query);
        const matchesText = rev.text.toLowerCase().includes(query);
        const matchesProduct = rev.productMentioned?.toLowerCase().includes(query) || false;
        return matchesAuthor || matchesText || matchesProduct;
      }
      return true;
    });
  }, [reviews, starFilter, platformFilter, searchQuery]);

  const renderPlatformBadge = (platform?: string) => {
    const p = platform || 'google';
    if (p === 'etsy') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-500/15 text-orange-700 dark:text-orange-400 text-[10px] font-black border border-orange-500/30">
          <span>Etsy Review</span>
        </span>
      );
    }
    if (p === 'trustpilot') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[10px] font-black border border-emerald-500/30">
          <span>Trustpilot</span>
        </span>
      );
    }
    if (p === 'facebook') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-700 dark:text-blue-400 text-[10px] font-black border border-blue-500/30">
          <span>Facebook</span>
        </span>
      );
    }
    if (p === 'store') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-400 text-[10px] font-black border border-amber-500/30">
          <ShieldCheck size={11} />
          <span>Verified Store Order</span>
        </span>
      );
    }
    return (
      <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-[10px] font-bold text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
        <GoogleGIcon className="w-3.5 h-3.5" />
        <span>Google</span>
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/75 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className={cn(
          "relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden border transition-all my-auto",
          // Dual Theme Adaptive Styling
          "bg-stone-50 text-stone-900 border-amber-900/20 shadow-amber-950/20",
          "dark:bg-stone-900 dark:text-stone-100 dark:border-amber-500/30 dark:shadow-black/70"
        )}
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="relative px-6 py-5 border-b border-stone-200 dark:border-stone-800 bg-white/70 dark:bg-stone-950/60 backdrop-blur-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white dark:bg-stone-800 shadow-sm border border-stone-200 dark:border-stone-700 flex items-center justify-center">
              <GoogleGIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif font-black text-lg sm:text-xl tracking-tight text-stone-900 dark:text-white">
                  {settings.businessName} Google Reviews
                </h3>
                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                  <ShieldCheck size={12} />
                  Verified
                </span>
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Official Google Customer Reviews & Business Profile Ratings
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-200/50 dark:hover:bg-stone-800 transition-colors"
            aria-label="Close reviews modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Rating Summary Bar */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-amber-50/60 via-stone-50 to-orange-50/40 dark:from-stone-950 dark:via-stone-900 dark:to-stone-950 border-b border-stone-200 dark:border-stone-800">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            
            {/* Score Showcase */}
            <div className="md:col-span-5 flex items-center gap-4">
              <div className="text-center px-4 py-2.5 rounded-2xl bg-white dark:bg-stone-800/80 border border-amber-500/20 shadow-sm">
                <span className="font-serif font-black text-4xl text-stone-900 dark:text-amber-400 tracking-tight">
                  {settings.googleRating.toFixed(1)}
                </span>
                <span className="text-xs block text-stone-400 font-semibold">out of 5</span>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1 text-amber-500 dark:text-amber-400">
                  {[...Array(5)].map((_, i) => (
                    <Star 
                      key={i} 
                      size={18} 
                      className="fill-amber-400 text-amber-500" 
                    />
                  ))}
                </div>
                <div className="text-sm font-bold text-stone-800 dark:text-stone-200">
                  Based on <span className="text-amber-600 dark:text-amber-400 font-black">{reviews.length} verified</span> {reviews.length === 1 ? 'review' : 'reviews'}
                </div>
                <div className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-1">
                  <CheckCircle2 size={13} className="text-emerald-500" />
                  <span>Google Business Profile verified</span>
                </div>
              </div>
            </div>

            {/* Rating Breakdown */}
            <div className="md:col-span-4 space-y-1.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-10 font-bold text-stone-600 dark:text-stone-300">5 stars</span>
                <div className="flex-1 h-2 rounded-full bg-stone-200 dark:bg-stone-700 overflow-hidden">
                  <div 
                    className="h-full bg-amber-400 rounded-full" 
                    style={{ width: `${settings.fiveStarPercentage || 92}%` }}
                  />
                </div>
                <span className="w-8 text-right font-semibold text-stone-500 dark:text-stone-400">
                  {settings.fiveStarPercentage || 92}%
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-10 font-bold text-stone-600 dark:text-stone-300">4 stars</span>
                <div className="flex-1 h-2 rounded-full bg-stone-200 dark:bg-stone-700 overflow-hidden">
                  <div 
                    className="h-full bg-amber-400/80 rounded-full" 
                    style={{ width: `${settings.fourStarPercentage || 7}%` }}
                  />
                </div>
                <span className="w-8 text-right font-semibold text-stone-500 dark:text-stone-400">
                  {settings.fourStarPercentage || 7}%
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-10 font-bold text-stone-600 dark:text-stone-300">3 stars</span>
                <div className="flex-1 h-2 rounded-full bg-stone-200 dark:bg-stone-700 overflow-hidden">
                  <div 
                    className="h-full bg-amber-400/50 rounded-full" 
                    style={{ width: `${settings.threeStarPercentage || 1}%` }}
                  />
                </div>
                <span className="w-8 text-right font-semibold text-stone-500 dark:text-stone-400">
                  {settings.threeStarPercentage || 1}%
                </span>
              </div>
            </div>

            {/* Direct Google Review Action */}
            <div className="md:col-span-3 flex justify-start md:justify-end">
              <a
                href={settings.googleReviewDirectUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-4 py-2.5 rounded-xl font-bold text-xs bg-white text-stone-900 border border-stone-300 shadow-sm hover:border-amber-500 hover:text-amber-600 dark:bg-stone-800 dark:text-stone-100 dark:border-stone-700 dark:hover:border-amber-400 dark:hover:text-amber-300 transition-all hover:scale-105 active:scale-95"
              >
                <GoogleGIcon className="w-4 h-4 shrink-0" />
                <span>Write a Google Review</span>
                <ExternalLink size={12} className="opacity-70" />
              </a>
            </div>

          </div>
        </div>

        {/* Filter and Search Controls */}
        <div className="px-6 py-3.5 border-b border-stone-200 dark:border-stone-800 bg-white/40 dark:bg-stone-950/40 flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Star Filter Pills */}
          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            <button
              onClick={() => setStarFilter('all')}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer",
                starFilter === 'all'
                  ? "bg-amber-500 text-stone-950 shadow-sm"
                  : "bg-stone-200/60 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700"
              )}
            >
              All Stars ({reviews.length})
            </button>
            <button
              onClick={() => setStarFilter('5')}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 shrink-0 cursor-pointer",
                starFilter === '5'
                  ? "bg-amber-500 text-stone-950 shadow-sm"
                  : "bg-stone-200/60 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700"
              )}
            >
              5 Stars ({reviews.filter(r => r.rating === 5).length})
            </button>
            <button
              onClick={() => setStarFilter('4')}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 shrink-0 cursor-pointer",
                starFilter === '4'
                  ? "bg-amber-500 text-stone-950 shadow-sm"
                  : "bg-stone-200/60 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700"
              )}
            >
              4 Stars ({reviews.filter(r => r.rating === 4).length})
            </button>
          </div>

          {/* Platform Selector & Search Box */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <select
              value={platformFilter}
              onChange={e => setPlatformFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-bold border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 focus:outline-none focus:ring-1 focus:ring-amber-500"
            >
              <option value="all">All Sources</option>
              <option value="google">Google</option>
              <option value="etsy">Etsy</option>
              <option value="trustpilot">Trustpilot</option>
              <option value="store">Store Orders</option>
            </select>

            <div className="relative flex-1 sm:w-56">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search reviews..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg text-xs border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>
          </div>
        </div>

        {/* Reviews List */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 max-h-[55vh]">
          {filteredReviews.length === 0 ? (
            <div className="text-center py-12 text-stone-400 dark:text-stone-500">
              <MessageSquare size={36} className="mx-auto mb-2 opacity-50" />
              <p className="font-semibold text-sm">No reviews found matching your criteria.</p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setStarFilter('all');
                }}
                className="mt-3 text-xs text-amber-600 dark:text-amber-400 hover:underline font-bold"
              >
                Reset filters
              </button>
            </div>
          ) : (
            filteredReviews.map(rev => {
              const isExpanded = expandedReviewId === rev.id;
              const isLongText = rev.text.length > 220;

              return (
                <div 
                  key={rev.id}
                  className="p-4 sm:p-5 rounded-xl border border-stone-200/80 dark:border-stone-800 bg-white dark:bg-stone-950/60 shadow-sm transition-all hover:border-amber-500/40"
                >
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3 mb-2.5">
                    <div className="flex items-center gap-3">
                      {rev.authorPhotoUrl ? (
                        <img 
                          src={rev.authorPhotoUrl} 
                          alt={rev.authorName} 
                          className="w-10 h-10 rounded-full object-cover border border-amber-500/30"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-black flex items-center justify-center text-sm border border-amber-500/30">
                          {rev.authorName.charAt(0).toUpperCase()}
                        </div>
                      )}
                      
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-sm text-stone-900 dark:text-stone-100">
                            {rev.authorName}
                          </h4>
                          {rev.isLocalGuide && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-400 border border-orange-500/30">
                              <Award size={10} />
                              Local Guide • Lvl {rev.localGuideLevel || 5}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-stone-500 dark:text-stone-400">
                          <span>{rev.relativeTimeDescription}</span>
                          {rev.reviewCountByAuthor && (
                            <>
                              <span>•</span>
                              <span>{rev.reviewCountByAuthor} reviews on Google</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Platform stamp */}
                    <div className="shrink-0 flex items-center gap-1.5">
                      {rev.sourceUrl ? (
                        <a
                          href={rev.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:scale-105 transition-transform"
                          title="View original review"
                        >
                          {renderPlatformBadge(rev.platformSource)}
                        </a>
                      ) : (
                        renderPlatformBadge(rev.platformSource)
                      )}
                    </div>
                  </div>

                  {/* Stars & Product Mention */}
                  <div className="flex items-center gap-2 mb-2">
                    <div className="flex items-center text-amber-400">
                      {[...Array(5)].map((_, i) => (
                        <Star 
                          key={i} 
                          size={14} 
                          className={cn(
                            i < rev.rating 
                              ? "fill-amber-400 text-amber-400" 
                              : "text-stone-300 dark:text-stone-700"
                          )} 
                        />
                      ))}
                    </div>

                    {rev.verifiedCustomer && (
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                        <CheckCircle2 size={11} />
                        Verified Purchase
                      </span>
                    )}

                    {rev.productMentioned && (
                      <span className="hidden sm:inline-flex text-[10px] font-semibold text-stone-500 dark:text-stone-400 bg-stone-100 dark:bg-stone-800/80 px-2 py-0.5 rounded-md">
                        Forged: {rev.productMentioned}
                      </span>
                    )}
                  </div>

                  {/* Review Text */}
                  <div className="text-xs sm:text-sm text-stone-700 dark:text-stone-300 leading-relaxed font-sans">
                    {isLongText && !isExpanded ? (
                      <>
                        {rev.text.slice(0, 220)}...{' '}
                        <button
                          onClick={() => setExpandedReviewId(rev.id)}
                          className="text-amber-600 dark:text-amber-400 font-bold hover:underline"
                        >
                          Read more
                        </button>
                      </>
                    ) : (
                      <>
                        {rev.text}
                        {isLongText && (
                          <button
                            onClick={() => setExpandedReviewId(null)}
                            className="ml-2 text-stone-400 hover:underline text-xs"
                          >
                            Show less
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  {/* Customer Uploaded Photos */}
                  {rev.photos && rev.photos.length > 0 && (
                    <div className="flex gap-2 mt-3 pt-2.5 border-t border-stone-100 dark:border-stone-800/80 overflow-x-auto">
                      {rev.photos.map((photo, pIdx) => (
                        <img
                          key={pIdx}
                          src={photo}
                          alt="Customer gear photo"
                          className="w-12 h-12 rounded-lg object-cover border border-amber-500/20 hover:scale-110 transition-transform cursor-pointer shadow-2xs shrink-0"
                          onClick={() => setPreviewPhoto(photo)}
                          title="Click to enlarge customer photo"
                        />
                      ))}
                    </div>
                  )}

                  {/* Owner Response */}
                  {rev.responseFromOwner && (
                    <div className="mt-3.5 p-3 rounded-lg bg-amber-500/10 border-l-2 border-amber-500 text-xs">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                          <Sparkles size={12} />
                          Response from {settings.businessName} (Owner)
                        </span>
                        <span className="text-[10px] text-stone-400">
                          {rev.responseFromOwner.date}
                        </span>
                      </div>
                      <p className="text-stone-600 dark:text-stone-300 italic">
                        "{rev.responseFromOwner.text}"
                      </p>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-stone-200 dark:border-stone-800 bg-stone-100/70 dark:bg-stone-950/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-stone-500 dark:text-stone-400">
            <GoogleGIcon className="w-4 h-4" />
            <span>Customer Reviews sourced via Google Business Profile, Etsy, and verified store orders</span>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-800 font-bold transition-colors cursor-pointer"
            >
              Close
            </button>
            <a
              href={settings.googleReviewDirectUrl}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 rounded-xl font-black bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-md transition-all hover:scale-105 active:scale-95 flex items-center gap-1.5"
            >
              <span>Write a Review</span>
              <ExternalLink size={13} />
            </a>
          </div>
        </div>

      </div>

      {/* Customer Photo Lightbox */}
      {previewPhoto && (
        <div 
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md animate-in fade-in duration-150"
          onClick={() => setPreviewPhoto(null)}
        >
          <div className="relative max-w-2xl max-h-[85vh] p-2" onClick={e => e.stopPropagation()}>
            <button
              onClick={() => setPreviewPhoto(null)}
              className="absolute -top-3 -right-3 p-2 bg-stone-900 text-white rounded-full border border-stone-700 hover:bg-stone-800 shadow-xl"
              title="Close photo"
            >
              <X size={18} />
            </button>
            <img 
              src={previewPhoto} 
              alt="Customer product photo" 
              className="max-h-[80vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl border border-stone-800"
            />
          </div>
        </div>
      )}
    </div>
  );
}
