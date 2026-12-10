export type CryptoTab = 'crypto_overview' | 'crypto_holdings' | 'crypto_staking';
export type FinanceTab = 'fin_overview' | 'fin_transactions' | 'fin_household' | 'fin_savings' | 'fin_debt';
export type RealEstateTab = 're_overview' | 're_properties' | 're_cashflow';

export interface CryptoHolding {
  id: string;
  symbol: string;
  quantity: number;
  avgPrice: number;
  wallet: string;
  stakingApy: number;
  currency?: string;
}

export const CRYPTO_STORAGE_KEY = 'terminal_crypto_holdings_v1';

export const DEFAULT_CRYPTO_HOLDINGS: CryptoHolding[] = [
  { id: 'c-1', symbol: 'BTC', quantity: 0.15, avgPrice: 52000, wallet: 'Ledger', stakingApy: 0 },
  { id: 'c-2', symbol: 'ETH', quantity: 1.8, avgPrice: 2350, wallet: 'Ledger', stakingApy: 3.4 },
  { id: 'c-3', symbol: 'SOL', quantity: 22, avgPrice: 115, wallet: 'Phantom', stakingApy: 6.8 }
];

export function loadCryptoSummaryStats(): { totalCost: number; count: number } {
  try {
    const raw = localStorage.getItem(CRYPTO_STORAGE_KEY);
    const list: CryptoHolding[] = raw ? JSON.parse(raw) : DEFAULT_CRYPTO_HOLDINGS;
    const totalCost = list.reduce((s, h) => s + h.quantity * h.avgPrice, 0);
    return { totalCost, count: list.length };
  } catch {
    return { totalCost: 0, count: 0 };
  }
}

export interface FinanceTransaction {
  id: string;
  date: string;
  type: 'INCOME' | 'EXPENSE';
  scope: 'HOUSEHOLD' | 'PERSONAL';
  category: string;
  description: string;
  amount: number;
  recurring?: boolean;
  currency?: string;
}

export const TX_STORAGE_KEY = 'terminal_finances_tx_v1';

export function currentMonthPrefix(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function defaultFinanceTransactions(): FinanceTransaction[] {
  const ym = currentMonthPrefix();
  const prevDate = new Date();
  prevDate.setMonth(prevDate.getMonth() - 1);
  const pym = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
  return [
    { id: 'tx-1', date: `${ym}-01`, type: 'INCOME', scope: 'PERSONAL', category: 'Salary', description: 'Monthly Net Salary', amount: 3400, recurring: true },
    { id: 'tx-2', date: `${ym}-02`, type: 'EXPENSE', scope: 'HOUSEHOLD', category: 'Housing & Rent', description: 'Apartment Rent', amount: 950, recurring: true },
    { id: 'tx-3', date: `${ym}-03`, type: 'EXPENSE', scope: 'HOUSEHOLD', category: 'Utilities & Internet', description: 'Electricity, Water & Fiber', amount: 145, recurring: true },
    { id: 'tx-4', date: `${ym}-05`, type: 'EXPENSE', scope: 'HOUSEHOLD', category: 'Groceries', description: 'Supermarket Weekly Run', amount: 260, recurring: false },
    { id: 'tx-5', date: `${ym}-08`, type: 'EXPENSE', scope: 'PERSONAL', category: 'Transport & Auto', description: 'Fuel & Transit Pass', amount: 110, recurring: false },
    { id: 'tx-6', date: `${ym}-10`, type: 'EXPENSE', scope: 'HOUSEHOLD', category: 'Subscriptions', description: 'Streaming, Cloud & Mobile', amount: 52, recurring: true },
    { id: 'tx-7', date: `${ym}-12`, type: 'EXPENSE', scope: 'PERSONAL', category: 'Dining & Coffee', description: 'Restaurants & Coffee', amount: 135, recurring: false },
    { id: 'tx-8', date: `${pym}-01`, type: 'INCOME', scope: 'PERSONAL', category: 'Salary', description: 'Monthly Net Salary', amount: 3400, recurring: true },
    { id: 'tx-9', date: `${pym}-02`, type: 'EXPENSE', scope: 'HOUSEHOLD', category: 'Housing & Rent', description: 'Apartment Rent', amount: 950, recurring: true },
    { id: 'tx-10', date: `${pym}-06`, type: 'EXPENSE', scope: 'HOUSEHOLD', category: 'Groceries', description: 'Groceries & Household', amount: 310, recurring: false }
  ];
}

export function loadFinanceSummaryStats(): { monthlyIncome: number; monthlyExpenses: number; monthlyNet: number } {
  try {
    const raw = localStorage.getItem(TX_STORAGE_KEY);
    const txs: FinanceTransaction[] = raw ? JSON.parse(raw) : defaultFinanceTransactions();
    const ym = currentMonthPrefix();
    let monthlyIncome = 0;
    let monthlyExpenses = 0;
    txs.forEach((t) => {
      if (t.date?.startsWith(ym)) {
        if (t.type === 'INCOME') monthlyIncome += Number(t.amount) || 0;
        else monthlyExpenses += Number(t.amount) || 0;
      }
    });
    return {
      monthlyIncome,
      monthlyExpenses,
      monthlyNet: monthlyIncome - monthlyExpenses
    };
  } catch {
    return { monthlyIncome: 0, monthlyExpenses: 0, monthlyNet: 0 };
  }
}

export interface PropertyAsset {
  id: string;
  name: string;
  type: 'PRIMARY' | 'RENTAL' | 'COMMERCIAL' | 'LAND';
  location: string;
  lat: number;
  lng: number;
  purchasePrice: number;
  currentValue: number;
  mortgageRemaining: number;
  monthlyRent: number;
  monthlyMortgage: number;
  monthlyExpenses: number;
  areaSqm: number;
  currency?: string;
}

export const RE_STORAGE_KEY = 'terminal_realestate_v1';

export const DEFAULT_PROPERTIES: PropertyAsset[] = [
  {
    id: 'prop-1',
    name: 'Primary Residence',
    type: 'PRIMARY',
    location: 'Sofia, Bulgaria',
    lat: 42.6977,
    lng: 23.3219,
    purchasePrice: 185000,
    currentValue: 235000,
    mortgageRemaining: 145000,
    monthlyRent: 0,
    monthlyMortgage: 740,
    monthlyExpenses: 180,
    areaSqm: 92
  },
  {
    id: 'prop-2',
    name: 'City Center Studio',
    type: 'RENTAL',
    location: 'Plovdiv, Bulgaria',
    lat: 42.1354,
    lng: 24.7453,
    purchasePrice: 92000,
    currentValue: 118000,
    mortgageRemaining: 0,
    monthlyRent: 680,
    monthlyMortgage: 0,
    monthlyExpenses: 95,
    areaSqm: 48
  }
];

export function loadRealEstateSummaryStats(): { totalValue: number; totalEquity: number; count: number } {
  try {
    const raw = localStorage.getItem(RE_STORAGE_KEY);
    const list: PropertyAsset[] = raw ? JSON.parse(raw) : DEFAULT_PROPERTIES;
    const totalValue = list.reduce((s, p) => s + (Number(p.currentValue) || 0), 0);
    const totalMortgage = list.reduce((s, p) => s + (Number(p.mortgageRemaining) || 0), 0);
    return { totalValue, totalEquity: totalValue - totalMortgage, count: list.length };
  } catch {
    return { totalValue: 0, totalEquity: 0, count: 0 };
  }
}
