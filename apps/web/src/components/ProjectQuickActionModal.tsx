'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Banknote, HardHat, PackagePlus, Plus, Receipt, X } from 'lucide-react';
import { apiFetch, CONSTRUCTION_MATERIAL_PRESETS, formatINR, STANDARD_UNITS } from '@/lib/api';

export type QuickActionMode = 'MATERIAL' | 'WORKER' | 'EXPENSE' | 'PAYMENT';

export interface QuickActionProject {
  id: string;
  code: string;
  name: string;
  customerId?: string | null;
  customerName?: string;
  sites: Array<{
    id: string;
    code: string;
    name: string;
  }>;
}

interface Props {
  mode: QuickActionMode;
  project: QuickActionProject;
  initialSiteId: string;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

const PAYMENT_MODES = ['CASH', 'UPI', 'BANK', 'CHEQUE', 'CARD', 'OTHER'] as const;

export function ProjectQuickActionModal({
  mode: initialMode,
  project,
  initialSiteId,
  onClose,
  onSuccess,
}: Props) {
  const today = new Date().toISOString().slice(0, 10);
  const [tab, setTab] = useState<QuickActionMode>(initialMode);
  const [siteId, setSiteId] = useState(initialSiteId || project.sites[0]?.id || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reference lists
  const [materials, setMaterials] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [workers, setWorkers] = useState<any[]>([]);
  const [contractors, setContractors] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [loadingRefs, setLoadingRefs] = useState(true);

  // Material Purchase form state
  const [purchaseDate, setPurchaseDate] = useState(today);
  const [purchaseRoute, setPurchaseRoute] = useState<'SITE' | 'CENTRAL_WAREHOUSE'>('SITE');
  const [supplierId, setSupplierId] = useState('');
  const [materialId, setMaterialId] = useState('');
  const [matBrand, setMatBrand] = useState('');
  const [matQty, setMatQty] = useState('1');
  const [matRate, setMatRate] = useState('');
  const [matGst, setMatGst] = useState('18');
  const [matInvoiceNo, setMatInvoiceNo] = useState('');
  const [matPayMode, setMatPayMode] = useState<(typeof PAYMENT_MODES)[number]>('UPI');
  const [matPaidNow, setMatPaidNow] = useState('0');
  const [matNotes, setMatNotes] = useState('');

  // Inline Quick Create Material / Supplier
  const [showNewMat, setShowNewMat] = useState(false);
  const [newMatSku, setNewMatSku] = useState(`MAT-${Math.floor(100 + Math.random() * 899)}`);
  const [newMatName, setNewMatName] = useState('');
  const [newMatCategory, setNewMatCategory] = useState('Building Material');
  const [newMatUom, setNewMatUom] = useState('BAG');
  const [newMatGst, setNewMatGst] = useState('18');
  const [newMatRate, setNewMatRate] = useState('');

  const [showNewSup, setShowNewSup] = useState(false);
  const [newSupCode, setNewSupCode] = useState(`SUP-${Math.floor(100 + Math.random() * 899)}`);
  const [newSupName, setNewSupName] = useState('');
  const [newSupPhone, setNewSupPhone] = useState('');

  // Worker form state
  const [workerSubTab, setWorkerSubTab] = useState<'ASSIGN' | 'NEW'>('ASSIGN');
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [attDate, setAttDate] = useState(today);
  const [attStatus, setAttStatus] = useState<'PRESENT' | 'HALF_DAY' | 'OVERTIME' | 'ABSENT'>('PRESENT');
  const [regHours, setRegHours] = useState('8');
  const [otHours, setOtHours] = useState('0');
  const [attNotes, setAttNotes] = useState('');

  const [newWCode, setNewWCode] = useState(`WRK-${Math.floor(100 + Math.random() * 899)}`);
  const [newWName, setNewWName] = useState('');
  const [newWPhone, setNewWPhone] = useState('');
  const [newWTrade, setNewWTrade] = useState('Mason');
  const [newWWageModel, setNewWWageModel] = useState<'DAILY' | 'HOURLY' | 'PIECE_RATE' | 'MONTHLY'>('DAILY');
  const [newWBaseRate, setNewWBaseRate] = useState('700');
  const [newWContractorId, setNewWContractorId] = useState('');
  const [markPresentNow, setMarkPresentNow] = useState(true);

  // Expense form state
  const [expDate, setExpDate] = useState(today);
  const [expCategory, setExpCategory] = useState<
    'CONTRACTOR' | 'TRANSPORT' | 'EQUIPMENT' | 'UTILITIES' | 'MISC_SITE_EXPENSE'
  >('MISC_SITE_EXPENSE');
  const [expVendor, setExpVendor] = useState('');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expPayMode, setExpPayMode] = useState<(typeof PAYMENT_MODES)[number]>('CASH');
  const [expRefNo, setExpRefNo] = useState('');

  // Party Payment Receipt form state
  const [payCustomerId, setPayCustomerId] = useState(project.customerId || '');
  const [payDate, setPayDate] = useState(today);
  const [payType, setPayType] = useState<
    'ADVANCE' | 'FOUNDATION' | 'SLAB' | 'BRICKWORK' | 'PLASTERING' | 'FINISHING' | 'PROGRESS' | 'FINAL' | 'OTHER'
  >('ADVANCE');
  const [payMethod, setPayMethod] = useState<(typeof PAYMENT_MODES)[number]>('UPI');
  const [payAmount, setPayAmount] = useState('');
  const [payTxRef, setPayTxRef] = useState('');
  const [payBankDetails, setPayBankDetails] = useState('');
  const [payNotes, setPayNotes] = useState('');

  const [showNewCust, setShowNewCust] = useState(false);
  const [newCustCode, setNewCustCode] = useState(`CUS-${Math.floor(100 + Math.random() * 899)}`);
  const [newCustName, setNewCustName] = useState(
    project.customerName && project.customerName !== '—' ? project.customerName : project.name,
  );
  const [newCustPhone, setNewCustPhone] = useState('');

  const loadRefs = async () => {
    setLoadingRefs(true);
    try {
      const [mats, sups, wrks, conts, custs] = await Promise.all([
        apiFetch<any[]>('/procurement/materials').catch(() => []),
        apiFetch<any[]>('/procurement/suppliers').catch(() => []),
        apiFetch<any[]>('/labour/workers').catch(() => []),
        apiFetch<any[]>('/labour/contractors').catch(() => []),
        apiFetch<any[]>('/customers').catch(() => []),
      ]);
      setMaterials(mats);
      setSuppliers(sups);
      setWorkers(wrks);
      setContractors(conts);
      setCustomers(custs);
      if (mats.length > 0 && !materialId) {
        setMaterialId(mats[0].id);
        setMatRate(String(Number(mats[0].standardRate || 0)));
        setMatGst(String(Number(mats[0].gstRate ?? 18)));
      }
      if (sups.length > 0 && !supplierId) {
        setSupplierId(sups[0].id);
      }
      if (wrks.length > 0 && !selectedWorkerId) {
        setSelectedWorkerId(wrks[0].id);
      }
      if (!payCustomerId && custs.length > 0) {
        const matched =
          (project.customerId && custs.find((c) => c.id === project.customerId)) ||
          (project.customerName &&
            project.customerName !== '—' &&
            custs.find((c) => c.name.trim().toLowerCase() === project.customerName!.trim().toLowerCase()));
        if (matched) {
          setPayCustomerId(matched.id);
        } else {
          setShowNewCust(true);
        }
      } else if (!payCustomerId) {
        setShowNewCust(true);
      }
    } finally {
      setLoadingRefs(false);
    }
  };

  useEffect(() => {
    loadRefs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleQuickCreateMaterial = async () => {
    if (!newMatSku.trim() || !newMatName.trim()) {
      setError('Material SKU and Name are required.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const created = await apiFetch<any>('/procurement/materials', {
        method: 'POST',
        body: JSON.stringify({
          sku: newMatSku.trim().toUpperCase(),
          name: newMatName.trim(),
          category: newMatCategory.trim() || 'Building Material',
          uom: newMatUom,
          gstRate: Number(newMatGst || 0),
          standardRate: Number(newMatRate || 0),
        }),
      });
      setMaterials((prev) => [created, ...prev]);
      setMaterialId(created.id);
      setMatRate(String(Number(created.standardRate || newMatRate || 0)));
      setMatGst(String(Number(created.gstRate ?? newMatGst ?? 18)));
      setNewMatName('');
      setNewMatSku(`MAT-${Math.floor(100 + Math.random() * 899)}`);
      setShowNewMat(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create material');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickCreateSupplier = async () => {
    if (!newSupCode.trim() || !newSupName.trim()) {
      setError('Supplier Code and Name are required.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const created = await apiFetch<any>('/procurement/suppliers', {
        method: 'POST',
        body: JSON.stringify({
          code: newSupCode.trim().toUpperCase(),
          name: newSupName.trim(),
          phone: newSupPhone.trim() || undefined,
        }),
      });
      setSuppliers((prev) => [created, ...prev]);
      setSupplierId(created.id);
      setNewSupName('');
      setNewSupPhone('');
      setNewSupCode(`SUP-${Math.floor(100 + Math.random() * 899)}`);
      setShowNewSup(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create supplier');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteId) {
      setError('Please select a site first (or create a site under Projects & Sites).');
      return;
    }
    if (!materialId || !supplierId) {
      setError('Please select or add both a Material and a Supplier.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const qty = Number(matQty);
      const rate = Number(matRate || 0);
      const gst = Number(matGst || 0);
      const paidNow = Number(matPaidNow || 0);
      await apiFetch('/site-materials/purchases', {
        method: 'POST',
        body: JSON.stringify({
          purchaseDate,
          siteId,
          supplierId,
          purchaseRoute,
          invoiceNumber: matInvoiceNo.trim() || undefined,
          paymentMode: matPayMode,
          paidNowAmount: paidNow > 0 ? paidNow : undefined,
          notes: matNotes.trim() || undefined,
          items: [
            {
              materialId,
              brand: matBrand.trim() || undefined,
              quantity: qty,
              purchaseRate: rate,
              gstRate: gst,
            },
          ],
        }),
      });
      const mat = materials.find((m) => m.id === materialId);
      onSuccess(`Added ${qty} ${mat?.uom || ''} ${mat?.name || 'Material'} to ${project.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add material purchase');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteId) {
      setError('Please select a site first (or create a site under Projects & Sites).');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      if (workerSubTab === 'ASSIGN') {
        if (!selectedWorkerId) {
          setError('Please select a worker or switch to "+ New Worker".');
          setSubmitting(false);
          return;
        }
        await apiFetch('/labour/attendance', {
          method: 'POST',
          body: JSON.stringify({
            projectId: project.id,
            siteId,
            labourId: selectedWorkerId,
            attendanceDate: attDate,
            status: attStatus,
            regularHours: Number(regHours || 8),
            overtimeHours: Number(otHours || 0),
            notes: attNotes.trim() || undefined,
          }),
        });
        const w = workers.find((x) => x.id === selectedWorkerId);
        onSuccess(`Marked ${w?.fullName || 'worker'} (${attStatus}) at ${project.name}.`);
      } else {
        if (!newWCode.trim() || !newWName.trim() || !newWTrade.trim()) {
          setError('Worker Code, Name, and Trade are required.');
          setSubmitting(false);
          return;
        }
        const created = await apiFetch<any>('/labour/workers', {
          method: 'POST',
          body: JSON.stringify({
            code: newWCode.trim().toUpperCase(),
            fullName: newWName.trim(),
            phone: newWPhone.trim() || undefined,
            trade: newWTrade.trim(),
            wageModel: newWWageModel,
            baseRate: Number(newWBaseRate || 0),
            contractorId: newWContractorId || undefined,
          }),
        });
        if (markPresentNow) {
          await apiFetch('/labour/attendance', {
            method: 'POST',
            body: JSON.stringify({
              projectId: project.id,
              siteId,
              labourId: created.id,
              attendanceDate: attDate,
              status: 'PRESENT',
              regularHours: Number(regHours || 8),
              overtimeHours: Number(otHours || 0),
              notes: 'Deployed from Dashboard',
            }),
          });
        }
        onSuccess(
          markPresentNow
            ? `Registered ${created.fullName} & marked PRESENT at ${project.name}.`
            : `Registered new worker ${created.fullName}.`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save worker assignment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expVendor.trim() || !expDesc.trim() || Number(expAmount) <= 0) {
      setError('Vendor/Contractor, Description, and positive Amount are required.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch('/site-financials/expenses', {
        method: 'POST',
        body: JSON.stringify({
          expenseDate: expDate,
          projectId: project.id,
          siteId: siteId || undefined,
          category: expCategory,
          vendorOrContractorName: expVendor.trim(),
          description: expDesc.trim(),
          amount: Number(expAmount),
          paymentMode: expPayMode,
          referenceNo: expRefNo.trim() || undefined,
        }),
      });
      onSuccess(`Recorded ${formatINR(expAmount)} site expense for ${project.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record site expense');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickCreateCustomer = async () => {
    if (!newCustCode.trim() || !newCustName.trim()) {
      setError('Party Code and Name are required.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const created = await apiFetch<any>('/customers', {
        method: 'POST',
        body: JSON.stringify({
          code: newCustCode.trim().toUpperCase(),
          name: newCustName.trim(),
          customerType: 'RESIDENTIAL',
          phone: newCustPhone.trim() || undefined,
        }),
      });
      setCustomers((prev) => [created, ...prev]);
      setPayCustomerId(created.id);
      setNewCustCode(`CUS-${Math.floor(100 + Math.random() * 899)}`);
      setShowNewCust(false);
      await apiFetch(`/projects/${project.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ customerId: created.id, clientName: created.name }),
      }).catch(() => null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create party/customer');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payCustomerId) {
      setError('Please select or add a Party / Customer.');
      return;
    }
    if (Number(payAmount) <= 0) {
      setError('Payment amount must be greater than zero.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const receipt = await apiFetch<any>('/site-financials/receipts', {
        method: 'POST',
        body: JSON.stringify({
          paymentDate: payDate,
          projectId: project.id,
          siteId: siteId || undefined,
          customerId: payCustomerId,
          paymentKind: 'RECEIPT',
          paymentType: payType,
          paymentMode: payMethod,
          amount: Number(payAmount),
          transactionReference: payTxRef.trim() || undefined,
          bankUpiDetails: payBankDetails.trim() || undefined,
          notes: payNotes.trim() || undefined,
        }),
      });
      const party = customers.find((c) => c.id === payCustomerId);
      if (!project.customerId && party) {
        await apiFetch(`/projects/${project.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ customerId: party.id, clientName: party.name }),
        }).catch(() => null);
      }
      onSuccess(
        `Received ${formatINR(payAmount)} (${payType} via ${payMethod}) from ${party?.name || 'Party'} • Receipt ${receipt.receiptNumber || ''}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record party payment');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedMaterialObj = materials.find((m) => m.id === materialId);
  const estLineSubtotal = Number(matQty || 0) * Number(matRate || 0);
  const estTotalWithGst = estLineSubtotal * (1 + Number(matGst || 0) / 100);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                {project.code}
              </span>
              <h3 className="text-base font-bold text-slate-900">{project.name}</h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Quickly add materials, assign or register workers, or record expenses right on this project.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Action Switcher + Site Picker */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setTab('MATERIAL');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold ${
                tab === 'MATERIAL'
                  ? 'bg-amber-500 text-slate-950'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <PackagePlus className="h-3.5 w-3.5" /> Add Material
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setTab('WORKER');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold ${
                tab === 'WORKER'
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <HardHat className="h-3.5 w-3.5" /> Add Worker
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setTab('EXPENSE');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold ${
                tab === 'EXPENSE'
                  ? 'bg-slate-950 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Receipt className="h-3.5 w-3.5" /> Add Expense
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setTab('PAYMENT');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold ${
                tab === 'PAYMENT'
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Banknote className="h-3.5 w-3.5" /> Party Payment
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-600">Site:</span>
            {project.sites.length > 0 ? (
              <select
                value={siteId}
                onChange={(e) => setSiteId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
              >
                {project.sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            ) : (
              <Link
                href="/projects"
                className="rounded-lg bg-amber-100 px-2.5 py-1 font-semibold text-amber-800 hover:bg-amber-200"
              >
                + Create Site First
              </Link>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 text-xs">
          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 font-medium text-red-700">
              {error}
            </div>
          )}

          {loadingRefs ? (
            <div className="py-8 text-center text-slate-500">Loading project masters...</div>
          ) : (
            <>
              {tab === 'MATERIAL' && (
                <form onSubmit={handleSubmitMaterial} className="space-y-4">
                  {/* Material & Supplier selectors with inline quick-create */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="font-semibold text-slate-700">Material *</label>
                        <button
                          type="button"
                          onClick={() => setShowNewMat(!showNewMat)}
                          className="font-semibold text-amber-700 hover:underline"
                        >
                          {showNewMat ? 'Cancel' : '+ New Material'}
                        </button>
                      </div>
                      <select
                        value={materialId}
                        onChange={(e) => {
                          setMaterialId(e.target.value);
                          const found = materials.find((m) => m.id === e.target.value);
                          if (found) {
                            setMatRate(String(Number(found.standardRate || 0)));
                            setMatGst(String(Number(found.gstRate ?? 18)));
                          }
                        }}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      >
                        <option value="">Select Material...</option>
                        {materials.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.sku} — {m.name} ({m.uom})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="font-semibold text-slate-700">Supplier *</label>
                        <button
                          type="button"
                          onClick={() => setShowNewSup(!showNewSup)}
                          className="font-semibold text-amber-700 hover:underline"
                        >
                          {showNewSup ? 'Cancel' : '+ New Supplier'}
                        </button>
                      </div>
                      <select
                        value={supplierId}
                        onChange={(e) => setSupplierId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      >
                        <option value="">Select Supplier...</option>
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.code} — {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {showNewMat && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 space-y-2">
                      <div className="font-bold text-slate-800">Quick-Create Material Master</div>
                      <div className="flex flex-wrap gap-1">
                        {CONSTRUCTION_MATERIAL_PRESETS.slice(0, 10).map((p) => (
                          <button
                            key={p.sku}
                            type="button"
                            onClick={() => {
                              setNewMatSku(p.sku);
                              setNewMatName(p.name);
                              setNewMatCategory(p.category);
                              setNewMatUom(p.uom);
                              setNewMatGst(String(p.gstRate));
                              setNewMatRate(String(p.standardRate));
                            }}
                            className="rounded border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-amber-100"
                          >
                            {p.name.split(' (')[0]}
                          </button>
                        ))}
                      </div>
                      <div className="grid gap-2 sm:grid-cols-3">
                        <input
                          placeholder="SKU (e.g. CEM-50)"
                          value={newMatSku}
                          onChange={(e) => setNewMatSku(e.target.value)}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1.5 uppercase"
                        />
                        <input
                          placeholder="Material Name *"
                          value={newMatName}
                          onChange={(e) => setNewMatName(e.target.value)}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1.5 sm:col-span-2"
                        />
                        <input
                          placeholder="Category (Cement, Steel...)"
                          value={newMatCategory}
                          onChange={(e) => setNewMatCategory(e.target.value)}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                        />
                        <select
                          value={newMatUom}
                          onChange={(e) => setNewMatUom(e.target.value)}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                        >
                          {STANDARD_UNITS.map((u) => (
                            <option key={u.code} value={u.code}>
                              {u.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="0.01"
                          placeholder="Std Rate (INR)"
                          value={newMatRate}
                          onChange={(e) => setNewMatRate(e.target.value)}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span>GST %:</span>
                          <input
                            type="number"
                            step="0.01"
                            value={newMatGst}
                            onChange={(e) => setNewMatGst(e.target.value)}
                            className="w-20 rounded border border-slate-300 bg-white px-2 py-1"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleQuickCreateMaterial}
                          className="inline-flex items-center gap-1 rounded bg-slate-950 px-3 py-1.5 font-semibold text-white"
                        >
                          <Plus className="h-3 w-3" /> Save Material
                        </button>
                      </div>
                    </div>
                  )}

                  {showNewSup && (
                    <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 space-y-2">
                      <div className="font-bold text-slate-800">Quick-Create Supplier</div>
                      <div className="grid gap-2 sm:grid-cols-3">
                        <input
                          placeholder="Code (SUP-01)"
                          value={newSupCode}
                          onChange={(e) => setNewSupCode(e.target.value)}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1.5 uppercase"
                        />
                        <input
                          placeholder="Supplier Name *"
                          value={newSupName}
                          onChange={(e) => setNewSupName(e.target.value)}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                        />
                        <input
                          placeholder="Phone"
                          value={newSupPhone}
                          onChange={(e) => setNewSupPhone(e.target.value)}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                        />
                      </div>
                      <div className="text-right">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleQuickCreateSupplier}
                          className="inline-flex items-center gap-1 rounded bg-slate-950 px-3 py-1.5 font-semibold text-white"
                        >
                          <Plus className="h-3 w-3" /> Save Supplier
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-4">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Qty ({selectedMaterialObj?.uom || 'Unit'}) *
                      </label>
                      <input
                        type="number"
                        step="0.001"
                        min="0.001"
                        required
                        value={matQty}
                        onChange={(e) => setMatQty(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Rate (INR) *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        placeholder="0.00"
                        value={matRate}
                        onChange={(e) => setMatRate(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">GST %</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={matGst}
                        onChange={(e) => setMatGst(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Date</label>
                      <input
                        type="date"
                        value={purchaseDate}
                        onChange={(e) => setPurchaseDate(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Brand / Grade</label>
                      <input
                        placeholder="e.g. UltraTech OPC 53"
                        value={matBrand}
                        onChange={(e) => setMatBrand(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Delivery Route</label>
                      <select
                        value={purchaseRoute}
                        onChange={(e) => setPurchaseRoute(e.target.value as any)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      >
                        <option value="SITE">Direct to Site</option>
                        <option value="CENTRAL_WAREHOUSE">Central Warehouse</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Supplier Bill / Invoice #</label>
                      <input
                        placeholder="INV-..."
                        value={matInvoiceNo}
                        onChange={(e) => setMatInvoiceNo(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Payment Method</label>
                      <select
                        value={matPayMode}
                        onChange={(e) => setMatPayMode(e.target.value as any)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      >
                        {PAYMENT_MODES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Paid Now (INR)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={matPaidNow}
                        onChange={(e) => setMatPaidNow(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Notes</label>
                      <input
                        placeholder="Optional remark"
                        value={matNotes}
                        onChange={(e) => setMatNotes(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-100 px-4 py-2.5">
                    <div>
                      <span className="text-slate-600">Estimated Total (incl. GST): </span>
                      <strong className="text-sm text-slate-950">{formatINR(estTotalWithGst)}</strong>
                    </div>
                    <div className="flex items-center gap-2">
                      {siteId && (
                        <Link
                          href={`/sites/${siteId}/materials`}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Full Site Materials →
                        </Link>
                      )}
                      <button
                        type="submit"
                        disabled={submitting || !siteId}
                        className="rounded-lg bg-amber-500 px-4 py-2 font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                      >
                        {submitting ? 'Saving...' : 'Add Material to Site'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {tab === 'WORKER' && (
                <form onSubmit={handleSubmitWorker} className="space-y-4">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setWorkerSubTab('ASSIGN')}
                      className={`rounded-lg px-3 py-1.5 font-semibold ${
                        workerSubTab === 'ASSIGN'
                          ? 'bg-slate-950 text-white'
                          : 'border border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      Assign Existing Worker ({workers.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setWorkerSubTab('NEW')}
                      className={`rounded-lg px-3 py-1.5 font-semibold ${
                        workerSubTab === 'NEW'
                          ? 'bg-slate-950 text-white'
                          : 'border border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      + Register New Worker & Assign
                    </button>
                  </div>

                  {workerSubTab === 'ASSIGN' ? (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Select Worker *</label>
                          <select
                            value={selectedWorkerId}
                            onChange={(e) => setSelectedWorkerId(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                          >
                            <option value="">Choose worker...</option>
                            {workers.map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.code} — {w.fullName} ({w.trade} • {formatINR(w.baseRate)}/{w.wageModel})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Attendance Date *</label>
                          <input
                            type="date"
                            value={attDate}
                            onChange={(e) => setAttDate(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                          />
                        </div>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Status</label>
                          <select
                            value={attStatus}
                            onChange={(e) => setAttStatus(e.target.value as any)}
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                          >
                            <option value="PRESENT">PRESENT</option>
                            <option value="HALF_DAY">HALF_DAY</option>
                            <option value="OVERTIME">OVERTIME</option>
                            <option value="ABSENT">ABSENT</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Regular Hours</label>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            value={regHours}
                            onChange={(e) => setRegHours(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Overtime Hours</label>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            value={otHours}
                            onChange={(e) => setOtHours(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                          />
                        </div>
                      </div>
                      <input
                        placeholder="Work notes (e.g. Slab casting, plumbing rough-in...)"
                        value={attNotes}
                        onChange={(e) => setAttNotes(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      />
                    </>
                  ) : (
                    <>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Worker Code *</label>
                          <input
                            required
                            value={newWCode}
                            onChange={(e) => setNewWCode(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2 uppercase"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-1 block font-semibold text-slate-700">Full Name *</label>
                          <input
                            required
                            placeholder="Worker full name"
                            value={newWName}
                            onChange={(e) => setNewWName(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                          />
                        </div>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Trade / Skill *</label>
                          <input
                            required
                            placeholder="Mason, Electrician, Helper..."
                            value={newWTrade}
                            onChange={(e) => setNewWTrade(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Phone</label>
                          <input
                            placeholder="Mobile number"
                            value={newWPhone}
                            onChange={(e) => setNewWPhone(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Contractor (Optional)</label>
                          <select
                            value={newWContractorId}
                            onChange={(e) => setNewWContractorId(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                          >
                            <option value="">Direct / Independent</option>
                            {contractors.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.code} — {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Wage Model</label>
                          <select
                            value={newWWageModel}
                            onChange={(e) => setNewWWageModel(e.target.value as any)}
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                          >
                            <option value="DAILY">DAILY</option>
                            <option value="HOURLY">HOURLY</option>
                            <option value="PIECE_RATE">PIECE_RATE</option>
                            <option value="MONTHLY">MONTHLY</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Base Rate (INR) *</label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            required
                            value={newWBaseRate}
                            onChange={(e) => setNewWBaseRate(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Deploy Date</label>
                          <input
                            type="date"
                            value={attDate}
                            onChange={(e) => setAttDate(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                          />
                        </div>
                      </div>
                      <label className="flex items-center gap-2 font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={markPresentNow}
                          onChange={(e) => setMarkPresentNow(e.target.checked)}
                        />
                        Mark PRESENT on this site immediately ({attDate})
                      </label>
                    </>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <Link
                      href="/labour"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Open Workforce & Wages →
                    </Link>
                    <button
                      type="submit"
                      disabled={submitting || !siteId}
                      className="rounded-lg bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                    >
                      {submitting
                        ? 'Saving...'
                        : workerSubTab === 'ASSIGN'
                          ? 'Assign / Mark Attendance'
                          : 'Register & Assign Worker'}
                    </button>
                  </div>
                </form>
              )}

              {tab === 'EXPENSE' && (
                <form onSubmit={handleSubmitExpense} className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Expense Date</label>
                      <input
                        type="date"
                        value={expDate}
                        onChange={(e) => setExpDate(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Category *</label>
                      <select
                        value={expCategory}
                        onChange={(e) => setExpCategory(e.target.value as any)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      >
                        <option value="MISC_SITE_EXPENSE">Misc Site Expense</option>
                        <option value="CONTRACTOR">Contractor Payment</option>
                        <option value="TRANSPORT">Transportation / Freight</option>
                        <option value="EQUIPMENT">Equipment / Machinery</option>
                        <option value="UTILITIES">Utilities / Power / Water</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Amount (INR) *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        placeholder="0.00"
                        value={expAmount}
                        onChange={(e) => setExpAmount(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Vendor / Payee *</label>
                      <input
                        required
                        placeholder="Paid to whom?"
                        value={expVendor}
                        onChange={(e) => setExpVendor(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Payment Mode & Ref</label>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={expPayMode}
                          onChange={(e) => setExpPayMode(e.target.value as any)}
                          className="rounded-lg border border-slate-300 px-2.5 py-2"
                        >
                          {PAYMENT_MODES.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                        <input
                          placeholder="UPI / Ref #"
                          value={expRefNo}
                          onChange={(e) => setExpRefNo(e.target.value)}
                          className="rounded-lg border border-slate-300 px-2.5 py-2"
                        />
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Description *</label>
                    <input
                      required
                      placeholder="Expense details (e.g. JCB excavation, debris removal...)"
                      value={expDesc}
                      onChange={(e) => setExpDesc(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <Link
                      href={`/site-financials/${project.id}`}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Open Site Financials →
                    </Link>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-lg bg-slate-950 px-4 py-2 font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {submitting ? 'Saving...' : 'Record Site Expense'}
                    </button>
                  </div>
                </form>
              )}

              {tab === 'PAYMENT' && (
                <form onSubmit={handleSubmitPayment} className="space-y-4">
                  <div>
                    {!payCustomerId && (
                      <div className="mb-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900">
                        No party/customer is linked to <strong>{project.name}</strong>
                        {project.customerName && project.customerName !== '—'
                          ? ` (Client: ${project.customerName})`
                          : ''}{' '}
                        yet. Select the matching party below or save the new party to link it automatically.
                      </div>
                    )}
                    <div className="mb-1 flex items-center justify-between">
                      <label className="font-semibold text-slate-700">Party / Customer *</label>
                      <button
                        type="button"
                        onClick={() => setShowNewCust(!showNewCust)}
                        className="font-semibold text-indigo-700 hover:underline"
                      >
                        {showNewCust ? 'Cancel' : '+ New Party / Customer'}
                      </button>
                    </div>
                    <select
                      value={payCustomerId}
                      onChange={(e) => setPayCustomerId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                    >
                      <option value="">-- Select Party / Customer for {project.name} --</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.name} {c.phone ? `(${c.phone})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {showNewCust && (
                    <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-3 space-y-2">
                      <div className="font-bold text-slate-800">Quick-Create Party / Customer</div>
                      <div className="grid gap-2 sm:grid-cols-3">
                        <input
                          placeholder="Code (CUS-01)"
                          value={newCustCode}
                          onChange={(e) => setNewCustCode(e.target.value)}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1.5 uppercase"
                        />
                        <input
                          placeholder="Party / Client Name *"
                          value={newCustName}
                          onChange={(e) => setNewCustName(e.target.value)}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                        />
                        <input
                          placeholder="Mobile Number"
                          value={newCustPhone}
                          onChange={(e) => setNewCustPhone(e.target.value)}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                        />
                      </div>
                      <div className="text-right">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleQuickCreateCustomer}
                          className="inline-flex items-center gap-1 rounded bg-indigo-600 px-3 py-1.5 font-semibold text-white"
                        >
                          <Plus className="h-3 w-3" /> Save Party
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Payment Date *</label>
                      <input
                        type="date"
                        required
                        value={payDate}
                        onChange={(e) => setPayDate(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Payment Stage / Type *</label>
                      <select
                        value={payType}
                        onChange={(e) => setPayType(e.target.value as any)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      >
                        <option value="ADVANCE">Advance Payment</option>
                        <option value="FOUNDATION">Foundation Stage</option>
                        <option value="SLAB">Slab Stage</option>
                        <option value="BRICKWORK">Brickwork Stage</option>
                        <option value="PLASTERING">Plastering Stage</option>
                        <option value="FINISHING">Finishing Stage</option>
                        <option value="PROGRESS">Progress Payment</option>
                        <option value="FINAL">Final Payment</option>
                        <option value="OTHER">Other Payment</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Amount Received (INR) *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        placeholder="0.00"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-bold"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Payment Method *</label>
                      <select
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value as any)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      >
                        {PAYMENT_MODES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Ref / UTR / Cheque #</label>
                      <input
                        placeholder="UPI Ref / Cheque No."
                        value={payTxRef}
                        onChange={(e) => setPayTxRef(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Bank / UPI Details</label>
                      <input
                        placeholder="HDFC Bank / GPay..."
                        value={payBankDetails}
                        onChange={(e) => setPayBankDetails(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Notes</label>
                    <input
                      placeholder="Optional payment note"
                      value={payNotes}
                      onChange={(e) => setPayNotes(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <Link
                      href={`/site-financials/${project.id}`}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      View Payment History & Print Receipt →
                    </Link>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-lg bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-500 disabled:opacity-50"
                    >
                      {submitting ? 'Recording...' : 'Record Party Payment'}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
