'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Banknote,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Download,
  HardHat,
  MapPin,
  Pencil,
  Printer,
  Search,
  X,
} from 'lucide-react';
import { apiFetch, formatINR } from '@/lib/api';

function isoOffsetDays(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function getMondayIso(): string {
  const d = new Date();
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

export function ManpowerWeeklyReportView() {
  const today = new Date().toISOString().slice(0, 10);
  const [fromDate, setFromDate] = useState(() => isoOffsetDays(-6));
  const [toDate, setToDate] = useState(today);
  const [siteId, setSiteId] = useState('');
  const [search, setSearch] = useState('');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);

  // Manual Worker Payment modal state
  const [payRow, setPayRow] = useState<any | null>(null);
  const [payKind, setPayKind] = useState<'WAGE' | 'ADVANCE'>('WAGE');
  const [paySiteId, setPaySiteId] = useState('');
  const [payDate, setPayDate] = useState(today);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'CASH' | 'UPI' | 'BANK' | 'CHEQUE' | 'CARD' | 'OTHER'>('CASH');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payBusy, setPayBusy] = useState(false);

  // Edit Attendance / Fix OT modal state
  const [editAtt, setEditAtt] = useState<{ row: any; log: any } | null>(null);
  const [attStatus, setAttStatus] = useState('PRESENT');
  const [attRegHours, setAttRegHours] = useState('8');
  const [attOtHours, setAttOtHours] = useState('0');
  const [attNotes, setAttNotes] = useState('');
  const [attBusy, setAttBusy] = useState(false);

  const openPayModal = (row: any) => {
    const defaultSite =
      row.sitesWorked?.[0]?.siteId ||
      siteId ||
      data?.sites?.[0]?.id ||
      '';
    const suggestedAmt =
      row.netPayableAmount > 0
        ? row.netPayableAmount
        : row.workBalance > 0
          ? row.workBalance
          : row.baseRate || 0;
    setPayRow(row);
    setPayKind('WAGE');
    setPaySiteId(defaultSite);
    setPayDate(today);
    setPayAmount(suggestedAmt > 0 ? String(suggestedAmt) : '');
    setPayMode('CASH');
    setPayRef('');
    setPayNotes('');
  };

  const submitManualPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payRow) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Enter a valid payment amount greater than 0');
      return;
    }
    const chosenSite = (data?.sites || []).find((s: any) => s.id === paySiteId);
    setPayBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (payKind === 'ADVANCE') {
        if (!chosenSite?.id || !chosenSite?.projectId) {
          throw new Error('Select a site for advance payment');
        }
        await apiFetch('/labour/advances', {
          method: 'POST',
          body: JSON.stringify({
            projectId: chosenSite.projectId,
            siteId: chosenSite.id,
            labourId: payRow.labourId,
            advanceDate: payDate,
            amount: amt,
            paymentMode: payMode,
            referenceNo: payRef.trim() || undefined,
            notes: payNotes.trim() || undefined,
          }),
        });
        setNotice(`Recorded ${formatINR(amt)} advance to ${payRow.fullName} (${payMode}).`);
      } else {
        await apiFetch('/labour/direct-payment', {
          method: 'POST',
          body: JSON.stringify({
            labourId: payRow.labourId,
            siteId: chosenSite?.id || paySiteId || undefined,
            projectId: chosenSite?.projectId || undefined,
            paymentDate: payDate,
            amount: amt,
            paymentMode: payMode,
            referenceNo: payRef.trim() || undefined,
            idempotencyKey: `manual-${payRow.labourId}-${Date.now()}`,
            notes: payNotes.trim() || undefined,
          }),
        });
        setNotice(`Paid ${formatINR(amt)} to ${payRow.fullName} via ${payMode}.`);
      }
      setPayRow(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record worker payment');
    } finally {
      setPayBusy(false);
    }
  };

  const openEditAttendance = (row: any, log: any) => {
    setEditAtt({ row, log });
    setAttStatus(log.status || 'PRESENT');
    setAttRegHours(String(log.hours ?? 8));
    setAttOtHours(String(log.otHours ?? 0));
    setAttNotes(log.notes || '');
  };

  const submitEditAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editAtt?.log?.id) return;
    setAttBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/labour/attendance/${editAtt.log.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: attStatus,
          regularHours: attStatus === 'ABSENT' ? 0 : Number(attRegHours),
          overtimeHours: attStatus === 'ABSENT' ? 0 : Number(attOtHours),
          notes: attNotes.trim() || undefined,
        }),
      });
      setNotice(`Updated attendance for ${editAtt.row.fullName} on ${editAtt.log.date}.`);
      setEditAtt(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update attendance');
    } finally {
      setAttBusy(false);
    }
  };

  const load = async (f = fromDate, t = toDate, s = siteId, q = search) => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (f) qs.set('fromDate', f);
      if (t) qs.set('toDate', t);
      if (s) qs.set('siteId', s);
      if (q.trim()) qs.set('search', q.trim());
      const res = await apiFetch<any>(`/labour/weekly-report?${qs.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load manpower weekly report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDate, toDate, siteId]);

  const exportCsv = () => {
    if (!data?.rows?.length) return;
    const headers = [
      'Worker Code',
      'Worker Name',
      'Trade',
      'Wage Model',
      'Base Rate',
      'Sites Worked',
      'Days Worked',
      'OT Hours',
      'Work Earned',
      'Paid in Period',
      'Work Balance',
      'Outstanding Advance',
      'Net Payable Amount',
    ];
    const lines = [
      headers.join(','),
      ...data.rows.map((r: any) =>
        [
          r.code,
          `"${r.fullName.replace(/"/g, '""')}"`,
          r.trade,
          r.wageModel,
          r.baseRate,
          `"${(r.sitesWorked || []).map((s: any) => `${s.siteCode} ${s.siteName} (${s.days}d)`).join('; ')}"`,
          r.daysWorked,
          r.overtimeHours,
          r.earnedAmount,
          r.paidInPeriod,
          r.workBalance,
          r.outstandingAdvance,
          r.netPayableAmount,
        ].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `manpower-weekly-report-${data.periodStart}-to-${data.periodEnd}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sum = data?.summary;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <HardHat className="h-5 w-5 text-emerald-600" />
            Manpower Weekly Attendance, Work Site & Advance Payable Report
          </h2>
          <p className="text-xs text-slate-500">
            Daily-wage attendance days, site deployment locations, work balance, advances, and net payable wages.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <Link
            href="/labour"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Mark Attendance / Issue Advance
          </Link>
          <button
            type="button"
            onClick={exportCsv}
            disabled={!data?.rows?.length}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm text-xs print:hidden">
        <div>
          <label className="mb-1 block font-semibold text-slate-600">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5"
          />
        </div>
        <div>
          <label className="mb-1 block font-semibold text-slate-600">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setFromDate(getMondayIso());
              setToDate(today);
            }}
            className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-semibold hover:bg-slate-100"
          >
            This Week
          </button>
          <button
            type="button"
            onClick={() => {
              setFromDate(isoOffsetDays(-6));
              setToDate(today);
            }}
            className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-semibold hover:bg-slate-100"
          >
            Last 7 Days
          </button>
          <button
            type="button"
            onClick={() => {
              setFromDate(isoOffsetDays(-13));
              setToDate(today);
            }}
            className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-semibold hover:bg-slate-100"
          >
            Last 14 Days
          </button>
          <button
            type="button"
            onClick={() => {
              setFromDate(`${today.slice(0, 7)}-01`);
              setToDate(today);
            }}
            className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-semibold hover:bg-slate-100"
          >
            This Month
          </button>
        </div>
        <div>
          <label className="mb-1 block font-semibold text-slate-600">Site Filter</label>
          <select
            value={siteId}
            onChange={(e) => setSiteId(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5"
          >
            <option value="">All Sites</option>
            {(data?.sites || []).map((s: any) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1 min-w-[180px]">
          <label className="mb-1 block font-semibold text-slate-600">Search Worker / Trade</label>
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1.5">
            <Search className="h-3.5 w-3.5 text-slate-400" />
            <input
              placeholder="Name, code, trade, contractor..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load(fromDate, toDate, siteId, search)}
              className="w-full outline-none"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={() => load(fromDate, toDate, siteId, search)}
          className="rounded-lg bg-slate-950 px-3.5 py-1.5 font-semibold text-white"
        >
          Apply
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">{notice}</div>
      )}

      {/* Summary Cards */}
      {sum && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-[11px] font-semibold uppercase text-slate-500">Manpower ({data.totalDaysInPeriod}d Period)</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {sum.workedWorkerCount ?? sum.workerCount} <span className="text-sm font-medium text-slate-500">/ {sum.workerCount} active</span>
            </div>
            <div className="text-xs text-slate-500">
              {data.periodStart} to {data.periodEnd}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-[11px] font-semibold uppercase text-slate-500">Total Days Worked</div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-700">{sum.totalDaysWorked}</div>
            <div className="text-xs text-slate-500">
              {sum.totalHoursWorked ?? 0}h regular{Number(sum.totalOvertimeHours || 0) > 0 ? ` + ${sum.totalOvertimeHours}h OT` : ''}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-[11px] font-semibold uppercase text-slate-500">Work Earned / Balance</div>
            <div className="mt-1 text-lg font-extrabold text-slate-900">{formatINR(sum.totalWorkBalance)}</div>
            <div className="text-xs text-slate-500">
              Earned: {formatINR(sum.totalEarned)} • Paid: {formatINR(sum.totalPaid)}
            </div>
          </div>
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-amber-900">Net Payable (After Adv.)</div>
            <div className="mt-1 text-lg font-extrabold text-slate-950">{formatINR(sum.totalNetPayable)}</div>
            <div className="text-xs font-semibold text-amber-800">
              Advance Held: {formatINR(sum.totalOutstandingAdvance)}
            </div>
          </div>
        </div>
      )}

      {/* Workers Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500">Loading weekly manpower report...</div>
        ) : !data?.rows?.length ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No active workers match this filter/period.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">Worker & Rate</th>
                <th className="py-2 pr-3">Where Worked (Sites)</th>
                <th className="py-2 pr-3 text-right">Days Worked</th>
                <th className="py-2 pr-3 text-right">Work Earned</th>
                <th className="py-2 pr-3 text-right">Paid</th>
                <th className="py-2 pr-3 text-right">Work Balance</th>
                <th className="py-2 pr-3 text-right">Advance Due</th>
                <th className="py-2 pr-3 text-right">Net Payable</th>
                <th className="py-2 text-right print:hidden">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.rows.map((r: any) => {
                const isOpen = Boolean(expanded[r.labourId]);
                return (
                  <React.Fragment key={r.labourId}>
                    <tr className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-3">
                        <button
                          type="button"
                          onClick={() => setExpanded((prev) => ({ ...prev, [r.labourId]: !prev[r.labourId] }))}
                          className="inline-flex items-center gap-1 text-left font-bold text-slate-900 hover:text-amber-700"
                        >
                          {isOpen ? (
                            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                          )}
                          {r.fullName}
                        </button>
                        <div className="pl-4 text-[11px] text-slate-500">
                          <span className="font-mono font-semibold">{r.code}</span> • {r.trade} •{' '}
                          {formatINR(r.baseRate)}/{r.wageModel} • {r.contractorName}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">
                        {r.sitesWorked.length === 0 ? (
                          <span className="text-slate-400">No attendance logged</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {r.sitesWorked.map((s: any) => (
                              <span
                                key={s.siteId}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-800"
                              >
                                <MapPin className="h-3 w-3 text-amber-600" />
                                {s.siteCode} ({s.siteName}): <strong>{s.days}d</strong>
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-right">
                        <span className="rounded bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                          {r.daysWorked} d
                        </span>
                        {r.overtimeHours > 0 && (
                          <div className="mt-0.5 text-[10px] text-slate-500">+{r.overtimeHours}h OT</div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-right">
                        <div className="font-semibold">{formatINR(r.earnedAmount)}</div>
                        {Number(r.overtimePay || 0) > 0 && (
                          <div className="text-[10px] text-amber-700" title="Base pay plus overtime pay">
                            Base {formatINR(r.regularPay || 0)} + OT {formatINR(r.overtimePay)}
                            {r.otRate ? ` (${r.overtimeHours}h×₹${r.otRate})` : ''}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-emerald-700">{formatINR(r.paidInPeriod)}</td>
                      <td className="py-2.5 pr-3 text-right font-bold">{formatINR(r.workBalance)}</td>
                      <td className="py-2.5 pr-3 text-right">
                        <span className={r.outstandingAdvance > 0 ? 'font-bold text-amber-800' : 'text-slate-500'}>
                          {formatINR(r.outstandingAdvance)}
                        </span>
                        {r.advanceInPeriod > 0 && (
                          <div className="text-[10px] text-slate-500">
                            +{formatINR(r.advanceInPeriod)} this period
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-right">
                        <div className="font-extrabold text-slate-950">{formatINR(r.netPayableAmount)}</div>
                        {r.advanceBalanceLeft > 0 && (
                          <div className="text-[10px] text-red-600">
                            Adv left: {formatINR(r.advanceBalanceLeft)}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 text-right print:hidden">
                        <button
                          type="button"
                          onClick={() => openPayModal(r)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          title="Record manual cash, UPI, or bank payment to this worker"
                        >
                          <Banknote className="h-3.5 w-3.5" /> Pay
                        </button>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-slate-50/90">
                        <td colSpan={9} className="px-6 py-3">
                          <div className="mb-1.5 flex items-center gap-1.5 font-bold text-slate-700">
                            <CalendarDays className="h-3.5 w-3.5 text-amber-600" /> Daily Attendance Trail ({data.periodStart} to {data.periodEnd})
                          </div>
                          {r.dailyLog.length === 0 ? (
                            <div className="text-slate-500">No attendance entries recorded during this date range.</div>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              {r.dailyLog.map((d: any, i: number) => (
                                <div
                                  key={d.id || i}
                                  className={`flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] ${
                                    d.otHours > 16
                                      ? 'border-red-300 bg-red-50 text-red-900'
                                      : 'border-slate-200 bg-white'
                                  }`}
                                >
                                  <span>
                                    <strong>{d.date}</strong>:{' '}
                                    <span
                                      className={`font-bold ${
                                        d.status === 'ABSENT' ? 'text-red-600' : 'text-emerald-700'
                                      }`}
                                    >
                                      {d.status}
                                    </span>{' '}
                                    • {d.siteCode} ({d.siteName}) • {d.hours}h
                                    {d.otHours > 0 ? ` + ${d.otHours}h OT` : ''}
                                  </span>
                                  {d.id && (
                                    <button
                                      type="button"
                                      onClick={() => openEditAttendance(r, d)}
                                      className="inline-flex items-center gap-0.5 rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-200 print:hidden"
                                      title="Edit hours / fix overtime on this attendance record"
                                    >
                                      <Pencil className="h-2.5 w-2.5" />
                                      {d.otHours > 16 ? 'Fix OT' : 'Edit'}
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Manual Worker Payment Modal */}
      {payRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 print:hidden">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-950">
                  Manual Pay — {payRow.fullName}
                </h3>
                <p className="text-xs text-slate-500">
                  {payRow.code} • {payRow.trade} • Net Payable: {formatINR(payRow.netPayableAmount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayRow(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={submitManualPayment} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPayKind('WAGE')}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                    payKind === 'WAGE'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Wage Payment
                </button>
                <button
                  type="button"
                  onClick={() => setPayKind('ADVANCE')}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                    payKind === 'ADVANCE'
                      ? 'border-amber-600 bg-amber-50 text-amber-800'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Issue Advance
                </button>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Site / Project</label>
                <select
                  value={paySiteId}
                  onChange={(e) => setPaySiteId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  required
                >
                  <option value="">Select site...</option>
                  {(data?.sites || []).map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name} ({s.project?.name || ''})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Payment Date</label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Amount (₹ INR)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Payment Mode</label>
                  <select
                    value={payMode}
                    onChange={(e) => setPayMode(e.target.value as any)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="CASH">CASH</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK">BANK</option>
                    <option value="CHEQUE">CHEQUE</option>
                    <option value="CARD">CARD</option>
                    <option value="OTHER">OTHER</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Ref / UTR / Cheque #</label>
                  <input
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
                <input
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Weekly wage settlement / site note"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayRow(null)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={payBusy}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {payBusy ? 'Recording...' : payKind === 'ADVANCE' ? 'Record Advance' : 'Confirm Pay'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Attendance / Fix OT Modal */}
      {editAtt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 print:hidden">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-950">
                  Edit Attendance — {editAtt.row.fullName}
                </h3>
                <p className="text-xs text-slate-500">
                  {editAtt.log.date} • {editAtt.log.siteCode} ({editAtt.log.siteName})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditAtt(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {Number(editAtt.log.otHours || 0) > 16 && (
              <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                Recorded OT is <strong>{editAtt.log.otHours} hrs</strong> (at ₹{editAtt.row.otRate || 0}/hr ={' '}
                {formatINR(Number(editAtt.log.otHours) * Number(editAtt.row.otRate || 0))}). Correct it to actual overtime hours (0–16).
              </div>
            )}

            <form onSubmit={submitEditAttendance} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Status</label>
                <select
                  value={attStatus}
                  onChange={(e) => setAttStatus(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="PRESENT">PRESENT</option>
                  <option value="HALF_DAY">HALF_DAY</option>
                  <option value="OVERTIME">OVERTIME</option>
                  <option value="ABSENT">ABSENT</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Regular Hours (0–24)</label>
                  <input
                    type="number"
                    min="0"
                    max="24"
                    step="0.5"
                    disabled={attStatus === 'ABSENT'}
                    value={attRegHours}
                    onChange={(e) => setAttRegHours(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Overtime Hours (0–16)</label>
                  <input
                    type="number"
                    min="0"
                    max="16"
                    step="0.5"
                    disabled={attStatus === 'ABSENT'}
                    value={attOtHours}
                    onChange={(e) => setAttOtHours(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
                <input
                  value={attNotes}
                  onChange={(e) => setAttNotes(e.target.value)}
                  placeholder="Correction reason (optional)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditAtt(null)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={attBusy}
                  className="rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {attBusy ? 'Saving...' : 'Save Attendance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
