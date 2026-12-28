// ---------------------------------------------------------------------------
// ALLOWANCE DATES – works out when the next allowance is due
// ---------------------------------------------------------------------------
import dayjs from 'dayjs';

const UNIT: Record<string, 'day' | 'week' | 'month'> = { Daily: 'day', Weekly: 'week', Monthly: 'month' };

// How many days before its date an allowance can arrive and still count as that one.
const EARLY_DAYS = { day: 0, week: 3, month: 10 };

// True when an allowance is due about now, so money coming in is probably it.
export function isAllowanceDue(dueDate: string | null, frequency: string, today = dayjs()): boolean {
  if (!dueDate) return true;
  const unit = UNIT[frequency] ?? 'month';
  return dayjs(dueDate).startOf('day').diff(today.startOf('day'), 'day') <= EARLY_DAYS[unit];
}

// The date after the allowance that has just arrived. It keeps the usual day
// (the 14th stays the 14th) and is always later than today.
export function nextAllowanceDate(dueDate: string | null, frequency: string, today = dayjs()): string {
  const unit = UNIT[frequency] ?? 'month';
  if (!dueDate) return today.add(1, unit).format('YYYY-MM-DD');

  const due = dayjs(dueDate).startOf('day');
  // Extra money well before the due date: the usual allowance is still to come.
  if (!isAllowanceDue(dueDate, frequency, today)) return due.format('YYYY-MM-DD');

  // Counting from the original date keeps the 31st from drifting to the 28th.
  let periods = 1;
  while (!due.add(periods, unit).isAfter(today, 'day')) periods++;
  return due.add(periods, unit).format('YYYY-MM-DD');
}
