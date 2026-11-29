import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  name: string;
  flag: string;
  rate: number; // 1 USD = rate in target currency
  symbolPosition: 'prefix' | 'suffix';
  decimalPlaces: number;
}

export const SUPPORTED_CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  USD: {
    code: 'USD',
    symbol: '$',
    name: 'US Dollar',
    flag: '🇺🇸',
    rate: 1.0,
    symbolPosition: 'prefix',
    decimalPlaces: 2
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    name: 'Euro',
    flag: '🇪🇺',
    rate: 0.92,
    symbolPosition: 'prefix',
    decimalPlaces: 2
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    name: 'British Pound',
    flag: '🇬🇧',
    rate: 0.78,
    symbolPosition: 'prefix',
    decimalPlaces: 2
  },
  CAD: {
    code: 'CAD',
    symbol: 'C$',
    name: 'Canadian Dollar',
    flag: '🇨🇦',
    rate: 1.36,
    symbolPosition: 'prefix',
    decimalPlaces: 2
  },
  AUD: {
    code: 'AUD',
    symbol: 'A$',
    name: 'Australian Dollar',
    flag: '🇦🇺',
    rate: 1.52,
    symbolPosition: 'prefix',
    decimalPlaces: 2
  }
};

export const CURRENCY_STORAGE_KEY = 'fantasyforge_selected_currency';

interface CurrencyContextType {
  currentCurrency: CurrencyCode;
  currencyConfig: CurrencyConfig;
  supportedCurrencies: CurrencyConfig[];
  setCurrency: (code: CurrencyCode) => void;
  convertPrice: (amountInUSD: number, targetCurrency?: CurrencyCode) => number;
  formatPrice: (amountInUSD: number, options?: { showCode?: boolean; overrideCurrency?: CurrencyCode }) => string;
  formatCurrency: (amountInUSD: number, options?: { showCode?: boolean; overrideCurrency?: CurrencyCode }) => string;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currentCurrency, setCurrentCurrencyState] = useState<CurrencyCode>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(CURRENCY_STORAGE_KEY) as CurrencyCode | null;
        if (saved && SUPPORTED_CURRENCIES[saved]) {
          return saved;
        }
      } catch {
        // LocalStorage disabled or blocked
      }
    }
    return 'USD';
  });

  const setCurrency = useCallback((code: CurrencyCode) => {
    if (!SUPPORTED_CURRENCIES[code]) return;
    setCurrentCurrencyState(code);
    try {
      localStorage.setItem(CURRENCY_STORAGE_KEY, code);
      // Dispatch custom event so non-React or decoupled listeners can react
      window.dispatchEvent(new CustomEvent('fantasyforge_currency_changed', { detail: { currency: code } }));
    } catch {
      // Ignore
    }
  }, []);

  const currencyConfig = useMemo(() => {
    return SUPPORTED_CURRENCIES[currentCurrency] || SUPPORTED_CURRENCIES.USD;
  }, [currentCurrency]);

  const convertPrice = useCallback((amountInUSD: number, targetCurrency?: CurrencyCode): number => {
    const config = targetCurrency ? SUPPORTED_CURRENCIES[targetCurrency] : currencyConfig;
    const rate = config ? config.rate : 1.0;
    const rawNum = Number(amountInUSD) || 0;
    return rawNum * rate;
  }, [currencyConfig]);

  const formatPrice = useCallback((
    amountInUSD: number, 
    options?: { showCode?: boolean; overrideCurrency?: CurrencyCode }
  ): string => {
    const config = options?.overrideCurrency 
      ? (SUPPORTED_CURRENCIES[options.overrideCurrency] || currencyConfig) 
      : currencyConfig;

    const rawNum = Number(amountInUSD) || 0;
    const converted = rawNum * config.rate;
    const formattedNum = converted.toFixed(config.decimalPlaces);

    const formattedWithSymbol = config.symbolPosition === 'prefix'
      ? `${config.symbol}${formattedNum}`
      : `${formattedNum} ${config.symbol}`;

    if (options?.showCode) {
      return `${formattedWithSymbol} ${config.code}`;
    }
    return formattedWithSymbol;
  }, [currencyConfig]);

  const value = useMemo<CurrencyContextType>(() => ({
    currentCurrency,
    currencyConfig,
    supportedCurrencies: Object.values(SUPPORTED_CURRENCIES),
    setCurrency,
    convertPrice,
    formatPrice,
    formatCurrency: formatPrice
  }), [currentCurrency, currencyConfig, setCurrency, convertPrice, formatPrice]);

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency(): CurrencyContextType {
  const context = useContext(CurrencyContext);
  if (!context) {
    // Return graceful fallback if invoked outside provider
    const fallbackConfig = SUPPORTED_CURRENCIES.USD;
    return {
      currentCurrency: 'USD',
      currencyConfig: fallbackConfig,
      supportedCurrencies: Object.values(SUPPORTED_CURRENCIES),
      setCurrency: () => {},
      convertPrice: (amt: number) => Number(amt) || 0,
      formatPrice: (amt: number) => `$${(Number(amt) || 0).toFixed(2)}`,
      formatCurrency: (amt: number) => `$${(Number(amt) || 0).toFixed(2)}`
    };
  }
  return context;
}
