import { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  GearSix,
  Lightning,
  LockKey,
  PaperPlaneTilt,
  Sparkle,
} from '@phosphor-icons/react';
import type {
  CoachAction,
  CoachMessage,
  FinancialStatements,
  SavingsGoal,
} from '../engine/types';
import { formatINR, rupeesToPaise } from '../engine/format';
import { QUICK_COACH_PROMPTS } from '../engine/coachEngine';
import { evaluateAffordability } from '../engine/simulator';
import { Badge, Button, Card, MarkdownProse } from './ui/Primitives';
import { SPRING_SNAPPY } from './ui/MotionPrimitives';

export function CoachView({
  messages,
  aiMode,
  hasGeminiKey,
  isThinking,
  statements,
  monthlyAllowancePaise,
  monthlyVelocityPaise,
  goals,
  onSendQuestion,
  onApplyAction,
  onAddToVault,
  onOpenSettings,
}: {
  messages: CoachMessage[];
  aiMode: 'deterministic' | 'gemini';
  hasGeminiKey: boolean;
  isThinking: boolean;
  statements: FinancialStatements;
  monthlyAllowancePaise: number;
  monthlyVelocityPaise: number;
  goals: SavingsGoal[];
  onSendQuestion: (q: string) => void;
  onApplyAction: (messageId: string, action: CoachAction) => void;
  onAddToVault: (title: string, amountPaise: number, reason: string) => void;
  onOpenSettings: () => void;
}) {
  const [input, setInput] = useState('');
  const [checkItem, setCheckItem] = useState('Concert ticket');
  const [checkAmount, setCheckAmount] = useState('1200');
  const bottomRef = useRef<HTMLDivElement>(null);

  const numericCheckAmt = Math.max(0, Number(checkAmount.replace(/[^0-9.]/g, '')) || 0);
  const verdict = useMemo(
    () =>
      evaluateAffordability(
        rupeesToPaise(numericCheckAmt),
        statements.cashAssetPaise,
        statements.avgDailySpendPaise,
        monthlyAllowancePaise,
        monthlyVelocityPaise,
      ),
    [numericCheckAmt, statements, monthlyAllowancePaise, monthlyVelocityPaise],
  );

  const primaryGoal = [...goals].sort((a, b) => a.priority - b.priority)[0];

  const submitPrompt = (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || isThinking) return;
    onSendQuestion(trimmed);
    setInput('');
    requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
      {/* Main Chat Panel */}
      <Card outerClassName="xl:col-span-2" padding="p-0" className="flex flex-col min-h-[580px] max-h-[calc(100dvh-160px)] overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-border-hairline flex flex-wrap items-center justify-between gap-2 bg-surface shrink-0">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-soft text-brand">
              <Sparkle size={16} weight="fill" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-ink">Hisaab Coach</h2>
              <p className="text-[11px] text-ink-muted">
                Every rupee cited directly from your balanced account book
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-hairline bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:border-brand hover:text-brand"
          >
            <span
              className={`h-2 w-2 rounded-full ${aiMode === 'gemini' && hasGeminiKey ? 'bg-brand' : 'bg-ink-muted'}`}
            />
            {aiMode === 'gemini' && hasGeminiKey ? 'Live Gemini + Ledger Grounding' : 'Deterministic Engine (Zero-Key)'}
            <GearSix size={13} aria-hidden="true" />
          </button>
        </div>

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-canvas/50">
          {messages.map((m) => (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={SPRING_SNAPPY}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[92%] sm:max-w-[82%] rounded-lg border px-4 py-3 ${
                  m.role === 'user'
                    ? 'bg-brand text-white border-brand'
                    : 'bg-surface text-ink border-border-hairline'
                }`}
              >
                {m.role === 'user' ? (
                  <p className="text-sm leading-relaxed">{m.content}</p>
                ) : (
                  <div className="space-y-3">
                    <MarkdownProse text={m.content} />

                    {m.evidence && m.evidence.length > 0 && (
                      <details className="rounded-md border border-border-hairline bg-canvas p-2.5">
                        <summary className="cursor-pointer text-[11px] font-semibold text-ink-secondary select-none">
                          Show math &amp; source ledger evidence ({m.evidence.length} metrics)
                        </summary>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          {m.evidence.map((ev, idx) => (
                            <div key={idx} className="rounded border border-border-hairline bg-surface px-2.5 py-1.5">
                              <p className="text-[10px] text-ink-muted">{ev.label}</p>
                              <p className="font-mono text-xs font-semibold text-ink tabular-nums">
                                {ev.value}
                              </p>
                              {ev.ref && <p className="font-mono text-[9.5px] text-ink-muted">{ev.ref}</p>}
                            </div>
                          ))}
                        </div>
                      </details>
                    )}

                    {m.actions && m.actions.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {m.actions.map((act) => (
                          <Button
                            key={act.id}
                            variant={act.applied ? 'secondary' : 'primary'}
                            size="sm"
                            disabled={act.applied}
                            title={act.description}
                            onClick={() => onApplyAction(m.id, act)}
                          >
                            {act.applied ? (
                              <>
                                <Check size={13} weight="bold" aria-hidden="true" /> Applied
                              </>
                            ) : (
                              <>
                                <Lightning size={13} weight="fill" aria-hidden="true" /> {act.label}
                              </>
                            )}
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
              <span className="mt-1 px-1 text-[10px] font-mono text-ink-muted">
                {m.role === 'assistant'
                  ? m.engine === 'gemini'
                    ? 'Gemini API · Grounded'
                    : 'Deterministic Engine'
                  : 'You'}
              </span>
            </motion.div>
          ))}

          {isThinking && (
            <div className="flex items-start">
              <div className="rounded-lg border border-border-hairline bg-surface px-4 py-3 text-xs text-ink-muted font-mono">
                Querying balanced ledger &amp; computing opportunity cost…
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Prompt Chips + Input */}
        <div className="border-t border-border-hairline bg-surface p-3 sm:p-4 space-y-2.5 shrink-0">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_COACH_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => submitPrompt(p)}
                className="shrink-0 rounded-full border border-border-hairline bg-canvas px-3 py-1 text-[11px] font-medium text-ink-secondary hover:border-brand hover:text-brand hover:bg-brand-soft/50 transition-colors"
              >
                {p}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitPrompt(input);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='Ask in English or Hinglish, e.g. "Can I afford ₹950 sneakers?"'
              aria-label="Ask Hisaab Coach"
              className="flex-1 rounded-md border border-border-strong bg-canvas px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
            <Button type="submit" variant="primary" disabled={!input.trim() || isThinking}>
              <PaperPlaneTilt size={15} weight="bold" aria-hidden="true" />
              <span>Ask</span>
            </Button>
          </form>
        </div>
      </Card>

      {/* Side Live Affordability Checker */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-ink">
            Live Affordability Check
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Test an unplanned buy before scanning the UPI QR code.
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="afford-item" className="block text-xs font-medium text-ink-secondary mb-1">
              What are you thinking of buying?
            </label>
            <input
              id="afford-item"
              type="text"
              value={checkItem}
              onChange={(e) => setCheckItem(e.target.value)}
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="afford-amount" className="block text-xs font-medium text-ink-secondary mb-1">
              Price (₹)
            </label>
            <input
              id="afford-amount"
              type="number"
              min={1}
              value={checkAmount}
              onChange={(e) => setCheckAmount(e.target.value)}
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 font-mono text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none tabular-nums"
            />
          </div>
        </div>

        <div
          className={`rounded-lg border p-4 space-y-3 ${
            verdict.verdict === 'safe'
              ? 'border-[#BDDCCA] bg-brand-soft/60'
              : verdict.verdict === 'caution'
                ? 'border-[#ECC58A] bg-caution-soft/60'
                : 'border-[#F5C5C1] bg-danger-soft'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-ink">{verdict.headline}</span>
            <Badge
              tone={
                verdict.verdict === 'safe'
                  ? 'brand'
                  : verdict.verdict === 'caution'
                    ? 'caution'
                    : 'danger'
              }
            >
              {verdict.verdict.toUpperCase()}
            </Badge>
          </div>
          <p className="text-xs text-ink-secondary leading-relaxed">{verdict.reasons.join(' ')}</p>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-black/10 text-xs">
            <div>
              <span className="text-ink-muted block text-[10.5px]">Runway impact</span>
              <span className="font-mono font-semibold text-ink tabular-nums">
                {verdict.remainingDaysRunwayBefore}d → {verdict.remainingDaysRunwayAfter}d
              </span>
            </div>
            <div>
              <span className="text-ink-muted block text-[10.5px]">#1 Goal delay</span>
              <span className="font-mono font-semibold text-ink tabular-nums">
                +{verdict.goalDelayDays} days
              </span>
            </div>
            <div>
              <span className="text-ink-muted block text-[10.5px]">Cash after</span>
              <span className="font-mono font-semibold text-ink tabular-nums">
                {formatINR(verdict.cashAfterPaise)}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block text-[10.5px]">% of allowance</span>
              <span className="font-mono font-semibold text-ink tabular-nums">
                {verdict.pctOfAllowance}%
              </span>
            </div>
          </div>
        </div>

        <Button
          variant="primary"
          className="w-full"
          disabled={numericCheckAmt <= 0 || !primaryGoal}
          onClick={() =>
            onAddToVault(
              checkItem.trim() || 'Impulse Item',
              rupeesToPaise(numericCheckAmt),
              `Affordability check verdict: ${verdict.verdict.toUpperCase()} (${verdict.goalDelayDays}d goal delay)`,
            )
          }
        >
          <LockKey size={15} weight="fill" aria-hidden="true" />
          <span>Lock in 24h Cooling-Off Vault</span>
        </Button>
      </Card>
    </div>
  );
}
