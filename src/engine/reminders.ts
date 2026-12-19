import type { ReminderConfig, SavingsGoal, Transaction } from './types';
import { formatINR } from './format';
import { filterTransactionsByDays } from './ledger';
import type { LeakReport } from './leakDetector';

export interface WeeklyDigest {
  weekIncomePaise: number;
  weekExpensePaise: number;
  prevWeekExpensePaise: number;
  weekDeltaPct: number;
  topLeakLabel: string;
  topLeakPaise: number;
  goalLabel: string;
  goalProgressPct: number;
  recommendedChallenge: string;
  whatsappText: string;
  plainSummary: string;
}

const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

export function buildWeeklyDigest(
  studentName: string,
  transactions: Transaction[],
  leakReport: LeakReport,
  goals: SavingsGoal[],
  referenceDateISO?: string,
): WeeklyDigest {
  const last14 = filterTransactionsByDays(transactions, 14, referenceDateISO);
  const last7 = filterTransactionsByDays(transactions, 7, referenceDateISO);
  const last7Ids = new Set(last7.map((t) => t.id));
  const prev7 = last14.filter((t) => !last7Ids.has(t.id));

  const weekIncomePaise = last7
    .filter((t) => t.kind === 'income')
    .reduce((s, t) => s + t.amountPaise, 0);
  const weekExpensePaise = last7
    .filter((t) => t.kind === 'expense')
    .reduce((s, t) => s + t.amountPaise, 0);
  const prevWeekExpensePaise = prev7
    .filter((t) => t.kind === 'expense')
    .reduce((s, t) => s + t.amountPaise, 0);

  const weekDeltaPct =
    prevWeekExpensePaise > 0
      ? Math.round(((weekExpensePaise - prevWeekExpensePaise) / prevWeekExpensePaise) * 100)
      : 0;

  const topCluster = leakReport.microClusters[0];
  const topLeakLabel = topCluster?.merchantDisplay ?? 'No active leaks';
  const topLeakPaise = topCluster?.monthlyProjectedPaise ?? 0;

  const primaryGoal = [...goals].sort((a, b) => a.priority - b.priority)[0];
  const goalLabel = primaryGoal?.name ?? 'Emergency Buffer';
  const goalProgressPct = primaryGoal
    ? Math.min(100, Math.round((primaryGoal.savedPaise / Math.max(1, primaryGoal.targetPaise)) * 100))
    : 0;

  const recommendedChallenge = topCluster
    ? `Cut ${topCluster.merchantDisplay} visits by 2 this week to save ~${formatINR(topCluster.avgTicketPaise * 2)}`
    : 'Complete a 2-day zero-impulse UPI streak';

  const trendText =
    weekDeltaPct > 0
      ? `${weekDeltaPct}% higher than last week`
      : weekDeltaPct < 0
        ? `${Math.abs(weekDeltaPct)}% lower than last week`
        : 'flat vs last week';

  const whatsappText = [
    `*Hisaab Weekly Money Review — ${studentName}*`,
    `• 7-Day Spend: ${formatINR(weekExpensePaise)} (${trendText})`,
    `• Leak Score: ${leakReport.leakIndexScore}/100 (${leakReport.leakGrade})`,
    `• Top Micro-Leak: ${topLeakLabel} (${formatINR(topLeakPaise)}/mo pace)`,
    `• #1 Goal: ${goalLabel} — ${goalProgressPct}% funded`,
    `• This Week's Micro-Challenge: ${recommendedChallenge}`,
    `— Generated locally with Hisaab (Dr = Cr verified)`,
  ].join('\n');

  const plainSummary = `Spent ${formatINR(weekExpensePaise)} in the last 7 days (${trendText}). Top leak: ${topLeakLabel}. #1 goal ${goalLabel} is ${goalProgressPct}% funded.`;

  return {
    weekIncomePaise,
    weekExpensePaise,
    prevWeekExpensePaise,
    weekDeltaPct,
    topLeakLabel,
    topLeakPaise,
    goalLabel,
    goalProgressPct,
    recommendedChallenge,
    whatsappText,
    plainSummary,
  };
}

function escapeIcs(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatIcsDateTime(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
}

/**
 * Generates a real RFC-5545 recurring weekly calendar reminder (.ics)
 * importable into Google Calendar, Apple Calendar, and Outlook.
 */
export function generateWeeklyReminderIcs(
  config: ReminderConfig,
  digest: WeeklyDigest,
): string {
  const now = new Date();
  const next = new Date(now);
  const diff = (config.dayOfWeek - now.getDay() + 7) % 7;
  next.setDate(now.getDate() + (diff === 0 && now.getHours() >= config.hour ? 7 : diff));
  next.setHours(config.hour, config.minute, 0, 0);

  const end = new Date(next.getTime() + 15 * 60 * 1000);
  const dayCode = DAY_CODES[config.dayOfWeek] ?? 'SU';

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Hisaab Student Budget Coach//Weekly Money Review//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:hisaab-weekly-review-${dayCode.toLowerCase()}@hisaab.local`,
    `DTSTAMP:${formatIcsDateTime(now)}`,
    `DTSTART:${formatIcsDateTime(next)}`,
    `DTEND:${formatIcsDateTime(end)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${dayCode}`,
    `SUMMARY:${escapeIcs('Hisaab Weekly Money Review (15 min)')}`,
    `DESCRIPTION:${escapeIcs(`${digest.plainSummary}\n\nChallenge: ${digest.recommendedChallenge}\n\nOpen Hisaab to import latest UPI alerts and verify your Dr=Cr Trial Balance.`)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcs('Time for your 15-minute Hisaab weekly budget check-in')}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function sendBrowserNotification(title: string, body: string): Promise<'sent' | 'denied' | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  let perm = Notification.permission;
  if (perm === 'default') {
    perm = await Notification.requestPermission();
  }
  if (perm !== 'granted') return 'denied';
  new Notification(title, {
    body,
    icon: '/favicon.svg',
    badge: '/favicon.svg',
  });
  return 'sent';
}
