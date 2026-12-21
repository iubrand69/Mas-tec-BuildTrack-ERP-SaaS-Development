'use client';

import React, { useEffect, useState } from 'react';
import { ArrowRightLeft, Flame, Package } from 'lucide-react';
import { apiFetch, formatDate, formatINR } from '@/lib/api';

export default function InventoryPage() {
  const [tab, setTab] = useState<'balances' | 'transfers' | 'consumption' | 'movements'>('balances');
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [balances, setBalances] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  // Transfer form
  const [fromWhId, setFromWhId] = useState('');
  const [toWhId, setToWhId] = useState('');
  const [trfProjectId, setTrfProjectId] = useState('');
  const [trfMatId, setTrfMatId] = useState('');
  const [trfQty, setTrfQty] = useState('20');

  // Issuance vs Consumption vs Wastage
  const [actMode, setActMode] = useState<'CONSUMPTION' | 'ISSUANCE' | 'WASTAGE'>('CONSUMPTION');
  const [actWhId, setActWhId] = useState('');
  const [actProjectId, setActProjectId] = useState('');
  const [actSiteId, setActSiteId] = useState('');
  const [actMatId, setActMatId] = useState('');
  const [actQty, setActQty] = useState('10');
  const [actTag, setActTag] = useState('Slab Casting Level 1');

  const load = async () => {
    try {
      const [wh, bal, mov, prj, mat] = await Promise.all([
        apiFetch<any[]>('/inventory/warehouses'),
        apiFetch<any[]>('/inventory/balances'),
        apiFetch<any[]>('/inventory/movements'),
        apiFetch<any[]>('/projects'),
        apiFetch<any[]>('/procurement/materials'),
      ]);
      setWarehouses(wh);
      setBalances(bal);
      setMovements(mov);
      setProjects(prj);
      setMaterials(mat);

      if (wh.length > 0 && !fromWhId) {
        const central = wh.find((w) => w.type === 'CENTRAL') ?? wh[0];
        const siteWh = wh.find((w) => w.type === 'SITE') ?? wh[wh.length - 1];
        setFromWhId(central.id);
        setToWhId(siteWh.id);
        setActWhId(siteWh.id);
      }
      if (prj.length > 0 && !trfProjectId) {
        setTrfProjectId(prj[0].id);
        setActProjectId(prj[0].id);
        if (prj[0].sites.length > 0) setActSiteId(prj[0].sites[0].id);
      }
      if (mat.length > 0 && !trfMatId) {
        setTrfMatId(mat[0].id);
        setActMatId(mat[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inventory');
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
      setError(err instanceof Error ? err.message : 'Operation failed');
    }
  };

  const actSites = projects.find((p) => p.id === actProjectId)?.sites ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Central Warehouse & Site-Wise Inventory</h1>
        <p className="text-sm text-slate-500">
          All stock balances derive from immutable StockMovements. Issuance, Consumption, Transfers, and Wastage are strictly separated.
        </p>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <div className="flex flex-wrap gap-2">
        {[
          ['balances', `Stock Balances (${balances.length})`],
          ['transfers', 'Stock Transfers (Central ↔ Site)'],
          ['consumption', 'Issuance / Consumption / Wastage'],
          ['movements', `Immutable Movement Ledger (${movements.length})`],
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

      {tab === 'balances' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2 font-bold text-slate-900">
            <Package className="h-4 w-4 text-amber-600" />
            Live Warehouse & Site Store Stock
          </div>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">Warehouse / Store</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Material</th>
                <th className="py-2 pr-3 text-right">Qty On Hand</th>
                <th className="py-2 pr-3 text-right">Avg Cost</th>
                <th className="py-2 text-right">Valuation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {balances.map((b) => (
                <tr key={b.id}>
                  <td className="py-2 pr-3 font-semibold">{b.warehouse.name}</td>
                  <td className="py-2 pr-3">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold">{b.warehouse.type}</span>
                  </td>
                  <td className="py-2 pr-3">
                    <span className="font-mono text-xs text-slate-500">{b.material.sku}</span> {b.material.name}
                  </td>
                  <td className="py-2 pr-3 text-right font-bold">
                    {b.quantityOnHand} {b.material.uom}
                  </td>
                  <td className="py-2 pr-3 text-right">{formatINR(b.averageCost)}</td>
                  <td className="py-2 text-right font-semibold">
                    {formatINR(Number(b.quantityOnHand) * Number(b.averageCost))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'transfers' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runAction(async () => {
              await apiFetch('/inventory/transfers', {
                method: 'POST',
                body: JSON.stringify({
                  fromWarehouseId: fromWhId,
                  toWarehouseId: toWhId,
                  projectId: trfProjectId,
                  transferDate: today,
                  items: [{ materialId: trfMatId, quantity: Number(trfQty) }],
                }),
              });
              setMsg('Stock transfer completed with atomic TRANSFER_OUT and TRANSFER_IN movements.');
            });
          }}
          className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-5"
        >
          <select value={fromWhId} onChange={(e) => setFromWhId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                From: {w.name}
              </option>
            ))}
          </select>
          <select value={toWhId} onChange={(e) => setToWhId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                To: {w.name}
              </option>
            ))}
          </select>
          <select value={trfProjectId} onChange={(e) => setTrfProjectId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <select value={trfMatId} onChange={(e) => setTrfMatId(e.target.value)} className="w-2/3 rounded-lg border border-slate-300 px-2 py-2 text-sm">
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              required
              value={trfQty}
              onChange={(e) => setTrfQty(e.target.value)}
              className="w-1/3 rounded-lg border border-slate-300 px-2 py-2 text-sm"
            />
          </div>
          <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white">
            <ArrowRightLeft className="h-4 w-4" /> Transfer Stock
          </button>
        </form>
      )}

      {tab === 'consumption' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runAction(async () => {
              if (actMode === 'ISSUANCE') {
                await apiFetch('/inventory/issuance', {
                  method: 'POST',
                  body: JSON.stringify({
                    warehouseId: actWhId,
                    materialId: actMatId,
                    projectId: actProjectId,
                    siteId: actSiteId,
                    quantity: Number(actQty),
                    activityTag: actTag,
                  }),
                });
                setMsg('Material issued to work front (ISSUE_TO_WORK).');
              } else if (actMode === 'CONSUMPTION') {
                await apiFetch('/inventory/consumption', {
                  method: 'POST',
                  body: JSON.stringify({
                    warehouseId: actWhId,
                    materialId: actMatId,
                    projectId: actProjectId,
                    siteId: actSiteId,
                    quantity: Number(actQty),
                    activityTag: actTag,
                  }),
                });
                setMsg('Material consumption recorded and expensed to Project Costing journal.');
              } else {
                await apiFetch('/inventory/wastage-returns', {
                  method: 'POST',
                  body: JSON.stringify({
                    movementType: 'WASTAGE',
                    warehouseId: actWhId,
                    materialId: actMatId,
                    projectId: actProjectId,
                    siteId: actSiteId,
                    quantity: Number(actQty),
                    reason: actTag,
                  }),
                });
                setMsg('Material wastage recorded and expensed to Wastage Loss journal.');
              }
            });
          }}
          className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-4"
        >
          <select value={actMode} onChange={(e) => setActMode(e.target.value as any)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">
            <option value="CONSUMPTION">Material Consumption (Expenses to Project)</option>
            <option value="ISSUANCE">Material Issuance to Work Crew</option>
            <option value="WASTAGE">Material Wastage / Damage</option>
          </select>
          <select value={actWhId} onChange={(e) => setActWhId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                Store: {w.name}
              </option>
            ))}
          </select>
          <select
            value={actProjectId}
            onChange={(e) => {
              setActProjectId(e.target.value);
              const firstSite = projects.find((p) => p.id === e.target.value)?.sites[0]?.id ?? '';
              setActSiteId(firstSite);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code}
              </option>
            ))}
          </select>
          <select value={actSiteId} onChange={(e) => setActSiteId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
            {actSites.map((s: any) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
          <select value={actMatId} onChange={(e) => setActMatId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
            {materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.uom})
              </option>
            ))}
          </select>
          <input
            type="number"
            required
            placeholder="Quantity"
            value={actQty}
            onChange={(e) => setActQty(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Activity / Reason"
            value={actTag}
            onChange={(e) => setActTag(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950">
            <Flame className="h-4 w-4" /> Post Stock Action
          </button>
        </form>
      )}

      {tab === 'movements' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-bold text-slate-900">Immutable Stock Movement Ledger</h2>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">Move #</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Store</th>
                <th className="py-2 pr-3">Material</th>
                <th className="py-2 pr-3 text-right">Delta</th>
                <th className="py-2 pr-3 text-right">Value</th>
                <th className="py-2">Reason / Activity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="py-2 pr-3 font-mono font-bold">{m.movementNumber}</td>
                  <td className="py-2 pr-3">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold">{m.movementType}</span>
                  </td>
                  <td className="py-2 pr-3">{m.warehouse.name}</td>
                  <td className="py-2 pr-3">{m.material.name}</td>
                  <td className={`py-2 pr-3 text-right font-bold ${Number(m.quantityDelta) >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                    {Number(m.quantityDelta) >= 0 ? `+${m.quantityDelta}` : m.quantityDelta} {m.material.uom}
                  </td>
                  <td className="py-2 pr-3 text-right">{formatINR(m.totalCost)}</td>
                  <td className="py-2 text-slate-600">{m.activityTag || m.reason || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
