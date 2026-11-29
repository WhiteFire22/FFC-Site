import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error caught by ErrorBoundary:', error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.reload();
  };

  private handleClearAndReload = () => {
    try {
      sessionStorage.clear();
      // Keep essential theme if present
      const theme = localStorage.getItem('fantasy_forge_theme');
      localStorage.clear();
      if (theme) localStorage.setItem('fantasy_forge_theme', theme);
    } catch (e) {
      // ignore
    }
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-screen bg-stone-900 text-stone-100 flex items-center justify-center p-6 select-none font-sans">
          <div className="max-w-lg w-full bg-stone-800/90 border border-stone-700 rounded-3xl p-8 shadow-2xl text-center space-y-6">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <AlertTriangle size={36} />
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl font-black tracking-tight text-white">
                Something encountered a minor hitch
              </h1>
              <p className="text-sm text-stone-400 leading-relaxed">
                The application caught an unexpected error. You can reload the page or return to the storefront safely.
              </p>
            </div>

            {this.state.error && (
              <div className="p-3.5 bg-black/40 rounded-xl border border-stone-700/60 text-left overflow-auto max-h-36">
                <p className="text-xs font-mono text-red-400 break-words">
                  {this.state.error.toString()}
                </p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm transition-all shadow-md active:scale-95 cursor-pointer"
              >
                <RefreshCw size={16} />
                Reload Page
              </button>

              <button
                type="button"
                onClick={this.handleClearAndReload}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-stone-700 hover:bg-stone-600 text-stone-200 font-bold text-sm transition-all active:scale-95 cursor-pointer"
              >
                <Home size={16} />
                Return to Storefront
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
