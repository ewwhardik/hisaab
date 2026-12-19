import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle,
  DownloadSimple,
  MagnifyingGlass,
  Plus,
  Printer,
  ShieldCheck,
  Trash,
  UploadSimple,
} from '@phosphor-icons/react';
import type {
  CategoryId,
  FinancialStatements,
  JournalEntry,
  Transaction,
  TrialBalanceReport,
} from '../engine/types';
import { formatDateWithYear, formatINR } from '../engine/format';
import { CATEGORY_MAP, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../engine/ledger';
import {
  materializeDraft,
  parseBankSmsBatch,
  parseCsvStatement,
  type ParsedDraft,
} from '../engine/nlpParser';
import { exportJournalCsv, exportTransactionsCsv } from '../engine/storage';
import { triggerFileDownload } from '../engine/reminders';
import { Badge, Button, Card, SectionHeader } from './ui/Primitives';
import { SPRING_SNAPPY } from './ui/MotionPrimitives';

type SubTab = 'transactions' | 'journal' | 'trial' | 'import';

const SAMPLE_SMS_BATCH = `Rs. 45.00 debited from a/c **4192 via UPI to SHARMA CHAI on 19-12-26 at 16:45.
Sent Rs. 210.00 from Kotak Bank AC X4192 to ZOMATO on 18/12/2026 at 22:35.
Rs. 149.00 auto-debited via UPI Autopay to SPOTIFY INDIA on 15-12-26.
INR 500.00 credited to a/c XX4192 by UPI/MATHS TUITION on 17-12-2026.`;

const SAMPLE_CSV = `Date,Description,Debit,Credit,Mode
2026-12-19,Momos Corner Evening,70,,UPI
2026-12-18,Xerox & Notes Hub,45,,Cash
2026-12-16,Zepto Midnight Snacks,165,,UPI
2026-12-14,Cashback Reward,,85,UPI`;

export function LedgerView({
  transactions,
  journalEntries,
  trialBalance,
  statements,
  existingFingerprints,
  initialSubTab = 'transactions',
  onAddTransactions,
  onDeleteTransaction,
  onOpenQuickAdd,
}: {
  transactions: Transaction[];
  journalEntries: JournalEntry[];
  trialBalance: TrialBalanceReport;
  statements: FinancialStatements;
  existingFingerprints: Set<string>;
  initialSubTab?: SubTab;
  onAddTransactions: (txs: Transaction[], message: string) => void;
  onDeleteTransaction: (txId: string) => void;
  onOpenQuickAdd: () => void;
}) {
  const [subTab, setSubTab] = useState<SubTab>(initialSubTab);
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'expense' | 'income' | 'goal_transfer'>('all');
  const [catFilter, setCatFilter] = useState<'all' | CategoryId>('all');

  // Importer state
  const [importMode, setImportMode] = useState<'sms' | 'csv'>('sms');
  const [importText, setImportText] = useState(SAMPLE_SMS_BATCH);
  const [drafts, setDrafts] = useState<ParsedDraft[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...transactions]
      .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`))
      .filter((t) => {
        if (kindFilter !== 'all' && t.kind !== kindFilter) return false;
        if (catFilter !== 'all' && t.category !== catFilter) return false;
        if (!q) return true;
        return (
          t.merchant.toLowerCase().includes(q) ||
          t.note.toLowerCase().includes(q) ||
          CATEGORY_MAP[t.category].label.toLowerCase().includes(q) ||
          t.rail.toLowerCase().includes(q)
        );
      });
  }, [transactions, search, kindFilter, catFilter]);

  const handleParseImport = () => {
    const nextDrafts =
      importMode === 'sms'
        ? parseBankSmsBatch(importText, existingFingerprints)
        : parseCsvStatement(importText, existingFingerprints).drafts;
    setDrafts(nextDrafts);
    setSelectedIds(new Set(nextDrafts.filter((d) => !d.isDuplicate).map((d) => d.id)));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      setImportMode('csv');
      setImportText(content);
      const parsed = parseCsvStatement(content, existingFingerprints).drafts;
      setDrafts(parsed);
      setSelectedIds(new Set(parsed.filter((d) => !d.isDuplicate).map((d) => d.id)));
    };
    reader.readAsText(file);
  };

  const handleCommitDrafts = () => {
    const chosen = drafts.filter((d) => selectedIds.has(d.id));
    if (chosen.length === 0) return;
    const txs = chosen.map((d) =>
      materializeDraft(d, importMode === 'sms' ? 'sms_import' : 'csv_import'),
    );
    onAddTransactions(
      txs,
      `Imported ${txs.length} deduplicated ${importMode.toUpperCase()} transaction${txs.length === 1 ? '' : 's'}`,
    );
    setDrafts([]);
    setSelectedIds(new Set());
    setSubTab('transactions');
  };

  const updateDraftCategory = (id: string, category: CategoryId) => {
    setDrafts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, category, kind: CATEGORY_MAP[category].kind } : d)),
    );
  };

  const toggleDraft = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const accountingAssets = statements.cashAssetPaise + statements.goalReservePaise;
  const totalHistoricalIncome = transactions
    .filter((t) => t.kind === 'income')
    .reduce((s, t) => s + t.amountPaise, 0);
  const totalHistoricalExpense = transactions
    .filter((t) => t.kind === 'expense')
    .reduce((s, t) => s + t.amountPaise, 0);
  const accountingEquityPlusSurplus =
    statements.openingEquityPaise + (totalHistoricalIncome - totalHistoricalExpense);

  return (
    <div className="space-y-5">
      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Ledger sections"
          className="bezel-shell inline-flex flex-wrap rounded-full p-1 gap-0.5"
        >
          {(
            [
              { id: 'transactions', label: `Transactions (${transactions.length})` },
              { id: 'journal', label: `Journal Dr/Cr (${journalEntries.length})` },
              { id: 'trial', label: 'Trial Balance' },
              { id: 'import', label: 'Import SMS / CSV' },
            ] as const
          ).map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(t.id)}
                className={`relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active ? 'text-white' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="ledger-subtab-pill"
                    transition={SPRING_SNAPPY}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-brand shadow-[0_2px_8px_-2px_rgba(13,104,71,0.5)]"
                  />
                )}
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {subTab === 'journal' ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                triggerFileDownload('hisaab-journal.csv', exportJournalCsv(journalEntries), 'text/csv')
              }
            >
              <DownloadSimple size={14} aria-hidden="true" /> Export Journal CSV
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                triggerFileDownload(
                  'hisaab-transactions.csv',
                  exportTransactionsCsv(transactions),
                  'text/csv',
                )
              }
            >
              <DownloadSimple size={14} aria-hidden="true" /> Export CSV
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer size={14} aria-hidden="true" /> Print Sheet
          </Button>
        </div>
      </div>

      {/* TRANSACTIONS TAB */}
      {subTab === 'transactions' && (
        <Card padding="p-0" className="overflow-hidden">
          <div className="p-4 border-b border-border-hairline flex flex-col md:flex-row gap-2.5 md:items-center md:justify-between bg-surface">
            <div className="relative flex-1 max-w-md">
              <MagnifyingGlass
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search merchant, note, category, or UPI/Cash..."
                aria-label="Search transactions"
                className="w-full rounded-md border border-border-strong bg-canvas pl-9 pr-3 py-1.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Filter by transaction kind"
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value as typeof kindFilter)}
                className="rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-xs text-ink"
              >
                <option value="all">All types</option>
                <option value="expense">Expenses</option>
                <option value="income">Income</option>
                <option value="goal_transfer">Goal Transfers</option>
              </select>
              <select
                aria-label="Filter by category"
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as typeof catFilter)}
                className="rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-xs text-ink"
              >
                <option value="all">All categories</option>
                {[...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES, 'goal_transfer' as CategoryId].map((cid) => (
                  <option key={cid} value={cid}>
                    {CATEGORY_MAP[cid].label}
                  </option>
                ))}
              </select>
              <Button variant="primary" size="sm" onClick={onOpenQuickAdd}>
                <Plus size={14} weight="bold" aria-hidden="true" /> Add Entry
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-border-hairline bg-canvas text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                  <th className="py-2.5 px-4">Date &amp; Time</th>
                  <th className="py-2.5 px-4">Merchant / Narration</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Nature</th>
                  <th className="py-2.5 px-4">Rail</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-3 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {filteredTx.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-ink-muted">
                      No matching entries. Try clearing filters or importing SMS alerts.
                    </td>
                  </tr>
                ) : (
                  filteredTx.slice(0, 100).map((tx) => {
                    const meta = CATEGORY_MAP[tx.category];
                    return (
                      <tr key={tx.id} className="hover:bg-subtle/60 transition-colors">
                        <td className="py-2.5 px-4 font-mono text-xs text-ink-secondary whitespace-nowrap tabular-nums">
                          {formatDateWithYear(tx.date)}{' '}
                          <span className="text-ink-muted">{tx.time}</span>
                        </td>
                        <td className="py-2.5 px-4 min-w-[200px]">
                          <p className="font-medium text-ink">{tx.merchant}</p>
                          <p className="text-xs text-ink-muted truncate max-w-[320px]">{tx.note}</p>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <Badge tone="neutral">{meta.shortLabel}</Badge>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span className="text-xs capitalize text-ink-secondary">{tx.nature}</span>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span className="font-mono text-[11px] text-ink-muted">{tx.rail}</span>
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono text-sm font-semibold whitespace-nowrap tabular-nums ${
                            tx.kind === 'income'
                              ? 'text-brand'
                              : tx.kind === 'goal_transfer'
                                ? 'text-ink'
                                : 'text-danger'
                          }`}
                        >
                          {tx.kind === 'income' ? '+' : tx.kind === 'goal_transfer' ? '→ ' : '-'}
                          {formatINR(tx.amountPaise, true)}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx.id)}
                            aria-label={`Delete ${tx.merchant}`}
                            className="rounded p-1 text-ink-muted hover:bg-danger-soft hover:text-danger"
                          >
                            <Trash size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {filteredTx.length > 100 && (
            <div className="px-4 py-2.5 border-t border-border-hairline bg-canvas text-xs text-ink-muted">
              Showing latest 100 of {filteredTx.length} matching transactions. Export CSV for full history.
            </div>
          )}
        </Card>
      )}

      {/* JOURNAL (DR/CR) TAB */}
      {subTab === 'journal' && (
        <Card padding="p-0" className="overflow-hidden">
          <div className="p-4 border-b border-border-hairline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-surface">
            <div>
              <h2 className="text-sm font-semibold text-ink">Double-Entry Journal Book</h2>
              <p className="text-xs text-ink-muted">
                Every entry applies Class 11 Golden Rules (Real / Nominal / Personal accounts).
              </p>
            </div>
            <Badge tone="brand">
              <ShieldCheck size={13} weight="fill" aria-hidden="true" />
              All {journalEntries.length} entries balanced
            </Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-border-hairline bg-canvas text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                  <th className="py-2.5 px-4">Entry / Date</th>
                  <th className="py-2.5 px-4">Particulars (Dr / Cr)</th>
                  <th className="py-2.5 px-4">A/c Code &amp; Class</th>
                  <th className="py-2.5 px-4 text-right">Debit (₹)</th>
                  <th className="py-2.5 px-4 text-right">Credit (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {[...journalEntries]
                  .reverse()
                  .slice(0, 60)
                  .map((entry) => (
                    <tr key={entry.entryId} className="align-top hover:bg-subtle/40">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-block rounded bg-subtle px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-ink">
                          {entry.entryId}
                        </span>
                        <p className="mt-1 font-mono text-[11px] text-ink-muted tabular-nums">
                          {formatDateWithYear(entry.date)}
                        </p>
                      </td>
                      <td className="py-3 px-4 min-w-[260px]">
                        <p className="text-xs font-medium text-ink">
                          {entry.lines[0].accountName} <span className="text-brand font-mono">Dr.</span>
                        </p>
                        <p className="mt-0.5 pl-4 text-xs text-ink-secondary">
                          To {entry.lines[1].accountName}
                        </p>
                        <p className="mt-1 text-[11px] italic text-ink-muted">({entry.narration})</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs font-mono text-ink-muted">
                        <p>
                          {entry.lines[0].accountCode} · {entry.lines[0].traditionalClass}
                        </p>
                        <p className="mt-0.5">
                          {entry.lines[1].accountCode} · {entry.lines[1].traditionalClass}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        <p className="font-semibold text-ink">{formatINR(entry.lines[0].debitPaise, true)}</p>
                        <p className="mt-0.5 text-ink-muted">—</p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        <p className="text-ink-muted">—</p>
                        <p className="mt-0.5 font-semibold text-ink">{formatINR(entry.lines[1].creditPaise, true)}</p>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {journalEntries.length > 60 && (
            <div className="px-4 py-2.5 border-t border-border-hairline bg-canvas text-xs text-ink-muted">
              Showing most recent 60 of {journalEntries.length} journal entries. Export Journal CSV for full audit trail.
            </div>
          )}
        </Card>
      )}

      {/* TRIAL BALANCE TAB */}
      {subTab === 'trial' && (
        <div className="space-y-4">
          <Card className={trialBalance.isBalanced ? 'border-[#BDDCCA] bg-brand-soft/60' : 'border-[#F5C5C1] bg-danger-soft'}>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle size={22} weight="fill" className={trialBalance.isBalanced ? 'text-brand mt-0.5' : 'text-danger mt-0.5'} aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-ink">
                    {trialBalance.isBalanced
                      ? 'Trial Balance Verified — Zero Rounding Drift'
                      : 'Trial Balance Discrepancy Detected'}
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    All calculations use integer paise storage. Accounting Equation:{' '}
                    <span className="font-mono font-medium text-ink">
                      Assets ({formatINR(accountingAssets, true)}) = Opening Capital + Net Surplus ({formatINR(accountingEquityPlusSurplus, true)})
                    </span>
                  </p>
                </div>
              </div>
              <Badge tone={trialBalance.isBalanced ? 'brand' : 'danger'}>
                Diff: {formatINR(trialBalance.differencePaise, true)}
              </Badge>
            </div>
          </Card>

          <Card padding="p-0" className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border-hairline bg-canvas text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                    <th className="py-2.5 px-4">Code</th>
                    <th className="py-2.5 px-4">Account Name</th>
                    <th className="py-2.5 px-4">Type / Class</th>
                    <th className="py-2.5 px-4 text-right">Debit Balance (Dr)</th>
                    <th className="py-2.5 px-4 text-right">Credit Balance (Cr)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline">
                  {trialBalance.rows.map((row) => (
                    <tr key={row.accountCode} className="hover:bg-subtle/40">
                      <td className="py-2.5 px-4 font-mono text-xs text-ink-muted">{row.accountCode}</td>
                      <td className="py-2.5 px-4 font-medium text-ink">{row.accountName}</td>
                      <td className="py-2.5 px-4 text-xs text-ink-secondary capitalize">
                        {row.accountType} · {row.traditionalClass}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs font-medium text-ink tabular-nums">
                        {row.debitPaise > 0 ? formatINR(row.debitPaise, true) : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs font-medium text-ink tabular-nums">
                        {row.creditPaise > 0 ? formatINR(row.creditPaise, true) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-ink bg-subtle font-mono text-sm font-bold text-ink">
                    <td colSpan={3} className="py-3 px-4 font-sans text-xs uppercase tracking-wider">
                      Grand Total ({trialBalance.entryCount} Journal Entries)
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      {formatINR(trialBalance.totalDebitPaise, true)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      {formatINR(trialBalance.totalCreditPaise, true)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* IMPORT SMS / CSV TAB */}
      {subTab === 'import' && (
        <div className="space-y-4">
          <Card className="space-y-4">
            <SectionHeader
              title="Import UPI / Bank SMS Alerts or Statement CSV"
              description="Everything parses locally in your browser. Overlapping imports are flagged automatically using deterministic FNV-1a double-hash fingerprints."
              action={
                <div className="inline-flex rounded-md border border-border-hairline bg-canvas p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setImportMode('sms');
                      setImportText(SAMPLE_SMS_BATCH);
                      setDrafts([]);
                    }}
                    className={`rounded px-2.5 py-1 text-xs font-medium ${importMode === 'sms' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'}`}
                  >
                    SMS Paste
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImportMode('csv');
                      setImportText(SAMPLE_CSV);
                      setDrafts([]);
                    }}
                    className={`rounded px-2.5 py-1 text-xs font-medium ${importMode === 'csv' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'}`}
                  >
                    CSV Statement
                  </button>
                </div>
              }
            />

            <div>
              <label htmlFor="import-textarea" className="block text-xs font-medium text-ink-secondary mb-1.5">
                {importMode === 'sms'
                  ? 'Paste one or more Indian bank/UPI alert messages'
                  : 'Paste CSV rows or upload a .csv file'}
              </label>
              <textarea
                id="import-textarea"
                rows={5}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 font-mono text-xs text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="primary" size="sm" onClick={handleParseImport}>
                  Preview &amp; Deduplicate
                </Button>
                <label className="inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-subtle cursor-pointer">
                  <UploadSimple size={14} aria-hidden="true" />
                  <span>Upload .csv file</span>
                  <input type="file" accept=".csv,text/csv" onChange={handleFileUpload} className="sr-only" />
                </label>
              </div>
              <span className="text-[11px] text-ink-muted">100% client-side — zero server uploads</span>
            </div>
          </Card>

          {drafts.length > 0 && (
            <Card padding="p-0" className="overflow-hidden">
              <div className="p-4 border-b border-border-hairline flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-ink">
                    Parsed Preview ({drafts.length} found · {drafts.filter((d) => d.isDuplicate).length} duplicate)
                  </h3>
                  <p className="text-xs text-ink-muted">Review categories before posting to the ledger.</p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={selectedIds.size === 0}
                  onClick={handleCommitDrafts}
                >
                  Import Selected ({selectedIds.size})
                </Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border-hairline bg-canvas uppercase tracking-wide text-ink-muted">
                      <th className="py-2 px-3 w-10">Pick</th>
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Merchant</th>
                      <th className="py-2 px-3">Category</th>
                      <th className="py-2 px-3">Rail</th>
                      <th className="py-2 px-3 text-right">Amount</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-hairline">
                    {drafts.map((d) => (
                      <tr key={d.id} className={d.isDuplicate ? 'bg-caution-soft/30' : ''}>
                        <td className="py-2 px-3">
                          <input
                            type="checkbox"
                            checked={selectedIds.has(d.id)}
                            onChange={() => toggleDraft(d.id)}
                            aria-label={`Select ${d.merchant}`}
                            className="h-4 w-4 accent-brand"
                          />
                        </td>
                        <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">{d.date}</td>
                        <td className="py-2 px-3 font-medium text-ink">{d.merchant}</td>
                        <td className="py-2 px-3">
                          <select
                            value={d.category}
                            onChange={(e) => updateDraftCategory(d.id, e.target.value as CategoryId)}
                            className="rounded border border-border-strong bg-surface px-2 py-1 text-xs"
                          >
                            {[...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map((cid) => (
                              <option key={cid} value={cid}>
                                {CATEGORY_MAP[cid].shortLabel}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-3 font-mono text-ink-muted">{d.rail}</td>
                        <td className={`py-2 px-3 text-right font-mono font-semibold tabular-nums ${d.kind === 'income' ? 'text-brand' : 'text-danger'}`}>
                          {d.kind === 'income' ? '+' : '-'}{formatINR(d.amountPaise, true)}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          {d.isDuplicate ? (
                            <Badge tone="caution">Duplicate skipped</Badge>
                          ) : (
                            <Badge tone="brand">Ready ({Math.round(d.confidence * 100)}%)</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
