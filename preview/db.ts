// Browser preview only: sample data held in memory, so it resets on reload.
// Add #new to the address to see the first-time setup instead.
// If you add a function to src/database/db.ts, add it here too.
import dayjs from 'dayjs';
import { Settings, Transaction, TransactionType, UserProfile } from '../src/types';
const d = (n: number) => dayjs().subtract(n, 'day').format('YYYY-MM-DD');
let id = 0;
const t = (type: TransactionType, amount: number, category: string, note: string | null, ago: number): Transaction => ({ id: ++id, type, amount, category, note, date: d(ago) });
let tx: Transaction[] = [
  t('income', 900, 'Income', 'Monthly allowance', 12), t('expense', 45, 'School Materials', 'Lab manual', 11),
  t('expense', 60, 'Data', 'Monthly bundle', 9), t('expense', 32, 'Food', 'Waakye and drinks', 6),
  t('expense', 24, 'Transport', 'Trotro to town', 4), t('income', 150, 'Income', 'Logo design job', 3),
  t('expense', 85, 'Food', 'Groceries', 2), t('expense', 18, 'Food', 'Jollof at the canteen', 0),
];
let settings: Settings = { nextIncomeDate: dayjs().add(18, 'day').format('YYYY-MM-DD'), monthlyIncome: 900 };
let profile: UserProfile = { username: 'Ama', passcode: '1234', allowanceSource: 'Parents', allowanceFrequency: 'Monthly', spendingStyle: 'Moderate', spendingDescription: '', isOnboarded: true };
if ((globalThis as any).location?.hash === '#new') { tx = []; profile = { ...profile, username: '', passcode: '', isOnboarded: false }; settings = { nextIncomeDate: null, monthlyIncome: 0 }; }
export const initDatabase = async () => {};
export const addTransaction = async (x: any) => { tx = [...tx, { ...x, id: ++id }]; };
export const getTransactions = async () => [...tx].sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1));
export const deleteTransaction = async (i: number) => { tx = tx.filter((x) => x.id !== i); };
const sum = (k: string) => tx.filter((x) => x.type === k).reduce((s, x) => s + x.amount, 0);
export const getTotals = async () => ({ totalIncome: sum('income'), totalExpenses: sum('expense') });
export const getCategoryTotals = async () => {
  const m: Record<string, number> = {};
  tx.filter((x) => x.type === 'expense').forEach((x) => (m[x.category ?? 'Other'] = (m[x.category ?? 'Other'] ?? 0) + x.amount));
  return Object.entries(m).map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total);
};
export const getTopCategory = async () => (await getCategoryTotals())[0]?.category ?? 'None';
export const getSettings = async () => settings;
export const saveSettings = async (s: Settings) => { settings = s; };
export const getUserProfile = async () => profile;
export const saveUserProfile = async (p: UserProfile) => { profile = p; };
export const verifyPasscode = async (p: string) => p === profile.passcode;
export const clearAllData = async () => { tx = []; };
