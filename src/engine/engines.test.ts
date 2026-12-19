import { describe, expect, it } from 'vitest';
import { buildSeedState, ANCHOR_TODAY_ISO } from '../data/personas';
import { buildJournalEntries, buildTrialBalance, computeFinancialStatements } from './ledger';
import { analyzeLeaks, detectSubscriptions } from './leakDetector';
import { parseBankSmsBatch, parseCsvStatement, parseQuickLog } from './nlpParser';
import {
  buildCompoundingCurve,
  computeMonthlySipFV,
  evaluateAffordability,
  projectGoal,
} from './simulator';
import { answerCoachDeterministic } from './coachEngine';
import { buildWeeklyDigest, generateWeeklyReminderIcs } from './reminders';

describe('Double-Entry Bahi Ledger', () => {
  it('maintains exact Dr === Cr equilibrium (0 paise diff) across all three student personas', () => {
    for (const persona of ['day_scholar', 'hostel_student', 'coaching_hustler'] as const) {
      const state = buildSeedState(persona);
      const entries = buildJournalEntries(
        state.transactions,
        state.profile.openingBalancePaise,
        '2026-09-20',
        0.28,
        state.profile.openingGoalReservePaise ?? 0,
      );
      const tb = buildTrialBalance(entries);

      expect(entries.length).toBeGreaterThan(20);
      expect(tb.isBalanced).toBe(true);
      expect(tb.differencePaise).toBe(0);
      expect(tb.totalDebitPaise).toBe(tb.totalCreditPaise);

      // Real Asset accounts (UPI Bank 1001 & Cash in Hand 1002) must maintain natural Debit balances
      const cashRow = tb.rows.find((r) => r.accountCode === '1002');
      const bankRow = tb.rows.find((r) => r.accountCode === '1001');
      const goalRow = tb.rows.find((r) => r.accountCode === '1201');
      expect(cashRow?.normalSide, `${persona} 1002 Cash balance: dr=${cashRow?.debitPaise} cr=${cashRow?.creditPaise}`).toBe('Dr');
      expect(bankRow?.normalSide, `${persona} 1001 Bank balance: dr=${bankRow?.debitPaise} cr=${bankRow?.creditPaise}`).toBe('Dr');

      // Sum of all Savings Goals must reconcile EXACTLY to A/c 1201 Goal Reserve Fund!
      const goalsTotalPaise = state.goals.reduce((s, g) => s + g.savedPaise, 0);
      expect(goalRow?.debitPaise, `${persona} A/c 1201 vs sum(goals)`).toBe(goalsTotalPaise);

      for (const e of entries) {
        const dr = e.lines.reduce((s, l) => s + l.debitPaise, 0);
        const cr = e.lines.reduce((s, l) => s + l.creditPaise, 0);
        expect(dr).toBe(cr);
      }
    }
  });

  it('tracks asset swap properly for goal transfers without inflating expenses', () => {
    const state = buildSeedState('day_scholar');
    const st = computeFinancialStatements(
      state.transactions,
      state.profile.openingBalancePaise,
      90,
      ANCHOR_TODAY_ISO,
    );
    expect(st.goalReservePaise).toBe(180000); // 3 × ₹600 = ₹1,800
    expect(st.totalIncomePaise).toBeGreaterThan(0);
    expect(st.totalExpensePaise).toBeGreaterThan(0);
    expect(st.cashAssetPaise).toBe(
      state.profile.openingBalancePaise + st.totalIncomePaise - st.totalExpensePaise - st.goalReservePaise,
    );
  });
});

describe('Micro-Leak & Subscription Detector', () => {
  it('detects recurring Spotify & YouTube Premium autopay mandates for day scholar', () => {
    const state = buildSeedState('day_scholar');
    const subs = detectSubscriptions(state.transactions);
    const names = subs.map((s) => s.merchantDisplay.toLowerCase());
    expect(names.some((n) => n.includes('spotify'))).toBe(true);
    expect(names.some((n) => n.includes('youtube'))).toBe(true);
    expect(subs.filter((s) => s.isZombieFlag).length).toBeGreaterThanOrEqual(2);
  });

  it('clusters recurring small UPI spends and generates a 0-100 leak score', () => {
    const state = buildSeedState('day_scholar');
    const report = analyzeLeaks(state.transactions, {
      windowDays: 30,
      sipReturnPct: 12,
      referenceDateISO: ANCHOR_TODAY_ISO,
    });
    expect(report.microClusters.length).toBeGreaterThan(0);
    expect(report.microClusters.every((c) => c.count >= 2)).toBe(true);
    expect(report.leakIndexScore).toBeGreaterThan(0);
    expect(report.leakIndexScore).toBeLessThan(100);
    expect(report.fiveYearOpportunityPaise).toBeGreaterThan(report.totalLeakAnnualPaise);
    expect(report.impulseWindows.length).toBe(5);
  });
});

describe('Hinglish Quick-Log, SMS & CSV Importer', () => {
  it('splits multi-clause Hinglish natural text into multiple accurate drafts', () => {
    const drafts = parseQuickLog('45 momos aur 20 chai upi, paid 149 spotify autopay, got 2000 pocket money from papa');
    expect(drafts.length).toBe(4);
    expect(drafts[0]!.amountPaise).toBe(4500);
    expect(drafts[0]!.category).toBe('snacks_chai');
    expect(drafts[1]!.amountPaise).toBe(2000);
    expect(drafts[1]!.merchant).toBe('Tapri Chai');
    expect(drafts[2]!.category).toBe('subscriptions');
    expect(drafts[2]!.rail).toBe('Autopay');
    expect(drafts[3]!.kind).toBe('income');
    expect(drafts[3]!.category).toBe('allowance');
  });

  it('parses Indian bank/UPI debit & credit SMS alerts accurately', () => {
    const sms = `
      Rs. 45.00 debited from a/c **1234 via UPI to CHAI POINT on 19-12-26 at 16:40.
      INR 2500.00 credited to a/c XX4321 by NEFT/PAPA on 01-12-2026.
    `;
    const drafts = parseBankSmsBatch(sms);
    expect(drafts.length).toBe(2);
    expect(drafts[0]!.kind).toBe('expense');
    expect(drafts[0]!.amountPaise).toBe(4500);
    expect(drafts[0]!.date).toBe('2026-12-19');
    expect(drafts[0]!.time).toBe('16:40');
    expect(drafts[1]!.kind).toBe('income');
    expect(drafts[1]!.amountPaise).toBe(250000);
  });

  it('parses CSV exports and deduplicates matching fingerprints', () => {
    const csv = [
      'Date,Description,Debit,Credit,Mode',
      '2026-12-18,Zomato Order,240,,UPI',
      '2026-12-17,Allowance Credit,,1500,BankTransfer',
    ].join('\n');
    const first = parseCsvStatement(csv);
    expect(first.drafts.length).toBe(2);
    expect(first.drafts[0]!.isDuplicate).toBe(false);
    const fps = new Set(first.drafts.map((d) => d.fingerprint));
    const second = parseCsvStatement(csv, fps);
    expect(second.drafts.every((d) => d.isDuplicate)).toBe(true);
  });
});

describe('Compounding SIP, Goals & Affordability Simulator', () => {
  it('computes accurate annuity-due monthly SIP Future Value', () => {
    // ₹1,000/mo at 12% p.a. for 5 years = ~₹82,486 (standard Indian SIP calculator check)
    const fvPaise = computeMonthlySipFV(100000, 12, 5);
    expect(Math.round(fvPaise / 100)).toBeGreaterThanOrEqual(82000);
    expect(Math.round(fvPaise / 100)).toBeLessThanOrEqual(83000);
    const curve = buildCompoundingCurve(100000, 12, 6.5, 5);
    expect(curve.length).toBe(5);
    expect(curve[4]!.indexSipRupees).toBeGreaterThan(curve[4]!.liquidRdRupees);
    expect(curve[4]!.liquidRdRupees).toBeGreaterThan(curve[4]!.linearRupees);
  });

  it('flags oversized purchases via affordability checker and projects goal acceleration', () => {
    const state = buildSeedState('day_scholar');
    const v = evaluateAffordability(400000, 250000, 15000, 450000, 100000);
    expect(v.verdict).toBe('defer');
    const base = projectGoal(state.goals[0]!, 100000, ANCHOR_TODAY_ISO);
    const faster = projectGoal(state.goals[0]!, 100000, ANCHOR_TODAY_ISO, 50000);
    expect(faster.estimatedDaysAtVelocity!).toBeLessThan(base.estimatedDaysAtVelocity!);
  });
});

describe('Deterministic Coach & Weekly Reminder ICS', () => {
  it('answers leak, trial balance, and affordability questions with exact evidence pills & actions', () => {
    const state = buildSeedState('day_scholar');
    const entries = buildJournalEntries(state.transactions, state.profile.openingBalancePaise);
    const tb = buildTrialBalance(entries);
    const st = computeFinancialStatements(state.transactions, state.profile.openingBalancePaise, 30, ANCHOR_TODAY_ISO);
    const leak = analyzeLeaks(state.transactions, { referenceDateISO: ANCHOR_TODAY_ISO });
    const ctx = {
      studentName: 'Aarav',
      monthlyAllowancePaise: state.profile.monthlyAllowancePaise,
      sipReturnPct: 12,
      todayISO: ANCHOR_TODAY_ISO,
      statements: st,
      trialBalance: tb,
      leakReport: leak,
      goals: state.goals,
      monthlyVelocityPaise: 120000,
      transactions: state.transactions,
    };

    const affordReply = answerCoachDeterministic('Can I afford a ₹1,200 concert ticket?', ctx);
    expect(affordReply.evidence?.length).toBeGreaterThanOrEqual(3);
    expect(affordReply.content).toContain('Verdict');

    const tbReply = answerCoachDeterministic('Explain my Trial Balance', ctx);
    expect(tbReply.content).toContain('BALANCED');

    const leakReply = answerCoachDeterministic('Where is my money leaking?', ctx);
    expect(leakReply.actions?.length).toBeGreaterThan(0);
  });

  it('builds valid RFC-5545 recurring weekly .ics calendar payload', () => {
    const state = buildSeedState('day_scholar');
    const leak = analyzeLeaks(state.transactions, { referenceDateISO: ANCHOR_TODAY_ISO });
    const digest = buildWeeklyDigest('Aarav', state.transactions, leak, state.goals, ANCHOR_TODAY_ISO);
    const ics = generateWeeklyReminderIcs(state.reminders, digest);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=SU');
    expect(ics).toContain('END:VCALENDAR');
    expect(digest.whatsappText).toContain('Hisaab Weekly Money Review');
  });
});
