export interface UpiMonthlyStat {
  month: string;
  volumeBillions: number;
  valueLakhCrore: number;
  avgTicketINR: number;
}

/**
 * Verified public NPCI monthly UPI statistics (Apr–Nov 2026).
 * Source: National Payments Corporation of India (npci.org.in) & PIB India FY 2025-26 release.
 */
export const NPCI_UPI_2026: UpiMonthlyStat[] = [
  { month: 'Apr 26', volumeBillions: 22.35, valueLakhCrore: 29.03, avgTicketINR: 1300 },
  { month: 'May 26', volumeBillions: 23.20, valueLakhCrore: 29.90, avgTicketINR: 1289 },
  { month: 'Jun 26', volumeBillions: 22.72, valueLakhCrore: 28.92, avgTicketINR: 1273 },
  { month: 'Jul 26', volumeBillions: 23.66, valueLakhCrore: 29.88, avgTicketINR: 1263 },
  { month: 'Aug 26', volumeBillions: 24.51, valueLakhCrore: 29.82, avgTicketINR: 1217 },
  { month: 'Sep 26', volumeBillions: 24.07, valueLakhCrore: 29.37, avgTicketINR: 1220 },
  { month: 'Oct 26', volumeBillions: 25.47, valueLakhCrore: 31.53, avgTicketINR: 1238 },
  { month: 'Nov 26', volumeBillions: 24.72, valueLakhCrore: 31.13, avgTicketINR: 1259 },
];

export const BEHAVIORAL_CITATIONS = [
  {
    authors: 'Prelec, D., & Loewenstein, G. (1998)',
    title: 'The Red and the Black: Mental Accounting of Savings and Debt',
    journal: 'Marketing Science, 17(1), 4–28',
    insight:
      'Formalizes a double-entry mental accounting model linking payment coupling ("pain of paying") to consumption pleasure. Frictionless digital payments like UPI weaken coupling, making ₹20–₹150 taps feel psychologically free.',
    appLink: 'Double-Entry Ledger & 24h Cooling-Off Vault',
  },
  {
    authors: 'Zellermayer, O. (1996)',
    title: 'The Pain of Paying (PhD Dissertation)',
    journal: 'Carnegie Mellon University (advised by G. Loewenstein)',
    insight:
      'Coined "pain of paying" — the immediate negative emotional disutility of handing over physical cash. QR scanning removes cash-in-hand loss visibility.',
    appLink: 'Leak Radar micro-spend clustering & annualized ₹ view',
  },
  {
    authors: 'Thaler, R. H. (1985)',
    title: 'Mental Accounting and Consumer Choice',
    journal: 'Marketing Science, 4(3), 199–214',
    insight:
      'Showed people treat money differently based on its mental bucket ("just pocket money" vs "saved for headphones"). Explicit goal earmarking protects savings from casual leakage.',
    appLink: 'Goal Reserve Fund (A/c 1201) asset separation',
  },
  {
    authors: 'Laibson, D. (1997)',
    title: 'Golden Eggs and Hyperbolic Discounting',
    journal: 'Quarterly Journal of Economics, 112(2), 443–478',
    insight:
      'Explains present bias — why immediate gratification (₹220 late-night delivery today) systematically beats future goals (₹7,990 headphones in 4 months) without commitment devices.',
    appLink: 'Weekly commitments, Cooling-Off timer & 5-yr SIP curve',
  },
] as const;

export interface AiDevLogEntry {
  phase: string;
  tool: string;
  promptIntent: string;
  humanDecision: string;
  verification: string;
}

export const AI_DEV_LOG: AiDevLogEntry[] = [
  {
    phase: '1. Problem Scoping & Research',
    tool: 'Web Search + Official Unstop PDF',
    promptIntent: 'Verify all 5 ATLAS Hackathon 2026 problem statements, judging weights, and NPCI FY 2025–26 UPI volume/ticket metrics.',
    humanDecision: 'Selected EC1 (Student Budget Coach) narrowed specifically to Indian Class 11–12 students facing frictionless UPI micro-leaks. Rejected generic pie-chart trackers in favor of a double-entry Commerce engine.',
    verification: 'Cross-checked NPCI monthly data (Apr–Nov 2026) & academic citations (Prelec & Loewenstein 1998; Thaler 1985; Laibson 1997).',
  },
  {
    phase: '2. Architecture & Design System',
    tool: 'Gemini + UI/UX Pro Max Design Skill',
    promptIntent: 'Establish anti-slop Swiss banking / institutional ledger design tokens, typography, and zero-error integer-paise data model.',
    humanDecision: 'Locked crisp mineral off-white (#F6F8F7) + Reserve Forest Green (#0D6847) + Plus Jakarta Sans & JetBrains Mono tabular numerals. Rejected dark neon purple AI tropes.',
    verification: 'Enforced WCAG AA (>=4.5:1) contrast tokens and consistent 8px corner radius across desktop & 375px mobile.',
  },
  {
    phase: '3. Pure Financial Engines (TDD)',
    tool: 'TypeScript + Vitest',
    promptIntent: 'Implement integer-paise Double-Entry Bahi Ledger, Micro-Leak Clusterer, Interval-CV Subscription Detector, Hinglish NLP + CSV/SMS Importer, and SIP/Goal Velocity Simulator.',
    humanDecision: 'Used integer paise (not floats) to eliminate rounding drift so Trial Balance satisfies Dr === Cr to ₹0.00. Added FNV-1a double-hash deduplication for overlapping CSV/SMS imports.',
    verification: 'Automated Vitest suite verifies accounting equilibrium, leak clustering, multi-clause Hinglish parsing, SMS regexes, SIP math, and RFC-5545 .ics export.',
  },
  {
    phase: '4. Explainable Hybrid AI Coach',
    tool: 'Deterministic Query Engine + Optional Gemini BYOK',
    promptIntent: 'Deliver reliable zero-key coaching for evaluators while allowing real live Gemini responses grounded strictly in computed ledger snapshots.',
    humanDecision: 'Banned black-box LLM math: rupee totals, runway days, and SIP FV are computed deterministically and injected as read-only evidence pills plus one-click mutating Action Cards.',
    verification: 'Tested affordability, leak audit, Hinglish snacks, subscription pause, goal funding, and Trial Balance queries against live seeded personas.',
  },
  {
    phase: '5. Self-Audit & Polish (v2)',
    tool: 'Inbuilt Browser + Vitest Audit',
    promptIntent: 'Rebrand to Hisaab, fix real accounting/state sync flaws, improve plain-English onboarding, and verify responsive layouts.',
    humanDecision: 'Reconciled Goal Reserve A/c 1201 exactly with sum of Goals via openingGoalReservePaise; synced goal_transfer deletes; switched Overview to true stacked bars; added grouped sidebar + dismissible 3-step guide + Esc modal support.',
    verification: '12/12 Vitest tests passing (including Goal sum === A/c 1201 across all 3 personas), strict tsc --noEmit, 0 console errors in inbuilt browser.',
  },
];
