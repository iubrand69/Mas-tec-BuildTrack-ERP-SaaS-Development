'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  IndianRupee,
  Pencil,
  Plus,
  Send,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { apiFetch, formatDate, formatINR } from '@/lib/api';

export default function QuotationsDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch('/quotations/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load quotation dashboard'));
  }, []);

  if (error) {
    return <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>;
  }
  if (!data) {
    return <div className="p-6 text-sm text-slate-600">Loading Estimation & Quotations Dashboard...</div>;
  }

  const s = data.stats;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Estimation & Quotations Dashboard</h1>
          <p className="text-sm text-slate-500">
            Unified quotations pipeline for Handyman Services, New Construction & Renovation Projects.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/quotations/new?mode=ESTIMATE"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50"
          >
            <FilePlus2 className="h-4 w-4 text-amber-600" /> Create New Estimate
          </Link>
          <Link
            href="/quotations/new?mode=QUOTATION"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" /> Create New Quotation
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            Total Quotations <FileText className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">{s.totalQuotations}</div>
          <div className="mt-1 text-xs text-slate-500">Draft: {s.draftCount} • Revised: {s.revisedCount}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            Sent / Pending Approval <Send className="h-4 w-4 text-blue-500" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-blue-700">{s.pendingCustomerApprovalCount}</div>
          <div className="mt-1 text-xs text-slate-500">Sent: {s.sentCount}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            Approved / Rejected <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">{s.approvedCount}</div>
          <div className="mt-1 flex items-center gap-2 text-xs text-red-600">
            <XCircle className="h-3.5 w-3.5" /> Rejected: {s.rejectedCount} • Expired: {s.expiredCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            Total Quoted Value <IndianRupee className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1 text-xl font-extrabold text-slate-900">{formatINR(s.totalQuotedValue)}</div>
          <div className="mt-1 text-xs text-emerald-700 font-semibold">
            Approved: {formatINR(s.totalApprovedValue)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            Conversion Rate <TrendingUp className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-indigo-700">{s.conversionRate}%</div>
          <div className="mt-1 text-xs text-slate-500">Accepted vs Sent/Decided</div>
        </div>
      </div>

      {/* Division Breakdown + Monthly Performance */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-bold text-slate-900">Performance by Business Division</h2>
          <div className="space-y-3">
            {(data.byDivision || []).map((d: any) => (
              <div key={d.division} className="flex items-center justify-between rounded-lg bg-slate-50 p-3 text-xs">
                <div>
                  <div className="font-bold text-slate-900">{String(d.division).replace('_', ' ')}</div>
                  <div className="text-slate-500">{d.count} quotation(s)</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-slate-900">{formatINR(d.quotedValue)}</div>
                  <div className="text-emerald-700 font-semibold">Approved: {formatINR(d.approvedValue)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-bold text-slate-900">Monthly Quotation Performance</h2>
          {(data.monthlyPerformance || []).length === 0 ? (
            <p className="text-xs text-slate-500">No monthly quotation data yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="py-2">Month</th>
                  <th className="py-2 text-right">Count</th>
                  <th className="py-2 text-right">Quoted Value</th>
                  <th className="py-2 text-right">Approved Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.monthlyPerformance.map((m: any) => (
                  <tr key={m.month}>
                    <td className="py-2 font-semibold">{m.month}</td>
                    <td className="py-2 text-right">{m.count} ({m.approvedCount} won)</td>
                    <td className="py-2 text-right">{formatINR(m.quotedValue)}</td>
                    <td className="py-2 text-right font-bold text-emerald-700">{formatINR(m.approvedValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Recent Quotations & Pending Follow-ups */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Recent Estimates & Quotations</h2>
            <Link href="/quotations/list" className="text-xs font-semibold text-amber-700 hover:underline">
              View All
            </Link>
          </div>
          <div className="space-y-2 text-xs">
            {(data.recentQuotations || []).map((q: any) => (
              <Link
                key={q.id}
                href={`/quotations/${q.id}`}
                className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 hover:bg-slate-50"
              >
                <div>
                  <div className="font-bold text-slate-900">
                    {q.quotationNumber} (V{q.versionNumber}) — {q.projectName}
                  </div>
                  <div className="text-slate-500">
                    {q.customer?.name} • {String(q.division).replace('_', ' ')} • {formatDate(q.quotationDate)}
                  </div>
                </div>
                <div className="flex items-center gap-3 text-right">
                  <div>
                    <div className="font-bold text-slate-900">{formatINR(q.grandTotal)}</div>
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                      {q.status}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800">
                    <Pencil className="h-3 w-3" /> {q.status === 'ACCEPTED' ? 'Edit / Revise' : 'Edit'}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Clock className="h-4 w-4 text-amber-600" /> Customer Follow-ups Pending
            </h2>
            <Link href="/quotations/followups" className="text-xs font-semibold text-amber-700 hover:underline">
              Manage Follow-ups
            </Link>
          </div>
          <div className="space-y-2 text-xs">
            {(data.followUpsDue || []).map((f: any) => (
              <Link
                key={f.id}
                href={`/quotations/${f.id}`}
                className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 hover:bg-slate-50"
              >
                <div>
                  <div className="font-bold text-slate-900">
                    {f.quotationNumber} — {f.customer?.name}
                  </div>
                  <div className="text-slate-500">
                    {f.followUpNotes || 'Awaiting customer response'} • Follow-up: {formatDate(f.followUpDate)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="font-bold text-slate-900">{formatINR(f.grandTotal)}</div>
                  <span className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800">
                    <Pencil className="h-3 w-3" /> Edit
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
