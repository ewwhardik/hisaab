import { type ReactNode, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BellRinging,
  BookOpenText,
  ChartLineUp,
  ChatCircleDots,
  Command,
  Flame,
  GearSix,
  Lightning,
  List,
  Plus,
  Scales,
  Target,
  X,
} from '@phosphor-icons/react';
import type { AppTab, PersonaId, TrialBalanceReport } from '../engine/types';
import { formatINR } from '../engine/format';
import { Badge, Button } from './ui/Primitives';
import { EASE_OUT_EXPO, EquilibriumPulse, SPRING_SNAPPY } from './ui/MotionPrimitives';

interface NavItem {
  id: AppTab;
  label: string;
  shortLabel: string;
  hint: string;
  icon: typeof ChartLineUp;
  badgeText?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export function BrandMark() {
  return (
    <div className="flex items-center gap-2.5">
      <motion.div
        whileHover={{ rotate: -4, scale: 1.05 }}
        transition={SPRING_SNAPPY}
        className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#0E7A53] to-[#084E35] text-white shadow-[0_4px_12px_-2px_rgba(13,104,71,0.45),inset_0_1px_0_rgba(255,255,255,0.22)] shrink-0"
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2.5" stroke="currentColor" strokeWidth="2" />
          <line x1="12" y1="4" x2="12" y2="20" stroke="currentColor" strokeWidth="1.8" />
          <line x1="6.2" y1="9.5" x2="9.2" y2="9.5" stroke="#A7F3D0" strokeWidth="2" strokeLinecap="round" />
          <line x1="6.2" y1="13.5" x2="9.2" y2="13.5" stroke="#A7F3D0" strokeWidth="2" strokeLinecap="round" />
          <circle cx="16.2" cy="12" r="2" fill="#A7F3D0" />
        </svg>
      </motion.div>
      <div className="min-w-0 leading-none">
        <div className="flex items-baseline gap-1.5">
          <span className="text-[15.5px] font-bold tracking-[-0.02em] text-ink">Hisaab</span>
          <span className="text-[11px] font-semibold text-brand">हिसाब</span>
        </div>
        <p className="mt-0.5 text-[10.5px] font-medium text-ink-muted truncate">Student Budget Coach</p>
      </div>
    </div>
  );
}

const TAB_TITLES: Record<AppTab, { title: string; mobileTitle: string; subtitle: string }> = {
  overview: {
    title: 'Overview',
    mobileTitle: 'Hisaab',
    subtitle: 'See your real balance, small UPI drips, and savings goals in one place',
  },
  ledger: {
    title: 'Account Book & Import',
    mobileTitle: 'Book',
    subtitle: 'Log expenses, import bank SMS or CSVs, and verify Debit = Credit',
  },
  goals: {
    title: 'Goals & Cooling Vault',
    mobileTitle: 'Goals',
    subtitle: 'Track realistic goal dates and pause impulse buys for 24 hours',
  },
  leaks: {
    title: 'Leak Radar & Simulator',
    mobileTitle: 'Leaks',
    subtitle: 'Find recurring small spends, unused autopay, and 10-year compounding value',
  },
  coach: {
    title: 'Hisaab AI Coach',
    mobileTitle: 'Coach',
    subtitle: 'Ask in English or Hinglish — every answer shows the exact math',
  },
  reminders: {
    title: 'Weekly Review',
    mobileTitle: 'Review',
    subtitle: 'Calendar reminders (.ics), browser alerts, WhatsApp digest & streaks',
  },
  lab: {
    title: 'Research & Proof Lab',
    mobileTitle: 'Research',
    subtitle: 'NPCI UPI 2026 data, behavioral economics citations & AI build log',
  },
};

export function AppShell({
  activeTab,
  onSelectTab,
  studentName,
  gradeLabel,
  personaId,
  streakWeeks,
  trialBalance,
  leakCount,
  coolingCount,
  onOpenQuickAdd,
  onOpenSettings,
  onOpenPalette,
  children,
}: {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  studentName: string;
  gradeLabel: string;
  personaId: PersonaId;
  streakWeeks: number;
  trialBalance: TrialBalanceReport;
  leakCount: number;
  coolingCount: number;
  onOpenQuickAdd: () => void;
  onOpenSettings: () => void;
  onOpenPalette: () => void;
  children: ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navGroups: NavGroup[] = [
    {
      title: 'Daily Money',
      items: [
        { id: 'overview', label: 'Overview', shortLabel: 'Home', hint: 'Summary', icon: ChartLineUp },
        { id: 'ledger', label: 'Account Book', shortLabel: 'Book', hint: 'SMS & Dr/Cr', icon: Scales },
        {
          id: 'goals',
          label: 'Goals & Vault',
          shortLabel: 'Goals',
          hint: '24h pause',
          icon: Target,
          badgeText: coolingCount > 0 ? `${coolingCount}` : undefined,
        },
      ],
    },
    {
      title: 'Insights',
      items: [
        {
          id: 'leaks',
          label: 'Leak Radar',
          shortLabel: 'Leaks',
          hint: 'Autopay & SIP',
          icon: Lightning,
          badgeText: leakCount > 0 ? String(leakCount) : undefined,
        },
        { id: 'coach', label: 'AI Coach', shortLabel: 'Coach', hint: 'Ask & check', icon: ChatCircleDots },
      ],
    },
    {
      title: 'Habits & Proof',
      items: [
        { id: 'reminders', label: 'Weekly Review', shortLabel: 'Review', hint: '.ics alerts', icon: BellRinging },
        { id: 'lab', label: 'Research Lab', shortLabel: 'Lab', hint: 'Data & AI log', icon: BookOpenText },
      ],
    },
  ];

  const allItems = navGroups.flatMap((g) => g.items);
  const meta = TAB_TITLES[activeTab];
  const personaShort =
    personaId === 'day_scholar' ? 'Day Scholar' : personaId === 'hostel_student' ? 'Hostel' : 'Tutoring';

  return (
    <div className="min-h-[100dvh] flex bg-canvas text-ink relative">
      <div className="paper-grain" aria-hidden="true" />

      {/* Grouped Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex w-[256px] shrink-0 flex-col border-r border-border-hairline/90 bg-surface/88 backdrop-blur-md sticky top-0 h-[100dvh] z-20">
        <div className="h-[68px] flex items-center px-5 border-b border-border-hairline/80">
          <BrandMark />
        </div>

        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                {group.title}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`relative w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors ${
                      active ? 'text-brand' : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="sidebar-active-pill"
                        transition={SPRING_SNAPPY}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-xl bg-brand-soft ring-1 ring-[#BDDCCA]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]"
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                      <Icon size={18} weight={active ? 'fill' : 'regular'} className="shrink-0" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block text-[13px] font-semibold leading-tight truncate">{item.label}</span>
                        <span className={`block text-[10.5px] leading-tight truncate ${active ? 'text-brand/75' : 'text-ink-muted'}`}>
                          {item.hint}
                        </span>
                      </span>
                    </span>
                    {item.badgeText && (
                      <span
                        className={`relative z-10 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                          item.id === 'leaks'
                            ? 'bg-danger-soft text-danger ring-1 ring-[#F5C5C1]'
                            : 'bg-caution-soft text-caution ring-1 ring-[#F0D39A]'
                        }`}
                      >
                        {item.badgeText}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Ledger Health & Student Profile */}
        <div className="border-t border-border-hairline/80 p-3 space-y-2.5">
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.985 }}
            transition={SPRING_SNAPPY}
            onClick={() => onSelectTab('ledger')}
            className="w-full rounded-xl border border-[#BDDCCA] bg-gradient-to-br from-brand-soft/90 to-[#F3FAF6] px-3 py-2 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand">
                <EquilibriumPulse balanced={trialBalance.isBalanced} />
                {trialBalance.isBalanced ? 'Books Balanced' : 'Check Balance'}
              </span>
              <span className="font-mono text-[10px] text-brand/90 tabular-nums">
                Dr = Cr
              </span>
            </div>
            <p className="mt-0.5 pl-3.5 text-[10.5px] text-ink-secondary tabular-nums">
              {trialBalance.entryCount} entries · diff {formatINR(trialBalance.differencePaise, true)}
            </p>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.985 }}
            transition={SPRING_SNAPPY}
            onClick={onOpenSettings}
            className="w-full flex items-center justify-between gap-2 rounded-xl border border-border-hairline bg-surface px-3 py-2 text-left hover:border-border-strong transition-colors"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-ink truncate">{studentName}</span>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-caution-soft px-1.5 py-0.5 text-[9.5px] font-mono text-caution font-semibold">
                  <Flame size={10} weight="fill" aria-hidden="true" />
                  {streakWeeks}w
                </span>
              </div>
              <p className="mt-0.5 text-[10.5px] text-ink-muted truncate">{gradeLabel} · {personaShort}</p>
            </div>
            <GearSix size={16} className="text-ink-muted shrink-0" aria-hidden="true" />
          </motion.button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-24 lg:pb-6">
        <header className="sticky top-0 z-30 h-[68px] shrink-0 border-b border-border-hairline/80 bg-surface/84 backdrop-blur-xl px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="lg:hidden shrink-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#0E7A53] to-[#084E35] text-white">
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="16" rx="2.5" stroke="currentColor" strokeWidth="2" />
                  <line x1="12" y1="4" x2="12" y2="20" stroke="currentColor" strokeWidth="1.8" />
                  <circle cx="16.2" cy="12" r="2" fill="#A7F3D0" />
                </svg>
              </div>
            </div>
            <div className="min-w-0">
              <h1 className="text-[15.5px] sm:text-[17px] font-semibold tracking-[-0.02em] text-ink truncate">
                <span className="sm:hidden">{meta.mobileTitle}</span>
                <span className="hidden sm:inline">{meta.title}</span>
              </h1>
              <p className="hidden md:block text-xs text-ink-muted truncate">{meta.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenPalette}
              aria-label="Open command palette"
              className="hidden md:inline-flex items-center gap-2 rounded-full border border-border-hairline bg-canvas/85 px-3 py-1.5 text-xs text-ink-muted hover:border-border-strong hover:text-ink transition-colors"
            >
              <Command size={13} aria-hidden="true" />
              <span>Search or jump</span>
              <kbd className="rounded bg-surface border border-border-hairline px-1.5 py-0.5 font-mono text-[10px]">
                ⌘K
              </kbd>
            </button>

            <div className="hidden sm:block">
              <Badge tone="brand">
                <EquilibriumPulse balanced={trialBalance.isBalanced} />
                Books Balanced
              </Badge>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open full menu"
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-full border border-border-hairline bg-surface text-ink-secondary hover:bg-subtle"
            >
              <List size={18} />
            </button>

            <Button variant="island" size="sm" onClick={onOpenQuickAdd} className="pl-3.5 pr-1.5 py-1">
              <span>Add Entry</span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:rotate-90 group-hover:bg-white/25">
                <Plus size={13} weight="bold" aria-hidden="true" />
              </span>
            </Button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1420px] mx-auto px-4 sm:px-6 lg:px-7 py-5 sm:py-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.26, ease: EASE_OUT_EXPO }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Floating Bottom Pill Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-3 inset-x-3 z-30 rounded-full border border-border-hairline/90 bg-surface/92 backdrop-blur-xl px-1.5 py-1.5 shadow-[0_14px_34px_-12px_rgba(12,24,19,0.28)] grid grid-cols-5 gap-0.5"
      >
        {(
          [
            { id: 'overview', short: 'Home', icon: ChartLineUp },
            { id: 'ledger', short: 'Book', icon: Scales },
            { id: 'leaks', short: 'Leaks', icon: Lightning },
            { id: 'coach', short: 'Coach', icon: ChatCircleDots },
            { id: 'goals', short: 'Goals', icon: Target },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[10px] font-medium transition-colors ${
                active ? 'text-brand' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-active-pill"
                  transition={SPRING_SNAPPY}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-brand-soft"
                />
              )}
              <Icon size={17} weight={active ? 'fill' : 'regular'} className="relative z-10" aria-hidden="true" />
              <span className="relative z-10">{item.short}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Full Menu Sheet */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            key="mob-menu-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="lg:hidden fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm flex items-end"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.34, ease: EASE_OUT_EXPO }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-h-[85dvh] overflow-y-auto rounded-t-[24px] bg-surface border-t border-border-hairline p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <BrandMark />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="rounded-full p-2 bg-subtle text-ink"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {allItems.map((item, idx) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <motion.button
                      key={item.id}
                      type="button"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.03, ease: EASE_OUT_EXPO }}
                      onClick={() => {
                        onSelectTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between rounded-xl px-4 py-3 text-sm font-medium ${
                        active ? 'bg-brand-soft text-brand' : 'bg-canvas text-ink'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon size={18} weight={active ? 'fill' : 'regular'} aria-hidden="true" />
                        <span>
                          <span className="block text-left">{item.label}</span>
                          <span className="block text-[11px] font-normal text-ink-muted">{item.hint}</span>
                        </span>
                      </span>
                      {item.badgeText && <Badge tone="danger">{item.badgeText}</Badge>}
                    </motion.button>
                  );
                })}
              </div>
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenSettings();
                }}
              >
                <GearSix size={16} aria-hidden="true" />
                <span>Switch Student, AI Key &amp; Backup</span>
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
