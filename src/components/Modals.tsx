import { useState } from 'react';
import { DownloadSimple, UploadSimple } from '@phosphor-icons/react';
import type {
  CategoryId,
  PaymentRail,
  PersonaId,
  ProfileSettings,
  Transaction,
  TransactionKind,
} from '../engine/types';
import { PERSONA_LIST } from '../data/personas';
import { computeFingerprintSync, createId, rupeesToPaise, toISODate } from '../engine/format';
import { CATEGORY_MAP, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../engine/ledger';
import { Button, Modal } from './ui/Primitives';

export function QuickAddModal({
  open,
  defaultDateISO,
  onClose,
  onAddTransaction,
}: {
  open: boolean;
  defaultDateISO: string;
  onClose: () => void;
  onAddTransaction: (tx: Transaction) => void;
}) {
  const [kind, setKind] = useState<TransactionKind>('expense');
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [category, setCategory] = useState<CategoryId>('snacks_chai');
  const [rail, setRail] = useState<PaymentRail>('UPI');
  const [date, setDate] = useState(defaultDateISO || toISODate(new Date()));
  const [time, setTime] = useState(() => {
    const n = new Date();
    return `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`;
  });
  const [note, setNote] = useState('');

  const handleKindChange = (nextKind: TransactionKind) => {
    setKind(nextKind);
    if (nextKind === 'expense') setCategory('snacks_chai');
    else if (nextKind === 'income') setCategory('allowance');
    else setCategory('goal_transfer');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) return;
    const amountPaise = rupeesToPaise(num);
    const merch = merchant.trim() || CATEGORY_MAP[category].shortLabel;
    const tx: Transaction = {
      id: createId('tx'),
      fingerprint: computeFingerprintSync(date, time, amountPaise, merch, kind),
      date,
      time,
      amountPaise,
      kind,
      category,
      nature: CATEGORY_MAP[category].defaultNature,
      merchant: merch,
      note: note.trim() || `${CATEGORY_MAP[category].label} entry`,
      rail,
      source: 'manual',
    };
    onAddTransaction(tx);
    setAmount('');
    setMerchant('');
    setNote('');
    onClose();
  };

  const availableCategories =
    kind === 'expense'
      ? EXPENSE_CATEGORIES
      : kind === 'income'
        ? INCOME_CATEGORIES
        : (['goal_transfer'] as CategoryId[]);

  return (
    <Modal
      open={open}
      title="Log Ledger Transaction"
      subtitle="Posts a balanced Double-Entry Journal record (Dr = Cr) automatically."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-3 gap-1.5 rounded-md border border-border-hairline bg-canvas p-1">
          {(
            [
              { id: 'expense', label: 'Expense' },
              { id: 'income', label: 'Income' },
              { id: 'goal_transfer', label: 'Goal Save' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleKindChange(opt.id)}
              className={`rounded py-1.5 text-xs font-medium transition-colors ${
                kind === opt.id ? 'bg-brand text-white' : 'text-ink-secondary hover:bg-subtle'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="qa-amount" className="block text-xs font-medium text-ink-secondary mb-1">
              Amount (₹)
            </label>
            <input
              id="qa-amount"
              type="number"
              step="0.01"
              min="1"
              required
              autoFocus
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 45"
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 font-mono text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="qa-rail" className="block text-xs font-medium text-ink-secondary mb-1">
              Payment Rail
            </label>
            <select
              id="qa-rail"
              value={rail}
              onChange={(e) => setRail(e.target.value as PaymentRail)}
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink"
            >
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Autopay">Autopay Mandate</option>
              <option value="Card">Debit/Card</option>
              <option value="BankTransfer">Bank Transfer</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="qa-merchant" className="block text-xs font-medium text-ink-secondary mb-1">
              Merchant / Source
            </label>
            <input
              id="qa-merchant"
              type="text"
              required
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder="e.g. Sharma Tapri Chai"
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="qa-category" className="block text-xs font-medium text-ink-secondary mb-1">
              Account Category
            </label>
            <select
              id="qa-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as CategoryId)}
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink"
            >
              {availableCategories.map((cid) => (
                <option key={cid} value={cid}>
                  {CATEGORY_MAP[cid].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="qa-date" className="block text-xs font-medium text-ink-secondary mb-1">
              Date
            </label>
            <input
              id="qa-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 font-mono text-xs text-ink"
            />
          </div>
          <div>
            <label htmlFor="qa-time" className="block text-xs font-medium text-ink-secondary mb-1">
              Time (for Impulse Heatmap)
            </label>
            <input
              id="qa-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 font-mono text-xs text-ink"
            />
          </div>
        </div>

        <div>
          <label htmlFor="qa-note" className="block text-xs font-medium text-ink-secondary mb-1">
            Narration (optional)
          </label>
          <input
            id="qa-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Evening chai after accounts tuition"
            className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink"
          />
        </div>

        <div className="rounded-md border border-border-hairline bg-subtle px-3 py-2 text-[11px] font-mono text-ink-secondary">
          {kind === 'expense'
            ? `Dr ${CATEGORY_MAP[category].accountName} (${CATEGORY_MAP[category].accountCode}) / Cr ${rail === 'Cash' ? 'Cash in Hand (1002)' : 'UPI Bank (1001)'}`
            : kind === 'income'
              ? `Dr ${rail === 'Cash' ? 'Cash in Hand (1002)' : 'UPI Bank (1001)'} / Cr ${CATEGORY_MAP[category].accountName}`
              : `Dr Goal Reserve Fund (1201) / Cr ${rail === 'Cash' ? 'Cash in Hand (1002)' : 'UPI Bank (1001)'}`}
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">Post Balanced Entry</Button>
        </div>
      </form>
    </Modal>
  );
}

export function SettingsModal({
  open,
  profile,
  geminiKey,
  onClose,
  onUpdateProfile,
  onSaveGeminiKey,
  onSwitchPersona,
  onExportJson,
  onImportJson,
  onResetDemo,
}: {
  open: boolean;
  profile: ProfileSettings;
  geminiKey: string;
  onClose: () => void;
  onUpdateProfile: (patch: Partial<ProfileSettings>) => void;
  onSaveGeminiKey: (key: string) => void;
  onSwitchPersona: (personaId: PersonaId) => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => void;
  onResetDemo: () => void;
}) {
  const [keyDraft, setKeyDraft] = useState(geminiKey);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onImportJson(String(reader.result ?? ''));
    reader.readAsText(file);
  };

  return (
    <Modal
      open={open}
      title="Profile, AI Engine & Data Backup"
      subtitle="All personal ledger data remains strictly local in your browser."
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-6">
        {/* Switch Demo Persona */}
        <section className="space-y-2.5">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Switch Synthetic Student Persona (90-Day Dataset)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {PERSONA_LIST.map((p) => {
              const active = profile.personaId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSwitchPersona(p.id);
                    onClose();
                  }}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    active
                      ? 'border-brand bg-brand-soft/60'
                      : 'border-border-hairline bg-canvas hover:border-border-strong'
                  }`}
                >
                  <p className="text-xs font-semibold text-ink">{p.name}</p>
                  <p className="mt-0.5 font-mono text-[10.5px] text-brand">{p.subtitle}</p>
                  <p className="mt-1.5 text-[11px] text-ink-secondary leading-snug">{p.summary}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Editable Profile */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border-hairline">
          <div>
            <label htmlFor="set-name" className="block text-xs font-medium text-ink-secondary mb-1">
              Student Name
            </label>
            <input
              id="set-name"
              value={profile.studentName}
              onChange={(e) => onUpdateProfile({ studentName: e.target.value })}
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-1.5 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="set-allowance" className="block text-xs font-medium text-ink-secondary mb-1">
              Monthly Allowance (₹)
            </label>
            <input
              id="set-allowance"
              type="number"
              min={500}
              value={Math.round(profile.monthlyAllowancePaise / 100)}
              onChange={(e) =>
                onUpdateProfile({ monthlyAllowancePaise: rupeesToPaise(Math.max(0, Number(e.target.value) || 0)) })
              }
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-1.5 font-mono text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="set-sip" className="block text-xs font-medium text-ink-secondary mb-1">
              SIP Assumption (% p.a.)
            </label>
            <input
              id="set-sip"
              type="number"
              min={0}
              max={24}
              step={0.5}
              value={profile.annualSipReturnPct}
              onChange={(e) =>
                onUpdateProfile({
                  annualSipReturnPct: Math.min(24, Math.max(0, Number(e.target.value) || 12)),
                })
              }
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-1.5 font-mono text-sm text-ink"
            />
          </div>
        </section>

        {/* Hybrid AI Engine Config */}
        <section className="space-y-3 pt-2 border-t border-border-hairline">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Coach AI Engine Mode
              </h4>
              <p className="text-xs text-ink-secondary mt-0.5">
                Zero-key Deterministic Engine works offline; optionally connect a live Gemini API key (stored only in sessionStorage for this tab).
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onUpdateProfile({ aiMode: 'deterministic' })}
              className={`rounded-md border px-3 py-2 text-xs font-medium ${
                profile.aiMode === 'deterministic'
                  ? 'border-brand bg-brand-soft text-brand'
                  : 'border-border-hairline bg-canvas text-ink-secondary'
              }`}
            >
              Deterministic Engine (Default)
            </button>
            <button
              type="button"
              onClick={() => onUpdateProfile({ aiMode: 'gemini' })}
              className={`rounded-md border px-3 py-2 text-xs font-medium ${
                profile.aiMode === 'gemini'
                  ? 'border-brand bg-brand-soft text-brand'
                  : 'border-border-hairline bg-canvas text-ink-secondary'
              }`}
            >
              Live Gemini API (BYOK)
            </button>
          </div>
          {profile.aiMode === 'gemini' && (
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                placeholder="Paste Gemini API key (session-only, never uploaded)"
                aria-label="Gemini API key"
                className="flex-1 rounded-md border border-border-strong bg-canvas px-3 py-1.5 font-mono text-xs text-ink"
              />
              <Button
                variant="primary"
                size="sm"
                onClick={() => onSaveGeminiKey(keyDraft)}
              >
                Save Key
              </Button>
            </div>
          )}
        </section>

        {/* Backup & Reset */}
        <section className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border-hairline">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={onExportJson}>
              <DownloadSimple size={14} aria-hidden="true" /> Export JSON Backup
            </Button>
            <label className="inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-subtle cursor-pointer">
              <UploadSimple size={14} aria-hidden="true" />
              <span>Restore JSON</span>
              <input type="file" accept=".json,application/json" onChange={handleFile} className="sr-only" />
            </label>
          </div>
          <Button variant="danger" size="sm" onClick={() => { onResetDemo(); onClose(); }}>
            Reset Demo Data
          </Button>
        </section>
      </div>
    </Modal>
  );
}
