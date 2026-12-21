'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpDown,
  Download,
  ExternalLink,
  FileSpreadsheet,
  IndianRupee,
  Search,
} from 'lucide-react';
import { API_BASE, apiFetch, formatINR, getStoredToken } from '@/lib/api';

export default function CompanySiteFinancialsPage() {
  const [data, setData] = useState<any>(null);
  const [customers, setCustomers] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [managerId, setManagerId] = useState('');
  const [division, setDivision] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [sortBy, setSortBy] = useState<'quotation' | 'outstanding' | 'profit'>('quotation');

  const buildQueryString = () => {
    const qs = new URLSearchParams();
    if (search.trim()) qs.set('search', search.trim());
    if (status) qs.set('status', status);
    if (customerId) qs.set('customerId', customerId);
    if (managerId) qs.set('managerId', managerId);
    if (division) qs.set('division', division);
    if (fromDate) qs.set('fromDate', fromDate);
    if (sortBy) qs.set('sortBy', sortBy);
    return qs.toString();
  };

  const load = async () => {
    setError(null);
    try {
      const res = await apiFetch<any>(`/site-financials/company-overview?${buildQueryString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load company financial overview');
    }
  };

  useEffect(() => {
    Promise.all([
      apiFetch<any[]>('/customers').catch(() => []),
      apiFetch<any[]>('/company/users').catch(() => []),
    ]).then(([custs, uList]) => {
      setCustomers(custs);
      setUsers(uList);
    });
  }, []);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [division, status, customerId, managerId, sortBy]);

  const exportExcelCsv = () => {
    if (!data?.rows) return;
    const header = [
      'Division',
      'Code',
      'Project / Job',
      'Customer',
      'Manager',
      'Status',
      'Quotation',
      'Advance',
      'Total Received',
      'Outstanding',
      'Expenses',
      'Profit',
    ];
    const lines = [
      header.join(','),
      ...data.rows.map((r: any) =>
        [
          r.rowType,
          r.code,
          `"${(r.title || '').replace(/"/g, '""')}"`,
          `"${(r.customerName || '').replace(/"/g, '""')}"`,
          `"${(r.managerName || '').replace(/"/g, '""')}"`,
          r.status,
          r.quotationAmount,
          r.advanceReceived,
          r.totalReceived,
          r.outstanding,
          r.expenses,
          r.profit,
        ].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `site-financial-portfolio-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = async () => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/site-financials/company-overview/pdf?${buildQueryString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `company-site-financials-${new Date().toISOString().slice(0, 10)}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const t = data?.totals || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Company-Wide Site & Project Financial Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Consolidated live financials across Construction Sites, Renovation Projects, Handyman Jobs & AMC Contracts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportExcelCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Export Excel (CSV)
          </button>
          <button
            type="button"
            onClick={exportPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-4 w-4 text-amber-400" /> Export PDF
          </button>
        </div>
      </div>

      {/* Portfolio KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-slate-500 font-medium">Total Contract Value</div>
          <div className="mt-1 text-xl font-extrabold tabular-nums break-words text-slate-900">{formatINR(t.totalContractValue)}</div>
        </div>
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-slate-500 font-medium">Total Advance Received</div>
          <div className="mt-1 text-xl font-extrabold tabular-nums break-words text-indigo-700">{formatINR(t.totalAdvance)}</div>
        </div>
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-slate-500 font-medium">Total Payments Received</div>
          <div className="mt-1 text-xl font-extrabold tabular-nums break-words text-emerald-700">{formatINR(t.totalReceived)}</div>
        </div>
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-slate-500 font-medium">Total Outstanding</div>
          <div className="mt-1 text-xl font-extrabold tabular-nums break-words text-amber-700">{formatINR(t.totalOutstanding)}</div>
        </div>
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-slate-500 font-medium">Total Expenses</div>
          <div className="mt-1 text-xl font-extrabold tabular-nums break-words text-red-700">{formatINR(t.totalExpenses)}</div>
        </div>
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-slate-500 font-medium">Actual Recognized Profit</div>
          <div className="mt-1 text-xl font-extrabold tabular-nums break-words text-slate-950">{formatINR(t.totalProfit)}</div>
        </div>
      </div>

      {/* Filters & Sorting */}
      <div className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-4 lg:grid-cols-7 text-xs">
        <div className="flex items-center gap-1.5 rounded border border-slate-300 px-2.5 py-1.5 sm:col-span-2">
          <Search className="h-3.5 w-3.5 text-slate-400" />
          <input
            placeholder="Search project, code or customer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            className="w-full outline-none"
          />
        </div>
        <select
          value={division}
          onChange={(e) => setDivision(e.target.value)}
          className="rounded border border-slate-300 px-2 py-1.5"
        >
          <option value="ALL">All Divisions</option>
          <option value="CONSTRUCTION">New Construction</option>
          <option value="RENOVATION">Renovation Projects</option>
          <option value="HANDYMAN">Handyman Service Jobs</option>
          <option value="AMC">AMC Contracts</option>
        </select>
        <select
          value={customerId}
          onChange={(e) => setCustomerId(e.target.value)}
          className="rounded border border-slate-300 px-2 py-1.5"
        >
          <option value="">All Customers</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={managerId}
          onChange={(e) => setManagerId(e.target.value)}
          className="rounded border border-slate-300 px-2 py-1.5"
        >
          <option value="">All Managers</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.fullName}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded border border-slate-300 px-2 py-1.5"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="ON_HOLD">ON_HOLD</option>
        </select>
        <div className="flex gap-1">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="w-full rounded border border-slate-300 px-2 py-1.5"
          >
            <option value="quotation">Sort: Quotation ↓</option>
            <option value="outstanding">Sort: Outstanding ↓</option>
            <option value="profit">Sort: Profit ↓</option>
          </select>
          <button
            type="button"
            onClick={load}
            className="rounded bg-slate-950 px-2.5 py-1.5 font-semibold text-white"
            title="Apply filters"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="sm:col-span-2 flex items-center gap-2">
          <span className="text-slate-500">Created From:</span>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded border border-slate-300 px-2 py-1"
          />
        </div>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      {/* Consolidated Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 uppercase text-slate-500">
            <tr>
              <th className="py-2 pr-3">Project / Job</th>
              <th className="py-2 pr-3">Customer</th>
              <th className="py-2 pr-3 text-right">Quotation</th>
              <th className="py-2 pr-3 text-right">Advance</th>
              <th className="py-2 pr-3 text-right">Total Received</th>
              <th className="py-2 pr-3 text-right">Outstanding</th>
              <th className="py-2 pr-3 text-right">Expenses</th>
              <th className="py-2 pr-3 text-right">Profit</th>
              <th className="py-2 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(data?.rows || []).map((r: any) => (
              <tr key={`${r.rowType}-${r.id}`} className="hover:bg-slate-50">
                <td className="py-2.5 pr-3">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {r.rowType}
                    </span>
                    <span className="font-mono font-bold text-slate-900">{r.code}</span>
                  </div>
                  <div className="font-semibold text-slate-800">{r.title}</div>
                  <div className="text-[11px] text-slate-500">
                    Status: {r.status} • Mgr: {r.managerName}
                  </div>
                </td>
                <td className="py-2.5 pr-3 font-medium">{r.customerName}</td>
                <td className="py-2.5 pr-3 text-right font-semibold">{formatINR(r.quotationAmount)}</td>
                <td className="py-2.5 pr-3 text-right text-indigo-700">{formatINR(r.advanceReceived)}</td>
                <td className="py-2.5 pr-3 text-right font-bold text-emerald-700">{formatINR(r.totalReceived)}</td>
                <td className="py-2.5 pr-3 text-right font-bold text-amber-700">{formatINR(r.outstanding)}</td>
                <td className="py-2.5 pr-3 text-right text-red-700">{formatINR(r.expenses)}</td>
                <td className="py-2.5 pr-3 text-right font-bold text-slate-950">{formatINR(r.profit)}</td>
                <td className="py-2.5 text-right">
                  <Link
                    href={r.linkPath}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-2.5 py-1.5 font-semibold text-white hover:bg-slate-800"
                  >
                    <IndianRupee className="h-3 w-3" /> Open <ExternalLink className="h-3 w-3" />
                  </Link>
                </td>
              </tr>
            ))}
            {(!data?.rows || data.rows.length === 0) && (
              <tr>
                <td colSpan={9} className="py-6 text-center text-slate-500">
                  No projects or service jobs found for the selected filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
