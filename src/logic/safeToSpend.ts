// ---------------------------------------------------------------------------
// LOGIC LAYER – the Safe-to-Spend calculator
// ---------------------------------------------------------------------------
// Formula:
//   Safe-to-Spend per Day = (Total Income - Total Expenses) / Days Remaining
// All edge cases from the spec are handled explicitly below.
// ---------------------------------------------------------------------------
import dayjs from 'dayjs';
import {
  getSettings,
  getTopCategory,
  getTotals,
} from '../database/db';
import { FinancialSummary } from '../types';

// Round a number to 2 decimal places (e.g. 12.3456 -> 12.35).
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// Number of whole days from today until the next income date.
// Uses dayjs and compares at "start of day" so the count is not affected by time.
export function getDaysRemaining(nextIncomeDate: string | null): number {
  if (!nextIncomeDate) return 0; // no date set yet
  const today = dayjs().startOf('day');
  const target = dayjs(nextIncomeDate).startOf('day');
  return target.diff(today, 'day');
}

// Pure calculation (no database) so it is easy to read and to test.
export function calculateSafeToSpend(
  totalIncome: number,
  totalExpenses: number,
  daysRemaining: number
): {
  balance: number;
  safeToSpend: number;
  isOverspending: boolean;
  incomeDatePassed: boolean;
} {
  const balance = round2(totalIncome - totalExpenses);

  // Edge case 1: nothing left to spend -> overspending alert, safe-to-spend = 0.
  if (balance <= 0) {
    return {
      balance,
      safeToSpend: 0,
      isOverspending: true,
      incomeDatePassed: daysRemaining <= 0,
    };
  }

  // Edge case 2: income date is today or in the past -> avoid divide-by-zero.
  // We show the whole remaining balance as available and raise a warning flag.
  if (daysRemaining <= 0) {
    return {
      balance,
      safeToSpend: round2(balance),
      isOverspending: false,
      incomeDatePassed: true,
    };
  }

  // Normal case: spread the balance evenly across the days remaining.
  return {
    balance,
    safeToSpend: round2(balance / daysRemaining),
    isOverspending: false,
    incomeDatePassed: false,
  };
}

// Convenience function that reads the database and returns the full snapshot.
// The Dashboard and Chat screens both use this.
export async function buildFinancialSummary(): Promise<FinancialSummary> {
  const { totalIncome, totalExpenses } = await getTotals();
  const { nextIncomeDate } = await getSettings();
  const topCategory = await getTopCategory();

  const daysRemaining = getDaysRemaining(nextIncomeDate);
  const calc = calculateSafeToSpend(totalIncome, totalExpenses, daysRemaining);

  return {
    totalIncome: round2(totalIncome),
    totalExpenses: round2(totalExpenses),
    balance: calc.balance,
    safeToSpend: calc.safeToSpend,
    daysRemaining,
    topCategory,
    isOverspending: calc.isOverspending,
    incomeDatePassed: calc.incomeDatePassed,
  };
}
