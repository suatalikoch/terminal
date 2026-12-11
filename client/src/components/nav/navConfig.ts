import React from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  Coins,
  CreditCard,
  History,
  Home,
  Landmark,
  LayoutDashboard,
  MapPin,
  Newspaper,
  PieChart,
  PiggyBank,
  Receipt,
  Scale,
  Target,
  TrendingUp,
  Wallet
} from 'lucide-react';

export type TerminalWorkspace = 'investing' | 'finances' | 'crypto' | 'realestate';

export type NavTab =
  | 'overview'
  | 'analytics'
  | 'pies'
  | 'watchlist'
  | 'dividends'
  | 'cashflow'
  | 'orders'
  | 'tax'
  | 'calendar'
  | 'goals'
  | 'rebalancer'
  | 'simulator'
  | 'news'
  | 'macro'
  | 'fin_overview'
  | 'fin_transactions'
  | 'fin_household'
  | 'fin_savings'
  | 'fin_debt'
  | 'crypto_overview'
  | 'crypto_holdings'
  | 'crypto_staking'
  | 're_overview'
  | 're_properties'
  | 're_cashflow'
  | 'notifications'
  | 'settings';

export interface UserProfile {
  name: string;
  email: string;
  avatarUrl?: string;
}

const DEFAULT_PROFILE: UserProfile = {
  name: 'Portfolio Owner',
  email: 'local@workspace',
  avatarUrl: ''
};

export function loadUserProfile(): UserProfile {
  try {
    const raw = localStorage.getItem('p212_profile');
    if (raw) return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return DEFAULT_PROFILE;
}

export interface SidebarFolderGroup {
  id: string;
  name: string;
  open: boolean;
  items: NavTab[];
  hidden?: boolean;
}

export const DEFAULT_GROUPS: SidebarFolderGroup[] = [
  { id: 'grp-portfolio', name: 'Portfolio', open: true, items: ['overview', 'analytics', 'pies', 'watchlist'] },
  { id: 'grp-activity', name: 'Activity & Income', open: true, items: ['dividends', 'cashflow', 'orders', 'tax'] },
  { id: 'grp-intel', name: 'News & Macro', open: true, items: ['news', 'macro', 'calendar'] },
  { id: 'grp-tools', name: 'Planning & Tools', open: true, items: ['goals', 'rebalancer', 'simulator'] }
];

export const FINANCE_GROUPS: SidebarFolderGroup[] = [
  { id: 'fin-grp-main', name: 'Personal Finances', open: true, items: ['fin_overview', 'fin_transactions'] },
  { id: 'fin-grp-home', name: 'Household & Wealth', open: true, items: ['fin_household', 'fin_savings', 'fin_debt'] }
];

export const CRYPTO_GROUPS: SidebarFolderGroup[] = [
  { id: 'cry-grp-main', name: 'Crypto Portfolio', open: true, items: ['crypto_overview', 'crypto_holdings', 'crypto_staking'] }
];

export const REAL_ESTATE_GROUPS: SidebarFolderGroup[] = [
  { id: 're-grp-main', name: 'Real Estate & Map', open: true, items: ['re_overview', 're_properties', 're_cashflow'] }
];

export const MOBILE_WORKSPACE_TABS: Record<
  TerminalWorkspace,
  Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }>
> = {
  investing: [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'analytics', label: 'Risk', icon: BarChart3 },
    { id: 'pies', label: 'Pies', icon: PieChart }
  ],
  finances: [
    { id: 'fin_overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'fin_transactions', label: 'Ledger', icon: Receipt },
    { id: 'fin_household', label: 'Bills', icon: Home }
  ],
  crypto: [
    { id: 'crypto_overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'crypto_holdings', label: 'Holdings', icon: Coins },
    { id: 'crypto_staking', label: 'Staking', icon: Activity }
  ],
  realestate: [
    { id: 're_overview', label: 'Map', icon: MapPin },
    { id: 're_properties', label: 'Assets', icon: Building2 },
    { id: 're_cashflow', label: 'Cash Flow', icon: TrendingUp }
  ]
};

export const TAB_META: Record<Exclude<NavTab, 'settings'>, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  overview: { label: 'Overview', icon: LayoutDashboard },
  analytics: { label: 'Risk & Analytics', icon: BarChart3 },
  pies: { label: 'AutoInvest Pies', icon: PieChart },
  watchlist: { label: 'Watchlist & Alerts', icon: Bell },
  dividends: { label: 'Dividends', icon: Coins },
  cashflow: { label: 'Cash Flow', icon: Wallet },
  orders: { label: 'Order Ledger', icon: History },
  tax: { label: 'Tax & Realized P&L', icon: Receipt },
  calendar: { label: 'Events Calendar', icon: CalendarDays },
  news: { label: 'Stock News', icon: Newspaper },
  macro: { label: 'Macro & Banks', icon: Landmark },
  goals: { label: 'Goals & Milestones', icon: Target },
  rebalancer: { label: 'Rebalancer', icon: Scale },
  simulator: { label: 'FIRE Simulator', icon: TrendingUp },
  fin_overview: { label: 'Finances Overview', icon: LayoutDashboard },
  fin_transactions: { label: 'Income & Expenses', icon: Receipt },
  fin_household: { label: 'Household & Bills', icon: Home },
  fin_savings: { label: 'Savings & Net Worth', icon: PiggyBank },
  fin_debt: { label: 'Debt & Mortgage', icon: CreditCard },
  crypto_overview: { label: 'Crypto Overview', icon: LayoutDashboard },
  crypto_holdings: { label: 'Wallets & Holdings', icon: Coins },
  crypto_staking: { label: 'Staking & Yield', icon: Activity },
  re_overview: { label: 'Property Map', icon: MapPin },
  re_properties: { label: 'Owned Properties', icon: Building2 },
  re_cashflow: { label: 'Rental Cash Flow', icon: TrendingUp },
  notifications: { label: 'Notifications', icon: Bell }
};

export const INVESTING_TABS = new Set<Exclude<NavTab, 'settings' | 'notifications'>>([
  'overview', 'analytics', 'pies', 'watchlist', 'dividends', 'cashflow', 'orders', 'tax', 'calendar', 'news', 'macro', 'goals', 'rebalancer', 'simulator'
]);
