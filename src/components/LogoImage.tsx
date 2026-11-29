import React, { useState, useEffect } from 'react';
import { Shield } from 'lucide-react';

interface LogoImageProps {
  src: string;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
  fallback?: React.ReactNode;
}

export default function LogoImage({ src, alt = 'Logo', className = '', style = {}, fallback }: LogoImageProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    if (fallback) return <>{fallback}</>;
    return (
      <div 
        className={`inline-flex items-center gap-1.5 font-heading font-black text-amber-500 select-none ${className}`} 
        style={style}
      >
        <div className="w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-500 shrink-0">
          <Shield size={16} className="fill-amber-500/20" />
        </div>
        <span className="font-heading font-black text-sm tracking-tight text-stone-900 dark:text-stone-100">
          {alt && alt !== 'Logo' ? alt : 'Fantasy Forge'}
        </span>
      </div>
    );
  }

  if (src.startsWith('data:application/pdf') || src.toLowerCase().endsWith('.pdf')) {
    return (
      <object
        data={src}
        type="application/pdf"
        className={`${className} pointer-events-none`}
        style={{ ...style, display: 'inline-block' }}
      >
        <span className="text-[10px] font-mono opacity-60">PDF Logo</span>
      </object>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      style={style}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
    />
  );
}
