import React, { useState } from 'react';
import { ImageOff, Sparkles } from 'lucide-react';
import { cn } from '../lib/utils';

export interface OptimizedImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  priority?: boolean;
  aspectRatio?: string;
  fallbackIcon?: React.ReactNode;
  containerClassName?: string;
  objectFit?: 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';
}

/**
 * High-performance, Core Web Vitals compliant Image component.
 * Features:
 * - Native lazy loading & async decoding (with eager priority option for LCP)
 * - Shimmer blur-up loading state
 * - Automatic broken image fallback state
 * - Layout shift (CLS) prevention
 */
export const OptimizedImage: React.FC<OptimizedImageProps> = ({
  src,
  alt,
  priority = false,
  aspectRatio,
  fallbackIcon,
  className,
  containerClassName,
  objectFit = 'cover',
  onLoad,
  onError,
  ...rest
}) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  // If source is missing
  if (!src) {
    return (
      <div 
        className={cn(
          "bg-stone-100 dark:bg-stone-800 text-stone-400 dark:text-stone-500 flex flex-col items-center justify-center p-4 rounded-xl border border-stone-200 dark:border-stone-700/50",
          containerClassName
        )}
        style={aspectRatio ? { aspectRatio } : undefined}
      >
        {fallbackIcon || <ImageOff className="w-6 h-6 stroke-1 mb-1" />}
        <span className="text-[10px] uppercase tracking-wider font-semibold opacity-60">No Image</span>
      </div>
    );
  }

  return (
    <div 
      className={cn("relative overflow-hidden", containerClassName)}
      style={aspectRatio ? { aspectRatio } : undefined}
    >
      {/* Skeleton / Shimmer placeholder while loading */}
      {!isLoaded && !hasError && (
        <div className="absolute inset-0 bg-stone-200 dark:bg-stone-800 animate-pulse flex items-center justify-center">
          <Sparkles className="w-5 h-5 text-amber-500/20 animate-spin" />
        </div>
      )}

      {/* Error Fallback */}
      {hasError ? (
        <div 
          className={cn(
            "w-full h-full min-h-[100px] bg-stone-100 dark:bg-stone-900 text-stone-400 dark:text-stone-600 flex flex-col items-center justify-center p-4 border border-stone-200 dark:border-stone-800 text-center",
            className
          )}
        >
          {fallbackIcon || <ImageOff className="w-7 h-7 mb-1 stroke-1" />}
          <span className="text-[11px] font-medium truncate max-w-full px-2">{alt || 'Image unavailable'}</span>
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          onLoad={(e) => {
            setIsLoaded(true);
            if (onLoad) onLoad(e);
          }}
          onError={(e) => {
            setHasError(true);
            if (onError) onError(e);
          }}
          className={cn(
            "transition-opacity duration-300 w-full h-full",
            isLoaded ? "opacity-100" : "opacity-0",
            objectFit === 'cover' && 'object-cover',
            objectFit === 'contain' && 'object-contain',
            objectFit === 'fill' && 'object-fill',
            className
          )}
          {...rest}
        />
      )}
    </div>
  );
};

export default OptimizedImage;
