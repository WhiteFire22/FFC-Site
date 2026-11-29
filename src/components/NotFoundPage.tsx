import React from 'react';
import PageSEO from './PageSEO';
import { Compass, ShoppingBag, Home, Search, ShieldAlert } from 'lucide-react';

interface NotFoundPageProps {
  onNavigateHome?: () => void;
  onNavigateCatalog?: () => void;
}

export default function NotFoundPage({ onNavigateHome, onNavigateCatalog }: NotFoundPageProps) {
  const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-4 py-16 text-center bg-gradient-to-b from-slate-900 via-slate-950 to-black text-slate-100">
      <PageSEO
        title="404 Page Not Found | Fantasy Forge Creations"
        description="The page or item you requested was not found in our realm."
        canonical="https://fantasyforge.pro/404"
        noindex={true}
      />

      <div className="max-w-md w-full bg-slate-900/80 border border-amber-500/20 backdrop-blur-md p-8 rounded-2xl shadow-2xl shadow-amber-950/20">
        <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-6 border border-amber-500/30 text-amber-400">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <span className="inline-block px-3 py-1 rounded-full text-xs font-mono font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30 mb-3">
          ERROR 404
        </span>

        <h1 className="font-medieval text-3xl font-bold tracking-wide text-amber-200 mb-3">
          Uncharted Territory
        </h1>

        <p className="text-sm text-slate-300 leading-relaxed mb-6">
          The path <code className="bg-slate-950 px-2 py-1 rounded text-amber-400 font-mono text-xs">{currentPath || 'requested'}</code> does not exist in our armory vault or has been relocated during guild migration.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={onNavigateHome || (() => { window.location.href = '/'; })}
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-all cursor-pointer shadow-lg shadow-amber-500/20"
          >
            <Home className="w-4 h-4" />
            Return to Tavern
          </button>

          <button
            onClick={onNavigateCatalog || (() => { window.location.href = '/catalog'; })}
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm border border-slate-700 transition-all cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            Browse Catalog
          </button>
        </div>
      </div>
    </div>
  );
}
