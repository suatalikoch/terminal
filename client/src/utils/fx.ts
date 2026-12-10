import { useEffect, useState } from 'react';
import { readStorage, writeStorage } from './storage';

export const SUPPORTED_CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'JPY', 'CAD', 'AUD'] as const;

const FX_STORAGE_KEY = 'p212_fx_rates_v1';
const DISPLAY_CURRENCY_KEY = 'p212_display_currency';
const FX_TTL_MS = 6 * 60 * 60 * 1000;

export const DEFAULT_FX_RATES_FROM_EUR: Record<string, number> = {
  EUR: 1,
  USD: 1.08,
  GBP: 0.85,
  CHF: 0.94,
  JPY: 162.5,
  CAD: 1.51,
  AUD: 1.66
};

interface StoredFxRates {
  rates: Record<string, number>;
  fetchedAt: number;
}

let cachedFx: StoredFxRates | null = null;
let inFlightFx: Promise<Record<string, number>> | null = null;

export function getCachedFxRates(): Record<string, number> {
  if (cachedFx?.rates) return cachedFx.rates;
  const stored = readStorage<StoredFxRates | null>(FX_STORAGE_KEY, null);
  if (stored?.rates?.EUR) {
    cachedFx = stored;
    return stored.rates;
  }
  return DEFAULT_FX_RATES_FROM_EUR;
}

export async function fetchFxRates(): Promise<Record<string, number>> {
  const stored = cachedFx ?? readStorage<StoredFxRates | null>(FX_STORAGE_KEY, null);
  if (stored?.rates && Date.now() - (stored.fetchedAt || 0) < FX_TTL_MS) {
    cachedFx = stored;
    return stored.rates;
  }
  if (inFlightFx) return inFlightFx;

  inFlightFx = fetch('https://api.frankfurter.app/latest?from=EUR')
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { rates?: Record<string, number> };
      const rates: Record<string, number> = {
        ...DEFAULT_FX_RATES_FROM_EUR,
        ...(data.rates || {}),
        EUR: 1
      };
      const entry: StoredFxRates = { rates, fetchedAt: Date.now() };
      cachedFx = entry;
      writeStorage(FX_STORAGE_KEY, entry);
      return rates;
    })
    .catch(() => getCachedFxRates())
    .finally(() => {
      inFlightFx = null;
    });

  return inFlightFx;
}

export function convertCurrency(
  amount: number,
  fromCurrency: string = 'EUR',
  toCurrency: string = 'EUR',
  rates: Record<string, number> = getCachedFxRates()
): number {
  const from = (fromCurrency || 'EUR').toUpperCase();
  const to = (toCurrency || 'EUR').toUpperCase();
  if (!Number.isFinite(amount) || from === to) return amount;

  const fromRate = rates[from] ?? DEFAULT_FX_RATES_FROM_EUR[from];
  const toRate = rates[to] ?? DEFAULT_FX_RATES_FROM_EUR[to];
  if (!fromRate || !toRate) return amount;

  const inEur = amount / fromRate;
  return inEur * toRate;
}

export function useFxRates(): Record<string, number> {
  const [rates, setRates] = useState<Record<string, number>>(() => getCachedFxRates());

  useEffect(() => {
    let cancelled = false;
    fetchFxRates().then((next) => {
      if (!cancelled) setRates(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return rates;
}

export function getDisplayCurrencyOverride(): string {
  if (typeof window === 'undefined') return 'AUTO';
  return localStorage.getItem(DISPLAY_CURRENCY_KEY) || 'AUTO';
}

export function setDisplayCurrencyOverride(currency: string): void {
  if (typeof window === 'undefined') return;
  if (!currency || currency === 'AUTO') {
    localStorage.removeItem(DISPLAY_CURRENCY_KEY);
  } else {
    localStorage.setItem(DISPLAY_CURRENCY_KEY, currency.toUpperCase());
  }
  window.dispatchEvent(new Event('p212_currency_changed'));
}

export function resolveActiveCurrency(brokerCurrency?: string): string {
  const override = getDisplayCurrencyOverride();
  if (override && override !== 'AUTO') return override;
  return (brokerCurrency || 'EUR').toUpperCase();
}
