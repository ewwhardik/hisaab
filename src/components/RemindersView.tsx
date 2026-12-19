import { useState } from 'react';
import {
  BellRinging,
  CalendarPlus,
  Check,
  CheckCircle,
  Copy,
  Flame,
  Plus,
  Trash,
} from '@phosphor-icons/react';
import type { ReminderConfig } from '../engine/types';
import { formatINR, getISOWeekKey, rupeesToPaise } from '../engine/format';
import {
  DAY_NAMES,
  generateWeeklyReminderIcs,
  sendBrowserNotification,
  triggerFileDownload,
  type WeeklyDigest,
} from '../engine/reminders';
import { Badge, Button, Card, SectionHeader, StatCard } from './ui/Primitives';

export function RemindersView({
  config,
  digest,
  onUpdateConfig,
  onCompleteWeeklyCheckIn,
  onAddCommitment,
  onToggleCommitment,
  onDeleteCommitment,
  onToast,
}: {
  config: ReminderConfig;
  digest: WeeklyDigest;
  onUpdateConfig: (patch: Partial<ReminderConfig>) => void;
  onCompleteWeeklyCheckIn: () => void;
  onAddCommitment: (title: string, savingPaise: number) => void;
  onToggleCommitment: (id: string) => void;
  onDeleteCommitment: (id: string) => void;
  onToast: (msg: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSave, setNewSave] = useState('150');
  const currentWeek = getISOWeekKey();
  const checkedInThisWeek = config.lastCompletedWeekKey === currentWeek;

  const handleDownloadIcs = () => {
    const ics = generateWeeklyReminderIcs(config, digest);
    triggerFileDownload('hisaab-weekly-money-review.ics', ics, 'text/calendar;charset=utf-8');
    onToast('Downloaded recurring weekly .ics calendar invite');
  };

  const handleTestNotification = async () => {
    const res = await sendBrowserNotification(
      'Hisaab Weekly Money Review',
      digest.plainSummary,
    );
    if (res === 'sent') {
      onToast('Sent live browser reminder notification!');
    } else if (res === 'denied') {
      onToast('Browser notifications blocked — use .ics Calendar Invite or WhatsApp Digest below.');
    } else {
      onToast('Notification API unavailable in this browser — use .ics Calendar Invite below.');
    }
  };

  const handleCopyDigest = async () => {
    try {
      await navigator.clipboard.writeText(digest.whatsappText);
      setCopied(true);
      onToast('Copied weekly digest to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast('Could not access clipboard — select text manually.');
    }
  };

  const handleAddCommitmentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddCommitment(newTitle.trim(), rupeesToPaise(Math.max(20, Number(newSave) || 100)));
    setNewTitle('');
  };

  const timeString = `${String(config.hour).padStart(2, '0')}:${String(config.minute).padStart(2, '0')}`;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="7-Day Spend"
          value={formatINR(digest.weekExpensePaise)}
          tone={digest.weekDeltaPct > 10 ? 'danger' : digest.weekDeltaPct < 0 ? 'brand' : 'default'}
          sublabel={`Prev 7 days: ${formatINR(digest.prevWeekExpensePaise)}`}
          badge={
            <Badge tone={digest.weekDeltaPct > 0 ? 'caution' : 'brand'}>
              {digest.weekDeltaPct > 0 ? `+${digest.weekDeltaPct}%` : `${digest.weekDeltaPct}%`} WoW
            </Badge>
          }
        />
        <StatCard
          label="Weekly Review Streak"
          value={`${config.streakWeeks} weeks`}
          tone="brand"
          sublabel={checkedInThisWeek ? `Completed for ${currentWeek}` : 'Pending check-in this week'}
          icon={<Flame size={18} weight="fill" />}
        />
        <StatCard
          label="#1 Goal Progress"
          value={`${digest.goalProgressPct}%`}
          sublabel={digest.goalLabel}
          tone="default"
        />
      </div>

      {/* Real Delivery Channels (honest, zero fake email promises) */}
      <Card className="space-y-5">
        <SectionHeader
          title="Weekly Reminder Schedule & Real Channels"
          description="Works without a backend server: export an RFC-5545 recurring calendar invite, trigger a real Web Notification, or copy a WhatsApp digest for yourself or parents."
          action={
            <Button
              variant={checkedInThisWeek ? 'secondary' : 'primary'}
              size="sm"
              disabled={checkedInThisWeek}
              onClick={onCompleteWeeklyCheckIn}
            >
              <CheckCircle size={15} weight="fill" aria-hidden="true" />
              <span>{checkedInThisWeek ? 'Check-In Done!' : 'Complete Weekly Check-In'}</span>
            </Button>
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          <div>
            <label htmlFor="rem-day" className="block text-xs font-medium text-ink-secondary mb-1">
              Review Day
            </label>
            <select
              id="rem-day"
              value={config.dayOfWeek}
              onChange={(e) => onUpdateConfig({ dayOfWeek: Number(e.target.value) })}
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink"
            >
              {DAY_NAMES.map((day, idx) => (
                <option key={day} value={idx}>
                  Every {day}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rem-time" className="block text-xs font-medium text-ink-secondary mb-1">
              Reminder Time
            </label>
            <input
              id="rem-time"
              type="time"
              value={timeString}
              onChange={(e) => {
                const [h, m] = e.target.value.split(':').map(Number);
                if (!Number.isNaN(h) && !Number.isNaN(m)) {
                  onUpdateConfig({ hour: h, minute: m });
                }
              }}
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 font-mono text-sm text-ink"
            />
          </div>
          <div className="flex items-end">
            <label className="w-full flex items-center justify-between rounded-md border border-border-hairline bg-canvas px-3 py-2 text-sm cursor-pointer">
              <span className="font-medium text-ink">Weekly cadence active</span>
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => onUpdateConfig({ enabled: e.target.checked })}
                className="h-4 w-4 accent-brand"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-2 border-t border-border-hairline">
          <Button variant="primary" size="sm" onClick={handleDownloadIcs}>
            <CalendarPlus size={15} aria-hidden="true" />
            <span>Download Recurring .ics Calendar Invite</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={handleTestNotification}>
            <BellRinging size={15} aria-hidden="true" />
            <span>Send Test Browser Notification</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={handleCopyDigest}>
            {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            <span>{copied ? 'Copied!' : 'Copy WhatsApp Digest'}</span>
          </Button>
        </div>
      </Card>

      {/* Split: Digest Preview + Micro-Commitments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="space-y-3">
          <h2 className="text-sm font-semibold text-ink">Live Digest Preview</h2>
          <pre className="whitespace-pre-wrap rounded-md border border-border-hairline bg-canvas p-4 font-mono text-xs leading-relaxed text-ink">
            {digest.whatsappText}
          </pre>
          <p className="text-[11px] text-ink-muted">
            Recommended challenge: <strong className="text-ink">{digest.recommendedChallenge}</strong>
          </p>
        </Card>

        <Card className="space-y-4">
          <SectionHeader
            title="This Week's Micro-Commitments"
            description="Small concrete rules beat vague budgets."
          />
          <div className="divide-y divide-border-hairline">
            {config.weeklyCommitments.length === 0 ? (
              <p className="py-4 text-xs text-ink-muted">No commitments yet. Add one below!</p>
            ) : (
              config.weeklyCommitments.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                  <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={c.done}
                      onChange={() => onToggleCommitment(c.id)}
                      className="mt-0.5 h-4 w-4 accent-brand"
                    />
                    <div className="min-w-0">
                      <p className={`text-sm ${c.done ? 'line-through text-ink-muted' : 'text-ink font-medium'}`}>
                        {c.title}
                      </p>
                      <span className="font-mono text-[10.5px] text-brand">
                        Est. +{formatINR(c.estimatedSavingPaise)} saved
                      </span>
                    </div>
                  </label>
                  <button
                    type="button"
                    onClick={() => onDeleteCommitment(c.id)}
                    aria-label="Remove commitment"
                    className="rounded p-1 text-ink-muted hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash size={14} />
                  </button>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleAddCommitmentSubmit} className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-border-hairline">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Bring home lunch Thu–Fri"
              aria-label="New weekly commitment"
              className="flex-1 rounded-md border border-border-strong bg-canvas px-3 py-1.5 text-sm text-ink"
            />
            <input
              type="number"
              min={20}
              value={newSave}
              onChange={(e) => setNewSave(e.target.value)}
              aria-label="Estimated saving in rupees"
              className="w-24 rounded-md border border-border-strong bg-canvas px-2.5 py-1.5 font-mono text-sm text-ink"
            />
            <Button type="submit" variant="primary" size="sm">
              <Plus size={14} weight="bold" aria-hidden="true" /> Add
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
