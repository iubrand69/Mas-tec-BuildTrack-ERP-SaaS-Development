'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileText, PackagePlus, Pencil, Plus, Printer, UserPlus, Wrench } from 'lucide-react';
import { apiFetch, formatDate, formatINR } from '@/lib/api';
import { BookingDetailsPrintPanel } from '@/components/BookingDetailsPrintPanel';

export default function ServicesPage() {
  const [tab, setTab] = useState<'bookings' | 'catalog'>('bookings');
  const [bookings, setBookings] = useState<any[]>([]);
  const [catalog, setCatalog] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [technicians, setTechnicians] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [amcs, setAmcs] = useState<any[]>([]);
  const [warranties, setWarranties] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  // Catalog form
  const [catCode, setCatCode] = useState('');
  const [catName, setCatName] = useState('');
  const [catCategory, setCatCategory] = useState('PLUMBING');
  const [catFee, setCatFee] = useState('');
  const [catGst, setCatGst] = useState('18');

  // Booking form
  const [bCustomerId, setBCustomerId] = useState('');
  const [showNewClient, setShowNewClient] = useState(false);
  const [newClientCode, setNewClientCode] = useState(() => `CUS-${Math.floor(100 + Math.random() * 899)}`);
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientAddress, setNewClientAddress] = useState('');
  const [newClientType, setNewClientType] = useState('RESIDENTIAL');
  const [creatingClient, setCreatingClient] = useState(false);
  const [bCategory, setBCategory] = useState('PLUMBING');
  const [bServiceItemId, setBServiceItemId] = useState('');
  const [bTechnicianId, setBTechnicianId] = useState('');
  const [bAmcId, setBAmcId] = useState('');
  const [bWarrantyId, setBWarrantyId] = useState('');
  const [bTitle, setBTitle] = useState('');
  const [bScheduled, setBScheduled] = useState(`${today}T10:00`);
  const [bCharge, setBCharge] = useState('');

  // Job material consumption modal/row state
  const [matBookingId, setMatBookingId] = useState('');
  const [matWhId, setMatWhId] = useState('');
  const [matId, setMatId] = useState('');
  const [matQty, setMatQty] = useState('1');
  const [expandedBookingId, setExpandedBookingId] = useState<string | null>(null);

  // Edit Handyman Job / Catalog Item state
  const [editJobId, setEditJobId] = useState<string | null>(null);
  const [ejTitle, setEjTitle] = useState('');
  const [ejCustomerId, setEjCustomerId] = useState('');
  const [ejCategory, setEjCategory] = useState('PLUMBING');
  const [ejTechId, setEjTechId] = useState('');
  const [ejScheduled, setEjScheduled] = useState('');
  const [ejLabourCharge, setEjLabourCharge] = useState('0');
  const [ejVisitingCharge, setEjVisitingCharge] = useState('0');
  const [ejAddress, setEjAddress] = useState('');
  const [ejNotes, setEjNotes] = useState('');

  const [editCatalogId, setEditCatalogId] = useState<string | null>(null);
  const [ecName, setEcName] = useState('');
  const [ecCategory, setEcCategory] = useState('PLUMBING');
  const [ecFee, setEcFee] = useState('0');
  const [ecGst, setEcGst] = useState('18');
  const [bookingGstMap, setBookingGstMap] = useState<Record<string, string>>({});

  const load = async () => {
    try {
      const [b, cat, cust, tech, wh, mat, amcList, warList] = await Promise.all([
        apiFetch<any[]>('/services/bookings'),
        apiFetch<any[]>('/services/catalog'),
        apiFetch<any[]>('/customers'),
        apiFetch<any[]>('/services/technicians'),
        apiFetch<any[]>('/inventory/warehouses'),
        apiFetch<any[]>('/procurement/materials'),
        apiFetch<any[]>('/services/amcs'),
        apiFetch<any[]>('/services/warranties'),
      ]);
      setBookings(b);
      setCatalog(cat);
      setCustomers(cust);
      setTechnicians(tech);
      setWarehouses(wh);
      setMaterials(mat);
      setAmcs(amcList);
      setWarranties(warList);

      if (cust.length > 0 && !bCustomerId) setBCustomerId(cust[0].id);
      if (wh.length > 0 && !matWhId) setMatWhId(wh[0].id);
      if (mat.length > 0 && !matId) setMatId(mat[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load handyman & service data');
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

  const customerAmcs = amcs.filter((a) => a.customerId === bCustomerId && a.status === 'ACTIVE');
  const customerWarranties = warranties.filter((w) => w.customerId === bCustomerId && w.status === 'ACTIVE');

  const handleQuickCreateClient = async () => {
    if (!newClientCode.trim() || !newClientName.trim()) {
      setError('Client Code and Client Name are required.');
      return;
    }
    setError(null);
    setMsg(null);
    setCreatingClient(true);
    try {
      const created = await apiFetch<any>('/customers', {
        method: 'POST',
        body: JSON.stringify({
          code: newClientCode.trim().toUpperCase(),
          name: newClientName.trim(),
          customerType: newClientType,
          phone: newClientPhone.trim() || undefined,
          address: newClientAddress.trim() || undefined,
          siteAddress: newClientAddress.trim() || undefined,
        }),
      });
      setCustomers((prev) => [created, ...prev]);
      setBCustomerId(created.id);
      setBAmcId('');
      setBWarrantyId('');
      setNewClientCode(`CUS-${Math.floor(100 + Math.random() * 899)}`);
      setNewClientName('');
      setNewClientPhone('');
      setNewClientAddress('');
      setShowNewClient(false);
      setMsg(`Client ${created.code} — ${created.name} added and selected.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create client');
    } finally {
      setCreatingClient(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Handyman Services & Job Bookings</h1>
        <p className="text-sm text-slate-500">
          Book jobs for customers, assign technicians, consume inventory from existing warehouses, complete work, and generate GST invoices.
        </p>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <div className="flex gap-2">
        <button
          onClick={() => setTab('bookings')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold ${
            tab === 'bookings' ? 'bg-slate-950 text-white' : 'border border-slate-200 bg-white text-slate-700'
          }`}
        >
          Service Bookings & Dispatch ({bookings.length})
        </button>
        <button
          onClick={() => setTab('catalog')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold ${
            tab === 'catalog' ? 'bg-slate-950 text-white' : 'border border-slate-200 bg-white text-slate-700'
          }`}
        >
          Handyman Service Catalog ({catalog.length})
        </button>
      </div>

      {tab === 'catalog' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await apiFetch('/services/catalog', {
                  method: 'POST',
                  body: JSON.stringify({
                    code: catCode,
                    name: catName,
                    category: catCategory,
                    baseFee: Number(catFee || 0),
                    gstRate: Number(catGst || 18),
                  }),
                });
                setCatCode('');
                setCatName('');
                setCatFee('');
                setMsg('Handyman service added to catalog.');
              });
            }}
            className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-5"
          >
            <input
              required
              placeholder="Code (PLM-LEAK)"
              value={catCode}
              onChange={(e) => setCatCode(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
            />
            <input
              required
              placeholder="Service Name (Tap & Pipe Leak Repair)"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
            />
            <div className="flex gap-2">
              <select
                value={catCategory}
                onChange={(e) => setCatCategory(e.target.value)}
                className="w-1/2 rounded-lg border border-slate-300 px-2 py-2 text-sm"
              >
                <option value="PLUMBING">Plumbing</option>
                <option value="ELECTRICAL">Electrical</option>
                <option value="CARPENTRY">Carpentry</option>
                <option value="HVAC">HVAC / AC</option>
                <option value="PAINTING">Painting</option>
                <option value="WATERPROOFING">Waterproofing</option>
                <option value="APPLIANCE">Appliance</option>
                <option value="CIVIL">Civil & Masonry</option>
                <option value="GENERAL_HANDYMAN">General Handyman</option>
              </select>
              <div className="relative w-1/2">
                <span className="pointer-events-none absolute left-2 top-2 text-sm font-semibold text-slate-500">₹</span>
                <input
                  type="number"
                  required
                  placeholder="Fee INR"
                  value={catFee}
                  onChange={(e) => setCatFee(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 py-2 pl-6 pr-2 text-sm"
                />
              </div>
            </div>
            <button type="submit" className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white">
              Add Service
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Service</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3 text-right">Base Fee (₹ INR)</th>
                  <th className="py-2 pr-3 text-right">GST %</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {catalog.map((c) => (
                  <React.Fragment key={c.id}>
                    <tr>
                      <td className="py-2 pr-3 font-mono text-xs font-bold">{c.code}</td>
                      <td className="py-2 pr-3 font-semibold">{c.name}</td>
                      <td className="py-2 pr-3 text-xs">{c.category}</td>
                      <td className="py-2 pr-3 text-right font-semibold">{formatINR(c.baseFee)}</td>
                      <td className="py-2 pr-3 text-right text-xs">{c.gstRate}%</td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            if (editCatalogId === c.id) {
                              setEditCatalogId(null);
                            } else {
                              setEditCatalogId(c.id);
                              setEcName(c.name);
                              setEcCategory(c.category);
                              setEcFee(String(c.baseFee));
                              setEcGst(String(c.gstRate));
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-xs font-semibold hover:bg-slate-50"
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </button>
                      </td>
                    </tr>
                    {editCatalogId === c.id && (
                      <tr className="bg-amber-50/50">
                        <td colSpan={6} className="p-3">
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              runAction(async () => {
                                await apiFetch(`/services/catalog/${c.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({
                                    name: ecName,
                                    category: ecCategory,
                                    baseFee: Number(ecFee || 0),
                                    gstRate: Number(ecGst || 18),
                                  }),
                                });
                                setEditCatalogId(null);
                                setMsg(`Updated service ${c.code}.`);
                              });
                            }}
                            className="flex flex-wrap items-center gap-2 text-xs"
                          >
                            <input required value={ecName} onChange={(e) => setEcName(e.target.value)} className="rounded border bg-white px-2 py-1 font-semibold flex-1 min-w-[160px]" />
                            <select value={ecCategory} onChange={(e) => setEcCategory(e.target.value)} className="rounded border bg-white px-2 py-1">
                              {['PLUMBING', 'ELECTRICAL', 'CARPENTRY', 'HVAC', 'PAINTING', 'WATERPROOFING', 'APPLIANCE', 'CIVIL', 'GENERAL_HANDYMAN'].map((cat) => (
                                <option key={cat} value={cat}>{cat}</option>
                              ))}
                            </select>
                            <input type="number" min="0" step="0.01" value={ecFee} onChange={(e) => setEcFee(e.target.value)} className="w-24 rounded border bg-white px-2 py-1 font-bold" placeholder="Fee ₹" />
                            <input type="number" min="0" step="0.01" value={ecGst} onChange={(e) => setEcGst(e.target.value)} className="w-20 rounded border bg-white px-2 py-1" placeholder="GST %" />
                            <button type="submit" className="rounded bg-slate-950 px-3 py-1 font-bold text-white">Save</button>
                            <button type="button" onClick={() => setEditCatalogId(null)} className="rounded border bg-white px-2.5 py-1">Cancel</button>
                          </form>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'bookings' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await apiFetch('/services/bookings', {
                  method: 'POST',
                  body: JSON.stringify({
                    customerId: bCustomerId,
                    serviceCategory: bCategory,
                    serviceItemId: bServiceItemId || undefined,
                    technicianId: bTechnicianId || undefined,
                    amcContractId: bAmcId || undefined,
                    warrantyId: bWarrantyId || undefined,
                    title: bTitle,
                    scheduledAt: new Date(bScheduled).toISOString(),
                    labourCharge: bCharge ? Number(bCharge) : undefined,
                  }),
                });
                setBTitle('');
                setBCharge('');
                setBAmcId('');
                setBWarrantyId('');
                setMsg('Service booking created.');
              });
            }}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <Wrench className="h-4 w-4 text-amber-600" />
                Create Service Booking &amp; Assign Technician
              </div>
              <button
                type="button"
                onClick={() => setShowNewClient((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <UserPlus className="h-3.5 w-3.5" />
                {showNewClient ? 'Close New Client' : '+ Add New Client'}
              </button>
            </div>

            {showNewClient && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wide text-amber-900">
                  Add New Client (Auto-selected for this Booking)
                </div>
                <div className="grid gap-2 sm:grid-cols-5">
                  <input
                    placeholder="Client Code *"
                    value={newClientCode}
                    onChange={(e) => setNewClientCode(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase font-mono"
                  />
                  <input
                    placeholder="Client Name *"
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold sm:col-span-2"
                  />
                  <input
                    placeholder="Mobile / Phone"
                    value={newClientPhone}
                    onChange={(e) => setNewClientPhone(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  <select
                    value={newClientType}
                    onChange={(e) => setNewClientType(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="RESIDENTIAL">Residential</option>
                    <option value="COMMERCIAL">Commercial</option>
                    <option value="INDIVIDUAL">Individual</option>
                    <option value="COMPANY">Company</option>
                    <option value="SOCIETY">Society</option>
                  </select>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    placeholder="Address / Service Location (optional)"
                    value={newClientAddress}
                    onChange={(e) => setNewClientAddress(e.target.value)}
                    className="flex-1 min-w-[220px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    disabled={creatingClient}
                    onClick={handleQuickCreateClient}
                    className="rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                  >
                    {creatingClient ? 'Saving...' : 'Save & Select Client'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowNewClient(false)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex gap-1.5">
                <select
                  required
                  value={bCustomerId}
                  onChange={(e) => {
                    setBCustomerId(e.target.value);
                    setBAmcId('');
                    setBWarrantyId('');
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Select Client / Customer...</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  title="Add New Client"
                  onClick={() => setShowNewClient((v) => !v)}
                  className="shrink-0 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
                >
                  + Client
                </button>
              </div>
              <select
                value={bCategory}
                onChange={(e) => setBCategory(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="PLUMBING">Category: Plumbing</option>
                <option value="ELECTRICAL">Category: Electrical</option>
                <option value="CARPENTRY">Category: Carpentry</option>
                <option value="HVAC">Category: HVAC / AC</option>
                <option value="PAINTING">Category: Painting</option>
                <option value="WATERPROOFING">Category: Waterproofing</option>
                <option value="APPLIANCE">Category: Appliance Repair</option>
                <option value="CIVIL">Category: Civil & Masonry</option>
                <option value="GENERAL_HANDYMAN">Category: General Handyman</option>
              </select>
              <select
                value={bServiceItemId}
                onChange={(e) => {
                  setBServiceItemId(e.target.value);
                  const svc = catalog.find((x) => x.id === e.target.value);
                  if (svc) {
                    setBCategory(svc.category);
                    if (!bTitle) setBTitle(svc.name);
                    setBCharge(svc.baseFee);
                  }
                }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Custom Job (or pick Catalog)...</option>
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.category}] {c.name} ({formatINR(c.baseFee)})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-5">
              <select
                value={bTechnicianId}
                onChange={(e) => setBTechnicianId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Assign Later</option>
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.specialty})
                  </option>
                ))}
              </select>
              <input
                type="datetime-local"
                required
                value={bScheduled}
                onChange={(e) => setBScheduled(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Job Title / Issue Summary"
                value={bTitle}
                onChange={(e) => setBTitle(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              />
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-2 text-sm font-semibold text-slate-500">₹</span>
                <input
                  type="number"
                  min="0"
                  placeholder="Service Fee (INR)"
                  value={bCharge}
                  onChange={(e) => setBCharge(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 py-2 pl-7 pr-3 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={bAmcId}
                onChange={(e) => setBAmcId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">No AMC Coverage (Billable)</option>
                {customerAmcs.map((a) => (
                  <option key={a.id} value={a.id}>
                    AMC: {a.contractNumber} ({a.usedVisits}/{a.includedVisits})
                  </option>
                ))}
              </select>
            </div>

            {customerWarranties.length > 0 && (
              <select
                value={bWarrantyId}
                onChange={(e) => setBWarrantyId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm sm:w-1/2"
              >
                <option value="">No Warranty Claim</option>
                {customerWarranties.map((w) => (
                  <option key={w.id} value={w.id}>
                    Warranty Claim: {w.warrantyNumber} — {w.itemOrWorkDescription}
                  </option>
                ))}
              </select>
            )}

            <button
              type="submit"
              disabled={!bCustomerId}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> Book Service Job
            </button>
          </form>

          {matBookingId && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await apiFetch(`/services/bookings/${matBookingId}/materials`, {
                    method: 'POST',
                    body: JSON.stringify({
                      warehouseId: matWhId,
                      materialId: matId,
                      quantity: Number(matQty),
                    }),
                  });
                  setMatBookingId('');
                  setMsg('Material consumed from warehouse & posted to accounting.');
                });
              }}
              className="flex flex-wrap items-end gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4"
            >
              <div className="text-xs font-bold text-amber-950">Consume Inventory for Job</div>
              <select value={matWhId} onChange={(e) => setMatWhId(e.target.value)} className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
              <select value={matId} onChange={(e) => setMatId(e.target.value)} className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} ({m.uom})</option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                value={matQty}
                onChange={(e) => setMatQty(e.target.value)}
                className="w-24 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <button type="submit" className="rounded bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white">
                Post Consumption
              </button>
              <button type="button" onClick={() => setMatBookingId('')} className="text-xs text-slate-600 underline">
                Cancel
              </button>
            </form>
          )}

          <div className="space-y-3">
            {bookings.map((b) => (
              <div key={b.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold">{b.bookingNumber}</span>
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                        {b.serviceCategory || b.serviceItem?.category || 'GENERAL_HANDYMAN'}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold">{b.status}</span>
                      {b.isCoveredByAmcOrWarranty && (
                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                          AMC / Warranty Covered
                        </span>
                      )}
                    </div>
                    <div className="mt-1 font-semibold text-slate-900">{b.title}</div>
                    <div className="text-xs text-slate-500">
                      Customer: {b.customer.name} • Scheduled: {formatDate(b.scheduledAt)} • Tech: {b.technician?.fullName || 'Unassigned'}
                    </div>
                    {b.materialsUsed?.length > 0 && (
                      <div className="mt-1 text-xs text-slate-600">
                        Materials: {b.materialsUsed.map((m: any) => `${m.material.name} (${m.quantity} ${m.material.uom})`).join(', ')}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <div className="mr-2 text-right">
                      <div className="text-slate-500">Labour + Material</div>
                      <div className="font-bold text-slate-900">
                        {formatINR(b.labourCharge)} + {formatINR(b.materialCharge)} = {formatINR(Number(b.labourCharge) + Number(b.materialCharge))}
                      </div>
                    </div>

                    {!b.technicianId && b.status === 'BOOKED' && technicians.length > 0 && (
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (!e.target.value) return;
                          runAction(async () => {
                            await apiFetch(`/services/bookings/${b.id}/assign`, {
                              method: 'PATCH',
                              body: JSON.stringify({ technicianId: e.target.value }),
                            });
                            setMsg(`Technician assigned to ${b.bookingNumber}.`);
                          });
                        }}
                        className="rounded border border-slate-300 bg-white px-2 py-1.5 font-semibold"
                      >
                        <option value="">Assign Tech...</option>
                        {technicians.map((t) => (
                          <option key={t.id} value={t.id}>{t.fullName}</option>
                        ))}
                      </select>
                    )}

                    {['BOOKED', 'ASSIGNED', 'IN_PROGRESS'].includes(b.status) && (
                      <>
                        <button
                          onClick={() => setMatBookingId(b.id)}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1.5 font-semibold hover:bg-slate-50"
                        >
                          <PackagePlus className="h-3.5 w-3.5" /> Add Material
                        </button>
                        <button
                          onClick={() =>
                            runAction(async () => {
                              await apiFetch(`/services/bookings/${b.id}/complete`, {
                                method: 'POST',
                                body: JSON.stringify({}),
                              });
                              setMsg(`${b.bookingNumber} completed; technician earning accrued if assigned.`);
                            })
                          }
                          className="inline-flex items-center gap-1 rounded bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Complete Job
                        </button>
                      </>
                    )}

                    {(() => {
                      const netTotal =
                        Number(b.visitingCharge || 0) +
                        Number(b.labourCharge || 0) +
                        Number(b.materialCharge || 0) +
                        Number(b.transportCharge || 0) +
                        Number(b.additionalCharge || 0) -
                        Number(b.discountAmount || 0);
                      const hasActiveInvoice = (b.invoices || []).some(
                        (inv: any) => inv.status !== 'CANCELLED',
                      );
                      if (!hasActiveInvoice && b.status !== 'CANCELLED' && netTotal > 0) {
                        const selectedGst = bookingGstMap[b.id] ?? String(b.serviceItem?.gstRate ?? 18);
                        return (
                          <div className="inline-flex items-center gap-1.5">
                            <select
                              aria-label={`GST rate for ${b.bookingNumber}`}
                              value={selectedGst}
                              onChange={(e) =>
                                setBookingGstMap((prev) => ({ ...prev, [b.id]: e.target.value }))
                              }
                              className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold"
                            >
                              <option value="0">No GST (0%)</option>
                              <option value="5">GST 5%</option>
                              <option value="12">GST 12%</option>
                              <option value="18">GST 18%</option>
                              <option value="28">GST 28%</option>
                            </select>
                            <button
                              onClick={() =>
                                runAction(async () => {
                                  const inv = await apiFetch<any>(`/services/bookings/${b.id}/invoice`, {
                                    method: 'POST',
                                    body: JSON.stringify({
                                      invoiceDate: today,
                                      gstRate: Number(selectedGst),
                                      autoComplete: b.status !== 'COMPLETED',
                                    }),
                                  });
                                  setMsg(
                                    `Service Invoice ${inv.invoiceNumber} (${Number(selectedGst) === 0 ? 'Without GST' : `${selectedGst}% GST`}) generated for ${b.bookingNumber}.`,
                                  );
                                })
                              }
                              className="inline-flex items-center gap-1 rounded bg-slate-950 px-3 py-1.5 font-semibold text-white"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              {b.status === 'COMPLETED' ? 'Generate Invoice' : 'Complete & Invoice'}
                            </button>
                          </div>
                        );
                      }
                      return null;
                    })()}

                    <button
                      type="button"
                      onClick={() => {
                        if (editJobId === b.id) {
                          setEditJobId(null);
                        } else {
                          setEditJobId(b.id);
                          setEjTitle(b.title || '');
                          setEjCustomerId(b.customerId || '');
                          setEjCategory(b.serviceCategory || 'PLUMBING');
                          setEjTechId(b.technicianId || '');
                          setEjScheduled(b.scheduledAt ? String(b.scheduledAt).slice(0, 16) : `${today}T10:00`);
                          setEjLabourCharge(String(b.labourCharge ?? 0));
                          setEjVisitingCharge(String(b.visitingCharge ?? 0));
                          setEjAddress(b.serviceAddress || '');
                          setEjNotes(b.notes || '');
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit Job
                    </button>

                    <button
                      onClick={() =>
                        setExpandedBookingId(expandedBookingId === b.id ? null : b.id)
                      }
                      className="inline-flex items-center gap-1 rounded border border-amber-500 bg-amber-50 px-2.5 py-1.5 font-semibold text-amber-950 hover:bg-amber-100"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      {expandedBookingId === b.id ? 'Hide Details & Print' : 'Job Details & Print'}
                    </button>
                  </div>
                </div>
                {editJobId === b.id && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      runAction(async () => {
                        await apiFetch(`/services/bookings/${b.id}/details`, {
                          method: 'PATCH',
                          body: JSON.stringify({
                            title: ejTitle,
                            customerId: ejCustomerId,
                            serviceCategory: ejCategory,
                            technicianId: ejTechId || '',
                            scheduledAt: ejScheduled ? new Date(ejScheduled).toISOString() : undefined,
                            labourCharge: Number(ejLabourCharge || 0),
                            visitingCharge: Number(ejVisitingCharge || 0),
                            serviceAddress: ejAddress,
                            notes: ejNotes,
                          }),
                        });
                        setEditJobId(null);
                        setMsg(`Updated Handyman job ${b.bookingNumber}.`);
                      });
                    }}
                    className="mt-3 rounded-xl border border-amber-300 bg-amber-50/60 p-4 space-y-3 text-xs"
                  >
                    <div className="font-bold uppercase text-amber-950">
                      Edit Handyman Job {b.bookingNumber}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">Job Title *</label>
                        <input
                          required
                          value={ejTitle}
                          onChange={(e) => setEjTitle(e.target.value)}
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-semibold"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">Client *</label>
                        <select
                          value={ejCustomerId}
                          onChange={(e) => setEjCustomerId(e.target.value)}
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                        >
                          {customers.map((c) => (
                            <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">Category</label>
                        <select
                          value={ejCategory}
                          onChange={(e) => setEjCategory(e.target.value)}
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                        >
                          {['PLUMBING', 'ELECTRICAL', 'CARPENTRY', 'HVAC', 'PAINTING', 'WATERPROOFING', 'APPLIANCE', 'CIVIL', 'GENERAL_HANDYMAN'].map((cat) => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">Technician</label>
                        <select
                          value={ejTechId}
                          onChange={(e) => setEjTechId(e.target.value)}
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                        >
                          <option value="">Unassigned</option>
                          {technicians.map((t) => (
                            <option key={t.id} value={t.id}>{t.fullName} ({t.specialty})</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">Scheduled Date &amp; Time</label>
                        <input
                          type="datetime-local"
                          value={ejScheduled}
                          onChange={(e) => setEjScheduled(e.target.value)}
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Service Fee (₹)</label>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={ejLabourCharge}
                            onChange={(e) => setEjLabourCharge(e.target.value)}
                            className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-bold"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Visiting (₹)</label>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={ejVisitingCharge}
                            onChange={(e) => setEjVisitingCharge(e.target.value)}
                            className="w-full rounded border border-slate-300 bg-white px-2 py-1.5"
                          />
                        </div>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block font-semibold text-slate-700">Service Address</label>
                        <input
                          value={ejAddress}
                          onChange={(e) => setEjAddress(e.target.value)}
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">Notes</label>
                        <input
                          value={ejNotes}
                          onChange={(e) => setEjNotes(e.target.value)}
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                        />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button type="submit" className="rounded-lg bg-slate-950 px-4 py-1.5 font-bold text-white">
                        Save Handyman Job
                      </button>
                      <button type="button" onClick={() => setEditJobId(null)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold">
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
                {expandedBookingId === b.id && (
                  <BookingDetailsPrintPanel
                    booking={b}
                    materials={materials}
                    onClose={() => setExpandedBookingId(null)}
                    onSaved={load}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
