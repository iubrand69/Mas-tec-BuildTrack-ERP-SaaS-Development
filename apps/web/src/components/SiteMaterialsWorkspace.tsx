'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  IndianRupee,
  Package,
  Pencil,
  Plus,
  Search,
  Truck,
} from 'lucide-react';
import { API_BASE, apiFetch, formatDate, formatINR, getStoredToken, STANDARD_UNITS } from '@/lib/api';
import { ProjectProgressBar } from '@/components/ProjectProgressBar';

const REPORT_TYPES = [
  { value: 'PURCHASE', label: '1. Material Purchase Report' },
  { value: 'RECEIVING', label: '2. Material Receiving (GRN) Report' },
  { value: 'ISSUE', label: '3. Material Issue Report' },
  { value: 'CONSUMPTION', label: '4. Actual Consumption Report' },
  { value: 'AVAILABLE_STOCK', label: '5. Available Stock Report' },
  { value: 'RETURN', label: '6. Material Return Report' },
  { value: 'WASTAGE', label: '7. Wastage & Damage Report' },
  { value: 'SUPPLIER_PURCHASE', label: '8. Supplier Purchase Report' },
  { value: 'MATERIAL_COST', label: '9. Material Cost Report' },
  { value: 'STOCK_VALUATION', label: '10. Stock Valuation Report' },
  { value: 'BUDGET_VS_ACTUAL', label: '11. Material Budget vs Actual Report' },
  { value: 'MOVEMENT_LEDGER', label: '12. Material Movement Ledger' },
];

const WASTAGE_REASONS = [
  'CUTTING_WASTE',
  'BREAKAGE',
  'HANDLING_DAMAGE',
  'STORAGE_DAMAGE',
  'WEATHER_DAMAGE',
  'QUALITY_REJECTION',
  'THEFT_MISSING',
  'OTHER',
];

async function downloadAuthedFile(urlPath: string, filename: string) {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}${urlPath}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('Download failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function SiteMaterialsWorkspace({ initialSiteId }: { initialSiteId?: string }) {
  const today = new Date().toISOString().slice(0, 10);

  const [sites, setSites] = useState<any[]>([]);
  const [siteId, setSiteId] = useState(initialSiteId || '');
  const [materials, setMaterials] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [dash, setDash] = useState<any>(null);
  const [reportType, setReportType] = useState('AVAILABLE_STOCK');
  const [reportData, setReportData] = useState<any>(null);

  const [activeTab, setActiveTab] = useState<
    'TABLE' | 'PURCHASES' | 'GRN' | 'ISSUES' | 'CONSUMPTION' | 'RETURNS_WASTAGE' | 'HISTORY' | 'REPORTS'
  >('TABLE');
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // Filters & sorting
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [search, setSearch] = useState('');
  const [sortCol, setSortCol] = useState<'name' | 'totalPurchaseValue' | 'stockValue'>('name');

  // Edit Material & Site Config state
  const [editRowMatId, setEditRowMatId] = useState<string | null>(null);
  const [emName, setEmName] = useState('');
  const [emCat, setEmCat] = useState('');
  const [emUom, setEmUom] = useState('NOS');
  const [emRate, setEmRate] = useState('0');
  const [emGst, setEmGst] = useState('18');
  const [emReorder, setEmReorder] = useState('0');
  const [emBudget, setEmBudget] = useState('0');

  // Purchase form
  const [purDate, setPurDate] = useState(today);
  const [purSupplierId, setPurSupplierId] = useState('');
  const [purRoute, setPurRoute] = useState<'SITE' | 'CENTRAL_WAREHOUSE'>('SITE');
  const [purInvNo, setPurInvNo] = useState('');
  const [purTransport, setPurTransport] = useState('0');
  const [purLoading, setPurLoading] = useState('0');
  const [purPaidNow, setPurPaidNow] = useState('0');
  const [purPayMode, setPurPayMode] = useState('BANK');
  const [purItems, setPurItems] = useState<
    Array<{ materialId: string; brand: string; specification: string; quantity: string; purchaseRate: string; discount: string }>
  >([{ materialId: '', brand: '', specification: '', quantity: '10', purchaseRate: '400', discount: '0' }]);

  // Supplier payment form
  const [spInvId, setSpInvId] = useState('');
  const [spSupplierId, setSpSupplierId] = useState('');
  const [spAmount, setSpAmount] = useState('');
  const [spMode, setSpMode] = useState('BANK');
  const [spRef, setSpRef] = useState('');

  // Issue form
  const [issDate, setIssDate] = useState(today);
  const [issMatId, setIssMatId] = useState('');
  const [issQty, setIssQty] = useState('');
  const [issActivity, setIssActivity] = useState('Foundation');
  const [issArea, setIssArea] = useState('');
  const [issTo, setIssTo] = useState('');
  const [issReceivedBy, setIssReceivedBy] = useState('');

  // Consumption form
  const [consDate, setConsDate] = useState(today);
  const [consMatId, setConsMatId] = useState('');
  const [consIssueId, setConsIssueId] = useState('');
  const [consQty, setConsQty] = useState('');
  const [consActivity, setConsActivity] = useState('Foundation');
  const [consArea, setConsArea] = useState('');

  // Return form
  const [retType, setRetType] = useState<'RETURN_TO_STORE' | 'RETURN_TO_SUPPLIER'>('RETURN_TO_STORE');
  const [retMatId, setRetMatId] = useState('');
  const [retSuppId, setRetSuppId] = useState('');
  const [retQty, setRetQty] = useState('');
  const [retCond, setRetCond] = useState('Good / Unused');
  const [retReason, setRetReason] = useState('');
  const [retCreditNote, setRetCreditNote] = useState('');
  const [retBy, setRetBy] = useState('');

  // Wastage form
  const [wstMatId, setWstMatId] = useState('');
  const [wstQty, setWstQty] = useState('');
  const [wstActivity, setWstActivity] = useState('Plastering');
  const [wstReason, setWstReason] = useState('CUTTING_WASTE');
  const [wstNotes, setWstNotes] = useState('');
  const [wstDeduct, setWstDeduct] = useState(true);

  // Config & Adjustment
  const [cfgMatId, setCfgMatId] = useState('');
  const [cfgReorder, setCfgReorder] = useState('10');
  const [cfgBudget, setCfgBudget] = useState('50000');
  const [adjMatId, setAdjMatId] = useState('');
  const [adjDelta, setAdjDelta] = useState('');
  const [adjReason, setAdjReason] = useState('');

  // GRN form
  const [grnPoId, setGrnPoId] = useState('');
  const [grnChallan, setGrnChallan] = useState('');
  const [grnApproveNow, setGrnApproveNow] = useState(true);

  const loadMaster = async () => {
    try {
      const [sRes, matRes, suppRes] = await Promise.allSettled([
        apiFetch<any[]>('/site-materials/sites'),
        apiFetch<any[]>('/procurement/materials'),
        apiFetch<any[]>('/procurement/suppliers'),
      ]);
      if (sRes.status === 'rejected') {
        throw sRes.reason;
      }
      const sList = sRes.value || [];
      const matList = matRes.status === 'fulfilled' ? matRes.value || [] : [];
      const suppList = suppRes.status === 'fulfilled' ? suppRes.value || [] : [];
      setSites(sList);
      setMaterials(matList);
      setSuppliers(suppList);
      if (!siteId && !initialSiteId && sList.length > 0) {
        setSiteId(sList[0].id);
      }
      if (matList.length > 0) {
        const mId = matList[0].id;
        setPurItems((prev) =>
          prev.map((it) =>
            it.materialId ? it : { ...it, materialId: mId, purchaseRate: String(matList[0].standardRate || 0) },
          ),
        );
        if (!issMatId) setIssMatId(mId);
        if (!consMatId) setConsMatId(mId);
        if (!retMatId) setRetMatId(mId);
        if (!wstMatId) setWstMatId(mId);
        if (!cfgMatId) setCfgMatId(mId);
        if (!adjMatId) setAdjMatId(mId);
      }
      if (suppList.length > 0) {
        if (!purSupplierId) setPurSupplierId(suppList[0].id);
        if (!spSupplierId) setSpSupplierId(suppList[0].id);
        if (!retSuppId) setRetSuppId(suppList[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load master lists');
    }
  };

  const loadDashboard = async (targetSiteId: string) => {
    if (!targetSiteId) return;
    setError(null);
    const qs = new URLSearchParams();
    if (fromDate) qs.set('fromDate', fromDate);
    if (toDate) qs.set('toDate', toDate);
    if (categoryFilter) qs.set('category', categoryFilter);
    if (supplierFilter) qs.set('supplierId', supplierFilter);
    if (search.trim()) qs.set('search', search.trim());
    try {
      const res = await apiFetch<any>(`/site-materials/sites/${targetSiteId}/dashboard?${qs.toString()}`);
      setDash(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load site materials dashboard');
    }
  };

  const loadReport = async (targetSiteId: string, type: string) => {
    if (!targetSiteId) return;
    const res = await apiFetch<any>(`/site-materials/sites/${targetSiteId}/reports?type=${type}`);
    setReportData(res);
  };

  useEffect(() => {
    loadMaster();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (siteId) {
      loadDashboard(siteId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteId, categoryFilter, supplierFilter]);

  useEffect(() => {
    if (siteId && activeTab === 'REPORTS') {
      loadReport(siteId, reportType);
    }
  }, [siteId, activeTab, reportType]);

  const sortedMaterialTable = useMemo(() => {
    const list = [...(dash?.materialTable || [])];
    if (sortCol === 'totalPurchaseValue') list.sort((a, b) => b.totalPurchaseValue - a.totalPurchaseValue);
    else if (sortCol === 'stockValue') list.sort((a, b) => b.stockValue - a.stockValue);
    else list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [dash, sortCol]);

  const categories = useMemo(() => {
    const s = new Set<string>();
    materials.forEach((m) => s.add(m.category));
    return Array.from(s);
  }, [materials]);

  const exportTableCsv = () => {
    const header = [
      'Material',
      'Unit',
      'Purchased',
      'Received',
      'Issued',
      'Consumed',
      'Wastage',
      'Returned',
      'Damaged',
      'Available',
      'Rate',
      'Purchase Value',
      'Consumption Value',
      'Stock Value',
      'Supplier',
      'Last Purchase Date',
    ];
    const lines = [
      header.join(','),
      ...sortedMaterialTable.map((r: any) =>
        [
          `"${r.name}"`,
          r.unit,
          r.purchasedQty,
          r.receivedQty,
          r.issuedQty,
          r.consumedQty,
          r.wastageQty,
          r.returnedStoreQty + r.returnedSupplierQty,
          r.damagedQty,
          r.availableQty,
          r.purchaseRate,
          r.totalPurchaseValue,
          r.consumptionValue,
          r.stockValue,
          `"${r.supplierName}"`,
          r.lastPurchaseDate || '',
        ].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `site-materials-${dash?.site?.code || 'site'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const runAction = async (fn: () => Promise<void>) => {
    setError(null);
    setMsg(null);
    try {
      await fn();
      await loadDashboard(siteId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed');
    }
  };

  const s = dash?.summary || {};
  const eligibleGrnPos = (dash?.purchaseOrders || []).filter((p: any) =>
    ['APPROVED', 'PARTIALLY_RECEIVED'].includes(p.status),
  );
  const selectedGrnPo = eligibleGrnPos.find((p: any) => p.id === grnPoId) || eligibleGrnPos[0] || null;

  return (
    <div className="space-y-6">
      {/* Header + Site Picker */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-amber-600" />
            <h1 className="text-xl font-bold text-slate-900">
              Site-Wise Material Tracking & Cost Management
            </h1>
          </div>
          {dash?.site && (
            <p className="mt-0.5 text-xs text-slate-500">
              Project: <strong>{dash.site.project.code} — {dash.site.project.name}</strong> • Site Store:{' '}
              <strong>{dash.site.warehouse.code}</strong> • Valuation Method:{' '}
              <strong>{s.valuationMethod}</strong>
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={siteId}
            onChange={(e) => setSiteId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
          >
            {sites.map((st) => (
              <option key={st.id} value={st.id}>
                {st.project.code} / {st.code} — {st.name}
              </option>
            ))}
          </select>
          {dash?.site?.project?.id && (
            <Link
              href={`/site-financials/${dash.site.project.id}`}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <IndianRupee className="h-3.5 w-3.5 text-amber-400" /> Site Financial Dashboard
            </Link>
          )}
        </div>
      </div>

      {dash?.site?.project?.id && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <ProjectProgressBar
            projectId={dash.site.project.id}
            progressPercent={dash.site.project.progressPercent}
            status={dash.site.project.status}
            onUpdated={(nextProg, nextStat) => {
              setMsg(
                nextProg >= 100
                  ? `${dash.site.project.code} reached 100% — Project marked COMPLETED.`
                  : `Updated ${dash.site.project.code} progress to ${nextProg}% (${nextStat}).`,
              );
              loadDashboard(siteId);
            }}
          />
        </div>
      )}

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      {/* Automatic Alerts Strip (Section 12) */}
      {(dash?.alerts || []).length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs">
          <div className="mb-2 flex items-center gap-1.5 font-bold text-amber-900">
            <AlertTriangle className="h-4 w-4 text-amber-600" /> Automatic Material & Stock Alerts ({dash.alerts.length})
          </div>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {dash.alerts.map((al: any, idx: number) => (
              <div key={idx} className="flex items-center gap-2 rounded border border-amber-200 bg-white px-2.5 py-1.5 dark:border-amber-500/30 dark:bg-slate-900">
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${al.severity === 'HIGH' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>
                  {al.type}
                </span>
                <span className="text-slate-700">{al.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 11 Summary Cards (Section 1) */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 text-xs">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="text-slate-500">1. Purchase Amount</div>
          <div className="mt-1 text-base font-extrabold text-slate-900">{formatINR(s.totalMaterialPurchaseAmount)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="text-slate-500">2. Material Received</div>
          <div className="mt-1 text-base font-extrabold text-slate-900">{s.totalMaterialReceivedQty ?? 0} qty</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="text-slate-500">3. Material Issued</div>
          <div className="mt-1 text-base font-extrabold text-indigo-700">{s.totalMaterialIssuedQty ?? 0} qty</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="text-slate-500">4. Material Consumed</div>
          <div className="mt-1 text-base font-extrabold text-blue-700">{formatINR(s.totalMaterialConsumedCost)}</div>
          <div className="text-[11px] text-slate-500">{s.totalMaterialConsumedQty ?? 0} qty</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="text-slate-500">5. Available Stock</div>
          <div className="mt-1 text-base font-extrabold text-emerald-700">{s.availableMaterialStockQty ?? 0} qty</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="text-slate-500">11. Current Stock Value</div>
          <div className="mt-1 text-base font-extrabold text-emerald-800">{formatINR(s.currentStockValue)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="text-slate-500">6. Material Returns</div>
          <div className="mt-1 text-base font-extrabold text-slate-900">{s.totalMaterialReturnsQty ?? 0} qty</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="text-slate-500">7. Wastage Qty</div>
          <div className="mt-1 text-base font-extrabold text-red-700">{s.totalMaterialWastageQty ?? 0} qty</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="text-slate-500">8. Wastage Cost</div>
          <div className="mt-1 text-base font-extrabold text-red-700">{formatINR(s.materialWastageCost)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="text-slate-500">9. Supplier Payments</div>
          <div className="mt-1 text-base font-extrabold text-slate-900">{formatINR(s.totalSupplierPayments)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="text-slate-500">10. Supplier Outstanding</div>
          <div className="mt-1 text-base font-extrabold text-amber-700">{formatINR(s.supplierOutstandingAmount)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 shadow-sm">
          <div className="text-slate-500">Budget vs Actual Cost</div>
          <div className="mt-1 text-sm font-extrabold text-slate-900">
            {formatINR((s.totalMaterialConsumedCost || 0) + (s.materialWastageCost || 0))} / {formatINR(s.totalMaterialBudget)}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {(
          [
            { id: 'TABLE', label: 'Materials Stock & Cost Table' },
            { id: 'PURCHASES', label: 'Purchases & Supplier Payments' },
            { id: 'GRN', label: 'Receiving (GRN)' },
            { id: 'ISSUES', label: 'Issue to Work Activity' },
            { id: 'CONSUMPTION', label: 'Actual Consumption' },
            { id: 'RETURNS_WASTAGE', label: 'Returns & Wastage' },
            { id: 'HISTORY', label: 'Movement History & Reorder' },
            { id: 'REPORTS', label: '12 Material Reports' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`rounded-lg px-3 py-2 text-xs font-bold ${
              activeTab === t.id ? 'bg-slate-950 text-white' : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: MATERIAL DASHBOARD TABLE */}
      {activeTab === 'TABLE' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded border border-slate-300 px-2 py-1.5">
                <Search className="h-3.5 w-3.5 text-slate-400" />
                <input placeholder="Search material or supplier..." value={search} onChange={(e) => setSearch(e.target.value)} className="outline-none" />
              </div>
              <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5" />
              <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5" />
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5">
                <option value="">All Categories</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={supplierFilter} onChange={(e) => setSupplierFilter(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5">
                <option value="">All Suppliers</option>
                {suppliers.map((sp) => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
              </select>
              <button type="button" onClick={() => loadDashboard(siteId)} className="rounded bg-slate-950 px-3 py-1.5 font-semibold text-white">Filter</button>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setSortCol(sortCol === 'stockValue' ? 'totalPurchaseValue' : 'stockValue')} className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1.5 font-semibold">
                <ArrowUpDown className="h-3.5 w-3.5" /> Sort Value
              </button>
              <button type="button" onClick={exportTableCsv} className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1.5 font-semibold">
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" /> Excel CSV
              </button>
              <button type="button" onClick={() => downloadAuthedFile(`/site-materials/sites/${siteId}/reports/pdf?type=MATERIAL_COST`, `Site-Materials-${dash?.site?.code || 'site'}.pdf`)} className="inline-flex items-center gap-1 rounded bg-amber-500 px-2.5 py-1.5 font-semibold text-slate-950">
                <Download className="h-3.5 w-3.5" /> PDF
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Material (Unit)</th>
                  <th className="py-2 pr-2 text-right">Purchased</th>
                  <th className="py-2 pr-2 text-right">Received</th>
                  <th className="py-2 pr-2 text-right">Issued</th>
                  <th className="py-2 pr-2 text-right">Consumed</th>
                  <th className="py-2 pr-2 text-right">Wastage</th>
                  <th className="py-2 pr-2 text-right">Available</th>
                  <th className="py-2 pr-2 text-right">Rate</th>
                  <th className="py-2 pr-2 text-right">Purchase Val</th>
                  <th className="py-2 pr-2 text-right">Consump Val</th>
                  <th className="py-2 pr-2 text-right">Stock Value</th>
                  <th className="py-2 pr-2">Supplier / Last Date</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedMaterialTable.map((r: any) => {
                  const matMaster = materials.find((m) => m.id === r.materialId);
                  return (
                    <React.Fragment key={r.materialId}>
                      <tr className="hover:bg-slate-50">
                        <td className="py-2 pr-3">
                          <div className="font-bold text-slate-900">{r.name}</div>
                          <div className="text-[10px] text-slate-500">{r.sku} • {r.unit} • Central: {r.centralQty}</div>
                        </td>
                        <td className="py-2 pr-2 text-right">{r.purchasedQty}</td>
                        <td className="py-2 pr-2 text-right">{r.receivedQty}</td>
                        <td className="py-2 pr-2 text-right text-indigo-700">{r.issuedQty}</td>
                        <td className="py-2 pr-2 text-right text-blue-700 font-semibold">{r.consumedQty}</td>
                        <td className="py-2 pr-2 text-right text-red-600">{r.wastageQty}</td>
                        <td className="py-2 pr-2 text-right font-extrabold text-emerald-700">{r.availableQty}</td>
                        <td className="py-2 pr-2 text-right">{formatINR(r.purchaseRate)}</td>
                        <td className="py-2 pr-2 text-right">{formatINR(r.totalPurchaseValue)}</td>
                        <td className="py-2 pr-2 text-right">{formatINR(r.consumptionValue)}</td>
                        <td className="py-2 pr-2 text-right font-bold">{formatINR(r.stockValue)}</td>
                        <td className="py-2 pr-2">
                          <div>{r.supplierName}</div>
                          <div className="text-[10px] text-slate-500">{r.lastPurchaseDate || '—'}</div>
                        </td>
                        <td className="py-2 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              if (editRowMatId === r.materialId) {
                                setEditRowMatId(null);
                              } else {
                                setEditRowMatId(r.materialId);
                                setEmName(matMaster?.name || r.name || '');
                                setEmCat(matMaster?.category || r.category || 'BUILDING MATERIAL');
                                setEmUom(matMaster?.uom || r.unit || 'NOS');
                                setEmRate(String(matMaster?.standardRate ?? r.purchaseRate ?? 0));
                                setEmGst(String(matMaster?.gstRate ?? 18));
                                setEmReorder(String(r.reorderLevel ?? matMaster?.reorderLevel ?? 0));
                                setEmBudget(String(r.budgetAmount ?? 0));
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Pencil className="h-3 w-3" /> Edit
                          </button>
                        </td>
                      </tr>
                      {editRowMatId === r.materialId && (
                        <tr className="bg-amber-50/60">
                          <td colSpan={13} className="p-3">
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                runAction(async () => {
                                  await apiFetch(`/procurement/materials/${r.materialId}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({
                                      name: emName,
                                      category: emCat,
                                      uom: emUom,
                                      standardRate: Number(emRate || 0),
                                      gstRate: Number(emGst || 0),
                                      reorderLevel: Number(emReorder || 0),
                                    }),
                                  });
                                  await apiFetch('/site-materials/configs', {
                                    method: 'POST',
                                    body: JSON.stringify({
                                      siteId,
                                      materialId: r.materialId,
                                      reorderLevel: Number(emReorder || 0),
                                      budgetAmount: Number(emBudget || 0),
                                    }),
                                  });
                                  setEditRowMatId(null);
                                  setMsg(`Updated material ${r.sku} — ${emName}.`);
                                });
                              }}
                              className="grid gap-2 sm:grid-cols-7 items-end text-xs"
                            >
                              <div className="sm:col-span-2">
                                <label className="mb-1 block font-semibold">Material Name *</label>
                                <input required value={emName} onChange={(e) => setEmName(e.target.value)} className="w-full rounded border bg-white px-2 py-1 font-semibold" />
                              </div>
                              <div>
                                <label className="mb-1 block font-semibold">Category</label>
                                <input required value={emCat} onChange={(e) => setEmCat(e.target.value)} className="w-full rounded border bg-white px-2 py-1 uppercase" />
                              </div>
                              <div>
                                <label className="mb-1 block font-semibold">Unit</label>
                                <select value={emUom} onChange={(e) => setEmUom(e.target.value)} className="w-full rounded border bg-white px-2 py-1">
                                  {STANDARD_UNITS.map((u) => <option key={u.code} value={u.code}>{u.code}</option>)}
                                </select>
                              </div>
                              <div>
                                <label className="mb-1 block font-semibold">Std Rate (₹)</label>
                                <input type="number" min="0" step="0.01" value={emRate} onChange={(e) => setEmRate(e.target.value)} className="w-full rounded border bg-white px-2 py-1 font-bold" />
                              </div>
                              <div>
                                <label className="mb-1 block font-semibold">Site Budget (₹)</label>
                                <input type="number" min="0" step="0.01" value={emBudget} onChange={(e) => setEmBudget(e.target.value)} className="w-full rounded border bg-white px-2 py-1" />
                              </div>
                              <div className="flex gap-1.5">
                                <button type="submit" className="rounded bg-slate-950 px-3 py-1.5 font-bold text-white">Save</button>
                                <button type="button" onClick={() => setEditRowMatId(null)} className="rounded border bg-white px-2.5 py-1.5">Cancel</button>
                              </div>
                            </form>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
                {sortedMaterialTable.length === 0 && (
                  <tr>
                    <td colSpan={13} className="py-6 text-center text-slate-500">No material transactions recorded at this site yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: MATERIAL PURCHASES & SUPPLIER PAYMENTS */}
      {activeTab === 'PURCHASES' && (
        <div className="space-y-6 text-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                const res = await apiFetch<any>('/site-materials/purchases', {
                  method: 'POST',
                  body: JSON.stringify({
                    purchaseDate: purDate,
                    siteId,
                    supplierId: purSupplierId,
                    purchaseRoute: purRoute,
                    invoiceNumber: purInvNo || undefined,
                    transportCharges: Number(purTransport || 0),
                    loadingUnloading: Number(purLoading || 0),
                    paymentMode: purPayMode,
                    paidNowAmount: Number(purPaidNow || 0),
                    items: purItems.map((it) => ({
                      materialId: it.materialId,
                      brand: it.brand || undefined,
                      specification: it.specification || undefined,
                      quantity: Number(it.quantity),
                      purchaseRate: Number(it.purchaseRate),
                      discount: Number(it.discount || 0),
                    })),
                  }),
                });
                setPurInvNo('');
                setPurPaidNow('0');
                setMsg(`Material Purchase ${res.purchaseNumber} recorded & posted to inventory/accounting.`);
              });
            }}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
          >
            <div className="font-bold text-sm text-slate-900">Record Direct Site / Central Warehouse Purchase Invoice</div>
            <div className="grid gap-3 sm:grid-cols-4">
              <input type="date" value={purDate} onChange={(e) => setPurDate(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" required />
              <select value={purSupplierId} onChange={(e) => setPurSupplierId(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" required>
                {suppliers.map((sp) => <option key={sp.id} value={sp.id}>{sp.code} — {sp.name}</option>)}
              </select>
              <select value={purRoute} onChange={(e) => setPurRoute(e.target.value as any)} className="rounded border border-slate-300 px-2.5 py-1.5">
                <option value="SITE">Direct Purchase for Site Store</option>
                <option value="CENTRAL_WAREHOUSE">Through Central Warehouse</option>
              </select>
              <input placeholder="Supplier Invoice #" value={purInvNo} onChange={(e) => setPurInvNo(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
              <input type="number" min="0" placeholder="Transport (₹)" value={purTransport} onChange={(e) => setPurTransport(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
              <input type="number" min="0" placeholder="Loading/Unloading (₹)" value={purLoading} onChange={(e) => setPurLoading(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
              <input type="number" min="0" placeholder="Paid Now (₹ Partial/Full)" value={purPaidNow} onChange={(e) => setPurPaidNow(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
              <select value={purPayMode} onChange={(e) => setPurPayMode(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5">
                <option value="BANK">Bank Transfer</option>
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="CHEQUE">Cheque</option>
              </select>
            </div>

            {purItems.map((it, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-6 bg-slate-50 p-2 rounded">
                <select
                  value={it.materialId}
                  onChange={(e) =>
                    setPurItems((prev) => prev.map((x, i) => (i === idx ? { ...x, materialId: e.target.value } : x)))
                  }
                  className="rounded border border-slate-300 bg-white px-2 py-1"
                >
                  {materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.uom})</option>)}
                </select>
                <input placeholder="Brand" value={it.brand} onChange={(e) => setPurItems((prev) => prev.map((x, i) => (i === idx ? { ...x, brand: e.target.value } : x)))} className="rounded border border-slate-300 bg-white px-2 py-1" />
                <input placeholder="Specification" value={it.specification} onChange={(e) => setPurItems((prev) => prev.map((x, i) => (i === idx ? { ...x, specification: e.target.value } : x)))} className="rounded border border-slate-300 bg-white px-2 py-1" />
                <input type="number" min="0.01" step="0.01" placeholder="Qty" value={it.quantity} onChange={(e) => setPurItems((prev) => prev.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x)))} className="rounded border border-slate-300 bg-white px-2 py-1" />
                <input type="number" min="0" step="0.01" placeholder="Rate (₹)" value={it.purchaseRate} onChange={(e) => setPurItems((prev) => prev.map((x, i) => (i === idx ? { ...x, purchaseRate: e.target.value } : x)))} className="rounded border border-slate-300 bg-white px-2 py-1" />
                <input type="number" min="0" step="0.01" placeholder="Discount (₹)" value={it.discount} onChange={(e) => setPurItems((prev) => prev.map((x, i) => (i === idx ? { ...x, discount: e.target.value } : x)))} className="rounded border border-slate-300 bg-white px-2 py-1" />
              </div>
            ))}
            <div className="flex gap-2">
              <button type="button" onClick={() => setPurItems((p) => [...p, { materialId: materials[0]?.id || '', brand: '', specification: '', quantity: '1', purchaseRate: '0', discount: '0' }])} className="inline-flex items-center gap-1 rounded border border-slate-300 px-3 py-1.5 font-semibold">
                <Plus className="h-3.5 w-3.5" /> Add Item
              </button>
              <button type="submit" className="rounded bg-slate-950 px-4 py-1.5 font-semibold text-white">Save Purchase & Update Stock</button>
            </div>
          </form>

          {/* Supplier Payment Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                const res = await apiFetch<any>('/site-materials/supplier-payments', {
                  method: 'POST',
                  body: JSON.stringify({
                    paymentDate: today,
                    supplierId: spSupplierId,
                    purchaseInvoiceId: spInvId || undefined,
                    siteId,
                    amount: Number(spAmount),
                    paymentMode: spMode,
                    referenceNo: spRef || undefined,
                    idempotencyKey: `sp-${siteId}-${Date.now()}`,
                  }),
                });
                setSpAmount('');
                setSpRef('');
                setMsg(`Supplier payment ${res.paymentNumber} posted (Dr Supplier AP / Cr Bank-Cash).`);
              });
            }}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm grid gap-3 sm:grid-cols-5 items-end"
          >
            <div className="sm:col-span-5 font-bold text-sm text-slate-900">Record Partial / Full Supplier Payment</div>
            <select value={spSupplierId} onChange={(e) => setSpSupplierId(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5">
              {suppliers.map((sp) => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
            </select>
            <select value={spInvId} onChange={(e) => setSpInvId(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5">
              <option value="">On-Account / General Site</option>
              {(dash?.purchaseInvoices || []).filter((i: any) => i.paymentStatus !== 'PAID').map((i: any) => (
                <option key={i.id} value={i.id}>{i.purchaseNumber} (Due: {formatINR(Number(i.totalAmount) - Number(i.paidAmount))})</option>
              ))}
            </select>
            <input type="number" min="1" step="0.01" required placeholder="Amount (₹)" value={spAmount} onChange={(e) => setSpAmount(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <select value={spMode} onChange={(e) => setSpMode(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5">
              <option value="BANK">Bank Transfer</option>
              <option value="UPI">UPI</option>
              <option value="CASH">Cash</option>
              <option value="CHEQUE">Cheque</option>
            </select>
            <button type="submit" className="rounded bg-slate-950 px-3 py-1.5 font-semibold text-white">Pay Supplier</button>
          </form>
        </div>
      )}

      {/* TAB 3: GRN RECEIVING */}
      {activeTab === 'GRN' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
            <Truck className="h-4 w-4 text-amber-600" /> Site Goods Received Note (GRN) with Supervisor Approval
          </div>
          {selectedGrnPo ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  const res = await apiFetch<any>('/site-materials/grns', {
                    method: 'POST',
                    body: JSON.stringify({
                      poId: selectedGrnPo.id,
                      receivedDate: today,
                      challanNumber: grnChallan || undefined,
                      supervisorApproveNow: grnApproveNow,
                      items: selectedGrnPo.items
                        .filter((i: any) => Number(i.orderedQty) > Number(i.receivedQty))
                        .map((i: any) => ({
                          poItemId: i.id,
                          receivedQty: Number(i.orderedQty) - Number(i.receivedQty),
                          acceptedQty: Number(i.orderedQty) - Number(i.receivedQty),
                          rejectedQty: 0,
                          damagedQty: 0,
                        })),
                    }),
                  });
                  setGrnChallan('');
                  setMsg(`GRN ${res.grnNumber} created (${res.approvalStatus}).`);
                });
              }}
              className="grid gap-3 sm:grid-cols-4 rounded-lg bg-slate-50 p-3"
            >
              <select value={grnPoId || selectedGrnPo.id} onChange={(e) => setGrnPoId(e.target.value)} className="rounded border border-slate-300 bg-white px-2.5 py-1.5">
                {eligibleGrnPos.map((po: any) => <option key={po.id} value={po.id}>{po.poNumber} — {po.supplier.name}</option>)}
              </select>
              <input placeholder="Delivery Challan #" value={grnChallan} onChange={(e) => setGrnChallan(e.target.value)} className="rounded border border-slate-300 bg-white px-2.5 py-1.5" />
              <label className="inline-flex items-center gap-2 font-medium">
                <input type="checkbox" checked={grnApproveNow} onChange={(e) => setGrnApproveNow(e.target.checked)} />
                Supervisor Approve Immediately
              </label>
              <button type="submit" className="rounded bg-slate-950 px-3 py-1.5 font-semibold text-white">Receive Remaining PO Items</button>
            </form>
          ) : (
            <p className="text-slate-500">No open approved POs for this site (use Purchases tab for Direct Purchases or Procurement to raise a PO).</p>
          )}

          <div className="space-y-2">
            {(dash?.grns || []).map((g: any) => (
              <div key={g.id} className="flex items-center justify-between rounded border border-slate-200 p-3">
                <div>
                  <strong>{g.grnNumber}</strong> ({g.po?.poNumber}) • {g.supplier?.name} • {formatDate(g.receivedDate)} •{' '}
                  <span className="font-bold text-amber-700">{g.approvalStatus}</span>
                </div>
                {g.approvalStatus === 'PENDING' && (
                  <button
                    type="button"
                    onClick={() => runAction(async () => {
                      await apiFetch(`/site-materials/grns/${g.id}/approve`, { method: 'POST' });
                      setMsg(`GRN ${g.grnNumber} approved & added to usable site stock.`);
                    })}
                    className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve GRN
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: ISSUE TO WORK ACTIVITY */}
      {activeTab === 'ISSUES' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 text-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                const res = await apiFetch<any>('/site-materials/issues', {
                  method: 'POST',
                  body: JSON.stringify({
                    issueDate: issDate,
                    siteId,
                    materialId: issMatId,
                    issuedQty: Number(issQty),
                    workActivity: issActivity,
                    floorArea: issArea || undefined,
                    issuedTo: issTo,
                    receivedBy: issReceivedBy || undefined,
                  }),
                });
                setIssQty('');
                setIssTo('');
                setMsg(`Material Issue ${res.issueNumber} recorded (reduces store stock without inflating consumption expense).`);
              });
            }}
            className="grid gap-3 sm:grid-cols-4"
          >
            <input type="date" value={issDate} onChange={(e) => setIssDate(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" required />
            <select value={issMatId} onChange={(e) => setIssMatId(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" required>
              {materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.uom})</option>)}
            </select>
            <input type="number" min="0.01" step="0.01" required placeholder="Issued Qty" value={issQty} onChange={(e) => setIssQty(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <input required placeholder="Work Activity (e.g. Slab / Foundation)" value={issActivity} onChange={(e) => setIssActivity(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <input placeholder="Floor / Room / Area" value={issArea} onChange={(e) => setIssArea(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <input required placeholder="Issued To (Crew / Mason)" value={issTo} onChange={(e) => setIssTo(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <input placeholder="Received By" value={issReceivedBy} onChange={(e) => setIssReceivedBy(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <button type="submit" className="rounded bg-slate-950 px-3 py-1.5 font-semibold text-white">+ Issue Material</button>
          </form>

          <div className="space-y-1.5">
            {(dash?.issues || []).map((i: any) => (
              <div key={i.id} className="flex justify-between rounded border border-slate-200 p-2.5">
                <span>
                  <strong>{i.issueNumber}</strong> ({formatDate(i.issueDate)}): {i.material.name} — <strong>{i.issuedQty} {i.unit}</strong> → {i.workActivity} ({i.issuedTo})
                </span>
                <span className="font-bold text-emerald-700">{i.approvalStatus}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: ACTUAL CONSUMPTION */}
      {activeTab === 'CONSUMPTION' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 text-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                const res = await apiFetch<any>('/site-materials/consumptions', {
                  method: 'POST',
                  body: JSON.stringify({
                    consumptionDate: consDate,
                    siteId,
                    materialId: consMatId,
                    issueId: consIssueId || undefined,
                    consumedQty: Number(consQty),
                    workActivity: consActivity,
                    floorArea: consArea || undefined,
                  }),
                });
                setConsQty('');
                setMsg(`Consumption ${res.consumptionNumber} posted (${formatINR(res.totalCost)} -> Dr Material Consumption 5002).`);
              });
            }}
            className="grid gap-3 sm:grid-cols-3"
          >
            <input type="date" value={consDate} onChange={(e) => setConsDate(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" required />
            <select value={consMatId} onChange={(e) => setConsMatId(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" required>
              {materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.uom})</option>)}
            </select>
            <select value={consIssueId} onChange={(e) => setConsIssueId(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5">
              <option value="">Direct from Site Store (Deducts Stock)</option>
              {(dash?.issues || []).filter((i: any) => i.approvalStatus === 'APPROVED').map((i: any) => (
                <option key={i.id} value={i.id}>Settle Issued {i.issueNumber}: {i.material.name} ({i.issuedQty})</option>
              ))}
            </select>
            <input type="number" min="0.01" step="0.01" required placeholder="Consumed Qty" value={consQty} onChange={(e) => setConsQty(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <input required placeholder="Work Activity" value={consActivity} onChange={(e) => setConsActivity(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <div className="flex gap-2">
              <input placeholder="Floor / Room / Area" value={consArea} onChange={(e) => setConsArea(e.target.value)} className="flex-1 rounded border border-slate-300 px-2.5 py-1.5" />
              <button type="submit" className="rounded bg-slate-950 px-3 py-1.5 font-semibold text-white">Record Consumption</button>
            </div>
          </form>

          <div className="space-y-1.5">
            {(dash?.consumptions || []).map((c: any) => (
              <div key={c.id} className="flex justify-between rounded border border-slate-200 p-2.5">
                <span>
                  <strong>{c.consumptionNumber}</strong> ({formatDate(c.consumptionDate)}): {c.material.name} — {c.consumedQty} {c.unit} ({c.workActivity})
                </span>
                <span className="font-bold text-slate-900">{formatINR(c.totalCost)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: RETURNS & WASTAGE */}
      {activeTab === 'RETURNS_WASTAGE' && (
        <div className="grid gap-6 lg:grid-cols-2 text-xs">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Material Returns (To Store / To Supplier)</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  const res = await apiFetch<any>('/site-materials/returns', {
                    method: 'POST',
                    body: JSON.stringify({
                      returnType: retType,
                      returnDate: today,
                      siteId,
                      materialId: retMatId,
                      supplierId: retType === 'RETURN_TO_SUPPLIER' ? retSuppId : undefined,
                      returnQty: Number(retQty),
                      condition: retCond,
                      reason: retReason,
                      creditNoteNumber: retCreditNote || undefined,
                      returnedBy: retBy || 'Site Crew',
                    }),
                  });
                  setRetQty('');
                  setRetReason('');
                  setMsg(`Return ${res.returnNumber} logged (Approval: ${res.approvalStatus}).`);
                });
              }}
              className="grid gap-2 sm:grid-cols-2"
            >
              <select value={retType} onChange={(e) => setRetType(e.target.value as any)} className="rounded border border-slate-300 px-2 py-1.5">
                <option value="RETURN_TO_STORE">Return to Store</option>
                <option value="RETURN_TO_SUPPLIER">Return to Supplier</option>
              </select>
              <select value={retMatId} onChange={(e) => setRetMatId(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5">
                {materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              {retType === 'RETURN_TO_SUPPLIER' && (
                <>
                  <select value={retSuppId} onChange={(e) => setRetSuppId(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5">
                    {suppliers.map((sp) => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
                  </select>
                  <input placeholder="Credit Note #" value={retCreditNote} onChange={(e) => setRetCreditNote(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5" />
                </>
              )}
              <input type="number" min="0.01" step="0.01" required placeholder="Return Qty" value={retQty} onChange={(e) => setRetQty(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5" />
              <input placeholder="Returned By" value={retBy} onChange={(e) => setRetBy(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5" />
              <input required placeholder="Reason *" value={retReason} onChange={(e) => setRetReason(e.target.value)} className="sm:col-span-2 rounded border border-slate-300 px-2 py-1.5" />
              <button type="submit" className="sm:col-span-2 rounded bg-slate-950 py-1.5 font-semibold text-white">Submit Return Request</button>
            </form>
            {(dash?.returns || []).map((r: any) => (
              <div key={r.id} className="flex items-center justify-between rounded border border-slate-200 p-2">
                <span><strong>{r.returnNumber}</strong> ({r.returnType}): {r.material.name} × {r.returnQty} — {r.approvalStatus}</span>
                {r.approvalStatus === 'PENDING' && (
                  <button type="button" onClick={() => runAction(async () => { await apiFetch(`/site-materials/returns/${r.id}/approve`, { method: 'POST' }); setMsg(`Return ${r.returnNumber} approved.`); })} className="rounded bg-emerald-600 px-2 py-1 text-white font-semibold">Approve</button>
                )}
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Material Wastage & Damage Register</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  const res = await apiFetch<any>('/site-materials/wastages', {
                    method: 'POST',
                    body: JSON.stringify({
                      wastageDate: today,
                      siteId,
                      materialId: wstMatId,
                      workActivity: wstActivity,
                      wastageQty: Number(wstQty),
                      reason: wstReason,
                      deductFromStoreStock: wstDeduct,
                      notes: wstNotes || undefined,
                    }),
                  });
                  setWstQty('');
                  setWstNotes('');
                  setMsg(`Wastage ${res.wastageNumber} logged (Approval: ${res.approvalStatus}).`);
                });
              }}
              className="grid gap-2 sm:grid-cols-2"
            >
              <select value={wstMatId} onChange={(e) => setWstMatId(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5">
                {materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <select value={wstReason} onChange={(e) => setWstReason(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5">
                {WASTAGE_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
              <input type="number" min="0.01" step="0.01" required placeholder="Wastage Qty" value={wstQty} onChange={(e) => setWstQty(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5" />
              <input required placeholder="Work Activity" value={wstActivity} onChange={(e) => setWstActivity(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5" />
              <label className="sm:col-span-2 inline-flex items-center gap-2">
                <input type="checkbox" checked={wstDeduct} onChange={(e) => setWstDeduct(e.target.checked)} />
                Deduct from Store Stock (uncheck if already issued to crew)
              </label>
              <button type="submit" className="sm:col-span-2 rounded bg-slate-950 py-1.5 font-semibold text-white">Report Wastage / Damage</button>
            </form>
            {(dash?.wastages || []).map((w: any) => (
              <div key={w.id} className="flex items-center justify-between rounded border border-slate-200 p-2">
                <span><strong>{w.wastageNumber}</strong> ({w.reason}): {w.material.name} × {w.wastageQty} ({formatINR(w.totalWastageCost)}) — {w.approvalStatus}</span>
                {w.approvalStatus === 'PENDING' && (
                  <button type="button" onClick={() => runAction(async () => { await apiFetch(`/site-materials/wastages/${w.id}/approve`, { method: 'POST' }); setMsg(`Wastage ${w.wastageNumber} approved.`); })} className="rounded bg-emerald-600 px-2 py-1 text-white font-semibold">Approve</button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: MOVEMENT HISTORY, ADJUSTMENTS & REORDER CONFIG */}
      {activeTab === 'HISTORY' && (
        <div className="space-y-6 text-xs">
          <div className="grid gap-4 lg:grid-cols-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await apiFetch('/site-materials/configs', {
                    method: 'POST',
                    body: JSON.stringify({
                      siteId,
                      materialId: cfgMatId,
                      reorderLevel: Number(cfgReorder || 0),
                      budgetAmount: Number(cfgBudget || 0),
                    }),
                  });
                  setMsg('Site reorder level & material budget updated.');
                });
              }}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm grid gap-2 sm:grid-cols-4 items-end"
            >
              <div className="sm:col-span-4 font-bold text-slate-900">Site Reorder Level & Budget Configuration</div>
              <select value={cfgMatId} onChange={(e) => setCfgMatId(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5">
                {materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <input type="number" min="0" placeholder="Reorder Qty" value={cfgReorder} onChange={(e) => setCfgReorder(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5" />
              <input type="number" min="0" placeholder="Budget (₹)" value={cfgBudget} onChange={(e) => setCfgBudget(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5" />
              <button type="submit" className="rounded bg-slate-950 px-3 py-1.5 font-semibold text-white">Save Config</button>
            </form>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  const res = await apiFetch<any>('/site-materials/adjustments', {
                    method: 'POST',
                    body: JSON.stringify({
                      adjustmentDate: today,
                      siteId,
                      materialId: adjMatId,
                      quantityDelta: Number(adjDelta),
                      reason: adjReason,
                    }),
                  });
                  setAdjDelta('');
                  setAdjReason('');
                  setMsg(`Stock Adjustment ${res.adjustmentNumber} submitted for approval.`);
                });
              }}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm grid gap-2 sm:grid-cols-4 items-end"
            >
              <div className="sm:col-span-4 font-bold text-slate-900">Stock Reconciliation Adjustment</div>
              <select value={adjMatId} onChange={(e) => setAdjMatId(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5">
                {materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <input type="number" step="0.01" required placeholder="Qty (+/-)" value={adjDelta} onChange={(e) => setAdjDelta(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5" />
              <input required placeholder="Reason" value={adjReason} onChange={(e) => setAdjReason(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5" />
              <button type="submit" className="rounded bg-amber-500 px-3 py-1.5 font-semibold text-slate-950">Submit Adjust</button>
            </form>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
            <h3 className="mb-3 text-sm font-bold text-slate-900">Complete Material Movement History ({dash?.movementHistory?.length || 0})</h3>
            <table className="w-full text-left">
              <thead className="border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Ref #</th>
                  <th className="py-2 pr-3">Event Type</th>
                  <th className="py-2 pr-3">Material</th>
                  <th className="py-2 pr-3 text-right">Qty</th>
                  <th className="py-2 pr-3">Source → Destination</th>
                  <th className="py-2 pr-3 text-right">Value</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(dash?.movementHistory || []).map((m: any) => (
                  <tr key={`${m.eventType}-${m.id}`}>
                    <td className="py-2 pr-3">{m.date}</td>
                    <td className="py-2 pr-3 font-mono font-bold">{m.refNumber}</td>
                    <td className="py-2 pr-3"><span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold">{m.eventType}</span></td>
                    <td className="py-2 pr-3">{m.materialName}</td>
                    <td className="py-2 pr-3 text-right">{m.quantity} {m.unit}</td>
                    <td className="py-2 pr-3">{m.source} → {m.destination}</td>
                    <td className="py-2 pr-3 text-right font-semibold">{m.amount ? formatINR(m.amount) : '—'}</td>
                    <td className="py-2 font-bold text-slate-700">{m.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 8: ALL 12 SITE-WISE REPORTS */}
      {activeTab === 'REPORTS' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-amber-600" />
              <select value={reportType} onChange={(e) => setReportType(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 font-semibold">
                {REPORT_TYPES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>
            <button
              type="button"
              onClick={() => downloadAuthedFile(`/site-materials/sites/${siteId}/reports/pdf?type=${reportType}`, `${dash?.site?.code || 'site'}-${reportType}.pdf`)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3.5 py-2 font-semibold text-white"
            >
              <Download className="h-4 w-4 text-amber-400" /> Download Report PDF
            </button>
          </div>

          {reportData && (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-slate-200 uppercase text-slate-500">
                  <tr>
                    {reportData.columns.map((c: string) => <th key={c} className="py-2 pr-3">{c}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportData.rows.map((row: any[], idx: number) => (
                    <tr key={idx}>
                      {row.map((cell: any, cIdx: number) => <td key={cIdx} className="py-2 pr-3">{String(cell ?? '—')}</td>)}
                    </tr>
                  ))}
                  {reportData.rows.length === 0 && (
                    <tr><td colSpan={reportData.columns.length} className="py-6 text-center text-slate-500">No rows for this report.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
