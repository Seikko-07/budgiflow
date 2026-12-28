// Shared TypeScript types used across the whole app.

// A transaction is either money coming in ('income') or going out ('expense').
export type TransactionType = 'income' | 'expense';

// One row in the SQLite "transactions" table.
export interface Transaction {
  id: number;
  type: TransactionType;
  amount: number; // always > 0
  category: string | null; // used for expenses; income is 'Income' or null
  note: string | null; // optional free text
  date: string; // ISO date string, e.g. "2026-06-08"
}

// The user's saved settings (one row in the "settings" table).
export interface Settings {
  nextIncomeDate: string | null; // ISO date of the next allowance
  monthlyIncome: number; // monthly allowance amount in GHS
}

// User profiling questionnaire and credentials
export interface UserProfile {
  username: string;
  passcode: string;
  allowanceSource: string; // parents, part-time job, scholarship, savings, other
  allowanceFrequency: string; // daily, weekly, monthly
  spendingStyle: string; // frugal, moderate, spendthrift
  spendingDescription: string; // free text description of how they spend
  isOnboarded: boolean;
}

// The anonymized snapshot we calculate locally and (only this) send to the AI.
export interface FinancialSummary {
  totalIncome: number;
  totalExpenses: number;
  balance: number;
  safeToSpend: number; // safe-to-spend per day, in GHS
  daysRemaining: number; // days until next income
  topCategory: string; // highest-spending expense category (or 'None')
  isOverspending: boolean; // true when balance <= 0
  incomeDatePassed: boolean; // true when the next income date is today/past
}

// Default expense categories (from the user research in the project spec).
export const EXPENSE_CATEGORIES = [
  'Food',
  'Transport',
  'Data',
  'School Materials',
  'Other',
] as const;

// The currency label used everywhere in the UI — Ghana Cedi symbol.
export const CURRENCY = 'GH₵';
