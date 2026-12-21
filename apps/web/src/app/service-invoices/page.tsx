'use client';

import React, { useEffect, useState } from 'react';
import { Ban, Download, FileText, IndianRupee, Plus, Printer } from 'lucide-react';
import { DocumentType } from '@buildtrack/shared';
import { apiFetch, formatDate, formatINR } from '@/lib/api';
import {
  DocumentPrintModal,
  DocumentRequestParams,
  downloadDocumentPdf,
} from '@/components/DocumentPrintModal';

const GST_RATE_OPTIONS = [
  { value: '0', label: 'Without GST (0%)' },
  { value: '5', label: 'GST 5%' },
  { value: '12', label: 'GST 12%' },
  { value: '18', label: 'GST 18%' },
  { value: '28', label: 'GST 28%' },
];

export default function ServiceInvoicesPage() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [previewParams, setPreviewParams] = useState<DocumentRequestParams | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newCustomerId, setNewCustomerId] = useState('');
  const [newProjectId, setNewProjectId] = useState('');
  const [newInvDate, setNewInvDate] = useState(today);
  const [newSubtotal, setNewSubtotal] = useState('');
  const [newGstRate, setNewGstRate] = useState('18');
  const [newSacCode, setNewSacCode] = useState('9954');
  const [newNotes, setNewNotes] = useState('');

  const [paymentDate, setPaymentDate] = useState(today);
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'BANK' | 'CHEQUE' | 'CARD'>('UPI');
  const [paymentRef, setPaymentRef] = useState('');
  const [collectingInvoice, setCollectingInvoice] = useState<any | null>(null);
  const [payAmount, setPayAmount] = useState('');

  const load = async () => {
    try {
      const [data, custs, projs] = await Promise.all([
        apiFetch<any[]>('/services/invoices'),
        apiFetch<any[]>('/customers').catch(() => []),
        apiFetch<any[]>('/projects').catch(() => []),
      ]);
      setInvoices(data);
      setCustomers(custs);
      setProjects(projs);
      if (custs.length > 0 && !newCustomerId) {
        setNewCustomerId(custs[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load service invoices');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCollector = (inv: any, ratio = 1) => {
    const remaining = Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount));
    const amt = Math.round(remaining * ratio * 100) / 100;
    setCollectingInvoice(inv);
    setPayAmount(String(amt));
    setPaymentDate(today);
    setPaymentRef('');
  };

  const recordPayment = async (invoiceId: string, amount: number, label: string) => {
    setError(null);
    setMsg(null);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a valid INR payment amount.');
      return;
    }
    try {
      await apiFetch(`/services/invoices/${invoiceId}/pay`, {
        method: 'POST',
        body: JSON.stringify({
          paymentDate: paymentDate || today,
          amount,
          paymentMode,
          referenceNo: paymentRef.trim() || undefined,
          idempotencyKey: `inv-pay-${invoiceId}-${Date.now()}`,
        }),
      });
      setMsg(`${label} via ${paymentMode} on ${paymentDate || today} recorded & posted to accounting.`);
      setCollectingInvoice(null);
      setPayAmount('');
      setPaymentRef('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed');
    }
  };

  const handleCreateDirectInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      const created = await apiFetch<any>('/services/invoices', {
        method: 'POST',
        body: JSON.stringify({
          customerId: newCustomerId,
          projectId: newProjectId || undefined,
          invoiceDate: newInvDate || today,
          subtotal: Number(newSubtotal),
          gstRate: Number(newGstRate),
          sacCode: newSacCode.trim() || undefined,
          notes: newNotes.trim() || undefined,
        }),
      });
      setShowNewForm(false);
      setNewSubtotal('');
      setNewNotes('');
      setMsg(
        `Created invoice ${created.invoiceNumber} (${Number(newGstRate) === 0 ? 'Without GST (0%)' : `${newGstRate}% GST`}) for ${formatINR(created.totalAmount)}.`,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create invoice');
    }
  };

  const handleUpdateInvoiceGst = async (inv: any, nextRateStr: string) => {
    const nextRate = Number(nextRateStr);
    if (!Number.isFinite(nextRate)) return;
    if (
      !window.confirm(
        `Update GST on ${inv.invoiceNumber} to ${nextRate === 0 ? 'Without GST (0%)' : `${nextRate}% GST`}? Accounting ledger will adjust automatically.`,
      )
    ) {
      return;
    }
    setError(null);
    setMsg(null);
    try {
      const updated = await apiFetch<any>(`/services/invoices/${inv.id}/gst`, {
        method: 'PATCH',
        body: JSON.stringify({ gstRate: nextRate }),
      });
      setMsg(
        `Updated ${inv.invoiceNumber} to ${nextRate === 0 ? 'Without GST (0%)' : `${nextRate}% GST`} (Total: ${formatINR(updated.totalAmount)}).`,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update GST option');
    }
  };

  const previewBase = Number(newSubtotal || 0);
  const previewGst = Math.round(((previewBase * Number(newGstRate || 0)) / 100) * 100) / 100;
  const previewTotal = Math.round((previewBase + previewGst) * 100) / 100;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Service, AMC & Renovation Invoices</h1>
          <p className="text-sm text-slate-500">
            GST &amp; Non-GST customer invoices (0% / 5% / 12% / 18% / 28%) auto-posted to Customer Receivables &amp; Revenue journals.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
        >
          <Plus className="h-4 w-4" /> {showNewForm ? 'Close Form' : 'New Service / Renovation Invoice'}
        </button>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      {showNewForm && (
        <form onSubmit={handleCreateDirectInvoice} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-sm font-bold text-slate-900">Create Service / AMC / Renovation Invoice</div>
          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Customer *</label>
              <select
                required
                value={newCustomerId}
                onChange={(e) => setNewCustomerId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select Customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Project (Optional)</label>
              <select
                value={newProjectId}
                onChange={(e) => setNewProjectId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Direct / No Project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Invoice Date *</label>
              <input
                type="date"
                required
                value={newInvDate}
                onChange={(e) => setNewInvDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Subtotal Amount (INR ₹) *</label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                placeholder="e.g. 25000"
                value={newSubtotal}
                onChange={(e) => setNewSubtotal(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">GST Option *</label>
              <select
                value={newGstRate}
                onChange={(e) => setNewGstRate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
              >
                {GST_RATE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">SAC / HSN Code</label>
              <input
                placeholder="9954"
                value={newSacCode}
                onChange={(e) => setNewSacCode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">Work Description / Notes</label>
              <input
                placeholder="e.g. Waterproofing & Plumbing Repair Service"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs">
            <div>
              Subtotal: <strong>{formatINR(previewBase)}</strong> • GST ({newGstRate}%):{' '}
              <strong>{formatINR(previewGst)}</strong> • Invoice Total:{' '}
              <strong className="text-sm text-emerald-700">{formatINR(previewTotal)}</strong>
            </div>
            <button
              type="submit"
              disabled={!newCustomerId || previewBase <= 0}
              className="rounded-lg bg-slate-950 px-4 py-2 font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              Generate Invoice
            </button>
          </div>
        </form>
      )}

      {collectingInvoice && (
        <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Record Customer Payment — {collectingInvoice.invoiceNumber} ({collectingInvoice.customer?.name})
              </h2>
              <p className="text-xs text-slate-600">
                Outstanding Balance:{' '}
                <strong>
                  {formatINR(
                    Math.max(0, Number(collectingInvoice.totalAmount) - Number(collectingInvoice.paidAmount)),
                  )}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCollectingInvoice(null)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold hover:bg-slate-50"
            >
              Close
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Payment Method</label>
              <select
                value={paymentMode}
                onChange={(e) =>
                  setPaymentMode(e.target.value as 'CASH' | 'UPI' | 'BANK' | 'CHEQUE' | 'CARD')
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="BANK">Bank Transfer</option>
                <option value="CHEQUE">Cheque</option>
                <option value="CARD">Card</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Payment Date</label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Amount (INR ₹)</label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Reference / Cheque / UTR #</label>
              <input
                type="text"
                placeholder="e.g. UPI ref or Cheque No"
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={() =>
                  recordPayment(
                    collectingInvoice.id,
                    Number(payAmount),
                    `Payment of ${formatINR(Number(payAmount))} on ${collectingInvoice.invoiceNumber}`,
                  )
                }
                className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-slate-950 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <IndianRupee className="h-4 w-4" /> Save Payment
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2 font-bold text-slate-900">
          <FileText className="h-4 w-4 text-amber-600" />
          Invoices ({invoices.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">Invoice #</th>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3">Source</th>
                <th className="py-2 pr-3 text-right">Subtotal + GST</th>
                <th className="py-2 pr-3 text-right">Total / Paid</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => {
                const remaining = Math.round((Number(inv.totalAmount) - Number(inv.paidAmount)) * 100) / 100;
                const gstTotal = Number(inv.cgstAmount) + Number(inv.sgstAmount) + Number(inv.igstAmount);
                const subVal = Number(inv.subtotal || 0);
                const inferredPct = subVal > 0 ? Math.round((gstTotal / subVal) * 100) : 0;
                const matchedRate = GST_RATE_OPTIONS.find((o) => Number(o.value) === inferredPct)?.value ?? String(inferredPct);
                return (
                  <tr key={inv.id}>
                    <td className="py-2.5 pr-3 font-mono text-xs font-bold">{inv.invoiceNumber}</td>
                    <td className="py-2.5 pr-3 text-xs">{formatDate(inv.invoiceDate)}</td>
                    <td className="py-2.5 pr-3 font-semibold">{inv.customer.name}</td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600">
                      {inv.booking?.bookingNumber || inv.amcContract?.contractNumber || inv.project?.code || 'Direct'}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-xs">
                      <div>
                        {formatINR(inv.subtotal)} + {formatINR(gstTotal)}
                      </div>
                      {inv.status !== 'CANCELLED' ? (
                        <select
                          aria-label={`GST option for ${inv.invoiceNumber}`}
                          value={matchedRate}
                          onChange={(e) => handleUpdateInvoiceGst(inv, e.target.value)}
                          className="mt-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-semibold"
                        >
                          {GST_RATE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                          {!GST_RATE_OPTIONS.some((o) => o.value === matchedRate) && (
                            <option value={matchedRate}>GST {matchedRate}%</option>
                          )}
                        </select>
                      ) : (
                        <div className="text-[11px] text-slate-400">GST {inferredPct}%</div>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-right">
                      <div className="font-bold">{formatINR(inv.totalAmount)}</div>
                      <div className="text-xs text-emerald-700">Paid: {formatINR(inv.paidAmount)}</div>
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1">
                        <button
                          onClick={() =>
                            setPreviewParams({
                              documentType: DocumentType.CUSTOMER_INVOICE,
                              invoiceId: inv.id,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-xs font-semibold hover:bg-slate-50"
                        >
                          <Printer className="h-3 w-3" /> Print
                        </button>
                        <button
                          onClick={() =>
                            downloadDocumentPdf({
                              documentType: DocumentType.CUSTOMER_INVOICE,
                              invoiceId: inv.id,
                            }).catch((err) =>
                              setError(err instanceof Error ? err.message : 'PDF failed'),
                            )
                          }
                          className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-xs font-semibold hover:bg-slate-50"
                        >
                          <Download className="h-3 w-3" /> PDF
                        </button>
                        {Number(inv.paidAmount) > 0 && (
                          <button
                            onClick={() =>
                              setPreviewParams({
                                documentType: DocumentType.PAYMENT_RECEIPT,
                                invoiceId: inv.id,
                              })
                            }
                            className="rounded border border-slate-300 px-2 py-1 text-xs font-semibold hover:bg-slate-50"
                          >
                            Receipt
                          </button>
                        )}
                        {inv.status !== 'CANCELLED' && remaining > 0 ? (
                          <>
                            <button
                              onClick={() => openCollector(inv, 0.5)}
                              className="rounded border border-slate-300 px-2 py-1 text-xs font-semibold hover:bg-slate-50"
                            >
                              Collect 50%
                            </button>
                            <button
                              onClick={() => openCollector(inv, 1)}
                              className="inline-flex items-center gap-1 rounded bg-slate-950 px-2.5 py-1 text-xs font-semibold text-white"
                            >
                              <IndianRupee className="h-3 w-3" /> Collect Payment
                            </button>
                            {Number(inv.paidAmount) === 0 && (
                              <button
                                onClick={async () => {
                                  setError(null);
                                  setMsg(null);
                                  try {
                                    await apiFetch(`/services/invoices/${inv.id}/cancel`, {
                                      method: 'POST',
                                      body: JSON.stringify({ reason: 'Cancelled by Admin' }),
                                    });
                                    setMsg(`Invoice ${inv.invoiceNumber} cancelled & accounting reversed.`);
                                    await load();
                                  } catch (err) {
                                    setError(err instanceof Error ? err.message : 'Cancel failed');
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded border border-red-300 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                              >
                                <Ban className="h-3 w-3" /> Cancel
                              </button>
                            )}
                          </>
                        ) : (
                          <span
                            className={`rounded px-2 py-0.5 text-xs font-semibold ${
                              inv.status === 'CANCELLED'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {inv.status}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {previewParams && (
        <DocumentPrintModal
          params={previewParams}
          onClose={() => setPreviewParams(null)}
        />
      )}
    </div>
  );
}
