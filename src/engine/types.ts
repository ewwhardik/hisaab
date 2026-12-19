export type AccountType = 'asset' | 'liability' | 'equity' | 'income' | 'expense';

export type ExpenseNature = 'fixed' | 'variable' | 'discretionary' | 'savings' | 'income';

export type PaymentRail =
  | 'UPI'
  | 'Cash'
  | 'Autopay'
  | 'Card'
  | 'Allowance'
  | 'BankTransfer';

export type CategoryId =
  | 'food_canteen'
  | 'snacks_chai'
  | 'delivery'
  | 'transport'
  | 'subscriptions'
  | 'stationery_study'
  | 'shopping_lifestyle'
  | 'gaming_entertainment'
  | 'recharge_data'
  | 'health_misc'
  | 'allowance'
  | 'freelance_tutor'
  | 'gift_cashback'
  | 'goal_transfer';

export type TransactionKind = 'expense' | 'income' | 'goal_transfer';

export type TransactionSource =
  | 'manual'
  | 'quick_log'
  | 'csv_import'
  | 'sms_import'
  | 'vault'
  | 'seed';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  shortLabel: string;
  kind: TransactionKind;
  defaultNature: ExpenseNature;
  accountCode: string;
  accountName: string;
  traditionalClass: 'Real' | 'Nominal' | 'Personal';
  color: string;
  isLeakProne: boolean;
}

export interface Transaction {
  id: string;
  fingerprint: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  amountPaise: number; // Always positive integer paise
  kind: TransactionKind;
  category: CategoryId;
  nature: ExpenseNature;
  merchant: string;
  note: string;
  rail: PaymentRail;
  goalId?: string;
  source: TransactionSource;
  parseConfidence?: number;
}

export interface AccountDefinition {
  code: string;
  name: string;
  type: AccountType;
  traditionalClass: 'Real' | 'Nominal' | 'Personal';
  normalBalance: 'debit' | 'credit';
}

export interface JournalLine {
  accountCode: string;
  accountName: string;
  accountType: AccountType;
  traditionalClass: 'Real' | 'Nominal' | 'Personal';
  debitPaise: number;
  creditPaise: number;
}

export interface JournalEntry {
  entryId: string;
  transactionId: string;
  date: string;
  time: string;
  narration: string;
  rail: PaymentRail;
  lines: [JournalLine, JournalLine];
  isBalanced: boolean;
}

export interface TrialBalanceRow {
  accountCode: string;
  accountName: string;
  accountType: AccountType;
  traditionalClass: 'Real' | 'Nominal' | 'Personal';
  debitPaise: number;
  creditPaise: number;
  netBalancePaise: number; // positive = normal side
  normalSide: 'Dr' | 'Cr';
}

export interface TrialBalanceReport {
  rows: TrialBalanceRow[];
  totalDebitPaise: number;
  totalCreditPaise: number;
  differencePaise: number;
  isBalanced: boolean;
  entryCount: number;
}

export interface FinancialStatements {
  totalIncomePaise: number;
  totalExpensePaise: number;
  netSurplusPaise: number;
  cashAssetPaise: number;
  goalReservePaise: number;
  openingEquityPaise: number;
  fixedExpensePaise: number;
  variableExpensePaise: number;
  discretionaryExpensePaise: number;
  savingsRatioPct: number;
  fixedRatioPct: number;
  discretionaryRatioPct: number;
  microSpendPaise: number;
  microSpendCount: number;
  microSpendRatioPct: number;
  avgDailySpendPaise: number;
  runwayDays: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetPaise: number;
  savedPaise: number;
  targetDate: string; // YYYY-MM-DD
  monthlyPlannedPaise: number;
  priority: 1 | 2 | 3;
  note: string;
  createdAt: string;
}

export interface CoolingItem {
  id: string;
  title: string;
  merchant: string;
  amountPaise: number;
  category: CategoryId;
  reason: string;
  createdAt: string; // ISO
  unlockAt: string; // ISO (+24h)
  status: 'cooling' | 'skipped_banked' | 'bought';
  goalId: string;
}

export interface BudgetCap {
  id: string;
  category: CategoryId;
  monthlyCapPaise: number;
  dailyCapPaise?: number;
  source: 'user' | 'coach';
}

export interface SubscriptionOverride {
  merchantKey: string;
  status: 'active' | 'review' | 'paused';
  usageScore: number; // 1-5 self-rated
}

export interface WeeklyCommitment {
  id: string;
  weekKey: string;
  title: string;
  estimatedSavingPaise: number;
  done: boolean;
}

export interface ReminderConfig {
  enabled: boolean;
  dayOfWeek: number; // 0 = Sunday
  hour: number;
  minute: number;
  streakWeeks: number;
  lastCompletedWeekKey: string | null;
  weeklyCommitments: WeeklyCommitment[];
}

export interface CoachAction {
  id: string;
  label: string;
  description: string;
  type:
    | 'set_budget_cap'
    | 'pause_subscription'
    | 'fund_goal'
    | 'add_vault_item'
    | 'add_commitment';
  payload: Record<string, string | number>;
  applied?: boolean;
}

export interface CoachMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  engine: 'deterministic' | 'gemini';
  evidence?: Array<{ label: string; value: string; ref?: string }>;
  actions?: CoachAction[];
}

export type PersonaId = 'day_scholar' | 'hostel_student' | 'coaching_hustler';

export interface ProfileSettings {
  studentName: string;
  gradeLabel: string;
  personaId: PersonaId;
  monthlyAllowancePaise: number;
  openingBalancePaise: number;
  openingGoalReservePaise?: number;
  annualSipReturnPct: number;
  aiMode: 'deterministic' | 'gemini';
  geminiModel: string;
}

export interface AppState {
  version: number;
  profile: ProfileSettings;
  transactions: Transaction[];
  goals: SavingsGoal[];
  coolingVault: CoolingItem[];
  budgetCaps: BudgetCap[];
  subscriptionOverrides: Record<string, SubscriptionOverride>;
  reminders: ReminderConfig;
  coachMessages: CoachMessage[];
  onboardingDismissed?: boolean;
  lastUpdated: string;
}

export type AppTab =
  | 'overview'
  | 'ledger'
  | 'leaks'
  | 'coach'
  | 'goals'
  | 'reminders'
  | 'lab';
