import { useEffect, useState } from 'react';
import {
  CheckCircle,
  LockKey,
  PiggyBank,
  Plus,
  ShoppingBag,
  Trash,
} from '@phosphor-icons/react';
import type { CoolingItem, SavingsGoal } from '../engine/types';
import { formatDateWithYear, formatINR, rupeesToPaise } from '../engine/format';
import { projectGoal } from '../engine/simulator';
import { Badge, Button, Card, Modal, SectionHeader } from './ui/Primitives';
import { ProgressTrack, StaggerItem } from './ui/MotionPrimitives';

function formatCountdown(unlockAtISO: string, nowMs: number): { label: string; unlocked: boolean } {
  const diff = new Date(unlockAtISO).getTime() - nowMs;
  if (diff <= 0) return { label: 'Unlocked — decide now', unlocked: true };
  const totalSec = Math.floor(diff / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return {
    label: `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`,
    unlocked: false,
  };
}

export function GoalsVaultView({
  goals,
  coolingVault,
  monthlyVelocityPaise,
  todayISO,
  onFundGoal,
  onCreateGoal,
  onDeleteGoal,
  onAddCoolingItem,
  onResolveCoolingItem,
}: {
  goals: SavingsGoal[];
  coolingVault: CoolingItem[];
  monthlyVelocityPaise: number;
  todayISO: string;
  onFundGoal: (goalId: string, amountPaise: number) => void;
  onCreateGoal: (goal: Omit<SavingsGoal, 'id' | 'createdAt' | 'savedPaise'>) => void;
  onDeleteGoal: (goalId: string) => void;
  onAddCoolingItem: (title: string, merchant: string, amountPaise: number, reason: string, goalId: string) => void;
  onResolveCoolingItem: (itemId: string, resolution: 'skipped_banked' | 'bought') => void;
}) {
  const [nowMs, setNowMs] = useState(Date.now());
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [vaultModalOpen, setVaultModalOpen] = useState(false);

  // New goal form
  const [gName, setGName] = useState('');
  const [gTarget, setGTarget] = useState('5000');
  const [gDate, setGDate] = useState('2027-05-01');
  const [gNote, setGNote] = useState('');

  // New vault form
  const [vTitle, setVTitle] = useState('');
  const [vMerchant, setVMerchant] = useState('');
  const [vAmount, setVAmount] = useState('799');
  const [vReason, setVReason] = useState('Spotted in an Instagram ad — testing if I still want it tomorrow.');
  const [vGoalId, setVGoalId] = useState(goals[0]?.id ?? '');

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const totalSkippedPaise = coolingVault
    .filter((i) => i.status === 'skipped_banked')
    .reduce((s, i) => s + i.amountPaise, 0);

  const handleCreateGoalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetRupees = Number(gTarget);
    if (!gName.trim() || !Number.isFinite(targetRupees) || targetRupees <= 0) return;
    onCreateGoal({
      name: gName.trim(),
      targetPaise: rupeesToPaise(targetRupees),
      targetDate: gDate,
      monthlyPlannedPaise: rupeesToPaise(Math.max(300, Math.round(targetRupees / 4))),
      priority: Math.min(3, goals.length + 1) as 1 | 2 | 3,
      note: gNote.trim() || 'Student savings reserve',
    });
    setGName('');
    setGNote('');
    setGoalModalOpen(false);
  };

  const handleCreateVaultSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(vAmount);
    const chosenGoal = vGoalId || goals[0]?.id || 'goal_1';
    if (!vTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    onAddCoolingItem(vTitle.trim(), vMerchant.trim() || 'Online Store', rupeesToPaise(amt), vReason.trim(), chosenGoal);
    setVTitle('');
    setVMerchant('');
    setVaultModalOpen(false);
  };

  return (
    <div className="space-y-8">
      {/* Savings Goals Section */}
      <StaggerItem delay={0}>
      <section className="space-y-4">
        <SectionHeader
          title="Savings Goals (A/c 1201 Reserve Funds)"
          description={`ETAs are calculated honestly from your real trailing 30-day savings velocity (${formatINR(monthlyVelocityPaise)}/mo). Funding posts a balanced Dr Goal Reserve / Cr Bank entry.`}
          action={
            <Button variant="primary" size="sm" onClick={() => setGoalModalOpen(true)}>
              <Plus size={14} weight="bold" aria-hidden="true" /> New Goal
            </Button>
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[...goals]
            .sort((a, b) => a.priority - b.priority)
            .map((goal) => {
              const proj = projectGoal(goal, monthlyVelocityPaise, todayISO);
              const badgeTone =
                proj.status === 'funded' || proj.status === 'on_track'
                  ? 'brand'
                  : proj.status === 'stalled'
                    ? 'danger'
                    : 'caution';
              return (
                <Card key={goal.id} className="flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-ink truncate">{goal.name}</h3>
                          <Badge tone={badgeTone}>
                            {proj.status === 'funded'
                              ? 'Funded'
                              : proj.status === 'on_track'
                                ? 'On track'
                                : proj.status === 'stalled'
                                  ? 'Stalled'
                                  : 'Behind pace'}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-ink-muted line-clamp-2">{goal.note}</p>
                      </div>
                      {goals.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteGoal(goal.id)}
                          aria-label={`Delete goal ${goal.name}`}
                          className="rounded p-1 text-ink-muted hover:bg-danger-soft hover:text-danger"
                        >
                          <Trash size={14} />
                        </button>
                      )}
                    </div>

                    <div>
                      <div className="flex items-baseline justify-between mb-1.5">
                        <span className="font-mono text-lg font-bold text-ink tabular-nums">
                          {formatINR(goal.savedPaise)}
                        </span>
                        <span className="font-mono text-xs text-ink-muted tabular-nums">
                          of {formatINR(goal.targetPaise)} ({proj.progressPct}%)
                        </span>
                      </div>
                      <ProgressTrack pct={proj.progressPct} heightClass="h-2.5" />
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs rounded-md border border-border-hairline bg-canvas p-2.5">
                      <div>
                        <span className="text-[10.5px] text-ink-muted block">Target date</span>
                        <span className="font-mono font-medium text-ink">{formatDateWithYear(goal.targetDate)}</span>
                      </div>
                      <div>
                        <span className="text-[10.5px] text-ink-muted block">Projected ETA</span>
                        <span className="font-mono font-medium text-ink">
                          {proj.projectedDate ? formatDateWithYear(proj.projectedDate) : 'Needs funding'}
                        </span>
                      </div>
                      <div className="col-span-2 pt-1.5 border-t border-border-hairline text-[11px] text-ink-secondary">
                        {proj.remainingPaise > 0 ? (
                          <>
                            Needs <span className="font-mono font-semibold text-ink">{formatINR(proj.requiredDailyPaise)}/day</span> ({formatINR(proj.requiredMonthlyPaise)}/mo) to hit target.
                          </>
                        ) : (
                          'Target reached — ready to buy debt-free!'
                        )}
                      </div>
                    </div>
                  </div>

                  {proj.remainingPaise > 0 && (
                    <div className="flex items-center gap-1.5 pt-2 border-t border-border-hairline">
                      {[100, 250, 500].map((rupees) => (
                        <Button
                          key={rupees}
                          variant="secondary"
                          size="sm"
                          className="flex-1 font-mono"
                          onClick={() => onFundGoal(goal.id, rupeesToPaise(rupees))}
                        >
                          +₹{rupees}
                        </Button>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
        </div>
      </section>
      </StaggerItem>

      {/* 24-Hour Cooling-Off Vault */}
      <StaggerItem delay={0.08}>
      <section className="space-y-4">
        <SectionHeader
          title="24-Hour Impulse Cooling-Off Vault"
          description="Inspired by Laibson's present-bias commitment devices. Park unplanned wants for 24 hours; if you skip it, bank the saved cash directly into your Goal Reserve."
          action={
            <div className="flex items-center gap-2">
              <Badge tone="brand">
                Saved via Vault: {formatINR(totalSkippedPaise)}
              </Badge>
              <Button variant="secondary" size="sm" onClick={() => setVaultModalOpen(true)}>
                <LockKey size={14} weight="fill" aria-hidden="true" /> Lock Want
              </Button>
            </div>
          }
        />

        {coolingVault.length === 0 ? (
          <Card className="text-center py-8">
            <p className="text-sm text-ink-secondary">No items currently cooling off.</p>
            <Button variant="secondary" size="sm" className="mt-3" onClick={() => setVaultModalOpen(true)}>
              Park an impulse purchase
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {coolingVault.map((item) => {
              const countdown = formatCountdown(item.unlockAt, nowMs);
              const linkedGoal = goals.find((g) => g.id === item.goalId);
              return (
                <Card
                  key={item.id}
                  className={
                    item.status === 'skipped_banked'
                      ? 'border-[#BDDCCA] bg-brand-soft/40'
                      : item.status === 'bought'
                        ? 'opacity-75 bg-canvas'
                        : 'border-[#ECC58A]'
                  }
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-semibold text-ink">{item.title}</h3>
                        {item.status === 'cooling' && (
                          <Badge tone={countdown.unlocked ? 'brand' : 'caution'} className="font-mono tabular-nums">
                            <LockKey size={11} weight="fill" aria-hidden="true" />
                            {countdown.label}
                          </Badge>
                        )}
                        {item.status === 'skipped_banked' && (
                          <Badge tone="brand">
                            <CheckCircle size={12} weight="fill" aria-hidden="true" /> Skipped &amp; Banked
                          </Badge>
                        )}
                        {item.status === 'bought' && <Badge tone="neutral">Purchased</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-ink-secondary">{item.reason}</p>
                      <p className="mt-1 text-[11px] text-ink-muted">
                        {item.merchant} · Redirects to{' '}
                        <strong className="text-ink">{linkedGoal?.name ?? 'Goal Reserve'}</strong>
                      </p>
                    </div>
                    <span className="font-mono text-base font-bold text-ink shrink-0 tabular-nums">
                      {formatINR(item.amountPaise)}
                    </span>
                  </div>

                  {item.status === 'cooling' && (
                    <div className="mt-4 pt-3 border-t border-border-hairline flex flex-wrap gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => onResolveCoolingItem(item.id, 'skipped_banked')}
                      >
                        <PiggyBank size={14} weight="fill" aria-hidden="true" />
                        <span>Skipped — Bank {formatINR(item.amountPaise)}</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onResolveCoolingItem(item.id, 'bought')}
                      >
                        <ShoppingBag size={14} aria-hidden="true" />
                        <span>I Bought It</span>
                      </Button>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </section>
      </StaggerItem>

      {/* Create Goal Modal */}
      <Modal
        open={goalModalOpen}
        title="Create Savings Goal"
        subtitle="Earmark a dedicated Asset Reserve (A/c 1201) for your target."
        onClose={() => setGoalModalOpen(false)}
      >
        <form onSubmit={handleCreateGoalSubmit} className="space-y-4">
          <div>
            <label htmlFor="goal-name" className="block text-xs font-medium text-ink-secondary mb-1">
              Goal Name
            </label>
            <input
              id="goal-name"
              required
              value={gName}
              onChange={(e) => setGName(e.target.value)}
              placeholder="e.g., Scientific Calculator / Cycling Gear"
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="goal-target" className="block text-xs font-medium text-ink-secondary mb-1">
                Target Amount (₹)
              </label>
              <input
                id="goal-target"
                type="number"
                min={100}
                required
                value={gTarget}
                onChange={(e) => setGTarget(e.target.value)}
                className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 font-mono text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="goal-date" className="block text-xs font-medium text-ink-secondary mb-1">
                Target Date
              </label>
              <input
                id="goal-date"
                type="date"
                required
                value={gDate}
                onChange={(e) => setGDate(e.target.value)}
                className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 font-mono text-sm text-ink"
              />
            </div>
          </div>
          <div>
            <label htmlFor="goal-note" className="block text-xs font-medium text-ink-secondary mb-1">
              Why this matters
            </label>
            <input
              id="goal-note"
              value={gNote}
              onChange={(e) => setGNote(e.target.value)}
              placeholder="Optional motivation note"
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setGoalModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Create Goal</Button>
          </div>
        </form>
      </Modal>

      {/* Lock Impulse Modal */}
      <Modal
        open={vaultModalOpen}
        title="Lock an Impulse in the 24h Vault"
        subtitle="Wait 24 hours before spending — beat present bias effortlessly."
        onClose={() => setVaultModalOpen(false)}
      >
        <form onSubmit={handleCreateVaultSubmit} className="space-y-4">
          <div>
            <label htmlFor="vault-title" className="block text-xs font-medium text-ink-secondary mb-1">
              Item Name
            </label>
            <input
              id="vault-title"
              required
              value={vTitle}
              onChange={(e) => setVTitle(e.target.value)}
              placeholder="e.g., Mechanical keyboard keycaps"
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="vault-amount" className="block text-xs font-medium text-ink-secondary mb-1">
                Price (₹)
              </label>
              <input
                id="vault-amount"
                type="number"
                min={50}
                required
                value={vAmount}
                onChange={(e) => setVAmount(e.target.value)}
                className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 font-mono text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="vault-merchant" className="block text-xs font-medium text-ink-secondary mb-1">
                Store / App
              </label>
              <input
                id="vault-merchant"
                value={vMerchant}
                onChange={(e) => setVMerchant(e.target.value)}
                placeholder="Amazon, Myntra..."
                className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink"
              />
            </div>
          </div>
          <div>
            <label htmlFor="vault-goal" className="block text-xs font-medium text-ink-secondary mb-1">
              If skipped, bank into goal:
            </label>
            <select
              id="vault-goal"
              value={vGoalId || goals[0]?.id || ''}
              onChange={(e) => setVGoalId(e.target.value)}
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink"
            >
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="vault-reason" className="block text-xs font-medium text-ink-secondary mb-1">
              Honest check-in note
            </label>
            <textarea
              id="vault-reason"
              rows={2}
              value={vReason}
              onChange={(e) => setVReason(e.target.value)}
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setVaultModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Start 24h Timer</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
