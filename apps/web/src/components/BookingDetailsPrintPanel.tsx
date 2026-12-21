'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  IndianRupee,
  Plus,
  Printer,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { DOCUMENT_TYPE_LABELS, DocumentType } from '@buildtrack/shared';
import { apiFetch, formatDate, formatINR } from '@/lib/api';
import {
  DocumentPrintModal,
  DocumentRequestParams,
  downloadDocumentPdf,
} from './DocumentPrintModal';

export function BookingDetailsPrintPanel({
  booking,
  materials = [],
  onClose,
  onSaved,
}: {
  booking: any;
  materials?: any[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [serviceCategory, setServiceCategory] = useState(
    booking.serviceCategory || booking.serviceItem?.category || 'GENERAL_HANDYMAN',
  );
  const [priority, setPriority] = useState(booking.priority || 'NORMAL');
  const [customerComplaint, setCustomerComplaint] = useState(booking.customerComplaint || '');
  const [inspectionFindings, setInspectionFindings] = useState(booking.inspectionFindings || '');
  const [workPerformed, setWorkPerformed] = useState(booking.workPerformed || '');
  const [additionalWorkApproved, setAdditionalWorkApproved] = useState(booking.additionalWorkApproved || '');
  const [visitingCharge, setVisitingCharge] = useState(String(booking.visitingCharge ?? 0));
  const [labourCharge, setLabourCharge] = useState(String(booking.labourCharge ?? 0));
  const [transportCharge, setTransportCharge] = useState(String(booking.transportCharge ?? 0));
  const [additionalCharge, setAdditionalCharge] = useState(String(booking.additionalCharge ?? 0));
  const [discountAmount, setDiscountAmount] = useState(String(booking.discountAmount ?? 0));
  const [advanceReceived, setAdvanceReceived] = useState(String(booking.advanceReceived ?? 0));
  const [technicianRemarks, setTechnicianRemarks] = useState(booking.technicianRemarks || '');
  const [customerRemarks, setCustomerRemarks] = useState(booking.customerRemarks || '');
  const [customerConfirmed, setCustomerConfirmed] = useState(Boolean(booking.customerConfirmed));
  const [adminApproved, setAdminApproved] = useState(Boolean(booking.adminApproved));
  const [beforePhotos, setBeforePhotos] = useState<string[]>(booking.beforePhotos || []);
  const [afterPhotos, setAfterPhotos] = useState<string[]>(booking.afterPhotos || []);

  const [selectedDocType, setSelectedDocType] = useState<DocumentType>(
    DocumentType.JOB_DETAILS_REPORT,
  );
  const [previewParams, setPreviewParams] = useState<DocumentRequestParams | null>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Quotation line builder state (materials & custom items)
  const [quoteItems, setQuoteItems] = useState<
    Array<{
      description: string;
      hsnSac: string;
      itemType: 'MATERIAL' | 'SERVICE';
      materialId?: string;
      qty: number;
      unitPrice: number;
    }>
  >([]);
  const [qSelectedMatId, setQSelectedMatId] = useState('');
  const [qItemDesc, setQItemDesc] = useState('');
  const [qItemHsn, setQItemHsn] = useState('9954');
  const [qItemType, setQItemType] = useState<'MATERIAL' | 'SERVICE'>('MATERIAL');
  const [qItemQty, setQItemQty] = useState('1');
  const [qItemRate, setQItemRate] = useState('');

  const today = new Date().toISOString().slice(0, 10);

  const activeInvoice = (booking.invoices || []).find((i: any) => i.status !== 'CANCELLED');
  const netBookingTotal =
    Number(visitingCharge || 0) +
    Number(labourCharge || 0) +
    Number(booking.materialCharge || 0) +
    Number(transportCharge || 0) +
    Number(additionalCharge || 0) -
    Number(discountAmount || 0);

  const loadLogs = () => {
    apiFetch<any[]>(`/documents/logs?entityId=${booking.id}`)
      .then(setLogs)
      .catch(() => {});
  };

  useEffect(() => {
    loadLogs();
  }, [booking.id]);

  const handlePhotoUpload = (
    files: FileList | null,
    setter: React.Dispatch<React.SetStateAction<string[]>>,
  ) => {
    if (!files) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setter((prev) => [...prev, reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      await apiFetch(`/services/bookings/${booking.id}/details`, {
        method: 'PATCH',
        body: JSON.stringify({
          serviceCategory,
          priority,
          customerComplaint,
          inspectionFindings,
          workPerformed,
          additionalWorkApproved,
          visitingCharge: Number(visitingCharge || 0),
          labourCharge: Number(labourCharge || 0),
          transportCharge: Number(transportCharge || 0),
          additionalCharge: Number(additionalCharge || 0),
          discountAmount: Number(discountAmount || 0),
          advanceReceived: Number(advanceReceived || 0),
          technicianRemarks,
          customerRemarks,
          customerConfirmed,
          adminApproved,
          beforePhotos,
          afterPhotos,
        }),
      });
      setMsg('Job details, financials, and photos saved.');
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save job details');
    }
  };

  const handleAddQuoteLine = () => {
    if (!qItemDesc.trim() || Number(qItemQty) <= 0 || Number(qItemRate) < 0) return;
    setQuoteItems((prev) => [
      ...prev,
      {
        description: qItemDesc.trim(),
        hsnSac: qItemHsn.trim() || '9954',
        itemType: qItemType,
        materialId: qSelectedMatId || undefined,
        qty: Number(qItemQty),
        unitPrice: Number(qItemRate || 0),
      },
    ]);
    setQSelectedMatId('');
    setQItemDesc('');
    setQItemRate('');
    setQItemQty('1');
  };

  const handleCreateEstimate = async () => {
    setError(null);
    setMsg(null);
    try {
      const quoteMatTotal = quoteItems
        .filter((i) => i.itemType === 'MATERIAL')
        .reduce((s, i) => s + i.qty * i.unitPrice, 0);
      const quoteSvcTotal = quoteItems
        .filter((i) => i.itemType !== 'MATERIAL')
        .reduce((s, i) => s + i.qty * i.unitPrice, 0);

      const finalLabour = Number(labourCharge || 0) + quoteSvcTotal;
      const finalMaterial = Number(booking.materialCharge || 0) + quoteMatTotal;

      const payloadItems =
        quoteItems.length > 0
          ? quoteItems
          : [
              {
                description: booking.title,
                hsnSac: '9954',
                itemType: 'SERVICE',
                qty: 1,
                unitPrice:
                  Number(visitingCharge || 0) +
                  finalLabour +
                  finalMaterial +
                  Number(transportCharge || 0) +
                  Number(additionalCharge || 0),
              },
            ];

      await apiFetch(`/services/bookings/${booking.id}/quotations`, {
        method: 'POST',
        body: JSON.stringify({
          quotationDate: today,
          visitingCharge: Number(visitingCharge || 0),
          labourCharge: finalLabour,
          materialCharge: finalMaterial,
          transportCharge: Number(transportCharge || 0),
          additionalCharge: Number(additionalCharge || 0),
          discountAmount: Number(discountAmount || 0),
          gstRate: Number(booking.serviceItem?.gstRate ?? 18),
          items: payloadItems,
        }),
      });
      setQuoteItems([]);
      setMsg('Service Quotation / Estimate created with line items.');
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create quotation');
    }
  };

  const handleGenerateInvoice = async () => {
    setError(null);
    setMsg(null);
    try {
      const inv = await apiFetch<any>(`/services/bookings/${booking.id}/invoice`, {
        method: 'POST',
        body: JSON.stringify({
          invoiceDate: today,
          gstRate: Number(booking.serviceItem?.gstRate ?? 18),
          autoComplete: booking.status !== 'COMPLETED',
        }),
      });
      setMsg(`GST Invoice ${inv.invoiceNumber} generated & posted to accounting.`);
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate invoice');
    }
  };

  const [paymentDate, setPaymentDate] = useState(today);
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'BANK' | 'CHEQUE' | 'CARD'>('UPI');
  const [paymentRef, setPaymentRef] = useState('');
  const [customPayAmount, setCustomPayAmount] = useState('');

  const handleCollectPayment = async (amount: number) => {
    if (!activeInvoice) return;
    setError(null);
    setMsg(null);
    try {
      await apiFetch(`/services/invoices/${activeInvoice.id}/pay`, {
        method: 'POST',
        body: JSON.stringify({
          paymentDate: paymentDate || today,
          amount,
          paymentMode,
          referenceNo: paymentRef.trim() || undefined,
          idempotencyKey: `job-pay-${activeInvoice.id}-${Date.now()}`,
        }),
      });
      setMsg(
        `Payment of ${formatINR(amount)} via ${paymentMode} on ${paymentDate || today} recorded on ${activeInvoice.invoiceNumber}. You can now print the Payment Receipt.`,
      );
      setPaymentRef('');
      setCustomPayAmount('');
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment recording failed');
    }
  };

  const handleApproveEstimate = async (quotationId: string) => {
    setError(null);
    setMsg(null);
    try {
      await apiFetch(`/services/quotations/${quotationId}/approve`, {
        method: 'POST',
        body: JSON.stringify({ approvedByCustomerName: booking.customer?.name }),
      });
      setMsg('Estimate marked as Customer Approved.');
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve quotation');
    }
  };

  const triggerDownload = async (docType: DocumentType) => {
    setError(null);
    try {
      await downloadDocumentPdf({ documentType: docType, bookingId: booking.id });
      loadLogs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF download failed');
    }
  };

  return (
    <div className="mt-4 space-y-5 rounded-xl border border-slate-300 bg-slate-50 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <div className="text-base font-bold text-slate-900">
            Job Details, Estimates & Document Center — {booking.jobCode || booking.bookingNumber}
          </div>
          <div className="text-xs text-slate-500">
            Booking: {booking.bookingNumber} • Customer: {booking.customer?.name} • Tech: {booking.technician?.fullName || 'Unassigned'}
          </div>
        </div>
        <button
          onClick={onClose}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
        >
          <X className="h-3.5 w-3.5" /> Close Panel
        </button>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-700">{msg}</div>}

      {/* Admin Print & Document Action Bar */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[260px] flex-1">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Select Document Type (16 Admin Formats)
            </label>
            <select
              value={selectedDocType}
              onChange={(e) => setSelectedDocType(e.target.value as DocumentType)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
            >
              {Object.values(DocumentType).map((dt) => (
                <option key={dt} value={dt}>
                  {DOCUMENT_TYPE_LABELS[dt]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-2 pt-4">
            <button
              type="button"
              onClick={() => setPreviewParams({ documentType: selectedDocType, bookingId: booking.id })}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white"
            >
              <Eye className="h-3.5 w-3.5" /> Preview Document
            </button>
            <button
              type="button"
              onClick={() => triggerDownload(selectedDocType)}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950"
            >
              <Download className="h-3.5 w-3.5" /> Download PDF
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => setPreviewParams({ documentType: DocumentType.JOB_DETAILS_REPORT, bookingId: booking.id })}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100"
          >
            <Printer className="h-3.5 w-3.5" /> Print Job Details
          </button>
          <button
            type="button"
            onClick={() => setPreviewParams({ documentType: DocumentType.CUSTOMER_INVOICE, bookingId: booking.id })}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100"
          >
            <Printer className="h-3.5 w-3.5" /> Print Invoice
          </button>
          <button
            type="button"
            onClick={() => setPreviewParams({ documentType: DocumentType.SERVICE_QUOTATION, bookingId: booking.id })}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100"
          >
            <Printer className="h-3.5 w-3.5" /> Print Quotation
          </button>
          <button
            type="button"
            onClick={() => setPreviewParams({ documentType: DocumentType.PAYMENT_RECEIPT, bookingId: booking.id })}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100"
          >
            <Printer className="h-3.5 w-3.5" /> Print Payment Receipt
          </button>
          <button
            type="button"
            onClick={() => triggerDownload(DocumentType.JOB_DETAILS_REPORT)}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100"
          >
            <Download className="h-3.5 w-3.5" /> Download Job Report
          </button>
          <button
            type="button"
            onClick={() => setPreviewParams({ documentType: DocumentType.TECHNICIAN_WORK_REPORT, bookingId: booking.id })}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100"
          >
            <Printer className="h-3.5 w-3.5" /> Print Technician Report
          </button>
          {!activeInvoice && booking.status !== 'CANCELLED' && (
            <button
              type="button"
              onClick={handleGenerateInvoice}
              disabled={netBookingTotal <= 0}
              title={netBookingTotal <= 0 ? 'Enter Visiting/Labour/Material charges above ₹0 first' : 'Generate GST Invoice'}
              className="inline-flex items-center gap-1 rounded bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <FileText className="h-3.5 w-3.5" />
              {booking.status === 'COMPLETED' ? 'Generate Invoice' : 'Complete & Generate Invoice'}
            </button>
          )}
          {activeInvoice && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2">
              <span className="inline-flex items-center rounded bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                {activeInvoice.invoiceNumber}: {formatINR(activeInvoice.totalAmount)} ({activeInvoice.status})
              </span>
              {Number(activeInvoice.totalAmount) - Number(activeInvoice.paidAmount) > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    aria-label="Payment Mode"
                    value={paymentMode}
                    onChange={(e) =>
                      setPaymentMode(e.target.value as 'CASH' | 'UPI' | 'BANK' | 'CHEQUE' | 'CARD')
                    }
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium"
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK">Bank Transfer</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="CARD">Card</option>
                  </select>
                  <input
                    type="date"
                    aria-label="Payment Date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="UTR / Cheque / Ref #"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    className="w-32 rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    placeholder="₹ Custom"
                    value={customPayAmount}
                    onChange={(e) => setCustomPayAmount(e.target.value)}
                    className="w-24 rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                  {Number(customPayAmount) > 0 && (
                    <button
                      type="button"
                      onClick={() => handleCollectPayment(Number(customPayAmount))}
                      className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      Pay {formatINR(Number(customPayAmount))}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      handleCollectPayment(
                        Math.round(
                          ((Number(activeInvoice.totalAmount) - Number(activeInvoice.paidAmount)) / 2) *
                            100,
                        ) / 100,
                      )
                    }
                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold hover:bg-slate-50"
                  >
                    Collect 50%
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCollectPayment(
                        Math.round(
                          (Number(activeInvoice.totalAmount) - Number(activeInvoice.paidAmount)) *
                            100,
                        ) / 100,
                      )
                    }
                    className="inline-flex items-center gap-1 rounded bg-slate-950 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <IndianRupee className="h-3 w-3" /> Collect Full (
                    {formatINR(Number(activeInvoice.totalAmount) - Number(activeInvoice.paidAmount))})
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Quotations / Estimates with Material Line Builder */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-700">
            Service Quotations / Estimates ({booking.quotations?.length || 0})
          </div>
          <button
            type="button"
            onClick={handleCreateEstimate}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <FileText className="h-3.5 w-3.5" /> Create Quotation / Estimate
          </button>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-600">
            Add Materials / Items to Quotation
          </div>
          <div className="grid gap-2 sm:grid-cols-6">
            <select
              value={qSelectedMatId}
              onChange={(e) => {
                setQSelectedMatId(e.target.value);
                const mat = materials.find((m) => m.id === e.target.value);
                if (mat) {
                  setQItemDesc(`${mat.name} (${mat.uom})`);
                  setQItemHsn(mat.hsnCode || '9954');
                  setQItemType('MATERIAL');
                  setQItemRate(String(mat.standardRate ?? 0));
                }
              }}
              className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs sm:col-span-2"
            >
              <option value="">Pick Material Master (or type custom)...</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.uom}) — {formatINR(m.standardRate)}
                </option>
              ))}
            </select>
            <input
              placeholder="Item / Material Description"
              value={qItemDesc}
              onChange={(e) => setQItemDesc(e.target.value)}
              className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
            />
            <select
              value={qItemType}
              onChange={(e) => setQItemType(e.target.value as any)}
              className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
            >
              <option value="MATERIAL">MATERIAL</option>
              <option value="SERVICE">SERVICE / LABOUR</option>
            </select>
            <div className="flex gap-1">
              <input
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Qty"
                value={qItemQty}
                onChange={(e) => setQItemQty(e.target.value)}
                className="w-1/2 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
              />
              <div className="relative w-1/2">
                <span className="pointer-events-none absolute left-1.5 top-1.5 text-xs text-slate-500">₹</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Rate"
                  value={qItemRate}
                  onChange={(e) => setQItemRate(e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white py-1.5 pl-4 pr-1.5 text-xs"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={handleAddQuoteLine}
              className="inline-flex items-center justify-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100"
            >
              <Plus className="h-3.5 w-3.5" /> Add Line
            </button>
          </div>

          {quoteItems.length > 0 && (
            <div className="mt-2 space-y-1 text-xs">
              {quoteItems.map((it, idx) => (
                <div key={idx} className="flex items-center justify-between rounded bg-white px-2.5 py-1.5 border border-slate-200">
                  <span>
                    <strong className="text-[11px] text-amber-700">[{it.itemType}]</strong> {it.description} — {it.qty} × {formatINR(it.unitPrice)} = <strong>{formatINR(it.qty * it.unitPrice)}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuoteItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-red-600 hover:text-red-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        {booking.quotations?.length > 0 && (
          <div className="mt-2 divide-y divide-slate-100 text-xs">
            {booking.quotations.map((q: any) => (
              <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <span className="font-mono font-bold">{q.quotationNumber}</span> • {formatDate(q.quotationDate)} •{' '}
                  <span className="font-semibold">{formatINR(q.totalAmount)}</span> •{' '}
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold">{q.status}</span>
                </div>
                {q.status !== 'APPROVED' && (
                  <button
                    type="button"
                    onClick={() => handleApproveEstimate(q.id)}
                    className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                  >
                    <CheckCircle2 className="h-3 w-3" /> Mark Customer Approved
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Complete Job Details Form */}
      <form onSubmit={handleSaveDetails} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="text-xs font-bold uppercase tracking-wide text-slate-700">
          Edit Job Inspection, Work, Financial & Photo Records
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Job Category</label>
            <select value={serviceCategory} onChange={(e) => setServiceCategory(e.target.value)} className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs">
              <option value="PLUMBING">Plumbing</option>
              <option value="ELECTRICAL">Electrical</option>
              <option value="CARPENTRY">Carpentry</option>
              <option value="HVAC">HVAC / AC</option>
              <option value="PAINTING">Painting</option>
              <option value="WATERPROOFING">Waterproofing</option>
              <option value="APPLIANCE">Appliance Repair</option>
              <option value="CIVIL">Civil & Masonry</option>
              <option value="GENERAL_HANDYMAN">General Handyman</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Job Priority</label>
            <select value={priority} onChange={(e) => setPriority(e.target.value)} className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs">
              <option value="LOW">LOW</option>
              <option value="NORMAL">NORMAL</option>
              <option value="HIGH">HIGH</option>
              <option value="URGENT">URGENT</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">Customer Complaint</label>
            <input
              placeholder="Customer Complaint"
              value={customerComplaint}
              onChange={(e) => setCustomerComplaint(e.target.value)}
              className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            placeholder="Inspection Findings"
            value={inspectionFindings}
            onChange={(e) => setInspectionFindings(e.target.value)}
            className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
          />
          <input
            placeholder="Work Performed"
            value={workPerformed}
            onChange={(e) => setWorkPerformed(e.target.value)}
            className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
          />
          <input
            placeholder="Additional Work Approved"
            value={additionalWorkApproved}
            onChange={(e) => setAdditionalWorkApproved(e.target.value)}
            className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
          />
        </div>

        <div className="grid gap-2 sm:grid-cols-6">
          {[
            ['Visiting (₹ INR)', visitingCharge, setVisitingCharge],
            ['Labour (₹ INR)', labourCharge, setLabourCharge],
            ['Transport (₹ INR)', transportCharge, setTransportCharge],
            ['Additional (₹ INR)', additionalCharge, setAdditionalCharge],
            ['Discount (₹ INR)', discountAmount, setDiscountAmount],
            ['Advance Recd (₹ INR)', advanceReceived, setAdvanceReceived],
          ].map(([label, val, setter]: any) => (
            <div key={label}>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">{label}</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={val}
                onChange={(e) => setter(e.target.value)}
                className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
              />
            </div>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            placeholder="Technician Remarks"
            value={technicianRemarks}
            onChange={(e) => setTechnicianRemarks(e.target.value)}
            className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
          />
          <input
            placeholder="Customer Remarks"
            value={customerRemarks}
            onChange={(e) => setCustomerRemarks(e.target.value)}
            className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Before Job Photos ({beforePhotos.length} attached)
            </label>
            <input type="file" accept="image/*" multiple onChange={(e) => handlePhotoUpload(e.target.files, setBeforePhotos)} className="text-xs" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              After Job Photos ({afterPhotos.length} attached)
            </label>
            <input type="file" accept="image/*" multiple onChange={(e) => handlePhotoUpload(e.target.files, setAfterPhotos)} className="text-xs" />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex gap-4 text-xs">
            <label className="flex items-center gap-1.5 font-medium">
              <input type="checkbox" checked={customerConfirmed} onChange={(e) => setCustomerConfirmed(e.target.checked)} />
              Customer Confirmed
            </label>
            <label className="flex items-center gap-1.5 font-medium">
              <input type="checkbox" checked={adminApproved} onChange={(e) => setAdminApproved(e.target.checked)} />
              Admin Approved
            </label>
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white">
            <Save className="h-3.5 w-3.5" /> Save Job Details
          </button>
        </div>
      </form>

      {logs.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs">
          <div className="mb-2 font-bold uppercase tracking-wide text-slate-600">
            Document Access History ({logs.length})
          </div>
          <div className="max-h-32 overflow-y-auto divide-y divide-slate-100">
            {logs.map((l) => (
              <div key={l.id} className="flex justify-between py-1">
                <span>{l.documentType} — <strong>{l.action}</strong></span>
                <span className="font-mono text-slate-500">{String(l.createdAt).replace('T', ' ').slice(0, 19)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {previewParams && (
        <DocumentPrintModal
          params={previewParams}
          onClose={() => {
            setPreviewParams(null);
            loadLogs();
          }}
        />
      )}
    </div>
  );
}
