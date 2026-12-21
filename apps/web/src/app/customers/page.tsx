'use client';

import React, { useEffect, useState } from 'react';
import { Eye, Plus, Users } from 'lucide-react';
import { apiFetch, formatDate, formatINR } from '@/lib/api';

export default function CustomersPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [customerType, setCustomerType] = useState('RESIDENTIAL');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gstin, setGstin] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');

  const load = async () => {
    try {
      const data = await apiFetch<any[]>('/customers');
      setCustomers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load customers');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      const created = await apiFetch<any>('/customers', {
        method: 'POST',
        body: JSON.stringify({
          code,
          name,
          customerType,
          phone: phone || undefined,
          email: email || undefined,
          gstin: gstin || undefined,
          stateCode: '27',
          city: city || undefined,
          address: address || undefined,
        }),
      });
      setCode('');
      setName('');
      setPhone('');
      setEmail('');
      setGstin('');
      setCity('');
      setAddress('');
      setMsg(`Customer ${created.code} (${created.name}) registered.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create customer');
    }
  };

  const viewCustomer360 = async (id: string) => {
    setError(null);
    try {
      const data = await apiFetch<any>(`/customers/${id}`);
      setSelected(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load customer 360');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Customers & Client Registry</h1>
        <p className="text-sm text-slate-500">
          Shared customer master across Construction, Renovation, Handyman Bookings, AMCs, Warranties, and GST Invoicing.
        </p>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <form onSubmit={handleCreate} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <Users className="h-4 w-4 text-amber-600" />
          Register Customer
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <input
            required
            placeholder="Code (e.g. CUST-001)"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
          />
          <input
            required
            placeholder="Customer / Society Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
          />
          <select
            value={customerType}
            onChange={(e) => setCustomerType(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="RESIDENTIAL">Residential</option>
            <option value="COMMERCIAL">Commercial</option>
            <option value="SOCIETY">Housing Society</option>
            <option value="CORPORATE">Corporate</option>
          </select>
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <input
            placeholder="Phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="GSTIN (Optional)"
            value={gstin}
            onChange={(e) => setGstin(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            placeholder="City"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="Service / Site Address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" /> Add Customer
        </button>
      </form>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h2 className="mb-3 font-bold text-slate-900">Customers ({customers.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">City</th>
                  <th className="py-2 pr-3">Activity</th>
                  <th className="py-2 text-right">360°</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-3 font-mono text-xs font-bold">{c.code}</td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-slate-900">{c.name}</div>
                      <div className="text-xs text-slate-500">{c.phone || c.email || '—'}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold">{c.customerType}</span>
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600">
                      {c.city || '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600">
                      {c._count.projects} Prj • {c._count.serviceBookings} Jobs • {c._count.amcContracts} AMC
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        onClick={() => viewCustomer360(c.id)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-bold text-slate-900">Customer 360° Summary</h2>
          {!selected ? (
            <div className="text-xs text-slate-500">Select a customer to view linked projects, jobs, AMCs, warranties, and invoices.</div>
          ) : (
            <div className="space-y-3 text-xs">
              <div>
                <div className="text-sm font-bold text-slate-900">{selected.name}</div>
                <div className="text-slate-500">{selected.address || selected.city || 'No address'}</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="font-semibold text-slate-800">Projects ({selected.projects.length})</div>
                {selected.projects.map((p: any) => (
                  <div key={p.id} className="mt-1 text-slate-600">• {p.code} — {p.name} ({p.projectCategory})</div>
                ))}
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="font-semibold text-slate-800">Service Bookings ({selected.serviceBookings.length})</div>
                {selected.serviceBookings.map((b: any) => (
                  <div key={b.id} className="mt-1 text-slate-600">• {b.bookingNumber}: {b.title} [{b.status}]</div>
                ))}
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="font-semibold text-slate-800">AMCs ({selected.amcContracts.length}) & Warranties ({selected.warrantyRecords.length})</div>
                {selected.amcContracts.map((a: any) => (
                  <div key={a.id} className="mt-1 text-slate-600">• {a.contractNumber} ({a.usedVisits}/{a.includedVisits} visits)</div>
                ))}
                {selected.warrantyRecords.map((w: any) => (
                  <div key={w.id} className="mt-1 text-slate-600">• {w.warrantyNumber} exp {formatDate(w.endDate)}</div>
                ))}
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="font-semibold text-slate-800">Invoices ({selected.serviceInvoices.length})</div>
                {selected.serviceInvoices.map((inv: any) => (
                  <div key={inv.id} className="mt-1 text-slate-600">• {inv.invoiceNumber}: {formatINR(inv.totalAmount)} [{inv.status}]</div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
