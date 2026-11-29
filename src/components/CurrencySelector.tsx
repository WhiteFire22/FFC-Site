import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Globe, Check } from 'lucide-react';
import { useCurrency, CurrencyCode } from '../context/CurrencyContext';
import { useTheme } from '../context/ThemeContext';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

interface CurrencySelectorProps {
  className?: string;
  variant?: 'pill' | 'compact' | 'dropdown' | 'mobile';
  showLabel?: boolean;
}

export default function CurrencySelector({
  className,
  variant = 'pill',
  showLabel = false
}: CurrencySelectorProps) {
  const { currentCurrency, currencyConfig, supportedCurrencies, setCurrency } = useCurrency();
  const { isDark } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  if (variant === 'mobile') {
    return (
      <div className={cn("w-full space-y-2", className)}>
        {showLabel && (
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 px-1">
            <Globe size={14} className="text-amber-500" />
            <span>Select Currency</span>
          </div>
        )}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {supportedCurrencies.map((curr) => {
            const isSelected = curr.code === currentCurrency;
            return (
              <button
                key={curr.code}
                type="button"
                onClick={() => setCurrency(curr.code)}
                className={cn(
                  "flex items-center justify-between p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer",
                  isSelected
                    ? isDark
                      ? "bg-amber-950/70 text-amber-300 border-amber-500/60 shadow-xs"
                      : "bg-amber-50 text-amber-900 border-amber-300 shadow-xs"
                    : isDark
                      ? "bg-stone-850 hover:bg-stone-800 text-stone-300 border-stone-800 hover:border-stone-700"
                      : "bg-stone-100 hover:bg-stone-200 text-stone-700 border-stone-200"
                )}
              >
                <div className="flex items-center gap-2">
                  <span className="text-base leading-none">{curr.flag}</span>
                  <span>{curr.code}</span>
                  <span className="text-[11px] opacity-75 font-mono">({curr.symbol})</span>
                </div>
                {isSelected && <Check size={14} className="text-amber-500 shrink-0 ml-1" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("relative inline-block text-left", className)} ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "h-9 xl:h-10 px-2 xl:px-2.5 rounded-xl transition-all duration-150 cursor-pointer flex items-center gap-1 border shadow-xs select-none whitespace-nowrap shrink-0",
          isOpen
            ? isDark
              ? "bg-stone-800 text-white border-amber-500/60 ring-2 ring-amber-500/30"
              : "bg-amber-50 text-amber-900 border-amber-400 ring-2 ring-amber-500/20"
            : isDark
              ? "bg-stone-850 hover:bg-stone-800 text-stone-200 hover:text-white border-stone-750"
              : "bg-stone-100 hover:bg-stone-200 text-stone-800 hover:text-stone-950 border-stone-300/80"
        )}
        title={`Change currency (Current: ${currencyConfig.name})`}
        aria-label="Currency Selector"
        aria-expanded={isOpen}
      >
        <span className="text-sm leading-none">{currencyConfig.flag}</span>
        <span className="text-xs font-black tracking-tight">{currencyConfig.code}</span>
        <span className="text-[11px] font-mono text-stone-400 dark:text-stone-400 hidden xl:inline">
          ({currencyConfig.symbol})
        </span>
        <ChevronDown 
          size={13} 
          className={cn(
            "text-stone-400 transition-transform duration-200 ml-0.5",
            isOpen && "rotate-180 text-amber-500"
          )} 
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className={cn(
              "absolute right-0 mt-2 w-56 rounded-2xl shadow-2xl border p-1.5 z-[100] backdrop-blur-xl",
              isDark
                ? "bg-stone-900/95 border-stone-800 text-stone-100 shadow-black/80"
                : "bg-white/95 border-stone-200 text-stone-900 shadow-xl"
            )}
          >
            <div className="px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-stone-400 border-b border-stone-200/50 dark:border-stone-800/60 mb-1 flex items-center justify-between">
              <span>Select Realm Currency</span>
              <Globe size={12} className="text-amber-500" />
            </div>

            <div className="space-y-0.5">
              {supportedCurrencies.map((curr) => {
                const isSelected = curr.code === currentCurrency;
                return (
                  <button
                    key={curr.code}
                    type="button"
                    onClick={() => {
                      setCurrency(curr.code);
                      setIsOpen(false);
                    }}
                    className={cn(
                      "w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer",
                      isSelected
                        ? isDark
                          ? "bg-amber-500/15 text-amber-300 font-bold"
                          : "bg-amber-50 text-amber-900 font-bold"
                        : isDark
                          ? "hover:bg-stone-800 text-stone-300 hover:text-white"
                          : "hover:bg-stone-100 text-stone-700 hover:text-stone-950"
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-base">{curr.flag}</span>
                      <div className="text-left">
                        <div className="flex items-center gap-1.5">
                          <span>{curr.code}</span>
                          <span className="text-[11px] font-mono text-stone-400">({curr.symbol})</span>
                        </div>
                        <div className="text-[10px] text-stone-400 font-normal leading-none mt-0.5">
                          {curr.name}
                        </div>
                      </div>
                    </div>
                    {isSelected && (
                      <Check size={14} className="text-amber-500 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
