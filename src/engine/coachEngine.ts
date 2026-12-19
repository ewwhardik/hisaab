import type {
  CoachAction,
  CoachMessage,
  FinancialStatements,
  SavingsGoal,
  Transaction,
  TrialBalanceReport,
} from './types';
import { createId, formatINR, getISOWeekKey } from './format';
import { CATEGORY_MAP } from './ledger';
import type { LeakReport } from './leakDetector';
import { computeMonthlySipFV, evaluateAffordability, projectGoal } from './simulator';

export interface CoachContext {
  studentName: string;
  monthlyAllowancePaise: number;
  sipReturnPct: number;
  todayISO: string;
  statements: FinancialStatements;
  trialBalance: TrialBalanceReport;
  leakReport: LeakReport;
  goals: SavingsGoal[];
  monthlyVelocityPaise: number;
  transactions: Transaction[];
}

export const QUICK_COACH_PROMPTS = [
  'Where is my money leaking right now?',
  'Can I afford a ₹1,200 concert ticket?',
  'Audit my recurring subscriptions',
  'How do I reach my #1 goal faster?',
  'Explain my Trial Balance (Dr = Cr)',
  'Mera chai aur snacks kharcha kitna hai?',
] as const;

export function answerCoachDeterministic(
  question: string,
  ctx: CoachContext,
): CoachMessage {
  const q = question.toLowerCase();
  const topCluster = ctx.leakReport.microClusters[0];
  const zombieSub = ctx.leakReport.subscriptions.find((s) => s.isZombieFlag);
  const primaryGoal = [...ctx.goals].sort((a, b) => a.priority - b.priority)[0];
  const primaryProj = primaryGoal
    ? projectGoal(primaryGoal, ctx.monthlyVelocityPaise, ctx.todayISO)
    : null;
  const weekKey = getISOWeekKey();

  // 1. Affordability query ("can I afford 1200...", "should I buy 899...")
  if (/(afford|buy|kharid|purchase|spend|ticket|shoes|sneakers|should i get)/i.test(q)) {
    const amtMatch = q.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:,\d{2,3})*(?:\.\d{1,2})?)/);
    if (amtMatch) {
      const rupees = Number((amtMatch[1] ?? '').replace(/,/g, ''));
      if (Number.isFinite(rupees) && rupees > 0) {
        const amtPaise = Math.round(rupees * 100);
        const verdict = evaluateAffordability(
          amtPaise,
          ctx.statements.cashAssetPaise,
          ctx.statements.avgDailySpendPaise,
          ctx.monthlyAllowancePaise,
          ctx.monthlyVelocityPaise,
        );
        const fiveYrOpportunity = Math.round(amtPaise * Math.pow(1 + ctx.sipReturnPct / 100, 5));

        const actions: CoachAction[] = [];
        if (verdict.verdict !== 'safe' && primaryGoal) {
          actions.push({
            id: createId('act'),
            label: `Lock ${formatINR(amtPaise)} in 24h Vault`,
            description: 'Apply cooling-off friction to beat present bias before paying.',
            type: 'add_vault_item',
            payload: {
              title: question.slice(0, 40),
              merchant: 'Planned Purchase',
              amountPaise: amtPaise,
              category: 'shopping_lifestyle',
              goalId: primaryGoal.id,
            },
          });
        }

        return {
          id: createId('msg'),
          role: 'assistant',
          createdAt: new Date().toISOString(),
          engine: 'deterministic',
          content: [
            `**Verdict: ${verdict.headline}** (${verdict.verdict.toUpperCase()})`,
            '',
            verdict.reasons.join(' '),
            `Buying this uses **${verdict.pctOfAllowance}%** of your monthly allowance, reduces spending runway from **${verdict.remainingDaysRunwayBefore} → ${verdict.remainingDaysRunwayAfter} days**, and pushes ${primaryGoal ? `**${primaryGoal.name}**` : 'your savings goal'} back by roughly **${verdict.goalDelayDays} days**.`,
            `In Commerce terms (opportunity cost at ${ctx.sipReturnPct}% p.a. compounding), investing ${formatINR(amtPaise)} once for 5 years grows to **${formatINR(fiveYrOpportunity)}**.`,
          ].join('\n'),
          evidence: [
            { label: 'Current liquid balance', value: formatINR(verdict.liquidCashPaise), ref: 'A/c 1001 + 1002' },
            { label: 'Balance after purchase', value: formatINR(verdict.cashAfterPaise) },
            { label: 'Runway impact', value: `${verdict.remainingDaysRunwayBefore}d → ${verdict.remainingDaysRunwayAfter}d` },
            { label: '5-yr opportunity cost', value: formatINR(fiveYrOpportunity), ref: `${ctx.sipReturnPct}% p.a.` },
          ],
          actions,
        };
      }
    }
  }

  // 2. Trial Balance / Double-entry accounting query
  if (/(trial balance|journal|dr\s*=?\s*cr|debit|credit|double[- ]?entry|account|bahi|ledger)/i.test(q)) {
    return {
      id: createId('msg'),
      role: 'assistant',
      createdAt: new Date().toISOString(),
      engine: 'deterministic',
      content: [
        `Your **Bahi Double-Entry Ledger** currently holds **${ctx.trialBalance.entryCount} balanced journal entries** and is **${ctx.trialBalance.isBalanced ? 'EXACTLY BALANCED (₹0.00 diff)' : 'OUT OF BALANCE'}**.`,
        '',
        `Every ₹1 spent posts **Dr Expense (Nominal A/c)** and **Cr UPI Bank / Cash (Real A/c)**. Moving money to a goal swaps two Real Assets (**Dr Goal Reserve 1201 / Cr UPI Bank 1001**), so your net worth stays accurate while spendable cash shrinks.`,
        `Right now, your **Fixed / Variable / Discretionary** split is **${ctx.statements.fixedRatioPct}% / ${Math.round((ctx.statements.variableExpensePaise / Math.max(1, ctx.statements.totalExpensePaise)) * 1000) / 10}% / ${ctx.statements.discretionaryRatioPct}%**.`,
      ].join('\n'),
      evidence: [
        { label: 'Total Debits (Dr)', value: formatINR(ctx.trialBalance.totalDebitPaise, true) },
        { label: 'Total Credits (Cr)', value: formatINR(ctx.trialBalance.totalCreditPaise, true) },
        { label: 'Imbalance', value: formatINR(ctx.trialBalance.differencePaise, true) },
        { label: 'Goal Reserve (1201)', value: formatINR(ctx.statements.goalReservePaise) },
      ],
    };
  }

  // 3. Subscriptions / autopay audit
  if (/(subscription|autopay|ott|spotify|netflix|youtube|recurring|zombie|mandate)/i.test(q)) {
    const subs = ctx.leakReport.subscriptions.filter((s) => s.category === 'subscriptions');
    const flaggedCount = subs.filter((s) => s.isZombieFlag).length;
    const actions: CoachAction[] = [];
    if (zombieSub) {
      actions.push({
        id: createId('act'),
        label: `Flag ${zombieSub.merchantDisplay} as Paused`,
        description: `Simulates cancelling ${formatINR(zombieSub.monthlyEquivalentPaise)}/mo (${formatINR(zombieSub.annualEquivalentPaise)}/yr).`,
        type: 'pause_subscription',
        payload: { merchantKey: zombieSub.merchantKey },
      });
    }
    const listText =
      subs.length === 0
        ? 'No recurring digital subscriptions detected yet.'
        : subs
            .slice(0, 5)
            .map(
              (s) =>
                `- **${s.merchantDisplay}**: ${formatINR(s.monthlyEquivalentPaise)}/mo (${s.cadenceLabel}, ${s.confidencePct}% match)${s.isZombieFlag ? ' — low usage flagged' : ''}`,
            )
            .join('\n');

    return {
      id: createId('msg'),
      role: 'assistant',
      createdAt: new Date().toISOString(),
      engine: 'deterministic',
      content: [
        `I scanned your full ledger using **inter-arrival interval variance** and found **${subs.length} digital subscription(s)** totaling **${formatINR(ctx.leakReport.activeSubscriptionMonthlyPaise)}/month** (${formatINR(ctx.leakReport.activeSubscriptionMonthlyPaise * 12)}/year). **${flaggedCount}** appear low-use (zombie autopay).`,
        '',
        listText,
        '',
        zombieSub
          ? `Pausing just **${zombieSub.merchantDisplay}** frees **${formatINR(zombieSub.annualEquivalentPaise)}/year** — worth **${formatINR(computeMonthlySipFV(zombieSub.monthlyEquivalentPaise, ctx.sipReturnPct, 5))}** in a 5-year SIP at ${ctx.sipReturnPct}%.`
          : 'All detected subscriptions look active or already paused.',
      ].join('\n'),
      evidence: [
        { label: 'Active OTT / Autopay', value: `${formatINR(ctx.leakReport.activeSubscriptionMonthlyPaise)}/mo` },
        { label: 'Zombie flagged', value: `${formatINR(ctx.leakReport.zombieSubscriptionMonthlyPaise)}/mo` },
        { label: 'Annualized burn', value: formatINR(ctx.leakReport.activeSubscriptionMonthlyPaise * 12) },
      ],
      actions,
    };
  }

  // 4. Category specific Hinglish query (chai / snacks / momos / delivery / zomato / swiggy)
  if (/(chai|tea|snack|momo|canteen|food|zomato|swiggy|blinkit|zepto|delivery|kharcha)/i.test(q)) {
    const wantsDelivery = /(zomato|swiggy|blinkit|zepto|delivery)/i.test(q);
    const targetCat = wantsDelivery ? 'delivery' : 'snacks_chai';
    const catMeta = CATEGORY_MAP[targetCat];
    const matching = ctx.leakReport.microClusters.filter((c) => c.category === targetCat);
    const monthlyTotal = matching.reduce((s, c) => s + c.monthlyProjectedPaise, 0);
    const totalCount = matching.reduce((s, c) => s + c.count, 0);
    const cutTarget = Math.max(20000, Math.round(monthlyTotal * 0.65));
    const freedMonthly = Math.max(0, monthlyTotal - cutTarget);
    const fiveYr = computeMonthlySipFV(freedMonthly, ctx.sipReturnPct, 5);

    const actions: CoachAction[] =
      monthlyTotal > 0
        ? [
            {
              id: createId('act'),
              label: `Cap ${catMeta.shortLabel} at ${formatINR(cutTarget)}/mo`,
              description: `Sets a hard monthly ceiling and saves ~${formatINR(freedMonthly)}/mo.`,
              type: 'set_budget_cap',
              payload: { category: targetCat, monthlyCapPaise: cutTarget },
            },
          ]
        : [];

    return {
      id: createId('msg'),
      role: 'assistant',
      createdAt: new Date().toISOString(),
      engine: 'deterministic',
      content:
        monthlyTotal > 0
          ? [
              `Over the last 30 days, **${catMeta.label}** caused **${totalCount} transactions** at a projected pace of **${formatINR(monthlyTotal)}/month** (${formatINR(monthlyTotal * 12)}/year).`,
              '',
              `Top spots: ${matching.slice(0, 3).map((m) => `**${m.merchantDisplay}** (${m.count}×, avg ${formatINR(m.avgTicketPaise)})`).join(', ')}.`,
              `Trimming this by just **35%** frees **${formatINR(freedMonthly)}/month**, which compounds to **${formatINR(fiveYr)}** over 5 years at ${ctx.sipReturnPct}% p.a. — classic *pain-of-paying* recovery.`,
            ].join('\n')
          : `Good news — no recurring micro-leak clusters detected in **${catMeta.label}** right now!`,
      evidence: [
        { label: '30d projected spend', value: `${formatINR(monthlyTotal)}/mo`, ref: `A/c ${catMeta.accountCode}` },
        { label: 'Frequency', value: `${totalCount} taps` },
        { label: '35% cut savings', value: `${formatINR(freedMonthly)}/mo` },
        { label: '5-yr SIP value of cut', value: formatINR(fiveYr) },
      ],
      actions,
    };
  }

  // 5. Goal acceleration query
  if (/(goal|save|target|faster|headphone|calculator|trip|laptop|buffer|reach)/i.test(q) && primaryGoal && primaryProj) {
    const cutGain = topCluster ? Math.round(topCluster.monthlyProjectedPaise * 0.4) : 30000;
    const boosted = projectGoal(primaryGoal, ctx.monthlyVelocityPaise, ctx.todayISO, cutGain);
    const daysSaved =
      primaryProj.estimatedDaysAtVelocity !== null && boosted.estimatedDaysAtVelocity !== null
        ? Math.max(0, primaryProj.estimatedDaysAtVelocity - boosted.estimatedDaysAtVelocity)
        : 0;
    const actions: CoachAction[] = [
      {
        id: createId('act'),
        label: `Move ₹250 to ${primaryGoal.name}`,
        description: 'Posts balanced Dr Goal Reserve (1201) / Cr UPI Bank (1001).',
        type: 'fund_goal',
        payload: { goalId: primaryGoal.id, amountPaise: 25000 },
      },
      {
        id: createId('act'),
        label: 'Commit weekly challenge',
        description: `Save ~${formatINR(Math.round(cutGain / 4))} this week inside Reminders.`,
        type: 'add_commitment',
        payload: {
          weekKey,
          title: topCluster
            ? `Skip 2 ${topCluster.merchantDisplay} orders`
            : 'Zero impulse delivery week',
          estimatedSavingPaise: Math.round(cutGain / 4),
        },
      },
    ];

    return {
      id: createId('msg'),
      role: 'assistant',
      createdAt: new Date().toISOString(),
      engine: 'deterministic',
      content: [
        `Your #1 goal **${primaryGoal.name}** is **${primaryProj.progressPct}% funded** (${formatINR(primaryProj.remainingPaise)} remaining).`,
        '',
        `At your real trailing 30-day savings velocity (**${formatINR(ctx.monthlyVelocityPaise)}/mo**), it projects to finish in **${primaryProj.estimatedDaysAtVelocity ?? '∞'} days** (${primaryProj.projectedDate ?? 'stalled'}).`,
        `Cutting ${topCluster ? `40% of **${topCluster.merchantDisplay}**` : 'small impulse taps'} (+${formatINR(cutGain)}/mo) accelerates **${primaryGoal.name}** by **${daysSaved} days** — landing around **${boosted.projectedDate ?? 'sooner'}**.`,
      ].join('\n'),
      evidence: [
        { label: 'Remaining', value: formatINR(primaryProj.remainingPaise) },
        { label: 'Current velocity', value: `${formatINR(ctx.monthlyVelocityPaise)}/mo` },
        { label: 'Required pace', value: `${formatINR(primaryProj.requiredMonthlyPaise)}/mo` },
        { label: 'Acceleration', value: `${daysSaved} days earlier` },
      ],
      actions,
    };
  }

  // 6. Default: comprehensive leak diagnosis
  const actions: CoachAction[] = [];
  if (topCluster) {
    actions.push({
      id: createId('act'),
      label: `Cap ${CATEGORY_MAP[topCluster.category].shortLabel} at ${formatINR(Math.max(15000, Math.round(topCluster.monthlyProjectedPaise * 0.65)))}/mo`,
      description: `Targets your #1 leak (${topCluster.merchantDisplay}).`,
      type: 'set_budget_cap',
      payload: {
        category: topCluster.category,
        monthlyCapPaise: Math.max(15000, Math.round(topCluster.monthlyProjectedPaise * 0.65)),
      },
    });
  }
  if (zombieSub) {
    actions.push({
      id: createId('act'),
      label: `Pause ${zombieSub.merchantDisplay}`,
      description: `Reclaims ${formatINR(zombieSub.monthlyEquivalentPaise)}/mo low-use autopay.`,
      type: 'pause_subscription',
      payload: { merchantKey: zombieSub.merchantKey },
    });
  }

  return {
    id: createId('msg'),
    role: 'assistant',
    createdAt: new Date().toISOString(),
    engine: 'deterministic',
    content: [
      `Your **Leak Index is ${ctx.leakReport.leakIndexScore}/100 (${ctx.leakReport.leakGrade})**. Small recurring leaks + zombie autopay are draining roughly **${formatINR(ctx.leakReport.totalLeakMonthlyPaise)}/month** (${formatINR(ctx.leakReport.totalLeakAnnualPaise)}/year).`,
      '',
      topCluster
        ? `- **#1 Micro-Leak:** ${topCluster.merchantDisplay} — **${topCluster.count} hits** (${formatINR(topCluster.monthlyProjectedPaise)}/mo pace; **${formatINR(topCluster.fiveYearSipPaise)}** over 5 yrs at ${ctx.sipReturnPct}%).`
        : '- **Micro-Leaks:** None above threshold right now.',
      zombieSub
        ? `- **Zombie Autopay:** ${zombieSub.merchantDisplay} — **${formatINR(zombieSub.monthlyEquivalentPaise)}/mo** flagged low usage.`
        : '- **Zombie Autopay:** Clean.',
      `- **Small Tickets (≤₹200):** ${ctx.statements.microSpendCount} taps = **${ctx.statements.microSpendRatioPct}%** of monthly spend. **Late-night share:** ${ctx.leakReport.lateNightSharePct}%.`,
    ].join('\n'),
    evidence: [
      { label: 'Total monthly leak', value: formatINR(ctx.leakReport.totalLeakMonthlyPaise) },
      { label: '5-yr SIP opportunity', value: formatINR(ctx.leakReport.fiveYearOpportunityPaise) },
      { label: 'Savings ratio', value: `${ctx.statements.savingsRatioPct}%` },
      { label: 'Late-night spend', value: `${ctx.leakReport.lateNightSharePct}%` },
    ],
    actions,
  };
}

/**
 * Optional Live Gemini BYOK Adapter (zero backend required, key kept strictly in sessionStorage!).
 * Injects exact computed Trial Balance & Leak Report so the LLM cannot hallucinate rupee totals.
 */
export async function askCoachGemini(
  question: string,
  ctx: CoachContext,
  apiKey: string,
  model = 'gemini-2.5-flash',
): Promise<CoachMessage> {
  const systemPrompt = `You are Hisaab Coach, an honest, sharp personal finance coach built by a Class 11 Indian Commerce student.
Strictly use ONLY the verified numbers below (do NOT invent balances or transactions). Reference Class 11 concepts (double-entry Dr/Cr, opportunity cost, fixed/variable/discretionary, pain of paying) naturally in concise markdown (max 140 words). Use ₹ formatting.

VERIFIED LEDGER SNAPSHOT (${ctx.todayISO}):
- Student: ${ctx.studentName}
- Monthly Allowance: ${formatINR(ctx.monthlyAllowancePaise)}
- Liquid Balance (A/c 1001+1002): ${formatINR(ctx.statements.cashAssetPaise)}
- Goal Reserve (A/c 1201): ${formatINR(ctx.statements.goalReservePaise)}
- 30d Income: ${formatINR(ctx.statements.totalIncomePaise)} | 30d Expense: ${formatINR(ctx.statements.totalExpensePaise)} | Savings Ratio: ${ctx.statements.savingsRatioPct}%
- Micro-spends (<=₹200): ${ctx.statements.microSpendCount} taps (${ctx.statements.microSpendRatioPct}% of spend)
- Trial Balance: ${ctx.trialBalance.isBalanced ? 'BALANCED' : 'UNBALANCED'} (Dr ${formatINR(ctx.trialBalance.totalDebitPaise, true)} = Cr ${formatINR(ctx.trialBalance.totalCreditPaise, true)})
- Leak Index: ${ctx.leakReport.leakIndexScore}/100 (${ctx.leakReport.leakGrade}) | Total leak: ${formatINR(ctx.leakReport.totalLeakMonthlyPaise)}/mo | 5-yr SIP opportunity (${ctx.sipReturnPct}%): ${formatINR(ctx.leakReport.fiveYearOpportunityPaise)}
- Top Micro-Leaks: ${ctx.leakReport.microClusters.slice(0, 4).map((c) => `${c.merchantDisplay} (${c.count}x, ${formatINR(c.monthlyProjectedPaise)}/mo)`).join('; ') || 'none'}
- Subscriptions: ${ctx.leakReport.subscriptions.filter((s) => s.category === 'subscriptions').map((s) => `${s.merchantDisplay} ${formatINR(s.monthlyEquivalentPaise)}/mo${s.isZombieFlag ? ' [ZOMBIE]' : ''}`).join('; ') || 'none'}
- Goals: ${ctx.goals.map((g) => `${g.name} (${formatINR(g.savedPaise)}/${formatINR(g.targetPaise)})`).join('; ')}`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: `${systemPrompt}\n\nStudent Question: ${question}` }],
        },
      ],
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: 320,
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini API returned HTTP ${res.status}. Falling back to Deterministic Engine.`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const replyText = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!replyText) {
    throw new Error('Gemini returned an empty response. Falling back to Deterministic Engine.');
  }

  // Reuse deterministic evidence pills for full mathematical auditability
  const detRef = answerCoachDeterministic(question, ctx);
  return {
    id: createId('msg'),
    role: 'assistant',
    createdAt: new Date().toISOString(),
    engine: 'gemini',
    content: replyText,
    evidence: detRef.evidence,
    actions: detRef.actions,
  };
}
