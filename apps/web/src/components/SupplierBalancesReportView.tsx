'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Banknote, Download, MapPin, Package, Printer, Search, Truck, X } from 'lucide-react';
import { apiFetch, formatINR } from '@/lib/api';

const PAYMENT_MODES = ['BANK', 'UPI', 'CASH', 'CHEQUE', 'CARD', 'OTHER'] as const;

export function SupplierBalancesReportView() {
  const today = new Date().toISOString().slice(0, 10);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [supplierId, setSupplierId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [materialId, setMaterialId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'BY_SUPPLIER' | 'DETAILED'>('BY_SUPPLIER');

  // Inline Quick Pay Supplier Modal
  const [payTarget, setPayTarget] = useState<{
    supplierId: string;
    supplierName: string;
    siteId: string;
    purchaseInvoiceId?: string;
    docNumber?: string;
    suggestedAmount: number;
  } | null>(null);
  const [payDate, setPayDate] = useState(today);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<(typeof PAYMENT_MODES)[number]>('BANK');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [paying, setPaying] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (supplierId) qs.set('supplierId', supplierId);
      if (siteId) qs.set('siteId', siteId);
      if (materialId) qs.set('materialId', materialId);
      if (fromDate) qs.set('fromDate', fromDate);
      if (toDate) qs.set('toDate', toDate);
      if (search.trim()) qs.set('search', search.trim());
      const res = await apiFetch<any>(`/site-materials/supplier-balances?${qs.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load supplier balance report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supplierId, siteId, materialId, fromDate, toDate]);

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget || Number(payAmount) <= 0) return;
    setPaying(true);
    setError(null);
    setMsg(null);
    try {
      await apiFetch('/site-materials/supplier-payments', {
        method: 'POST',
        body: JSON.stringify({
          paymentDate: payDate,
          supplierId: payTarget.supplierId,
          siteId: payTarget.siteId,
          purchaseInvoiceId: payTarget.purchaseInvoiceId || undefined,
          amount: Number(payAmount),
          paymentMode: payMode,
          referenceNo: payRef.trim() || undefined,
          notes: payNotes.trim() || undefined,
        }),
      });
      setMsg(
        `Recorded ${formatINR(payAmount)} supplier payment to ${payTarget.supplierName}${payTarget.docNumber ? ` (${payTarget.docNumber})` : ''}.`,
      );
      setPayTarget(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Supplier payment failed');
    } finally {
      setPaying(false);
    }
  };

  const exportCsv = () => {
    if (!data?.invoices?.length) return;
    const headers = [
      'Date',
      'Doc #',
      'Supplier Invoice #',
      'Supplier',
      'Project',
      'Site',
      'Materials',
      'Billed Amount',
      'Paid Amount',
      'Balance Payable',
      'Status',
    ];
    const lines = [
      headers.join(','),
      ...data.invoices.map((inv: any) =>
        [
          inv.date,
          inv.docNumber,
          inv.invoiceNumber || '',
          `"${inv.supplierName.replace(/"/g, '""')}"`,
          `"${inv.projectName.replace(/"/g, '""')}"`,
          `"${inv.siteCode} ${inv.siteName.replace(/"/g, '""')}"`,
          `"${inv.items.map((it: any) => `${it.materialName} (${it.quantity} ${it.uom} @ ${it.rate})`).join('; ')}"`,
          inv.billedAmount,
          inv.paidAmount,
          inv.balanceAmount,
          inv.paymentStatus,
        ].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `materials-supplier-balances-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sum = data?.summary;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Truck className="h-5 w-5 text-amber-600" />
            Materials Suppliers Balance, Site & Material Details
          </h2>
          <p className="text-xs text-slate-500">
            Track balance payable to every supplier, which materials were supplied, and for which project/site.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            onClick={exportCsv}
            disabled={!data?.invoices?.length}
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
      <div className="flex flex-wrap items-end gap-2.5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm text-xs print:hidden">
        <div className="min-w-[160px]">
          <label className="mb-1 block font-semibold text-slate-600">Supplier</label>
          <select
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
          >
            <option value="">All Suppliers</option>
            {(data?.suppliers || []).map((s: any) => (
              <option key={s.supplierId} value={s.supplierId}>
                {s.supplierCode} — {s.supplierName}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[160px]">
          <label className="mb-1 block font-semibold text-slate-600">Site</label>
          <select
            value={siteId}
            onChange={(e) => setSiteId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
          >
            <option value="">All Sites</option>
            {(data?.sites || []).map((s: any) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[160px]">
          <label className="mb-1 block font-semibold text-slate-600">Material</label>
          <select
            value={materialId}
            onChange={(e) => setMaterialId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
          >
            <option value="">All Materials</option>
            {(data?.materials || []).map((m: any) => (
              <option key={m.id} value={m.id}>
                {m.sku} — {m.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block font-semibold text-slate-600">From</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5"
          />
        </div>
        <div>
          <label className="mb-1 block font-semibold text-slate-600">To</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5"
          />
        </div>
        <div className="flex-1 min-w-[180px]">
          <label className="mb-1 block font-semibold text-slate-600">Search</label>
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1.5">
            <Search className="h-3.5 w-3.5 text-slate-400" />
            <input
              placeholder="Supplier, material, site, bill #..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
              className="w-full outline-none"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={load}
          className="rounded-lg bg-slate-950 px-3.5 py-1.5 font-semibold text-white"
        >
          Apply
        </button>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}

      {/* Summary Cards */}
      {sum && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-[11px] font-semibold uppercase text-slate-500">Suppliers / Bills</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {sum.supplierCount} <span className="text-sm font-semibold text-slate-500">/ {sum.invoiceCount} bills</span>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-[11px] font-semibold uppercase text-slate-500">Total Material Billed</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">{formatINR(sum.totalPurchased)}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-[11px] font-semibold uppercase text-slate-500">Paid & Supplier Returns</div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-700">
              {formatINR(sum.totalPaid + sum.totalReturns)}
            </div>
            <div className="text-xs text-slate-500">
              Paid: {formatINR(sum.totalPaid)} • Returns: {formatINR(sum.totalReturns)}
            </div>
          </div>
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-amber-900">Total Supplier Balance Payable</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-950">{formatINR(sum.totalBalancePayable)}</div>
          </div>
        </div>
      )}

      {/* View Switcher */}
      <div className="flex gap-2 print:hidden">
        <button
          type="button"
          onClick={() => setViewMode('BY_SUPPLIER')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
            viewMode === 'BY_SUPPLIER' ? 'bg-slate-950 text-white' : 'border border-slate-300 bg-white text-slate-700'
          }`}
        >
          By Supplier (Materials & Sites Breakdown)
        </button>
        <button
          type="button"
          onClick={() => setViewMode('DETAILED')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
            viewMode === 'DETAILED' ? 'bg-slate-950 text-white' : 'border border-slate-300 bg-white text-slate-700'
          }`}
        >
          Detailed Purchase Bills Table ({data?.invoices?.length || 0})
        </button>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          Loading suppliers & material balances...
        </div>
      ) : viewMode === 'BY_SUPPLIER' ? (
        <div className="space-y-4">
          {(data?.suppliers || []).length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              No supplier purchases match this filter.
            </div>
          ) : (
            (data?.suppliers || []).map((sup: any) => (
              <div key={sup.supplierId} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                        {sup.supplierCode}
                      </span>
                      <h3 className="text-base font-bold text-slate-900">{sup.supplierName}</h3>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {sup.phone ? `Ph: ${sup.phone} • ` : ''}
                      {sup.gstin ? `GSTIN: ${sup.gstin} • ` : ''}
                      {sup.invoiceCount} purchase bill(s) across {sup.sites.length} site(s)
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <div>
                      <div className="text-slate-500">Billed</div>
                      <div className="font-bold text-slate-900">{formatINR(sup.totalPurchased)}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Paid</div>
                      <div className="font-bold text-emerald-700">{formatINR(sup.totalPaid)}</div>
                    </div>
                    {sup.totalReturns > 0 && (
                      <div>
                        <div className="text-slate-500">Returns</div>
                        <div className="font-bold text-blue-700">{formatINR(sup.totalReturns)}</div>
                      </div>
                    )}
                    <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5">
                      <div className="text-[10px] font-bold uppercase text-amber-800">Balance Payable</div>
                      <div className="text-sm font-extrabold text-slate-950">{formatINR(sup.balancePayable)}</div>
                    </div>
                  </div>
                </div>

                {/* Which Materials & Which Site */}
                {sup.materials.length > 0 && (
                  <div>
                    <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase text-slate-600">
                      <Package className="h-3.5 w-3.5 text-amber-600" /> Materials Supplied by Site
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                          <tr>
                            <th className="px-2.5 py-1.5">Material</th>
                            <th className="px-2.5 py-1.5">Project & Site</th>
                            <th className="px-2.5 py-1.5 text-right">Qty Supplied</th>
                            <th className="px-2.5 py-1.5 text-right">Avg Rate</th>
                            <th className="px-2.5 py-1.5 text-right">Total Value</th>
                            <th className="px-2.5 py-1.5 text-right">Last Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {sup.materials.map((m: any, idx: number) => (
                            <tr key={idx}>
                              <td className="px-2.5 py-1.5 font-semibold text-slate-900">
                                {m.materialName}{' '}
                                <span className="font-mono text-[10px] text-slate-500">({m.materialSku})</span>
                              </td>
                              <td className="px-2.5 py-1.5">
                                <Link
                                  href={`/sites/${m.siteId}/materials`}
                                  className="inline-flex items-center gap-1 font-medium text-amber-800 hover:underline"
                                >
                                  <MapPin className="h-3 w-3" /> {m.siteCode} — {m.siteName} ({m.projectName})
                                </Link>
                              </td>
                              <td className="px-2.5 py-1.5 text-right font-bold">
                                {m.quantity} {m.uom}
                              </td>
                              <td className="px-2.5 py-1.5 text-right">{formatINR(m.avgRate)}</td>
                              <td className="px-2.5 py-1.5 text-right font-bold">{formatINR(m.totalValue)}</td>
                              <td className="px-2.5 py-1.5 text-right text-slate-500">{m.lastDate}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Supplier Bills with Quick Pay */}
                {sup.invoices.length > 0 && (
                  <div>
                    <h4 className="mb-2 text-xs font-bold uppercase text-slate-600">
                      Purchase Bills & Site Balances
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 uppercase text-slate-500">
                          <tr>
                            <th className="py-1.5 pr-3">Date</th>
                            <th className="py-1.5 pr-3">Doc / Bill #</th>
                            <th className="py-1.5 pr-3">Site</th>
                            <th className="py-1.5 pr-3">Materials</th>
                            <th className="py-1.5 pr-3 text-right">Billed</th>
                            <th className="py-1.5 pr-3 text-right">Paid</th>
                            <th className="py-1.5 pr-3 text-right">Balance</th>
                            <th className="py-1.5 text-right print:hidden">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {sup.invoices.map((inv: any) => (
                            <tr key={inv.id}>
                              <td className="py-1.5 pr-3">{inv.date}</td>
                              <td className="py-1.5 pr-3 font-mono font-bold">
                                {inv.docNumber}
                                {inv.invoiceNumber ? (
                                  <div className="text-[10px] font-normal text-slate-500">Inv: {inv.invoiceNumber}</div>
                                ) : null}
                              </td>
                              <td className="py-1.5 pr-3">
                                {inv.siteCode} — {inv.siteName}
                              </td>
                              <td className="py-1.5 pr-3 text-slate-600">
                                {inv.items
                                  .map((it: any) => `${it.materialName} (${it.quantity} ${it.uom})`)
                                  .join(', ')}
                              </td>
                              <td className="py-1.5 pr-3 text-right">{formatINR(inv.billedAmount)}</td>
                              <td className="py-1.5 pr-3 text-right text-emerald-700">{formatINR(inv.paidAmount)}</td>
                              <td className="py-1.5 pr-3 text-right font-bold text-amber-800">
                                {formatINR(inv.balanceAmount)}
                              </td>
                              <td className="py-1.5 text-right print:hidden">
                                {inv.docType === 'PURCHASE_INVOICE' && inv.balanceAmount > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPayTarget({
                                        supplierId: sup.supplierId,
                                        supplierName: sup.supplierName,
                                        siteId: inv.siteId,
                                        purchaseInvoiceId: inv.id,
                                        docNumber: inv.docNumber,
                                        suggestedAmount: inv.balanceAmount,
                                      });
                                      setPayAmount(String(inv.balanceAmount));
                                      setPayRef('');
                                      setPayNotes('');
                                    }}
                                    className="inline-flex items-center gap-1 rounded bg-slate-950 px-2.5 py-1 font-semibold text-white hover:bg-slate-800"
                                  >
                                    <Banknote className="h-3 w-3" /> Pay
                                  </button>
                                ) : (
                                  <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                    {inv.paymentStatus}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Doc / Bill #</th>
                <th className="py-2 pr-3">Supplier</th>
                <th className="py-2 pr-3">Site & Project</th>
                <th className="py-2 pr-3">Materials Breakdown</th>
                <th className="py-2 pr-3 text-right">Billed</th>
                <th className="py-2 pr-3 text-right">Paid</th>
                <th className="py-2 pr-3 text-right">Balance</th>
                <th className="py-2 text-right print:hidden">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.invoices || []).map((inv: any) => (
                <tr key={inv.id}>
                  <td className="py-2 pr-3">{inv.date}</td>
                  <td className="py-2 pr-3 font-mono font-bold">
                    {inv.docNumber}
                    {inv.invoiceNumber ? <div className="text-[10px] text-slate-500">{inv.invoiceNumber}</div> : null}
                  </td>
                  <td className="py-2 pr-3 font-semibold">{inv.supplierName}</td>
                  <td className="py-2 pr-3">
                    <Link href={`/sites/${inv.siteId}/materials`} className="font-medium text-amber-800 hover:underline">
                      {inv.siteCode} — {inv.siteName}
                    </Link>
                    <div className="text-[10px] text-slate-500">{inv.projectName}</div>
                  </td>
                  <td className="py-2 pr-3">
                    {inv.items.map((it: any, idx: number) => (
                      <div key={idx}>
                        <strong>{it.materialName}</strong>: {it.quantity} {it.uom} @ {formatINR(it.rate)} ={' '}
                        {formatINR(it.lineTotal)}
                      </div>
                    ))}
                  </td>
                  <td className="py-2 pr-3 text-right font-semibold">{formatINR(inv.billedAmount)}</td>
                  <td className="py-2 pr-3 text-right text-emerald-700">{formatINR(inv.paidAmount)}</td>
                  <td className="py-2 pr-3 text-right font-bold text-amber-800">{formatINR(inv.balanceAmount)}</td>
                  <td className="py-2 text-right print:hidden">
                    {inv.docType === 'PURCHASE_INVOICE' && inv.balanceAmount > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPayTarget({
                            supplierId: inv.supplierId,
                            supplierName: inv.supplierName,
                            siteId: inv.siteId,
                            purchaseInvoiceId: inv.id,
                            docNumber: inv.docNumber,
                            suggestedAmount: inv.balanceAmount,
                          });
                          setPayAmount(String(inv.balanceAmount));
                          setPayRef('');
                          setPayNotes('');
                        }}
                        className="rounded bg-slate-950 px-2.5 py-1 font-semibold text-white"
                      >
                        Pay
                      </button>
                    ) : (
                      <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        {inv.paymentStatus}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pay Supplier Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 print:hidden">
          <form
            onSubmit={handlePaySubmit}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b pb-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Record Supplier Payment</h3>
                <div className="text-slate-500">
                  {payTarget.supplierName} {payTarget.docNumber ? `• ${payTarget.docNumber}` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="rounded border border-slate-300 p-1 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Payment Date *</label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Amount (INR) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={payTarget.suggestedAmount > 0 ? payTarget.suggestedAmount : undefined}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-bold"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Payment Method</label>
                <select
                  value={payMode}
                  onChange={(e) => setPayMode(e.target.value as any)}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                >
                  {PAYMENT_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Reference #</label>
                <input
                  placeholder="UTR / Cheque / UPI"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              </div>
            </div>
            <input
              placeholder="Notes (optional)"
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              className="w-full rounded border border-slate-300 px-2.5 py-1.5"
            />
            <div className="flex justify-end gap-2 border-t pt-3">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="rounded border border-slate-300 px-3 py-1.5 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={paying}
                className="rounded bg-slate-950 px-4 py-1.5 font-bold text-white"
              >
                {paying ? 'Posting...' : 'Record Payment'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
