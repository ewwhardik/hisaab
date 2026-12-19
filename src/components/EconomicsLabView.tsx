import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookOpenText, CheckCircle, Cpu } from '@phosphor-icons/react';
import { AI_DEV_LOG, BEHAVIORAL_CITATIONS, NPCI_UPI_2026 } from '../data/research';
import type { FinancialStatements, TrialBalanceReport } from '../engine/types';
import { formatINR } from '../engine/format';
import { Badge, Card, SectionHeader } from './ui/Primitives';

export function EconomicsLabView({
  statements,
  trialBalance,
}: {
  statements: FinancialStatements;
  trialBalance: TrialBalanceReport;
}) {
  const ratioCards = [
    {
      label: 'Savings Ratio',
      formula: 'Net Surplus ÷ 30d Income',
      value: `${statements.savingsRatioPct}%`,
      note: 'Healthy student benchmark: ≥ 20%',
    },
    {
      label: 'Micro-Spend Ratio',
      formula: 'Tx ≤ ₹200 ÷ Total Expense',
      value: `${statements.microSpendRatioPct}%`,
      note: `${statements.microSpendCount} low-friction taps in 30d`,
    },
    {
      label: 'Fixed Cost Ratio',
      formula: 'Fixed Outflows ÷ Expense',
      value: `${statements.fixedRatioPct}%`,
      note: 'Autopay, data & study essentials',
    },
    {
      label: 'Daily Burn Rate',
      formula: '30d Expense ÷ 30',
      value: `${formatINR(statements.avgDailySpendPaise)}/d`,
      note: `${statements.runwayDays} days liquid runway`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Live Commerce Ratios */}
      <section className="space-y-3">
        <SectionHeader
          title="Live Class 11 Commerce & Accounting Ratios"
          description="Computed directly from your balanced Bahi Ledger (zero static mock percentages)."
          action={
            <Badge tone="brand">
              <CheckCircle size={12} weight="fill" aria-hidden="true" />
              Dr {formatINR(trialBalance.totalDebitPaise, true)} = Cr {formatINR(trialBalance.totalCreditPaise, true)}
            </Badge>
          }
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {ratioCards.map((r) => (
            <Card key={r.label} padding="p-4">
              <p className="text-xs font-medium text-ink-secondary">{r.label}</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-ink tabular-nums">{r.value}</p>
              <p className="mt-1 font-mono text-[10.5px] text-brand">{r.formula}</p>
              <p className="mt-1 text-xs text-ink-muted">{r.note}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Verified NPCI UPI 2026 Evidence Chart */}
      <Card className="space-y-4">
        <SectionHeader
          title="Why Focus on UPI Micro-Leaks? (Verified NPCI 2026 Data)"
          description="FY 2025–26 crossed 241.62 billion UPI transactions worth ~₹314 lakh crore. Average ticket size hovers tightly between ₹1,217–₹1,300 (Apr–Nov 2026), proving India's shift to high-frequency, low-ticket digital payments."
          action={<Badge tone="neutral">Source: NPCI &amp; PIB India</Badge>}
        />
        <div className="h-[270px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={NPCI_UPI_2026} margin={{ top: 10, right: 16, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6ECE8" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#5B6B64' }} axisLine={{ stroke: '#DCE4DF' }} tickLine={false} />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 11, fill: '#5B6B64' }}
                axisLine={false}
                tickLine={false}
                domain={[18, 27]}
                tickFormatter={(v: number) => `${v}B`}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 11, fill: '#5B6B64' }}
                axisLine={false}
                tickLine={false}
                domain={[1100, 1400]}
                tickFormatter={(v: number) => `₹${v}`}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 8,
                  border: '1px solid #DCE4DF',
                  fontSize: 12,
                  fontFamily: 'JetBrains Mono, monospace',
                }}
                formatter={(value: number, name: string) =>
                  name === 'volumeBillions'
                    ? [`${value}B tx`, 'Monthly UPI Volume']
                    : [`₹${value}`, 'Avg Ticket Size']
                }
              />
              <Bar yAxisId="left" dataKey="volumeBillions" fill="#0D6847" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false} />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="avgTicketINR"
                stroke="#0F1B16"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: '#0F1B16' }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-ink-secondary border-t border-border-hairline pt-2.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-brand" /> Monthly volume (billions, left axis)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-ink inline-block" /> Average ticket size (₹, right axis)
          </span>
          <span className="text-ink-muted">Peak month: Oct 2026 (25.47B transactions, ₹31.53L Cr)</span>
        </div>
      </Card>

      {/* Behavioral Economics Grounding */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <BookOpenText size={18} className="text-brand" aria-hidden="true" />
          <h2 className="text-base font-semibold text-ink">Behavioral Economics Literature Behind Hisaab</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-border-hairline text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                <th className="py-2 pr-3">Citation</th>
                <th className="py-2 px-3">Core Mechanism</th>
                <th className="py-2 pl-3">Mapped Product Feature</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline align-top">
              {BEHAVIORAL_CITATIONS.map((c) => (
                <tr key={c.authors}>
                  <td className="py-3 pr-3 min-w-[210px]">
                    <p className="font-semibold text-ink">{c.authors}</p>
                    <p className="text-xs italic text-ink-secondary mt-0.5">{c.title}</p>
                    <p className="text-[11px] text-ink-muted">{c.journal}</p>
                  </td>
                  <td className="py-3 px-3 text-xs text-ink-secondary leading-relaxed max-w-[42ch]">
                    {c.insight}
                  </td>
                  <td className="py-3 pl-3 whitespace-nowrap">
                    <Badge tone="brand">{c.appLink}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Transparent AI & Development Log (Hackathon Rule!) */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu size={18} className="text-brand" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink">AI &amp; Development Log (ATLAS Hackathon 2026)</h2>
          </div>
          <Badge tone="neutral">Auditable Build Process</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border-hairline uppercase tracking-wide text-ink-muted">
                <th className="py-2 pr-3">Phase</th>
                <th className="py-2 px-3">Tools</th>
                <th className="py-2 px-3">AI-Assisted Intent</th>
                <th className="py-2 px-3">Human Engineering Decision</th>
                <th className="py-2 pl-3">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline align-top">
              {AI_DEV_LOG.map((row) => (
                <tr key={row.phase}>
                  <td className="py-3 pr-3 font-semibold text-ink whitespace-nowrap">{row.phase}</td>
                  <td className="py-3 px-3 font-mono text-[11px] text-ink-muted whitespace-nowrap">{row.tool}</td>
                  <td className="py-3 px-3 text-ink-secondary leading-relaxed">{row.promptIntent}</td>
                  <td className="py-3 px-3 text-ink leading-relaxed">{row.humanDecision}</td>
                  <td className="py-3 pl-3 text-brand leading-relaxed">{row.verification}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
