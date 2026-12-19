import { useMemo, useState } from 'react';
import {
  Clock,
  PauseCircle,
  PlayCircle,
  Repeat,
  TrendUp,
} from '@phosphor-icons/react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CategoryId, SavingsGoal, SubscriptionOverride } from '../engine/types';
import { formatCompactINR, formatINR, formatShortDate } from '../engine/format';
import { CATEGORY_MAP } from '../engine/ledger';
import type { LeakReport } from '../engine/leakDetector';
import { buildCompoundingCurve, computeMonthlySipFV, projectGoal } from '../engine/simulator';
import { Badge, Button, Card, SectionHeader, StatCard } from './ui/Primitives';
import { AnimatedNumber, LeakGaugeArc, StaggerItem } from './ui/MotionPrimitives';

export function LeakRadarView({
  leakReport,
  sipReturnPct,
  goals,
  monthlyVelocityPaise,
  todayISO,
  onSetBudgetCap,
  onApplyBudgetCapsBatch,
  onUpdateSubscription,
}: {
  leakReport: LeakReport;
  sipReturnPct: number;
  goals: SavingsGoal[];
  monthlyVelocityPaise: number;
  todayISO: string;
  onSetBudgetCap: (category: CategoryId, monthlyCapPaise: number) => void;
  onApplyBudgetCapsBatch: (caps: Array<{ category: CategoryId; monthlyCapPaise: number }>) => void;
  onUpdateSubscription: (merchantKey: string, next: SubscriptionOverride) => void;
}) {
  // Interactive What-If Cut Simulator sliders (default cuts for realistic WOW preview)
  const [cutPctByCluster, setCutPctByCluster] = useState<Record<string, number>>({});
  const [includeZombieCut, setIncludeZombieCut] = useState(true);

  const simClusters = leakReport.microClusters.slice(0, 4);

  const simulatedMonthlyFreedPaise = useMemo(() => {
    let sum = includeZombieCut ? leakReport.zombieSubscriptionMonthlyPaise : 0;
    for (const c of simClusters) {
      const pct = cutPctByCluster[c.key] ?? 40;
      sum += Math.round((c.monthlyProjectedPaise * pct) / 100);
    }
    return sum;
  }, [simClusters, cutPctByCluster, includeZombieCut, leakReport.zombieSubscriptionMonthlyPaise]);

  const sipCurve = useMemo(
    () => buildCompoundingCurve(simulatedMonthlyFreedPaise, sipReturnPct, 6.5, 10),
    [simulatedMonthlyFreedPaise, sipReturnPct],
  );

  const primaryGoal = [...goals].sort((a, b) => a.priority - b.priority)[0];
  const baseGoal = primaryGoal ? projectGoal(primaryGoal, monthlyVelocityPaise, todayISO) : null;
  const boostedGoal = primaryGoal
    ? projectGoal(primaryGoal, monthlyVelocityPaise, todayISO, simulatedMonthlyFreedPaise)
    : null;
  const daysSaved =
    baseGoal?.estimatedDaysAtVelocity != null && boostedGoal?.estimatedDaysAtVelocity != null
      ? Math.max(0, baseGoal.estimatedDaysAtVelocity - boostedGoal.estimatedDaysAtVelocity)
      : 0;

  const maxHeatPaise = Math.max(
    1,
    ...leakReport.impulseWindows.flatMap((w) => [w.weekdayPaise, w.weekendPaise]),
  );

  const heatCellClass = (paise: number, lateNight: boolean) => {
    const ratio = paise / maxHeatPaise;
    if (paise === 0) return 'bg-canvas text-ink-muted';
    if (lateNight && ratio > 0.35) return 'bg-[#FDE2DF] text-danger border-[#F3B5AF]';
    if (ratio > 0.65) return 'bg-[#F9E3C2] text-[#7A4204] border-[#ECC58A]';
    if (ratio > 0.25) return 'bg-[#E6F2EC] text-brand border-[#BDDCCA]';
    return 'bg-subtle text-ink-secondary border-border-hairline';
  };

  return (
    <div className="space-y-6">
      {/* Top Leak Metrics with Animated Radial Gauge */}
      <StaggerItem delay={0}>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bezel-shell rounded-[18px] p-1">
          <div className="bezel-core rounded-[14px] p-4 h-full flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <span className="text-xs font-semibold text-ink">Silent Leak Index</span>
              <p className="text-[11px] text-ink-muted leading-snug">
                Drip ratio, zombie autopay &amp; late-night orders
              </p>
            </div>
            <div className="shrink-0">
              <LeakGaugeArc score={leakReport.leakIndexScore} grade={leakReport.leakGrade} size={112} />
            </div>
          </div>
        </div>
        <StatCard
          label="Monthly Leak Pace"
          valueNode={
            <AnimatedNumber
              value={leakReport.totalLeakMonthlyPaise / 100}
              format={(n) => `₹${Math.round(n).toLocaleString('en-IN')}`}
            />
          }
          tone="danger"
          sublabel={`${formatINR(leakReport.totalLeakAnnualPaise)}/year if unchanged`}
          icon={<Repeat size={18} />}
        />
        <StatCard
          label="5-Year SIP Opportunity Cost"
          valueNode={
            <AnimatedNumber
              value={leakReport.fiveYearOpportunityPaise}
              format={(n) => formatCompactINR(n)}
            />
          }
          tone="brand"
          sublabel={`If redirected monthly at ${sipReturnPct}% p.a. compounding`}
          icon={<TrendUp size={18} />}
        />
        <StatCard
          label="Late-Night Share (22:00–06:00)"
          valueNode={
            <AnimatedNumber
              value={leakReport.lateNightSharePct}
              format={(n) => `${n.toFixed(1)}%`}
            />
          }
          tone={leakReport.lateNightSharePct > 18 ? 'caution' : 'default'}
          sublabel={`Weekend share: ${leakReport.weekendSharePct}% of 30d expenses`}
          icon={<Clock size={18} />}
        />
      </div>
      </StaggerItem>

      {/* Micro-Leak Clusters + Impulse Heatmap */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card outerClassName="xl:col-span-2" className="space-y-4">
          <SectionHeader
            title="Recurring Micro-Leak Clusters (30-Day Window)"
            description="Normalized merchant clustering finds repeated sub-₹250 UPI drips that feel harmless individually."
          />
          {leakReport.microClusters.length === 0 ? (
            <p className="text-sm text-ink-muted py-6 text-center">
              Clean ledger — no recurring micro-leak clusters above threshold!
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border-hairline text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                    <th className="py-2 pr-3">Merchant</th>
                    <th className="py-2 px-3">Hits</th>
                    <th className="py-2 px-3 text-right">Avg Ticket</th>
                    <th className="py-2 px-3 text-right">Monthly Pace</th>
                    <th className="py-2 px-3 text-right">5yr SIP Cost</th>
                    <th className="py-2 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline">
                  {leakReport.microClusters.map((c) => {
                    const capTarget = Math.max(15000, Math.round(c.monthlyProjectedPaise * 0.65));
                    return (
                      <tr key={c.key} className="hover:bg-subtle/40">
                        <td className="py-3 pr-3 min-w-[180px]">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-ink">{c.merchantDisplay}</span>
                            <Badge tone={c.severity === 'high' ? 'danger' : c.severity === 'medium' ? 'caution' : 'neutral'}>
                              {c.severity}
                            </Badge>
                          </div>
                          <p className="mt-0.5 text-xs text-ink-muted">{c.reason}</p>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs tabular-nums">{c.count}×</td>
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                          {formatINR(c.avgTicketPaise)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-danger tabular-nums">
                          {formatINR(c.monthlyProjectedPaise)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-ink-secondary tabular-nums">
                          {formatCompactINR(c.fiveYearSipPaise)}
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => onSetBudgetCap(c.category, capTarget)}
                          >
                            Cap {CATEGORY_MAP[c.category].shortLabel}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="space-y-4">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-ink">Impulse Timing Heatmap</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Spend concentration by time of day &amp; weekday vs weekend.
            </p>
          </div>
          <div className="space-y-2">
            <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-2 text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted px-1">
              <span>Window</span>
              <span className="text-center">Mon–Fri</span>
              <span className="text-center">Sat–Sun</span>
            </div>
            {leakReport.impulseWindows.map((w) => {
              const isLate = w.bucket.startsWith('Late Night');
              return (
                <div key={w.bucket} className="grid grid-cols-[1.4fr_1fr_1fr] gap-2 items-center">
                  <div className="text-xs font-medium text-ink leading-tight">
                    {w.bucket.replace(' (', '\n').split('\n')[0]}
                    <span className="block font-mono text-[10px] text-ink-muted">
                      {w.bucket.match(/\(([^)]+)\)/)?.[1]}
                    </span>
                  </div>
                  <div className={`rounded-md border px-2 py-2 text-center ${heatCellClass(w.weekdayPaise, isLate)}`}>
                    <p className="font-mono text-xs font-semibold tabular-nums">{formatINR(w.weekdayPaise)}</p>
                    <p className="text-[10px] opacity-80">{w.weekdayCount} tx</p>
                  </div>
                  <div className={`rounded-md border px-2 py-2 text-center ${heatCellClass(w.weekendPaise, isLate)}`}>
                    <p className="font-mono text-xs font-semibold tabular-nums">{formatINR(w.weekendPaise)}</p>
                    <p className="text-[10px] opacity-80">{w.weekendCount} tx</p>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-ink-muted leading-relaxed pt-2 border-t border-border-hairline">
            Late-night (22:00–06:00) orders show the strongest <strong className="text-ink">present bias</strong> — pair with the 24h Cooling-Off Vault.
          </p>
        </Card>
      </div>

      {/* Subscription & Autopay Creep Auditor */}
      <Card className="space-y-4">
        <SectionHeader
          title="Subscription & Autopay Creep Detector"
          description="Detects periodic mandates using inter-arrival date variance (coefficient of variation). Adjust your usage score (1–5) to spot zombie renewals."
          action={
            <Badge tone={leakReport.zombieSubscriptionMonthlyPaise > 0 ? 'caution' : 'brand'}>
              Zombie drain: {formatINR(leakReport.zombieSubscriptionMonthlyPaise)}/mo
            </Badge>
          }
        />
        {leakReport.subscriptions.length === 0 ? (
          <p className="text-sm text-ink-muted py-4">No recurring mandates detected yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {leakReport.subscriptions.map((sub) => (
              <div
                key={sub.merchantKey}
                className={`rounded-lg border p-4 space-y-3 ${
                  sub.status === 'paused'
                    ? 'border-border-hairline bg-canvas opacity-75'
                    : sub.isZombieFlag
                      ? 'border-[#ECC58A] bg-caution-soft/40'
                      : 'border-border-hairline bg-surface'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-ink truncate">{sub.merchantDisplay}</h3>
                    <p className="text-[11px] text-ink-muted">
                      {sub.cadenceLabel} · {sub.occurrences}× seen · {sub.confidencePct}% match
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-semibold text-ink tabular-nums">
                      {formatINR(sub.monthlyEquivalentPaise)}/mo
                    </p>
                    <p className="font-mono text-[10px] text-ink-muted tabular-nums">
                      Next {formatShortDate(sub.nextExpectedDate)}
                    </p>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-ink-secondary">Self-rated usage</span>
                    <span className="font-mono font-semibold text-ink">{sub.usageScore}/5</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={sub.usageScore}
                    aria-label={`Usage score for ${sub.merchantDisplay}`}
                    onChange={(e) =>
                      onUpdateSubscription(sub.merchantKey, {
                        merchantKey: sub.merchantKey,
                        status: sub.status,
                        usageScore: Number(e.target.value),
                      })
                    }
                    className="w-full precision-slider"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-border-hairline">
                  {sub.status === 'paused' ? (
                    <Badge tone="brand">Paused (saves {formatINR(sub.monthlyEquivalentPaise)}/mo)</Badge>
                  ) : sub.isZombieFlag ? (
                    <Badge tone="caution">Low-use risk</Badge>
                  ) : (
                    <Badge tone="neutral">Active</Badge>
                  )}

                  <Button
                    variant={sub.status === 'paused' ? 'secondary' : 'danger'}
                    size="sm"
                    onClick={() =>
                      onUpdateSubscription(sub.merchantKey, {
                        merchantKey: sub.merchantKey,
                        status: sub.status === 'paused' ? 'active' : 'paused',
                        usageScore: sub.usageScore,
                      })
                    }
                  >
                    {sub.status === 'paused' ? (
                      <>
                        <PlayCircle size={14} aria-hidden="true" /> Restore
                      </>
                    ) : (
                      <>
                        <PauseCircle size={14} aria-hidden="true" /> Pause
                      </>
                    )}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* What-If Cut & 10-Year SIP Compounding Simulator */}
      <Card className="space-y-5">
        <SectionHeader
          title="What-If Leak Cut & Compounding SIP Simulator"
          description={`Slide how aggressively you trim top leaks and watch the annuity-due future value curve update live: FV = P × [((1+r)ⁿ − 1)/r] × (1+r).`}
          action={
            <Badge tone="brand">
              +{formatINR(simulatedMonthlyFreedPaise)}/mo freed
            </Badge>
          }
        />

        <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
          <div className="xl:col-span-2 space-y-4">
            {simClusters.map((c) => {
              const pct = cutPctByCluster[c.key] ?? 40;
              const savedMonthly = Math.round((c.monthlyProjectedPaise * pct) / 100);
              return (
                <div key={c.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-ink">{c.merchantDisplay}</span>
                    <span className="font-mono text-brand font-semibold tabular-nums">
                      Cut {pct}% → +<AnimatedNumber value={savedMonthly / 100} format={(n) => `₹${Math.round(n).toLocaleString('en-IN')}`} />/mo
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={pct}
                    aria-label={`Cut percentage for ${c.merchantDisplay}`}
                    onChange={(e) =>
                      setCutPctByCluster((prev) => ({
                        ...prev,
                        [c.key]: Number(e.target.value),
                      }))
                    }
                    className="w-full precision-slider"
                  />
                </div>
              );
            })}

            {leakReport.zombieSubscriptionMonthlyPaise > 0 && (
              <label className="flex items-center justify-between gap-2 rounded-md border border-border-hairline bg-canvas px-3 py-2.5 text-xs cursor-pointer">
                <span className="font-medium text-ink">
                  Also pause zombie subscriptions (+{formatINR(leakReport.zombieSubscriptionMonthlyPaise)}/mo)
                </span>
                <input
                  type="checkbox"
                  checked={includeZombieCut}
                  onChange={(e) => setIncludeZombieCut(e.target.checked)}
                  className="h-4 w-4 accent-brand"
                />
              </label>
            )}

            <div className="rounded-xl border border-[#BDDCCA] bg-gradient-to-br from-brand-soft/80 to-[#F3FAF6] p-4 grid grid-cols-2 gap-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]">
              <div>
                <p className="text-[11px] font-medium text-ink-secondary">5-Year SIP ({sipReturnPct}%)</p>
                <p className="mt-0.5 font-mono text-lg font-bold text-brand tabular-nums">
                  <AnimatedNumber
                    value={computeMonthlySipFV(simulatedMonthlyFreedPaise, sipReturnPct, 5)}
                    format={(n) => formatCompactINR(n)}
                  />
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-ink-secondary">10-Year SIP ({sipReturnPct}%)</p>
                <p className="mt-0.5 font-mono text-lg font-bold text-ink tabular-nums">
                  <AnimatedNumber
                    value={computeMonthlySipFV(simulatedMonthlyFreedPaise, sipReturnPct, 10)}
                    format={(n) => formatCompactINR(n)}
                  />
                </p>
              </div>
              {primaryGoal && (
                <div className="col-span-2 pt-2 border-t border-[#BDDCCA] text-xs text-ink">
                  <strong>{primaryGoal.name}</strong> arrives{' '}
                  <span className="font-mono font-bold text-brand">
                    <AnimatedNumber value={daysSaved} format={(n) => `${Math.round(n)} days earlier`} />
                  </span>
                  {boostedGoal?.projectedDate ? ` (${boostedGoal.projectedDate})` : ''}.
                </div>
              )}
              <div className="col-span-2 flex flex-wrap items-center gap-2 pt-1">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    const byCat = new Map<CategoryId, number>();
                    for (const c of simClusters) {
                      const pct = cutPctByCluster[c.key] ?? 40;
                      const kept = Math.round((c.monthlyProjectedPaise * (100 - pct)) / 100);
                      byCat.set(c.category, (byCat.get(c.category) ?? 0) + kept);
                    }
                    onApplyBudgetCapsBatch(
                      [...byCat.entries()].map(([category, monthlyCapPaise]) => ({
                        category,
                        monthlyCapPaise: Math.max(15000, monthlyCapPaise),
                      })),
                    );
                  }}
                >
                  Apply as monthly limits
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCutPctByCluster({})}
                >
                  Reset cuts
                </Button>
              </div>
            </div>
          </div>

          <div className="xl:col-span-3 flex flex-col">
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={sipCurve} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="sipGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0D6847" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#0D6847" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6ECE8" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5B6B64' }} axisLine={{ stroke: '#DCE4DF' }} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#5B6B64' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) =>
                      v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : `₹${Math.round(v / 1000)}k`
                    }
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 8,
                      border: '1px solid #DCE4DF',
                      fontSize: 12,
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                    formatter={(value: number, name: string) => [
                      `₹${value.toLocaleString('en-IN')}`,
                      name === 'indexSipRupees'
                        ? `Index SIP (${sipReturnPct}%)`
                        : name === 'liquidRdRupees'
                          ? 'Bank RD / Liquid (6.5%)'
                          : 'Plain Cash Saved (0%)',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="indexSipRupees"
                    stroke="#0D6847"
                    strokeWidth={2.5}
                    fill="url(#sipGrad)"
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="liquidRdRupees"
                    stroke="#5B6B64"
                    strokeWidth={1.75}
                    fill="transparent"
                    strokeDasharray="4 4"
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="linearRupees"
                    stroke="#9AA8A1"
                    strokeWidth={1.5}
                    fill="transparent"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-ink-secondary">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 bg-brand inline-block" /> Index SIP ({sipReturnPct}% illustrative)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-ink-muted inline-block" /> RD / Liquid (6.5%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 bg-[#9AA8A1] inline-block" /> Cash idle (0%)
              </span>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
