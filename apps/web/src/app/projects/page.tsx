'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { IndianRupee, Layers, MapPin, Pencil, Plus } from 'lucide-react';
import { apiFetch, formatINR } from '@/lib/api';
import { ProjectProgressBar } from '@/components/ProjectProgressBar';

interface SiteItem {
  id: string;
  code: string;
  name: string;
  city?: string | null;
  stateCode: string;
  warehouse?: { id: string; code: string; name: string } | null;
}

interface ProjectItem {
  id: string;
  code: string;
  name: string;
  industryType: string;
  status: string;
  progressPercent?: number;
  customerId?: string | null;
  customer?: { id: string; code: string; name: string } | null;
  clientName?: string | null;
  contractValue: string;
  budgetAmount: string;
  sites: SiteItem[];
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [customers, setCustomers] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // Create Project form
  const [pCode, setPCode] = useState('');
  const [pName, setPName] = useState('');
  const [pIndustry, setPIndustry] = useState('RESIDENTIAL');
  const [pCustomerId, setPCustomerId] = useState('');
  const [pClient, setPClient] = useState('');
  const [pContract, setPContract] = useState('');
  const [pBudget, setPBudget] = useState('');

  // Create Site form
  const [sProjectId, setSProjectId] = useState('');
  const [sCode, setSCode] = useState('');
  const [sName, setSName] = useState('');
  const [sCity, setSCity] = useState('');
  const [sStateCode, setSStateCode] = useState('27');

  // Edit Project / Site state
  const [editProjectId, setEditProjectId] = useState<string | null>(null);
  const [epName, setEpName] = useState('');
  const [epIndustry, setEpIndustry] = useState('RESIDENTIAL');
  const [epStatus, setEpStatus] = useState('ACTIVE');
  const [epCustomerId, setEpCustomerId] = useState('');
  const [epClient, setEpClient] = useState('');
  const [epContract, setEpContract] = useState('0');
  const [epBudget, setEpBudget] = useState('0');
  const [epBusy, setEpBusy] = useState(false);

  const [editSiteId, setEditSiteId] = useState<string | null>(null);
  const [esName, setEsName] = useState('');
  const [esCity, setEsCity] = useState('');
  const [esBusy, setEsBusy] = useState(false);

  const load = async () => {
    try {
      const [data, custs] = await Promise.all([
        apiFetch<ProjectItem[]>('/projects'),
        apiFetch<Array<{ id: string; code: string; name: string }>>('/customers').catch(() => []),
      ]);
      setProjects(data);
      setCustomers(custs);
      if (data.length > 0 && !sProjectId) {
        setSProjectId(data[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load projects');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      const created = await apiFetch<ProjectItem>('/projects', {
        method: 'POST',
        body: JSON.stringify({
          code: pCode,
          name: pName,
          industryType: pIndustry,
          customerId: pCustomerId || undefined,
          clientName: pClient || undefined,
          contractValue: Number(pContract || 0),
          budgetAmount: Number(pBudget || 0),
        }),
      });
      setPCode('');
      setPName('');
      setPCustomerId('');
      setPClient('');
      setSProjectId(created.id);
      setMsg(`Project ${created.code} created.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project');
    }
  };

  const handleCreateSite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      const site = await apiFetch<SiteItem>('/sites', {
        method: 'POST',
        body: JSON.stringify({
          projectId: sProjectId,
          code: sCode,
          name: sName,
          city: sCity || undefined,
          stateCode: sStateCode,
        }),
      });
      setSCode('');
      setSName('');
      setSCity('');
      setMsg(`Site ${site.code} created with Site Store ${site.warehouse?.code}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create site');
    }
  };

  const handleSaveProjectEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editProjectId) return;
    setError(null);
    setMsg(null);
    setEpBusy(true);
    try {
      const updated = await apiFetch<ProjectItem>(`/projects/${editProjectId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: epName.trim(),
          industryType: epIndustry,
          status: epStatus,
          customerId: epCustomerId || undefined,
          clientName: epClient.trim() || undefined,
          contractValue: Number(epContract || 0),
          budgetAmount: Number(epBudget || 0),
        }),
      });
      setEditProjectId(null);
      setMsg(`Updated project ${updated.code} — ${updated.name}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update project');
    } finally {
      setEpBusy(false);
    }
  };

  const handleSaveSiteEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSiteId) return;
    setError(null);
    setMsg(null);
    setEsBusy(true);
    try {
      const updated = await apiFetch<SiteItem>(`/sites/${editSiteId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: esName.trim(),
          city: esCity.trim() || undefined,
        }),
      });
      setEditSiteId(null);
      setMsg(`Updated site ${updated.code} — ${updated.name}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update site');
    } finally {
      setEsBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Projects & Construction Sites</h1>
        <p className="text-sm text-slate-500">
          Every project transaction and site store inventory ledger links strictly to these records.
        </p>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleCreateProject} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Layers className="h-4 w-4 text-amber-600" />
            New Construction Project
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              placeholder="Project Code (e.g. PRJ-SKY)"
              value={pCode}
              onChange={(e) => setPCode(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
            />
            <select
              value={pIndustry}
              onChange={(e) => setPIndustry(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="RESIDENTIAL">Residential</option>
              <option value="COMMERCIAL">Commercial</option>
              <option value="CIVIL">Civil</option>
              <option value="INFRASTRUCTURE">Infrastructure</option>
              <option value="INTERIOR">Interior</option>
            </select>
          </div>
          <input
            required
            placeholder="Project Name (e.g. Skyline Residency Phase 1)"
            value={pName}
            onChange={(e) => setPName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Select Customer (From Customers Registry)
              </label>
              <select
                value={pCustomerId}
                onChange={(e) => {
                  setPCustomerId(e.target.value);
                  const found = customers.find((c) => c.id === e.target.value);
                  if (found) setPClient(found.name);
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">-- Select Saved Customer (Optional) --</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Client Name
              </label>
              <input
                placeholder="e.g. Skyline Estates"
                value={pClient}
                onChange={(e) => setPClient(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Contract Value (₹ INR)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-2 text-sm font-semibold text-slate-500">
                  ₹
                </span>
                <input
                  type="number"
                  min="0"
                  placeholder="0.00"
                  value={pContract}
                  onChange={(e) => setPContract(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 py-2 pl-7 pr-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Budget (₹ INR)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-2 text-sm font-semibold text-slate-500">
                  ₹
                </span>
                <input
                  type="number"
                  min="0"
                  placeholder="0.00"
                  value={pBudget}
                  onChange={(e) => setPBudget(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 py-2 pl-7 pr-3 text-sm"
                />
              </div>
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" /> Create Project
          </button>
        </form>

        <form onSubmit={handleCreateSite} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <MapPin className="h-4 w-4 text-amber-600" />
            Add Site (Auto-provisions Site Store Warehouse)
          </div>
          <select
            required
            value={sProjectId}
            onChange={(e) => setSProjectId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">Select Project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              placeholder="Site Code (e.g. SITE-A1)"
              value={sCode}
              onChange={(e) => setSCode(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
            />
            <input
              required
              placeholder="Site Name (e.g. Tower A Foundation)"
              value={sName}
              onChange={(e) => setSName(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <input
            placeholder="City"
            value={sCity}
            onChange={(e) => setSCity(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={!sProjectId}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Create Site & Site Store
          </button>
        </form>
      </div>

      <div className="space-y-4">
        {projects.map((project) => (
          <div key={project.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-semibold text-white">
                    {project.code}
                  </span>
                  <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                    {project.industryType}
                  </span>
                  <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                    {project.status}
                  </span>
                </div>
                <h3 className="mt-1.5 text-lg font-bold text-slate-900">{project.name}</h3>
                {(project.customer?.name || project.clientName) && (
                  <div className="text-xs text-slate-500">Client: {project.customer?.name || project.clientName}</div>
                )}
              </div>
              <div className="text-right text-sm">
                <div className="text-xs text-slate-500">Contract Value</div>
                <div className="font-bold text-slate-900">{formatINR(project.contractValue)}</div>
                <div className="text-xs text-slate-500">Budget: {formatINR(project.budgetAmount)}</div>
                <div className="mt-2 flex flex-wrap justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (editProjectId === project.id) {
                        setEditProjectId(null);
                      } else {
                        setEditProjectId(project.id);
                        setEpName(project.name);
                        setEpIndustry(project.industryType || 'RESIDENTIAL');
                        setEpStatus(project.status || 'ACTIVE');
                        setEpCustomerId(project.customerId || project.customer?.id || '');
                        setEpClient(project.customer?.name || project.clientName || '');
                        setEpContract(String(project.contractValue ?? 0));
                        setEpBudget(String(project.budgetAmount ?? 0));
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit Project
                  </button>
                  <Link
                    href={`/site-financials/${project.id}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <IndianRupee className="h-3.5 w-3.5 text-amber-400" /> Site Financials &amp; Receipts
                  </Link>
                </div>
              </div>
            </div>

            {editProjectId === project.id && (
              <form
                onSubmit={handleSaveProjectEdit}
                className="mt-3 rounded-xl border border-amber-300 bg-amber-50/60 p-4 space-y-3"
              >
                <div className="text-xs font-bold uppercase text-amber-950">
                  Edit Project {project.code}
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">Project Name *</label>
                    <input
                      required
                      value={epName}
                      onChange={(e) => setEpName(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">Industry Type</label>
                    <select
                      value={epIndustry}
                      onChange={(e) => setEpIndustry(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    >
                      <option value="RESIDENTIAL">Residential</option>
                      <option value="COMMERCIAL">Commercial</option>
                      <option value="CIVIL">Civil</option>
                      <option value="INFRASTRUCTURE">Infrastructure</option>
                      <option value="INTERIOR">Interior</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">Status</label>
                    <select
                      value={epStatus}
                      onChange={(e) => setEpStatus(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    >
                      <option value="PLANNING">Planning</option>
                      <option value="ACTIVE">Active</option>
                      <option value="ON_HOLD">On Hold</option>
                      <option value="COMPLETED">Completed</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">Customer</label>
                    <select
                      value={epCustomerId}
                      onChange={(e) => {
                        setEpCustomerId(e.target.value);
                        const found = customers.find((c) => c.id === e.target.value);
                        if (found) setEpClient(found.name);
                      }}
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    >
                      <option value="">-- Select Saved Customer --</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">Client Name</label>
                    <input
                      value={epClient}
                      onChange={(e) => setEpClient(e.target.value)}
                      placeholder="Client Name"
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">Contract Value (₹ INR)</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={epContract}
                      onChange={(e) => setEpContract(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">Budget (₹ INR)</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={epBudget}
                      onChange={(e) => setEpBudget(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-bold"
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={epBusy}
                    className="rounded-lg bg-slate-950 px-4 py-1.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {epBusy ? 'Saving...' : 'Save Changes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditProjectId(null)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="mt-3 border-t border-slate-100 pt-3">
              <ProjectProgressBar
                projectId={project.id}
                progressPercent={project.progressPercent}
                status={project.status}
                onUpdated={(nextProg, nextStat) => {
                  setMsg(
                    nextProg >= 100
                      ? `${project.code} reached 100% — marked COMPLETED.`
                      : `Updated ${project.code} progress to ${nextProg}% (${nextStat}).`,
                  );
                  load();
                }}
              />
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Sites ({project.sites.length})
              </div>
              {project.sites.length === 0 ? (
                <div className="text-xs text-slate-400">No sites added to this project yet.</div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {project.sites.map((site) => (
                    <div key={site.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                      <div className="font-mono font-bold text-slate-900">{site.code}</div>
                      <div className="font-medium text-slate-800">{site.name}</div>
                      <div className="mt-1 text-slate-500">
                        {site.city || 'Location N/A'}
                      </div>
                      {site.warehouse && (
                        <div className="mt-1 inline-block rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[11px] text-blue-700">
                          Store: {site.warehouse.code}
                        </div>
                      )}
                      <div className="mt-2 pt-2 border-t border-slate-200 flex flex-wrap gap-2">
                        <Link
                          href={`/sites/${site.id}/materials`}
                          className="inline-flex items-center gap-1 rounded bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                        >
                          Materials Tab
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            if (editSiteId === site.id) {
                              setEditSiteId(null);
                            } else {
                              setEditSiteId(site.id);
                              setEsName(site.name);
                              setEsCity(site.city || '');
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="h-3 w-3" /> Edit Site
                        </button>
                      </div>
                      {editSiteId === site.id && (
                        <form onSubmit={handleSaveSiteEdit} className="mt-2 space-y-1.5 border-t border-slate-200 pt-2">
                          <input
                            required
                            value={esName}
                            onChange={(e) => setEsName(e.target.value)}
                            placeholder="Site Name"
                            className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                          />
                          <input
                            value={esCity}
                            onChange={(e) => setEsCity(e.target.value)}
                            placeholder="City"
                            className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          />
                          <div className="flex gap-1.5">
                            <button
                              type="submit"
                              disabled={esBusy}
                              className="rounded bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-white"
                            >
                              {esBusy ? 'Saving...' : 'Save'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditSiteId(null)}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
