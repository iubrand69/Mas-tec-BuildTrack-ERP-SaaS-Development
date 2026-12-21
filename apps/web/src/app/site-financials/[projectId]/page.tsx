'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Download,
  FileSpreadsheet,
  IndianRupee,
  Printer,
  RotateCcw,
  Search,
  Wallet,
} from 'lucide-react';
import { API_BASE, apiFetch, formatDate, formatINR, getStoredToken } from '@/lib/api';
import { ProjectProgressBar } from '@/components/ProjectProgressBar';

const PAYMENT_TYPES = [
  { value: 'ADVANCE', label: 'Advance Payment' },
  { value: 'FOUNDATION', label: 'Foundation Stage Payment' },
  { value: 'SLAB', label: 'Slab Stage Payment' },
  { value: 'BRICKWORK', label: 'Brickwork Payment' },
  { value: 'PLASTERING', label: 'Plastering Payment' },
  { value: 'FINISHING', label: 'Finishing Payment' },
  { value: 'PROGRESS', label: 'Progress Payment' },
  { value: 'FINAL', label: 'Final Payment' },
  { value: 'OTHER', label: 'Other Payment' },
];

const PAYMENT_METHODS = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'BANK', label: 'Bank Transfer' },
  { value: 'CHEQUE', label: 'Cheque' },
  { value: 'CARD', label: 'Card' },
  { value: 'OTHER', label: 'Other' },
];

async function downloadAuthedPdf(urlPath: string, filename: string) {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}${urlPath}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('PDF download failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ProjectSiteFinancialDashboardPage() {
  const params = useParams<{ projectId: string }>();
  const today = new Date().toISOString().slice(0, 10);

  const [data, setData] = useState<any>(null);
  const [customers, setCustomers] = useState<any[]>([]);
  const [selectedSiteId, setSelectedSiteId] = useState('');
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'RECORD_PAYMENT' | 'HISTORY' | 'EXPENSES' | 'STATEMENT'>('OVERVIEW');
  const [receiptModal, setReceiptModal] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // Payment History Filters
  const [histSearch, setHistSearch] = useState('');
  const [histFromDate, setHistFromDate] = useState('');
  const [histToDate, setHistToDate] = useState('');
  const [histPaymentType, setHistPaymentType] = useState('');

  // Record Payment Form
  const [pCustomerId, setPCustomerId] = useState('');
  const [pSiteId, setPSiteId] = useState('');
  const [pDate, setPDate] = useState(today);
  const [pAmount, setPAmount] = useState('');
  const [pRetention, setPRetention] = useState('0');
  const [pKind, setPKind] = useState('RECEIPT');
  const [pType, setPType] = useState('ADVANCE');
  const [pMethod, setPMethod] = useState('UPI');
  const [pRef, setPRef] = useState('');
  const [pBankUpi, setPBankUpi] = useState('');
  const [pNotes, setPNotes] = useState('');

  // Record Site Expense Form
  const [eDate, setEDate] = useState(today);
  const [eSiteId, setESiteId] = useState('');
  const [eCategory, setECategory] = useState('CONTRACTOR');
  const [eVendor, setEVendor] = useState('');
  const [eDesc, setEDesc] = useState('');
  const [eAmount, setEAmount] = useState('');
  const [eMode, setEMode] = useState('BANK');
  const [eRef, setERef] = useState('');

  // Inline Estimated Cost / Budget editor
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');
  const [budgetSaving, setBudgetSaving] = useState(false);

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(budgetInput);
    if (!Number.isFinite(val) || val < 0) return;
    setBudgetSaving(true);
    setError(null);
    try {
      await apiFetch(`/projects/${params.projectId}`, {
        method: 'PATCH',
        body: JSON.stringify({ budgetAmount: val }),
      });
      setMsg(`Updated project Estimated Cost / Budget to ${formatINR(val)}.`);
      setEditingBudget(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update project budget');
    } finally {
      setBudgetSaving(false);
    }
  };

  const load = async () => {
    setError(null);
    const qs = new URLSearchParams();
    if (selectedSiteId) qs.set('siteId', selectedSiteId);
    if (histSearch.trim()) qs.set('search', histSearch.trim());
    if (histFromDate) qs.set('fromDate', histFromDate);
    if (histToDate) qs.set('toDate', histToDate);
    if (histPaymentType) qs.set('paymentType', histPaymentType);
    try {
      const [summaryRes, custList] = await Promise.all([
        apiFetch<any>(`/site-financials/projects/${params.projectId}?${qs.toString()}`),
        apiFetch<any[]>('/customers'),
      ]);
      setData(summaryRes);
      setCustomers(custList);
      if (!pCustomerId) {
        setPCustomerId(summaryRes.project.customerId || custList[0]?.id || '');
      }
      if (!pSiteId && summaryRes.project.sites?.length > 0) {
        setPSiteId(summaryRes.project.sites[0].id);
        setESiteId(summaryRes.project.sites[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load site financials');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.projectId, selectedSiteId, histPaymentType]);

  const handleRecordReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      const created = await apiFetch<any>('/site-financials/receipts', {
        method: 'POST',
        body: JSON.stringify({
          paymentDate: pDate,
          projectId: params.projectId,
          siteId: pSiteId || undefined,
          customerId: pCustomerId,
          paymentKind: pKind,
          paymentType: pType,
          paymentMode: pMethod,
          amount: Number(pAmount),
          retentionAmount: Number(pRetention || 0),
          transactionReference: pRef || undefined,
          bankUpiDetails: pBankUpi || undefined,
          notes: pNotes || undefined,
          idempotencyKey: `proj-rcpt-${params.projectId}-${Date.now()}`,
        }),
      });
      setPAmount('');
      setPRef('');
      setPNotes('');
      setMsg(`Receipt ${created.receiptNumber} recorded & posted to accounting ledger.`);
      setReceiptModal(created);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment receipt');
    }
  };

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      const created = await apiFetch<any>('/site-financials/expenses', {
        method: 'POST',
        body: JSON.stringify({
          expenseDate: eDate,
          projectId: params.projectId,
          siteId: eSiteId || undefined,
          category: eCategory,
          vendorOrContractorName: eVendor,
          description: eDesc,
          amount: Number(eAmount),
          paymentMode: eMode,
          referenceNo: eRef || undefined,
          idempotencyKey: `proj-exp-${params.projectId}-${Date.now()}`,
        }),
      });
      setEVendor('');
      setEDesc('');
      setEAmount('');
      setERef('');
      setMsg(`Site expense ${created.expenseNumber} posted to accounting ledger.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record site expense');
    }
  };

  const handleReverseReceipt = async (receiptId: string, receiptNo: string) => {
    const reason = window.prompt(`Reason for reversing ${receiptNo} (creates offsetting reversal journal):`);
    if (!reason?.trim()) return;
    try {
      await apiFetch(`/site-financials/receipts/${receiptId}/reverse`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      setMsg(`Receipt ${receiptNo} reversed cleanly in ledger.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reversal failed');
    }
  };

  const exportPaymentHistoryCsv = () => {
    if (!data?.paymentHistory) return;
    const header = ['Date', 'Receipt No', 'Kind', 'Payment Type', 'Amount', 'Method', 'Reference', 'Received By', 'Status'];
    const lines = [
      header.join(','),
      ...data.paymentHistory.map((r: any) =>
        [
          formatDate(r.paymentDate),
          r.receiptNumber,
          r.paymentKind,
          r.paymentType,
          r.amount,
          r.paymentMode,
          `"${(r.transactionReference || '').replace(/"/g, '""')}"`,
          `"${(r.receivedByName || '').replace(/"/g, '""')}"`,
          r.status,
        ].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payment-history-${data.project.code}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!data) return <div className="p-6 text-sm text-slate-600">Loading project financial dashboard...</div>;

  const p = data.project;
  const s = data.summary;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <Link href="/site-financials" className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Company Financial Portfolio
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {p.code} — {p.name}
          </h1>
          <p className="text-xs text-slate-500">
            Division: {p.projectCategory} ({p.industryType}) • Customer: {p.customerName} • Status:{' '}
            <strong className={p.status === 'COMPLETED' ? 'text-emerald-700' : 'text-slate-700'}>
              {p.status}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedSiteId}
            onChange={(e) => setSelectedSiteId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="">All Sites in Project ({p.sites.length})</option>
            {p.sites.map((site: any) => (
              <option key={site.id} value={site.id}>
                Site: {site.code} — {site.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() =>
              downloadAuthedPdf(
                `/site-financials/projects/${params.projectId}/statement-pdf${selectedSiteId ? `?siteId=${selectedSiteId}` : ''}`,
                `Financial-Statement-${p.code}.pdf`,
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white"
          >
            <Download className="h-3.5 w-3.5 text-amber-400" /> Site Financial Statement PDF
          </button>
        </div>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm print:hidden">
        <ProjectProgressBar
          projectId={p.id}
          progressPercent={p.progressPercent}
          status={p.status}
          onUpdated={(nextProg, nextStat) => {
            setMsg(
              nextProg >= 100
                ? `${p.code} reached 100% — Project marked COMPLETED.`
                : `Updated ${p.code} progress to ${nextProg}% (${nextStat}).`,
            );
            load();
          }}
        />
      </div>

      {/* 8 Dashboard KPI Cards (Section 2) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs print:hidden">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-slate-500 font-semibold">Total Quotation Amount</div>
          <div className="mt-1 text-xl font-extrabold text-slate-900">{formatINR(s.totalProjectContractValue)}</div>
          <div className="text-[11px] text-slate-500">Original: {formatINR(s.originalQuotationAmount)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-slate-500 font-semibold">Total Advance Received</div>
          <div className="mt-1 text-xl font-extrabold text-indigo-700">{formatINR(s.totalAdvanceReceived)}</div>
          <div className="text-[11px] text-slate-500">Tracked as Advance Liability until billed</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-slate-500 font-semibold">Total Payments Received</div>
          <div className="mt-1 text-xl font-extrabold text-emerald-700">{formatINR(s.totalAmountReceived)}</div>
          <div className="text-[11px] text-slate-500">Includes Advance once + Stage + Final</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-slate-500 font-semibold">Total Outstanding</div>
          <div className="mt-1 text-xl font-extrabold text-amber-700">{formatINR(s.totalOutstandingAmount)}</div>
          <div className="text-[11px] text-slate-500">Invoiced: {formatINR(s.totalAmountInvoiced)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-slate-500 font-semibold">Total Project Expenses</div>
          <div className="mt-1 text-xl font-extrabold text-red-700">{formatINR(s.totalProjectExpenses)}</div>
          <div className="text-[11px] text-slate-500">Mat + Lab + Contractor + Site Exp</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-semibold">Remaining Budget</span>
            <button
              type="button"
              onClick={() => {
                setBudgetInput(String(s.budgetAmount || s.estimatedTotalCost || ''));
                setEditingBudget((v) => !v);
              }}
              className="text-[11px] font-bold text-amber-700 hover:underline"
            >
              {s.budgetAmount > 0 ? 'Edit' : '+ Set'}
            </button>
          </div>
          <div className="mt-1 text-xl font-extrabold text-slate-900">{formatINR(s.remainingProjectBudget)}</div>
          <div className="text-[11px] text-slate-500">Budget: {formatINR(s.budgetAmount)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-semibold">Estimated Profit</span>
            <button
              type="button"
              onClick={() => {
                setBudgetInput(String(s.estimatedTotalCost || s.budgetAmount || ''));
                setEditingBudget(true);
              }}
              className="text-[11px] font-bold text-amber-700 hover:underline"
            >
              {s.estimatedTotalCost > 0 ? 'Edit Est. Cost' : '+ Set Est. Cost'}
            </button>
          </div>
          {s.estimatedTotalCost > 0 ? (
            <>
              <div className={`mt-1 text-xl font-extrabold ${s.estimatedProfit < 0 ? 'text-red-700' : 'text-blue-700'}`}>
                {formatINR(s.estimatedProfit)}
              </div>
              <div className="text-[11px] text-slate-500">
                Quotation {formatINR(s.totalProjectContractValue)} − Est. Cost {formatINR(s.estimatedTotalCost)}
              </div>
            </>
          ) : (
            <>
              <div className="mt-1 text-base font-bold text-slate-400">Est. Cost Not Set</div>
              <div className="text-[11px] text-slate-500">
                Set Est. Cost / Budget to calculate profit
              </div>
            </>
          )}
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-sm">
          <div className="text-emerald-800 font-semibold">Actual Profit (Ledger)</div>
          <div className="mt-1 text-xl font-extrabold text-slate-950">{formatINR(s.actualProfit)}</div>
          <div className="text-[11px] text-emerald-700">Recognized Rev: {formatINR(s.recognizedRevenue)}</div>
        </div>
      </div>

      {editingBudget && (
        <form
          onSubmit={handleSaveBudget}
          className="flex flex-wrap items-end gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs print:hidden"
        >
          <div>
            <label className="mb-1 block font-bold text-slate-700">
              Estimated Project Cost / Budget (₹ INR)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              placeholder="e.g. 850000"
              className="w-52 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
            />
          </div>
          <div className="text-slate-600">
            Quotation: <strong>{formatINR(s.totalProjectContractValue)}</strong> → Estimated Profit:{' '}
            <strong className="text-blue-700">
              {Number(budgetInput) > 0
                ? formatINR(s.totalProjectContractValue - Number(budgetInput))
                : 'Enter Est. Cost'}
            </strong>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => setEditingBudget(false)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={budgetSaving}
              className="rounded-lg bg-slate-950 px-4 py-2 font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {budgetSaving ? 'Saving...' : 'Save Est. Cost & Budget'}
            </button>
          </div>
        </form>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2 print:hidden">
        {(
          [
            { id: 'OVERVIEW', label: '17-Metric Summary Breakdown' },
            { id: 'RECORD_PAYMENT', label: 'Record Customer Payment Receipt' },
            { id: 'HISTORY', label: `Payment History (${data.paymentHistory.length})` },
            { id: 'EXPENSES', label: `Contractor & Site Expenses (${data.siteExpenses.length})` },
            { id: 'STATEMENT', label: 'Printable Site Financial Statement' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-bold ${
              activeTab === t.id ? 'bg-slate-950 text-white' : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ALL 17 METRICS */}
      {activeTab === 'OVERVIEW' && (
        <div className="grid gap-6 lg:grid-cols-3 text-xs">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-2">
            <h3 className="text-sm font-bold text-slate-900">Quotation & Contract Value</h3>
            <div className="flex justify-between"><span>1. Original Quotation Amount:</span><strong>{formatINR(s.originalQuotationAmount)}</strong></div>
            <div className="flex justify-between"><span>2. Approved Revised Quotation:</span><strong>{formatINR(s.approvedRevisedQuotationAmount)}</strong></div>
            <div className="flex justify-between text-amber-800"><span>Approved Variations Delta:</span><strong>{formatINR(s.approvedVariations)}</strong></div>
            <div className="flex justify-between border-t pt-2 text-sm font-extrabold"><span>3. Total Project Contract Value:</span><span>{formatINR(s.totalProjectContractValue)}</span></div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-2">
            <h3 className="text-sm font-bold text-slate-900">Receipts & Receivables</h3>
            <div className="flex justify-between"><span>4. Total Advance Received:</span><strong>{formatINR(s.totalAdvanceReceived)}</strong></div>
            <div className="flex justify-between"><span>5. Total Progress Payments:</span><strong>{formatINR(s.totalProgressPaymentsReceived)}</strong></div>
            <div className="flex justify-between"><span>6. Total Other Payments:</span><strong>{formatINR(s.totalOtherPaymentsReceived)}</strong></div>
            <div className="flex justify-between text-red-600"><span>Refunds / Credit Notes:</span><strong>-{formatINR(s.totalRefundsAndCredits)}</strong></div>
            <div className="flex justify-between text-slate-600"><span>Retention Held:</span><strong>{formatINR(s.totalRetentionHeld)}</strong></div>
            <div className="flex justify-between border-t pt-2 font-bold text-emerald-700"><span>7. Total Amount Received:</span><span>{formatINR(s.totalAmountReceived)}</span></div>
            <div className="flex justify-between"><span>8. Total Amount Invoiced:</span><strong>{formatINR(s.totalAmountInvoiced)}</strong></div>
            <div className="flex justify-between font-bold text-amber-700"><span>9. Total Outstanding Amount:</span><span>{formatINR(s.totalOutstandingAmount)}</span></div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Expenses & Profitability</h3>
              {(selectedSiteId || p.sites?.[0]?.id) && (
                <Link
                  href={`/sites/${selectedSiteId || p.sites[0].id}/materials`}
                  className="rounded bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-slate-950"
                >
                  Materials Tab
                </Link>
              )}
            </div>
            <div className="flex justify-between"><span>10. Material Purchase Amount:</span><strong>{formatINR(s.totalMaterialPurchaseCost)}</strong></div>
            <div className="flex justify-between text-slate-600"><span>• Material Consumption Cost:</span><span>{formatINR(s.materialConsumptionCost)}</span></div>
            <div className="flex justify-between text-slate-600"><span>• Material Wastage Cost:</span><span>{formatINR(s.materialWastageCost)}</span></div>
            <div className="flex justify-between text-emerald-700"><span>• Available Stock Value:</span><strong>{formatINR(s.availableStockValue)}</strong></div>
            <div className="flex justify-between text-amber-700"><span>• Supplier Outstanding:</span><strong>{formatINR(s.supplierOutstandingAmount)}</strong></div>
            <div className="flex justify-between text-slate-600"><span>• Material Budget / Variance:</span><span>{formatINR(s.materialBudget)} / {formatINR(s.materialCostVariance)}</span></div>
            <div className="flex justify-between"><span>11. Total Labour Payment:</span><strong>{formatINR(s.totalLabourPayment)}</strong></div>
            <div className="flex justify-between"><span>12. Total Contractor Payment:</span><strong>{formatINR(s.totalContractorPayment)}</strong></div>
            <div className="flex justify-between"><span>13. Other Site Expenses:</span><strong>{formatINR(s.totalOtherSiteExpenses)}</strong></div>
            <div className="flex justify-between border-t pt-2 font-bold text-red-700"><span>14. Total Project Expenses (Consumed+Lab+Ctr):</span><span>{formatINR(s.totalProjectExpenses)}</span></div>
            <div className="flex justify-between"><span>15. Remaining Project Budget:</span><strong>{formatINR(s.remainingProjectBudget)}</strong></div>
            <div className="flex justify-between">
              <span>16. Estimated Profit:</span>
              <strong className={s.estimatedTotalCost > 0 ? 'text-blue-700' : 'text-slate-400'}>
                {s.estimatedTotalCost > 0 ? formatINR(s.estimatedProfit) : 'Not Set (Est. Cost ₹0)'}
              </strong>
            </div>
            <div className="flex justify-between font-bold"><span>17. Actual Profit (Recognized Rev):</span><strong className="text-emerald-700">{formatINR(s.actualProfit)}</strong></div>
          </div>
        </div>
      )}

      {/* TAB 2: RECORD PAYMENT RECEIPT */}
      {activeTab === 'RECORD_PAYMENT' && (
        <form onSubmit={handleRecordReceipt} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <IndianRupee className="h-4 w-4 text-amber-600" /> Record Customer Payment Receipt (Auto-posts Balanced Journal)
          </div>
          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Customer *</label>
              <select value={pCustomerId} onChange={(e) => setPCustomerId(e.target.value)} className="w-full rounded border border-slate-300 px-3 py-2" required>
                <option value="">Select Customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Site</label>
              <select value={pSiteId} onChange={(e) => setPSiteId(e.target.value)} className="w-full rounded border border-slate-300 px-3 py-2">
                <option value="">Project Level (All Sites)</option>
                {p.sites.map((site: any) => (
                  <option key={site.id} value={site.id}>
                    {site.code} — {site.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Payment Date *</label>
              <input type="date" value={pDate} onChange={(e) => setPDate(e.target.value)} className="w-full rounded border border-slate-300 px-3 py-2" required />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Transaction Kind</label>
              <select value={pKind} onChange={(e) => setPKind(e.target.value)} className="w-full rounded border border-slate-300 px-3 py-2">
                <option value="RECEIPT">Customer Payment Receipt</option>
                <option value="REFUND">Customer Refund</option>
                <option value="CREDIT_NOTE">Credit Note</option>
                <option value="RETENTION">Retention Held</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Payment Type / Stage *</label>
              <select value={pType} onChange={(e) => setPType(e.target.value)} className="w-full rounded border border-slate-300 px-3 py-2">
                {PAYMENT_TYPES.map((pt) => (
                  <option key={pt.value} value={pt.value}>
                    {pt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Payment Method *</label>
              <select value={pMethod} onChange={(e) => setPMethod(e.target.value)} className="w-full rounded border border-slate-300 px-3 py-2">
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm.value} value={pm.value}>
                    {pm.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Amount (INR ₹) *</label>
              <input type="number" min="1" step="0.01" required placeholder="0.00" value={pAmount} onChange={(e) => setPAmount(e.target.value)} className="w-full rounded border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Retention Held (INR ₹)</label>
              <input type="number" min="0" step="0.01" value={pRetention} onChange={(e) => setPRetention(e.target.value)} className="w-full rounded border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Transaction Reference / UTR / Cheque #</label>
              <input placeholder="Ref No." value={pRef} onChange={(e) => setPRef(e.target.value)} className="w-full rounded border border-slate-300 px-3 py-2" />
            </div>
            <input placeholder="Bank / UPI Details (e.g. HDFC UPI)" value={pBankUpi} onChange={(e) => setPBankUpi(e.target.value)} className="rounded border border-slate-300 px-3 py-2" />
            <input placeholder="Notes" value={pNotes} onChange={(e) => setPNotes(e.target.value)} className="sm:col-span-2 rounded border border-slate-300 px-3 py-2" />
          </div>
          <button type="submit" className="rounded-lg bg-slate-950 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800">
            Save Payment Receipt & Post to Accounting
          </button>
        </form>
      )}

      {/* TAB 3: SITE-WISE PAYMENT HISTORY */}
      {activeTab === 'HISTORY' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded border border-slate-300 px-2 py-1">
                <Search className="h-3.5 w-3.5 text-slate-400" />
                <input placeholder="Search Receipt #, Ref..." value={histSearch} onChange={(e) => setHistSearch(e.target.value)} className="outline-none" />
              </div>
              <input type="date" value={histFromDate} onChange={(e) => setHistFromDate(e.target.value)} className="rounded border border-slate-300 px-2 py-1" />
              <input type="date" value={histToDate} onChange={(e) => setHistToDate(e.target.value)} className="rounded border border-slate-300 px-2 py-1" />
              <select value={histPaymentType} onChange={(e) => setHistPaymentType(e.target.value)} className="rounded border border-slate-300 px-2 py-1">
                <option value="">All Payment Types</option>
                {PAYMENT_TYPES.map((pt) => (
                  <option key={pt.value} value={pt.value}>{pt.label}</option>
                ))}
              </select>
              <button type="button" onClick={load} className="rounded bg-slate-950 px-3 py-1 font-semibold text-white">Filter</button>
            </div>
            <button type="button" onClick={exportPaymentHistoryCsv} className="inline-flex items-center gap-1 rounded border border-slate-300 px-3 py-1.5 font-semibold hover:bg-slate-50">
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" /> Export Excel (CSV)
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Receipt No.</th>
                  <th className="py-2 pr-3">Payment Type</th>
                  <th className="py-2 pr-3 text-right">Amount</th>
                  <th className="py-2 pr-3">Method</th>
                  <th className="py-2 pr-3">Received By</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.paymentHistory.map((r: any) => (
                  <tr key={r.id} className={r.status === 'REVERSED' ? 'bg-red-50/50 text-slate-400' : ''}>
                    <td className="py-2 pr-3">{formatDate(r.paymentDate)}</td>
                    <td className="py-2 pr-3 font-mono font-bold">
                      {r.receiptNumber} {r.status === 'REVERSED' && <span className="text-red-600">(REVERSED)</span>}
                    </td>
                    <td className="py-2 pr-3">{r.paymentKind} — {r.paymentType}</td>
                    <td className="py-2 pr-3 text-right font-bold">{formatINR(r.amount)}</td>
                    <td className="py-2 pr-3">{r.paymentMode} {r.transactionReference ? `(${r.transactionReference})` : ''}</td>
                    <td className="py-2 pr-3">{r.receivedByName}</td>
                    <td className="py-2 text-right">
                      <div className="inline-flex gap-1.5">
                        <button type="button" onClick={() => setReceiptModal(r)} className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-50">
                          <Printer className="inline h-3 w-3" /> Receipt
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadAuthedPdf(`/site-financials/receipts/${r.id}/pdf`, `${r.receiptNumber}.pdf`)}
                          className="rounded bg-amber-500 px-2 py-1 font-semibold text-slate-950"
                        >
                          PDF
                        </button>
                        {r.status === 'CONFIRMED' && (
                          <button
                            type="button"
                            onClick={() => handleReverseReceipt(r.id, r.receiptNumber)}
                            className="rounded border border-red-200 px-2 py-1 text-red-600 hover:bg-red-50"
                            title="Reverse receipt in accounting"
                          >
                            <RotateCcw className="inline h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {data.paymentHistory.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500">No payment receipts recorded for this filter.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: CONTRACTOR & SITE EXPENSES */}
      {activeTab === 'EXPENSES' && (
        <div className="space-y-5">
          <form onSubmit={handleRecordExpense} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm grid gap-3 sm:grid-cols-4 text-xs">
            <div className="sm:col-span-4 flex items-center gap-2 text-sm font-bold text-slate-900">
              <Wallet className="h-4 w-4 text-amber-600" /> Record Contractor Payment or Site Expense
            </div>
            <input type="date" value={eDate} onChange={(e) => setEDate(e.target.value)} className="rounded border border-slate-300 px-3 py-2" required />
            <select value={eSiteId} onChange={(e) => setESiteId(e.target.value)} className="rounded border border-slate-300 px-3 py-2">
              <option value="">Project Level</option>
              {p.sites.map((site: any) => (
                <option key={site.id} value={site.id}>{site.code} — {site.name}</option>
              ))}
            </select>
            <select value={eCategory} onChange={(e) => setECategory(e.target.value)} className="rounded border border-slate-300 px-3 py-2">
              <option value="CONTRACTOR">Subcontractor / Contractor Payment</option>
              <option value="TRANSPORT">Transportation Expense</option>
              <option value="EQUIPMENT">Equipment & Machinery Hire</option>
              <option value="UTILITIES">Site Utilities (Power/Water)</option>
              <option value="MISC_SITE_EXPENSE">Other Site Expense</option>
            </select>
            <input required placeholder="Contractor / Vendor Name *" value={eVendor} onChange={(e) => setEVendor(e.target.value)} className="rounded border border-slate-300 px-3 py-2" />
            <input required placeholder="Work / Expense Description *" value={eDesc} onChange={(e) => setEDesc(e.target.value)} className="sm:col-span-2 rounded border border-slate-300 px-3 py-2" />
            <input type="number" min="1" step="0.01" required placeholder="Amount (INR ₹) *" value={eAmount} onChange={(e) => setEAmount(e.target.value)} className="rounded border border-slate-300 px-3 py-2" />
            <div className="flex gap-2">
              <select value={eMode} onChange={(e) => setEMode(e.target.value)} className="rounded border border-slate-300 px-2 py-2">
                {PAYMENT_METHODS.map((pm) => <option key={pm.value} value={pm.value}>{pm.label}</option>)}
              </select>
              <button type="submit" className="flex-1 rounded bg-slate-950 px-3 py-2 font-semibold text-white">+ Post Expense</button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto text-xs">
            <table className="w-full text-left">
              <thead className="border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Expense #</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Contractor / Vendor</th>
                  <th className="py-2 pr-3">Description</th>
                  <th className="py-2 pr-3 text-right">Amount</th>
                  <th className="py-2 text-right">Mode</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.siteExpenses.map((ex: any) => (
                  <tr key={ex.id}>
                    <td className="py-2 pr-3 font-mono font-bold">{ex.expenseNumber}</td>
                    <td className="py-2 pr-3">{formatDate(ex.expenseDate)}</td>
                    <td className="py-2 pr-3">{ex.category}</td>
                    <td className="py-2 pr-3 font-semibold">{ex.vendorOrContractorName}</td>
                    <td className="py-2 pr-3">{ex.description}</td>
                    <td className="py-2 pr-3 text-right font-bold">{formatINR(ex.amount)}</td>
                    <td className="py-2 text-right">{ex.paymentMode}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: PRINTABLE SITE FINANCIAL STATEMENT */}
      {activeTab === 'STATEMENT' && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm space-y-5 text-xs">
          <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
            <div>
              <h2 className="text-xl font-extrabold text-slate-950">SITE FINANCIAL STATEMENT</h2>
              <p className="text-slate-600">
                Project: <strong>{p.name} ({p.code})</strong> • Customer: <strong>{p.customerName}</strong>
              </p>
              <p className="text-slate-600">
                Start Date: {formatDate(p.startDate)} • Expected Completion: {formatDate(p.expectedEndDate)} • Generated: {today}
              </p>
            </div>
            <div className="flex gap-2 print:hidden">
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded bg-slate-950 px-3 py-1.5 font-semibold text-white">
                <Printer className="h-3.5 w-3.5" /> Print A4
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadAuthedPdf(
                    `/site-financials/projects/${params.projectId}/statement-pdf${selectedSiteId ? `?siteId=${selectedSiteId}` : ''}`,
                    `Financial-Statement-${p.code}.pdf`,
                  )
                }
                className="inline-flex items-center gap-1 rounded bg-amber-500 px-3 py-1.5 font-semibold text-slate-950"
              >
                <Download className="h-3.5 w-3.5" /> Download PDF
              </button>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-1.5">
              <h3 className="font-bold uppercase text-slate-700">Quotation & Payment Summary</h3>
              <div className="flex justify-between"><span>Original Quotation:</span><span>{formatINR(s.originalQuotationAmount)}</span></div>
              <div className="flex justify-between"><span>Approved Variations:</span><span>{formatINR(s.approvedVariations)}</span></div>
              <div className="flex justify-between"><span>Revised Quotation:</span><span>{formatINR(s.approvedRevisedQuotationAmount)}</span></div>
              <div className="flex justify-between font-bold border-b pb-1"><span>Total Contract Value:</span><span>{formatINR(s.totalProjectContractValue)}</span></div>
              <div className="flex justify-between"><span>Advance Received:</span><span>{formatINR(s.totalAdvanceReceived)}</span></div>
              <div className="flex justify-between"><span>Progress Payments:</span><span>{formatINR(s.totalProgressPaymentsReceived)}</span></div>
              <div className="flex justify-between"><span>Other Payments:</span><span>{formatINR(s.totalOtherPaymentsReceived)}</span></div>
              <div className="flex justify-between font-bold text-emerald-700"><span>Total Received:</span><span>{formatINR(s.totalAmountReceived)}</span></div>
              <div className="flex justify-between font-bold text-amber-700"><span>Outstanding Balance:</span><span>{formatINR(s.totalOutstandingAmount)}</span></div>
            </div>

            <div className="space-y-1.5">
              <h3 className="font-bold uppercase text-slate-700">Expense & Profitability Summary</h3>
              <div className="flex justify-between"><span>Material Expenses:</span><span>{formatINR(s.totalMaterialPurchaseCost)}</span></div>
              <div className="flex justify-between"><span>Labour Expenses:</span><span>{formatINR(s.totalLabourPayment)}</span></div>
              <div className="flex justify-between"><span>Contractor Payments:</span><span>{formatINR(s.totalContractorPayment)}</span></div>
              <div className="flex justify-between"><span>Transportation:</span><span>{formatINR(s.transportationExpenses)}</span></div>
              <div className="flex justify-between"><span>Equipment:</span><span>{formatINR(s.equipmentExpenses)}</span></div>
              <div className="flex justify-between"><span>Other Site Expenses:</span><span>{formatINR(s.miscSiteExpenses)}</span></div>
              <div className="flex justify-between font-bold border-b pb-1 text-red-700"><span>Total Expenses:</span><span>{formatINR(s.totalProjectExpenses)}</span></div>
              <div className="flex justify-between"><span>Estimated Profit:</span><strong>{formatINR(s.estimatedProfit)}</strong></div>
              <div className="flex justify-between"><span>Actual Profit (Ledger):</span><strong className="text-emerald-700">{formatINR(s.actualProfit)}</strong></div>
              <div className="flex justify-between font-bold"><span>Remaining Budget:</span><span>{formatINR(s.remainingProjectBudget)}</span></div>
            </div>
          </div>

          <div className="pt-10 flex justify-end">
            <div className="w-56 border-t border-slate-400 pt-1 text-center text-slate-600">
              Authorized Signatory
            </div>
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 print:static print:bg-white print:p-0">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow-2xl text-xs space-y-4 print:max-w-none print:border-0 print:shadow-none">
            <div className="border-t-4 border-slate-950 pt-3 flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Official Receipt</div>
                <h3 className="text-lg font-extrabold text-slate-950">CUSTOMER PAYMENT RECEIPT</h3>
                <div className="font-mono text-xs font-bold text-slate-700">{receiptModal.receiptNumber}</div>
              </div>
              <div className="text-right">
                <span className={`inline-block rounded px-2.5 py-0.5 font-bold ${receiptModal.status === 'CONFIRMED' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                  {receiptModal.status}
                </span>
                <div className="mt-1 text-slate-500">Date: {formatDate(receiptModal.paymentDate)}</div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
                <div className="text-[10px] font-bold uppercase text-slate-500">Received From</div>
                <div className="text-sm font-bold text-slate-950">{receiptModal.customer?.name || p.customerName}</div>
                {receiptModal.customer?.code && <div className="text-slate-600">Code: {receiptModal.customer.code}</div>}
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
                <div className="text-[10px] font-bold uppercase text-slate-500">Project & Stage</div>
                <div className="font-bold text-slate-950">{p.name} ({p.code})</div>
                <div className="text-slate-600">{receiptModal.paymentType} • {receiptModal.paymentKind}</div>
              </div>
            </div>

            <table className="w-full border border-slate-200 text-left">
              <thead className="bg-slate-950 text-white">
                <tr>
                  <th className="px-3 py-2">Particulars</th>
                  <th className="px-3 py-2">Mode & Reference</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="px-3 py-2.5 font-medium text-slate-900">
                    Payment towards {p.name} ({receiptModal.paymentType})
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">
                    {receiptModal.paymentMode}
                    {receiptModal.transactionReference ? ` • ${receiptModal.transactionReference}` : ''}
                    {receiptModal.bankUpiDetails ? ` • ${receiptModal.bankUpiDetails}` : ''}
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold text-slate-950">
                    {formatINR(receiptModal.amount)}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3">
              <div className="text-slate-600">Received By: <strong className="text-slate-900">{receiptModal.receivedByName}</strong></div>
              <div className="text-right">
                <div className="text-[10px] font-bold uppercase text-amber-800">Total Amount Received</div>
                <div className="text-lg font-extrabold text-slate-950">{formatINR(receiptModal.amount)}</div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t pt-3 print:hidden">
              <button type="button" onClick={() => window.print()} className="rounded-lg bg-slate-950 px-3 py-1.5 font-semibold text-white">Print</button>
              <button
                type="button"
                onClick={() => downloadAuthedPdf(`/site-financials/receipts/${receiptModal.id}/pdf`, `${receiptModal.receiptNumber}.pdf`)}
                className="rounded-lg bg-amber-500 px-3 py-1.5 font-semibold text-slate-950"
              >
                Download PDF
              </button>
              <button type="button" onClick={() => setReceiptModal(null)} className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
