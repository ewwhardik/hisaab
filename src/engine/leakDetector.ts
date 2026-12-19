import type { CategoryId, SubscriptionOverride, Transaction } from './types';
import { diffDaysISO, normalizeMerchant } from './format';
import { CATEGORY_MAP, filterTransactionsByDays } from './ledger';
import { computeMonthlySipFV } from './simulator';

export interface MicroLeakCluster {
  key: string;
  merchantDisplay: string;
  category: CategoryId;
  count: number;
  totalPaise: number;
  avgTicketPaise: number;
  monthlyProjectedPaise: number;
  annualProjectedPaise: number;
  fiveYearSipPaise: number;
  goalDelayDays: number;
  severity: 'high' | 'medium' | 'low';
  transactionIds: string[];
  reason: string;
}

export interface DetectedSubscription {
  merchantKey: string;
  merchantDisplay: string;
  category: CategoryId;
  amountPaise: number;
  monthlyEquivalentPaise: number;
  annualEquivalentPaise: number;
  cadenceLabel: 'Weekly' | 'Bi-weekly' | 'Monthly' | 'Annual';
  avgGapDays: number;
  occurrences: number;
  confidencePct: number;
  lastDate: string;
  nextExpectedDate: string;
  status: 'active' | 'review' | 'paused';
  usageScore: number;
  isZombieFlag: boolean;
}

export interface ImpulseWindowCell {
  bucket: 'Morning (6–11)' | 'School/Day (11–16)' | 'Post-School (16–20)' | 'Evening (20–22)' | 'Late Night (22–6)';
  weekdayCount: number;
  weekdayPaise: number;
  weekendCount: number;
  weekendPaise: number;
  isHighRisk: boolean;
}

export interface LeakReport {
  windowDays: number;
  totalLeakMonthlyPaise: number;
  totalLeakAnnualPaise: number;
  fiveYearOpportunityPaise: number;
  leakIndexScore: number; // 0-100 (higher = worse leakage)
  leakGrade: 'Tight' | 'Watchful' | 'Leaky' | 'Critical';
  microClusters: MicroLeakCluster[];
  subscriptions: DetectedSubscription[];
  activeSubscriptionMonthlyPaise: number;
  zombieSubscriptionMonthlyPaise: number;
  impulseWindows: ImpulseWindowCell[];
  lateNightSharePct: number;
  weekendSharePct: number;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1]! + sorted[mid]!) / 2)
    : sorted[mid]!;
}

function stdDev(values: number[], mean: number): number {
  if (values.length <= 1) return 0;
  const variance =
    values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
  return Math.sqrt(variance);
}

function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + Math.round(days));
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function timeBucket(time: string): ImpulseWindowCell['bucket'] {
  const h = Number(time.split(':')[0] ?? '12');
  if (h >= 6 && h < 11) return 'Morning (6–11)';
  if (h >= 11 && h < 16) return 'School/Day (11–16)';
  if (h >= 16 && h < 20) return 'Post-School (16–20)';
  if (h >= 20 && h < 22) return 'Evening (20–22)';
  return 'Late Night (22–6)';
}

function isWeekend(isoDate: string): boolean {
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  const day = new Date(y, m - 1, d).getDay();
  return day === 0 || day === 6;
}

export function detectSubscriptions(
  allTransactions: Transaction[],
  overrides: Record<string, SubscriptionOverride> = {},
): DetectedSubscription[] {
  const byMerchant = new Map<string, Transaction[]>();
  for (const tx of allTransactions) {
    if (tx.kind !== 'expense') continue;
    const isSubCandidate =
      tx.category === 'subscriptions' ||
      tx.rail === 'Autopay' ||
      tx.nature === 'fixed';
    if (!isSubCandidate) continue;
    const key = normalizeMerchant(tx.merchant);
    const list = byMerchant.get(key) ?? [];
    list.push(tx);
    byMerchant.set(key, list);
  }

  const results: DetectedSubscription[] = [];
  for (const [merchantKey, list] of byMerchant.entries()) {
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    const latest = sorted[sorted.length - 1]!;
    const override = overrides[merchantKey];
    const amounts = sorted.map((t) => t.amountPaise);
    const medAmt = median(amounts);

    // Compute date gaps between consecutive hits
    const gaps: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      gaps.push(diffDaysISO(sorted[i - 1]!.date, sorted[i]!.date));
    }

    // Must either appear >=2 times with consistent cadence OR be explicitly flagged Autopay/subscriptions
    let cadenceLabel: DetectedSubscription['cadenceLabel'] = 'Monthly';
    let avgGapDays = 30;
    let confidencePct = 55;

    if (gaps.length > 0) {
      const meanGap = gaps.reduce((s, g) => s + g, 0) / gaps.length;
      const cv = meanGap > 0 ? stdDev(gaps, meanGap) / meanGap : 1;
      avgGapDays = Math.round(meanGap);

      if (meanGap >= 5 && meanGap <= 9) {
        cadenceLabel = 'Weekly';
        confidencePct = Math.round(Math.max(55, 96 - cv * 80));
      } else if (meanGap >= 11 && meanGap <= 18) {
        cadenceLabel = 'Bi-weekly';
        confidencePct = Math.round(Math.max(52, 92 - cv * 80));
      } else if (meanGap >= 24 && meanGap <= 36) {
        cadenceLabel = 'Monthly';
        confidencePct = Math.round(Math.max(60, 98 - cv * 90));
      } else if (meanGap >= 330 && meanGap <= 390) {
        cadenceLabel = 'Annual';
        confidencePct = Math.round(Math.max(60, 95 - cv * 60));
      } else if (latest.category !== 'subscriptions' && latest.rail !== 'Autopay') {
        continue;
      }
    } else if (latest.category !== 'subscriptions' && latest.rail !== 'Autopay') {
      continue;
    }

    // Filter out non-subscription study tuition unless explicitly autopay/subscription
    if (latest.category === 'stationery_study' && latest.rail !== 'Autopay') continue;
    if (latest.category === 'recharge_data' && medAmt > 40000) {
      // Allow telecom plans to show transparently as recurring fixed bills
      confidencePct = Math.min(95, confidencePct + 5);
    }

    const monthlyEquivalentPaise =
      cadenceLabel === 'Weekly'
        ? Math.round((medAmt * 52) / 12)
        : cadenceLabel === 'Bi-weekly'
          ? Math.round((medAmt * 26) / 12)
          : cadenceLabel === 'Annual'
            ? Math.round(medAmt / 12)
            : medAmt;

    const usageScore = override?.usageScore ?? (latest.category === 'recharge_data' ? 5 : 2);
    const status = override?.status ?? 'active';
    const isZombieFlag =
      status !== 'paused' &&
      latest.category === 'subscriptions' &&
      usageScore <= 2 &&
      monthlyEquivalentPaise >= 4900;

    results.push({
      merchantKey,
      merchantDisplay: latest.merchant,
      category: latest.category,
      amountPaise: medAmt,
      monthlyEquivalentPaise,
      annualEquivalentPaise: monthlyEquivalentPaise * 12,
      cadenceLabel,
      avgGapDays,
      occurrences: sorted.length,
      confidencePct: Math.min(99, confidencePct),
      lastDate: latest.date,
      nextExpectedDate: addDays(
        latest.date,
        cadenceLabel === 'Weekly'
          ? 7
          : cadenceLabel === 'Bi-weekly'
            ? 14
            : cadenceLabel === 'Annual'
              ? 365
              : 30,
      ),
      status,
      usageScore,
      isZombieFlag,
    });
  }

  return results.sort((a, b) => b.monthlyEquivalentPaise - a.monthlyEquivalentPaise);
}

export function analyzeLeaks(
  allTransactions: Transaction[],
  options: {
    windowDays?: number;
    sipReturnPct?: number;
    monthlySavingsVelocityPaise?: number;
    subscriptionOverrides?: Record<string, SubscriptionOverride>;
    referenceDateISO?: string;
  } = {},
): LeakReport {
  const windowDays = options.windowDays ?? 30;
  const sipReturnPct = options.sipReturnPct ?? 12;
  const dailySaveVelocity = Math.max(2000, (options.monthlySavingsVelocityPaise ?? 150000) / 30);

  const periodTx = filterTransactionsByDays(allTransactions, windowDays, options.referenceDateISO);
  const expenseTx = periodTx.filter((t) => t.kind === 'expense');

  // 1. Recurring discretionary micro-leak clustering by normalized merchant
  // Requires >= 2 occurrences in a leak-prone category so essential meals & one-off buys are never misflagged.
  const clustersMap = new Map<string, Transaction[]>();
  for (const tx of expenseTx) {
    const meta = CATEGORY_MAP[tx.category];
    if (!meta.isLeakProne) continue;
    if (tx.category === 'subscriptions') continue;
    const key = normalizeMerchant(tx.merchant);
    const arr = clustersMap.get(key) ?? [];
    arr.push(tx);
    clustersMap.set(key, arr);
  }

  const microClusters: MicroLeakCluster[] = [];
  for (const [key, list] of clustersMap.entries()) {
    if (list.length < 2) continue;
    const totalPaise = list.reduce((s, t) => s + t.amountPaise, 0);
    const latest = list[list.length - 1]!;
    const avgTicketPaise = Math.round(totalPaise / list.length);
    const monthlyProjectedPaise = Math.round((totalPaise / Math.max(1, windowDays)) * 30);
    const annualProjectedPaise = monthlyProjectedPaise * 12;
    const fiveYearSipPaise = computeMonthlySipFV(monthlyProjectedPaise, sipReturnPct, 5);
    const goalDelayDays = Math.ceil(monthlyProjectedPaise / dailySaveVelocity);

    const severity: MicroLeakCluster['severity'] =
      monthlyProjectedPaise >= 75000 || list.length >= 8
        ? 'high'
        : monthlyProjectedPaise >= 35000 || list.length >= 4
          ? 'medium'
          : 'low';

    const reason =
      list.length >= 6
        ? `${list.length} small taps averaging ₹${Math.round(avgTicketPaise / 100)} — classic low-friction UPI drip`
        : latest.category === 'delivery'
          ? `${list.length} delivery orders adding packaging & fee drag`
          : `${list.length} recurring discretionary hits in ${windowDays}d`;

    microClusters.push({
      key,
      merchantDisplay: latest.merchant,
      category: latest.category,
      count: list.length,
      totalPaise,
      avgTicketPaise,
      monthlyProjectedPaise,
      annualProjectedPaise,
      fiveYearSipPaise,
      goalDelayDays,
      severity,
      transactionIds: list.map((t) => t.id),
      reason,
    });
  }

  microClusters.sort((a, b) => b.monthlyProjectedPaise - a.monthlyProjectedPaise);

  // 2. Subscriptions & Autopay
  const subscriptions = detectSubscriptions(allTransactions, options.subscriptionOverrides);
  const activeSubscriptionMonthlyPaise = subscriptions
    .filter((s) => s.status !== 'paused' && s.category === 'subscriptions')
    .reduce((s, sub) => s + sub.monthlyEquivalentPaise, 0);
  const zombieSubscriptionMonthlyPaise = subscriptions
    .filter((s) => s.isZombieFlag)
    .reduce((s, sub) => s + sub.monthlyEquivalentPaise, 0);

  // 3. Impulse window heatmap (time of day × weekday/weekend)
  const bucketOrder: ImpulseWindowCell['bucket'][] = [
    'Morning (6–11)',
    'School/Day (11–16)',
    'Post-School (16–20)',
    'Evening (20–22)',
    'Late Night (22–6)',
  ];
  const cellMap = new Map<ImpulseWindowCell['bucket'], ImpulseWindowCell>();
  for (const b of bucketOrder) {
    cellMap.set(b, {
      bucket: b,
      weekdayCount: 0,
      weekdayPaise: 0,
      weekendCount: 0,
      weekendPaise: 0,
      isHighRisk: false,
    });
  }

  let totalExpensePaise = 0;
  let lateNightPaise = 0;
  let weekendPaise = 0;

  for (const tx of expenseTx) {
    totalExpensePaise += tx.amountPaise;
    const b = timeBucket(tx.time);
    const cell = cellMap.get(b)!;
    const wknd = isWeekend(tx.date);
    if (wknd) {
      cell.weekendCount += 1;
      cell.weekendPaise += tx.amountPaise;
      weekendPaise += tx.amountPaise;
    } else {
      cell.weekdayCount += 1;
      cell.weekdayPaise += tx.amountPaise;
    }
    if (b === 'Late Night (22–6)') lateNightPaise += tx.amountPaise;
  }

  const impulseWindows = bucketOrder.map((b) => {
    const c = cellMap.get(b)!;
    const combined = c.weekdayPaise + c.weekendPaise;
    c.isHighRisk =
      (b === 'Late Night (22–6)' && combined > 25000) ||
      (totalExpensePaise > 0 && combined / totalExpensePaise > 0.34);
    return c;
  });

  // 4. Aggregate Leak Metrics
  const microLeakMonthly = microClusters.reduce((s, c) => s + c.monthlyProjectedPaise, 0);
  const totalLeakMonthlyPaise = microLeakMonthly + zombieSubscriptionMonthlyPaise;
  const totalLeakAnnualPaise = totalLeakMonthlyPaise * 12;
  const fiveYearOpportunityPaise = computeMonthlySipFV(totalLeakMonthlyPaise, sipReturnPct, 5);

  const lateNightSharePct =
    totalExpensePaise > 0 ? Math.round((lateNightPaise / totalExpensePaise) * 1000) / 10 : 0;
  const weekendSharePct =
    totalExpensePaise > 0 ? Math.round((weekendPaise / totalExpensePaise) * 1000) / 10 : 0;

  const monthlyExpense = Math.round((totalExpensePaise / Math.max(1, windowDays)) * 30);
  const leakRatio = monthlyExpense > 0 ? totalLeakMonthlyPaise / monthlyExpense : 0;
  const rawIndex = Math.round(
    Math.min(
      95,
      leakRatio * 90 + (zombieSubscriptionMonthlyPaise > 0 ? 8 : 0) + (lateNightSharePct > 15 ? 6 : 0),
    ),
  );
  const leakGrade: LeakReport['leakGrade'] =
    rawIndex >= 72 ? 'Critical' : rawIndex >= 45 ? 'Leaky' : rawIndex >= 24 ? 'Watchful' : 'Tight';

  return {
    windowDays,
    totalLeakMonthlyPaise,
    totalLeakAnnualPaise,
    fiveYearOpportunityPaise,
    leakIndexScore: rawIndex,
    leakGrade,
    microClusters,
    subscriptions,
    activeSubscriptionMonthlyPaise,
    zombieSubscriptionMonthlyPaise,
    impulseWindows,
    lateNightSharePct,
    weekendSharePct,
  };
}
