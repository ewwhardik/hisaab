import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { CheckCircle, X } from '@phosphor-icons/react';
import type {
  AppState,
  AppTab,
  CategoryId,
  CoachAction,
  PersonaId,
  ProfileSettings,
  ReminderConfig,
  SavingsGoal,
  SubscriptionOverride,
  Transaction,
} from './engine/types';
import { ANCHOR_TODAY_ISO, buildSeedState } from './data/personas';
import {
  buildJournalEntries,
  buildTrialBalance,
  CATEGORY_MAP,
  computeFinancialStatements,
} from './engine/ledger';
import { analyzeLeaks } from './engine/leakDetector';
import { computeTrailingMonthlySavingsVelocity } from './engine/simulator';
import { answerCoachDeterministic, askCoachGemini } from './engine/coachEngine';
import { buildWeeklyDigest, generateWeeklyReminderIcs, triggerFileDownload } from './engine/reminders';
import {
  getSessionGeminiKey,
  loadState,
  saveState,
  setSessionGeminiKey,
  validateBackupJson,
} from './engine/storage';
import {
  computeFingerprintSync,
  createId,
  formatINR,
  getISOWeekKey,
} from './engine/format';
import { AppShell } from './components/Layout';
import { OverviewView } from './components/OverviewView';
import { LedgerView } from './components/LedgerView';
import { LeakRadarView } from './components/LeakRadarView';
import { CoachView } from './components/CoachView';
import { GoalsVaultView } from './components/GoalsVaultView';
import { RemindersView } from './components/RemindersView';
import { EconomicsLabView } from './components/EconomicsLabView';
import { QuickAddModal, SettingsModal } from './components/Modals';
import { CommandPalette } from './components/CommandPalette';
import { SPRING_SNAPPY } from './components/ui/MotionPrimitives';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState() ?? buildSeedState('day_scholar'));
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [ledgerInitialSubTab, setLedgerInitialSubTab] = useState<'transactions' | 'journal' | 'trial' | 'import'>('transactions');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [geminiKey, setGeminiKey] = useState(() => getSessionGeminiKey());
  const [isCoachThinking, setIsCoachThinking] = useState(false);
  const [toast, setToast] = useState<{ message: string; undo?: () => void } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  // Global Cmd/Ctrl + K command palette shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const showToast = (message: string, undo?: () => void) => {
    setToast({ message, undo });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), undo ? 6000 : 3500);
  };

  // Derive latest reference date dynamically if user adds newer entries
  const todayISO = useMemo(() => {
    let max = ANCHOR_TODAY_ISO;
    for (const t of state.transactions) {
      if (t.date > max) max = t.date;
    }
    return max;
  }, [state.transactions]);

  const existingFingerprints = useMemo(
    () => new Set(state.transactions.map((t) => t.fingerprint)),
    [state.transactions],
  );

  // Core pure financial engines (memoized for instant responsiveness)
  const journalEntries = useMemo(
    () =>
      buildJournalEntries(
        state.transactions,
        state.profile.openingBalancePaise,
        '2026-09-20',
        0.28,
        state.profile.openingGoalReservePaise ?? 0,
      ),
    [state.transactions, state.profile.openingBalancePaise, state.profile.openingGoalReservePaise],
  );

  const trialBalance = useMemo(() => buildTrialBalance(journalEntries), [journalEntries]);

  const statements = useMemo(
    () =>
      computeFinancialStatements(
        state.transactions,
        state.profile.openingBalancePaise,
        30,
        todayISO,
        state.profile.openingGoalReservePaise ?? 0,
      ),
    [state.transactions, state.profile.openingBalancePaise, todayISO, state.profile.openingGoalReservePaise],
  );

  const monthlyVelocityPaise = useMemo(
    () => computeTrailingMonthlySavingsVelocity(state.transactions, 30, todayISO),
    [state.transactions, todayISO],
  );

  const leakReport = useMemo(
    () =>
      analyzeLeaks(state.transactions, {
        windowDays: 30,
        sipReturnPct: state.profile.annualSipReturnPct,
        monthlySavingsVelocityPaise: monthlyVelocityPaise,
        subscriptionOverrides: state.subscriptionOverrides,
        referenceDateISO: todayISO,
      }),
    [
      state.transactions,
      state.profile.annualSipReturnPct,
      monthlyVelocityPaise,
      state.subscriptionOverrides,
      todayISO,
    ],
  );

  const weeklyDigest = useMemo(
    () =>
      buildWeeklyDigest(
        state.profile.studentName,
        state.transactions,
        leakReport,
        state.goals,
        todayISO,
      ),
    [state.profile.studentName, state.transactions, leakReport, state.goals, todayISO],
  );

  // Mutations with clean immutable updates
  const addTransactions = (txs: Transaction[], message?: string) => {
    if (txs.length === 0) return;
    const prevSnapshot = state;
    setState((prev) => ({
      ...prev,
      transactions: [...prev.transactions, ...txs],
      lastUpdated: new Date().toISOString(),
    }));
    showToast(
      message ?? `Added ${txs.length} balanced ${txs.length === 1 ? 'entry' : 'entries'}`,
      () => setState(prevSnapshot),
    );
  };

  const deleteTransaction = (txId: string) => {
    const prevSnapshot = state;
    const removed = state.transactions.find((t) => t.id === txId);
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== txId),
      goals:
        removed?.kind === 'goal_transfer' && removed.goalId
          ? prev.goals.map((g) =>
              g.id === removed.goalId
                ? { ...g, savedPaise: Math.max(0, g.savedPaise - removed.amountPaise) }
                : g,
            )
          : prev.goals,
      lastUpdated: new Date().toISOString(),
    }));
    showToast('Entry removed — Trial Balance & goals re-synced', () => setState(prevSnapshot));
  };

  const applyBudgetCapsBatch = (caps: Array<{ category: CategoryId; monthlyCapPaise: number }>) => {
    setState((prev) => {
      const next = [...prev.budgetCaps];
      for (const incoming of caps) {
        const idx = next.findIndex((c) => c.category === incoming.category);
        if (idx >= 0) {
          next[idx] = { ...next[idx]!, monthlyCapPaise: incoming.monthlyCapPaise, source: 'user' };
        } else {
          next.push({
            id: createId('cap'),
            category: incoming.category,
            monthlyCapPaise: incoming.monthlyCapPaise,
            source: 'user',
          });
        }
      }
      return { ...prev, budgetCaps: next, lastUpdated: new Date().toISOString() };
    });
    showToast(`Applied ${caps.length} monthly spending limit${caps.length === 1 ? '' : 's'} from simulator`);
  };

  const setBudgetCap = (category: CategoryId, monthlyCapPaise: number, source: 'user' | 'coach' = 'user') => {
    setState((prev) => {
      const existing = prev.budgetCaps.find((c) => c.category === category);
      const nextCaps = existing
        ? prev.budgetCaps.map((c) =>
            c.category === category ? { ...c, monthlyCapPaise, source } : c,
          )
        : [
            ...prev.budgetCaps,
            { id: createId('cap'), category, monthlyCapPaise, source },
          ];
      return { ...prev, budgetCaps: nextCaps, lastUpdated: new Date().toISOString() };
    });
    showToast(`Capped ${CATEGORY_MAP[category].shortLabel} at ${formatINR(monthlyCapPaise)}/mo`);
  };

  const updateSubscription = (merchantKey: string, next: SubscriptionOverride) => {
    setState((prev) => ({
      ...prev,
      subscriptionOverrides: {
        ...prev.subscriptionOverrides,
        [merchantKey]: next,
      },
      lastUpdated: new Date().toISOString(),
    }));
  };

  const pauseSubscription = (merchantKey: string) => {
    const existing = state.subscriptionOverrides[merchantKey];
    updateSubscription(merchantKey, {
      merchantKey,
      status: 'paused',
      usageScore: existing?.usageScore ?? 2,
    });
    showToast('Subscription flagged as Paused — leak projection updated');
  };

  const fundGoal = (goalId: string, amountPaise: number) => {
    const goal = state.goals.find((g) => g.id === goalId);
    if (!goal || amountPaise <= 0) return;
    const nowTime = new Date();
    const timeStr = `${String(nowTime.getHours()).padStart(2, '0')}:${String(nowTime.getMinutes()).padStart(2, '0')}`;
    const tx: Transaction = {
      id: createId('tx'),
      fingerprint: computeFingerprintSync(todayISO, timeStr, amountPaise, goal.name, 'goal_transfer'),
      date: todayISO,
      time: timeStr,
      amountPaise,
      kind: 'goal_transfer',
      category: 'goal_transfer',
      nature: 'savings',
      merchant: goal.name,
      note: `Transfer to Goal Reserve (A/c 1201)`,
      rail: 'UPI',
      goalId: goal.id,
      source: 'manual',
    };
    setState((prev) => ({
      ...prev,
      transactions: [...prev.transactions, tx],
      goals: prev.goals.map((g) =>
        g.id === goalId ? { ...g, savedPaise: g.savedPaise + amountPaise } : g,
      ),
      lastUpdated: new Date().toISOString(),
    }));
    showToast(`Moved ${formatINR(amountPaise)} to ${goal.name} (Dr 1201 / Cr 1001)`);
  };

  const createGoal = (draft: Omit<SavingsGoal, 'id' | 'createdAt' | 'savedPaise'>) => {
    setState((prev) => ({
      ...prev,
      goals: [
        ...prev.goals,
        { ...draft, id: createId('goal'), savedPaise: 0, createdAt: todayISO },
      ],
      lastUpdated: new Date().toISOString(),
    }));
    showToast(`Created savings goal: ${draft.name}`);
  };

  const deleteGoal = (goalId: string) => {
    setState((prev) => {
      const remaining = prev.goals.filter((g) => g.id !== goalId);
      const fallbackGoalId = remaining[0]?.id ?? '';
      return {
        ...prev,
        goals: remaining,
        coolingVault: prev.coolingVault.map((item) =>
          item.goalId === goalId ? { ...item, goalId: fallbackGoalId } : item,
        ),
        lastUpdated: new Date().toISOString(),
      };
    });
    showToast('Goal removed — linked vault items reassigned');
  };

  const addCoolingItem = (
    title: string,
    merchant: string,
    amountPaise: number,
    reason: string,
    goalId: string,
  ) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      coolingVault: [
        {
          id: createId('cool'),
          title,
          merchant,
          amountPaise,
          category: 'shopping_lifestyle',
          reason,
          createdAt: new Date(now).toISOString(),
          unlockAt: new Date(now + 24 * 3600 * 1000).toISOString(),
          status: 'cooling',
          goalId,
        },
        ...prev.coolingVault,
      ],
      lastUpdated: new Date().toISOString(),
    }));
    showToast(`Locked ${title} (${formatINR(amountPaise)}) for 24 hours`);
  };

  const resolveCoolingItem = (itemId: string, resolution: 'skipped_banked' | 'bought') => {
    const item = state.coolingVault.find((i) => i.id === itemId);
    if (!item || item.status !== 'cooling') return;
    const nowTime = new Date();
    const timeStr = `${String(nowTime.getHours()).padStart(2, '0')}:${String(nowTime.getMinutes()).padStart(2, '0')}`;

    if (resolution === 'skipped_banked') {
      const targetGoal = state.goals.find((g) => g.id === item.goalId) ?? state.goals[0];
      const tx: Transaction = {
        id: createId('tx'),
        fingerprint: computeFingerprintSync(todayISO, timeStr, item.amountPaise, `Vault: ${item.title}`, 'goal_transfer'),
        date: todayISO,
        time: timeStr,
        amountPaise: item.amountPaise,
        kind: 'goal_transfer',
        category: 'goal_transfer',
        nature: 'savings',
        merchant: targetGoal?.name ?? 'Goal Reserve',
        note: `Impulse skipped via 24h Vault: ${item.title}`,
        rail: 'UPI',
        goalId: targetGoal?.id,
        source: 'vault',
      };
      setState((prev) => ({
        ...prev,
        transactions: [...prev.transactions, tx],
        goals: targetGoal
          ? prev.goals.map((g) =>
              g.id === targetGoal.id ? { ...g, savedPaise: g.savedPaise + item.amountPaise } : g,
            )
          : prev.goals,
        coolingVault: prev.coolingVault.map((i) =>
          i.id === itemId ? { ...i, status: 'skipped_banked' } : i,
        ),
        lastUpdated: new Date().toISOString(),
      }));
      showToast(`Skipped & banked ${formatINR(item.amountPaise)} into ${targetGoal?.name ?? 'Goal Reserve'}!`);
    } else {
      const tx: Transaction = {
        id: createId('tx'),
        fingerprint: computeFingerprintSync(todayISO, timeStr, item.amountPaise, item.merchant, 'expense'),
        date: todayISO,
        time: timeStr,
        amountPaise: item.amountPaise,
        kind: 'expense',
        category: item.category,
        nature: CATEGORY_MAP[item.category].defaultNature,
        merchant: item.merchant,
        note: `Purchased after cooling-off vault: ${item.title}`,
        rail: 'UPI',
        source: 'vault',
      };
      setState((prev) => ({
        ...prev,
        transactions: [...prev.transactions, tx],
        coolingVault: prev.coolingVault.map((i) =>
          i.id === itemId ? { ...i, status: 'bought' } : i,
        ),
        lastUpdated: new Date().toISOString(),
      }));
      showToast(`Logged purchase: ${item.title} (${formatINR(item.amountPaise)})`);
    }
  };

  const handleSendCoachQuestion = async (question: string) => {
    const userMsg = {
      id: createId('msg'),
      role: 'user' as const,
      content: question,
      createdAt: new Date().toISOString(),
      engine: state.profile.aiMode,
    };
    setState((prev) => ({
      ...prev,
      coachMessages: [...prev.coachMessages, userMsg],
    }));

    const ctx = {
      studentName: state.profile.studentName,
      monthlyAllowancePaise: state.profile.monthlyAllowancePaise,
      sipReturnPct: state.profile.annualSipReturnPct,
      todayISO,
      statements,
      trialBalance,
      leakReport,
      goals: state.goals,
      monthlyVelocityPaise,
      transactions: state.transactions,
    };

    if (state.profile.aiMode === 'gemini' && geminiKey.trim()) {
      setIsCoachThinking(true);
      try {
        const reply = await askCoachGemini(
          question,
          ctx,
          geminiKey,
          state.profile.geminiModel,
        );
        setState((prev) => ({ ...prev, coachMessages: [...prev.coachMessages, reply] }));
      } catch (err) {
        const fallback = answerCoachDeterministic(question, ctx);
        setState((prev) => ({ ...prev, coachMessages: [...prev.coachMessages, fallback] }));
        showToast(err instanceof Error ? err.message : 'Switched to Deterministic Engine');
      } finally {
        setIsCoachThinking(false);
      }
      return;
    }

    const reply = answerCoachDeterministic(question, ctx);
    setState((prev) => ({ ...prev, coachMessages: [...prev.coachMessages, reply] }));
  };

  const handleApplyCoachAction = (messageId: string, action: CoachAction) => {
    if (action.applied) return;
    if (action.type === 'set_budget_cap') {
      setBudgetCap(
        action.payload.category as CategoryId,
        Number(action.payload.monthlyCapPaise),
        'coach',
      );
    } else if (action.type === 'pause_subscription') {
      pauseSubscription(String(action.payload.merchantKey));
    } else if (action.type === 'fund_goal') {
      fundGoal(String(action.payload.goalId), Number(action.payload.amountPaise));
    } else if (action.type === 'add_vault_item') {
      addCoolingItem(
        String(action.payload.title),
        String(action.payload.merchant),
        Number(action.payload.amountPaise),
        'Locked from Hisaab Coach recommendation',
        String(action.payload.goalId),
      );
    } else if (action.type === 'add_commitment') {
      setState((prev) => ({
        ...prev,
        reminders: {
          ...prev.reminders,
          weeklyCommitments: [
            ...prev.reminders.weeklyCommitments,
            {
              id: createId('cmt'),
              weekKey: String(action.payload.weekKey),
              title: String(action.payload.title),
              estimatedSavingPaise: Number(action.payload.estimatedSavingPaise),
              done: false,
            },
          ],
        },
      }));
      showToast('Added weekly commitment to Review');
    }

    setState((prev) => ({
      ...prev,
      coachMessages: prev.coachMessages.map((m) =>
        m.id === messageId
          ? {
              ...m,
              actions: m.actions?.map((a) => (a.id === action.id ? { ...a, applied: true } : a)),
            }
          : m,
      ),
    }));
  };

  const updateReminderConfig = (patch: Partial<ReminderConfig>) => {
    setState((prev) => ({
      ...prev,
      reminders: { ...prev.reminders, ...patch },
      lastUpdated: new Date().toISOString(),
    }));
  };

  const completeWeeklyCheckIn = () => {
    const wk = getISOWeekKey();
    setState((prev) => {
      if (prev.reminders.lastCompletedWeekKey === wk) return prev;
      return {
        ...prev,
        reminders: {
          ...prev.reminders,
          streakWeeks: prev.reminders.streakWeeks + 1,
          lastCompletedWeekKey: wk,
        },
      };
    });
    showToast('Weekly Money Review logged — streak extended!');
  };

  const updateProfile = (patch: Partial<ProfileSettings>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
      lastUpdated: new Date().toISOString(),
    }));
  };

  const switchPersona = (personaId: PersonaId) => {
    setState(buildSeedState(personaId));
    showToast('Loaded 90-day synthetic student ledger');
  };

  const activeLeakCount =
    leakReport.microClusters.filter((c) => c.severity !== 'low').length +
    leakReport.subscriptions.filter((s) => s.isZombieFlag).length;
  const activeCoolingCount = state.coolingVault.filter((i) => i.status === 'cooling').length;

  return (
    <MotionConfig reducedMotion="user">
    <AppShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      studentName={state.profile.studentName}
      gradeLabel={state.profile.gradeLabel}
      personaId={state.profile.personaId}
      streakWeeks={state.reminders.streakWeeks}
      trialBalance={trialBalance}
      leakCount={activeLeakCount}
      coolingCount={activeCoolingCount}
      onOpenQuickAdd={() => setQuickAddOpen(true)}
      onOpenSettings={() => setSettingsOpen(true)}
      onOpenPalette={() => setPaletteOpen(true)}
    >
      {activeTab === 'overview' && (
        <OverviewView
          studentName={state.profile.studentName}
          transactions={state.transactions}
          statements={statements}
          trialBalance={trialBalance}
          leakReport={leakReport}
          goals={state.goals}
          budgetCaps={state.budgetCaps}
          monthlyVelocityPaise={monthlyVelocityPaise}
          todayISO={todayISO}
          sipReturnPct={state.profile.annualSipReturnPct}
          existingFingerprints={existingFingerprints}
          onboardingDismissed={Boolean(state.onboardingDismissed)}
          onDismissOnboarding={() =>
            setState((prev) => ({ ...prev, onboardingDismissed: true }))
          }
          onAddTransactions={addTransactions}
          onFundGoal={fundGoal}
          onNavigate={(tab) => {
            if (tab === 'ledger') setLedgerInitialSubTab('transactions');
            setActiveTab(tab);
          }}
          onOpenImport={() => {
            setLedgerInitialSubTab('import');
            setActiveTab('ledger');
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onPauseSubscription={pauseSubscription}
        />
      )}

      {activeTab === 'ledger' && (
        <LedgerView
          key={ledgerInitialSubTab}
          transactions={state.transactions}
          journalEntries={journalEntries}
          trialBalance={trialBalance}
          statements={statements}
          existingFingerprints={existingFingerprints}
          initialSubTab={ledgerInitialSubTab}
          onAddTransactions={addTransactions}
          onDeleteTransaction={deleteTransaction}
          onOpenQuickAdd={() => setQuickAddOpen(true)}
        />
      )}

      {activeTab === 'leaks' && (
        <LeakRadarView
          leakReport={leakReport}
          sipReturnPct={state.profile.annualSipReturnPct}
          goals={state.goals}
          monthlyVelocityPaise={monthlyVelocityPaise}
          todayISO={todayISO}
          onSetBudgetCap={(cat, cap) => setBudgetCap(cat, cap, 'user')}
          onApplyBudgetCapsBatch={applyBudgetCapsBatch}
          onUpdateSubscription={updateSubscription}
        />
      )}

      {activeTab === 'coach' && (
        <CoachView
          messages={state.coachMessages}
          aiMode={state.profile.aiMode}
          hasGeminiKey={Boolean(geminiKey.trim())}
          isThinking={isCoachThinking}
          statements={statements}
          monthlyAllowancePaise={state.profile.monthlyAllowancePaise}
          monthlyVelocityPaise={monthlyVelocityPaise}
          goals={state.goals}
          onSendQuestion={handleSendCoachQuestion}
          onApplyAction={handleApplyCoachAction}
          onAddToVault={(title, amt, reason) => {
            addCoolingItem(
              title,
              'Planned Purchase',
              amt,
              reason,
              state.goals[0]?.id ?? 'goal_1',
            );
            setActiveTab('goals');
          }}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {activeTab === 'goals' && (
        <GoalsVaultView
          goals={state.goals}
          coolingVault={state.coolingVault}
          monthlyVelocityPaise={monthlyVelocityPaise}
          todayISO={todayISO}
          onFundGoal={fundGoal}
          onCreateGoal={createGoal}
          onDeleteGoal={deleteGoal}
          onAddCoolingItem={addCoolingItem}
          onResolveCoolingItem={resolveCoolingItem}
        />
      )}

      {activeTab === 'reminders' && (
        <RemindersView
          config={state.reminders}
          digest={weeklyDigest}
          onUpdateConfig={updateReminderConfig}
          onCompleteWeeklyCheckIn={completeWeeklyCheckIn}
          onAddCommitment={(title, savingPaise) => {
            setState((prev) => ({
              ...prev,
              reminders: {
                ...prev.reminders,
                weeklyCommitments: [
                  ...prev.reminders.weeklyCommitments,
                  {
                    id: createId('cmt'),
                    weekKey: getISOWeekKey(),
                    title,
                    estimatedSavingPaise: savingPaise,
                    done: false,
                  },
                ],
              },
            }));
            showToast('Weekly micro-commitment added');
          }}
          onToggleCommitment={(id) =>
            setState((prev) => ({
              ...prev,
              reminders: {
                ...prev.reminders,
                weeklyCommitments: prev.reminders.weeklyCommitments.map((c) =>
                  c.id === id ? { ...c, done: !c.done } : c,
                ),
              },
            }))
          }
          onDeleteCommitment={(id) =>
            setState((prev) => ({
              ...prev,
              reminders: {
                ...prev.reminders,
                weeklyCommitments: prev.reminders.weeklyCommitments.filter((c) => c.id !== id),
              },
            }))
          }
          onToast={(msg) => showToast(msg)}
        />
      )}

      {activeTab === 'lab' && (
        <EconomicsLabView statements={statements} trialBalance={trialBalance} />
      )}

      <QuickAddModal
        open={quickAddOpen}
        defaultDateISO={todayISO}
        onClose={() => setQuickAddOpen(false)}
        onAddTransaction={(tx) => addTransactions([tx], `Logged ${tx.merchant} (${formatINR(tx.amountPaise)})`)}
      />

      <SettingsModal
        open={settingsOpen}
        profile={state.profile}
        geminiKey={geminiKey}
        onClose={() => setSettingsOpen(false)}
        onUpdateProfile={updateProfile}
        onSaveGeminiKey={(key) => {
          setSessionGeminiKey(key);
          setGeminiKey(key);
          showToast(key.trim() ? 'Gemini API key saved for this tab session' : 'Cleared Gemini API key');
        }}
        onSwitchPersona={switchPersona}
        onExportJson={() => {
          triggerFileDownload(
            'hisaab-backup.json',
            JSON.stringify(state, null, 2),
            'application/json',
          );
          showToast('Exported full JSON backup');
        }}
        onImportJson={(raw) => {
          const parsed = validateBackupJson(raw);
          if (!parsed) {
            showToast('Invalid Hisaab backup JSON');
            return;
          }
          setState(parsed);
          setSettingsOpen(false);
          showToast('Restored ledger from backup JSON');
        }}
        onResetDemo={() => {
          setState(buildSeedState(state.profile.personaId));
          showToast('Reset demo dataset');
        }}
      />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={setActiveTab}
        onOpenQuickAdd={() => setQuickAddOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onSwitchPersona={switchPersona}
        onAskCoach={handleSendCoachQuestion}
        onDownloadIcs={() => {
          const ics = generateWeeklyReminderIcs(state.reminders, weeklyDigest);
          triggerFileDownload('hisaab-weekly-money-review.ics', ics, 'text/calendar;charset=utf-8');
          showToast('Downloaded recurring weekly .ics calendar invite');
        }}
      />

      {/* Spring-Animated Toast Notification with Optional Undo */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="toast-pill"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={SPRING_SNAPPY}
            className="fixed bottom-24 lg:bottom-5 right-4 z-50 flex items-center gap-3 rounded-full border border-white/15 bg-ink/95 backdrop-blur-md px-4 py-2.5 text-xs font-medium text-white shadow-[0_18px_40px_-14px_rgba(12,24,19,0.5)] max-w-[92vw]"
          >
            <CheckCircle size={16} weight="fill" className="text-[#6EE7B7] shrink-0" aria-hidden="true" />
            <span className="truncate">{toast.message}</span>
            {toast.undo && (
              <button
                type="button"
                onClick={() => {
                  toast.undo?.();
                  setToast(null);
                }}
                className="font-semibold text-[#6EE7B7] hover:underline shrink-0"
              >
                Undo
              </button>
            )}
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="text-white/70 hover:text-white shrink-0"
            >
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </AppShell>
    </MotionConfig>
  );
}
