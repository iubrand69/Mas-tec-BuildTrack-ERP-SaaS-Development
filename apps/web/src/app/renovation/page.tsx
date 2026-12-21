'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FileText, Hammer, IndianRupee, Plus } from 'lucide-react';
import { apiFetch, formatINR, STANDARD_UNITS } from '@/lib/api';

export default function RenovationPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  // New Renovation Project form
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [contractValue, setContractValue] = useState('');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [siteAddress, setSiteAddress] = useState('');

  // Add Scope Item form
  const [scopeProjectId, setScopeProjectId] = useState('');
  const [areaZone, setAreaZone] = useState('Living Room & Kitchen');
  const [workCategory, setWorkCategory] = useState('INTERIOR');
  const [description, setDescription] = useState('');
  const [uom, setUom] = useState('SQFT');
  const [estQty, setEstQty] = useState('');
  const [estRate, setEstRate] = useState('');

  const load = async () => {
    try {
      const [prjs, custs] = await Promise.all([
        apiFetch<any[]>('/renovation/projects'),
        apiFetch<any[]>('/customers'),
      ]);
      setProjects(prjs);
      setCustomers(custs);
      if (custs.length > 0 && !customerId) setCustomerId(custs[0].id);
      if (prjs.length > 0 && !scopeProjectId) setScopeProjectId(prjs[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load renovation projects');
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Renovation Project Management</h1>
        <p className="text-sm text-slate-500">
          Connected directly to Projects, Sites/Stores, Procurement, Material Consumption, Labour Wages, and GST Accounting.
        </p>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runAction(async () => {
              const created = await apiFetch<any>('/renovation/projects', {
                method: 'POST',
                body: JSON.stringify({
                  code,
                  name,
                  customerId,
                  contractValue: Number(contractValue || 0),
                  budgetAmount: Number(budgetAmount || 0),
                  siteAddress: siteAddress || undefined,
                }),
              });
              setCode('');
              setName('');
              setContractValue('');
              setBudgetAmount('');
              setSiteAddress('');
              setScopeProjectId(created.id);
              setMsg(`Renovation project ${created.code} & Site Store created.`);
            });
          }}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Hammer className="h-4 w-4 text-amber-600" />
            New Renovation Project
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              placeholder="Project Code (e.g. REN-01)"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
            />
            <select
              required
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select Customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>
          <input
            required
            placeholder="Renovation Title (e.g. Villa 14 Full Kitchen & Bath Remodel)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Contract Value (₹ INR)</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-2 text-sm font-semibold text-slate-500">₹</span>
                <input
                  type="number"
                  min="0"
                  placeholder="0.00"
                  value={contractValue}
                  onChange={(e) => setContractValue(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 py-2 pl-7 pr-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Budget (₹ INR)</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-2 text-sm font-semibold text-slate-500">₹</span>
                <input
                  type="number"
                  min="0"
                  placeholder="0.00"
                  value={budgetAmount}
                  onChange={(e) => setBudgetAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 py-2 pl-7 pr-3 text-sm"
                />
              </div>
            </div>
          </div>
          <input
            placeholder="Renovation Site Address"
            value={siteAddress}
            onChange={(e) => setSiteAddress(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={!customerId}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Create Renovation Project
          </button>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runAction(async () => {
              await apiFetch(`/renovation/projects/${scopeProjectId}/scopes`, {
                method: 'POST',
                body: JSON.stringify({
                  areaZone,
                  workCategory,
                  description,
                  uom,
                  estimatedQty: Number(estQty),
                  estimatedRate: Number(estRate),
                }),
              });
              setDescription('');
              setMsg('Renovation BOQ / scope item added.');
            });
          }}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="font-bold text-slate-900">Add Renovation Scope / BOQ Line</div>
          <select
            required
            value={scopeProjectId}
            onChange={(e) => setScopeProjectId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">Select Renovation Project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              placeholder="Area / Zone (e.g. Master Bath)"
              value={areaZone}
              onChange={(e) => setAreaZone(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={workCategory}
              onChange={(e) => setWorkCategory(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="DEMOLITION">Demolition</option>
              <option value="CIVIL">Civil & Masonry</option>
              <option value="PLUMBING">Plumbing & Sanitary</option>
              <option value="ELECTRICAL">Electrical</option>
              <option value="FLOORING">Flooring & Tiling</option>
              <option value="PAINTING">Painting & Waterproofing</option>
              <option value="INTERIOR">Carpentry & Modular</option>
            </select>
          </div>
          <input
            required
            placeholder="Work Description (e.g. Italian Marble Flooring & Grouting)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Unit (Feet / Meter / etc.)
              </label>
              <select
                required
                value={uom}
                onChange={(e) => setUom(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {STANDARD_UNITS.map((u) => (
                  <option key={u.code} value={u.code}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Estimated Qty
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="e.g. 100"
                value={estQty}
                onChange={(e) => setEstQty(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Rate / Unit (₹ INR)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-2 text-sm font-semibold text-slate-500">
                  ₹
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  placeholder="0.00"
                  value={estRate}
                  onChange={(e) => setEstRate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 py-2 pl-7 pr-3 text-sm"
                />
              </div>
            </div>
          </div>
          <button
            type="submit"
            disabled={!scopeProjectId}
            className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
          >
            Add Scope Item
          </button>
        </form>
      </div>

      <div className="space-y-4">
        {projects.map((p) => (
          <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-semibold text-white">{p.code}</span>
                  <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">RENOVATION</span>
                  <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">{p.status}</span>
                </div>
                <h3 className="mt-1.5 text-lg font-bold text-slate-900">{p.name}</h3>
                <div className="text-xs text-slate-500">
                  Customer: {p.customer?.name || p.clientName || '—'} • Site Store: {p.sites?.[0]?.warehouse?.code || 'N/A'}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div className="rounded-lg bg-slate-50 px-3 py-2">
                  <div className="text-slate-500">BOQ Est. / Contract</div>
                  <div className="font-bold text-slate-900">
                    {formatINR(p.costSummary?.estimatedScopeTotal)} / {formatINR(p.contractValue)}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 px-3 py-2">
                  <div className="text-slate-500">Actual Cost (Mat + Lab)</div>
                  <div className="font-bold text-slate-900">
                    {formatINR(p.costSummary?.actualTotalCost)} ({formatINR(p.costSummary?.actualMaterialCost)} + {formatINR(p.costSummary?.actualLabourCost)})
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 px-3 py-2">
                  <div className="text-slate-500">Billed / Collected</div>
                  <div className="font-bold text-emerald-700">
                    {formatINR(p.costSummary?.billedAmount)} / {formatINR(p.costSummary?.collectedAmount)}
                  </div>
                </div>
                <Link
                  href={`/site-financials/${p.id}`}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-3 py-2 font-semibold text-white hover:bg-slate-800"
                >
                  <IndianRupee className="h-3.5 w-3.5 text-amber-400" /> Financial Dashboard
                </Link>
                {p.sites?.[0]?.id && (
                  <Link
                    href={`/sites/${p.sites[0].id}/materials`}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-2 font-bold text-slate-950 hover:bg-amber-400"
                  >
                    Materials Tab
                  </Link>
                )}
                {Number(p.contractValue) > 0 && (
                  <button
                    onClick={() =>
                      runAction(async () => {
                        await apiFetch(`/renovation/projects/${p.id}/invoice`, {
                          method: 'POST',
                          body: JSON.stringify({
                            amount: Number(p.costSummary?.estimatedScopeTotal || p.contractValue),
                            gstRate: 18,
                            invoiceDate: today,
                          }),
                        });
                        setMsg(`Renovation invoice generated & posted to accounting for ${p.code}.`);
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-3 py-2 font-semibold text-white hover:bg-slate-800"
                  >
                    <FileText className="h-3.5 w-3.5" /> Bill Customer
                  </button>
                )}
              </div>
            </div>

            {p.renovationScopes.length > 0 && (
              <table className="mt-3 w-full text-left text-xs">
                <thead className="text-slate-500">
                  <tr>
                    <th className="py-1 pr-3">Zone</th>
                    <th className="py-1 pr-3">Category</th>
                    <th className="py-1 pr-3">Description</th>
                    <th className="py-1 pr-3 text-right">Estimate</th>
                    <th className="py-1 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {p.renovationScopes.map((s: any) => (
                    <tr key={s.id}>
                      <td className="py-2 pr-3 font-semibold">{s.areaZone}</td>
                      <td className="py-2 pr-3">{s.workCategory}</td>
                      <td className="py-2 pr-3">{s.description}</td>
                      <td className="py-2 pr-3 text-right font-semibold">
                        {s.estimatedQty} {s.uom} = {formatINR(s.estimatedAmount)}
                      </td>
                      <td className="py-2 text-right">
                        <select
                          value={s.status}
                          onChange={(e) =>
                            runAction(async () => {
                              await apiFetch(`/renovation/scopes/${s.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ status: e.target.value }),
                              });
                            })
                          }
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold"
                        >
                          <option value="PLANNED">PLANNED</option>
                          <option value="IN_PROGRESS">IN_PROGRESS</option>
                          <option value="COMPLETED">COMPLETED</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
