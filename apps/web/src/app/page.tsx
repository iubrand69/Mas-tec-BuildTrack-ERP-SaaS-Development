'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Building2,
  CalendarClock,
  ClipboardCheck,
  FileText,
  Hammer,
  HardHat,
  Layers,
  MapPin,
  Package,
  PackagePlus,
  Pencil,
  Receipt,
  Scale,
  Search,
  ShoppingCart,
  Wrench,
  X,
} from 'lucide-react';
import { apiFetch, formatDate, formatINR } from '@/lib/api';
import { useAuth } from '@/components/AuthContext';
import {
  ProjectQuickActionModal,
  QuickActionMode,
  QuickActionProject,
} from '@/components/ProjectQuickActionModal';
import { QuickAddMaterialModal } from '@/components/QuickAddMaterialModal';
import { ProjectProgressBar } from '@/components/ProjectProgressBar';

interface DashboardSummary {
  projectCount: number;
  renovationProjectCount: number;
  siteCount: number;
  activeLabourCount: number;
  todayAttendanceCount: number;
  pendingPrCount: number;
  openPoCount: number;
  warehouses: number;
  totalInventoryValue: number;
  lowStockAlerts: number;
  customerCount: number;
  openServiceBookingsCount: number;
  activeAmcCount: number;
  activeWarrantyCount: number;
  serviceReceivables: number;
  recentJournals: Array<{
    id: string;
    entryNumber: string;
    entryDate: string;
    sourceType: string;
    narration: string;
    totalDebit: string;
    totalCredit: string;
  }>;
  workforceDetails?: any[];
  workforceBySite?: any[];
  receivablesDetails?: any[];
  projectsDetails?: any[];
  procurementDetails?: { pendingPrs: any[]; openPos: any[] };
  inventoryDetails?: any[];
  renovationDetails?: { projects: any[]; customers: any[] };
  handymanJobsDetails?: any[];
  amcWarrantyDetails?: { amcContracts: any[]; warranties: any[] };
  inHandSummary?: {
    totalInHand: number;
    cashBalance: number;
    bankBalance: number;
    totalReceived: number;
    supplierPaid: number;
    manpowerPaid: number;
    otherPaid: number;
    totalPaidOut: number;
    bySite: Array<{
      key: string;
      siteId: string | null;
      projectId: string | null;
      label: string;
      projectName: string;
      received: number;
      supplierPaid: number;
      manpowerPaid: number;
      otherPaid: number;
      netInHand: number;
    }>;
    recentMovements: Array<{
      id: string;
      date: string;
      entryNumber: string;
      accountCode: string;
      modeLabel: string;
      sourceType: string;
      siteLabel: string;
      narration: string;
      inAmount: number;
      outAmount: number;
    }>;
  };
}

type KpiModalType =
  | 'PROJECTS'
  | 'WORKFORCE'
  | 'PROCUREMENT'
  | 'INVENTORY'
  | 'RENOVATION'
  | 'HANDYMAN'
  | 'AMC'
  | 'RECEIVABLES'
  | 'SUPPLIER_BALANCES'
  | 'IN_HAND'
  | null;

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [supplierBalData, setSupplierBalData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<KpiModalType>(null);
  const [wfView, setWfView] = useState<'BY_SITE' | 'TABLE'>('BY_SITE');
  const [wfSiteFilter, setWfSiteFilter] = useState('');
  const [wfSearch, setWfSearch] = useState('');
  const [modalSearch, setModalSearch] = useState('');
  const [quickAction, setQuickAction] = useState<{
    mode: QuickActionMode;
    project: QuickActionProject;
    siteId: string;
  } | null>(null);
  const [quickMsg, setQuickMsg] = useState<string | null>(null);
  const [showQuickMatModal, setShowQuickMatModal] = useState(false);
  const [clearingStockId, setClearingStockId] = useState<string | null>(null);

  // Dashboard inline Edit Project / Handyman / Material state
  const [editDashProjId, setEditDashProjId] = useState<string | null>(null);
  const [dpName, setDpName] = useState('');
  const [dpStatus, setDpStatus] = useState('ACTIVE');
  const [dpClient, setDpClient] = useState('');
  const [dpContract, setDpContract] = useState('0');
  const [dpBudget, setDpBudget] = useState('0');
  const [dpBusy, setDpBusy] = useState(false);

  const [editDashJobId, setEditDashJobId] = useState<string | null>(null);
  const [djTitle, setDjTitle] = useState('');
  const [djAddress, setDjAddress] = useState('');
  const [djScheduled, setDjScheduled] = useState('');
  const [djBusy, setDjBusy] = useState(false);

  const [editDashMatId, setEditDashMatId] = useState<string | null>(null);
  const [dmName, setDmName] = useState('');
  const [dmRate, setDmRate] = useState('0');
  const [dmBusy, setDmBusy] = useState(false);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);
  const [supPayTarget, setSupPayTarget] = useState<{
    supplierId: string;
    supplierName: string;
    siteId: string;
    purchaseInvoiceId?: string;
    docNumber?: string;
    maxAmount: number;
  } | null>(null);
  const [supPayAmt, setSupPayAmt] = useState('');
  const [supPayMode, setSupPayMode] = useState<'CASH' | 'UPI' | 'BANK' | 'CHEQUE' | 'CARD' | 'OTHER'>('CASH');
  const [supPayRef, setSupPayRef] = useState('');
  const [supPayBusy, setSupPayBusy] = useState(false);

  const [supRetTarget, setSupRetTarget] = useState<{
    supplierId: string;
    supplierName: string;
    options: Array<{
      materialId: string;
      materialName: string;
      uom: string;
      siteId: string;
      siteCode: string;
      siteName: string;
      rate: number;
      maxQty: number;
    }>;
  } | null>(null);
  const [supRetKey, setSupRetKey] = useState('');
  const [supRetQty, setSupRetQty] = useState('1');
  const [supRetRate, setSupRetRate] = useState('0');
  const [supRetReason, setSupRetReason] = useState('Excess / Unused');
  const [supRetBusy, setSupRetBusy] = useState(false);

  const handleReturnSupplierSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supRetTarget) return;
    const chosen =
      supRetTarget.options.find((o) => `${o.materialId}::${o.siteId}` === supRetKey) ||
      supRetTarget.options[0];
    const q = Number(supRetQty);
    if (!chosen || !Number.isFinite(q) || q <= 0) return;
    setSupRetBusy(true);
    setError(null);
    try {
      const rateVal = Number(supRetRate || chosen.rate || 0);
      await apiFetch('/site-materials/returns', {
        method: 'POST',
        body: JSON.stringify({
          returnType: 'RETURN_TO_SUPPLIER',
          returnDate: new Date().toISOString().slice(0, 10),
          siteId: chosen.siteId,
          materialId: chosen.materialId,
          supplierId: supRetTarget.supplierId,
          returnQty: q,
          unitCost: rateVal,
          reason: supRetReason.trim() || 'Returned to supplier',
          returnedBy: user?.fullName || 'Admin',
          approveImmediately: true,
        }),
      });
      setQuickMsg(
        `Returned ${q} ${chosen.uom} ${chosen.materialName} (${formatINR(q * rateVal)}) to ${supRetTarget.supplierName}. Supplier Udhar reduced.`,
      );
      setSupRetTarget(null);
      reloadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record supplier return');
    } finally {
      setSupRetBusy(false);
    }
  };

  const handlePaySupplierSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supPayTarget || Number(supPayAmt) <= 0) return;
    setSupPayBusy(true);
    setError(null);
    try {
      await apiFetch('/site-materials/supplier-payments', {
        method: 'POST',
        body: JSON.stringify({
          paymentDate: new Date().toISOString().slice(0, 10),
          supplierId: supPayTarget.supplierId,
          siteId: supPayTarget.siteId,
          purchaseInvoiceId: supPayTarget.purchaseInvoiceId || undefined,
          amount: Number(supPayAmt),
          paymentMode: supPayMode,
          referenceNo: supPayRef.trim() || undefined,
          notes: `Paid from Dashboard Supplier Balance`,
        }),
      });
      setQuickMsg(
        `Paid ${formatINR(Number(supPayAmt))} to ${supPayTarget.supplierName} via ${supPayMode}.`,
      );
      setSupPayTarget(null);
      setSupPayRef('');
      reloadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record supplier payment');
    } finally {
      setSupPayBusy(false);
    }
  };

  const handleMarkDirectUsed = async (items: any[], modeKey: string) => {
    const valid = items.filter((b) => Number(b.quantityOnHand) > 0 && b.siteId && b.materialId);
    if (!valid.length) return;
    setClearingStockId(modeKey);
    setError(null);
    const todayIso = new Date().toISOString().slice(0, 10);
    try {
      for (const b of valid) {
        await apiFetch('/site-materials/consumptions', {
          method: 'POST',
          body: JSON.stringify({
            consumptionDate: todayIso,
            siteId: b.siteId,
            materialId: b.materialId,
            workActivity: 'Direct Supplier Delivery',
            consumedQty: Number(b.quantityOnHand),
            remarks: 'Converted direct-delivered site material to direct use (no stock kept)',
          }),
        });
      }
      setQuickMsg(`Marked ${valid.length} item(s) as direct site use (no warehouse stock kept).`);
      reloadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to convert stock to direct use');
    } finally {
      setClearingStockId(null);
    }
  };

  const reloadDashboard = () => {
    if (!user?.companyId) return;
    Promise.all([
      apiFetch<DashboardSummary>('/dashboard'),
      apiFetch<any>('/site-materials/supplier-balances').catch(() => null),
    ])
      .then(([dash, supBal]) => {
        setData(dash);
        setSupplierBalData(supBal);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard'));
  };

  useEffect(() => {
    reloadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.companyId]);

  if (user?.isSuperAdmin && !user.companyId) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900">MasTec SaaS Control Plane</h1>
          <p className="mt-1 text-sm text-slate-600">
            You are signed in as the platform super-admin. Manage tenant companies, subscription plans, and platform usage.
          </p>
          <Link
            href="/saas"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
          >
            Open SaaS Platform Admin <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Executive Operations Dashboard</h1>
          <p className="text-sm text-slate-500">
            Live database metrics for {user?.company?.name} ({user?.company?.code})
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setQuickMsg(null);
              setShowQuickMatModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 shadow-sm"
          >
            <PackagePlus className="h-3.5 w-3.5" /> + Add Material
          </button>
          <Link
            href="/projects"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            + Projects & Sites
          </Link>
          <Link
            href="/labour"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Attendance & Wages
          </Link>
          <Link
            href="/procurement"
            className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            + Purchase Order / GRN
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {quickMsg && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <span>{quickMsg}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setModalSearch('');
                setActiveModal('SUPPLIER_BALANCES');
              }}
              className="rounded-md border border-amber-400 bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-950 hover:bg-amber-200"
            >
              Supplier Balance (Udhar)
            </button>
            <button
              type="button"
              onClick={() => setShowQuickMatModal(true)}
              className="rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
            >
              + Add Another
            </button>
            <button
              type="button"
              onClick={() => setQuickMsg(null)}
              className="rounded-md p-1 text-emerald-700 hover:bg-emerald-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              icon={<Layers className="h-5 w-5 text-amber-600" />}
              label="Projects / Active Sites"
              value={`${data.projectCount} / ${data.siteCount}`}
              sub={`${data.warehouses} active stores & warehouses • Click for details →`}
              onClick={() => {
                setModalSearch('');
                setActiveModal('PROJECTS');
              }}
            />
            <KpiCard
              icon={<HardHat className="h-5 w-5 text-emerald-600" />}
              label="Active Workforce"
              value={String(data.activeLabourCount)}
              sub={`${data.todayAttendanceCount} present today • Click for site details →`}
              onClick={() => setActiveModal('WORKFORCE')}
            />
            <KpiCard
              icon={<ShoppingCart className="h-5 w-5 text-blue-600" />}
              label="Pending PRs / Open POs"
              value={`${data.pendingPrCount} / ${data.openPoCount}`}
              sub="Procurement pipeline • Click for details →"
              onClick={() => {
                setModalSearch('');
                setActiveModal('PROCUREMENT');
              }}
            />
            <KpiCard
              icon={<Package className="h-5 w-5 text-indigo-600" />}
              label="Direct Material Orders"
              value={formatINR(Number(supplierBalData?.summary?.totalPurchased ?? data.totalInventoryValue))}
              sub={
                Number(data.totalInventoryValue) > 0
                  ? `Stock on hand: ${formatINR(data.totalInventoryValue)} • Click to mark used →`
                  : 'Direct site delivery (₹0 stock kept) • Click for details →'
              }
              alert={Number(data.totalInventoryValue) > 0}
              onClick={() => {
                setModalSearch('');
                setActiveModal('INVENTORY');
              }}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              icon={<Hammer className="h-5 w-5 text-amber-600" />}
              label="Renovation Projects"
              value={String(data.renovationProjectCount)}
              sub={`${data.customerCount} registered customers • Click for details →`}
              onClick={() => {
                setModalSearch('');
                setActiveModal('RENOVATION');
              }}
            />
            <KpiCard
              icon={<Wrench className="h-5 w-5 text-blue-600" />}
              label="Open Handyman Jobs"
              value={String(data.openServiceBookingsCount)}
              sub="Booked, assigned & in-progress • Click for details →"
              onClick={() => {
                setModalSearch('');
                setActiveModal('HANDYMAN');
              }}
            />
            <KpiCard
              icon={<CalendarClock className="h-5 w-5 text-emerald-600" />}
              label="Active AMCs / Warranties"
              value={`${data.activeAmcCount} / ${data.activeWarrantyCount}`}
              sub="Recurring contracts & coverage • Click for details →"
              onClick={() => {
                setModalSearch('');
                setActiveModal('AMC');
              }}
            />
            <KpiCard
              icon={<FileText className="h-5 w-5 text-indigo-600" />}
              label="Service & AMC Receivables"
              value={formatINR(data.serviceReceivables)}
              sub="Outstanding customer invoices • Click for details →"
              onClick={() => {
                setModalSearch('');
                setActiveModal('RECEIVABLES');
              }}
            />
          </div>

          {/* In-Hand Payment (Cash + Bank across Sites, Suppliers & Manpower) */}
          {data.inHandSummary && (() => {
            const ih = data.inHandSummary;
            return (
              <div
                onClick={() => {
                  setModalSearch('');
                  setActiveModal('IN_HAND');
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setModalSearch('');
                    setActiveModal('IN_HAND');
                  }
                }}
                className="cursor-pointer rounded-xl border border-emerald-300 bg-emerald-50/90 p-4 shadow-sm transition hover:border-emerald-500 hover:shadow-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-200 text-emerald-900">
                      <Banknote className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wide text-emerald-900">
                        In-Hand Payment (Cash &amp; Bank Net Balance)
                      </div>
                      <div className="flex flex-wrap items-baseline gap-2.5">
                        <span
                          className={`text-2xl font-extrabold ${
                            ih.totalInHand < 0 ? 'text-red-700' : 'text-slate-950'
                          }`}
                        >
                          {formatINR(ih.totalInHand)}
                        </span>
                        <span className="text-xs font-medium text-slate-600">
                          Cash: <strong>{formatINR(ih.cashBalance)}</strong> • Bank / UPI:{' '}
                          <strong>{formatINR(ih.bankBalance)}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 font-semibold text-emerald-800">
                      + Received: <strong>{formatINR(ih.totalReceived)}</strong>
                    </span>
                    <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700">
                      − Suppliers: <strong className="text-red-700">{formatINR(ih.supplierPaid)}</strong>
                    </span>
                    <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700">
                      − Manpower: <strong className="text-red-700">{formatINR(ih.manpowerPaid)}</strong>
                    </span>
                    {ih.otherPaid > 0 && (
                      <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700">
                        − Site Exp: <strong className="text-red-700">{formatINR(ih.otherPaid)}</strong>
                      </span>
                    )}
                    <span className="rounded-lg bg-slate-950 px-3 py-1.5 font-semibold text-white">
                      Site Cashflow Details →
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Supplier Balance (Udhar / Credit) Live Strip */}
          {(() => {
            const totalUdhar = Number(supplierBalData?.summary?.totalBalancePayable || 0);
            const dueSuppliers = (supplierBalData?.suppliers || []).filter(
              (s: any) => Number(s.balancePayable || 0) > 0,
            );
            return (
              <div
                onClick={() => {
                  setModalSearch('');
                  setSelectedSupplierId(null);
                  setActiveModal('SUPPLIER_BALANCES');
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setModalSearch('');
                    setSelectedSupplierId(null);
                    setActiveModal('SUPPLIER_BALANCES');
                  }
                }}
                className={`cursor-pointer rounded-xl border p-4 shadow-sm transition hover:shadow-md ${
                  totalUdhar > 0
                    ? 'border-amber-300 bg-amber-50/90 hover:border-amber-500'
                    : 'border-slate-200 bg-white hover:border-emerald-400'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                        totalUdhar > 0 ? 'bg-amber-200 text-amber-900' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Banknote className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wide text-slate-600">
                        Supplier Balance (Udhar / Credit Payable)
                      </div>
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-2xl font-extrabold text-slate-950">
                          {formatINR(totalUdhar)}
                        </span>
                        <span className="text-xs font-medium text-slate-600">
                          {dueSuppliers.length > 0
                            ? `across ${dueSuppliers.length} supplier(s)`
                            : 'All supplier bills settled'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {dueSuppliers.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {dueSuppliers.slice(0, 4).map((s: any) => (
                        <button
                          key={s.supplierId}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setModalSearch('');
                            setSupPayTarget(null);
                            setSelectedSupplierId(s.supplierId);
                            setActiveModal('SUPPLIER_BALANCES');
                          }}
                          title={`Click to view ${s.supplierName} bills & materials`}
                          className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold text-slate-900 transition hover:border-amber-600 hover:bg-amber-100"
                        >
                          {s.supplierName}:{' '}
                          <span className="font-extrabold text-amber-800">
                            {formatINR(s.balancePayable)}
                          </span>
                        </button>
                      ))}
                      {dueSuppliers.length > 4 && (
                        <span className="text-xs font-semibold text-amber-900">
                          +{dueSuppliers.length - 4} more
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white">
                      Inspect & Pay Udhar →
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Scale className="h-4 w-4 text-slate-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    Recent Balanced Accounting Journals
                  </h2>
                </div>
                <Link href="/accounting" className="text-xs font-semibold text-amber-700 hover:underline">
                  View Ledger →
                </Link>
              </div>
              {data.recentJournals.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                  No posted journals yet. Approve a Wage Run, issue a Labour Advance, or receive a GRN to post double-entry journals automatically.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="py-2 pr-3">Voucher</th>
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Source</th>
                        <th className="py-2 pr-3">Narration</th>
                        <th className="py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.recentJournals.map((j) => (
                        <tr key={j.id}>
                          <td className="py-2.5 pr-3 font-mono text-xs font-semibold text-slate-800">
                            {j.entryNumber}
                          </td>
                          <td className="py-2.5 pr-3 text-xs text-slate-500">
                            {formatDate(j.entryDate)}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                              {j.sourceType}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 text-slate-700">{j.narration}</td>
                          <td className="py-2.5 text-right font-semibold text-slate-900">
                            {formatINR(j.totalDebit)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-amber-600" />
                <h2 className="text-base font-bold text-slate-900">Phase 1–3 Quick Workflow</h2>
              </div>
              <ol className="space-y-3 text-xs text-slate-600">
                <li className="rounded-lg bg-slate-50 p-3">
                  <div className="font-semibold text-slate-900">1. Projects & Sites</div>
                  Create projects and sites; every site auto-provisions its Site Store Warehouse.
                </li>
                <li className="rounded-lg bg-slate-50 p-3">
                  <div className="font-semibold text-slate-900">2. Workforce & Wages</div>
                  Register workers, mark duplicate-safe attendance, compute wages, approve & pay.
                </li>
                <li className="rounded-lg bg-slate-50 p-3">
                  <div className="font-semibold text-slate-900">3. Procurement & Stock</div>
                  Raise PR → Quote → PO (Central or Direct-to-Site) → GRN → Transfer → Consume.
                </li>
              </ol>
            </div>
          </div>

          {activeModal === 'WORKFORCE' && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
              <div className="flex max-h-[88vh] w-full max-w-5xl flex-col rounded-xl bg-white shadow-2xl">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
                  <div className="flex items-center gap-2.5">
                    <HardHat className="h-5 w-5 text-emerald-600" />
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Active Workforce — Site Deployment ({data.activeLabourCount} workers • {data.todayAttendanceCount} present today)
                      </h2>
                      <p className="text-xs text-slate-500">
                        Site assignments resolved from live Attendance & Work Measurement records.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href="/labour"
                      className="rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      Manage Attendance & Wages
                    </Link>
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Filters */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-6 py-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setWfView('BY_SITE')}
                      className={`rounded-lg px-3 py-1.5 font-semibold ${
                        wfView === 'BY_SITE'
                          ? 'bg-slate-950 text-white'
                          : 'border border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      Grouped by Site
                    </button>
                    <button
                      type="button"
                      onClick={() => setWfView('TABLE')}
                      className={`rounded-lg px-3 py-1.5 font-semibold ${
                        wfView === 'TABLE'
                          ? 'bg-slate-950 text-white'
                          : 'border border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      All Workers Table
                    </button>
                    <select
                      value={wfSiteFilter}
                      onChange={(e) => setWfSiteFilter(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    >
                      <option value="">All Sites</option>
                      {(data.workforceBySite || []).map((grp) => (
                        <option key={grp.siteId || '__UNASSIGNED__'} value={grp.siteId || '__UNASSIGNED__'}>
                          {grp.siteCode} — {grp.siteName} ({grp.workers.length})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
                    <Search className="h-3.5 w-3.5 text-slate-400" />
                    <input
                      placeholder="Search worker, code or trade..."
                      value={wfSearch}
                      onChange={(e) => setWfSearch(e.target.value)}
                      className="outline-none"
                    />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6">
                  {(() => {
                    const q = wfSearch.trim().toLowerCase();
                    const filterWorker = (w: any) =>
                      (!wfSiteFilter || (w.siteId || '__UNASSIGNED__') === wfSiteFilter) &&
                      (!q ||
                        w.fullName.toLowerCase().includes(q) ||
                        w.code.toLowerCase().includes(q) ||
                        w.trade.toLowerCase().includes(q) ||
                        w.siteName.toLowerCase().includes(q));

                    if (wfView === 'BY_SITE') {
                      const groups = (data.workforceBySite || [])
                        .map((g) => ({
                          ...g,
                          workers: g.workers.filter(filterWorker),
                        }))
                        .filter((g) => g.workers.length > 0);

                      if (groups.length === 0) {
                        return (
                          <div className="py-8 text-center text-sm text-slate-500">
                            No active workers match this filter.
                          </div>
                        );
                      }

                      return (
                        <div className="space-y-4">
                          {groups.map((grp) => (
                            <div
                              key={grp.siteId || '__UNASSIGNED__'}
                              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                            >
                              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                                <div className="flex items-center gap-2">
                                  <MapPin className="h-4 w-4 text-amber-600" />
                                  <div>
                                    <div className="text-sm font-bold text-slate-900">
                                      {grp.siteCode} — {grp.siteName}
                                      {grp.siteCity ? ` (${grp.siteCity})` : ''}
                                    </div>
                                    <div className="text-xs text-slate-500">
                                      {grp.projectCode
                                        ? `Project: ${grp.projectCode} — ${grp.projectName}`
                                        : 'No attendance marked yet'}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 text-xs">
                                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 font-bold text-emerald-800">
                                    {grp.presentTodayCount} present today
                                  </span>
                                  <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                                    {grp.workers.length} assigned
                                  </span>
                                </div>
                              </div>

                              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                                {grp.workers.map((w: any) => (
                                  <div
                                    key={w.id}
                                    className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="font-mono font-bold text-slate-900">{w.code}</span>
                                      <span
                                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                          w.isPresentToday
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : 'bg-amber-100 text-amber-800'
                                        }`}
                                      >
                                        {w.todayStatus}
                                      </span>
                                    </div>
                                    <div className="mt-1 text-sm font-bold text-slate-900">{w.fullName}</div>
                                    <div className="text-slate-600">
                                      Trade: <strong>{w.trade}</strong> • {w.wageModel} ({formatINR(w.baseRate)})
                                    </div>
                                    <div className="mt-1 text-[11px] text-slate-500">
                                      Contractor: {w.contractorName}
                                      {w.phone ? ` • Ph: ${w.phone}` : ''}
                                    </div>
                                    {w.lastActiveDate && (
                                      <div className="mt-0.5 text-[11px] text-slate-500">
                                        Last active: {w.lastActiveDate}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      );
                    }

                    const flat = (data.workforceDetails || []).filter(filterWorker);
                    return (
                      <div className="overflow-x-auto text-xs">
                        <table className="w-full text-left">
                          <thead className="border-b border-slate-200 uppercase text-slate-500">
                            <tr>
                              <th className="py-2 pr-3">Worker</th>
                              <th className="py-2 pr-3">Trade</th>
                              <th className="py-2 pr-3">Contractor</th>
                              <th className="py-2 pr-3">Site</th>
                              <th className="py-2 pr-3">Project</th>
                              <th className="py-2 pr-3">Today Status</th>
                              <th className="py-2 pr-3">Last Active</th>
                              <th className="py-2 text-right">Rate</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {flat.map((w) => (
                              <tr key={w.id}>
                                <td className="py-2 pr-3">
                                  <div className="font-bold text-slate-900">{w.fullName}</div>
                                  <div className="font-mono text-[10px] text-slate-500">
                                    {w.code} {w.phone ? `• ${w.phone}` : ''}
                                  </div>
                                </td>
                                <td className="py-2 pr-3">{w.trade}</td>
                                <td className="py-2 pr-3">{w.contractorName}</td>
                                <td className="py-2 pr-3 font-semibold text-slate-800">
                                  {w.siteCode} — {w.siteName}
                                </td>
                                <td className="py-2 pr-3">{w.projectName || '—'}</td>
                                <td className="py-2 pr-3">
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                      w.isPresentToday
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}
                                  >
                                    {w.todayStatus}
                                  </span>
                                </td>
                                <td className="py-2 pr-3">{w.lastActiveDate || '—'}</td>
                                <td className="py-2 text-right font-semibold">
                                  {formatINR(w.baseRate)} / {w.wageModel}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}

          {activeModal && activeModal !== 'WORKFORCE' && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
              <div className="flex max-h-[88vh] w-full max-w-5xl flex-col rounded-xl bg-white shadow-2xl">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {activeModal === 'PROJECTS' && `Projects & Active Sites (${data.projectCount} Projects / ${data.siteCount} Sites)`}
                      {activeModal === 'PROCUREMENT' && `Procurement Pipeline (${data.pendingPrCount} Pending PRs / ${data.openPoCount} Open POs)`}
                      {activeModal === 'INVENTORY' &&
                        `Direct Material Orders & Site Stock (Stock Held: ${formatINR(data.totalInventoryValue)})`}
                      {activeModal === 'RENOVATION' && `Renovation Projects (${data.renovationProjectCount}) & Customers (${data.customerCount})`}
                      {activeModal === 'HANDYMAN' && `Open Handyman Jobs (${data.openServiceBookingsCount})`}
                      {activeModal === 'AMC' && `Active AMCs (${data.activeAmcCount}) & Warranties (${data.activeWarrantyCount})`}
                      {activeModal === 'RECEIVABLES' && `Service & AMC Receivables (${formatINR(data.serviceReceivables)})`}
                      {activeModal === 'SUPPLIER_BALANCES' &&
                        `Supplier Balances / Udhar Payable (${formatINR(supplierBalData?.summary?.totalBalancePayable || 0)})`}
                      {activeModal === 'IN_HAND' &&
                        `In-Hand Payment & Site Cashflow (${formatINR(data.inHandSummary?.totalInHand || 0)})`}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      placeholder="Filter details..."
                      value={modalSearch}
                      onChange={(e) => setModalSearch(e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs outline-none"
                    />
                    <Link
                      href={
                        activeModal === 'PROJECTS'
                          ? '/projects'
                          : activeModal === 'PROCUREMENT'
                            ? '/procurement'
                            : activeModal === 'INVENTORY'
                              ? '/inventory'
                              : activeModal === 'RENOVATION'
                                ? '/renovation'
                                : activeModal === 'HANDYMAN'
                                  ? '/services'
                                  : activeModal === 'AMC'
                                    ? '/maintenance'
                                    : activeModal === 'SUPPLIER_BALANCES'
                                      ? '/supplier-balances'
                                      : activeModal === 'IN_HAND'
                                        ? '/accounting'
                                        : '/service-invoices'
                      }
                      className="rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      Open Full Page →
                    </Link>
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6 text-xs space-y-4">
                  {activeModal === 'PROJECTS' && (
                    <>
                      {quickMsg && (
                        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 font-medium text-emerald-800">
                          <span>{quickMsg}</span>
                          <button
                            type="button"
                            onClick={() => setQuickMsg(null)}
                            className="text-emerald-700 hover:text-emerald-950"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                      {(data.projectsDetails || [])
                        .filter(
                          (p) =>
                            !modalSearch.trim() ||
                            p.name.toLowerCase().includes(modalSearch.toLowerCase()) ||
                            p.code.toLowerCase().includes(modalSearch.toLowerCase()),
                        )
                        .map((p) => (
                          <div key={p.id} className="rounded-xl border border-slate-200 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="mr-2 rounded bg-slate-900 px-2 py-0.5 font-mono font-bold text-white">
                                  {p.code}
                                </span>
                                <strong className="text-sm text-slate-900">{p.name}</strong>
                                <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">
                                  {p.projectCategory}
                                </span>
                                <span
                                  className={`ml-2 rounded px-1.5 py-0.5 font-semibold ${
                                    p.status === 'COMPLETED'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  {p.status}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-right font-semibold text-slate-800">
                                <span>Contract: {formatINR(p.contractValue)}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (editDashProjId === p.id) {
                                      setEditDashProjId(null);
                                    } else {
                                      setEditDashProjId(p.id);
                                      setDpName(p.name || '');
                                      setDpStatus(p.status || 'ACTIVE');
                                      setDpClient(p.clientName || '');
                                      setDpContract(String(p.contractValue ?? 0));
                                      setDpBudget(String(p.budgetAmount ?? 0));
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                  <Pencil className="h-3 w-3" /> Edit Project
                                </button>
                              </div>
                            </div>

                            {editDashProjId === p.id && (
                              <form
                                onSubmit={async (e) => {
                                  e.preventDefault();
                                  setDpBusy(true);
                                  setError(null);
                                  try {
                                    await apiFetch(`/projects/${p.id}`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({
                                        name: dpName.trim(),
                                        status: dpStatus,
                                        clientName: dpClient.trim() || undefined,
                                        contractValue: Number(dpContract || 0),
                                        budgetAmount: Number(dpBudget || 0),
                                      }),
                                    });
                                    setEditDashProjId(null);
                                    setQuickMsg(`Updated project ${p.code} — ${dpName}.`);
                                    reloadDashboard();
                                  } catch (err) {
                                    setError(err instanceof Error ? err.message : 'Failed to update project');
                                  } finally {
                                    setDpBusy(false);
                                  }
                                }}
                                className="mt-3 rounded-lg border border-amber-300 bg-amber-50/60 p-3 grid gap-2 sm:grid-cols-5"
                              >
                                <input required value={dpName} onChange={(e) => setDpName(e.target.value)} placeholder="Project Name" className="rounded border bg-white px-2 py-1 font-semibold sm:col-span-2" />
                                <input value={dpClient} onChange={(e) => setDpClient(e.target.value)} placeholder="Client Name" className="rounded border bg-white px-2 py-1" />
                                <input type="number" min="0" step="any" value={dpContract} onChange={(e) => setDpContract(e.target.value)} placeholder="Contract ₹" className="rounded border bg-white px-2 py-1 font-bold" />
                                <select value={dpStatus} onChange={(e) => setDpStatus(e.target.value)} className="rounded border bg-white px-2 py-1">
                                  <option value="PLANNING">Planning</option>
                                  <option value="ACTIVE">Active</option>
                                  <option value="ON_HOLD">On Hold</option>
                                  <option value="COMPLETED">Completed</option>
                                </select>
                                <div className="sm:col-span-5 flex items-center gap-2">
                                  <input type="number" min="0" step="any" value={dpBudget} onChange={(e) => setDpBudget(e.target.value)} placeholder="Budget ₹" className="w-36 rounded border bg-white px-2 py-1" />
                                  <button type="submit" disabled={dpBusy} className="rounded bg-slate-950 px-3 py-1 font-bold text-white">
                                    {dpBusy ? 'Saving...' : 'Save Project'}
                                  </button>
                                  <button type="button" onClick={() => setEditDashProjId(null)} className="rounded border bg-white px-2.5 py-1">Cancel</button>
                                </div>
                              </form>
                            )}

                            <div className="mt-3">
                              <ProjectProgressBar
                                projectId={p.id}
                                progressPercent={p.progressPercent}
                                status={p.status}
                                compact
                                onUpdated={(nextProg, nextStat) => {
                                  setQuickMsg(
                                    nextProg >= 100
                                      ? `${p.code} reached 100% — Project marked COMPLETED.`
                                      : `Updated ${p.code} progress to ${nextProg}% (${nextStat}).`,
                                  );
                                  reloadDashboard();
                                }}
                              />
                            </div>

                            {p.sites.length === 0 ? (
                              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-slate-600">
                                <span>No site assigned to this project yet. Add a site to record materials and workers.</span>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Link
                                    href="/quotations/new"
                                    className="rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                                  >
                                    + Quotation
                                  </Link>
                                  <Link
                                    href={`/site-financials/${p.id}`}
                                    className="rounded bg-slate-950 px-2.5 py-1 font-semibold text-white hover:bg-slate-800"
                                  >
                                    Financials
                                  </Link>
                                  <Link
                                    href="/projects"
                                    className="rounded bg-amber-500 px-2.5 py-1 font-bold text-slate-950"
                                  >
                                    + Add Site
                                  </Link>
                                </div>
                              </div>
                            ) : (
                              <div className="mt-3 space-y-2">
                                {p.sites.map((s: any) => (
                                  <div
                                    key={s.id}
                                    className="flex flex-col gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div>
                                        <div className="font-bold text-slate-900">
                                          {s.code} — {s.name}
                                        </div>
                                        <div className="text-slate-500">
                                          Store: {s.warehouseCode || '—'} • Mgr: {s.managerName || '—'}
                                        </div>
                                      </div>
                                      <Link
                                        href={`/sites/${s.id}/materials`}
                                        className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100"
                                      >
                                        Materials Page →
                                      </Link>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setQuickMsg(null);
                                          setQuickAction({ mode: 'MATERIAL', project: p, siteId: s.id });
                                        }}
                                        className="inline-flex items-center gap-1 rounded bg-amber-500 px-2.5 py-1 font-bold text-slate-950 hover:bg-amber-400"
                                      >
                                        <PackagePlus className="h-3.5 w-3.5" /> + Material
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setQuickMsg(null);
                                          setQuickAction({ mode: 'WORKER', project: p, siteId: s.id });
                                        }}
                                        className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 font-bold text-white hover:bg-emerald-500"
                                      >
                                        <HardHat className="h-3.5 w-3.5" /> + Worker
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setQuickMsg(null);
                                          setQuickAction({ mode: 'EXPENSE', project: p, siteId: s.id });
                                        }}
                                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                                      >
                                        <Receipt className="h-3.5 w-3.5" /> + Expense
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setQuickMsg(null);
                                          setQuickAction({ mode: 'PAYMENT', project: p, siteId: s.id });
                                        }}
                                        className="inline-flex items-center gap-1 rounded bg-indigo-600 px-2.5 py-1 font-bold text-white hover:bg-indigo-500"
                                      >
                                        <Banknote className="h-3.5 w-3.5" /> + Party Payment
                                      </button>
                                      <Link
                                        href="/quotations/new"
                                        className="rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                                      >
                                        + Quotation
                                      </Link>
                                      <Link
                                        href={`/site-financials/${p.id}`}
                                        className="rounded bg-slate-950 px-2.5 py-1 font-semibold text-white hover:bg-slate-800"
                                      >
                                        Financials
                                      </Link>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                    </>
                  )}

                  {activeModal === 'PROCUREMENT' && (
                    <div className="grid gap-4 lg:grid-cols-2">
                      <div>
                        <h3 className="mb-2 font-bold text-slate-900">Pending Purchase Requisitions ({data.procurementDetails?.pendingPrs?.length || 0})</h3>
                        <div className="space-y-2">
                          {(data.procurementDetails?.pendingPrs || []).map((pr) => (
                            <div key={pr.id} className="rounded border border-slate-200 p-3 flex justify-between">
                              <div>
                                <div className="font-mono font-bold">{pr.prNumber} ({pr.status})</div>
                                <div className="text-slate-500">{pr.projectName} • {pr.siteName} • {pr.itemCount} items</div>
                              </div>
                              <div className="text-right">Req: {pr.requiredDate}</div>
                            </div>
                          ))}
                          {(!data.procurementDetails?.pendingPrs?.length) && <div className="text-slate-500">No pending PRs.</div>}
                        </div>
                      </div>
                      <div>
                        <h3 className="mb-2 font-bold text-slate-900">Open Purchase Orders ({data.procurementDetails?.openPos?.length || 0})</h3>
                        <div className="space-y-2">
                          {(data.procurementDetails?.openPos || []).map((po) => (
                            <div key={po.id} className="rounded border border-slate-200 p-3 flex justify-between">
                              <div>
                                <div className="font-mono font-bold">{po.poNumber} ({po.status})</div>
                                <div className="text-slate-500">{po.supplierName} • {po.siteName}</div>
                              </div>
                              <div className="font-bold">{formatINR(po.grandTotal)}</div>
                            </div>
                          ))}
                          {(!data.procurementDetails?.openPos?.length) && <div className="text-slate-500">No open POs.</div>}
                        </div>
                      </div>
                    </div>
                  )}

                  {activeModal === 'INVENTORY' && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                        <div className="text-slate-600">
                          Direct-delivery model: Total ordered{' '}
                          <strong>{formatINR(supplierBalData?.summary?.totalPurchased || 0)}</strong> • Current unconsumed stock held:{' '}
                          <strong className={Number(data.totalInventoryValue) > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                            {formatINR(data.totalInventoryValue)}
                          </strong>
                        </div>
                        {(data.inventoryDetails || []).some((b) => Number(b.quantityOnHand) > 0 && b.siteId && b.materialId) && (
                          <button
                            type="button"
                            disabled={clearingStockId === '__ALL__'}
                            onClick={() => handleMarkDirectUsed(data.inventoryDetails || [], '__ALL__')}
                            className="rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                          >
                            {clearingStockId === '__ALL__'
                              ? 'Converting...'
                              : 'Mark All Site Stock as Direct Used (No Stock)'}
                          </button>
                        )}
                      </div>

                      <table className="w-full text-left">
                        <thead className="border-b border-slate-200 uppercase text-slate-500">
                          <tr>
                            <th className="py-2 pr-3">Site / Store</th>
                            <th className="py-2 pr-3">Material</th>
                            <th className="py-2 pr-3 text-right">Qty On Hand</th>
                            <th className="py-2 pr-3 text-right">Avg Cost</th>
                            <th className="py-2 pr-3 text-right">Stock Value</th>
                            <th className="py-2 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {(data.inventoryDetails || [])
                            .filter(
                              (b) =>
                                Number(b.quantityOnHand) > 0 &&
                                (!modalSearch.trim() ||
                                  b.materialName.toLowerCase().includes(modalSearch.toLowerCase()) ||
                                  b.warehouseName.toLowerCase().includes(modalSearch.toLowerCase())),
                            )
                            .map((b) => (
                              <React.Fragment key={b.id}>
                                <tr>
                                  <td className="py-2 pr-3 font-medium">
                                    {b.warehouseCode} — {b.warehouseName}
                                  </td>
                                  <td className="py-2 pr-3">
                                    <strong>{b.materialName}</strong> ({b.materialSku})
                                  </td>
                                  <td className="py-2 pr-3 text-right font-bold">
                                    {b.quantityOnHand} {b.uom}
                                  </td>
                                  <td className="py-2 pr-3 text-right">{formatINR(b.averageCost)}</td>
                                  <td className="py-2 pr-3 text-right font-bold">{formatINR(b.stockValue)}</td>
                                  <td className="py-2 text-right">
                                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                                      {b.materialId && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (editDashMatId === b.materialId) {
                                              setEditDashMatId(null);
                                            } else {
                                              setEditDashMatId(b.materialId);
                                              setDmName(b.materialName || '');
                                              setDmRate(String(b.averageCost ?? 0));
                                            }
                                          }}
                                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                                        >
                                          <Pencil className="h-3 w-3" /> Edit
                                        </button>
                                      )}
                                      {b.siteId && b.materialId ? (
                                        <button
                                          type="button"
                                          disabled={clearingStockId === b.id}
                                          onClick={() => handleMarkDirectUsed([b], b.id)}
                                          className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                                        >
                                          {clearingStockId === b.id ? '...' : 'Mark Direct Used'}
                                        </button>
                                      ) : (
                                        <span className="text-[11px] text-slate-400">Central WH</span>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                                {editDashMatId === b.materialId && (
                                  <tr className="bg-amber-50/60">
                                    <td colSpan={6} className="p-2.5">
                                      <form
                                        onSubmit={async (e) => {
                                          e.preventDefault();
                                          setDmBusy(true);
                                          setError(null);
                                          try {
                                            await apiFetch(`/procurement/materials/${b.materialId}`, {
                                              method: 'PATCH',
                                              body: JSON.stringify({
                                                name: dmName.trim(),
                                                standardRate: Number(dmRate || 0),
                                              }),
                                            });
                                            setEditDashMatId(null);
                                            setQuickMsg(`Updated material ${b.materialSku} — ${dmName}.`);
                                            reloadDashboard();
                                          } catch (err) {
                                            setError(err instanceof Error ? err.message : 'Failed to update material');
                                          } finally {
                                            setDmBusy(false);
                                          }
                                        }}
                                        className="flex flex-wrap items-center gap-2 text-xs"
                                      >
                                        <input required value={dmName} onChange={(e) => setDmName(e.target.value)} placeholder="Material Name" className="rounded border bg-white px-2 py-1 font-semibold flex-1 min-w-[160px]" />
                                        <input type="number" min="0" step="0.01" value={dmRate} onChange={(e) => setDmRate(e.target.value)} placeholder="Std Rate ₹" className="w-28 rounded border bg-white px-2 py-1 font-bold" />
                                        <button type="submit" disabled={dmBusy} className="rounded bg-slate-950 px-3 py-1 font-bold text-white">
                                          {dmBusy ? 'Saving...' : 'Save Material'}
                                        </button>
                                        <button type="button" onClick={() => setEditDashMatId(null)} className="rounded border bg-white px-2.5 py-1">Cancel</button>
                                      </form>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            ))}
                          {(data.inventoryDetails || []).filter((b) => Number(b.quantityOnHand) > 0).length === 0 && (
                            <tr>
                              <td colSpan={6} className="py-6 text-center text-slate-500">
                                No leftover stock held — all delivered materials are directly assigned to sites.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {activeModal === 'RENOVATION' && (
                    <div className="grid gap-4 lg:grid-cols-2">
                      <div>
                        <h3 className="mb-2 font-bold text-slate-900">Renovation Projects ({data.renovationDetails?.projects?.length || 0})</h3>
                        <div className="space-y-2">
                          {(data.renovationDetails?.projects || []).map((rp) => (
                            <div key={rp.id} className="rounded border border-slate-200 p-3 flex justify-between items-center">
                              <div>
                                <div className="font-bold text-slate-900">{rp.code} — {rp.name}</div>
                                <div className="text-slate-500">Customer: {rp.customerName} • Contract: {formatINR(rp.contractValue)}</div>
                              </div>
                              <Link href={`/site-financials/${rp.id}`} className="rounded bg-slate-950 px-2.5 py-1 font-semibold text-white">Financials</Link>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h3 className="mb-2 font-bold text-slate-900">Registered Customers ({data.renovationDetails?.customers?.length || 0})</h3>
                        <div className="space-y-2">
                          {(data.renovationDetails?.customers || []).map((c) => (
                            <div key={c.id} className="rounded border border-slate-200 p-3 flex justify-between">
                              <div>
                                <div className="font-bold">{c.code} — {c.name}</div>
                                <div className="text-slate-500">{c.customerType} • {c.city || '—'}</div>
                              </div>
                              <div>{c.phone || '—'}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {activeModal === 'HANDYMAN' && (
                    <div className="space-y-2">
                      {(data.handymanJobsDetails || []).map((job) => (
                        <div key={job.id} className="rounded border border-slate-200 p-3 space-y-2">
                          <div className="flex flex-wrap justify-between items-center gap-2">
                            <div>
                              <div className="font-bold text-slate-900">
                                {job.bookingNumber} ({job.status}) — {job.title}
                              </div>
                              <div className="text-slate-500">
                                Customer: {job.customerName} • Tech: {job.technicianName} • Address: {job.serviceAddress}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-right font-semibold">{job.scheduledAt}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (editDashJobId === job.id) {
                                    setEditDashJobId(null);
                                  } else {
                                    setEditDashJobId(job.id);
                                    setDjTitle(job.title || '');
                                    setDjAddress(job.serviceAddress || '');
                                    setDjScheduled(job.scheduledAt ? String(job.scheduledAt).slice(0, 10) : '');
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                <Pencil className="h-3 w-3" /> Edit Job
                              </button>
                            </div>
                          </div>
                          {editDashJobId === job.id && (
                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                setDjBusy(true);
                                setError(null);
                                try {
                                  await apiFetch(`/services/bookings/${job.id}/details`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({
                                      title: djTitle.trim(),
                                      serviceAddress: djAddress.trim(),
                                      ...(djScheduled ? { scheduledAt: new Date(`${djScheduled}T10:00:00`).toISOString() } : {}),
                                    }),
                                  });
                                  setEditDashJobId(null);
                                  setQuickMsg(`Updated Handyman job ${job.bookingNumber}.`);
                                  reloadDashboard();
                                } catch (err) {
                                  setError(err instanceof Error ? err.message : 'Failed to update job');
                                } finally {
                                  setDjBusy(false);
                                }
                              }}
                              className="rounded-lg border border-amber-300 bg-amber-50/60 p-2.5 flex flex-wrap items-center gap-2 text-xs"
                            >
                              <input required value={djTitle} onChange={(e) => setDjTitle(e.target.value)} placeholder="Job Title" className="rounded border bg-white px-2 py-1 font-semibold flex-1 min-w-[160px]" />
                              <input value={djAddress} onChange={(e) => setDjAddress(e.target.value)} placeholder="Service Address" className="rounded border bg-white px-2 py-1 flex-1 min-w-[140px]" />
                              <input type="date" value={djScheduled} onChange={(e) => setDjScheduled(e.target.value)} className="rounded border bg-white px-2 py-1" />
                              <button type="submit" disabled={djBusy} className="rounded bg-slate-950 px-3 py-1 font-bold text-white">
                                {djBusy ? 'Saving...' : 'Save Job'}
                              </button>
                              <button type="button" onClick={() => setEditDashJobId(null)} className="rounded border bg-white px-2 py-1">Cancel</button>
                              <Link href="/services" className="ml-auto text-amber-800 underline font-semibold">Full Handyman Edit →</Link>
                            </form>
                          )}
                        </div>
                      ))}
                      {(!data.handymanJobsDetails?.length) && <div className="text-slate-500">No open booked/assigned/in-progress handyman jobs.</div>}
                    </div>
                  )}

                  {activeModal === 'AMC' && (
                    <div className="grid gap-4 lg:grid-cols-2">
                      <div>
                        <h3 className="mb-2 font-bold text-slate-900">Active AMC Contracts</h3>
                        {(data.amcWarrantyDetails?.amcContracts || []).map((a) => (
                          <div key={a.id} className="mb-2 rounded border border-slate-200 p-3 flex justify-between">
                            <div>
                              <div className="font-bold">{a.contractNumber} — {a.title}</div>
                              <div className="text-slate-500">{a.customerName} • Visits: {a.usedVisits}/{a.includedVisits}</div>
                            </div>
                            <div className="font-bold">{formatINR(a.contractValue)}</div>
                          </div>
                        ))}
                        {(!data.amcWarrantyDetails?.amcContracts?.length) && <div className="text-slate-500">No active AMCs.</div>}
                      </div>
                      <div>
                        <h3 className="mb-2 font-bold text-slate-900">Active Warranties</h3>
                        {(data.amcWarrantyDetails?.warranties || []).map((w) => (
                          <div key={w.id} className="mb-2 rounded border border-slate-200 p-3 flex justify-between">
                            <div>
                              <div className="font-bold">{w.warrantyNumber} — {w.itemCovered}</div>
                              <div className="text-slate-500">{w.customerName} • {w.warrantyType}</div>
                            </div>
                            <div>Valid till: {w.endDate}</div>
                          </div>
                        ))}
                        {(!data.amcWarrantyDetails?.warranties?.length) && <div className="text-slate-500">No active warranties.</div>}
                      </div>
                    </div>
                  )}

                  {activeModal === 'RECEIVABLES' && (
                    <table className="w-full text-left">
                      <thead className="border-b border-slate-200 uppercase text-slate-500">
                        <tr>
                          <th className="py-2 pr-3">Invoice #</th>
                          <th className="py-2 pr-3">Date</th>
                          <th className="py-2 pr-3">Customer</th>
                          <th className="py-2 pr-3">Source</th>
                          <th className="py-2 pr-3 text-right">Total</th>
                          <th className="py-2 pr-3 text-right">Paid</th>
                          <th className="py-2 text-right">Outstanding</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(data.receivablesDetails || []).map((inv) => (
                          <tr key={inv.id}>
                            <td className="py-2 pr-3 font-mono font-bold">{inv.invoiceNumber}</td>
                            <td className="py-2 pr-3">{inv.invoiceDate}</td>
                            <td className="py-2 pr-3 font-semibold">{inv.customerName}</td>
                            <td className="py-2 pr-3">{inv.sourceLabel}</td>
                            <td className="py-2 pr-3 text-right">{formatINR(inv.totalAmount)}</td>
                            <td className="py-2 pr-3 text-right text-emerald-700">{formatINR(inv.paidAmount)}</td>
                            <td className="py-2 text-right font-extrabold text-amber-700">{formatINR(inv.outstanding)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  {activeModal === 'SUPPLIER_BALANCES' && (() => {
                    const allSups = supplierBalData?.suppliers || [];
                    const focusedSup = selectedSupplierId
                      ? allSups.find((s: any) => s.supplierId === selectedSupplierId)
                      : null;

                    if (focusedSup) {
                      const defaultPaySiteId =
                        focusedSup.sites?.find((st: any) => Number(st.balance) > 0)?.siteId ||
                        focusedSup.sites?.[0]?.siteId ||
                        '';
                      const filteredInvoices = (focusedSup.invoices || []).filter((inv: any) => {
                        const q = modalSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          inv.docNumber.toLowerCase().includes(q) ||
                          inv.siteName.toLowerCase().includes(q) ||
                          inv.siteCode.toLowerCase().includes(q) ||
                          (inv.items || []).some((it: any) =>
                            it.materialName.toLowerCase().includes(q),
                          )
                        );
                      });

                      return (
                        <div className="space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                            <div>
                              <button
                                type="button"
                                onClick={() => {
                                  setSupPayTarget(null);
                                  setSelectedSupplierId(null);
                                }}
                                className="mb-1 text-[11px] font-bold text-amber-700 hover:underline"
                              >
                                ← All Suppliers
                              </button>
                              <div className="flex items-center gap-2">
                                <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                                  {focusedSup.supplierCode}
                                </span>
                                <h3 className="text-base font-bold text-slate-900">
                                  {focusedSup.supplierName}
                                </h3>
                                {focusedSup.phone && (
                                  <span className="text-xs text-slate-500">• Ph: {focusedSup.phone}</span>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              {(focusedSup.materials || []).length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const opts = (focusedSup.materials || []).map((m: any) => ({
                                      materialId: m.materialId,
                                      materialName: m.materialName,
                                      uom: m.uom,
                                      siteId: m.siteId,
                                      siteCode: m.siteCode,
                                      siteName: m.siteName,
                                      rate: Number(m.avgRate || 0),
                                      maxQty: Number(m.quantity || 1),
                                    }));
                                    setSupPayTarget(null);
                                    setSupRetTarget({
                                      supplierId: focusedSup.supplierId,
                                      supplierName: focusedSup.supplierName,
                                      options: opts,
                                    });
                                    if (opts[0]) {
                                      setSupRetKey(`${opts[0].materialId}::${opts[0].siteId}`);
                                      setSupRetQty(String(opts[0].maxQty));
                                      setSupRetRate(String(opts[0].rate));
                                    }
                                    setSupRetReason('Excess / Unused');
                                  }}
                                  className="rounded-lg border border-amber-400 bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-200"
                                >
                                  Return Material
                                </button>
                              )}
                              {Number(focusedSup.balancePayable) > 0 && defaultPaySiteId && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSupRetTarget(null);
                                    setSupPayTarget({
                                      supplierId: focusedSup.supplierId,
                                      supplierName: focusedSup.supplierName,
                                      siteId: defaultPaySiteId,
                                      maxAmount: Number(focusedSup.balancePayable),
                                    });
                                    setSupPayAmt(String(focusedSup.balancePayable));
                                  }}
                                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                                >
                                  Pay Udhar ({formatINR(focusedSup.balancePayable)})
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Supplier Summary */}
                          <div className="grid gap-3 sm:grid-cols-3">
                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                              <div className="text-[10px] font-bold uppercase text-slate-500">Total Billed</div>
                              <div className="text-base font-extrabold text-slate-900">
                                {formatINR(focusedSup.totalPurchased)}
                              </div>
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-emerald-50/70 p-3">
                              <div className="text-[10px] font-bold uppercase text-emerald-700">Paid + Returns</div>
                              <div className="text-base font-extrabold text-emerald-800">
                                {formatINR(Number(focusedSup.totalPaid || 0) + Number(focusedSup.totalReturns || 0))}
                              </div>
                            </div>
                            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
                              <div className="text-[10px] font-bold uppercase text-amber-800">Balance Due (Udhar)</div>
                              <div className="text-base font-extrabold text-slate-950">
                                {formatINR(focusedSup.balancePayable)}
                              </div>
                            </div>
                          </div>

                          {/* Inline Material Return to Supplier Form */}
                          {supRetTarget && supRetTarget.supplierId === focusedSup.supplierId && (
                            <form
                              onSubmit={handleReturnSupplierSubmit}
                              className="flex flex-wrap items-end gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3"
                            >
                              <div className="min-w-[200px] flex-1">
                                <label className="mb-1 block text-[11px] font-bold text-slate-700">
                                  Material &amp; Site to Return
                                </label>
                                <select
                                  value={supRetKey}
                                  onChange={(e) => {
                                    setSupRetKey(e.target.value);
                                    const opt = supRetTarget.options.find(
                                      (o) => `${o.materialId}::${o.siteId}` === e.target.value,
                                    );
                                    if (opt) {
                                      setSupRetQty(String(opt.maxQty));
                                      setSupRetRate(String(opt.rate));
                                    }
                                  }}
                                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                                >
                                  {supRetTarget.options.map((o) => (
                                    <option
                                      key={`${o.materialId}::${o.siteId}`}
                                      value={`${o.materialId}::${o.siteId}`}
                                    >
                                      {o.materialName} ({o.siteCode} • Bought: {o.maxQty} {o.uom})
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] font-bold text-slate-700">
                                  Return Qty
                                </label>
                                <input
                                  type="number"
                                  min="0.001"
                                  step="any"
                                  required
                                  value={supRetQty}
                                  onChange={(e) => setSupRetQty(e.target.value)}
                                  className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] font-bold text-slate-700">
                                  Rate (₹)
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  required
                                  value={supRetRate}
                                  onChange={(e) => setSupRetRate(e.target.value)}
                                  className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                                />
                              </div>
                              <div className="min-w-[140px] flex-1">
                                <label className="mb-1 block text-[11px] font-bold text-slate-700">
                                  Reason
                                </label>
                                <input
                                  required
                                  value={supRetReason}
                                  onChange={(e) => setSupRetReason(e.target.value)}
                                  placeholder="Excess / Damaged / Wrong item"
                                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                />
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-bold text-amber-900">
                                  Credit: {formatINR(Number(supRetQty || 0) * Number(supRetRate || 0))}
                                </span>
                                <button
                                  type="submit"
                                  disabled={supRetBusy}
                                  className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                                >
                                  {supRetBusy ? 'Returning...' : 'Confirm Return'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSupRetTarget(null)}
                                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600"
                                >
                                  Cancel
                                </button>
                              </div>
                            </form>
                          )}

                          {/* Inline Quick Pay Form */}
                          {supPayTarget && supPayTarget.supplierId === focusedSup.supplierId && (
                            <form
                              onSubmit={handlePaySupplierSubmit}
                              className="flex flex-wrap items-end gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3"
                            >
                              <div>
                                <label className="mb-1 block text-[11px] font-bold text-slate-700">
                                  Amount (₹){supPayTarget.docNumber ? ` • ${supPayTarget.docNumber}` : ''}
                                </label>
                                <input
                                  type="number"
                                  min="0.01"
                                  max={supPayTarget.maxAmount > 0 ? supPayTarget.maxAmount : undefined}
                                  step="0.01"
                                  required
                                  value={supPayAmt}
                                  onChange={(e) => setSupPayAmt(e.target.value)}
                                  className="w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] font-bold text-slate-700">Site</label>
                                <select
                                  value={supPayTarget.siteId}
                                  onChange={(e) =>
                                    setSupPayTarget((prev) => (prev ? { ...prev, siteId: e.target.value } : prev))
                                  }
                                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                >
                                  {(focusedSup.sites || []).map((st: any) => (
                                    <option key={st.siteId} value={st.siteId}>
                                      {st.siteCode} — {st.siteName}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] font-bold text-slate-700">Mode</label>
                                <select
                                  value={supPayMode}
                                  onChange={(e) => setSupPayMode(e.target.value as any)}
                                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                                >
                                  <option value="CASH">CASH</option>
                                  <option value="UPI">UPI</option>
                                  <option value="BANK">BANK</option>
                                  <option value="CHEQUE">CHEQUE</option>
                                  <option value="CARD">CARD</option>
                                  <option value="OTHER">OTHER</option>
                                </select>
                              </div>
                              <div className="flex-1 min-w-[120px]">
                                <label className="mb-1 block text-[11px] font-bold text-slate-700">Ref / UTR</label>
                                <input
                                  value={supPayRef}
                                  onChange={(e) => setSupPayRef(e.target.value)}
                                  placeholder="Optional"
                                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                />
                              </div>
                              <button
                                type="submit"
                                disabled={supPayBusy}
                                className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                              >
                                {supPayBusy ? 'Saving...' : 'Confirm Payment'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setSupPayTarget(null)}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600"
                              >
                                Cancel
                              </button>
                            </form>
                          )}

                          {/* Site breakdown */}
                          {(focusedSup.sites || []).length > 0 && (
                            <div>
                              <h4 className="mb-1.5 font-bold text-slate-800">Site-wise Summary</h4>
                              <div className="grid gap-2 sm:grid-cols-2">
                                {focusedSup.sites.map((st: any) => (
                                  <div
                                    key={st.siteId}
                                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2"
                                  >
                                    <div>
                                      <div className="font-bold text-slate-900">
                                        {st.siteCode} — {st.siteName}
                                      </div>
                                      <div className="text-[11px] text-slate-500">{st.projectName}</div>
                                    </div>
                                    <div className="text-right text-[11px]">
                                      <div>Billed: {formatINR(st.billed)}</div>
                                      <div className="font-extrabold text-amber-800">
                                        Udhar: {formatINR(st.balance)}
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Detailed Bills & Material Items */}
                          <div>
                            <h4 className="mb-1.5 font-bold text-slate-800">
                              Purchase Bills &amp; Delivered Materials ({filteredInvoices.length})
                            </h4>
                            <table className="w-full text-left">
                              <thead className="border-b border-slate-200 uppercase text-slate-500">
                                <tr>
                                  <th className="py-2 pr-3">Date / Bill #</th>
                                  <th className="py-2 pr-3">Site</th>
                                  <th className="py-2 pr-3">Material Items</th>
                                  <th className="py-2 pr-3 text-right">Billed</th>
                                  <th className="py-2 pr-3 text-right">Paid</th>
                                  <th className="py-2 text-right">Balance / Pay</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {filteredInvoices.map((inv: any) => (
                                  <tr key={inv.id}>
                                    <td className="py-2 pr-3">
                                      <div className="font-mono font-bold text-slate-900">{inv.docNumber}</div>
                                      <div className="text-[10px] text-slate-500">
                                        {inv.date} {inv.invoiceNumber ? `• Inv: ${inv.invoiceNumber}` : ''}
                                      </div>
                                    </td>
                                    <td className="py-2 pr-3">
                                      <div className="font-semibold text-slate-800">{inv.siteCode}</div>
                                      <div className="text-[10px] text-slate-500">{inv.siteName}</div>
                                    </td>
                                    <td className="py-2 pr-3 text-[11px]">
                                      {(inv.items || []).map((it: any, idx: number) => (
                                        <div key={idx} className="flex flex-wrap items-center gap-1.5 py-0.5">
                                          <span>
                                            <strong>{it.materialName}</strong>: {it.quantity} {it.uom} ×{' '}
                                            {formatINR(it.rate)} = {formatINR(it.lineTotal)}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const opt = {
                                                materialId: it.materialId,
                                                materialName: it.materialName,
                                                uom: it.uom,
                                                siteId: inv.siteId,
                                                siteCode: inv.siteCode,
                                                siteName: inv.siteName,
                                                rate: Number(it.rate || 0),
                                                maxQty: Number(it.quantity || 1),
                                              };
                                              setSupPayTarget(null);
                                              setSupRetTarget({
                                                supplierId: focusedSup.supplierId,
                                                supplierName: focusedSup.supplierName,
                                                options: [opt],
                                              });
                                              setSupRetKey(`${opt.materialId}::${opt.siteId}`);
                                              setSupRetQty(String(opt.maxQty));
                                              setSupRetRate(String(opt.rate));
                                              setSupRetReason('Excess / Unused');
                                            }}
                                            className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 hover:bg-amber-100"
                                          >
                                            Return
                                          </button>
                                        </div>
                                      ))}
                                    </td>
                                    <td className="py-2 pr-3 text-right font-semibold">
                                      {formatINR(inv.billedAmount)}
                                    </td>
                                    <td className="py-2 pr-3 text-right text-emerald-700">
                                      {formatINR(inv.paidAmount)}
                                    </td>
                                    <td className="py-2 text-right">
                                      {Number(inv.balanceAmount) > 0 ? (
                                        <div className="inline-flex items-center gap-1.5">
                                          <span className="font-extrabold text-amber-800">
                                            {formatINR(inv.balanceAmount)}
                                          </span>
                                          {inv.docType === 'PURCHASE_INVOICE' && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setSupPayTarget({
                                                  supplierId: focusedSup.supplierId,
                                                  supplierName: focusedSup.supplierName,
                                                  siteId: inv.siteId,
                                                  purchaseInvoiceId: inv.id,
                                                  docNumber: inv.docNumber,
                                                  maxAmount: Number(inv.balanceAmount),
                                                });
                                                setSupPayAmt(String(inv.balanceAmount));
                                              }}
                                              className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-emerald-700"
                                            >
                                              Pay
                                            </button>
                                          )}
                                        </div>
                                      ) : (
                                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                          PAID
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                                {filteredInvoices.length === 0 && (
                                  <tr>
                                    <td colSpan={6} className="py-6 text-center text-slate-500">
                                      No purchase bills recorded for this supplier.
                                    </td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>

                          {/* Supplier Return History */}
                          {(focusedSup.returnsList || []).length > 0 && (
                            <div>
                              <h4 className="mb-1.5 font-bold text-slate-800">
                                Material Returns to Supplier ({focusedSup.returnsList.length})
                              </h4>
                              <table className="w-full text-left">
                                <thead className="border-b border-slate-200 uppercase text-slate-500">
                                  <tr>
                                    <th className="py-2 pr-3">Return # / Date</th>
                                    <th className="py-2 pr-3">Site</th>
                                    <th className="py-2 pr-3">Returned Material</th>
                                    <th className="py-2 pr-3">Reason</th>
                                    <th className="py-2 text-right">Credit Value</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {focusedSup.returnsList.map((r: any) => (
                                    <tr key={r.id}>
                                      <td className="py-2 pr-3">
                                        <div className="font-mono font-bold text-slate-900">{r.returnNumber}</div>
                                        <div className="text-[10px] text-slate-500">{r.date}</div>
                                      </td>
                                      <td className="py-2 pr-3">
                                        <div className="font-semibold">{r.siteCode}</div>
                                        <div className="text-[10px] text-slate-500">{r.siteName}</div>
                                      </td>
                                      <td className="py-2 pr-3 text-[11px]">
                                        <strong>{r.materialName}</strong>: {r.returnQty} {r.uom} ×{' '}
                                        {formatINR(r.unitCost)}
                                      </td>
                                      <td className="py-2 pr-3 text-xs text-slate-600">{r.reason}</td>
                                      <td className="py-2 text-right font-bold text-blue-700">
                                        -{formatINR(r.totalValue)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div className="space-y-3">
                        <table className="w-full text-left">
                          <thead className="border-b border-slate-200 uppercase text-slate-500">
                            <tr>
                              <th className="py-2 pr-3">Supplier</th>
                              <th className="py-2 pr-3">Sites &amp; Materials</th>
                              <th className="py-2 pr-3 text-right">Billed</th>
                              <th className="py-2 pr-3 text-right">Paid</th>
                              <th className="py-2 pr-3 text-right">Udhar Balance</th>
                              <th className="py-2 text-right">Details</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {allSups
                              .filter((s: any) => {
                                const q = modalSearch.trim().toLowerCase();
                                if (!q) return true;
                                return (
                                  s.supplierName.toLowerCase().includes(q) ||
                                  s.supplierCode.toLowerCase().includes(q) ||
                                  (s.sites || []).some((st: any) =>
                                    `${st.siteCode} ${st.siteName}`.toLowerCase().includes(q),
                                  )
                                );
                              })
                              .map((s: any) => (
                                <tr
                                  key={s.supplierId}
                                  onClick={() => setSelectedSupplierId(s.supplierId)}
                                  className="cursor-pointer hover:bg-amber-50/60"
                                >
                                  <td className="py-2.5 pr-3">
                                    <div className="font-bold text-slate-900">{s.supplierName}</div>
                                    <div className="font-mono text-[10px] text-slate-500">
                                      {s.supplierCode} {s.phone ? `• ${s.phone}` : ''}
                                    </div>
                                  </td>
                                  <td className="py-2.5 pr-3 text-[11px] text-slate-600">
                                    {(s.sites || []).length === 0
                                      ? 'No site bills yet'
                                      : (s.sites || []).map((st: any) => (
                                          <div key={st.siteId}>
                                            <strong>{st.siteCode}</strong> ({st.siteName}):{' '}
                                            {formatINR(st.balance)} due
                                          </div>
                                        ))}
                                  </td>
                                  <td className="py-2.5 pr-3 text-right">{formatINR(s.totalPurchased)}</td>
                                  <td className="py-2.5 pr-3 text-right text-emerald-700">
                                    {formatINR(s.totalPaid)}
                                  </td>
                                  <td className="py-2.5 pr-3 text-right">
                                    <span
                                      className={`rounded px-2 py-0.5 font-extrabold ${
                                        Number(s.balancePayable) > 0
                                          ? 'bg-amber-100 text-amber-900'
                                          : 'bg-emerald-50 text-emerald-700'
                                      }`}
                                    >
                                      {formatINR(s.balancePayable)}
                                    </span>
                                  </td>
                                  <td className="py-2.5 text-right">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedSupplierId(s.supplierId);
                                      }}
                                      className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                                    >
                                      View →
                                    </button>
                                  </td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                        <div className="flex justify-end pt-2">
                          <Link
                            href="/supplier-balances"
                            className="rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                          >
                            Open Supplier Balances &amp; Record Payment →
                          </Link>
                        </div>
                      </div>
                    );
                  })()}

                  {activeModal === 'IN_HAND' && data.inHandSummary && (() => {
                    const ih = data.inHandSummary;
                    const q = modalSearch.trim().toLowerCase();
                    const filteredSites = ih.bySite.filter(
                      (st) => !q || st.label.toLowerCase().includes(q) || st.projectName.toLowerCase().includes(q),
                    );
                    const filteredMovs = ih.recentMovements.filter(
                      (m) =>
                        !q ||
                        m.siteLabel.toLowerCase().includes(q) ||
                        m.narration.toLowerCase().includes(q) ||
                        m.entryNumber.toLowerCase().includes(q),
                    );
                    return (
                      <div className="space-y-5">
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                          <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3">
                            <div className="text-[10px] font-bold uppercase text-emerald-800">Total In Hand</div>
                            <div className="text-lg font-extrabold text-slate-950">{formatINR(ih.totalInHand)}</div>
                            <div className="text-[10px] text-emerald-700">
                              Cash {formatINR(ih.cashBalance)} + Bank {formatINR(ih.bankBalance)}
                            </div>
                          </div>
                          <div className="rounded-lg border border-slate-200 bg-white p-3">
                            <div className="text-[10px] font-bold uppercase text-slate-500">+ Total Received</div>
                            <div className="text-base font-extrabold text-emerald-700">{formatINR(ih.totalReceived)}</div>
                            <div className="text-[10px] text-slate-500">From all sites &amp; services</div>
                          </div>
                          <div className="rounded-lg border border-slate-200 bg-white p-3">
                            <div className="text-[10px] font-bold uppercase text-slate-500">− Paid Suppliers</div>
                            <div className="text-base font-extrabold text-red-700">{formatINR(ih.supplierPaid)}</div>
                          </div>
                          <div className="rounded-lg border border-slate-200 bg-white p-3">
                            <div className="text-[10px] font-bold uppercase text-slate-500">− Paid Manpower</div>
                            <div className="text-base font-extrabold text-red-700">{formatINR(ih.manpowerPaid)}</div>
                          </div>
                          <div className="rounded-lg border border-slate-200 bg-white p-3">
                            <div className="text-[10px] font-bold uppercase text-slate-500">− Site Expenses</div>
                            <div className="text-base font-extrabold text-red-700">{formatINR(ih.otherPaid)}</div>
                          </div>
                        </div>

                        <div>
                          <h4 className="mb-2 font-bold text-slate-900">Site-wise Cashflow Breakdown</h4>
                          <table className="w-full text-left">
                            <thead className="border-b border-slate-200 uppercase text-slate-500">
                              <tr>
                                <th className="py-2 pr-3">Site / Project</th>
                                <th className="py-2 pr-3 text-right">+ Received</th>
                                <th className="py-2 pr-3 text-right">− Suppliers</th>
                                <th className="py-2 pr-3 text-right">− Manpower</th>
                                <th className="py-2 pr-3 text-right">− Other Exp</th>
                                <th className="py-2 text-right">Net In-Hand</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {filteredSites.map((st) => (
                                <tr key={st.key}>
                                  <td className="py-2 pr-3">
                                    <div className="font-bold text-slate-900">{st.label}</div>
                                    {st.projectName && (
                                      <div className="text-[10px] text-slate-500">{st.projectName}</div>
                                    )}
                                  </td>
                                  <td className="py-2 pr-3 text-right font-semibold text-emerald-700">
                                    +{formatINR(st.received)}
                                  </td>
                                  <td className="py-2 pr-3 text-right text-red-700">
                                    {st.supplierPaid > 0 ? `-${formatINR(st.supplierPaid)}` : '₹0.00'}
                                  </td>
                                  <td className="py-2 pr-3 text-right text-red-700">
                                    {st.manpowerPaid > 0 ? `-${formatINR(st.manpowerPaid)}` : '₹0.00'}
                                  </td>
                                  <td className="py-2 pr-3 text-right text-red-700">
                                    {st.otherPaid > 0 ? `-${formatINR(st.otherPaid)}` : '₹0.00'}
                                  </td>
                                  <td className="py-2 text-right font-extrabold text-slate-950">
                                    {formatINR(st.netInHand)}
                                  </td>
                                </tr>
                              ))}
                              {filteredSites.length === 0 && (
                                <tr>
                                  <td colSpan={6} className="py-6 text-center text-slate-500">
                                    No cash or bank transactions recorded yet.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>

                        <div>
                          <h4 className="mb-2 font-bold text-slate-900">
                            Recent Cash &amp; Bank Movements ({filteredMovs.length})
                          </h4>
                          <table className="w-full text-left">
                            <thead className="border-b border-slate-200 uppercase text-slate-500">
                              <tr>
                                <th className="py-2 pr-3">Date / Voucher</th>
                                <th className="py-2 pr-3">Mode</th>
                                <th className="py-2 pr-3">Site</th>
                                <th className="py-2 pr-3">Particulars</th>
                                <th className="py-2 pr-3 text-right">+ In</th>
                                <th className="py-2 text-right">− Out</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {filteredMovs.map((m) => (
                                <tr key={m.id}>
                                  <td className="py-2 pr-3">
                                    <div className="font-mono font-bold text-slate-900">{m.entryNumber}</div>
                                    <div className="text-[10px] text-slate-500">{m.date}</div>
                                  </td>
                                  <td className="py-2 pr-3">
                                    <span
                                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                        m.accountCode === '1001'
                                          ? 'bg-amber-100 text-amber-900'
                                          : 'bg-blue-100 text-blue-900'
                                      }`}
                                    >
                                      {m.modeLabel}
                                    </span>
                                  </td>
                                  <td className="py-2 pr-3 text-xs font-semibold text-slate-700">{m.siteLabel}</td>
                                  <td className="py-2 pr-3 text-xs text-slate-700">{m.narration}</td>
                                  <td className="py-2 pr-3 text-right font-bold text-emerald-700">
                                    {m.inAmount > 0 ? `+${formatINR(m.inAmount)}` : '—'}
                                  </td>
                                  <td className="py-2 text-right font-bold text-red-700">
                                    {m.outAmount > 0 ? `-${formatINR(m.outAmount)}` : '—'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}
          {quickAction && (
            <ProjectQuickActionModal
              mode={quickAction.mode}
              project={quickAction.project}
              initialSiteId={quickAction.siteId}
              onClose={() => setQuickAction(null)}
              onSuccess={(message) => {
                setQuickAction(null);
                setQuickMsg(message);
                reloadDashboard();
              }}
            />
          )}
          {showQuickMatModal && (
            <QuickAddMaterialModal
              sites={(data.projectsDetails || []).flatMap((p: any) =>
                (p.sites || []).map((s: any) => ({
                  id: s.id,
                  code: s.code,
                  name: s.name,
                  projectName: p.name,
                })),
              )}
              projects={(data.projectsDetails || []).map((p: any) => ({
                id: p.id,
                code: p.code,
                name: p.name,
                sites: p.sites || [],
              }))}
              onClose={() => setShowQuickMatModal(false)}
              onSuccess={(message) => {
                setShowQuickMatModal(false);
                setQuickMsg(message);
                reloadDashboard();
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  sub,
  alert,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  alert?: boolean;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition ${
        onClick
          ? 'cursor-pointer hover:border-emerald-400 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-emerald-500'
          : ''
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {label}
        </span>
        {icon}
      </div>
      <div className="mt-2 text-2xl font-bold text-slate-900">{value}</div>
      <div className={`mt-1 flex items-center gap-1 text-xs ${alert ? 'font-semibold text-amber-700' : 'text-slate-500'}`}>
        {alert && <AlertTriangle className="h-3.5 w-3.5" />}
        {sub}
      </div>
    </div>
  );
}
