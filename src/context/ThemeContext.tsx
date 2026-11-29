import React, { createContext, useContext, useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { doc, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useFirebase } from '../components/FirebaseProvider';

export type ForgeTheme = 'parchment' | 'dark';

interface ThemeContextType {
  theme: ForgeTheme;
  forgeEnergyTheme: ForgeTheme;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (theme: ForgeTheme) => void;
  setForgeEnergyTheme: (theme: ForgeTheme) => void;
  isTransitioning: boolean;
  isSyncingWithFirebase: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const THEME_STORAGE_KEY = 'fantasy_forge_theme';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Read instant local cached preference for zero-flicker rendering
  const [theme, setThemeState] = useState<ForgeTheme>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(THEME_STORAGE_KEY) as ForgeTheme | null;
        if (saved === 'dark' || saved === 'parchment') return saved;
      } catch {
        // LocalStorage disabled or blocked
      }
    }
    // Default to dark theme matching canonical Fantasy Forge dark design
    return 'dark';
  });

  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isSyncingWithFirebase, setIsSyncingWithFirebase] = useState(false);

  // Access Firebase authentication and user profile context safely
  let firebase: ReturnType<typeof useFirebase> | null = null;
  try {
    firebase = useFirebase();
  } catch {
    firebase = null;
  }

  const user = firebase?.user || null;
  const profile = firebase?.profile || null;
  const updateForgeEnergyTheme = firebase?.updateForgeEnergyTheme;

  const applyThemeToDOM = useCallback((newTheme: ForgeTheme) => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (newTheme === 'dark') {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.setAttribute('data-theme', 'parchment');
      root.style.colorScheme = 'light';
    }
  }, []);

  // Sync to DOM on initial mount and when theme changes
  useEffect(() => {
    applyThemeToDOM(theme);
  }, [theme, applyThemeToDOM]);

  // Synchronize with Firebase user profile settings
  const lastSyncedProfileTheme = useRef<string | null>(null);
  const syncedProfileUid = useRef<string | null>(null);
  const hasSyncedInitial = useRef<boolean>(false);
  const updateForgeEnergyThemeRef = useRef(updateForgeEnergyTheme);

  useEffect(() => {
    updateForgeEnergyThemeRef.current = updateForgeEnergyTheme;
  }, [updateForgeEnergyTheme]);

  useEffect(() => {
    if (!user) {
      syncedProfileUid.current = null;
      lastSyncedProfileTheme.current = null;
      hasSyncedInitial.current = false;
      return;
    }

    // Wait until profile document loads from Firestore
    if (!profile) return;

    // Check what the user profile in Firestore has saved
    const remoteTheme = (
      profile?.forgeEnergyTheme || 
      profile?.profileSettings?.forgeEnergyTheme ||
      profile?.theme || 
      profile?.profileSettings?.theme
    ) as ForgeTheme | undefined;

    const isUidSwitch = syncedProfileUid.current !== user.uid;
    if (isUidSwitch) {
      syncedProfileUid.current = user.uid;
      lastSyncedProfileTheme.current = null;
      hasSyncedInitial.current = false;
    }

    if (remoteTheme === 'dark' || remoteTheme === 'parchment') {
      // Remote preference is saved in Firebase
      if (lastSyncedProfileTheme.current !== remoteTheme) {
        lastSyncedProfileTheme.current = remoteTheme;
        applyThemeToDOM(remoteTheme);
        if (theme !== remoteTheme) {
          setThemeState(remoteTheme);
          try {
            localStorage.setItem(THEME_STORAGE_KEY, remoteTheme);
            localStorage.setItem('forgeEnergyTheme', remoteTheme);
          } catch {
            // Ignore
          }
        }
      }
    } else if (!remoteTheme && !hasSyncedInitial.current) {
      // User is logged in with an active profile that does not have a theme preference saved yet.
      // Save current active theme into their Firestore profile once.
      hasSyncedInitial.current = true;
      lastSyncedProfileTheme.current = theme;
      if (updateForgeEnergyThemeRef.current) {
        updateForgeEnergyThemeRef.current(theme).catch((err) => {
          console.warn("Could not sync initial theme to Firebase profile:", err);
        });
      } else {
        const userRef = doc(db, 'users', user.uid);
        setDoc(userRef, {
          forgeEnergyTheme: theme,
          theme: theme,
          profileSettings: {
            forgeEnergyTheme: theme,
            theme: theme
          }
        }, { merge: true }).catch((err) => {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
        });
      }
    }
  }, [user?.uid, profile?.forgeEnergyTheme, profile?.theme, profile?.profileSettings?.forgeEnergyTheme, applyThemeToDOM, theme]);

  const setTheme = useCallback((newTheme: ForgeTheme) => {
    if (newTheme === theme) return;

    setIsTransitioning(true);
    const root = document.documentElement;
    root.classList.add('theme-transitioning');

    const updateDOM = () => {
      applyThemeToDOM(newTheme);
      setThemeState(newTheme);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, newTheme);
        localStorage.setItem('forgeEnergyTheme', newTheme);
      } catch {
        // Safe fallback
      }
    };

    // Use document.startViewTransition if supported in modern browsers for cinematic crossfade
    if (typeof document !== 'undefined' && 'startViewTransition' in document) {
      try {
        (document as any).startViewTransition(() => {
          updateDOM();
        });
      } catch {
        updateDOM();
      }
    } else {
      updateDOM();
    }

    // Persist to Firebase user profile settings if user is logged in
    if (user?.uid) {
      lastSyncedProfileTheme.current = newTheme;
      if (updateForgeEnergyTheme) {
        updateForgeEnergyTheme(newTheme).catch((err) => {
          console.warn("Could not update Firebase profile theme:", err);
        });
      } else {
        const userRef = doc(db, 'users', user.uid);
        setDoc(userRef, {
          forgeEnergyTheme: newTheme,
          theme: newTheme,
          profileSettings: {
            forgeEnergyTheme: newTheme,
            theme: newTheme
          }
        }, { merge: true }).catch((error) => {
          handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
        });
      }
    }

    // Clean up transitioning class after the smooth transition finishes
    const timer = setTimeout(() => {
      root.classList.remove('theme-transitioning');
      setIsTransitioning(false);
    }, 650);

    return () => clearTimeout(timer);
  }, [theme, user?.uid, updateForgeEnergyTheme, applyThemeToDOM]);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'parchment' ? 'dark' : 'parchment');
  }, [theme, setTheme]);

  const contextValue = useMemo(() => ({
    theme,
    forgeEnergyTheme: theme,
    isDark: theme === 'dark',
    toggleTheme,
    setTheme,
    setForgeEnergyTheme: setTheme,
    isTransitioning,
    isSyncingWithFirebase
  }), [theme, toggleTheme, setTheme, isTransitioning, isSyncingWithFirebase]);

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
      <AnimatePresence>
        {isTransitioning && (
          <motion.div
            key={`transition-${theme}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.4, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeInOut" }}
            className={`fixed inset-0 pointer-events-none z-[999999] backdrop-blur-[0.5px] ${
              theme === 'dark'
                ? "bg-gradient-to-br from-amber-950/30 via-stone-950/50 to-stone-900/60"
                : "bg-gradient-to-br from-amber-100/40 via-amber-50/50 to-orange-100/40"
            }`}
          />
        )}
      </AnimatePresence>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

