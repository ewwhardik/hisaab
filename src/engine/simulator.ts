import type { SavingsGoal, Transaction } from './types';
import { addDaysISO, diffDaysISO } from './format';
import { filterTransactionsByDays } from './ledger';

export interface SipCurvePoint {
  year: number;
  label: string;
  linearRupees: number;
  liquidRdRupees: number;
  indexSipRupees: number;
}

/**
 * Annuity-due monthly SIP Future Value (standard Indian mutual fund / Business Maths formula):
 *   FV = P * [((1 + r)^n - 1) / r] * (1 + r)
 * where P = monthly contribution, r = annualRate / 12, n = years * 12
 */
export function computeMonthlySipFV(
  monthlyPaise: number,
  annualRatePct: number,
  years: number,
): number {
  if (monthlyPaise <= 0 || years <= 0) return 0;
  const n = Math.round(years * 12);
  if (annualRatePct <= 0) return Math.round(monthlyPaise * n);
  const r = annualRatePct / 100 / 12;
  const fv = monthlyPaise * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
  return Math.round(fv);
}

export function buildCompoundingCurve(
  monthlyPaise: number,
  sipReturnPct = 12,
  rdReturnPct = 6.5,
  maxYears = 10,
): SipCurvePoint[] {
  const pts: SipCurvePoint[] = [];
  for (let y = 1; y <= maxYears; y++) {
    pts.push({
      year: y,
      label: `Yr ${y}`,
      linearRupees: Math.round(computeMonthlySipFV(monthlyPaise, 0, y) / 100),
      liquidRdRupees: Math.round(computeMonthlySipFV(monthlyPaise, rdReturnPct, y) / 100),
      indexSipRupees: Math.round(computeMonthlySipFV(monthlyPaise, sipReturnPct, y) / 100),
    });
  }
  return pts;
}

export interface GoalProjection {
  goal: SavingsGoal;
  remainingPaise: number;
  progressPct: number;
  daysUntilTarget: number;
  requiredDailyPaise: number;
  requiredMonthlyPaise: number;
  estimatedDaysAtVelocity: number | null;
  projectedDate: string | null;
  status: 'funded' | 'on_track' | 'at_risk' | 'stalled';
  daysDeltaVsTarget: number | null; // negative = early, positive = late
}

export function computeTrailingMonthlySavingsVelocity(
  transactions: Transaction[],
  windowDays = 30,
  referenceDateISO?: string,
): number {
  const recent = filterTransactionsByDays(transactions, windowDays, referenceDateISO);
  let goalTransfers = 0;
  let income = 0;
  let expense = 0;
  for (const t of recent) {
    if (t.kind === 'goal_transfer') goalTransfers += t.amountPaise;
    else if (t.kind === 'income') income += t.amountPaise;
    else if (t.kind === 'expense') expense += t.amountPaise;
  }
  const netSurplus = Math.max(0, income - expense);
  // Real savings velocity prioritizes actual earmarked transfers + conservative surplus
  const blended = Math.max(goalTransfers, Math.round(netSurplus * 0.85));
  return Math.round((blended / Math.max(1, windowDays)) * 30);
}

export function projectGoal(
  goal: SavingsGoal,
  monthlyVelocityPaise: number,
  todayISO: string,
  extraMonthlyPaise = 0,
): GoalProjection {
  const remainingPaise = Math.max(0, goal.targetPaise - goal.savedPaise);
  const progressPct =
    goal.targetPaise > 0
      ? Math.min(100, Math.round((goal.savedPaise / goal.targetPaise) * 1000) / 10)
      : 100;
  const daysUntilTarget = Math.max(0, diffDaysISO(todayISO, goal.targetDate));
  const requiredDailyPaise =
    remainingPaise > 0 ? Math.ceil(remainingPaise / Math.max(1, daysUntilTarget)) : 0;
  const requiredMonthlyPaise = requiredDailyPaise * 30;

  if (remainingPaise === 0) {
    return {
      goal,
      remainingPaise: 0,
      progressPct: 100,
      daysUntilTarget,
      requiredDailyPaise: 0,
      requiredMonthlyPaise: 0,
      estimatedDaysAtVelocity: 0,
      projectedDate: todayISO,
      status: 'funded',
      daysDeltaVsTarget: -daysUntilTarget,
    };
  }

  const effectiveMonthly = Math.max(0, monthlyVelocityPaise + extraMonthlyPaise);
  const dailyRate = effectiveMonthly / 30;
  if (dailyRate <= 0) {
    return {
      goal,
      remainingPaise,
      progressPct,
      daysUntilTarget,
      requiredDailyPaise,
      requiredMonthlyPaise,
      estimatedDaysAtVelocity: null,
      projectedDate: null,
      status: 'stalled',
      daysDeltaVsTarget: null,
    };
  }

  const estimatedDaysAtVelocity = Math.ceil(remainingPaise / dailyRate);
  const projectedDate = addDaysISO(todayISO, estimatedDaysAtVelocity);
  const daysDeltaVsTarget = estimatedDaysAtVelocity - daysUntilTarget;
  const status = daysDeltaVsTarget <= 7 ? 'on_track' : 'at_risk';

  return {
    goal,
    remainingPaise,
    progressPct,
    daysUntilTarget,
    requiredDailyPaise,
    requiredMonthlyPaise,
    estimatedDaysAtVelocity,
    projectedDate,
    status,
    daysDeltaVsTarget,
  };
}

export interface AffordabilityVerdict {
  amountPaise: number;
  liquidCashPaise: number;
  cashAfterPaise: number;
  remainingDaysRunwayBefore: number;
  remainingDaysRunwayAfter: number;
  goalDelayDays: number;
  pctOfAllowance: number;
  verdict: 'safe' | 'caution' | 'defer';
  headline: string;
  reasons: string[];
}

export function evaluateAffordability(
  purchasePaise: number,
  liquidCashPaise: number,
  avgDailySpendPaise: number,
  monthlyAllowancePaise: number,
  monthlyVelocityPaise: number,
): AffordabilityVerdict {
  const safeDaily = Math.max(100, avgDailySpendPaise);
  const cashAfterPaise = liquidCashPaise - purchasePaise;
  const runwayBefore = Math.floor(Math.max(0, liquidCashPaise) / safeDaily);
  const runwayAfter = cashAfterPaise >= 0 ? Math.floor(cashAfterPaise / safeDaily) : 0;
  const dailySaveRate = Math.max(100, monthlyVelocityPaise / 30);
  const goalDelayDays = Math.ceil(purchasePaise / dailySaveRate);
  const pctOfAllowance =
    monthlyAllowancePaise > 0
      ? Math.round((purchasePaise / monthlyAllowancePaise) * 1000) / 10
      : 100;

  let verdict: 'safe' | 'caution' | 'defer' = 'safe';
  const reasons: string[] = [];

  if (cashAfterPaise < 0) {
    verdict = 'defer';
    reasons.push('Exceeds your current liquid cash/UPI balance.');
  } else if (runwayAfter < 7) {
    verdict = 'defer';
    reasons.push(`Leaves only ${runwayAfter} days of spending runway (under 7-day buffer).`);
  } else if (pctOfAllowance > 35 || goalDelayDays > 21) {
    verdict = 'defer';
    reasons.push(`Takes ${pctOfAllowance}% of monthly allowance and delays your #1 goal by ~${goalDelayDays} days.`);
  } else if (pctOfAllowance > 15 || runwayAfter < 14 || goalDelayDays > 10) {
    verdict = 'caution';
    reasons.push(`Absorbs ${pctOfAllowance}% of allowance; consider a 24-hour Cooling-Off Vault lock first.`);
  } else {
    reasons.push(`Runway stays healthy at ${runwayAfter} days with minimal goal delay (~${goalDelayDays} days).`);
  }

  const headline =
    verdict === 'safe'
      ? 'Fits within your current buffer'
      : verdict === 'caution'
        ? 'Pause 24 hours before buying'
        : 'Defer — hurts runway or goal timeline';

  return {
    amountPaise: purchasePaise,
    liquidCashPaise,
    cashAfterPaise,
    remainingDaysRunwayBefore: runwayBefore,
    remainingDaysRunwayAfter: runwayAfter,
    goalDelayDays,
    pctOfAllowance,
    verdict,
    headline,
    reasons,
  };
}
