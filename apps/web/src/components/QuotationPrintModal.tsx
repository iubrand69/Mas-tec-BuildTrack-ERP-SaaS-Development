'use client';

import React, { useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { amountInWordsINR, QUOTATION_SCOPE_KEYS, roundMoney } from '@buildtrack/shared';
import { API_BASE, formatDate, formatINR, getStoredToken } from '@/lib/api';

const FORMAT_OPTIONS = [
  { value: 'DETAILED', label: 'Detailed' },
  { value: 'TURNKEY_SQFT', label: 'Turnkey Package (Per Sq. Ft.)' },
  { value: 'SUMMARY', label: 'Summary' },
  { value: 'ITEM_WISE', label: 'Item-Wise' },
  { value: 'LABOUR_ONLY', label: 'Labour-Only' },
  { value: 'MATERIAL_ONLY', label: 'Material-Only' },
  { value: 'LUMP_SUM', label: 'Lump-Sum' },
] as const;

export type PrintFormatOption = (typeof FORMAT_OPTIONS)[number]['value'];

export async function downloadQuotationPdf(quotationId: string, filename: string, format: string) {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}/quotations/${quotationId}/pdf?format=${format}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error('Failed to generate Quotation PDF');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function QuotationPrintModal({
  quotation,
  initialFormat,
  onClose,
}: {
  quotation: any;
  initialFormat?: PrintFormatOption;
  onClose: () => void;
}) {
  const [format, setFormat] = useState<PrintFormatOption>(
    initialFormat || quotation?.pricingFormat || 'DETAILED',
  );
  const [downloading, setDownloading] = useState(false);

  if (!quotation) return null;

  const company = quotation.company || {};
  const rawSnap = quotation.customerSnapshot || {};
  const snap =
    rawSnap?.id && quotation.customer?.id && rawSnap.id !== quotation.customer.id
      ? quotation.customer
      : { ...(quotation.customer || {}), ...rawSnap };
  const divDetails = quotation.divisionDetails || {};
  const scope = quotation.scopeSections || {};
  const customClauses = Array.isArray(quotation.customClauses) ? quotation.customClauses : [];
  const sections = Array.isArray(quotation.sections) ? quotation.sections : [];
  const items = Array.isArray(quotation.items) ? quotation.items : [];
  const attachments = (Array.isArray(quotation.attachments) ? quotation.attachments : []).filter(
    (a: any) => a.includeInPdf,
  );

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadQuotationPdf(
        quotation.id,
        `${quotation.quotationNumber}-V${quotation.versionNumber}-${format}.pdf`,
        format,
      );
    } finally {
      setDownloading(false);
    }
  };

  const renderRate = (it: any) =>
    format === 'LABOUR_ONLY'
      ? Number(it.labourRate || 0)
      : format === 'MATERIAL_ONLY'
        ? Number(it.materialRate || 0)
        : Number(it.unitRate || 0);

  const renderLineAmount = (it: any) =>
    format === 'LABOUR_ONLY' || format === 'MATERIAL_ONLY'
      ? roundMoney(Number(it.quantity || 0) * renderRate(it))
      : Number(it.lineTotal || 0);

  // Summary grouping
  const secMap = new Map(sections.map((s: any) => [s.id, s]));
  const summaryGroups = new Map<string, { label: string; count: number; total: number }>();
  for (const it of items) {
    const sec: any = it.sectionId ? secMap.get(it.sectionId) : null;
    const key = sec ? `${sec.roomName ? `${sec.roomName} — ` : ''}${sec.title}` : it.workCategory;
    const curr = summaryGroups.get(key) || { label: key, count: 0, total: 0 };
    curr.count += 1;
    curr.total = roundMoney(curr.total + Number(it.lineTotal || 0) - Number(it.discountAmount || 0));
    summaryGroups.set(key, curr);
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/75 p-4 print:static print:bg-white print:p-0">
      {/* Toolbar hidden on print */}
      <div className="mx-auto mb-4 flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-xl bg-white px-3 py-3 shadow-lg print:hidden sm:px-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {FORMAT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFormat(opt.value)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                format === opt.value
                  ? 'bg-slate-950 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" /> Print A4
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" /> {downloading ? 'Generating...' : 'Download PDF'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50"
          >
            <X className="h-3.5 w-3.5" /> Close
          </button>
        </div>
      </div>

      {/* A4 Sheet (strictly customer-safe; zero internal costs/margins) */}
      <div className="print-sheet mx-auto max-w-4xl overflow-x-hidden rounded-xl bg-white p-4 text-slate-900 shadow-xl print:max-w-none print:rounded-none print:p-6 print:shadow-none sm:p-8">
        {/* Header */}
        <div className="flex flex-col gap-3 border-b-2 border-slate-900 pb-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={company.logoUrl || '/mastec-logo.png'}
              alt={company.name || 'MasTec'}
              className="h-12 w-auto max-w-[130px] shrink-0 object-contain sm:h-14"
            />
            <div className="min-w-0">
              <h1 className="break-words text-lg font-extrabold text-slate-950 sm:text-xl">{company.name}</h1>
              <p className="break-words text-xs text-slate-600">
                {company.address} {company.city}
              </p>
              <p className="break-words text-xs text-slate-600">
                GSTIN: <strong>{company.gstin || 'N/A'}</strong> • Phone: {company.phone || '—'} • Email:{' '}
                {company.email || '—'}
              </p>
            </div>
          </div>
          <div className="shrink-0 text-left sm:text-right">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-700">
              {quotation.docMode === 'ESTIMATE' ? 'PROJECT COST ESTIMATE' : 'CUSTOMER QUOTATION'}
            </div>
            <div className="text-base font-extrabold text-slate-950 sm:text-lg">
              {quotation.quotationNumber} (V{quotation.versionNumber})
            </div>
            <div className="text-xs text-slate-600">
              Date: {formatDate(quotation.quotationDate)} • Valid Until: {formatDate(quotation.validUntil)}
            </div>
            <div className="mt-0.5 text-xs font-semibold text-slate-700">
              Format: {format.replace('_', ' ')} • Status: {quotation.status}
            </div>
          </div>
        </div>

        {/* Title */}
        <div className="mt-4">
          <h2 className="break-words text-base font-bold text-slate-950">{quotation.subject || quotation.projectName}</h2>
          {quotation.description && <p className="mt-1 break-words text-xs text-slate-600">{quotation.description}</p>}
        </div>

        {/* Customer + Project Grid */}
        <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
          <div className="overflow-hidden rounded-lg border border-slate-300 bg-white">
            <div className="border-b-2 border-amber-500 bg-slate-950 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white">
              Prepared For (Client Details)
            </div>
            <div className="divide-y divide-slate-100 px-3 py-1.5">
              <div className="flex justify-between gap-3 py-1">
                <span className="font-semibold text-slate-500">Client</span>
                <span className="text-right font-bold text-slate-950">{snap.name || quotation.customer?.name}</span>
              </div>
              {snap.companyName && (
                <div className="flex justify-between gap-3 py-1">
                  <span className="font-semibold text-slate-500">Company</span>
                  <span className="text-right text-slate-800">{snap.companyName}</span>
                </div>
              )}
              {snap.contactPerson && (
                <div className="flex justify-between gap-3 py-1">
                  <span className="font-semibold text-slate-500">Contact</span>
                  <span className="text-right text-slate-800">{snap.contactPerson}</span>
                </div>
              )}
              <div className="flex justify-between gap-3 py-1">
                <span className="font-semibold text-slate-500">Phone</span>
                <span className="text-right text-slate-800">{snap.phone || '—'}</span>
              </div>
              <div className="flex justify-between gap-3 py-1">
                <span className="font-semibold text-slate-500">Email</span>
                <span className="text-right text-slate-800">{snap.email || '—'}</span>
              </div>
              <div className="flex justify-between gap-3 py-1">
                <span className="font-semibold text-slate-500">GSTIN</span>
                <span className="text-right text-slate-800">{snap.gstin || 'Unregistered'}</span>
              </div>
              <div className="flex justify-between gap-3 py-1">
                <span className="font-semibold text-slate-500">Address</span>
                <span className="text-right text-slate-800">
                  {[snap.billingAddress || snap.address, snap.city, snap.pinCode].filter(Boolean).join(', ') || '—'}
                </span>
              </div>
            </div>
          </div>
          <div className="overflow-hidden rounded-lg border border-slate-300 bg-white">
            <div className="border-b-2 border-amber-500 bg-slate-950 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white">
              Quotation &amp; Project Reference
            </div>
            <div className="divide-y divide-slate-100 px-3 py-1.5">
              <div className="flex justify-between gap-3 py-1">
                <span className="font-semibold text-slate-500">Division</span>
                <span className="text-right font-semibold text-slate-900">
                  {String(quotation.division).replace('_', ' ')} ({quotation.status})
                </span>
              </div>
              <div className="flex justify-between gap-3 py-1">
                <span className="font-semibold text-slate-500">Project</span>
                <span className="text-right font-bold text-slate-950">{quotation.projectName}</span>
              </div>
              <div className="flex justify-between gap-3 py-1">
                <span className="font-semibold text-slate-500">Location</span>
                <span className="text-right text-slate-800">{quotation.projectLocation || snap.siteAddress || '—'}</span>
              </div>
              {divDetails.serviceCategory && (
                <div className="flex justify-between gap-3 py-1">
                  <span className="font-semibold text-slate-500">Service</span>
                  <span className="text-right text-slate-800">
                    {divDetails.serviceCategory} {divDetails.serviceName ? `— ${divDetails.serviceName}` : ''}
                  </span>
                </div>
              )}
              {divDetails.builtUpArea && (
                <div className="flex justify-between gap-3 py-1">
                  <span className="font-semibold text-slate-500">Plot / Built-up</span>
                  <span className="text-right text-slate-800">
                    {divDetails.plotArea || '—'} / {divDetails.builtUpArea}
                  </span>
                </div>
              )}
              {divDetails.renovationArea && (
                <div className="flex justify-between gap-3 py-1">
                  <span className="font-semibold text-slate-500">Renovation Area</span>
                  <span className="text-right text-slate-800">
                    {divDetails.renovationArea} ({divDetails.roomsCount || '—'} rooms)
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-3 py-1">
                <span className="font-semibold text-slate-500">Prepared By</span>
                <span className="text-right text-slate-800">{quotation.preparedBy?.fullName || '—'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Work Items */}
        <div className="mt-5">
          {format === 'LUMP_SUM' ? (
            <div className="rounded-lg border border-slate-200 p-4 text-xs">
              <div className="font-bold text-slate-900">Turnkey Lump-Sum Quotation Scope</div>
              <p className="mt-1 text-slate-600">
                Includes {items.length} itemized deliverables across {sections.length || 1} work section(s).
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-700">
                {(sections.length > 0 ? sections : [{ title: quotation.projectName }]).map(
                  (s: any, i: number) => (
                    <li key={i}>
                      <strong>{s.roomName ? `${s.roomName} — ` : ''}{s.title}</strong>
                      {s.notes ? `: ${s.notes}` : ''}
                    </li>
                  ),
                )}
              </ul>
            </div>
          ) : format === 'SUMMARY' ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] border-collapse border border-slate-300 text-xs">
                <thead className="bg-slate-900 text-white">
                  <tr>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">#</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Work Section / Category</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right">Items</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from(summaryGroups.values()).map((g, idx) => (
                    <tr key={idx}>
                      <td className="border border-slate-200 px-2 py-1.5">{idx + 1}</td>
                      <td className="border border-slate-200 px-2 py-1.5 font-semibold">{g.label}</td>
                      <td className="border border-slate-200 px-2 py-1.5 text-right">{g.count}</td>
                      <td className="border border-slate-200 px-2 py-1.5 text-right font-bold">
                        {formatINR(g.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-4">
              {(format === 'ITEM_WISE' || sections.length === 0
                ? [{ id: '__all__', title: 'Work Items Estimate', items }]
                : sections.map((sec: any) => ({
                    ...sec,
                    items: items.filter((it: any) => it.sectionId === sec.id),
                  }))
              )
                .filter((g: any) => g.items.length > 0)
                .map((group: any) => (
                  <div key={group.id} className="break-inside-avoid">
                    <div className="mb-1 text-xs font-bold uppercase tracking-wider text-amber-800">
                      {group.roomName ? `${group.roomName} — ` : ''}
                      {group.title}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[540px] border-collapse border border-slate-300 text-xs">
                      <thead className="bg-slate-900 text-white">
                        <tr>
                          <th className="border border-slate-300 px-2 py-1.5 text-left w-10">Sr</th>
                          <th className="border border-slate-300 px-2 py-1.5 text-left">
                            Description, Brand & Specifications
                          </th>
                          <th className="border border-slate-300 px-2 py-1.5 text-left w-20">Unit</th>
                          <th className="border border-slate-300 px-2 py-1.5 text-right w-16">Qty</th>
                          <th className="border border-slate-300 px-2 py-1.5 text-right w-24">Rate</th>
                          <th className="border border-slate-300 px-2 py-1.5 text-right w-28">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.items.map((it: any) => (
                          <tr key={it.id || it.srNo}>
                            <td className="border border-slate-200 px-2 py-1.5 font-semibold">{it.srNo}</td>
                            <td className="border border-slate-200 px-2 py-1.5">
                              <div className="font-semibold text-slate-900">{it.description}</div>
                              <div className="text-[11px] text-slate-600">
                                {[
                                  it.specifications,
                                  it.brandMaterial ? `Brand: ${it.brandMaterial}` : null,
                                  it.sizeDimensions ? `Size: ${it.sizeDimensions}` : null,
                                  it.colorFinish ? `Finish: ${it.colorFinish}` : null,
                                  it.warrantyText ? `Warranty: ${it.warrantyText}` : null,
                                ]
                                  .filter(Boolean)
                                  .join(' • ')}
                              </div>
                            </td>
                            <td className="border border-slate-200 px-2 py-1.5">
                              {it.customUnit || it.unit}
                            </td>
                            <td className="border border-slate-200 px-2 py-1.5 text-right">
                              {Number(it.quantity).toFixed(2)}
                            </td>
                            <td className="border border-slate-200 px-2 py-1.5 text-right">
                              {formatINR(renderRate(it))}
                            </td>
                            <td className="border border-slate-200 px-2 py-1.5 text-right font-bold">
                              {formatINR(renderLineAmount(it))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>

        {/* Financial Summary */}
        <div className="mt-5 grid gap-4 break-inside-avoid md:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
            <div>
              <strong>Amount in Words:</strong> {amountInWordsINR(Number(quotation.grandTotal))}
            </div>
            {(company.bankName || company.upiId) && (
              <div className="mt-2 border-t border-slate-200 pt-2 text-slate-700">
                <div className="font-bold text-slate-900">Bank & UPI Payment Details</div>
                {company.bankName && <div>Bank: {company.bankName}</div>}
                {company.bankAccountNo && <div>Account: {company.bankAccountNo}</div>}
                {company.bankIfsc && <div>IFSC: {company.bankIfsc}</div>}
                {company.upiId && <div>UPI ID: {company.upiId}</div>}
              </div>
            )}
          </div>
          <div className="rounded-lg border border-slate-300 p-3 text-xs space-y-1">
            <div className="flex justify-between">
              <span>Subtotal (incl. Transport & Other):</span>
              <span>{formatINR(quotation.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Total Discount:</span>
              <span>
                -{formatINR(Number(quotation.itemDiscountTotal) + Number(quotation.overallDiscountAmount))}
              </span>
            </div>
            <div className="flex justify-between font-semibold">
              <span>Taxable Value:</span>
              <span>{formatINR(quotation.taxableAmount)}</span>
            </div>
            {Number(quotation.cgstAmount) > 0 && (
              <div className="flex justify-between">
                <span>CGST:</span>
                <span>{formatINR(quotation.cgstAmount)}</span>
              </div>
            )}
            {Number(quotation.sgstAmount) > 0 && (
              <div className="flex justify-between">
                <span>SGST:</span>
                <span>{formatINR(quotation.sgstAmount)}</span>
              </div>
            )}
            {Number(quotation.igstAmount) > 0 && (
              <div className="flex justify-between">
                <span>IGST:</span>
                <span>{formatINR(quotation.igstAmount)}</span>
              </div>
            )}
            {Number(quotation.roundOffAmount) !== 0 && (
              <div className="flex justify-between">
                <span>Round Off:</span>
                <span>{formatINR(quotation.roundOffAmount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-300 pt-1.5 text-sm font-extrabold text-slate-950">
              <span>GRAND TOTAL:</span>
              <span>{formatINR(quotation.grandTotal)}</span>
            </div>
            {Number(quotation.advanceAmount) > 0 && (
              <>
                <div className="flex justify-between text-amber-800">
                  <span>Advance Payable ({Number(quotation.advancePercent)}%):</span>
                  <span>{formatINR(quotation.advanceAmount)}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Balance Amount:</span>
                  <span>{formatINR(quotation.balanceAmount)}</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Scope & Terms */}
        {(QUOTATION_SCOPE_KEYS.some((k) => scope[k.key]?.trim()) || customClauses.length > 0) && (
          <div className="mt-5 border-t border-slate-200 pt-4 text-xs">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-700">
              Scope of Work, Specifications & Terms
            </h3>
            <div className="grid gap-2 md:grid-cols-2">
              {QUOTATION_SCOPE_KEYS.filter((k) => scope[k.key]?.trim()).map((k) => (
                <div key={k.key} className="break-inside-avoid rounded border border-slate-100 bg-slate-50/70 p-2">
                  <div className="font-bold text-slate-900">{k.label}</div>
                  <div className="mt-0.5 whitespace-pre-wrap text-slate-600">{scope[k.key]}</div>
                </div>
              ))}
              {customClauses.map((c: any, idx: number) => (
                <div key={idx} className="break-inside-avoid rounded border border-slate-100 bg-slate-50/70 p-2">
                  <div className="font-bold text-slate-900">{c.title}</div>
                  <div className="mt-0.5 whitespace-pre-wrap text-slate-600">{c.content}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Included Attachments */}
        {attachments.length > 0 && (
          <div className="mt-5 border-t border-slate-200 pt-4 text-xs break-inside-avoid">
            <h3 className="mb-2 font-bold uppercase tracking-wider text-slate-700">
              Attached Drawings & Supporting Documents
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {attachments.map((att: any) => (
                <div key={att.id} className="rounded border border-slate-200 p-2">
                  <div className="font-semibold text-slate-900">
                    [{att.category}] {att.title}
                  </div>
                  <div className="text-[11px] text-slate-500">{att.fileName}</div>
                  {att.mimeType?.startsWith('image/') && att.fileDataUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={att.fileDataUrl}
                      alt={att.title}
                      className="mt-2 max-h-40 rounded object-contain"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Signatures */}
        <div className="mt-8 grid grid-cols-1 gap-8 border-t border-slate-200 pt-8 text-xs break-inside-avoid sm:grid-cols-2 sm:gap-12">
          <div>
            <div className="h-12 border-b border-slate-400" />
            <div className="mt-1 font-bold text-slate-900">For {company.name}</div>
            <div className="text-slate-500">Authorized Signatory</div>
          </div>
          <div>
            <div className="flex h-12 items-end justify-start border-b border-slate-400 pb-1">
              {quotation.approvals?.[0]?.signatureData?.startsWith('data:image/') && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={quotation.approvals[0].signatureData}
                  alt="Customer signature"
                  className="max-h-10 object-contain"
                />
              )}
            </div>
            <div className="mt-1 font-bold text-slate-900">Customer Acceptance & Signature</div>
            <div className="text-slate-500">
              {quotation.approvals?.[0]?.decision === 'ACCEPTED'
                ? `Accepted by ${quotation.approvals[0].customerName} on ${formatDate(quotation.approvals[0].decidedAt)}`
                : `Name: ${snap.name || ''} • Date: ______________`}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
