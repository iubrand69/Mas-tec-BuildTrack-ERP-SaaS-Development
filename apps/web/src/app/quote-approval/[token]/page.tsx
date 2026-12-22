'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { CheckCircle2, MessageSquare, XCircle } from 'lucide-react';
import { amountInWordsINR, QUOTATION_SCOPE_KEYS } from '@buildtrack/shared';
import { API_BASE, formatDate, formatINR } from '@/lib/api';
import { ThemeSelector } from '@/components/ThemeContext';

export default function PublicQuotationApprovalPage() {
  const params = useParams<{ token: string }>();
  const [quotation, setQuotation] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [comments, setComments] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);

  const load = async () => {
    try {
      const res = await fetch(`${API_BASE}/public/quotations/${params.token}`);
      if (!res.ok) throw new Error('Quotation link not found or expired');
      const data = await res.json();
      setQuotation(data);
      setCustomerName(data.customer?.name || '');
      setCustomerEmail(data.customer?.email || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load quotation');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.token]);

  const startDraw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    setDrawing(true);
  };

  const moveDraw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawing || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const rect = canvasRef.current.getBoundingClientRect();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0F172A';
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const clearCanvas = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx?.clearRect(0, 0, c.width, c.height);
  };

  const submitDecision = async (decision: 'ACCEPTED' | 'REJECTED' | 'UNDER_NEGOTIATION') => {
    setError(null);
    setMsg(null);
    if (!customerName.trim()) {
      setError('Please enter your Full Name to record your decision.');
      return;
    }
    const sigData = canvasRef.current ? canvasRef.current.toDataURL('image/png') : undefined;
    try {
      const res = await fetch(`${API_BASE}/public/quotations/${params.token}/decide`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision,
          customerName,
          customerEmail,
          comments,
          signatureData: sigData,
        }),
      });
      if (!res.ok) throw new Error('Decision submission failed');
      const updated = await res.json();
      setQuotation(updated);
      setMsg(`Thank you! Quotation status recorded as ${decision}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit decision');
    }
  };

  if (error && !quotation) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-app)] p-6">
        <div className="mb-4"><ThemeSelector /></div>
        <div className="rounded-xl border border-red-200 bg-[var(--bg-card)] p-6 text-sm text-red-700 shadow dark:border-red-900/50 dark:text-red-300">
          {error}
        </div>
      </div>
    );
  }

  if (!quotation) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-app)] text-sm text-[var(--text-secondary)]">
        Loading Quotation...
      </div>
    );
  }

  const scope = quotation.scopeSections || {};

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-end">
          <ThemeSelector variant="segmented" />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={quotation.company?.logoUrl || '/mastec-logo.png'}
                alt={quotation.company?.name || 'MasTec'}
                className="h-14 w-auto max-w-[130px] shrink-0 object-contain"
              />
              <div>
                <h1 className="text-xl font-extrabold text-slate-950">{quotation.company?.name}</h1>
                <p className="text-xs text-slate-500">
                  {quotation.company?.address} {quotation.company?.city} • GSTIN: {quotation.company?.gstin || 'N/A'}
                  {quotation.company?.phone ? ` • Ph: ${quotation.company.phone}` : ''}
                  {quotation.company?.email ? ` • Email: ${quotation.company.email}` : ''}
                </p>
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs font-bold uppercase text-amber-700">Customer Approval Portal</div>
              <div className="text-lg font-extrabold text-slate-950">
                {quotation.quotationNumber} (V{quotation.versionNumber})
              </div>
              <span className="inline-block rounded bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                {quotation.status}
              </span>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 text-xs">
            <div>
              <div className="font-bold text-slate-500 uppercase">Customer</div>
              <div className="font-bold text-slate-900">{quotation.customer?.name}</div>
              <div>Location: {quotation.projectLocation || quotation.customer?.address || '—'}</div>
            </div>
            <div>
              <div className="font-bold text-slate-500 uppercase">Project</div>
              <div className="font-bold text-slate-900">{quotation.projectName}</div>
              <div>
                Date: {formatDate(quotation.quotationDate)} • Valid Until: {formatDate(quotation.validUntil)}
              </div>
            </div>
          </div>

          {/* Itemized Estimate */}
          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead className="bg-slate-900 text-white">
                <tr>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Sr</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Work Description & Specs</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Unit</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">Qty</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">Rate</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {(quotation.items || []).map((it: any) => (
                  <tr key={it.id}>
                    <td className="border border-slate-200 px-2 py-1.5">{it.srNo}</td>
                    <td className="border border-slate-200 px-2 py-1.5">
                      <div className="font-semibold text-slate-900">{it.description}</div>
                      <div className="text-[11px] text-slate-500">
                        {[it.specifications, it.brandMaterial, it.warrantyText].filter(Boolean).join(' • ')}
                      </div>
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5">{it.customUnit || it.unit}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-right">{Number(it.quantity).toFixed(2)}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-right">{formatINR(it.unitRate)}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-right font-bold">{formatINR(it.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-col items-end text-xs space-y-1">
            <div>Subtotal: <strong>{formatINR(quotation.subtotal)}</strong></div>
            <div>GST: <strong>{formatINR(quotation.totalTax)}</strong></div>
            <div className="text-base font-extrabold text-slate-950">
              Grand Total: {formatINR(quotation.grandTotal)}
            </div>
            <div className="text-[11px] text-slate-500">{amountInWordsINR(Number(quotation.grandTotal))}</div>
          </div>

          {QUOTATION_SCOPE_KEYS.some((k) => scope[k.key]?.trim()) && (
            <div className="mt-5 border-t border-slate-200 pt-4 text-xs space-y-1.5">
              <div className="font-bold text-slate-900">Scope & Terms</div>
              {QUOTATION_SCOPE_KEYS.filter((k) => scope[k.key]?.trim()).map((k) => (
                <div key={k.key}>
                  <strong>{k.label}:</strong> {scope[k.key]}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Customer Decision & Signature Box */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">Approve or Respond to Quotation</h2>
          {error && <div className="rounded bg-red-50 p-3 text-xs text-red-700">{error}</div>}
          {msg && <div className="rounded bg-emerald-50 p-3 text-xs text-emerald-700">{msg}</div>}

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <input
              placeholder="Your Full Name *"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="rounded border border-slate-300 px-3 py-2"
            />
            <input
              placeholder="Email Address"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              className="rounded border border-slate-300 px-3 py-2"
            />
            <textarea
              rows={2}
              placeholder="Comments, requested changes, or approval remarks..."
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              className="sm:col-span-2 rounded border border-slate-300 px-3 py-2"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Digital Signature (Draw Below)</span>
              <button type="button" onClick={clearCanvas} className="text-amber-700 hover:underline">
                Clear Signature
              </button>
            </div>
            <canvas
              ref={canvasRef}
              width={480}
              height={110}
              data-theme-lock="light"
              onMouseDown={startDraw}
              onMouseMove={moveDraw}
              onMouseUp={() => setDrawing(false)}
              onMouseLeave={() => setDrawing(false)}
              className="w-full max-w-md cursor-crosshair rounded-lg border border-slate-300 bg-white"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => submitDecision('ACCEPTED')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" /> Accept Quotation
            </button>
            <button
              type="button"
              onClick={() => submitDecision('UNDER_NEGOTIATION')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              <MessageSquare className="h-4 w-4" /> Request Revision / Negotiate
            </button>
            <button
              type="button"
              onClick={() => submitDecision('REJECTED')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
            >
              <XCircle className="h-4 w-4" /> Reject Quotation
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
