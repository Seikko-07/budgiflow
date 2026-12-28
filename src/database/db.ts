// ---------------------------------------------------------------------------
// DATABASE LAYER (local-only SQLite via expo-sqlite)
// ---------------------------------------------------------------------------
// This is the ONLY place data is stored. Nothing here ever leaves the device.
// We use the modern async expo-sqlite API (openDatabaseAsync / runAsync /
// getAllAsync / getFirstAsync), which returns Promises so we can use async/await.
// ---------------------------------------------------------------------------
import * as SQLite from 'expo-sqlite';
import { Settings, Transaction, TransactionType, UserProfile } from '../types';

const DB_NAME = 'finance.db';

// We keep a single shared database connection (a "singleton").
let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

// Open the database once and reuse it everywhere.
function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync(DB_NAME);
  }
  return dbPromise;
}

// ---------------------------------------------------------------------------
// INITIALISATION – create the tables on first launch (CREATE TABLE).
// ---------------------------------------------------------------------------
export async function initDatabase(): Promise<void> {
  const db = await getDb();

  // execAsync can run several statements at once. "IF NOT EXISTS" makes this
  // safe to call on every launch.
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK (type IN ('income','expense')),
      amount REAL NOT NULL CHECK (amount > 0),
      category TEXT,
      note TEXT,
      date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      next_income_date TEXT,
      monthly_income REAL
    );

    CREATE TABLE IF NOT EXISTS user_profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      username TEXT NOT NULL,
      passcode TEXT NOT NULL,
      allowance_source TEXT,
      allowance_frequency TEXT,
      spending_style TEXT,
      spending_description TEXT,
      is_onboarded INTEGER DEFAULT 0
    );
  `);

  // Make sure the single settings row exists so UPDATE always has a target.
  await db.runAsync(
    `INSERT OR IGNORE INTO settings (id, next_income_date, monthly_income)
     VALUES (1, NULL, 0)`
  );

  // Make sure the single user_profile row exists.
  await db.runAsync(
    `INSERT OR IGNORE INTO user_profile (id, username, passcode, allowance_source, allowance_frequency, spending_style, spending_description, is_onboarded)
     VALUES (1, '', '', '', '', '', '', 0)`
  );
}

// ---------------------------------------------------------------------------
// TRANSACTIONS – CREATE / READ / DELETE
// ---------------------------------------------------------------------------

// INSERT a new income or expense record.
export async function addTransaction(t: {
  type: TransactionType;
  amount: number;
  category: string | null;
  note: string | null;
  date: string;
}): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO transactions (type, amount, category, note, date)
     VALUES (?, ?, ?, ?, ?)`,
    t.type,
    t.amount,
    t.category,
    t.note,
    t.date
  );
}

// SELECT every transaction, newest first (used by the Transactions screen).
export async function getTransactions(): Promise<Transaction[]> {
  const db = await getDb();
  // Order by date, then id, so same-day records keep their insert order.
  return db.getAllAsync<Transaction>(
    `SELECT * FROM transactions ORDER BY date DESC, id DESC`
  );
}

// DELETE one transaction by id.
export async function deleteTransaction(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM transactions WHERE id = ?`, id);
}

// ---------------------------------------------------------------------------
// AGGREGATES – small helpers used by the Safe-to-Spend calculation
// ---------------------------------------------------------------------------

// Sum of all income amounts and all expense amounts.
export async function getTotals(): Promise<{
  totalIncome: number;
  totalExpenses: number;
}> {
  const db = await getDb();
  const row = await db.getFirstAsync<{
    totalIncome: number | null;
    totalExpenses: number | null;
  }>(
    `SELECT
       COALESCE(SUM(CASE WHEN type='income'  THEN amount END), 0) AS totalIncome,
       COALESCE(SUM(CASE WHEN type='expense' THEN amount END), 0) AS totalExpenses
     FROM transactions`
  );
  return {
    totalIncome: row?.totalIncome ?? 0,
    totalExpenses: row?.totalExpenses ?? 0,
  };
}

// The expense category the user has spent the most on (or 'None' if no expenses).
export async function getTopCategory(): Promise<string> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ category: string | null }>(
    `SELECT category
     FROM transactions
     WHERE type = 'expense'
     GROUP BY category
     ORDER BY SUM(amount) DESC
     LIMIT 1`
  );
  return row?.category ?? 'None';
}

// ---------------------------------------------------------------------------
// SETTINGS – READ / UPDATE
// ---------------------------------------------------------------------------

// Read the single settings row.
export async function getSettings(): Promise<Settings> {
  const db = await getDb();
  const row = await db.getFirstAsync<{
    next_income_date: string | null;
    monthly_income: number | null;
  }>(`SELECT next_income_date, monthly_income FROM settings WHERE id = 1`);

  return {
    nextIncomeDate: row?.next_income_date ?? null,
    monthlyIncome: row?.monthly_income ?? 0,
  };
}

// UPDATE the settings row.
export async function saveSettings(s: Settings): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE settings
     SET next_income_date = ?, monthly_income = ?
     WHERE id = 1`,
    s.nextIncomeDate,
    s.monthlyIncome
  );
}

// ---------------------------------------------------------------------------
// USER PROFILE & AUTHENTICATION – READ / UPDATE
// ---------------------------------------------------------------------------

export async function getUserProfile(): Promise<UserProfile> {
  const db = await getDb();
  const row = await db.getFirstAsync<{
    username: string | null;
    passcode: string | null;
    allowance_source: string | null;
    allowance_frequency: string | null;
    spending_style: string | null;
    spending_description: string | null;
    is_onboarded: number | null;
  }>(`SELECT username, passcode, allowance_source, allowance_frequency, spending_style, spending_description, is_onboarded FROM user_profile WHERE id = 1`);

  return {
    username: row?.username ?? '',
    passcode: row?.passcode ?? '',
    allowanceSource: row?.allowance_source ?? '',
    allowanceFrequency: row?.allowance_frequency ?? '',
    spendingStyle: row?.spending_style ?? '',
    spendingDescription: row?.spending_description ?? '',
    isOnboarded: row?.is_onboarded === 1,
  };
}

export async function saveUserProfile(p: UserProfile): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE user_profile
     SET username = ?, passcode = ?, allowance_source = ?, allowance_frequency = ?, spending_style = ?, spending_description = ?, is_onboarded = ?
     WHERE id = 1`,
    p.username,
    p.passcode,
    p.allowanceSource,
    p.allowanceFrequency,
    p.spendingStyle,
    p.spendingDescription,
    p.isOnboarded ? 1 : 0
  );
}

export async function verifyPasscode(passcode: string): Promise<boolean> {
  const profile = await getUserProfile();
  return profile.passcode === passcode;
}

// ---------------------------------------------------------------------------
// DANGER ZONE – wipe everything (used by Settings > Clear all data).
// ---------------------------------------------------------------------------
export async function clearAllData(): Promise<void> {
  const db = await getDb();
  await db.execAsync(`DELETE FROM transactions;`);
  await db.runAsync(
    `UPDATE settings SET next_income_date = NULL, monthly_income = 0 WHERE id = 1`
  );
  await db.runAsync(
    `UPDATE user_profile SET username = '', passcode = '', allowance_source = '', allowance_frequency = '', spending_style = '', spending_description = '', is_onboarded = 0 WHERE id = 1`
  );
}
