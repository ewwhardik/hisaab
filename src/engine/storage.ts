import { z } from 'zod';
import type { AppState, JournalEntry, Transaction } from './types';

export const STORAGE_KEY = 'hisaab_state_v2';
export const GEMINI_KEY_SESSION = 'hisaab_gemini_api_key';

const transactionSchema = z.object({
  id: z.string(),
  fingerprint: z.string(),
  date: z.string(),
  time: z.string(),
  amountPaise: z.number().nonnegative(),
  kind: z.enum(['expense', 'income', 'goal_transfer']),
  category: z.enum([
    'food_canteen',
    'snacks_chai',
    'delivery',
    'transport',
    'subscriptions',
    'stationery_study',
    'shopping_lifestyle',
    'gaming_entertainment',
    'recharge_data',
    'health_misc',
    'allowance',
    'freelance_tutor',
    'gift_cashback',
    'goal_transfer',
  ]),
  nature: z.enum(['fixed', 'variable', 'discretionary', 'savings', 'income']),
  merchant: z.string(),
  note: z.string(),
  rail: z.enum(['UPI', 'Cash', 'Autopay', 'Card', 'Allowance', 'BankTransfer']),
  goalId: z.string().optional(),
  source: z.enum(['manual', 'quick_log', 'csv_import', 'sms_import', 'vault', 'seed']),
  parseConfidence: z.number().optional(),
});

const appStateSchema = z.object({
  version: z.literal(1),
  profile: z.object({
    studentName: z.string(),
    gradeLabel: z.string(),
    personaId: z.enum(['day_scholar', 'hostel_student', 'coaching_hustler']),
    monthlyAllowancePaise: z.number().nonnegative(),
    openingBalancePaise: z.number().nonnegative(),
    openingGoalReservePaise: z.number().nonnegative().optional(),
    annualSipReturnPct: z.number().min(0).max(30),
    aiMode: z.enum(['deterministic', 'gemini']),
    geminiModel: z.string(),
  }),
  transactions: z.array(transactionSchema),
  goals: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      targetPaise: z.number().positive(),
      savedPaise: z.number().nonnegative(),
      targetDate: z.string(),
      monthlyPlannedPaise: z.number().nonnegative(),
      priority: z.union([z.literal(1), z.literal(2), z.literal(3)]),
      note: z.string(),
      createdAt: z.string(),
    }),
  ),
  coolingVault: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      merchant: z.string(),
      amountPaise: z.number().positive(),
      category: transactionSchema.shape.category,
      reason: z.string(),
      createdAt: z.string(),
      unlockAt: z.string(),
      status: z.enum(['cooling', 'skipped_banked', 'bought']),
      goalId: z.string(),
    }),
  ),
  budgetCaps: z.array(
    z.object({
      id: z.string(),
      category: transactionSchema.shape.category,
      monthlyCapPaise: z.number().positive(),
      dailyCapPaise: z.number().positive().optional(),
      source: z.enum(['user', 'coach']),
    }),
  ),
  subscriptionOverrides: z.record(
    z.string(),
    z.object({
      merchantKey: z.string(),
      status: z.enum(['active', 'review', 'paused']),
      usageScore: z.number().min(1).max(5),
    }),
  ),
  reminders: z.object({
    enabled: z.boolean(),
    dayOfWeek: z.number().min(0).max(6),
    hour: z.number().min(0).max(23),
    minute: z.number().min(0).max(59),
    streakWeeks: z.number().nonnegative(),
    lastCompletedWeekKey: z.string().nullable(),
    weeklyCommitments: z.array(
      z.object({
        id: z.string(),
        weekKey: z.string(),
        title: z.string(),
        estimatedSavingPaise: z.number().nonnegative(),
        done: z.boolean(),
      }),
    ),
  }),
  coachMessages: z.array(
    z.object({
      id: z.string(),
      role: z.enum(['user', 'assistant']),
      content: z.string(),
      createdAt: z.string(),
      engine: z.enum(['deterministic', 'gemini']),
      evidence: z
        .array(
          z.object({
            label: z.string(),
            value: z.string(),
            ref: z.string().optional(),
          }),
        )
        .optional(),
      actions: z
        .array(
          z.object({
            id: z.string(),
            label: z.string(),
            description: z.string(),
            type: z.enum([
              'set_budget_cap',
              'pause_subscription',
              'fund_goal',
              'add_vault_item',
              'add_commitment',
            ]),
            payload: z.record(z.string(), z.union([z.string(), z.number()])),
            applied: z.boolean().optional(),
          }),
        )
        .optional(),
    }),
  ),
  onboardingDismissed: z.boolean().optional(),
  lastUpdated: z.string(),
});

export function loadState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const result = appStateSchema.safeParse(parsed);
    return result.success ? (result.data as AppState) : null;
  } catch {
    return null;
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Handle quota exceeded silently so UI never crashes
  }
}

export function validateBackupJson(rawText: string): AppState | null {
  try {
    const parsed = JSON.parse(rawText);
    const result = appStateSchema.safeParse(parsed);
    return result.success ? (result.data as AppState) : null;
  } catch {
    return null;
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function exportTransactionsCsv(transactions: Transaction[]): string {
  const header = ['Date', 'Time', 'Type', 'Merchant', 'Category', 'Nature', 'Rail', 'Amount_INR', 'Note'];
  const rows = [...transactions]
    .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`))
    .map((t) => [
      t.date,
      t.time,
      t.kind,
      t.merchant,
      t.category,
      t.nature,
      t.rail,
      (t.amountPaise / 100).toFixed(2),
      t.note,
    ]);
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
}

export function exportJournalCsv(entries: JournalEntry[]): string {
  const header = ['Entry_ID', 'Date', 'Time', 'Account_Code', 'Account_Name', 'Class', 'Debit_INR', 'Credit_INR', 'Narration'];
  const rows: Array<Array<string | number>> = [];
  for (const e of entries) {
    for (const l of e.lines) {
      rows.push([
        e.entryId,
        e.date,
        e.time,
        l.accountCode,
        l.accountName,
        l.traditionalClass,
        (l.debitPaise / 100).toFixed(2),
        (l.creditPaise / 100).toFixed(2),
        e.narration,
      ]);
    }
  }
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
}

export function getSessionGeminiKey(): string {
  try {
    return sessionStorage.getItem(GEMINI_KEY_SESSION) ?? '';
  } catch {
    return '';
  }
}

export function setSessionGeminiKey(key: string): void {
  try {
    if (!key.trim()) sessionStorage.removeItem(GEMINI_KEY_SESSION);
    else sessionStorage.setItem(GEMINI_KEY_SESSION, key.trim());
  } catch {
    // ignore
  }
}
