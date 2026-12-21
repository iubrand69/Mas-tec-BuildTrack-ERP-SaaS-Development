'use client';

import React, { useEffect, useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { DocumentType } from '@buildtrack/shared';
import { API_BASE, apiFetch, formatDate, formatINR, getStoredToken } from '@/lib/api';

export interface DocumentRequestParams {
  documentType: DocumentType;
  bookingId?: string;
  invoiceId?: string;
  quotationId?: string;
  technicianId?: string;
  amcId?: string;
  warrantyId?: string;
  includePhotos?: boolean;
}

export async function downloadDocumentPdf(params: DocumentRequestParams): Promise<void> {
  const qs = new URLSearchParams();
  qs.set('documentType', params.documentType);
  if (params.bookingId) qs.set('bookingId', params.bookingId);
  if (params.invoiceId) qs.set('invoiceId', params.invoiceId);
  if (params.quotationId) qs.set('quotationId', params.quotationId);
  if (params.technicianId) qs.set('technicianId', params.technicianId);
  if (params.amcId) qs.set('amcId', params.amcId);
  if (params.warrantyId) qs.set('warrantyId', params.warrantyId);
  if (params.includePhotos === false) qs.set('includePhotos', 'false');

  const token = getStoredToken();
  const res = await fetch(`${API_BASE}/documents/pdf?${qs.toString()}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    let message = `PDF download failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.message) message = String(err.message);
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  const blob = await res.blob();
  const disp = res.headers.get('Content-Disposition') || '';
  const match = disp.match(/filename="([^"]+)"/);
  const filename = match?.[1] || `${params.documentType.toLowerCase()}.pdf`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function DocumentPrintModal({
  params,
  onClose,
}: {
  params: DocumentRequestParams;
  onClose: () => void;
}) {
  const [data, setData] = useState<any>(null);
  const [includePhotos, setIncludePhotos] = useState(params.includePhotos ?? true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const qs = new URLSearchParams();
    qs.set('documentType', params.documentType);
    qs.set('action', 'PREVIEW');
    if (params.bookingId) qs.set('bookingId', params.bookingId);
    if (params.invoiceId) qs.set('invoiceId', params.invoiceId);
    if (params.quotationId) qs.set('quotationId', params.quotationId);
    if (params.technicianId) qs.set('technicianId', params.technicianId);
    if (params.amcId) qs.set('amcId', params.amcId);
    if (params.warrantyId) qs.set('warrantyId', params.warrantyId);
    qs.set('includePhotos', String(includePhotos));

    setError(null);
    apiFetch(`/documents/data?${qs.toString()}`)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load document'));
  }, [
    params.documentType,
    params.bookingId,
    params.invoiceId,
    params.quotationId,
    params.technicianId,
    params.amcId,
    params.warrantyId,
    includePhotos,
  ]);

  const handlePrint = async () => {
    const qs = new URLSearchParams();
    qs.set('documentType', params.documentType);
    qs.set('action', 'PRINT');
    if (params.bookingId) qs.set('bookingId', params.bookingId);
    if (params.invoiceId) qs.set('invoiceId', params.invoiceId);
    if (params.quotationId) qs.set('quotationId', params.quotationId);
    if (params.technicianId) qs.set('technicianId', params.technicianId);
    if (params.amcId) qs.set('amcId', params.amcId);
    if (params.warrantyId) qs.set('warrantyId', params.warrantyId);
    try {
      await apiFetch(`/documents/data?${qs.toString()}`);
    } catch {
      // still allow print if already loaded
    }
    window.print();
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    setError(null);
    try {
      await downloadDocumentPdf({ ...params, includePhotos });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF download failed');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/75 p-4 print:static print:overflow-visible print:bg-white print:p-0">
      {/* Toolbar hidden during print */}
      <div className="mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3 shadow-lg print:hidden">
        <div className="text-sm font-bold text-slate-900">
          {data?.documentTitle || 'Document Print Preview'}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={includePhotos}
              onChange={(e) => setIncludePhotos(e.target.checked)}
            />
            Include Photos
          </label>
          <button
            onClick={handlePrint}
            disabled={!data}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Printer className="h-3.5 w-3.5" /> Print A4
          </button>
          <button
            onClick={handleDownloadPdf}
            disabled={!data || downloading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" /> {downloading ? 'Generating PDF...' : 'Download PDF'}
          </button>
          <button
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <X className="h-3.5 w-3.5" /> Close
          </button>
        </div>
      </div>

      {error && (
        <div className="mx-auto mb-4 max-w-[210mm] rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-700 print:hidden">
          {error}
        </div>
      )}

      {data && (
        <div className="print-sheet mx-auto max-w-[210mm] rounded-xl border border-slate-200 border-t-4 border-t-slate-950 bg-white p-8 text-slate-900 shadow-2xl">
          {/* Branded Company Header */}
          <div className="flex items-start justify-between border-b-2 border-amber-500 pb-4">
            <div className="flex items-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={data.company.logoUrl || '/mastec-logo.png'}
                alt={data.company.name}
                className="h-14 w-auto max-w-[130px] shrink-0 object-contain"
              />
              <div>
                <h1 className="text-lg font-extrabold text-slate-950">{data.company.name}</h1>
                <div className="text-xs text-slate-600">
                  {[data.company.address, data.company.city]
                    .filter(Boolean)
                    .join(', ')}
                </div>
                <div className="text-xs text-slate-600">
                  Phone: {data.company.phone || '—'} • Email: {data.company.email || '—'}
                </div>
                <div className="text-xs font-semibold text-slate-800">
                  GSTIN: {data.company.gstin || 'Unregistered'} {data.company.pan ? `• PAN: ${data.company.pan}` : ''}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="rounded bg-slate-900 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-white">
                {data.documentTitle}
              </div>
              <div className="mt-1.5 text-xs text-slate-500">
                Generated: {data.generatedAt.slice(0, 19).replace('T', ' ')}
              </div>
              {data.invoice && (
                <div className="mt-0.5 font-mono text-xs font-bold text-slate-900">
                  Invoice: {data.invoice.invoiceNumber}
                </div>
              )}
              {data.booking && (
                <div className="font-mono text-xs text-slate-700">
                  Job: {data.booking.jobCode || '—'} • Booking: {data.booking.bookingNumber}
                </div>
              )}
            </div>
          </div>

          {data.invoice?.status === 'CANCELLED' && (
            <div className="my-3 rounded-lg border-2 border-red-600 bg-red-50 p-2.5 text-center text-sm font-black uppercase tracking-widest text-red-700">
              CANCELLED INVOICE — {data.invoice.cancelReason || 'VOID'}
            </div>
          )}

          {/* Customer & Job / Technician Info Grid */}
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {data.customer && (
              <div className="break-inside-avoid rounded-lg border border-slate-200 p-3 text-xs">
                <div className="mb-1.5 font-bold uppercase tracking-wider text-slate-500">
                  Customer Information
                </div>
                <div className="font-bold text-slate-900">{data.customer.name} ({data.customer.code})</div>
                <div>Mobile: {data.customer.phone || '—'} • Email: {data.customer.email || '—'}</div>
                <div>Address: {data.customer.address || data.customer.city || '—'}</div>
                <div>Service Location: {data.booking?.serviceAddress || data.customer.address || '—'}</div>
                <div>GSTIN: {data.customer.gstin || 'Unregistered'}</div>
              </div>
            )}

            {data.booking && (
              <div className="break-inside-avoid rounded-lg border border-slate-200 p-3 text-xs">
                <div className="mb-1.5 font-bold uppercase tracking-wider text-slate-500">
                  Job & Appointment Information
                </div>
                <div><strong>Job ID:</strong> {data.booking.jobCode || '—'} | <strong>Booking ID:</strong> {data.booking.bookingNumber}</div>
                <div><strong>Category:</strong> {data.booking.serviceCategory || data.booking.serviceItem?.category || 'GENERAL_HANDYMAN'} | <strong>Priority:</strong> {data.booking.priority}</div>
                <div><strong>Status:</strong> {data.booking.status} | <strong>Created:</strong> {formatDate(data.booking.createdAt)}</div>
                <div><strong>Appointment:</strong> {data.booking.scheduledAt?.replace('T', ' ').slice(0, 16)}</div>
                <div><strong>Description:</strong> {data.booking.title}</div>
              </div>
            )}
          </div>

          {data.technician && (
            <div className="mt-4 break-inside-avoid rounded-lg border border-slate-200 p-3 text-xs">
              <div className="mb-1 font-bold uppercase tracking-wider text-slate-500">
                Technician Information
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div><strong>Name:</strong> {data.technician.fullName}</div>
                <div><strong>Tech ID:</strong> {data.technician.code}</div>
                <div><strong>Contact:</strong> {data.technician.phone || '—'}</div>
                <div><strong>Assigned:</strong> {formatDate(data.booking?.assignedAt)}</div>
                <div><strong>Check-In:</strong> {data.booking?.checkInAt ? String(data.booking.checkInAt).replace('T', ' ').slice(0, 16) : '—'}</div>
                <div><strong>Check-Out:</strong> {data.booking?.checkOutAt ? String(data.booking.checkOutAt).replace('T', ' ').slice(0, 16) : '—'}</div>
              </div>
            </div>
          )}

          {/* Work Details Section */}
          {data.booking && (
            <div className="mt-4 break-inside-avoid rounded-lg border border-slate-200 p-3 text-xs">
              <div className="mb-1.5 font-bold uppercase tracking-wider text-slate-500">
                Work & Inspection Details
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                <div><strong>Customer Complaint:</strong> {data.booking.customerComplaint || '—'}</div>
                <div><strong>Inspection Findings:</strong> {data.booking.inspectionFindings || '—'}</div>
                <div><strong>Work Performed:</strong> {data.booking.workPerformed || '—'}</div>
                <div><strong>Additional Work Approved:</strong> {data.booking.additionalWorkApproved || '—'}</div>
                <div><strong>Technician Remarks:</strong> {data.booking.technicianRemarks || '—'}</div>
                <div><strong>Customer Remarks:</strong> {data.booking.customerRemarks || '—'}</div>
              </div>
            </div>
          )}

          {/* Quotation / Approved Estimate Block */}
          {data.quotation && (
            <div className="mt-4 break-inside-avoid rounded-lg border border-slate-200 p-3 text-xs">
              <div className="flex items-center justify-between">
                <div className="font-bold uppercase tracking-wider text-slate-500">
                  Quotation / Estimate ({data.quotation.quotationNumber})
                </div>
                <span
                  className={`rounded px-2 py-0.5 font-bold ${
                    data.quotation.status === 'APPROVED'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {data.quotation.status === 'APPROVED'
                    ? `CUSTOMER APPROVED (${formatDate(data.quotation.approvedAt)})`
                    : data.quotation.status}
                </span>
              </div>
              {Array.isArray(data.quotation.items) && data.quotation.items.length > 0 && (
                <table className="mt-2 w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1 text-left">Description</th>
                      <th className="py-1 text-left">SAC/HSN</th>
                      <th className="py-1 text-right">Qty</th>
                      <th className="py-1 text-right">Unit Price</th>
                      <th className="py-1 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.quotation.items.map((it: any, idx: number) => (
                      <tr key={idx} className="border-b border-slate-100">
                        <td className="py-1">{it.description}</td>
                        <td className="py-1 font-mono">{it.hsnSac || '9954'}</td>
                        <td className="py-1 text-right">{it.qty}</td>
                        <td className="py-1 text-right">{formatINR(it.unitPrice)}</td>
                        <td className="py-1 text-right font-semibold">{formatINR(it.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* Materials & Spare Parts Table */}
          {data.booking?.materialsUsed?.length > 0 && (
            <div className="mt-4 break-inside-avoid">
              <div className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-500">
                Materials & Spare Parts Used
              </div>
              <table className="w-full border-collapse border border-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="border border-slate-200 px-2 py-1.5 text-left">Material (SKU)</th>
                    <th className="border border-slate-200 px-2 py-1.5 text-left">HSN</th>
                    <th className="border border-slate-200 px-2 py-1.5 text-right">Qty</th>
                    <th className="border border-slate-200 px-2 py-1.5 text-right">Rate</th>
                    <th className="border border-slate-200 px-2 py-1.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.booking.materialsUsed.map((m: any) => (
                    <tr key={m.id}>
                      <td className="border border-slate-200 px-2 py-1">{m.material.name} ({m.material.sku})</td>
                      <td className="border border-slate-200 px-2 py-1 font-mono">{m.material.hsnCode || '—'}</td>
                      <td className="border border-slate-200 px-2 py-1 text-right">{m.quantity} {m.material.uom}</td>
                      <td className="border border-slate-200 px-2 py-1 text-right">{formatINR(m.unitCost)}</td>
                      <td className="border border-slate-200 px-2 py-1 text-right font-semibold">{formatINR(m.totalCost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Before & After Photos */}
          {includePhotos &&
            (data.booking?.beforePhotos?.length > 0 || data.booking?.afterPhotos?.length > 0) && (
              <div className="mt-4 break-inside-avoid rounded-lg border border-slate-200 p-3 text-xs">
                <div className="mb-2 font-bold uppercase tracking-wider text-slate-500">
                  Before & After Job Photographs
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="mb-1 font-semibold text-slate-700">Before Work</div>
                    <div className="grid grid-cols-2 gap-2">
                      {(data.booking.beforePhotos || []).map((src: string, idx: number) => (
                        <img key={idx} src={src} alt={`Before ${idx + 1}`} className="h-28 w-full rounded border object-cover" />
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 font-semibold text-slate-700">After Completion</div>
                    <div className="grid grid-cols-2 gap-2">
                      {(data.booking.afterPhotos || []).map((src: string, idx: number) => (
                        <img key={idx} src={src} alt={`After ${idx + 1}`} className="h-28 w-full rounded border object-cover" />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

          {/* AMC / Warranty / Technician Earnings Specific Sections */}
          {data.amc && (
            <div className="mt-4 break-inside-avoid rounded-lg border border-slate-200 p-3 text-xs">
              <div className="mb-1 font-bold uppercase tracking-wider text-slate-500">
                AMC Contract & Visit Summary
              </div>
              <div><strong>Contract #:</strong> {data.amc.contractNumber} — {data.amc.title}</div>
              <div><strong>Period:</strong> {formatDate(data.amc.startDate)} to {formatDate(data.amc.endDate)} | <strong>Visits:</strong> {data.amc.usedVisits} / {data.amc.includedVisits}</div>
              <div><strong>Value:</strong> {formatINR(data.amc.contractValue)} ({data.amc.billingFrequency})</div>
            </div>
          )}

          {data.warranty && (
            <div className="mt-4 break-inside-avoid rounded-lg border border-slate-200 p-3 text-xs">
              <div className="mb-1 font-bold uppercase tracking-wider text-slate-500">
                Warranty Certificate
              </div>
              <div><strong>Warranty #:</strong> {data.warranty.warrantyNumber} ({data.warranty.warrantyType})</div>
              <div><strong>Scope:</strong> {data.warranty.itemOrWorkDescription}</div>
              <div><strong>Validity:</strong> {formatDate(data.warranty.startDate)} to {formatDate(data.warranty.endDate)} — <strong>Status:</strong> {data.warranty.status}</div>
            </div>
          )}

          {data.documentType === DocumentType.TECHNICIAN_EARNINGS_STATEMENT && data.technicianEarningsList?.length > 0 && (
            <div className="mt-4 break-inside-avoid">
              <div className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-500">
                Technician Earnings Statement
              </div>
              <table className="w-full border-collapse border border-slate-200 text-xs">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="border border-slate-200 px-2 py-1 text-left">Date</th>
                    <th className="border border-slate-200 px-2 py-1 text-left">Booking</th>
                    <th className="border border-slate-200 px-2 py-1 text-right">Job Value</th>
                    <th className="border border-slate-200 px-2 py-1 text-right">Earning</th>
                    <th className="border border-slate-200 px-2 py-1 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.technicianEarningsList.map((e: any) => (
                    <tr key={e.id}>
                      <td className="border border-slate-200 px-2 py-1">{formatDate(e.earningDate)}</td>
                      <td className="border border-slate-200 px-2 py-1">{e.booking?.bookingNumber} — {e.booking?.title}</td>
                      <td className="border border-slate-200 px-2 py-1 text-right">{formatINR(e.grossJobAmount)}</td>
                      <td className="border border-slate-200 px-2 py-1 text-right font-bold">{formatINR(e.earningAmount)}</td>
                      <td className="border border-slate-200 px-2 py-1 text-right">{e.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Financial & GST Breakdown */}
          {data.financial && (
            <div className="mt-4 break-inside-avoid rounded-lg border border-slate-300 p-3 text-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-bold uppercase tracking-wider text-slate-600">
                  Financial & GST Summary {data.invoice ? `(SAC/HSN: ${data.invoice.sacCode || '9954'})` : ''}
                </span>
                {data.invoice && (
                  <span className="font-semibold text-slate-800">
                    Status: {data.invoice.status}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-x-8 gap-y-1">
                <div className="flex justify-between"><span>Visiting Charges:</span><span>{formatINR(data.financial.visitingCharge)}</span></div>
                <div className="flex justify-between"><span>Taxable Amount:</span><span className="font-semibold">{formatINR(data.financial.taxableAmount)}</span></div>
                <div className="flex justify-between"><span>Labour Charges:</span><span>{formatINR(data.financial.labourCharge)}</span></div>
                <div className="flex justify-between"><span>CGST:</span><span>{formatINR(data.financial.cgstAmount)}</span></div>
                <div className="flex justify-between"><span>Material Charges:</span><span>{formatINR(data.financial.materialCharge)}</span></div>
                <div className="flex justify-between"><span>SGST:</span><span>{formatINR(data.financial.sgstAmount)}</span></div>
                <div className="flex justify-between"><span>Transportation + Additional:</span><span>{formatINR(data.financial.transportCharge + data.financial.additionalCharge)}</span></div>
                <div className="flex justify-between"><span>IGST:</span><span>{formatINR(data.financial.igstAmount)}</span></div>
                <div className="flex justify-between"><span>Discount:</span><span>-{formatINR(data.financial.discountAmount)}</span></div>
                <div className="flex justify-between border-t border-slate-300 pt-1 text-sm font-extrabold text-slate-950">
                  <span>Grand Total:</span><span>{formatINR(data.financial.totalAmount)}</span>
                </div>
                <div className="flex justify-between"><span>Advance / Paid:</span><span className="font-semibold text-emerald-700">{formatINR(data.financial.amountPaid)}</span></div>
                <div className="flex justify-between font-bold text-amber-800"><span>Outstanding Balance:</span><span>{formatINR(data.financial.outstandingBalance)}</span></div>
              </div>
              <div className="mt-2 border-t border-slate-200 pt-2">
                <strong>Amount in Words:</strong> {data.financial.amountInWords}
              </div>
            </div>
          )}

          {/* Payment Receipts Table */}
          {data.invoice?.payments?.length > 0 && (
            <div className="mt-4 break-inside-avoid">
              <div className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-500">
                Payment Receipts
              </div>
              <table className="w-full border-collapse border border-slate-200 text-xs">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="border border-slate-200 px-2 py-1 text-left">Payment Date</th>
                    <th className="border border-slate-200 px-2 py-1 text-left">Mode</th>
                    <th className="border border-slate-200 px-2 py-1 text-left">Reference #</th>
                    <th className="border border-slate-200 px-2 py-1 text-right">Amount Paid</th>
                  </tr>
                </thead>
                <tbody>
                  {data.invoice.payments.map((p: any) => (
                    <tr key={p.id}>
                      <td className="border border-slate-200 px-2 py-1">{formatDate(p.paymentDate)}</td>
                      <td className="border border-slate-200 px-2 py-1">{p.paymentMode}</td>
                      <td className="border border-slate-200 px-2 py-1 font-mono">{p.referenceNo || '—'}</td>
                      <td className="border border-slate-200 px-2 py-1 text-right font-bold">{formatINR(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Bank, UPI & Completion Signatures */}
          {(data.company.bankName || data.company.upiId) && (
            <div className="mt-4 break-inside-avoid rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="font-bold text-slate-700">Bank & UPI Payment Details</div>
              <div>
                Bank: {data.company.bankName || '—'} | Account: {data.company.bankAccountNo || '—'} | IFSC: {data.company.bankIfsc || '—'} | UPI: {data.company.upiId || '—'}
              </div>
            </div>
          )}

          <div className="mt-8 grid grid-cols-3 gap-6 break-inside-avoid border-t border-slate-200 pt-6 text-center text-xs text-slate-600">
            <div>
              <div className="mb-6 font-semibold text-slate-800">
                {data.booking?.customerConfirmed ? '✓ Customer Confirmed' : 'Customer Confirmation'}
              </div>
              <div className="border-t border-slate-400 pt-1">Customer Signature</div>
            </div>
            <div>
              <div className="mb-6 font-semibold text-slate-800">
                {data.technician?.fullName || 'Technician'}
              </div>
              <div className="border-t border-slate-400 pt-1">Technician Signature</div>
            </div>
            <div>
              <div className="mb-6 font-semibold text-slate-800">
                {data.booking?.adminApproved ? `✓ Approved (${formatDate(data.booking.adminApprovedAt)})` : 'For ' + data.company.name}
              </div>
              <div className="border-t border-slate-400 pt-1">Authorized Signatory</div>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-200 pt-2 text-center text-[10px] text-slate-400">
            {data.company.name} • {data.documentTitle} • System-generated verified record
          </div>
        </div>
      )}
    </div>
  );
}
