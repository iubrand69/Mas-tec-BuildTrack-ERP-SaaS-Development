'use client';

import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiFetch, formatDate, formatINR } from '@/lib/api';

export default function QuotationReportsPage() {
  const [dash, setDash] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([apiFetch<any>('/quotations/dashboard'), apiFetch<any[]>('/quotations')]).then(
      ([d, list]) => {
        setDash(d);
        setRows(list);
      },
    );
  }, []);

  const exportCsv = () => {
    const header = ['QuotationNumber', 'Version', 'Date', 'Division', 'Customer', 'Project', 'Status', 'GrandTotal'];
    const lines = [
      header.join(','),
      ...rows.map((r) =>
        [
          r.quotationNumber,
          r.versionNumber,
          formatDate(r.quotationDate),
          r.division,
          `"${(r.customer?.name || '').replace(/"/g, '""')}"`,
          `"${(r.projectName || '').replace(/"/g, '""')}"`,
          r.status,
          Number(r.grandTotal),
        ].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mastec-quotations-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!dash) return <div className="p-6 text-sm text-slate-600">Loading reports...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quotation Analytics & Reports</h1>
          <p className="text-sm text-slate-500">
            Conversion funnel, monthly quotation revenue, and division-wise win rate.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white"
        >
          <Download className="h-4 w-4" /> Export CSV Report
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-4 text-xs">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-slate-500">Total Quoted Value</div>
          <div className="text-xl font-extrabold text-slate-900">{formatINR(dash.stats.totalQuotedValue)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-slate-500">Total Approved Value</div>
          <div className="text-xl font-extrabold text-emerald-700">{formatINR(dash.stats.totalApprovedValue)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-slate-500">Conversion Rate</div>
          <div className="text-xl font-extrabold text-indigo-700">{dash.stats.conversionRate}%</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-slate-500">Revised Quotations</div>
          <div className="text-xl font-extrabold text-amber-700">{dash.stats.revisedCount}</div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-slate-900">Monthly Performance Breakdown</h2>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 uppercase text-slate-500">
            <tr>
              <th className="py-2">Month</th>
              <th className="py-2 text-right">Total Count</th>
              <th className="py-2 text-right">Approved Count</th>
              <th className="py-2 text-right">Quoted Value</th>
              <th className="py-2 text-right">Approved Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(dash.monthlyPerformance || []).map((m: any) => (
              <tr key={m.month}>
                <td className="py-2 font-semibold">{m.month}</td>
                <td className="py-2 text-right">{m.count}</td>
                <td className="py-2 text-right">{m.approvedCount}</td>
                <td className="py-2 text-right">{formatINR(m.quotedValue)}</td>
                <td className="py-2 text-right font-bold text-emerald-700">{formatINR(m.approvedValue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
