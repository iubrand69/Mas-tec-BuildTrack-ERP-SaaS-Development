'use client';

import React, { useEffect, useState } from 'react';
import { History, RotateCcw, Scale } from 'lucide-react';
import { apiFetch, formatDate, formatINR } from '@/lib/api';

interface TrialBalanceRow {
  accountId: string;
  code: string;
  name: string;
  type: string;
  debit: number;
  credit: number;
  netBalance: number;
}

interface JournalRow {
  id: string;
  entryNumber: string;
  entryDate: string;
  sourceType: string;
  narration: string;
  status: string;
  totalDebit: string;
  totalCredit: string;
  project?: { code: string; name: string } | null;
  site?: { code: string; name: string } | null;
  lines: Array<{
    id: string;
    debit: string;
    credit: string;
    account: { code: string; name: string };
  }>;
}

interface AuditRow {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  createdAt: string;
  actorUser?: { fullName: string; email: string } | null;
}

export default function AccountingPage() {
  const [tab, setTab] = useState<'journals' | 'trial-balance' | 'audit'>('journals');
  const [journals, setJournals] = useState<JournalRow[]>([]);
  const [trial, setTrial] = useState<TrialBalanceRow[]>([]);
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    try {
      const [j, t, a] = await Promise.all([
        apiFetch<JournalRow[]>('/accounting/journals'),
        apiFetch<TrialBalanceRow[]>('/accounting/trial-balance'),
        apiFetch<AuditRow[]>('/company/audit-logs'),
      ]);
      setJournals(j);
      setTrial(t);
      setAudits(a);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load accounting data');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleReverse = async (journalId: string, entryNumber: string) => {
    setError(null);
    setMsg(null);
    try {
      await apiFetch(`/accounting/journals/${journalId}/reverse`, {
        method: 'POST',
        body: JSON.stringify({ reason: `Audit reversal of ${entryNumber}` }),
      });
      setMsg(`Posted compensating reversal entry for ${entryNumber} (original preserved immutably).`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reversal failed');
    }
  };

  const totalTrialDebit = trial.reduce((s, r) => s + r.debit, 0);
  const totalTrialCredit = trial.reduce((s, r) => s + r.credit, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Double-Entry Accounting & Immutable Audit</h1>
        <p className="text-sm text-slate-500">
          Every approved GRN, wage run, advance, payment, consumption, and wastage auto-posts balanced debits & credits.
        </p>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <div className="flex gap-2">
        <button
          onClick={() => setTab('journals')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${
            tab === 'journals' ? 'bg-slate-950 text-white' : 'border border-slate-200 bg-white text-slate-700'
          }`}
        >
          Journal Entries ({journals.length})
        </button>
        <button
          onClick={() => setTab('trial-balance')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${
            tab === 'trial-balance' ? 'bg-slate-950 text-white' : 'border border-slate-200 bg-white text-slate-700'
          }`}
        >
          Trial Balance
        </button>
        <button
          onClick={() => setTab('audit')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${
            tab === 'audit' ? 'bg-slate-950 text-white' : 'border border-slate-200 bg-white text-slate-700'
          }`}
        >
          Audit History ({audits.length})
        </button>
      </div>

      {tab === 'journals' && (
        <div className="space-y-4">
          {journals.map((j) => (
            <div key={j.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-900">{j.entryNumber}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                      {j.sourceType}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-semibold ${
                        j.status === 'POSTED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {j.status}
                    </span>
                  </div>
                  <div className="mt-1 text-sm text-slate-700">{j.narration}</div>
                  <div className="text-xs text-slate-500">
                    Date: {formatDate(j.entryDate)}
                    {j.project ? ` • Project: ${j.project.code}` : ''}
                    {j.site ? ` • Site: ${j.site.code}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right text-xs">
                    <div className="text-slate-500">Balanced Total</div>
                    <div className="text-sm font-bold text-slate-900">{formatINR(j.totalDebit)}</div>
                  </div>
                  {j.status === 'POSTED' && (
                    <button
                      onClick={() => handleReverse(j.id, j.entryNumber)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Reverse
                    </button>
                  )}
                </div>
              </div>
              <table className="mt-3 w-full text-left text-xs">
                <thead className="text-slate-500">
                  <tr>
                    <th className="py-1">Account</th>
                    <th className="py-1 text-right">Debit</th>
                    <th className="py-1 text-right">Credit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {j.lines.map((l) => (
                    <tr key={l.id}>
                      <td className="py-1.5 font-medium text-slate-800">
                        <span className="font-mono text-slate-500">{l.account.code}</span> {l.account.name}
                      </td>
                      <td className="py-1.5 text-right">{Number(l.debit) > 0 ? formatINR(l.debit) : '—'}</td>
                      <td className="py-1.5 text-right">{Number(l.credit) > 0 ? formatINR(l.credit) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {tab === 'trial-balance' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2 font-bold text-slate-900">
            <Scale className="h-4 w-4 text-amber-600" />
            Trial Balance (INR)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Account Name</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3 text-right">Debit</th>
                  <th className="py-2 text-right">Credit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trial.map((r) => (
                  <tr key={r.accountId}>
                    <td className="py-2 pr-3 font-mono text-xs font-bold">{r.code}</td>
                    <td className="py-2 pr-3 font-medium text-slate-800">{r.name}</td>
                    <td className="py-2 pr-3 text-xs text-slate-500">{r.type}</td>
                    <td className="py-2 pr-3 text-right">{formatINR(r.debit)}</td>
                    <td className="py-2 text-right">{formatINR(r.credit)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-slate-300 font-bold">
                <tr>
                  <td colSpan={3} className="py-2.5 text-right text-slate-700">
                    Totals (Balanced):
                  </td>
                  <td className="py-2.5 text-right">{formatINR(totalTrialDebit)}</td>
                  <td className="py-2.5 text-right">{formatINR(totalTrialCredit)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2 font-bold text-slate-900">
            <History className="h-4 w-4 text-amber-600" />
            Immutable Audit Trail
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 pr-3">Entity</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {audits.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 pr-3 font-mono text-slate-500">{a.createdAt.replace('T', ' ').slice(0, 19)}</td>
                    <td className="py-2 pr-3 font-semibold text-slate-800">{a.entityType}</td>
                    <td className="py-2 pr-3">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                        {a.action}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-slate-600">
                      {a.actorUser ? `${a.actorUser.fullName} (${a.actorUser.email})` : 'System'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
