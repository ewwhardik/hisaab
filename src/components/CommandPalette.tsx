import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BellRinging,
  BookOpenText,
  CalendarPlus,
  ChartLineUp,
  ChatCircleDots,
  GearSix,
  Lightning,
  MagnifyingGlass,
  Plus,
  Scales,
  Target,
  UserSwitch,
} from '@phosphor-icons/react';
import type { AppTab, PersonaId } from '../engine/types';
import { EASE_OUT_EXPO, SPRING_SOFT } from './ui/MotionPrimitives';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint: string;
  icon: typeof ChartLineUp;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  onOpenQuickAdd,
  onOpenSettings,
  onSwitchPersona,
  onAskCoach,
  onDownloadIcs,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: AppTab) => void;
  onOpenQuickAdd: () => void;
  onOpenSettings: () => void;
  onSwitchPersona: (id: PersonaId) => void;
  onAskCoach: (q: string) => void;
  onDownloadIcs: () => void;
}) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items: CommandItem[] = useMemo(
    () => [
      { id: 'log', group: 'Actions', label: 'Log New Expense / Income / Goal Save', hint: 'Dr = Cr', icon: Plus, run: onOpenQuickAdd },
      { id: 'ics', group: 'Actions', label: 'Download Weekly Review .ics Calendar Invite', hint: 'RFC-5545', icon: CalendarPlus, run: onDownloadIcs },
      { id: 'cfg', group: 'Actions', label: 'Profile, Gemini BYOK & JSON Backup', hint: 'Settings', icon: GearSix, run: onOpenSettings },
      { id: 'nav_ov', group: 'Navigate', label: 'Financial Overview', hint: 'Home', icon: ChartLineUp, run: () => onNavigate('overview') },
      { id: 'nav_lg', group: 'Navigate', label: 'Account Book, SMS Import & Trial Balance', hint: 'Dr / Cr', icon: Scales, run: () => onNavigate('ledger') },
      { id: 'nav_lk', group: 'Navigate', label: 'Leak Radar & 10-Year SIP Simulator', hint: 'Leaks', icon: Lightning, run: () => onNavigate('leaks') },
      { id: 'nav_ch', group: 'Navigate', label: 'Hisaab AI Coach', hint: 'Coach', icon: ChatCircleDots, run: () => onNavigate('coach') },
      { id: 'nav_gl', group: 'Navigate', label: 'Savings Goals & 24h Cooling-Off Vault', hint: 'Goals', icon: Target, run: () => onNavigate('goals') },
      { id: 'nav_rm', group: 'Navigate', label: 'Weekly Money Review & Streaks', hint: 'Review', icon: BellRinging, run: () => onNavigate('reminders') },
      { id: 'nav_lb', group: 'Navigate', label: 'Economics Lab, NPCI 2026 & AI Dev Log', hint: 'Research', icon: BookOpenText, run: () => onNavigate('lab') },
      { id: 'q_leak', group: 'Ask Coach', label: 'Where is my money leaking right now?', hint: 'Coach', icon: ChatCircleDots, run: () => { onNavigate('coach'); onAskCoach('Where is my money leaking right now?'); } },
      { id: 'q_chai', group: 'Ask Coach', label: 'Mera chai aur snacks kharcha kitna hai?', hint: 'Hinglish', icon: ChatCircleDots, run: () => { onNavigate('coach'); onAskCoach('Mera chai aur snacks kharcha kitna hai?'); } },
      { id: 'q_tb', group: 'Ask Coach', label: 'Explain my Trial Balance (Dr = Cr)', hint: 'Accounts', icon: Scales, run: () => { onNavigate('coach'); onAskCoach('Explain my Trial Balance (Dr = Cr)'); } },
      { id: 'p_day', group: 'Switch Persona', label: 'Aarav — Class 11 Day Scholar (₹4,500/mo)', hint: '90d seed', icon: UserSwitch, run: () => onSwitchPersona('day_scholar') },
      { id: 'p_hst', group: 'Switch Persona', label: 'Meera — Class 12 Hostel (₹7,500/mo)', hint: '90d seed', icon: UserSwitch, run: () => onSwitchPersona('hostel_student') },
      { id: 'p_tut', group: 'Switch Persona', label: 'Rohan — Board + Tutoring (₹5,800/mo)', hint: '90d seed', icon: UserSwitch, run: () => onSwitchPersona('coaching_hustler') },
    ],
    [onNavigate, onOpenQuickAdd, onOpenSettings, onSwitchPersona, onAskCoach, onDownloadIcs],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q) ||
        i.hint.toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && filtered[activeIdx]) {
      e.preventDefault();
      filtered[activeIdx]!.run();
      onClose();
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="cmd-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-ink/40 px-4 pt-[12vh] backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            key="cmd-panel"
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={SPRING_SOFT}
            className="w-full max-w-lg rounded-[20px] bg-white/80 p-1.5 shadow-[0_28px_80px_-20px_rgba(12,24,19,0.42)] ring-1 ring-white/70"
            onKeyDown={handleKeyDown}
          >
            <div className="overflow-hidden rounded-[15px] bg-surface border border-border-hairline">
              <div className="flex items-center gap-2.5 border-b border-border-hairline px-4 py-3">
                <MagnifyingGlass size={18} className="text-ink-muted shrink-0" aria-hidden="true" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Jump to a view, ask Coach, or switch persona..."
                  className="flex-1 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                />
                <kbd className="rounded border border-border-hairline bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                  ESC
                </kbd>
              </div>
              <div className="max-h-[340px] overflow-y-auto p-2 space-y-0.5">
                {filtered.length === 0 ? (
                  <p className="py-8 text-center text-xs text-ink-muted">No matching commands.</p>
                ) : (
                  filtered.map((item, idx) => {
                    const Icon = item.icon;
                    const active = idx === activeIdx;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => {
                          item.run();
                          onClose();
                        }}
                        className={`w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                          active ? 'bg-brand-soft text-brand' : 'text-ink hover:bg-subtle'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon size={16} weight={active ? 'fill' : 'regular'} className="shrink-0" aria-hidden="true" />
                          <span className="truncate font-medium text-[13px]">{item.label}</span>
                        </span>
                        <span className="flex items-center gap-1.5 shrink-0 font-mono text-[10px] text-ink-muted">
                          {item.hint}
                          {active && <ArrowRight size={12} aria-hidden="true" />}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
