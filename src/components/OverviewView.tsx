import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  BellRinging,
  CheckCircle,
  Lightning,
  PaperPlaneTilt,
  Plus,
  Scales,
  Sparkle,
  Target,
  UploadSimple,
  Wallet,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AppTab,
  BudgetCap,
  FinancialStatements,
  SavingsGoal,
  Transaction,
  TrialBalanceReport,
} from '../engine/types';
import {
  addDaysISO,
  formatCompactINR,
  formatINR,
  formatShortDate,
  rupeesToPaise,
} from '../engine/format';
import { CATEGORY_MAP, filterTransactionsByDays } from '../engine/ledger';
import type { LeakReport } from '../engine/leakDetector';
import { materializeDraft, parseQuickLog } from '../engine/nlpParser';
import { projectGoal } from '../engine/simulator';
import { Badge, Button, Card, SectionHeader } from './ui/Primitives';
import {
  AnimatedNumber,
  EASE_OUT_EXPO,
  EquilibriumPulse,
  LeakGaugeArc,
  ProgressTrack,
  SPRING_SNAPPY,
  SpotlightBezel,
  StaggerItem,
} from './ui/MotionPrimitives';

const QUICK_EXAMPLES = [
  { label: '45 momos + 20 chai', text: '45 momos aur 20 chai upi' },
  { label: '149 Spotify autopay', text: '149 spotify autopay' },
  { label: 'Got ₹2,000 allowance', text: 'got 2000 from papa' },
] as const;

export function OverviewView({
  studentName,
  transactions,
  statements,
  trialBalance,
  leakReport,
  goals,
  budgetCaps,
  monthlyVelocityPaise,
  todayISO,
  sipReturnPct,
  existingFingerprints,
  onboardingDismissed,
  onDismissOnboarding,
  onAddTransactions,
  onFundGoal,
  onNavigate,
  onOpenImport,
  onOpenSettings,
  onPauseSubscription,
}: {
  studentName: string;
  transactions: Transaction[];
  statements: FinancialStatements;
  trialBalance: TrialBalanceReport;
  leakReport: LeakReport;
  goals: SavingsGoal[];
  budgetCaps: BudgetCap[];
  monthlyVelocityPaise: number;
  todayISO: string;
  sipReturnPct: number;
  existingFingerprints: Set<string>;
  onboardingDismissed: boolean;
  onDismissOnboarding: () => void;
  onAddTransactions: (txs: Transaction[], message: string) => void;
  onFundGoal: (goalId: string, amountPaise: number) => void;
  onNavigate: (tab: AppTab) => void;
  onOpenImport: () => void;
  onOpenSettings: () => void;
  onPauseSubscription: (merchantKey: string) => void;
}) {
  const [quickInput, setQuickInput] = useState('');

  const parsedDrafts = useMemo(() => {
    if (!quickInput.trim()) return [];
    return parseQuickLog(quickInput, existingFingerprints);
  }, [quickInput, existingFingerprints]);

  const nonDuplicateDrafts = parsedDrafts.filter((d) => !d.isDuplicate);
  const dupCount = parsedDrafts.length - nonDuplicateDrafts.length;

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (nonDuplicateDrafts.length === 0) return;
    const txs = nonDuplicateDrafts.map((d) => materializeDraft(d, 'quick_log'));
    onAddTransactions(
      txs,
      `Posted ${txs.length} balanced ${txs.length === 1 ? 'entry' : 'entries'} (${formatINR(txs.reduce((s, t) => s + t.amountPaise, 0))})`,
    );
    setQuickInput('');
  };

  // TRUE stacked 14-day bars: total height === actual daily spend (never double-counted!)
  const chartData = useMemo(() => {
    const map = new Map<string, { label: string; micro: number; larger: number; total: number }>();
    for (let i = 13; i >= 0; i--) {
      const iso = addDaysISO(todayISO, -i);
      map.set(iso, { label: formatShortDate(iso), micro: 0, larger: 0, total: 0 });
    }
    const recent = filterTransactionsByDays(transactions, 14, todayISO);
    for (const tx of recent) {
      if (tx.kind !== 'expense') continue;
      const slot = map.get(tx.date);
      if (!slot) continue;
      const r = Math.round(tx.amountPaise / 100);
      slot.total += r;
      if (tx.amountPaise <= 20000) slot.micro += r;
      else slot.larger += r;
    }
    return [...map.values()];
  }, [transactions, todayISO]);

  const capUsage = useMemo(() => {
    const last30 = filterTransactionsByDays(transactions, 30, todayISO);
    return budgetCaps.map((cap) => {
      const spent = last30
        .filter((t) => t.kind === 'expense' && t.category === cap.category)
        .reduce((s, t) => s + t.amountPaise, 0);
      const pct = Math.min(140, Math.round((spent / Math.max(1, cap.monthlyCapPaise)) * 100));
      return { cap, spent, pct };
    });
  }, [budgetCaps, transactions, todayISO]);

  const primaryGoal = useMemo(
    () => [...goals].sort((a, b) => a.priority - b.priority)[0],
    [goals],
  );
  const primaryGoalProj = primaryGoal
    ? projectGoal(primaryGoal, monthlyVelocityPaise, todayISO)
    : null;

  const total30Exp = Math.max(1, statements.totalExpensePaise);
  const fixedPct = Math.round((statements.fixedExpensePaise / total30Exp) * 100);
  const varPct = Math.round((statements.variableExpensePaise / total30Exp) * 100);
  const discPct = Math.max(0, 100 - fixedPct - varPct);

  const zombieSub = leakReport.subscriptions.find((s) => s.isZombieFlag);
  const totalAssets = statements.cashAssetPaise + statements.goalReservePaise;

  return (
    <div className="space-y-5">
      {/* Self-Explaining 3-Step Orientation Banner (Dismissible) */}
      <AnimatePresence>
        {!onboardingDismissed && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
            className="overflow-hidden"
          >
            <div className="bezel-shell rounded-[18px] p-1">
              <div className="bezel-core rounded-[14px] px-4 py-3.5 sm:px-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 bg-gradient-to-r from-[#F7FBF8] to-[#FFFFFF]">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink">
                    Welcome, {studentName}. This demo loads 90 days of sample UPI activity — here&apos;s how Hisaab works:
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={onOpenImport}
                      className="inline-flex items-center gap-1.5 rounded-full bg-subtle hover:bg-brand-soft hover:text-brand px-2.5 py-1 font-medium text-ink transition-colors"
                    >
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-brand text-white text-[10px] font-bold">1</span>
                      <span>Log or import UPI SMS</span>
                    </button>
                    <ArrowRight size={12} className="text-ink-muted hidden sm:block" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => onNavigate('leaks')}
                      className="inline-flex items-center gap-1.5 rounded-full bg-subtle hover:bg-brand-soft hover:text-brand px-2.5 py-1 font-medium text-ink transition-colors"
                    >
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-brand text-white text-[10px] font-bold">2</span>
                      <span>Spot silent leaks &amp; autopay</span>
                    </button>
                    <ArrowRight size={12} className="text-ink-muted hidden sm:block" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => onNavigate('goals')}
                      className="inline-flex items-center gap-1.5 rounded-full bg-subtle hover:bg-brand-soft hover:text-brand px-2.5 py-1 font-medium text-ink transition-colors"
                    >
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-brand text-white text-[10px] font-bold">3</span>
                      <span>Save into goals &amp; weekly review</span>
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="text-xs font-medium text-brand hover:underline whitespace-nowrap"
                  >
                    Switch student
                  </button>
                  <button
                    type="button"
                    onClick={onDismissOnboarding}
                    aria-label="Hide guide"
                    className="rounded-full p-1.5 text-ink-muted hover:bg-subtle hover:text-ink"
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Row 1: Hero Total Balance (5) + Plain-Language Quick-Log (7) */}
      <StaggerItem delay={0}>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
          <SpotlightBezel
            dark
            spotlight
            className="xl:col-span-5"
            innerClassName="p-5 sm:p-6 h-full flex flex-col justify-between gap-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-white/10 ring-1 ring-white/15 px-2.5 py-1 text-[10.5px] font-medium text-[#B7F3D7]">
                  <EquilibriumPulse balanced={trialBalance.isBalanced} />
                  <span>{trialBalance.isBalanced ? 'Debit = Credit verified' : 'Check entries'}</span>
                </div>
                <p className="mt-3 text-xs font-medium text-white/70">Total Money (Spendable + Goals)</p>
                <div className="mt-1 font-mono text-4xl sm:text-[42px] font-bold tracking-[-0.03em] text-white leading-none">
                  <AnimatedNumber
                    value={totalAssets / 100}
                    format={(n) => `₹${Math.round(n).toLocaleString('en-IN')}`}
                  />
                </div>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15 text-[#A7F3D0] shrink-0">
                <Wallet size={20} weight="duotone" aria-hidden="true" />
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/12">
              <div title="A/c 1001 UPI Bank + A/c 1002 Cash">
                <p className="text-[10.5px] text-white/60">Spendable</p>
                <p className="mt-0.5 font-mono text-sm sm:text-[15px] font-semibold text-white tabular-nums">
                  <AnimatedNumber
                    value={statements.cashAssetPaise / 100}
                    format={(n) => `₹${Math.round(n).toLocaleString('en-IN')}`}
                  />
                </p>
              </div>
              <div title="A/c 1201 Goal Reserve Fund (exact sum of all Goals)">
                <p className="text-[10.5px] text-white/60">In Goals</p>
                <p className="mt-0.5 font-mono text-sm sm:text-[15px] font-semibold text-[#6EE7B7] tabular-nums">
                  <AnimatedNumber
                    value={statements.goalReservePaise / 100}
                    format={(n) => `₹${Math.round(n).toLocaleString('en-IN')}`}
                  />
                </p>
              </div>
              <div title="Days your spendable cash lasts at current daily spend">
                <p className="text-[10.5px] text-white/60">Lasts</p>
                <p className="mt-0.5 font-mono text-sm sm:text-[15px] font-semibold text-white tabular-nums">
                  <AnimatedNumber
                    value={statements.runwayDays}
                    format={(n) => `${Math.round(n)} days`}
                  />
                </p>
              </div>
            </div>
          </SpotlightBezel>

          <SpotlightBezel spotlight className="xl:col-span-7" innerClassName="p-5 sm:p-6 h-full flex flex-col justify-between gap-4">
            <form onSubmit={handleQuickSubmit} className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label
                    htmlFor="quick-log-input"
                    className="text-sm font-semibold text-ink flex items-center gap-1.5"
                  >
                    <Sparkle size={15} weight="fill" className="text-brand" aria-hidden="true" />
                    Quick-Log a spend in English or Hinglish
                  </label>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Type it like a text message — we split items, tag the category, and update Debit/Credit automatically.
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={onOpenImport}>
                  <UploadSimple size={14} aria-hidden="true" />
                  <span>Import Bank SMS</span>
                </Button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="quick-log-input"
                  type="text"
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                  placeholder='e.g. "45 momos aur 20 chai upi" or "got 1500 from papa"'
                  className="flex-1 rounded-xl border border-border-strong/80 bg-canvas/80 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 transition-colors"
                />
                <Button
                  type="submit"
                  variant="island"
                  disabled={nonDuplicateDrafts.length === 0}
                  className="pl-4 pr-2 py-1.5 sm:w-auto"
                >
                  <span>Post{nonDuplicateDrafts.length > 0 ? ` (${nonDuplicateDrafts.length})` : ''}</span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                    <PaperPlaneTilt size={12} weight="fill" aria-hidden="true" />
                  </span>
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-ink-muted mr-1">Try:</span>
                {QUICK_EXAMPLES.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => setQuickInput(ex.text)}
                    className="rounded-full border border-border-hairline bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:border-brand hover:bg-brand-soft/60 hover:text-brand transition-colors"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>

              <AnimatePresence>
                {parsedDrafts.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                    className="flex flex-wrap gap-2 overflow-hidden pt-1"
                  >
                    {parsedDrafts.map((d, idx) => {
                      const meta = CATEGORY_MAP[d.category];
                      return (
                        <motion.div
                          key={d.id}
                          initial={{ opacity: 0, scale: 0.92, y: 4 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          transition={{ ...SPRING_SNAPPY, delay: idx * 0.04 }}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${
                            d.isDuplicate
                              ? 'border-[#F0D39A] bg-caution-soft text-caution'
                              : 'border-[#BDDCCA] bg-brand-soft/75 text-ink'
                          }`}
                        >
                          <span className={`font-mono font-semibold tabular-nums ${d.kind === 'income' ? 'text-brand' : ''}`}>
                            {d.kind === 'income' ? '+' : '-'}
                            {formatINR(d.amountPaise)}
                          </span>
                          <span className="font-medium">{d.merchant}</span>
                          <span className="opacity-70">
                            · {d.isDuplicate ? 'Already logged' : `${meta.shortLabel} (${d.rail})`}
                          </span>
                        </motion.div>
                      );
                    })}
                    {dupCount > 0 && nonDuplicateDrafts.length === 0 && (
                      <p className="w-full text-[11px] text-caution">
                        Already logged this minute — duplicate entry prevented automatically.
                      </p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </form>
          </SpotlightBezel>
        </div>
      </StaggerItem>

      {/* Row 2: Balanced 3-Column Insight Strip (Clean, Scannable!) */}
      <StaggerItem delay={0.06}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-ink-secondary">Last 30 Days Leftover</p>
                <div className="mt-1 font-mono text-3xl font-bold text-brand tracking-tight tabular-nums">
                  <AnimatedNumber
                    value={statements.netSurplusPaise / 100}
                    format={(n) => `₹${Math.round(n).toLocaleString('en-IN')}`}
                  />
                </div>
              </div>
              <Badge tone={statements.savingsRatioPct >= 15 ? 'brand' : 'caution'}>
                {statements.savingsRatioPct}% saved
              </Badge>
            </div>
            <p className="text-xs text-ink-muted pt-2 border-t border-border-hairline">
              Received <strong className="font-mono text-ink">{formatINR(statements.totalIncomePaise)}</strong> · Spent{' '}
              <strong className="font-mono text-ink">{formatINR(statements.totalExpensePaise)}</strong>
            </p>
          </Card>

          <Card className="flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-1.5">
                <Lightning size={14} weight="fill" className="text-caution shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold text-ink">Leak Score</span>
              </div>
              <p className="font-mono text-xl font-bold text-danger tabular-nums">
                <AnimatedNumber
                  value={leakReport.totalLeakMonthlyPaise / 100}
                  format={(n) => `₹${Math.round(n).toLocaleString('en-IN')}/mo`}
                />
              </p>
              <button
                type="button"
                onClick={() => onNavigate('leaks')}
                className="text-xs font-medium text-brand hover:underline inline-flex items-center gap-1"
              >
                <span>{formatCompactINR(leakReport.fiveYearOpportunityPaise)} over 5 yrs ({sipReturnPct}%)</span>
                <ArrowRight size={12} aria-hidden="true" />
              </button>
            </div>
            <LeakGaugeArc score={leakReport.leakIndexScore} grade={leakReport.leakGrade} size={114} />
          </Card>

          <Card className="flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-ink-secondary flex items-center gap-1">
                  <Target size={13} weight="fill" className="text-brand shrink-0" aria-hidden="true" />
                  <span className="truncate">{primaryGoal?.name ?? 'Top Savings Goal'}</span>
                </p>
                <div className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
                  {primaryGoalProj ? `${primaryGoalProj.progressPct}%` : '—'}
                  <span className="ml-1.5 text-xs font-normal text-ink-muted">
                    {primaryGoal ? `${formatINR(primaryGoal.savedPaise)} / ${formatINR(primaryGoal.targetPaise)}` : ''}
                  </span>
                </div>
              </div>
              {primaryGoal && primaryGoalProj && primaryGoalProj.remainingPaise > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="font-mono shrink-0"
                  onClick={() => onFundGoal(primaryGoal.id, rupeesToPaise(250))}
                >
                  <Plus size={12} weight="bold" aria-hidden="true" />₹250
                </Button>
              )}
            </div>
            <div className="space-y-1.5">
              <ProgressTrack pct={primaryGoalProj?.progressPct ?? 0} heightClass="h-2" />
              <p className="text-xs text-ink-muted">
                {primaryGoalProj?.estimatedDaysAtVelocity
                  ? `Reaches goal in ~${primaryGoalProj.estimatedDaysAtVelocity} days at your current saving pace.`
                  : 'Fund this goal to calculate its realistic finish date.'}
              </p>
            </div>
          </Card>
        </div>
      </StaggerItem>

      {/* Row 3: TRUE Stacked 14-Day Spend Chart (8) + Where Money Went (4) */}
      <StaggerItem delay={0.12}>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <Card outerClassName="xl:col-span-8" className="flex flex-col gap-4">
            <SectionHeader
              title="Daily Spend: Small Taps (≤₹200) vs Larger Purchases"
              description={`Bar height is your exact total spend each day. Small taps caused ${statements.microSpendCount} transactions (${statements.microSpendRatioPct}% of last 30 days).`}
              action={
                <Button variant="secondary" size="sm" onClick={() => onNavigate('leaks')}>
                  <span>Inspect leaks</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </Button>
              }
            />
            <div className="h-[268px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="emeraldStack" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#108459" />
                      <stop offset="100%" stopColor="#0A553A" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4ECE7" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#54665E' }}
                    axisLine={{ stroke: '#D8E2DC' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#54665E' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => `₹${v}`}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(13, 104, 71, 0.05)', radius: 6 }}
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid rgba(12, 24, 19, 0.08)',
                      boxShadow: '0 10px 28px -10px rgba(12, 24, 19, 0.2)',
                      fontSize: 12,
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                    formatter={(value: number, name: string) => [
                      `₹${value}`,
                      name === 'micro' ? 'Small Taps (≤₹200)' : 'Larger Spend (>₹200)',
                    ]}
                  />
                  <Bar
                    dataKey="micro"
                    stackId="spend"
                    fill="url(#emeraldStack)"
                    radius={[0, 0, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="larger"
                    stackId="spend"
                    fill="#CBD6CF"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-ink-secondary pt-2 border-t border-border-hairline">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-brand" /> Small taps (≤₹200)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#CBD6CF]" /> Larger spends (&gt;₹200)
              </span>
            </div>
          </Card>

          <Card outerClassName="xl:col-span-4" className="flex flex-col justify-between gap-5">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-ink">Where Money Went</h2>
              <p className="mt-0.5 text-xs text-ink-muted">30-day split: Fixed bills, Needs, or Impulse</p>
              <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-subtle gap-[2px] p-[1px]">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
                  style={{ width: `${fixedPct}%` }}
                  className="origin-left rounded-l-full bg-[#0C1813]"
                />
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.65, delay: 0.08, ease: EASE_OUT_EXPO }}
                  style={{ width: `${varPct}%` }}
                  className="origin-left bg-brand"
                />
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.65, delay: 0.16, ease: EASE_OUT_EXPO }}
                  style={{ width: `${discPct}%` }}
                  className="origin-left rounded-r-full bg-[#D97706]"
                />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg bg-canvas p-2.5 border border-border-hairline/70">
                  <div className="flex items-center gap-1 text-ink-muted text-[11px]">
                    <span className="h-2 w-2 rounded-full bg-[#0C1813]" /> Fixed
                  </div>
                  <p className="mt-1 font-mono font-bold text-ink tabular-nums">{fixedPct}%</p>
                  <p className="font-mono text-[10.5px] text-ink-muted tabular-nums">
                    {formatINR(statements.fixedExpensePaise)}
                  </p>
                </div>
                <div className="rounded-lg bg-canvas p-2.5 border border-border-hairline/70">
                  <div className="flex items-center gap-1 text-ink-muted text-[11px]">
                    <span className="h-2 w-2 rounded-full bg-brand" /> Needs
                  </div>
                  <p className="mt-1 font-mono font-bold text-ink tabular-nums">{varPct}%</p>
                  <p className="font-mono text-[10.5px] text-ink-muted tabular-nums">
                    {formatINR(statements.variableExpensePaise)}
                  </p>
                </div>
                <div className="rounded-lg bg-canvas p-2.5 border border-border-hairline/70">
                  <div className="flex items-center gap-1 text-ink-muted text-[11px]">
                    <span className="h-2 w-2 rounded-full bg-[#D97706]" /> Impulse
                  </div>
                  <p className="mt-1 font-mono font-bold text-ink tabular-nums">{discPct}%</p>
                  <p className="font-mono text-[10.5px] text-ink-muted tabular-nums">
                    {formatINR(statements.discretionaryExpensePaise)}
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-border-hairline pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">Monthly Spending Limits</span>
                <button
                  type="button"
                  onClick={() => onNavigate('leaks')}
                  className="text-[11px] font-medium text-brand hover:underline"
                >
                  Edit via simulator
                </button>
              </div>
              {capUsage.length === 0 ? (
                <p className="text-xs text-ink-muted">No spending limits set yet.</p>
              ) : (
                capUsage.map(({ cap, spent, pct }) => {
                  const meta = CATEGORY_MAP[cap.category];
                  const over = spent > cap.monthlyCapPaise;
                  return (
                    <div key={cap.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-ink">{meta.shortLabel}</span>
                        <span className={`font-mono tabular-nums ${over ? 'text-danger font-semibold' : 'text-ink-secondary'}`}>
                          {formatINR(spent)} / {formatINR(cap.monthlyCapPaise)}
                        </span>
                      </div>
                      <ProgressTrack
                        pct={pct}
                        colorClass={over ? 'bg-danger' : pct > 80 ? 'bg-caution' : 'bg-brand'}
                        heightClass="h-1.5"
                      />
                    </div>
                  );
                })
              )}
            </div>
          </Card>
        </div>
      </StaggerItem>

      {/* Row 4: Top Recurring Leaks (6) + Next Actions & Audit (6) */}
      <StaggerItem delay={0.18}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Card outerClassName="lg:col-span-6" className="space-y-4">
            <SectionHeader
              title="Top Recurring Leaks"
              description="Repeated small discretionary spends — not counting regular meals or one-time buys."
              action={
                <Button variant="secondary" size="sm" onClick={() => onNavigate('leaks')}>
                  <span>See all</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Button>
              }
            />
            {leakReport.microClusters.length === 0 ? (
              <div className="py-6 text-center space-y-1">
                <CheckCircle size={24} weight="fill" className="mx-auto text-brand" aria-hidden="true" />
                <p className="text-sm font-medium text-ink">No recurring leaks detected!</p>
              </div>
            ) : (
              <div className="divide-y divide-border-hairline">
                {leakReport.microClusters.slice(0, 4).map((c) => (
                  <motion.div
                    key={c.key}
                    whileHover={{ x: 3 }}
                    transition={SPRING_SNAPPY}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-ink truncate">{c.merchantDisplay}</span>
                        <Badge tone={c.severity === 'high' ? 'danger' : 'caution'}>{c.count}× / 30d</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-muted truncate">
                        Avg {formatINR(c.avgTicketPaise)} per tap · {formatCompactINR(c.fiveYearSipPaise)} if invested 5 yrs
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm font-bold text-danger tabular-nums">
                        {formatINR(c.monthlyProjectedPaise)}/mo
                      </p>
                      <p className="font-mono text-[10.5px] text-ink-muted tabular-nums">
                        delays goal +{c.goalDelayDays}d
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </Card>

          <div className="lg:col-span-6 space-y-4">
            <AnimatePresence>
              {zombieSub && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={SPRING_SNAPPY}
                >
                  <div className="rounded-[18px] bg-[#F5E1B8]/55 p-1 ring-1 ring-[#E9C98A]">
                    <div className="rounded-[14px] bg-gradient-to-br from-[#FFFBF2] to-[#FEF5E4] p-4 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <WarningCircle size={20} weight="fill" className="text-caution shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <p className="text-sm font-semibold text-ink">
                            Low-use subscription: {zombieSub.merchantDisplay}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-secondary">
                            Auto-debits {formatINR(zombieSub.monthlyEquivalentPaise)}/mo ({formatINR(zombieSub.annualEquivalentPaise)}/yr) around{' '}
                            <span className="font-mono">{formatShortDate(zombieSub.nextExpectedDate)}</span>.
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onPauseSubscription(zombieSub.merchantKey)}
                      >
                        Pause
                      </Button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <Card className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-ink">Check your books &amp; plan next week</h2>
                <Badge tone="brand">
                  <EquilibriumPulse balanced={trialBalance.isBalanced} />
                  Diff {formatINR(trialBalance.differencePaise, true)}
                </Badge>
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Every entry writes a balanced Debit and Credit pair (<span className="font-mono text-ink">{trialBalance.entryCount}</span> journal rows,{' '}
                <span className="font-mono text-ink">{formatINR(trialBalance.totalDebitPaise, true)}</span> both sides). Your Goal Reserve matches all savings goals to the exact paisa.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <Button variant="secondary" size="sm" onClick={() => onNavigate('ledger')}>
                  <Scales size={14} aria-hidden="true" />
                  <span>Trial Balance</span>
                </Button>
                <Button variant="secondary" size="sm" onClick={() => onNavigate('reminders')}>
                  <BellRinging size={14} aria-hidden="true" />
                  <span>Weekly Review</span>
                </Button>
                <Button variant="primary" size="sm" onClick={() => onNavigate('coach')}>
                  <span>Ask Coach</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </StaggerItem>
    </div>
  );
}
