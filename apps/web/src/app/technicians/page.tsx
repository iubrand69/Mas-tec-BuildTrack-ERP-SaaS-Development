'use client';

import React, { useEffect, useState } from 'react';
import { IndianRupee, Plus, Printer, UserCheck } from 'lucide-react';
import { DocumentType } from '@buildtrack/shared';
import { apiFetch, formatDate, formatINR } from '@/lib/api';
import { DocumentPrintModal, DocumentRequestParams } from '@/components/DocumentPrintModal';

export default function TechniciansPage() {
  const [technicians, setTechnicians] = useState<any[]>([]);
  const [earnings, setEarnings] = useState<any[]>([]);
  const [workers, setWorkers] = useState<any[]>([]);
  const [previewParams, setPreviewParams] = useState<DocumentRequestParams | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  const [code, setCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [specialty, setSpecialty] = useState('ELECTRICAL');
  const [zone, setZone] = useState('');
  const [payoutModel, setPayoutModel] = useState('COMMISSION_PERCENT');
  const [baseRate, setBaseRate] = useState('350');
  const [commission, setCommission] = useState('50');
  const [labourWorkerId, setLabourWorkerId] = useState('');

  const load = async () => {
    try {
      const [t, e, w] = await Promise.all([
        apiFetch<any[]>('/services/technicians'),
        apiFetch<any[]>('/services/earnings'),
        apiFetch<any[]>('/labour/workers'),
      ]);
      setTechnicians(t);
      setEarnings(e);
      setWorkers(w);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load technicians');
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
        <h1 className="text-2xl font-bold text-slate-900">Technician Management & Earnings</h1>
        <p className="text-sm text-slate-500">
          Manage multi-trade field technicians, link to existing workforce if needed, and settle accrued job earnings via accounting.
        </p>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runAction(async () => {
            await apiFetch('/services/technicians', {
              method: 'POST',
              body: JSON.stringify({
                code,
                fullName,
                phone: phone || undefined,
                specialty,
                serviceZone: zone || undefined,
                payoutModel,
                baseRate: Number(baseRate || 0),
                commissionPercent: Number(commission || 0),
                labourWorkerId: labourWorkerId || undefined,
              }),
            });
            setCode('');
            setFullName('');
            setPhone('');
            setZone('');
            setLabourWorkerId('');
            setMsg('Technician registered.');
          });
        }}
        className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <UserCheck className="h-4 w-4 text-amber-600" />
          Register Technician
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <input
            required
            placeholder="Tech Code (TEC-001)"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
          />
          <input
            required
            placeholder="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="Phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="ELECTRICAL">Electrical</option>
            <option value="PLUMBING">Plumbing</option>
            <option value="HVAC">HVAC & AC</option>
            <option value="CARPENTRY">Carpentry</option>
            <option value="APPLIANCE">Appliance Repair</option>
            <option value="GENERAL_HANDYMAN">General Handyman</option>
          </select>
        </div>
        <div className="grid gap-3 sm:grid-cols-5">
          <input
            placeholder="Service Zone (e.g. West Pune)"
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={payoutModel}
            onChange={(e) => setPayoutModel(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="COMMISSION_PERCENT">Commission %</option>
            <option value="FIXED_JOB">Fixed Per Job</option>
            <option value="HOURLY">Hourly Rate</option>
          </select>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-2 text-sm font-semibold text-slate-500">₹</span>
            <input
              type="number"
              placeholder="Base Rate (INR)"
              value={baseRate}
              onChange={(e) => setBaseRate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 py-2 pl-7 pr-3 text-sm"
            />
          </div>
          <input
            type="number"
            placeholder="Commission %"
            value={commission}
            onChange={(e) => setCommission(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={labourWorkerId}
            onChange={(e) => setLabourWorkerId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">Link Existing Worker (Optional)</option>
            {workers.map((w) => (
              <option key={w.id} value={w.id}>
                {w.code} — {w.fullName}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> Add Technician
        </button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-bold text-slate-900">Technician Roster ({technicians.length})</h2>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-2 pr-3">Code</th>
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Specialty / Zone</th>
              <th className="py-2 pr-3">Payout Model</th>
              <th className="py-2 pr-3 text-right">Accrued Payable</th>
              <th className="py-2 text-right">Total Paid</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {technicians.map((t) => (
              <tr key={t.id}>
                <td className="py-2.5 pr-3 font-mono text-xs font-bold">{t.code}</td>
                <td className="py-2.5 pr-3 font-semibold">{t.fullName}</td>
                <td className="py-2.5 pr-3 text-xs text-slate-600">
                  {t.specialty} {t.serviceZone ? `• ${t.serviceZone}` : ''}
                </td>
                <td className="py-2.5 pr-3 text-xs">
                  {t.payoutModel} ({t.payoutModel === 'COMMISSION_PERCENT' ? `${t.commissionPercent}%` : formatINR(t.baseRate)})
                </td>
                <td className="py-2.5 pr-3 text-right font-bold text-amber-700">
                  {formatINR(t.earningsSummary?.accrued)}
                </td>
                <td className="py-2.5 text-right font-semibold text-emerald-700">
                  <div>{formatINR(t.earningsSummary?.paid)}</div>
                  <button
                    onClick={() =>
                      setPreviewParams({
                        documentType: DocumentType.TECHNICIAN_EARNINGS_STATEMENT,
                        technicianId: t.id,
                      })
                    }
                    className="mt-1 inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-3 w-3" /> Statement
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-bold text-slate-900">Technician Job Earnings & Payouts ({earnings.length})</h2>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-2 pr-3">Date</th>
              <th className="py-2 pr-3">Technician</th>
              <th className="py-2 pr-3">Booking</th>
              <th className="py-2 pr-3 text-right">Job Value</th>
              <th className="py-2 pr-3 text-right">Earning</th>
              <th className="py-2 text-right">Settlement</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {earnings.map((e) => (
              <tr key={e.id}>
                <td className="py-2.5 pr-3 font-mono text-xs">{formatDate(e.earningDate)}</td>
                <td className="py-2.5 pr-3 font-semibold">{e.technician.fullName}</td>
                <td className="py-2.5 pr-3 text-xs">
                  {e.booking.bookingNumber} — {e.booking.title}
                </td>
                <td className="py-2.5 pr-3 text-right">{formatINR(e.grossJobAmount)}</td>
                <td className="py-2.5 pr-3 text-right font-bold">{formatINR(e.earningAmount)}</td>
                <td className="py-2.5 text-right">
                  {e.status === 'ACCRUED' ? (
                    <button
                      onClick={() =>
                        runAction(async () => {
                          await apiFetch(`/services/earnings/${e.id}/pay`, {
                            method: 'POST',
                            body: JSON.stringify({ paymentDate: today, paymentMode: 'BANK' }),
                          });
                          setMsg(`Payout settled for ${e.technician.fullName} & posted to accounting.`);
                        })
                      }
                      className="inline-flex items-center gap-1 rounded bg-slate-950 px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      <IndianRupee className="h-3 w-3" /> Pay Now
                    </button>
                  ) : (
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                      PAID ({formatDate(e.paidDate)})
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {previewParams && (
        <DocumentPrintModal
          params={previewParams}
          onClose={() => setPreviewParams(null)}
        />
      )}
    </div>
  );
}
