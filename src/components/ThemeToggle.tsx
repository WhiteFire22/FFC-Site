import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { cn } from '../lib/utils';

interface ThemeToggleProps {
  mode?: 'pill' | 'compact' | 'menu';
  className?: string;
}

export default function ThemeToggle({ mode = 'pill', className = '' }: ThemeToggleProps) {
  const { theme, isDark, toggleTheme, setTheme, isTransitioning } = useTheme();
  const [isHovered, setIsHovered] = useState(false);

  // Compact variant: Ideal for mobile navbar right bar
  if (mode === 'compact') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        title={isDark ? "Switch to light mode" : "Switch to dark mode"}
        className={cn(
          "relative p-2 rounded-xl transition-all duration-300 cursor-pointer overflow-hidden group flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11",
          isDark 
            ? "bg-stone-850 hover:bg-stone-800 text-amber-300 border border-stone-700/60 shadow-xs" 
            : "bg-amber-100/70 hover:bg-amber-100 text-amber-900 border border-amber-300/60 shadow-xs",
          isTransitioning && "pointer-events-none",
          className
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isDark ? (
            <motion.div
              key="moon-to-sun"
              initial={{ rotate: -90, scale: 0.6, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: 90, scale: 0.6, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="flex items-center justify-center"
            >
              <Sun className="w-5 h-5 text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.4)]" />
            </motion.div>
          ) : (
            <motion.div
              key="sun-to-moon"
              initial={{ rotate: 90, scale: 0.6, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: -90, scale: 0.6, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="flex items-center justify-center"
            >
              <Moon className="w-5 h-5 text-stone-700 drop-shadow-[0_0_4px_rgba(0,0,0,0.15)]" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Ambient glow flare on hover */}
        <span 
          className={cn(
            "absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none duration-200",
            isDark ? "bg-amber-500/10" : "bg-amber-500/15"
          )} 
        />
      </button>
    );
  }

  // Menu variant: Full width toggle inside mobile slide-down drawer
  if (mode === 'menu') {
    return (
      <div 
        className={cn(
          "w-full rounded-2xl p-3 flex items-center justify-between border transition-all duration-300",
          isDark 
            ? "bg-stone-900/90 border-stone-800 text-stone-200" 
            : "bg-[#F7F3EB] border-amber-200/70 text-amber-950",
          className
        )}
      >
        <div className="flex items-center gap-2.5">
          <div className={cn(
            "w-8 h-8 rounded-xl flex items-center justify-center border",
            isDark 
              ? "bg-stone-800 border-amber-500/30 text-amber-400" 
              : "bg-amber-100 border-amber-300 text-amber-800"
          )}>
            {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </div>
          <div>
            <div className="text-xs font-bold font-sans">
              {isDark ? "Dark Mode" : "Light Mode"}
            </div>
            <div className="text-[10px] opacity-60 font-mono">
              Appearance
            </div>
          </div>
        </div>

        {/* Symbol switch in menu */}
        <div 
          className={cn(
            "flex items-center p-1 rounded-full border transition-all",
            isDark 
              ? "bg-stone-950 border-stone-800" 
              : "bg-amber-50 border-amber-200"
          )}
        >
          <button
            type="button"
            onClick={() => setTheme('parchment')}
            disabled={isTransitioning}
            aria-label="Light mode"
            title="Light mode"
            className={cn(
              "p-2 rounded-full transition-all cursor-pointer",
              !isDark 
                ? "bg-amber-200/90 text-amber-950 shadow-xs scale-105" 
                : "text-stone-400 hover:text-stone-200"
            )}
          >
            <Sun className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            disabled={isTransitioning}
            aria-label="Dark mode"
            title="Dark mode"
            className={cn(
              "p-2 rounded-full transition-all cursor-pointer",
              isDark 
                ? "bg-amber-500/20 border border-amber-500/40 text-amber-300 shadow-xs scale-105" 
                : "text-stone-400 hover:text-stone-600"
            )}
          >
            <Moon className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // Pill variant (Default for Desktop Navbar):
  // Clean dual-symbol switch with just the Sun and Moon icons
  return (
    <div 
      className={cn("relative inline-flex items-center select-none", className)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        role="group"
        aria-label="Theme Switcher"
        className={cn(
          "relative flex items-center p-1 rounded-full border transition-colors duration-300 backdrop-blur-sm shadow-xs",
          isDark
            ? "bg-stone-900/90 border-amber-600/30 shadow-inner shadow-black/40"
            : "bg-[#F3EDE2]/95 border-amber-700/25 shadow-inner shadow-amber-900/5"
        )}
      >
        {/* Sliding Active Indicator */}
        <motion.div
          layout
          transition={{ type: "spring", stiffness: 500, damping: 35 }}
          className={cn(
            "absolute top-1 bottom-1 w-[28px] rounded-full shadow-sm pointer-events-none transition-all duration-300",
            isDark 
              ? "left-[calc(100%-32px)] bg-gradient-to-r from-amber-500/30 to-amber-400/25 border border-amber-400/50 shadow-amber-500/20" 
              : "left-1 bg-gradient-to-r from-amber-200 to-amber-100 border border-amber-400/70 shadow-amber-900/10"
          )}
        />

        {/* Sun Symbol Button (Light Mode) */}
        <button
          type="button"
          onClick={() => setTheme('parchment')}
          disabled={isTransitioning}
          aria-pressed={!isDark}
          aria-label="Switch to light mode"
          title="Light mode"
          className={cn(
            "relative z-10 w-7 h-7 flex items-center justify-center rounded-full transition-all duration-200 cursor-pointer",
            !isDark 
              ? "text-amber-950 font-bold" 
              : "text-stone-400 hover:text-stone-200"
          )}
        >
          <Sun 
            className={cn(
              "w-4 h-4 transition-transform duration-200",
              !isDark ? "scale-110 text-amber-800" : "text-stone-400"
            )} 
          />
        </button>

        {/* Moon Symbol Button (Dark Mode) */}
        <button
          type="button"
          onClick={() => setTheme('dark')}
          disabled={isTransitioning}
          aria-pressed={isDark}
          aria-label="Switch to dark mode"
          title="Dark mode"
          className={cn(
            "relative z-10 w-7 h-7 flex items-center justify-center rounded-full transition-all duration-200 cursor-pointer",
            isDark 
              ? "text-amber-300 font-bold" 
              : "text-amber-900/60 hover:text-amber-950"
          )}
        >
          <Moon 
            className={cn(
              "w-4 h-4 transition-transform duration-200",
              isDark ? "scale-110 text-amber-300 drop-shadow-[0_0_5px_rgba(245,158,11,0.5)]" : "text-amber-900/60"
            )} 
          />
        </button>
      </div>

      {/* Clear, universally understandable hover tooltip */}
      <AnimatePresence>
        {isHovered && (
          <motion.div
            initial={{ opacity: 0, y: 5, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 3, scale: 0.96 }}
            transition={{ duration: 0.12 }}
            className={cn(
              "absolute top-full left-1/2 -translate-x-1/2 mt-2 px-2.5 py-1 rounded-lg text-[11px] font-sans font-semibold whitespace-nowrap shadow-lg border pointer-events-none z-50 flex items-center gap-1.5",
              isDark 
                ? "bg-stone-900 text-stone-200 border-stone-700 shadow-black/70" 
                : "bg-white text-stone-850 border-amber-200 shadow-stone-900/10"
            )}
          >
            {isDark ? (
              <>
                <Sun className="w-3 h-3 text-amber-400" />
                <span>Switch to Light mode</span>
              </>
            ) : (
              <>
                <Moon className="w-3 h-3 text-stone-600" />
                <span>Switch to Dark mode</span>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
