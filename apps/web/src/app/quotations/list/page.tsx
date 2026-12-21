'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Download, Pencil, Plus, Search } from 'lucide-react';
import { apiFetch, formatDate, formatINR } from '@/lib/api';
import { downloadQuotationPdf } from '@/components/QuotationPrintModal';

function QuotationsListInner() {
  const params = useSearchParams();
  const initialStatus = params.get('status') || '';
  const initialRevised = params.get('revised') === 'true';

  const [rows, setRows] = useState<any[]>([]);
  const [status, setStatus] = useState(initialStatus);
  const [division, setDivision] = useState('');
  const [revisedOnly, setRevisedOnly] = useState(initialRevised);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setStatus(params.get('status') || '');
    setRevisedOnly(params.get('revised') === 'true');
  }, [params]);

  const load = async () => {
    setError(null);
    const qs = new URLSearchParams();
    if (status) qs.set('status', status);
    if (division) qs.set('division', division);
    if (revisedOnly) qs.set('revisedOnly', 'true');
    if (search.trim()) qs.set('search', search.trim());
    try {
      const data = await apiFetch<any[]>(`/quotations?${qs.toString()}`);
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load quotations');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, division, revisedOnly]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {revisedOnly
              ? 'Revised Quotations'
              : status
                ? `${status.replace('_', ' ')} Quotations`
                : 'All Estimates & Quotations'}
          </h1>
          <p className="text-sm text-slate-500">
            Filter across business divisions, lifecycle statuses, versions & customer approvals.
          </p>
        </div>
        <Link
          href="/quotations/new?mode=QUOTATION"
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> Create New Quotation
        </Link>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm text-xs">
        <div className="flex items-center gap-1.5 rounded border border-slate-300 px-2.5 py-1.5 flex-1 min-w-[200px]">
          <Search className="h-3.5 w-3.5 text-slate-400" />
          <input
            placeholder="Search by Quotation #, Customer Name, Project, Subject..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            className="w-full outline-none"
          />
        </div>
        <select
          value={division}
          onChange={(e) => setDivision(e.target.value)}
          className="rounded border border-slate-300 px-2.5 py-1.5"
        >
          <option value="">All Divisions</option>
          <option value="HANDYMAN">Handyman Services</option>
          <option value="NEW_CONSTRUCTION">New Construction</option>
          <option value="RENOVATION">Renovation Services</option>
        </select>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setRevisedOnly(false);
          }}
          className="rounded border border-slate-300 px-2.5 py-1.5"
        >
          <option value="">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PENDING_REVIEW">Pending Review</option>
          <option value="APPROVED_INTERNALLY">Approved Internally</option>
          <option value="SENT">Sent</option>
          <option value="VIEWED">Viewed</option>
          <option value="UNDER_NEGOTIATION">Under Negotiation</option>
          <option value="ACCEPTED">Approved / Accepted</option>
          <option value="REJECTED">Rejected</option>
          <option value="EXPIRED">Expired</option>
          <option value="REVISED">Revised</option>
        </select>
        <button
          type="button"
          onClick={load}
          className="rounded bg-slate-950 px-3 py-1.5 font-semibold text-white"
        >
          Apply
        </button>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 uppercase text-slate-500">
            <tr>
              <th className="py-2 pr-3">Quote #</th>
              <th className="py-2 pr-3">Date</th>
              <th className="py-2 pr-3">Division</th>
              <th className="py-2 pr-3">Customer</th>
              <th className="py-2 pr-3">Project / Subject</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3 text-right">Grand Total</th>
              <th className="py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((q) => (
              <tr key={q.id}>
                <td className="py-2.5 pr-3 font-mono font-bold text-slate-900">
                  {q.quotationNumber}{' '}
                  <span className="text-[10px] text-slate-500">V{q.versionNumber}</span>
                </td>
                <td className="py-2.5 pr-3">{formatDate(q.quotationDate)}</td>
                <td className="py-2.5 pr-3">{String(q.division).replace('_', ' ')}</td>
                <td className="py-2.5 pr-3 font-semibold">{q.customer?.name}</td>
                <td className="py-2.5 pr-3">{q.projectName}</td>
                <td className="py-2.5 pr-3">
                  <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    {q.status}
                  </span>
                </td>
                <td className="py-2.5 pr-3 text-right font-bold">{formatINR(q.grandTotal)}</td>
                <td className="py-2.5 text-right">
                  <div className="inline-flex gap-1.5">
                    <Link
                      href={`/quotations/${q.id}`}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50"
                    >
                      <Pencil className="h-3 w-3" /> {q.status === 'ACCEPTED' ? 'Edit / Revise' : 'Edit'}
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        downloadQuotationPdf(
                          q.id,
                          `${q.quotationNumber}-V${q.versionNumber}.pdf`,
                          q.pricingFormat,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded bg-amber-500 px-2 py-1 font-semibold text-slate-950"
                    >
                      <Download className="h-3 w-3" /> PDF
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="py-6 text-center text-slate-500">
                  No quotations match the selected filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function QuotationsListPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading quotations...</div>}>
      <QuotationsListInner />
    </Suspense>
  );
}
