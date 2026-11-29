import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { FlaskConical, X, Eye } from 'lucide-react';
import { useFirebase } from '../components/FirebaseProvider';

export type FeatureFlagStage = 'off' | 'sandbox' | 'live';

export interface PublicFeatureFlag {
  id: string;
  name: string;
  stage: FeatureFlagStage;
  category: 'storefront' | 'agent' | 'checkout' | 'content';
}

interface SandboxContextValue {
  isAdmin: boolean;
  sandboxPreviewEnabled: boolean;
  setSandboxPreviewEnabled: (enabled: boolean) => void;
  toggleSandboxPreview: () => void;
  flags: PublicFeatureFlag[];
  flagsLoading: boolean;
  refreshFlags: () => Promise<void>;
  isFeatureEnabled: (flagId: string) => boolean;
}

const STORAGE_KEY = 'fantasy_forge_admin_sandbox_preview';

const SandboxContext = createContext<SandboxContextValue>({
  isAdmin: false,
  sandboxPreviewEnabled: false,
  setSandboxPreviewEnabled: () => {},
  toggleSandboxPreview: () => {},
  flags: [],
  flagsLoading: false,
  refreshFlags: async () => {},
  isFeatureEnabled: () => false,
});

export function SandboxProvider({ children }: { children: React.ReactNode }) {
  const { user, profile } = useFirebase();
  const isAdmin = Boolean(
    user?.email?.toLowerCase() === 'sithknight2@gmail.com' ||
      profile?.role === 'admin' ||
      profile?.role === 'superadmin' ||
      profile?.isAdmin === true
  );

  const [sandboxPreviewEnabled, setSandboxPreviewState] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && sessionStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [flags, setFlags] = useState<PublicFeatureFlag[]>([]);
  const [flagsLoading, setFlagsLoading] = useState(true);

  const refreshFlags = useCallback(async () => {
    setFlagsLoading(true);
    try {
      const res = await fetch('/api/sandbox/public-flags');
      if (res.ok) {
        const json = await res.json();
        if (json?.success && Array.isArray(json.flags)) {
          setFlags(json.flags);
        }
      }
    } catch {
      // Non-blocking fallback
    } finally {
      setFlagsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshFlags();
  }, [refreshFlags]);

  // If user logs out or is not admin, ensure sandbox preview is never active
  const effectivePreview = isAdmin && sandboxPreviewEnabled;

  const setSandboxPreviewEnabled = useCallback(
    (enabled: boolean) => {
      if (!isAdmin) {
        setSandboxPreviewState(false);
        try {
          sessionStorage.removeItem(STORAGE_KEY);
        } catch {}
        return;
      }
      setSandboxPreviewState(enabled);
      try {
        if (enabled) {
          sessionStorage.setItem(STORAGE_KEY, '1');
        } else {
          sessionStorage.removeItem(STORAGE_KEY);
        }
      } catch {}
    },
    [isAdmin]
  );

  const toggleSandboxPreview = useCallback(() => {
    setSandboxPreviewEnabled(!sandboxPreviewEnabled);
  }, [sandboxPreviewEnabled, setSandboxPreviewEnabled]);

  const isFeatureEnabled = useCallback(
    (flagId: string): boolean => {
      const flag = flags.find((f) => f.id === flagId);
      if (!flag) return false;
      if (flag.stage === 'live') return true;
      if (flag.stage === 'sandbox') return effectivePreview;
      return false;
    },
    [flags, effectivePreview]
  );

  const stagedCount = flags.filter((f) => f.stage === 'sandbox').length;

  return (
    <SandboxContext.Provider
      value={{
        isAdmin,
        sandboxPreviewEnabled: effectivePreview,
        setSandboxPreviewEnabled,
        toggleSandboxPreview,
        flags,
        flagsLoading,
        refreshFlags,
        isFeatureEnabled,
      }}
    >
      {effectivePreview && (
        <div className="sticky top-0 z-[120] w-full bg-amber-600 text-white px-4 py-2 shadow-md border-b border-amber-500">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 flex-wrap text-xs">
            <div className="flex items-center gap-2 font-bold">
              <FlaskConical size={15} className="shrink-0" />
              <span>
                SANDBOX PREVIEW ACTIVE
              </span>
              <span className="hidden sm:inline font-medium text-amber-100">
                — Previewing {stagedCount} staged feature{stagedCount === 1 ? '' : 's'} hidden from public shoppers.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden md:inline-flex items-center gap-1 text-[11px] bg-black/15 px-2 py-0.5 rounded-md font-medium">
                <Eye size={12} /> Admin-only session
              </span>
              <button
                type="button"
                onClick={() => setSandboxPreviewEnabled(false)}
                className="px-2.5 py-1 rounded-lg bg-white text-amber-900 hover:bg-amber-50 text-[11px] font-black flex items-center gap-1 transition-colors cursor-pointer"
              >
                <X size={12} /> Exit Sandbox
              </button>
            </div>
          </div>
        </div>
      )}
      {children}
    </SandboxContext.Provider>
  );
}

export function useSandbox() {
  return useContext(SandboxContext);
}
