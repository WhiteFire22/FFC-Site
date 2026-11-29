import React, { useState, useEffect } from 'react';
import { useFirebase } from './FirebaseProvider';
import LogoImage from './LogoImage';
import { Shield } from 'lucide-react';

interface PlayfulLogoProps {
  mode?: 'icon' | 'horizontal' | 'vertical';
  className?: string;
  size?: number | string;
  dark?: boolean;
}

export default function PlayfulLogo({ mode = 'horizontal', className = '', size, dark = false }: PlayfulLogoProps) {
  let context: any = null;
  try {
    context = useFirebase();
  } catch (e) {
    // Fail-safe
  }

  const brandSettings = context?.brandSettings;
  const brandLogo = brandSettings?.logoUrl;
  const companyName = brandSettings?.companyName || 'Fantasy Forge';
  const primaryColor = brandSettings?.primaryColor || '#D97706';

  const [logoSrc, setLogoSrc] = useState<string | null>(brandLogo || null);

  useEffect(() => {
    if (brandLogo) {
      setLogoSrc(brandLogo);
    } else {
      setLogoSrc(null);
    }
  }, [brandLogo]);

  if (logoSrc) {
    if (mode === 'horizontal') {
      return (
        <div className={`flex items-center select-none ${className}`} style={{ height: size || 40 }}>
          <LogoImage 
            src={logoSrc} 
            alt={companyName} 
            className="object-contain max-h-full max-w-full inline-block"
            style={{ height: size || 40, width: 'auto' }}
          />
        </div>
      );
    }
    if (mode === 'vertical') {
      return (
        <div className={`flex flex-col items-center select-none ${className}`}>
          <div className="max-w-full flex items-center justify-center">
            <LogoImage 
              src={logoSrc} 
              alt={companyName} 
              className="object-contain max-h-full max-w-full inline-block"
              style={{ height: size || 64, width: 'auto' }}
            />
          </div>
        </div>
      );
    }
    return (
      <div className={`inline-block aspect-square ${className}`} style={{ width: size || '100%' }}>
        <LogoImage 
          src={logoSrc} 
          alt={companyName} 
          className="object-contain max-h-full max-w-full inline-block"
          style={{ height: size || '100%', width: 'auto' }}
        />
      </div>
    );
  }

  // Clean, modern typography logo fallback
  if (mode === 'horizontal') {
    return (
      <div className={`flex items-center gap-2.5 select-none ${className}`}>
        <div 
          className="shrink-0 aspect-square rounded-xl flex items-center justify-center font-black text-white shadow-xs"
          style={{ 
            width: typeof size === 'number' ? size : 38,
            height: typeof size === 'number' ? size : 38,
            backgroundColor: primaryColor
          }}
        >
          <span className="text-base font-bold font-serif uppercase tracking-tight">
            {companyName.slice(0, 2).trim() || 'FF'}
          </span>
        </div>
        <div className="flex flex-col leading-none">
          <span 
            className="text-base sm:text-lg font-black tracking-wide"
            style={{ color: dark ? '#FFFFFF' : (brandSettings?.headerTextColor || '#1C1917'), fontFamily: "'Cinzel', serif" }}
          >
            {companyName}
          </span>
          <span className="text-[9.5px] font-bold tracking-widest text-amber-600 uppercase mt-0.5 font-mono">
            CREATIONS
          </span>
        </div>
      </div>
    );
  }

  if (mode === 'vertical') {
    return (
      <div className={`flex flex-col items-center text-center select-none ${className}`}>
        <div 
          className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center font-black text-white shadow-md mb-3"
          style={{ backgroundColor: primaryColor }}
        >
          <span className="text-2xl sm:text-3xl font-bold font-serif uppercase tracking-tight">
            {companyName.slice(0, 2).trim() || 'FF'}
          </span>
        </div>
        
        <div className="flex flex-col items-center leading-none mt-1">
          <h1 
            className="text-2xl sm:text-3xl font-black tracking-wide"
            style={{ color: dark ? '#FFFFFF' : '#1C1917', fontFamily: "'Cinzel', serif" }}
          >
            {companyName}
          </h1>
          <h2 className="text-xs sm:text-sm font-bold tracking-widest text-amber-600 uppercase mt-1 font-mono">
            CREATIONS
          </h2>
        </div>
      </div>
    );
  }

  // Icon mode
  return (
    <div 
      className={`aspect-square rounded-xl flex items-center justify-center font-black text-white shadow-xs ${className}`}
      style={{ 
        width: size || '100%', 
        height: size || '100%',
        backgroundColor: primaryColor 
      }}
    >
      <span className="text-sm font-bold font-serif uppercase tracking-tight">
        {companyName.slice(0, 2).trim() || 'FF'}
      </span>
    </div>
  );
}
