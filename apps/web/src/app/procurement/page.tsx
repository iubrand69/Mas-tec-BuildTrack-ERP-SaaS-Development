'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, PackageCheck, Pencil, Plus, ShoppingCart } from 'lucide-react';
import { apiFetch, CONSTRUCTION_MATERIAL_PRESETS, formatDate, formatINR, STANDARD_UNITS } from '@/lib/api';
import { SupplierBalancesReportView } from '@/components/SupplierBalancesReportView';

interface Project {
  id: string;
  code: string;
  name: string;
  customerId?: string | null;
  customer?: { id: string; code: string; name: string } | null;
  clientName?: string | null;
  sites: Array<{ id: string; code: string; name: string }>;
}

interface Supplier {
  id: string;
  code: string;
  name: string;
  gstin?: string | null;
  stateCode: string;
}

interface Material {
  id: string;
  sku: string;
  name: string;
  category: string;
  uom: string;
  gstRate: string;
  standardRate: string;
  reorderLevel: string;
}

export default function ProcurementPage() {
  const [tab, setTab] = useState<'masters' | 'prs' | 'pos' | 'grns' | 'balances'>('masters');
  const [projects, setProjects] = useState<Project[]>([]);
  const [customers, setCustomers] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [prs, setPrs] = useState<any[]>([]);
  const [pos, setPos] = useState<any[]>([]);
  const [grns, setGrns] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  // Supplier form
  const [supCode, setSupCode] = useState('');
  const [supName, setSupName] = useState('');
  const [supGstin, setSupGstin] = useState('');
  const [supState, setSupState] = useState('27');

  // Material form
  const [matSku, setMatSku] = useState('');
  const [matName, setMatName] = useState('');
  const [matCat, setMatCat] = useState('CEMENT');
  const [matUom, setMatUom] = useState('BAG');
  const [matGst, setMatGst] = useState('28');
  const [matRate, setMatRate] = useState('390');
  const [matReorder, setMatReorder] = useState('50');
  const [addingPresets, setAddingPresets] = useState(false);
  const [presetCatFilter, setPresetCatFilter] = useState('ALL');

  // Edit Material state
  const [editMatId, setEditMatId] = useState<string | null>(null);
  const [emName, setEmName] = useState('');
  const [emCat, setEmCat] = useState('');
  const [emUom, setEmUom] = useState('NOS');
  const [emGst, setEmGst] = useState('18');
  const [emRate, setEmRate] = useState('0');
  const [emReorder, setEmReorder] = useState('0');

  // PR form
  const [prCustomerId, setPrCustomerId] = useState('');
  const [prProjectId, setPrProjectId] = useState('');
  const [prSiteId, setPrSiteId] = useState('');
  const [prMaterialId, setPrMaterialId] = useState('');
  const [prQty, setPrQty] = useState('100');

  // PO form
  const [poSupplierId, setPoSupplierId] = useState('');
  const [poProjectId, setPoProjectId] = useState('');
  const [poSiteId, setPoSiteId] = useState('');
  const [poDestType, setPoDestType] = useState<'CENTRAL_WAREHOUSE' | 'SITE'>('CENTRAL_WAREHOUSE');
  const [poMaterialId, setPoMaterialId] = useState('');
  const [poQty, setPoQty] = useState('100');
  const [poRate, setPoRate] = useState('380');
  const [poGst, setPoGst] = useState('28');

  const load = async () => {
    try {
      const [p, custs, s, m, prList, poList, grnList] = await Promise.all([
        apiFetch<Project[]>('/projects'),
        apiFetch<Array<{ id: string; code: string; name: string }>>('/customers').catch(() => []),
        apiFetch<Supplier[]>('/procurement/suppliers'),
        apiFetch<Material[]>('/procurement/materials'),
        apiFetch<any[]>('/procurement/requisitions'),
        apiFetch<any[]>('/procurement/purchase-orders'),
        apiFetch<any[]>('/procurement/grns'),
      ]);
      setProjects(p);
      setCustomers(custs);
      setSuppliers(s);
      setMaterials(m);
      setPrs(prList);
      setPos(poList);
      setGrns(grnList);

      if (p.length > 0 && !prProjectId) {
        setPrProjectId(p[0].id);
        setPoProjectId(p[0].id);
        if (p[0].sites.length > 0) {
          setPrSiteId(p[0].sites[0].id);
          setPoSiteId(p[0].sites[0].id);
        }
      }
      if (s.length > 0 && !poSupplierId) setPoSupplierId(s[0].id);
      if (m.length > 0) {
        if (!prMaterialId) setPrMaterialId(m[0].id);
        if (!poMaterialId) {
          setPoMaterialId(m[0].id);
          setPoRate(m[0].standardRate);
          setPoGst(m[0].gstRate);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load procurement data');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const runAction = async (fn: () => Promise<void>) => {
    setError(null);
    setMsg(null);
    try {
      await fn();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const prSites = projects.find((p) => p.id === prProjectId)?.sites ?? [];
  const poSites = projects.find((p) => p.id === poProjectId)?.sites ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Procurement, Quotations & GRN</h1>
        <p className="text-sm text-slate-500">
          Supports Central Warehouse & Direct-to-Site POs, automatic GST (CGST/SGST vs IGST), GRN stock posting & Supplier AP journals.
        </p>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <div className="flex flex-wrap gap-2">
        {[
          ['masters', `Suppliers (${suppliers.length}) & Materials (${materials.length})`],
          ['prs', `Purchase Requisitions (${prs.length})`],
          ['pos', `Purchase Orders (${pos.length})`],
          ['grns', `Goods Receipt Notes (${grns.length})`],
          ['balances', 'Supplier Balances & Site Details'],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k as any)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === k ? 'bg-slate-950 text-white' : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'masters' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await apiFetch('/procurement/suppliers', {
                    method: 'POST',
                    body: JSON.stringify({
                      code: supCode,
                      name: supName,
                      gstin: supGstin || undefined,
                      stateCode: '27',
                    }),
                  });
                  setSupCode('');
                  setSupName('');
                  setSupGstin('');
                  setMsg('Supplier registered.');
                });
              }}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="font-bold text-slate-900">Register Supplier</div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Supplier Code (SUP-01)"
                  value={supCode}
                  onChange={(e) => setSupCode(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                />
                <input
                  required
                  placeholder="Supplier Name"
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <input
                placeholder="GSTIN"
                value={supGstin}
                onChange={(e) => setSupGstin(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
              <button type="submit" className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white">
                Add Supplier
              </button>
            </form>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await apiFetch('/procurement/materials', {
                    method: 'POST',
                    body: JSON.stringify({
                      sku: matSku,
                      name: matName,
                      category: matCat,
                      uom: matUom,
                      gstRate: Number(matGst),
                      standardRate: Number(matRate),
                      reorderLevel: Number(matReorder),
                    }),
                  });
                  setMatSku('');
                  setMatName('');
                  setMsg('Material added to master catalog.');
                });
              }}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-slate-900">
                  Add Material Master <span className="text-xs font-normal text-slate-500">({CONSTRUCTION_MATERIAL_PRESETS.length} presets)</span>
                </div>
                {(() => {
                  const missing = CONSTRUCTION_MATERIAL_PRESETS.filter(
                    (p) => !materials.some((m) => m.sku.toUpperCase() === p.sku.toUpperCase()),
                  );
                  return (
                    <button
                      type="button"
                      disabled={addingPresets}
                      onClick={async () => {
                        if (missing.length === 0) {
                          setMsg(`All ${CONSTRUCTION_MATERIAL_PRESETS.length} standard construction material presets are already in your catalog.`);
                          return;
                        }
                        setAddingPresets(true);
                        setError(null);
                        try {
                          for (let i = 0; i < missing.length; i += 6) {
                            const chunk = missing.slice(i, i + 6);
                            await Promise.all(
                              chunk.map((p) =>
                                apiFetch('/procurement/materials', {
                                  method: 'POST',
                                  body: JSON.stringify({
                                    sku: p.sku,
                                    name: p.name,
                                    category: p.category,
                                    uom: p.uom,
                                    gstRate: p.gstRate,
                                    standardRate: p.standardRate,
                                    reorderLevel: p.reorderLevel,
                                  }),
                                }),
                              ),
                            );
                          }
                          await load();
                          setMsg(`Added ${missing.length} construction material preset(s) to catalog.`);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Failed to add presets');
                        } finally {
                          setAddingPresets(false);
                        }
                      }}
                      className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                    >
                      {addingPresets
                        ? `Adding ${missing.length} Presets...`
                        : missing.length > 0
                          ? `+ Add All Missing Construction Presets (${missing.length})`
                          : `✓ All ${CONSTRUCTION_MATERIAL_PRESETS.length} Presets Added`}
                    </button>
                  );
                })()}
              </div>
              <div className="flex flex-wrap gap-1">
                {['ALL', ...Array.from(new Set(CONSTRUCTION_MATERIAL_PRESETS.map((p) => p.category)))].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setPresetCatFilter(cat)}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                      presetCatFilter === cat
                        ? 'bg-slate-950 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-slate-100 p-1.5">
                {CONSTRUCTION_MATERIAL_PRESETS.filter(
                  (p) => presetCatFilter === 'ALL' || p.category === presetCatFilter,
                ).map((p) => {
                  const alreadyExists = materials.some((m) => m.sku.toUpperCase() === p.sku.toUpperCase());
                  return (
                    <button
                      key={p.sku}
                      type="button"
                      onClick={() => {
                        setMatSku(p.sku);
                        setMatName(p.name);
                        setMatCat(p.category);
                        setMatUom(p.uom);
                        setMatGst(String(p.gstRate));
                        setMatRate(String(p.standardRate));
                        setMatReorder(String(p.reorderLevel));
                      }}
                      className={`rounded border px-2 py-0.5 text-[11px] font-medium transition ${
                        alreadyExists
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-amber-400 hover:bg-amber-50'
                      }`}
                    >
                      {alreadyExists ? '✓ ' : '+ '}
                      {p.name.split(' (')[0]}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="SKU (MAT-CEM53)"
                  value={matSku}
                  onChange={(e) => setMatSku(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                />
                <input
                  required
                  placeholder="Material Name (OPC 53 Cement)"
                  value={matName}
                  onChange={(e) => setMatName(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Category</label>
                  <input
                    required
                    placeholder="Category"
                    value={matCat}
                    onChange={(e) => setMatCat(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Unit (Feet/Mtr/Bag)</label>
                  <select
                    required
                    value={matUom}
                    onChange={(e) => setMatUom(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"
                  >
                    {STANDARD_UNITS.map((u) => (
                      <option key={u.code} value={u.code}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">GST %</label>
                  <input
                    type="number"
                    placeholder="GST %"
                    value={matGst}
                    onChange={(e) => setMatGst(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Std Rate (₹ INR)</label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-2 top-2 text-sm font-semibold text-slate-500">₹</span>
                    <input
                      type="number"
                      placeholder="0.00"
                      value={matRate}
                      onChange={(e) => setMatRate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 py-2 pl-6 pr-2 text-sm"
                    />
                  </div>
                </div>
              </div>
              <button type="submit" className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950">
                Add Material
              </button>
            </form>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 font-bold text-slate-900">Suppliers</h2>
              <div className="divide-y divide-slate-100 text-sm">
                {suppliers.map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-2">
                    <div>
                      <span className="font-mono text-xs font-bold">{s.code}</span> {s.name}
                    </div>
                    <span className="text-xs text-slate-500">
                      {s.gstin || 'Unregistered'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 font-bold text-slate-900">Materials Catalog</h2>
              <div className="divide-y divide-slate-100 text-sm">
                {materials.map((m) => (
                  <div key={m.id} className="py-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-bold">{m.sku}</span> {m.name}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-600">
                          {m.uom} • GST {m.gstRate}% • {formatINR(m.standardRate)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (editMatId === m.id) {
                              setEditMatId(null);
                            } else {
                              setEditMatId(m.id);
                              setEmName(m.name);
                              setEmCat(m.category);
                              setEmUom(m.uom);
                              setEmGst(String(m.gstRate ?? 0));
                              setEmRate(String(m.standardRate ?? 0));
                              setEmReorder(String(m.reorderLevel ?? 0));
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-0.5 text-xs font-semibold hover:bg-slate-50"
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </button>
                      </div>
                    </div>
                    {editMatId === m.id && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          runAction(async () => {
                            await apiFetch(`/procurement/materials/${m.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({
                                name: emName,
                                category: emCat,
                                uom: emUom,
                                gstRate: Number(emGst || 0),
                                standardRate: Number(emRate || 0),
                                reorderLevel: Number(emReorder || 0),
                              }),
                            });
                            setEditMatId(null);
                            setMsg(`Updated material ${m.sku} — ${emName}.`);
                          });
                        }}
                        className="mt-2 grid gap-2 rounded-lg border border-amber-300 bg-amber-50/50 p-3 text-xs sm:grid-cols-3"
                      >
                        <input required value={emName} onChange={(e) => setEmName(e.target.value)} placeholder="Material Name" className="rounded border bg-white px-2 py-1 font-semibold sm:col-span-2" />
                        <input required value={emCat} onChange={(e) => setEmCat(e.target.value)} placeholder="Category" className="rounded border bg-white px-2 py-1 uppercase" />
                        <select value={emUom} onChange={(e) => setEmUom(e.target.value)} className="rounded border bg-white px-2 py-1">
                          {STANDARD_UNITS.map((u) => <option key={u.code} value={u.code}>{u.label}</option>)}
                        </select>
                        <input type="number" min="0" step="0.01" value={emRate} onChange={(e) => setEmRate(e.target.value)} placeholder="Std Rate ₹" className="rounded border bg-white px-2 py-1 font-bold" />
                        <input type="number" min="0" step="0.01" value={emGst} onChange={(e) => setEmGst(e.target.value)} placeholder="GST %" className="rounded border bg-white px-2 py-1" />
                        <div className="flex items-center gap-2 sm:col-span-3">
                          <input type="number" min="0" step="any" value={emReorder} onChange={(e) => setEmReorder(e.target.value)} placeholder="Reorder Level" className="w-28 rounded border bg-white px-2 py-1" />
                          <button type="submit" className="rounded bg-slate-950 px-3 py-1 font-bold text-white">Save Material</button>
                          <button type="button" onClick={() => setEditMatId(null)} className="rounded border bg-white px-2.5 py-1">Cancel</button>
                        </div>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'prs' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await apiFetch('/procurement/requisitions', {
                  method: 'POST',
                  body: JSON.stringify({
                    projectId: prProjectId,
                    siteId: prSiteId,
                    customerId: prCustomerId || undefined,
                    requiredDate: today,
                    items: [{ materialId: prMaterialId, quantity: Number(prQty) }],
                  }),
                });
                setMsg('Purchase Requisition submitted.');
              });
            }}
            className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-6"
          >
            <select
              value={prCustomerId}
              onChange={(e) => {
                const cid = e.target.value;
                setPrCustomerId(cid);
                const matched = cid ? projects.find((p) => p.customerId === cid || p.customer?.id === cid) : null;
                if (matched) {
                  setPrProjectId(matched.id);
                  setPrSiteId(matched.sites[0]?.id ?? '');
                }
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">All Customers (Optional)</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
            <select
              required
              value={prProjectId}
              onChange={(e) => {
                setPrProjectId(e.target.value);
                const firstSite = projects.find((p) => p.id === e.target.value)?.sites[0]?.id ?? '';
                setPrSiteId(firstSite);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {projects.map((p) => {
                const custLabel = p.customer?.name || p.clientName;
                return (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}{custLabel ? ` (${custLabel})` : ''}
                  </option>
                );
              })}
            </select>
            <select
              required
              value={prSiteId}
              onChange={(e) => setPrSiteId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {prSites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
            <select
              required
              value={prMaterialId}
              onChange={(e) => setPrMaterialId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.uom})
                </option>
              ))}
            </select>
            <input
              type="number"
              required
              value={prQty}
              onChange={(e) => setPrQty(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white">
              Submit PR
            </button>
          </form>

          <div className="space-y-3">
            {prs.map((pr) => {
              const prCustName =
                pr.project?.customer?.name ||
                pr.project?.clientName ||
                (typeof pr.notes === 'string' && pr.notes.includes('Customer:')
                  ? pr.notes.split('Customer:')[1].split('•')[0].trim()
                  : null);
              return (
                <div key={pr.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold">{pr.prNumber}</span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold">{pr.status}</span>
                      {prCustName && (
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                          Customer: {prCustName}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      {pr.project.code} ({pr.project.name}) / {pr.site.name} •{' '}
                      {pr.items.map((i: any) => `${i.material.name}: ${i.quantity} ${i.material.uom}`).join(', ')}
                    </div>
                  </div>
                  {pr.status === 'SUBMITTED' && (
                    <button
                      onClick={() =>
                        runAction(async () => {
                          await apiFetch(`/procurement/requisitions/${pr.id}/approve`, { method: 'POST' });
                          setMsg(`${pr.prNumber} approved.`);
                        })
                      }
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Approve PR
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'pos' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await apiFetch('/procurement/purchase-orders', {
                  method: 'POST',
                  body: JSON.stringify({
                    supplierId: poSupplierId,
                    projectId: poProjectId,
                    siteId: poDestType === 'SITE' ? poSiteId : undefined,
                    destinationType: poDestType,
                    orderDate: today,
                    items: [
                      {
                        materialId: poMaterialId,
                        orderedQty: Number(poQty),
                        unitRate: Number(poRate),
                        gstRate: Number(poGst),
                      },
                    ],
                  }),
                });
                setMsg('Purchase Order created with GST calculation.');
              });
            }}
            className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-4"
          >
            <select
              required
              value={poSupplierId}
              onChange={(e) => setPoSupplierId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select Supplier...</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              required
              value={poProjectId}
              onChange={(e) => {
                setPoProjectId(e.target.value);
                const firstSite = projects.find((p) => p.id === e.target.value)?.sites[0]?.id ?? '';
                setPoSiteId(firstSite);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select Project...</option>
              {projects.map((p) => {
                const custLabel = p.customer?.name || p.clientName;
                return (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}{custLabel ? ` (${custLabel})` : ''}
                  </option>
                );
              })}
            </select>
            <select
              value={poDestType}
              onChange={(e) => setPoDestType(e.target.value as any)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="CENTRAL_WAREHOUSE">Central Warehouse</option>
              <option value="SITE">Direct-to-Site Store</option>
            </select>
            {poDestType === 'SITE' ? (
              <select
                required
                value={poSiteId}
                onChange={(e) => setPoSiteId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {poSites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                Routes to Central Warehouse
              </div>
            )}

            <select
              required
              value={poMaterialId}
              onChange={(e) => {
                setPoMaterialId(e.target.value);
                const mat = materials.find((x) => x.id === e.target.value);
                if (mat) {
                  setPoRate(mat.standardRate);
                  setPoGst(mat.gstRate);
                }
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.uom})
                </option>
              ))}
            </select>
            <input
              type="number"
              required
              placeholder="Qty"
              value={poQty}
              onChange={(e) => setPoQty(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <div className="relative w-1/2">
                <span className="pointer-events-none absolute left-2 top-2 text-sm font-semibold text-slate-500">₹</span>
                <input
                  type="number"
                  required
                  placeholder="Rate INR"
                  value={poRate}
                  onChange={(e) => setPoRate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 py-2 pl-6 pr-2 text-sm"
                />
              </div>
              <input
                type="number"
                required
                placeholder="GST%"
                value={poGst}
                onChange={(e) => setPoGst(e.target.value)}
                className="w-1/2 rounded-lg border border-slate-300 px-2 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={!poSupplierId || !poProjectId || !poMaterialId}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <ShoppingCart className="h-4 w-4" /> Create PO
            </button>
          </form>

          <div className="space-y-4">
            {pos.map((po) => (
              <div key={po.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold">{po.poNumber}</span>
                      <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-800">
                        {po.destinationType}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold">{po.status}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      Supplier: {po.supplier.name} • Project: {po.project.code}
                      {(po.project?.customer?.name || po.project?.clientName) ? ` (${po.project?.customer?.name || po.project?.clientName})` : ''} • Destination: {po.destinationWarehouse.name}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      CGST {formatINR(po.cgstTotal)} + SGST {formatINR(po.sgstTotal)} + IGST {formatINR(po.igstTotal)}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="text-xs text-slate-500">Grand Total</div>
                      <div className="text-base font-bold text-slate-900">{formatINR(po.grandTotal)}</div>
                    </div>
                    {po.status === 'DRAFT' && (
                      <button
                        onClick={() =>
                          runAction(async () => {
                            await apiFetch(`/procurement/purchase-orders/${po.id}/approve`, { method: 'POST' });
                            setMsg(`${po.poNumber} approved for GRN.`);
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve PO
                      </button>
                    )}
                    {(po.status === 'APPROVED' || po.status === 'PARTIALLY_RECEIVED') && (
                      <button
                        onClick={() =>
                          runAction(async () => {
                            const itemsToReceive = po.items
                              .map((i: any) => ({
                                poItemId: i.id,
                                acceptedQty: Number(i.orderedQty) - Number(i.receivedQty),
                              }))
                              .filter((x: any) => x.acceptedQty > 0);
                            await apiFetch('/procurement/grns', {
                              method: 'POST',
                              body: JSON.stringify({
                                poId: po.id,
                                receivedDate: today,
                                items: itemsToReceive,
                              }),
                            });
                            setMsg(`GRN posted for ${po.poNumber}: Stock & Accounting Journal updated.`);
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                      >
                        <PackageCheck className="h-3.5 w-3.5" /> Receive Full GRN
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'grns' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-bold text-slate-900">Goods Receipt Notes</h2>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">GRN #</th>
                <th className="py-2 pr-3">PO #</th>
                <th className="py-2 pr-3">Supplier</th>
                <th className="py-2 pr-3">Destination Store</th>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 text-right">Total (incl. GST)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {grns.map((g) => (
                <tr key={g.id}>
                  <td className="py-2 pr-3 font-mono text-xs font-bold">{g.grnNumber}</td>
                  <td className="py-2 pr-3 font-mono text-xs">{g.po.poNumber}</td>
                  <td className="py-2 pr-3">{g.supplier.name}</td>
                  <td className="py-2 pr-3 text-xs">{g.warehouse.name}</td>
                  <td className="py-2 pr-3 text-xs">{formatDate(g.receivedDate)}</td>
                  <td className="py-2 text-right font-bold">{formatINR(g.totalAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'balances' && <SupplierBalancesReportView />}
    </div>
  );
}
