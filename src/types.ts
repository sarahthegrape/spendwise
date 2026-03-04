export interface Transaction {
  id?: number;
  date: string;
  store: string;
  item: string;
  amount: number;
  category: string;
  type: 'income' | 'expense';
  raw_text?: string;
}

export interface Category {
  id?: number;
  name: string;
  color: string;
  type: 'income' | 'expense' | 'both';
}

export const DEFAULT_COLORS = [
  '#6366f1', '#f87171', '#fb923c', '#fbbf24', '#a3e635', 
  '#2dd4bf', '#38bdf8', '#818cf8', '#c084fc', '#f472b6',
  '#22c55e', '#06b6d4', '#10b981', '#94a3b8', '#475569'
];

export interface NetWorthCategory {
  id?: number;
  name: string;
  icon: string;
  type: 'asset' | 'liability';
}

export interface Asset {
  id?: number;
  name: string;
  category: 'Liquid' | 'Investments' | 'Property' | 'Vehicle' | 'Other';
  balance: number;
  last_updated: string;
}

export interface Liability {
  id?: number;
  name: string;
  category: 'Credit Card' | 'Loan' | 'Mortgage' | 'Other';
  balance: number;
  last_updated: string;
}

export interface NetWorthSnapshot {
  id?: number;
  date: string;
  total_assets: number;
  total_liabilities: number;
  net_worth: number;
  notes?: string;
}
