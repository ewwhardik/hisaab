import type {
  AccountDefinition,
  CategoryId,
  CategoryMeta,
  FinancialStatements,
  JournalEntry,
  PaymentRail,
  Transaction,
  TrialBalanceReport,
  TrialBalanceRow,
} from './types';

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = {
  food_canteen: {
    id: 'food_canteen',
    label: 'Canteen & Meals',
    shortLabel: 'Meals',
    kind: 'expense',
    defaultNature: 'variable',
    accountCode: '5101',
    accountName: 'Canteen & Meals A/c',
    traditionalClass: 'Nominal',
    color: '#0D6847',
    isLeakProne: false,
  },
  snacks_chai: {
    id: 'snacks_chai',
    label: 'Chai, Momos & Snacks',
    shortLabel: 'Snacks',
    kind: 'expense',
    defaultNature: 'discretionary',
    accountCode: '5201',
    accountName: 'Chai & Impulse Snacks A/c',
    traditionalClass: 'Nominal',
    color: '#B45309',
    isLeakProne: true,
  },
  delivery: {
    id: 'delivery',
    label: 'Food Delivery Apps',
    shortLabel: 'Delivery',
    kind: 'expense',
    defaultNature: 'discretionary',
    accountCode: '5202',
    accountName: 'Food Delivery & Fees A/c',
    traditionalClass: 'Nominal',
    color: '#B42318',
    isLeakProne: true,
  },
  transport: {
    id: 'transport',
    label: 'Auto, Metro & Bus',
    shortLabel: 'Commute',
    kind: 'expense',
    defaultNature: 'variable',
    accountCode: '5102',
    accountName: 'Local Conveyance A/c',
    traditionalClass: 'Nominal',
    color: '#2563EB',
    isLeakProne: false,
  },
  subscriptions: {
    id: 'subscriptions',
    label: 'Subscriptions & Autopay',
    shortLabel: 'Autopay',
    kind: 'expense',
    defaultNature: 'fixed',
    accountCode: '5001',
    accountName: 'Digital Subscriptions A/c',
    traditionalClass: 'Nominal',
    color: '#7C2D12',
    isLeakProne: true,
  },
  stationery_study: {
    id: 'stationery_study',
    label: 'Books, Print & Coaching',
    shortLabel: 'Study',
    kind: 'expense',
    defaultNature: 'fixed',
    accountCode: '5002',
    accountName: 'Study Material & Prints A/c',
    traditionalClass: 'Nominal',
    color: '#1D4ED8',
    isLeakProne: false,
  },
  shopping_lifestyle: {
    id: 'shopping_lifestyle',
    label: 'Shopping & Lifestyle',
    shortLabel: 'Shopping',
    kind: 'expense',
    defaultNature: 'discretionary',
    accountCode: '5203',
    accountName: 'Personal Lifestyle A/c',
    traditionalClass: 'Nominal',
    color: '#9A3412',
    isLeakProne: true,
  },
  gaming_entertainment: {
    id: 'gaming_entertainment',
    label: 'Gaming, Turf & Movies',
    shortLabel: 'Fun',
    kind: 'expense',
    defaultNature: 'discretionary',
    accountCode: '5204',
    accountName: 'Entertainment & Gaming A/c',
    traditionalClass: 'Nominal',
    color: '#6B21A8',
    isLeakProne: true,
  },
  recharge_data: {
    id: 'recharge_data',
    label: 'Mobile Recharge & Data',
    shortLabel: 'Recharge',
    kind: 'expense',
    defaultNature: 'fixed',
    accountCode: '5003',
    accountName: 'Telecom & Data A/c',
    traditionalClass: 'Nominal',
    color: '#0F766E',
    isLeakProne: false,
  },
  health_misc: {
    id: 'health_misc',
    label: 'Health & Misc',
    shortLabel: 'Misc',
    kind: 'expense',
    defaultNature: 'variable',
    accountCode: '5103',
    accountName: 'Miscellaneous Expense A/c',
    traditionalClass: 'Nominal',
    color: '#47564F',
    isLeakProne: false,
  },
  allowance: {
    id: 'allowance',
    label: 'Pocket Money / Allowance',
    shortLabel: 'Allowance',
    kind: 'income',
    defaultNature: 'income',
    accountCode: '4001',
    accountName: 'Monthly Allowance Income A/c',
    traditionalClass: 'Nominal',
    color: '#0D6847',
    isLeakProne: false,
  },
  freelance_tutor: {
    id: 'freelance_tutor',
    label: 'Tutoring / Side Hustle',
    shortLabel: 'Earned',
    kind: 'income',
    defaultNature: 'income',
    accountCode: '4002',
    accountName: 'Tutoring & Project Income A/c',
    traditionalClass: 'Nominal',
    color: '#047857',
    isLeakProne: false,
  },
  gift_cashback: {
    id: 'gift_cashback',
    label: 'Gifts & Cashback',
    shortLabel: 'Cashback',
    kind: 'income',
    defaultNature: 'income',
    accountCode: '4003',
    accountName: 'Cashback & Gift Income A/c',
    traditionalClass: 'Nominal',
    color: '#059669',
    isLeakProne: false,
  },
  goal_transfer: {
    id: 'goal_transfer',
    label: 'Savings Goal Reserve',
    shortLabel: 'Goal Save',
    kind: 'goal_transfer',
    defaultNature: 'savings',
    accountCode: '1201',
    accountName: 'Goal Reserve Fund A/c',
    traditionalClass: 'Real',
    color: '#0D6847',
    isLeakProne: false,
  },
};

export const EXPENSE_CATEGORIES: CategoryId[] = [
  'snacks_chai',
  'food_canteen',
  'delivery',
  'transport',
  'subscriptions',
  'stationery_study',
  'shopping_lifestyle',
  'gaming_entertainment',
  'recharge_data',
  'health_misc',
];

export const INCOME_CATEGORIES: CategoryId[] = [
  'allowance',
  'freelance_tutor',
  'gift_cashback',
];

export const ACCOUNTS: Record<string, AccountDefinition> = {
  '1001': {
    code: '1001',
    name: 'UPI Bank & Wallet A/c',
    type: 'asset',
    traditionalClass: 'Real',
    normalBalance: 'debit',
  },
  '1002': {
    code: '1002',
    name: 'Cash in Hand A/c',
    type: 'asset',
    traditionalClass: 'Real',
    normalBalance: 'debit',
  },
  '1201': {
    code: '1201',
    name: 'Goal Reserve Fund A/c',
    type: 'asset',
    traditionalClass: 'Real',
    normalBalance: 'debit',
  },
  '3001': {
    code: '3001',
    name: 'Opening Student Capital A/c',
    type: 'equity',
    traditionalClass: 'Personal',
    normalBalance: 'credit',
  },
  '4001': {
    code: '4001',
    name: 'Monthly Allowance Income A/c',
    type: 'income',
    traditionalClass: 'Nominal',
    normalBalance: 'credit',
  },
  '4002': {
    code: '4002',
    name: 'Tutoring & Project Income A/c',
    type: 'income',
    traditionalClass: 'Nominal',
    normalBalance: 'credit',
  },
  '4003': {
    code: '4003',
    name: 'Cashback & Gift Income A/c',
    type: 'income',
    traditionalClass: 'Nominal',
    normalBalance: 'credit',
  },
  '5001': {
    code: '5001',
    name: 'Digital Subscriptions A/c',
    type: 'expense',
    traditionalClass: 'Nominal',
    normalBalance: 'debit',
  },
  '5002': {
    code: '5002',
    name: 'Study Material & Prints A/c',
    type: 'expense',
    traditionalClass: 'Nominal',
    normalBalance: 'debit',
  },
  '5003': {
    code: '5003',
    name: 'Telecom & Data A/c',
    type: 'expense',
    traditionalClass: 'Nominal',
    normalBalance: 'debit',
  },
  '5101': {
    code: '5101',
    name: 'Canteen & Meals A/c',
    type: 'expense',
    traditionalClass: 'Nominal',
    normalBalance: 'debit',
  },
  '5102': {
    code: '5102',
    name: 'Local Conveyance A/c',
    type: 'expense',
    traditionalClass: 'Nominal',
    normalBalance: 'debit',
  },
  '5103': {
    code: '5103',
    name: 'Miscellaneous Expense A/c',
    type: 'expense',
    traditionalClass: 'Nominal',
    normalBalance: 'debit',
  },
  '5201': {
    code: '5201',
    name: 'Chai & Impulse Snacks A/c',
    type: 'expense',
    traditionalClass: 'Nominal',
    normalBalance: 'debit',
  },
  '5202': {
    code: '5202',
    name: 'Food Delivery & Fees A/c',
    type: 'expense',
    traditionalClass: 'Nominal',
    normalBalance: 'debit',
  },
  '5203': {
    code: '5203',
    name: 'Personal Lifestyle A/c',
    type: 'expense',
    traditionalClass: 'Nominal',
    normalBalance: 'debit',
  },
  '5204': {
    code: '5204',
    name: 'Entertainment & Gaming A/c',
    type: 'expense',
    traditionalClass: 'Nominal',
    normalBalance: 'debit',
  },
};

function cashAccountForRail(rail: PaymentRail): AccountDefinition {
  return rail === 'Cash' ? ACCOUNTS['1002']! : ACCOUNTS['1001']!;
}

/**
 * Generates strictly balanced Double-Entry Journal Entries following Class 11 Golden Rules:
 *  - Real Account: Debit what comes in, Credit what goes out
 *  - Nominal Account: Debit all expenses/losses, Credit all incomes/gains
 *  - Personal Account: Debit the receiver, Credit the giver
 */
export function buildJournalEntries(
  transactions: Transaction[],
  openingBalancePaise: number,
  openingDate = '2026-09-20',
  openingCashShare = 0.28,
  openingGoalReservePaise = 0,
): JournalEntry[] {
  const entries: JournalEntry[] = [];

  if (openingBalancePaise > 0) {
    // Realistic split between digital UPI Bank (1001) and physical Cash in Hand (1002)
    // so Real Asset accounts maintain natural Debit balances under cash-first small spends.
    const openingCashPaise = Math.round((openingBalancePaise * openingCashShare) / 100) * 100;
    const openingBankPaise = openingBalancePaise - openingCashPaise;

    if (openingBankPaise > 0) {
      entries.push({
        entryId: 'JRN-OPEN-1',
        transactionId: 'OPENING_BANK',
        date: openingDate,
        time: '00:00',
        narration: 'Being opening student bank & UPI balance brought forward',
        rail: 'BankTransfer',
        lines: [
          {
            accountCode: '1001',
            accountName: ACCOUNTS['1001']!.name,
            accountType: 'asset',
            traditionalClass: 'Real',
            debitPaise: openingBankPaise,
            creditPaise: 0,
          },
          {
            accountCode: '3001',
            accountName: ACCOUNTS['3001']!.name,
            accountType: 'equity',
            traditionalClass: 'Personal',
            debitPaise: 0,
            creditPaise: openingBankPaise,
          },
        ],
        isBalanced: true,
      });
    }

    if (openingCashPaise > 0) {
      entries.push({
        entryId: 'JRN-OPEN-2',
        transactionId: 'OPENING_CASH',
        date: openingDate,
        time: '00:00',
        narration: 'Being opening physical cash-in-hand wallet balance brought forward',
        rail: 'Cash',
        lines: [
          {
            accountCode: '1002',
            accountName: ACCOUNTS['1002']!.name,
            accountType: 'asset',
            traditionalClass: 'Real',
            debitPaise: openingCashPaise,
            creditPaise: 0,
          },
          {
            accountCode: '3001',
            accountName: ACCOUNTS['3001']!.name,
            accountType: 'equity',
            traditionalClass: 'Personal',
            debitPaise: 0,
            creditPaise: openingCashPaise,
          },
        ],
        isBalanced: true,
      });
    }
  }

  if (openingGoalReservePaise > 0) {
    entries.push({
      entryId: 'JRN-OPEN-3',
      transactionId: 'OPENING_GOAL_RESERVE',
      date: openingDate,
      time: '00:00',
      narration: 'Being prior earmarked savings goal reserves brought forward',
      rail: 'BankTransfer',
      lines: [
        {
          accountCode: '1201',
          accountName: ACCOUNTS['1201']!.name,
          accountType: 'asset',
          traditionalClass: 'Real',
          debitPaise: openingGoalReservePaise,
          creditPaise: 0,
        },
        {
          accountCode: '3001',
          accountName: ACCOUNTS['3001']!.name,
          accountType: 'equity',
          traditionalClass: 'Personal',
          debitPaise: 0,
          creditPaise: openingGoalReservePaise,
        },
      ],
      isBalanced: true,
    });
  }

  const sorted = [...transactions].sort((a, b) =>
    `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`),
  );

  sorted.forEach((tx, idx) => {
    const meta = CATEGORY_MAP[tx.category];
    const cashAcct = cashAccountForRail(tx.rail);
    const seq = String(idx + 1).padStart(4, '0');
    const amount = Math.max(0, Math.round(tx.amountPaise));

    if (tx.kind === 'expense') {
      entries.push({
        entryId: `JRN-${seq}`,
        transactionId: tx.id,
        date: tx.date,
        time: tx.time,
        narration: `Being ${tx.merchant} (${meta.shortLabel}) paid via ${tx.rail}`,
        rail: tx.rail,
        lines: [
          {
            accountCode: meta.accountCode,
            accountName: meta.accountName,
            accountType: 'expense',
            traditionalClass: 'Nominal',
            debitPaise: amount,
            creditPaise: 0,
          },
          {
            accountCode: cashAcct.code,
            accountName: cashAcct.name,
            accountType: 'asset',
            traditionalClass: 'Real',
            debitPaise: 0,
            creditPaise: amount,
          },
        ],
        isBalanced: true,
      });
    } else if (tx.kind === 'income') {
      entries.push({
        entryId: `JRN-${seq}`,
        transactionId: tx.id,
        date: tx.date,
        time: tx.time,
        narration: `Being ${meta.label} received from ${tx.merchant} via ${tx.rail}`,
        rail: tx.rail,
        lines: [
          {
            accountCode: cashAcct.code,
            accountName: cashAcct.name,
            accountType: 'asset',
            traditionalClass: 'Real',
            debitPaise: amount,
            creditPaise: 0,
          },
          {
            accountCode: meta.accountCode,
            accountName: meta.accountName,
            accountType: 'income',
            traditionalClass: 'Nominal',
            debitPaise: 0,
            creditPaise: amount,
          },
        ],
        isBalanced: true,
      });
    } else {
      // goal_transfer: Asset swap (Goal Reserve increases, Spendable Cash decreases)
      entries.push({
        entryId: `JRN-${seq}`,
        transactionId: tx.id,
        date: tx.date,
        time: tx.time,
        narration: `Being funds earmarked to Savings Goal (${tx.merchant})`,
        rail: tx.rail,
        lines: [
          {
            accountCode: '1201',
            accountName: ACCOUNTS['1201']!.name,
            accountType: 'asset',
            traditionalClass: 'Real',
            debitPaise: amount,
            creditPaise: 0,
          },
          {
            accountCode: cashAcct.code,
            accountName: cashAcct.name,
            accountType: 'asset',
            traditionalClass: 'Real',
            debitPaise: 0,
            creditPaise: amount,
          },
        ],
        isBalanced: true,
      });
    }
  });

  return entries;
}

export function buildTrialBalance(entries: JournalEntry[]): TrialBalanceReport {
  const agg = new Map<string, { debit: number; credit: number }>();

  for (const entry of entries) {
    for (const line of entry.lines) {
      const cur = agg.get(line.accountCode) ?? { debit: 0, credit: 0 };
      cur.debit += line.debitPaise;
      cur.credit += line.creditPaise;
      agg.set(line.accountCode, cur);
    }
  }

  const rows: TrialBalanceRow[] = [];
  let totalDebitPaise = 0;
  let totalCreditPaise = 0;

  for (const [code, totals] of [...agg.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const def = ACCOUNTS[code];
    if (!def) continue;
    const net = totals.debit - totals.credit;
    // Net Trial Balance presentation (standard Indian Class 11 format)
    const drSide = net >= 0 ? net : 0;
    const crSide = net < 0 ? Math.abs(net) : 0;
    totalDebitPaise += drSide;
    totalCreditPaise += crSide;
    rows.push({
      accountCode: code,
      accountName: def.name,
      accountType: def.type,
      traditionalClass: def.traditionalClass,
      debitPaise: drSide,
      creditPaise: crSide,
      netBalancePaise: def.normalBalance === 'debit' ? net : -net,
      normalSide: net >= 0 ? 'Dr' : 'Cr',
    });
  }

  const differencePaise = Math.abs(totalDebitPaise - totalCreditPaise);
  return {
    rows,
    totalDebitPaise,
    totalCreditPaise,
    differencePaise,
    isBalanced: differencePaise === 0,
    entryCount: entries.length,
  };
}

export function filterTransactionsByDays(
  transactions: Transaction[],
  days: number,
  referenceDateISO?: string,
): Transaction[] {
  if (transactions.length === 0) return [];
  const latest =
    referenceDateISO ??
    transactions.reduce((max, t) => (t.date > max ? t.date : max), transactions[0]!.date);
  const [y, m, d] = latest.split('-').map(Number) as [number, number, number];
  const cutoff = new Date(y, m - 1, d);
  cutoff.setDate(cutoff.getDate() - (days - 1));
  const cy = cutoff.getFullYear();
  const cm = String(cutoff.getMonth() + 1).padStart(2, '0');
  const cd = String(cutoff.getDate()).padStart(2, '0');
  const cutoffISO = `${cy}-${cm}-${cd}`;
  return transactions.filter((t) => t.date >= cutoffISO && t.date <= latest);
}

export function computeFinancialStatements(
  allTransactions: Transaction[],
  openingBalancePaise: number,
  periodDays = 30,
  referenceDateISO?: string,
  openingGoalReservePaise = 0,
): FinancialStatements {
  const periodTx = filterTransactionsByDays(allTransactions, periodDays, referenceDateISO);

  let totalIncomePaise = 0;
  let totalExpensePaise = 0;
  let fixedExpensePaise = 0;
  let variableExpensePaise = 0;
  let discretionaryExpensePaise = 0;
  let microSpendPaise = 0;
  let microSpendCount = 0;

  for (const tx of periodTx) {
    if (tx.kind === 'income') {
      totalIncomePaise += tx.amountPaise;
    } else if (tx.kind === 'expense') {
      totalExpensePaise += tx.amountPaise;
      if (tx.nature === 'fixed') fixedExpensePaise += tx.amountPaise;
      else if (tx.nature === 'variable') variableExpensePaise += tx.amountPaise;
      else discretionaryExpensePaise += tx.amountPaise;

      if (tx.amountPaise <= 20000) {
        microSpendPaise += tx.amountPaise;
        microSpendCount += 1;
      }
    }
  }

  // Current real-time liquid cash & goal reserves from full ledger
  let cashAssetPaise = openingBalancePaise;
  let goalReservePaise = openingGoalReservePaise;
  for (const tx of allTransactions) {
    if (tx.kind === 'income') cashAssetPaise += tx.amountPaise;
    else if (tx.kind === 'expense') cashAssetPaise -= tx.amountPaise;
    else if (tx.kind === 'goal_transfer') {
      cashAssetPaise -= tx.amountPaise;
      goalReservePaise += tx.amountPaise;
    }
  }

  const netSurplusPaise = totalIncomePaise - totalExpensePaise;
  const savingsRatioPct =
    totalIncomePaise > 0 ? Math.round((netSurplusPaise / totalIncomePaise) * 1000) / 10 : 0;
  const fixedRatioPct =
    totalExpensePaise > 0 ? Math.round((fixedExpensePaise / totalExpensePaise) * 1000) / 10 : 0;
  const discretionaryRatioPct =
    totalExpensePaise > 0
      ? Math.round((discretionaryExpensePaise / totalExpensePaise) * 1000) / 10
      : 0;
  const microSpendRatioPct =
    totalExpensePaise > 0 ? Math.round((microSpendPaise / totalExpensePaise) * 1000) / 10 : 0;
  const avgDailySpendPaise = Math.round(totalExpensePaise / Math.max(1, periodDays));
  const runwayDays =
    avgDailySpendPaise > 0 ? Math.max(0, Math.floor(Math.max(0, cashAssetPaise) / avgDailySpendPaise)) : 999;

  return {
    totalIncomePaise,
    totalExpensePaise,
    netSurplusPaise,
    cashAssetPaise,
    goalReservePaise,
    openingEquityPaise: openingBalancePaise + openingGoalReservePaise,
    fixedExpensePaise,
    variableExpensePaise,
    discretionaryExpensePaise,
    savingsRatioPct,
    fixedRatioPct,
    discretionaryRatioPct,
    microSpendPaise,
    microSpendCount,
    microSpendRatioPct,
    avgDailySpendPaise,
    runwayDays,
  };
}
