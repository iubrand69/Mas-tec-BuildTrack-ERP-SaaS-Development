'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, HardHat, IndianRupee, Plus } from 'lucide-react';
import { apiFetch, formatDate, formatINR, STANDARD_UNITS } from '@/lib/api';
import { ManpowerWeeklyReportView } from '@/components/ManpowerWeeklyReportView';

interface Project {
  id: string;
  code: string;
  name: string;
  sites: Array<{ id: string; code: string; name: string }>;
}

interface Contractor {
  id: string;
  code: string;
  name: string;
  tradeSpecialty?: string | null;
  _count?: { workers: number };
}

interface Worker {
  id: string;
  code: string;
  fullName: string;
  trade: string;
  wageModel: string;
  baseRate: string;
  overtimeHourlyRate: string;
  outstandingAdvance: number;
  contractor?: { name: string } | null;
}

interface Attendance {
  id: string;
  attendanceDate: string;
  status: string;
  regularHours: string;
  overtimeHours: string;
  labour: { code: string; fullName: string; wageModel: string };
  project: { code: string };
  site: { code: string; name: string };
}

interface Measurement {
  id: string;
  workDate: string;
  taskDescription: string;
  unit: string;
  quantity: string;
  ratePerUnit: string;
  totalAmount: string;
  labour: { code: string; fullName: string };
  site: { code: string };
}

interface WageRun {
  id: string;
  runNumber: string;
  periodStart: string;
  periodEnd: string;
  status: string;
  totalGross: string;
  totalDeductions: string;
  totalNet: string;
  project: { code: string; name: string };
  site: { code: string; name: string };
  items: Array<{
    id: string;
    labourId: string;
    wageModel: string;
    daysWorked: string;
    grossPay: string;
    advanceDeduction: string;
    netPayable: string;
    paidAmount: string;
    status: string;
    labour: { code: string; fullName: string };
  }>;
}

export default function LabourPage() {
  const [tab, setTab] = useState<'workers' | 'attendance' | 'measurements' | 'wages' | 'ledger' | 'weekly'>('workers');
  const [projects, setProjects] = useState<Project[]>([]);
  const [contractors, setContractors] = useState<Contractor[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [wageRuns, setWageRuns] = useState<WageRun[]>([]);
  const [ledgerData, setLedgerData] = useState<any>(null);
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const [projectId, setProjectId] = useState('');
  const [siteId, setSiteId] = useState('');

  // Contractor form
  const [cCode, setCCode] = useState('');
  const [cName, setCName] = useState('');
  const [cTrade, setCTrade] = useState('Masonry & Civil');

  // Worker form
  const [wCode, setWCode] = useState('');
  const [wName, setWName] = useState('');
  const [wTrade, setWTrade] = useState('MASON');
  const [wModel, setWModel] = useState('DAILY');
  const [wRate, setWRate] = useState('900');
  const [wOtRate, setWOtRate] = useState('150');
  const [wContractorId, setWContractorId] = useState('');

  // Attendance form
  const [aLabourId, setALabourId] = useState('');
  const [aDate, setADate] = useState(today);
  const [aStatus, setAStatus] = useState('PRESENT');
  const [aRegHours, setARegHours] = useState('8');
  const [aOtHours, setAOtHours] = useState('0');

  // Measurement form
  const [mLabourId, setMLabourId] = useState('');
  const [mDate, setMDate] = useState(today);
  const [mTask, setMTask] = useState('');
  const [mUnit, setMUnit] = useState('SQFT');
  const [mQty, setMQty] = useState('100');
  const [mRate, setMRate] = useState('45');

  // Wage Run form
  const [wrStart, setWrStart] = useState(today);
  const [wrEnd, setWrEnd] = useState(today);

  // Advance form
  const [advLabourId, setAdvLabourId] = useState('');
  const [advAmount, setAdvAmount] = useState('500');
  const [advMode, setAdvMode] = useState('CASH');

  const load = async () => {
    try {
      const [p, c, w, att, meas, wr] = await Promise.all([
        apiFetch<Project[]>('/projects'),
        apiFetch<Contractor[]>('/labour/contractors'),
        apiFetch<Worker[]>('/labour/workers'),
        apiFetch<Attendance[]>('/labour/attendance'),
        apiFetch<Measurement[]>('/labour/measurements'),
        apiFetch<WageRun[]>('/labour/wage-runs'),
      ]);
      setProjects(p);
      setContractors(c);
      setWorkers(w);
      setAttendance(att);
      setMeasurements(meas);
      setWageRuns(wr);

      if (p.length > 0 && !projectId) {
        setProjectId(p[0].id);
        if (p[0].sites.length > 0) setSiteId(p[0].sites[0].id);
      }
      if (w.length > 0) {
        if (!aLabourId) setALabourId(w[0].id);
        if (!mLabourId) setMLabourId(w[0].id);
        if (!advLabourId) setAdvLabourId(w[0].id);
        if (!selectedWorkerId) setSelectedWorkerId(w[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load labour data');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const currentSites = projects.find((p) => p.id === projectId)?.sites ?? [];

  const handleProjectChange = (pid: string) => {
    setProjectId(pid);
    const sites = projects.find((p) => p.id === pid)?.sites ?? [];
    setSiteId(sites[0]?.id ?? '');
  };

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

  const loadLedger = async (labourId: string) => {
    setSelectedWorkerId(labourId);
    if (!labourId) return;
    try {
      const data = await apiFetch(`/labour/workers/${labourId}/ledger`);
      setLedgerData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load ledger');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Labour, Attendance & Wage Payroll</h1>
          <p className="text-sm text-slate-500">
            Supports Daily, Hourly, Piece-Rate, and Monthly wages with duplicate prevention & double-entry ledger postings.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={projectId}
            onChange={(e) => handleProjectChange(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
          >
            <option value="">Select Project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>
          <select
            value={siteId}
            onChange={(e) => setSiteId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
          >
            <option value="">Select Site...</option>
            {currentSites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <div className="flex flex-wrap gap-2">
        {[
          ['workers', `Workers & Contractors (${workers.length})`],
          ['attendance', `Daily Attendance (${attendance.length})`],
          ['measurements', `Work Measurement (${measurements.length})`],
          ['wages', `Wage Runs & Payments (${wageRuns.length})`],
          ['ledger', 'Worker Ledger & Advances'],
          ['weekly', 'Weekly Manpower Report'],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => {
              setTab(k as any);
              if (k === 'ledger' && selectedWorkerId) loadLedger(selectedWorkerId);
            }}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === k ? 'bg-slate-950 text-white' : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'workers' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await apiFetch('/labour/workers', {
                    method: 'POST',
                    body: JSON.stringify({
                      code: wCode,
                      fullName: wName,
                      trade: wTrade,
                      wageModel: wModel,
                      baseRate: Number(wRate),
                      overtimeHourlyRate: Number(wOtRate || 0),
                      contractorId: wContractorId || undefined,
                    }),
                  });
                  setWCode('');
                  setWName('');
                  setMsg('Labour worker registered.');
                });
              }}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <HardHat className="h-4 w-4 text-amber-600" />
                Register Labour Worker
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Worker Code (e.g. LAB-001)"
                  value={wCode}
                  onChange={(e) => setWCode(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                />
                <input
                  required
                  placeholder="Full Name"
                  value={wName}
                  onChange={(e) => setWName(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={wTrade}
                  onChange={(e) => setWTrade(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="MASON">Mason</option>
                  <option value="HELPER">Helper</option>
                  <option value="CARPENTER">Carpenter</option>
                  <option value="BAR_BENDER">Bar Bender</option>
                  <option value="ELECTRICIAN">Electrician</option>
                  <option value="PLUMBER">Plumber</option>
                  <option value="FOREMAN">Foreman</option>
                </select>
                <select
                  value={wModel}
                  onChange={(e) => setWModel(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="DAILY">DAILY</option>
                  <option value="HOURLY">HOURLY</option>
                  <option value="PIECE_RATE">PIECE_RATE</option>
                  <option value="MONTHLY">MONTHLY</option>
                </select>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Base Rate (₹ INR)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-2 text-sm font-semibold text-slate-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      required
                      placeholder="0.00"
                      value={wRate}
                      onChange={(e) => setWRate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 py-2 pl-7 pr-3 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    OT Rate / Hr (₹ INR)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-2 text-sm font-semibold text-slate-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      placeholder="0.00"
                      value={wOtRate}
                      onChange={(e) => setWOtRate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 py-2 pl-7 pr-3 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Contractor
                  </label>
                  <select
                    value={wContractorId}
                    onChange={(e) => setWContractorId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">Direct Payroll</option>
                    {contractors.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" /> Add Worker
              </button>
            </form>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await apiFetch('/labour/contractors', {
                    method: 'POST',
                    body: JSON.stringify({
                      code: cCode,
                      name: cName,
                      tradeSpecialty: cTrade,
                    }),
                  });
                  setCCode('');
                  setCName('');
                  setMsg('Labour contractor registered.');
                });
              }}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="font-bold text-slate-900">Register Labour Contractor</div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Contractor Code (e.g. CON-01)"
                  value={cCode}
                  onChange={(e) => setCCode(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                />
                <input
                  required
                  placeholder="Contractor Name"
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <input
                placeholder="Trade Specialty"
                value={cTrade}
                onChange={(e) => setCTrade(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                Add Contractor
              </button>
            </form>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 font-bold text-slate-900">Registered Workforce</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Trade</th>
                    <th className="py-2 pr-3">Wage Model</th>
                    <th className="py-2 pr-3 text-right">Base Rate</th>
                    <th className="py-2 text-right">Open Advance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {workers.map((w) => (
                    <tr key={w.id}>
                      <td className="py-2 pr-3 font-mono text-xs font-bold">{w.code}</td>
                      <td className="py-2 pr-3 font-semibold text-slate-900">
                        {w.fullName}
                        {w.contractor && (
                          <span className="ml-2 text-xs font-normal text-slate-500">({w.contractor.name})</span>
                        )}
                      </td>
                      <td className="py-2 pr-3 text-xs">{w.trade}</td>
                      <td className="py-2 pr-3">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold">{w.wageModel}</span>
                      </td>
                      <td className="py-2 pr-3 text-right">{formatINR(w.baseRate)}</td>
                      <td className="py-2 text-right font-semibold text-amber-700">
                        {formatINR(w.outstandingAdvance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'attendance' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await apiFetch('/labour/attendance', {
                  method: 'POST',
                  body: JSON.stringify({
                    projectId,
                    siteId,
                    labourId: aLabourId,
                    attendanceDate: aDate,
                    status: aStatus,
                    regularHours: Number(aRegHours),
                    overtimeHours: Number(aOtHours || 0),
                  }),
                });
                setMsg('Attendance recorded (duplicate & cross-site checks passed).');
              });
            }}
            className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-6"
          >
            <select
              required
              value={aLabourId}
              onChange={(e) => setALabourId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
            >
              <option value="">Select Worker...</option>
              {workers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.code} — {w.fullName} ({w.wageModel})
                </option>
              ))}
            </select>
            <input
              type="date"
              required
              value={aDate}
              onChange={(e) => setADate(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={aStatus}
              onChange={(e) => setAStatus(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="PRESENT">PRESENT</option>
              <option value="HALF_DAY">HALF_DAY</option>
              <option value="OVERTIME">OVERTIME</option>
              <option value="ABSENT">ABSENT</option>
            </select>
            <input
              type="number"
              min="0"
              max="16"
              step="0.5"
              placeholder="OT Hrs (0-16)"
              title="Overtime hours worked (max 16 hrs/day — enter hours, not INR)"
              value={aOtHours}
              onChange={(e) => setAOtHours(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={!projectId || !siteId || !aLabourId}
              className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              Mark Attendance
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 font-bold text-slate-900">Attendance Log</h2>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Worker</th>
                  <th className="py-2 pr-3">Project / Site</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Reg / OT Hrs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendance.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 pr-3 font-mono text-xs">{formatDate(a.attendanceDate)}</td>
                    <td className="py-2 pr-3 font-semibold">{a.labour.fullName}</td>
                    <td className="py-2 pr-3 text-xs text-slate-600">
                      {a.project.code} / {a.site.code}
                    </td>
                    <td className="py-2 pr-3">
                      <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                        {a.status}
                      </span>
                    </td>
                    <td className="py-2 text-right text-xs">
                      {a.regularHours}h / {a.overtimeHours}h OT
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'measurements' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await apiFetch('/labour/measurements', {
                  method: 'POST',
                  body: JSON.stringify({
                    projectId,
                    siteId,
                    labourId: mLabourId,
                    workDate: mDate,
                    taskDescription: mTask,
                    unit: mUnit,
                    quantity: Number(mQty),
                    ratePerUnit: Number(mRate),
                  }),
                });
                setMTask('');
                setMsg('Piece-rate work measurement recorded.');
              });
            }}
            className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-6"
          >
            <select
              required
              value={mLabourId}
              onChange={(e) => setMLabourId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {workers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.fullName}
                </option>
              ))}
            </select>
            <input
              type="date"
              required
              value={mDate}
              onChange={(e) => setMDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Work Task (e.g. Brick Masonry Wall)"
              value={mTask}
              onChange={(e) => setMTask(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              required
              value={mUnit}
              onChange={(e) => setMUnit(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {STANDARD_UNITS.map((u) => (
                <option key={u.code} value={u.code}>
                  {u.label}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                type="number"
                step="0.01"
                required
                placeholder="Qty"
                value={mQty}
                onChange={(e) => setMQty(e.target.value)}
                className="w-1/2 rounded-lg border border-slate-300 px-2 py-2 text-sm"
              />
              <div className="relative w-1/2">
                <span className="pointer-events-none absolute left-2 top-2 text-sm font-semibold text-slate-500">₹</span>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="Rate INR"
                  value={mRate}
                  onChange={(e) => setMRate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 py-2 pl-6 pr-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={!projectId || !siteId || !mLabourId}
              className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Log Work Output
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Worker</th>
                  <th className="py-2 pr-3">Task</th>
                  <th className="py-2 pr-3 text-right">Output</th>
                  <th className="py-2 text-right">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {measurements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 pr-3 font-mono text-xs">{formatDate(m.workDate)}</td>
                    <td className="py-2 pr-3 font-semibold">{m.labour.fullName}</td>
                    <td className="py-2 pr-3 text-slate-700">{m.taskDescription}</td>
                    <td className="py-2 pr-3 text-right text-xs">
                      {m.quantity} {m.unit} @ {formatINR(m.ratePerUnit)}
                    </td>
                    <td className="py-2 text-right font-bold">{formatINR(m.totalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'wages' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await apiFetch('/labour/wage-runs/calculate', {
                  method: 'POST',
                  body: JSON.stringify({
                    projectId,
                    siteId,
                    periodStart: wrStart,
                    periodEnd: wrEnd,
                  }),
                });
                setMsg('Wage period calculated from verified attendance & measurements.');
              });
            }}
            className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Period Start</label>
              <input
                type="date"
                value={wrStart}
                onChange={(e) => setWrStart(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Period End</label>
              <input
                type="date"
                value={wrEnd}
                onChange={(e) => setWrEnd(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={!projectId || !siteId}
              className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              Calculate Wage Run
            </button>
          </form>

          {wageRuns.map((run) => (
            <div key={run.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold">{run.runNumber}</span>
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-semibold ${
                        run.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {run.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {run.project.code} / {run.site.name} • {formatDate(run.periodStart)} to {formatDate(run.periodEnd)}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right text-xs">
                    <div>Gross: {formatINR(run.totalGross)} | Deductions: {formatINR(run.totalDeductions)}</div>
                    <div className="text-sm font-bold text-slate-900">Net Payable: {formatINR(run.totalNet)}</div>
                  </div>
                  {run.status === 'DRAFT' && (
                    <button
                      onClick={() =>
                        runAction(async () => {
                          await apiFetch(`/labour/wage-runs/${run.id}/approve`, { method: 'POST' });
                          setMsg(`Wage run ${run.runNumber} approved and posted to accounting & labour ledger.`);
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Post
                    </button>
                  )}
                </div>
              </div>

              <table className="mt-3 w-full text-left text-xs">
                <thead className="text-slate-500">
                  <tr>
                    <th className="py-1">Worker</th>
                    <th className="py-1">Model</th>
                    <th className="py-1 text-right">Gross</th>
                    <th className="py-1 text-right">Adv Ded.</th>
                    <th className="py-1 text-right">Net Payable</th>
                    <th className="py-1 text-right">Paid</th>
                    <th className="py-1 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {run.items.map((item) => {
                    const remaining = Number(item.netPayable) - Number(item.paidAmount);
                    return (
                      <tr key={item.id}>
                        <td className="py-2 font-semibold">{item.labour.fullName}</td>
                        <td className="py-2">{item.wageModel}</td>
                        <td className="py-2 text-right">{formatINR(item.grossPay)}</td>
                        <td className="py-2 text-right text-amber-700">{formatINR(item.advanceDeduction)}</td>
                        <td className="py-2 text-right font-bold">{formatINR(item.netPayable)}</td>
                        <td className="py-2 text-right">{formatINR(item.paidAmount)}</td>
                        <td className="py-2 text-right">
                          {run.status === 'APPROVED' && remaining > 0 ? (
                            <div className="inline-flex gap-1">
                              <button
                                onClick={() =>
                                  runAction(async () => {
                                    await apiFetch('/labour/payments', {
                                      method: 'POST',
                                      body: JSON.stringify({
                                        wageSheetItemId: item.id,
                                        paymentDate: today,
                                        amount: Math.round((remaining / 2) * 100) / 100,
                                        paymentMode: 'BANK',
                                        idempotencyKey: `partial-${item.id}-${Date.now()}`,
                                      }),
                                    });
                                    setMsg(`Partial payment posted for ${item.labour.fullName}.`);
                                  })
                                }
                                className="rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold hover:bg-slate-50"
                              >
                                Pay 50%
                              </button>
                              <button
                                onClick={() =>
                                  runAction(async () => {
                                    await apiFetch('/labour/payments', {
                                      method: 'POST',
                                      body: JSON.stringify({
                                        wageSheetItemId: item.id,
                                        paymentDate: today,
                                        amount: remaining,
                                        paymentMode: 'BANK',
                                        idempotencyKey: `full-${item.id}-${Date.now()}`,
                                      }),
                                    });
                                    setMsg(`Full balance paid for ${item.labour.fullName}.`);
                                  })
                                }
                                className="rounded bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                              >
                                Pay Full
                              </button>
                            </div>
                          ) : (
                            <span className="font-semibold text-emerald-700">{item.status}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {tab === 'ledger' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await apiFetch('/labour/advances', {
                  method: 'POST',
                  body: JSON.stringify({
                    projectId,
                    siteId,
                    labourId: advLabourId,
                    advanceDate: today,
                    amount: Number(advAmount),
                    paymentMode: advMode,
                  }),
                });
                setMsg('Labour advance issued and posted to accounting & labour ledger.');
                await loadLedger(advLabourId);
              });
            }}
            className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="min-w-[200px] flex-1">
              <label className="mb-1 block text-xs font-semibold text-slate-600">Worker</label>
              <select
                value={advLabourId}
                onChange={(e) => {
                  setAdvLabourId(e.target.value);
                  loadLedger(e.target.value);
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {workers.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Advance (INR)</label>
              <input
                type="number"
                value={advAmount}
                onChange={(e) => setAdvAmount(e.target.value)}
                className="w-32 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Mode</label>
              <select
                value={advMode}
                onChange={(e) => setAdvMode(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="CASH">CASH</option>
                <option value="BANK">BANK</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={!projectId || !siteId || !advLabourId}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <IndianRupee className="h-4 w-4" /> Issue Advance
            </button>
          </form>

          {ledgerData && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-2 font-bold text-slate-900">
                <BookOpen className="h-4 w-4 text-amber-600" />
                Worker Ledger — {ledgerData.worker?.fullName}
              </div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Description</th>
                    <th className="py-2 pr-3 text-right">Debit (Paid/Adv)</th>
                    <th className="py-2 pr-3 text-right">Credit (Earned)</th>
                    <th className="py-2 text-right">Running Payable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledgerData.entries.map((e: any) => (
                    <tr key={e.id}>
                      <td className="py-2 pr-3 font-mono">{formatDate(e.entryDate)}</td>
                      <td className="py-2 pr-3 font-semibold">{e.entryType}</td>
                      <td className="py-2 pr-3">{e.description}</td>
                      <td className="py-2 pr-3 text-right text-amber-700">{formatINR(e.debitAmount)}</td>
                      <td className="py-2 pr-3 text-right text-emerald-700">{formatINR(e.creditAmount)}</td>
                      <td className="py-2 text-right font-bold">{formatINR(e.runningBalance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'weekly' && <ManpowerWeeklyReportView />}
    </div>
  );
}
