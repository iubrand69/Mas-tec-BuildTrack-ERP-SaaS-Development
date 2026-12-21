'use client';

import React, { useEffect, useState } from 'react';
import { CalendarClock, FileText, Plus, Printer, ShieldCheck } from 'lucide-react';
import { DocumentType } from '@buildtrack/shared';
import { apiFetch, formatDate, formatINR } from '@/lib/api';
import { DocumentPrintModal, DocumentRequestParams } from '@/components/DocumentPrintModal';

export default function MaintenancePage() {
  const [tab, setTab] = useState<'amc' | 'pm' | 'warranty'>('amc');
  const [amcs, setAmcs] = useState<any[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [warranties, setWarranties] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [technicians, setTechnicians] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [previewParams, setPreviewParams] = useState<DocumentRequestParams | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const nextYear = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);

  // AMC form
  const [amcCustomerId, setAmcCustomerId] = useState('');
  const [amcTitle, setAmcTitle] = useState('');
  const [amcStart, setAmcStart] = useState(today);
  const [amcEnd, setAmcEnd] = useState(nextYear);
  const [amcValue, setAmcValue] = useState('');
  const [amcVisits, setAmcVisits] = useState('4');
  const [amcGst, setAmcGst] = useState('18');
  const [amcGstMap, setAmcGstMap] = useState<Record<string, string>>({});

  // Preventive form
  const [pmCustomerId, setPmCustomerId] = useState('');
  const [pmAmcId, setPmAmcId] = useState('');
  const [pmTechId, setPmTechId] = useState('');
  const [pmTitle, setPmTitle] = useState('');
  const [pmAsset, setPmAsset] = useState('');
  const [pmFreq, setPmFreq] = useState('90');
  const [pmNextDue, setPmNextDue] = useState(today);

  // Warranty form
  const [wCustomerId, setWCustomerId] = useState('');
  const [wProjectId, setWProjectId] = useState('');
  const [wDesc, setWDesc] = useState('');
  const [wType, setWType] = useState('WORKMANSHIP');
  const [wStart, setWStart] = useState(today);
  const [wEnd, setWEnd] = useState(nextYear);

  const load = async () => {
    try {
      const [a, pm, w, cust, tech, prj] = await Promise.all([
        apiFetch<any[]>('/services/amcs'),
        apiFetch<any[]>('/services/preventive-schedules'),
        apiFetch<any[]>('/services/warranties'),
        apiFetch<any[]>('/customers'),
        apiFetch<any[]>('/services/technicians'),
        apiFetch<any[]>('/projects'),
      ]);
      setAmcs(a);
      setSchedules(pm);
      setWarranties(w);
      setCustomers(cust);
      setTechnicians(tech);
      setProjects(prj);

      if (cust.length > 0 && !amcCustomerId) {
        setAmcCustomerId(cust[0].id);
        setPmCustomerId(cust[0].id);
        setWCustomerId(cust[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load maintenance modules');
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AMC, Preventive Maintenance & Warranties</h1>
        <p className="text-sm text-slate-500">
          Manage recurring AMCs with GST billing, auto-generate preventive service jobs, and track workmanship & material warranties.
        </p>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <div className="flex flex-wrap gap-2">
        {[
          ['amc', `Annual Maintenance Contracts (${amcs.length})`],
          ['pm', `Preventive Schedules (${schedules.length})`],
          ['warranty', `Warranty Tracking (${warranties.length})`],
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

      {tab === 'amc' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await apiFetch('/services/amcs', {
                  method: 'POST',
                  body: JSON.stringify({
                    customerId: amcCustomerId,
                    title: amcTitle,
                    startDate: amcStart,
                    endDate: amcEnd,
                    contractValue: Number(amcValue),
                    gstRate: Number(amcGst),
                    includedVisits: Number(amcVisits),
                  }),
                });
                setAmcTitle('');
                setAmcValue('');
                setMsg('AMC Contract created.');
              });
            }}
            className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-3"
          >
            <select required value={amcCustomerId} onChange={(e) => setAmcCustomerId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select Customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
              ))}
            </select>
            <input
              required
              placeholder="AMC Title (e.g. Society Electrical & Plumbing AMC)"
              value={amcTitle}
              onChange={(e) => setAmcTitle(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
            />
            <input type="date" required value={amcStart} onChange={(e) => setAmcStart(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="date" required value={amcEnd} onChange={(e) => setAmcEnd(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="flex gap-2">
              <div className="relative w-2/3">
                <span className="pointer-events-none absolute left-3 top-2 text-sm font-semibold text-slate-500">₹</span>
                <input
                  type="number"
                  required
                  placeholder="Contract Value (INR)"
                  value={amcValue}
                  onChange={(e) => setAmcValue(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 py-2 pl-7 pr-3 text-sm"
                />
              </div>
              <input
                type="number"
                required
                placeholder="Visits"
                value={amcVisits}
                onChange={(e) => setAmcVisits(e.target.value)}
                className="w-1/4 rounded-lg border border-slate-300 px-2 py-2 text-sm"
              />
              <select
                value={amcGst}
                onChange={(e) => setAmcGst(e.target.value)}
                className="w-1/3 rounded-lg border border-slate-300 px-2 py-2 text-sm font-semibold"
              >
                <option value="0">No GST (0%)</option>
                <option value="5">GST 5%</option>
                <option value="12">GST 12%</option>
                <option value="18">GST 18%</option>
                <option value="28">GST 28%</option>
              </select>
            </div>
            <button type="submit" disabled={!amcCustomerId} className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white">
              <Plus className="h-4 w-4" /> Create AMC Contract
            </button>
          </form>

          <div className="space-y-3">
            {amcs.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold">{a.contractNumber}</span>
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">{a.status}</span>
                  </div>
                  <div className="mt-1 font-semibold">{a.title}</div>
                  <div className="text-xs text-slate-500">
                    Customer: {a.customer.name} • {formatDate(a.startDate)} to {formatDate(a.endDate)} • Visits Used: {a.usedVisits} / {a.includedVisits}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Contract Value</div>
                    <div className="font-bold text-slate-900">{formatINR(a.contractValue)}</div>
                  </div>
                  <button
                    onClick={() =>
                      setPreviewParams({
                        documentType: DocumentType.AMC_SERVICE_REPORT,
                        amcId: a.id,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5" /> AMC Report
                  </button>
                  <select
                    aria-label={`GST option for ${a.contractNumber}`}
                    value={amcGstMap[a.id] ?? String(Number(a.gstRate ?? 18))}
                    onChange={(e) =>
                      setAmcGstMap((prev) => ({ ...prev, [a.id]: e.target.value }))
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold"
                  >
                    <option value="0">No GST (0%)</option>
                    <option value="5">GST 5%</option>
                    <option value="12">GST 12%</option>
                    <option value="18">GST 18%</option>
                    <option value="28">GST 28%</option>
                  </select>
                  <button
                    onClick={() => {
                      const chosenGst = Number(amcGstMap[a.id] ?? a.gstRate ?? 18);
                      runAction(async () => {
                        await apiFetch(`/services/amcs/${a.id}/invoice`, {
                          method: 'POST',
                          body: JSON.stringify({ invoiceDate: today, gstRate: chosenGst }),
                        });
                        setMsg(
                          `AMC Invoice (${chosenGst === 0 ? 'Without GST' : `${chosenGst}% GST`}) posted for ${a.contractNumber}.`,
                        );
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                  >
                    <FileText className="h-3.5 w-3.5" /> Raise AMC Invoice
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'pm' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await apiFetch('/services/preventive-schedules', {
                  method: 'POST',
                  body: JSON.stringify({
                    customerId: pmCustomerId,
                    amcContractId: pmAmcId || undefined,
                    assignedTechnicianId: pmTechId || undefined,
                    title: pmTitle,
                    assetOrArea: pmAsset,
                    frequencyDays: Number(pmFreq),
                    nextDueDate: pmNextDue,
                  }),
                });
                setPmTitle('');
                setPmAsset('');
                setMsg('Preventive maintenance schedule created.');
              });
            }}
            className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-4"
          >
            <select required value={pmCustomerId} onChange={(e) => setPmCustomerId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select value={pmAmcId} onChange={(e) => setPmAmcId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Standalone PM (or link AMC)</option>
              {amcs.filter((a) => a.customerId === pmCustomerId).map((a) => (
                <option key={a.id} value={a.id}>{a.contractNumber}</option>
              ))}
            </select>
            <select value={pmTechId} onChange={(e) => setPmTechId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Default Technician (Optional)</option>
              {technicians.map((t) => (
                <option key={t.id} value={t.id}>{t.fullName}</option>
              ))}
            </select>
            <input type="date" required value={pmNextDue} onChange={(e) => setPmNextDue(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input required placeholder="Schedule Title (Quarterly HVAC Check)" value={pmTitle} onChange={(e) => setPmTitle(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2" />
            <input required placeholder="Asset / Area (Chiller Plant / Wing A)" value={pmAsset} onChange={(e) => setPmAsset(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="flex gap-2">
              <input type="number" required placeholder="Days" value={pmFreq} onChange={(e) => setPmFreq(e.target.value)} className="w-1/3 rounded-lg border border-slate-300 px-2 py-2 text-sm" />
              <button type="submit" className="w-2/3 rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white">
                Add PM Schedule
              </button>
            </div>
          </form>

          <div className="space-y-3">
            {schedules.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <CalendarClock className="h-4 w-4 text-amber-600" />
                    <span className="font-mono text-sm font-bold">{s.scheduleCode}</span>
                    <span className="text-xs text-slate-500">Every {s.frequencyDays} days</span>
                  </div>
                  <div className="mt-1 font-semibold">{s.title} — {s.assetOrArea}</div>
                  <div className="text-xs text-slate-500">
                    Customer: {s.customer.name} • Next Due: {formatDate(s.nextDueDate)} • Tech: {s.assignedTechnician?.fullName || 'Unassigned'}
                  </div>
                </div>
                <button
                  onClick={() =>
                    runAction(async () => {
                      const job = await apiFetch<any>(`/services/preventive-schedules/${s.id}/generate-job`, {
                        method: 'POST',
                      });
                      setMsg(`Generated Service Booking ${job.bookingNumber} and advanced next due date.`);
                    })
                  }
                  className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Generate Service Job
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'warranty' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await apiFetch('/services/warranties', {
                  method: 'POST',
                  body: JSON.stringify({
                    customerId: wCustomerId,
                    projectId: wProjectId || undefined,
                    itemOrWorkDescription: wDesc,
                    warrantyType: wType,
                    startDate: wStart,
                    endDate: wEnd,
                  }),
                });
                setWDesc('');
                setMsg('Warranty record registered.');
              });
            }}
            className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-3"
          >
            <select required value={wCustomerId} onChange={(e) => setWCustomerId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select value={wProjectId} onChange={(e) => setWProjectId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Link Project (Optional)</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
              ))}
            </select>
            <select value={wType} onChange={(e) => setWType(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="WORKMANSHIP">Workmanship</option>
              <option value="EQUIPMENT">Equipment</option>
              <option value="MATERIAL">Material</option>
            </select>
            <input required placeholder="Covered Work / Equipment Description" value={wDesc} onChange={(e) => setWDesc(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2" />
            <div className="flex gap-2">
              <input type="date" required value={wStart} onChange={(e) => setWStart(e.target.value)} className="w-1/2 rounded-lg border border-slate-300 px-2 py-2 text-sm" />
              <input type="date" required value={wEnd} onChange={(e) => setWEnd(e.target.value)} className="w-1/2 rounded-lg border border-slate-300 px-2 py-2 text-sm" />
            </div>
            <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white">
              <ShieldCheck className="h-4 w-4" /> Issue Warranty
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Warranty #</th>
                  <th className="py-2 pr-3">Customer</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Covered Scope</th>
                  <th className="py-2 pr-3">Validity</th>
                  <th className="py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {warranties.map((w) => (
                  <tr key={w.id}>
                    <td className="py-2.5 pr-3 font-mono text-xs font-bold">{w.warrantyNumber}</td>
                    <td className="py-2.5 pr-3">{w.customer.name}</td>
                    <td className="py-2.5 pr-3 text-xs">{w.warrantyType}</td>
                    <td className="py-2.5 pr-3">{w.itemOrWorkDescription}</td>
                    <td className="py-2.5 pr-3 text-xs">{formatDate(w.startDate)} → {formatDate(w.endDate)}</td>
                    <td className="py-2.5 text-right">
                      <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">{w.status}</span>
                      <button
                        onClick={() =>
                          setPreviewParams({
                            documentType: DocumentType.WARRANTY_CERTIFICATE,
                            warrantyId: w.id,
                          })
                        }
                        className="ml-2 inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-0.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Printer className="h-3 w-3" /> Certificate
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {previewParams && (
        <DocumentPrintModal
          params={previewParams}
          onClose={() => setPreviewParams(null)}
        />
      )}
    </div>
  );
}
