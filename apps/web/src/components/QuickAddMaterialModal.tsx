'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PackagePlus, X } from 'lucide-react';
import { apiFetch, CONSTRUCTION_MATERIAL_PRESETS, formatINR, STANDARD_UNITS } from '@/lib/api';

interface SiteOption {
  id: string;
  code: string;
  name: string;
  projectName?: string;
  autoProjectId?: string;
  autoProjectCode?: string;
  autoProjectName?: string;
}

interface ProjectOption {
  id: string;
  code: string;
  name: string;
  sites?: Array<{ id: string; code: string; name: string }>;
}

interface Props {
  sites: SiteOption[];
  projects?: ProjectOption[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}

function buildSiteOptions(rawSites: SiteOption[], rawProjects: ProjectOption[] = []): SiteOption[] {
  const list: SiteOption[] = [...rawSites];
  for (const p of rawProjects) {
    if (!p.sites || p.sites.length === 0) {
      if (!list.some((s) => s.autoProjectId === p.id)) {
        list.push({
          id: `AUTO_PROJECT::${p.id}`,
          code: p.code,
          name: `${p.name} — Main Site`,
          projectName: p.name,
          autoProjectId: p.id,
          autoProjectCode: p.code,
          autoProjectName: p.name,
        });
      }
    }
  }
  return list;
}

const PAYMENT_MODES = ['CASH', 'UPI', 'BANK', 'CHEQUE', 'CARD', 'OTHER'] as const;

export function QuickAddMaterialModal({
  sites: initialSites,
  projects: initialProjects = [],
  onClose,
  onSuccess,
}: Props) {
  const autoDate = new Date().toISOString().slice(0, 10);

  const itemRef = useRef<HTMLInputElement>(null);
  const qtyRef = useRef<HTMLInputElement>(null);
  const siteRef = useRef<HTMLSelectElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  const initialCombined = useMemo(
    () => buildSiteOptions(initialSites, initialProjects),
    [initialSites, initialProjects],
  );

  const [materials, setMaterials] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [supplierBalances, setSupplierBalances] = useState<Record<string, number>>({});
  const [sites, setSites] = useState<SiteOption[]>(initialCombined);
  const [allProjects, setAllProjects] = useState<any[]>(initialProjects);
  const [allSitesList, setAllSitesList] = useState<any[]>(initialSites);
  const [customers, setCustomers] = useState<any[]>([]);
  const [handymanBookings, setHandymanBookings] = useState<any[]>([]);

  // Required 4 fields: Item* -> Qty* -> Site* -> Amount*
  const [itemText, setItemText] = useState('');
  const [uom, setUom] = useState('NOS');
  const [qty, setQty] = useState('');
  const [siteId, setSiteId] = useState(initialCombined[0]?.id || '');
  const [rateInput, setRateInput] = useState('');
  const [amount, setAmount] = useState('');
  const [lastPriceEdit, setLastPriceEdit] = useState<'RATE' | 'TOTAL'>('TOTAL');

  // Always visible Supplier (auto-save new) + Udhar vs Cash/UPI Payment (date is automatic, no picker)
  const [supplierText, setSupplierText] = useState('');
  const [paymentMode, setPaymentMode] = useState<(typeof PAYMENT_MODES)[number]>('CASH');
  const [paidNow, setPaidNow] = useState(false);
  const [directUse, setDirectUse] = useState(true);
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTimeout(() => itemRef.current?.focus(), 30);

    Promise.all([
      apiFetch<any[]>('/procurement/materials').catch(() => []),
      apiFetch<any[]>('/procurement/suppliers').catch(() => []),
      apiFetch<any>('/site-materials/supplier-balances').catch(() => null),
      apiFetch<any[]>('/projects').catch(() => []),
      apiFetch<any[]>('/sites').catch(() => []),
      apiFetch<any[]>('/customers').catch(() => []),
      apiFetch<any[]>('/services/bookings').catch(() => []),
    ]).then(([mats, sups, balRes, projs, rawSitesList, custList, bookingsList]) => {
      setMaterials(mats || []);
      setSuppliers(sups || []);
      setAllProjects(projs || []);
      setAllSitesList(rawSitesList || []);
      setCustomers(custList || []);
      setHandymanBookings(bookingsList || []);
      if (balRes?.suppliers) {
        const map: Record<string, number> = {};
        for (const s of balRes.suppliers) {
          map[s.supplierId] = Number(s.balancePayable || 0);
        }
        setSupplierBalances(map);
      }
      if (sups?.length) {
        setSupplierText(sups[0].name);
      }
      if (initialSites.length === 0) {
        const realSites: SiteOption[] = [];
        for (const p of projs || []) {
          for (const s of p.sites || []) {
            realSites.push({ id: s.id, code: s.code, name: s.name, projectName: p.name });
          }
        }
        const combined = buildSiteOptions(realSites, projs || []);
        setSites(combined);
        if (combined.length && !siteId) setSiteId(combined[0].id);
      } else if (!siteId && (custList || []).length > 0 && initialCombined.length === 0) {
        setSiteId(`HANDYMAN_CLIENT::${custList[0].id}`);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const matchedMaterial = useMemo(() => {
    const q = itemText.trim().toLowerCase();
    if (!q) return null;
    return (
      materials.find(
        (m) => m.name.trim().toLowerCase() === q || m.sku.trim().toLowerCase() === q,
      ) || null
    );
  }, [itemText, materials]);

  const matchedPreset = useMemo(() => {
    const q = itemText.trim().toLowerCase();
    if (!q) return null;
    return CONSTRUCTION_MATERIAL_PRESETS.find((p) => p.name.toLowerCase() === q) || null;
  }, [itemText]);

  const matchedSupplier = useMemo(() => {
    const q = supplierText.trim().toLowerCase();
    if (!q) return null;
    return (
      suppliers.find(
        (s) => s.name.trim().toLowerCase() === q || s.code.trim().toLowerCase() === q,
      ) || null
    );
  }, [supplierText, suppliers]);

  const handleItemChange = (val: string) => {
    setItemText(val);
    const q = val.trim().toLowerCase();
    const mat = materials.find(
      (m) => m.name.trim().toLowerCase() === q || m.sku.trim().toLowerCase() === q,
    );
    if (mat) {
      setUom(mat.uom || 'NOS');
      const stdRate = Number(mat.standardRate || 0);
      if (stdRate > 0) {
        setRateInput(String(stdRate));
        setLastPriceEdit('RATE');
        if (Number(qty) > 0) {
          setAmount(String(Math.round(Number(qty) * stdRate * 100) / 100));
        }
      }
      return;
    }
    const preset = CONSTRUCTION_MATERIAL_PRESETS.find((p) => p.name.toLowerCase() === q);
    if (preset) {
      setUom(preset.uom || 'NOS');
    }
  };

  const handleQtyChange = (val: string) => {
    setQty(val);
    const q = Number(val || 0);
    if (q <= 0) return;
    if (lastPriceEdit === 'RATE' && Number(rateInput) > 0) {
      setAmount(String(Math.round(q * Number(rateInput) * 100) / 100));
    } else if (Number(amount) > 0) {
      setRateInput(String(Math.round((Number(amount) / q) * 100) / 100));
    }
  };

  const handleRateChange = (val: string) => {
    setRateInput(val);
    setLastPriceEdit('RATE');
    const r = Number(val || 0);
    const q = Number(qty || 0);
    if (r > 0 && q > 0) {
      setAmount(String(Math.round(q * r * 100) / 100));
    } else if (!val) {
      setAmount('');
    }
  };

  const handleAmountChange = (val: string) => {
    setAmount(val);
    setLastPriceEdit('TOTAL');
    const a = Number(val || 0);
    const q = Number(qty || 0);
    if (a > 0 && q > 0) {
      setRateInput(String(Math.round((a / q) * 100) / 100));
    } else if (!val) {
      setRateInput('');
    }
  };

  const qtyNum = Number(qty || 0);
  const amtNum = Number(amount || 0);
  const unitRate =
    Number(rateInput) > 0 ? Number(rateInput) : qtyNum > 0 && amtNum > 0 ? amtNum / qtyNum : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanItem = itemText.trim();
    if (!cleanItem) {
      setError('Item is required');
      itemRef.current?.focus();
      return;
    }
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setError('Quantity must be greater than 0');
      qtyRef.current?.focus();
      return;
    }
    if (!siteId) {
      setError('Please select a site');
      siteRef.current?.focus();
      return;
    }
    if (!Number.isFinite(amtNum) || amtNum <= 0) {
      setError('Amount (₹) must be greater than 0');
      amountRef.current?.focus();
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const calcRate = Number((amtNum / qtyNum).toFixed(4));

      // 1. Resolve or auto-create Material Master entry
      let resolvedMaterialId = matchedMaterial?.id;
      let resolvedMaterialName = matchedMaterial?.name || cleanItem;
      let resolvedUom = matchedMaterial?.uom || uom || 'NOS';

      if (!resolvedMaterialId) {
        const skuPrefix =
          cleanItem
            .replace(/[^a-zA-Z0-9]/g, '')
            .slice(0, 4)
            .toUpperCase() || 'MAT';
        const createdMat = await apiFetch<any>('/procurement/materials', {
          method: 'POST',
          body: JSON.stringify({
            sku: `${skuPrefix}-${Math.floor(100 + Math.random() * 899)}`,
            name: cleanItem,
            category: matchedPreset?.category || 'Building Material',
            uom: resolvedUom,
            gstRate: 0,
            standardRate: calcRate,
          }),
        });
        resolvedMaterialId = createdMat.id;
        resolvedMaterialName = createdMat.name;
        resolvedUom = createdMat.uom || resolvedUom;
      }

      // 2. Resolve or auto-create Supplier directly from supplierText
      const cleanSup = supplierText.trim();
      let resolvedSupplierId = matchedSupplier?.id;
      let resolvedSupplierName = matchedSupplier?.name || cleanSup;

      if (!resolvedSupplierId) {
        const supNameToSave = cleanSup || 'Local Cash Supplier';
        const supPrefix =
          supNameToSave
            .replace(/[^a-zA-Z0-9]/g, '')
            .slice(0, 3)
            .toUpperCase() || 'SUP';
        const createdSup = await apiFetch<any>('/procurement/suppliers', {
          method: 'POST',
          body: JSON.stringify({
            code: `${supPrefix}-${Math.floor(1000 + Math.random() * 8999)}`,
            name: supNameToSave,
          }),
        });
        resolvedSupplierId = createdSup.id;
        resolvedSupplierName = createdSup.name;
      }

      // 0. Resolve Site / Handyman Client -> real database Site ID
      let resolvedSiteId = siteId;
      let resolvedSiteLabel = '';
      if (siteId.startsWith('HANDYMAN_JOB::') || siteId.startsWith('HANDYMAN_CLIENT::')) {
        let booking: any = null;
        let cust: any = null;
        if (siteId.startsWith('HANDYMAN_JOB::')) {
          const bId = siteId.replace('HANDYMAN_JOB::', '');
          booking = handymanBookings.find((b) => b.id === bId) || null;
          cust = customers.find((c) => c.id === booking?.customerId) || booking?.customer || null;
        } else {
          const cId = siteId.replace('HANDYMAN_CLIENT::', '');
          cust = customers.find((c) => c.id === cId) || null;
        }

        if (booking?.siteId) {
          resolvedSiteId = booking.siteId;
          resolvedSiteLabel = `${booking.jobCode} (${cust?.name || 'Handyman Client'})`;
        } else if (cust) {
          const hndSiteCode = `HND-${cust.code}`.toUpperCase().slice(0, 30);
          let existingSite = allSitesList.find(
            (s) => String(s.code || '').toUpperCase() === hndSiteCode,
          );
          if (!existingSite) {
            const latestSites = await apiFetch<any[]>('/sites').catch(() => []);
            existingSite = latestSites.find(
              (s) => String(s.code || '').toUpperCase() === hndSiteCode,
            );
          }
          if (existingSite) {
            resolvedSiteId = existingSite.id;
          } else {
            let targetProjectId =
              allProjects.find((p) => String(p.code || '').toUpperCase() === 'HND-JOBS')?.id ||
              allProjects.find((p) => p.customerId === cust.id)?.id ||
              '';
            if (!targetProjectId) {
              try {
                const hndProj = await apiFetch<any>('/projects', {
                  method: 'POST',
                  body: JSON.stringify({
                    code: 'HND-JOBS',
                    name: 'Handyman Service Jobs',
                    industryType: 'INTERIOR',
                    description: 'Umbrella project for Handyman client material tracking',
                  }),
                });
                targetProjectId = hndProj.id;
              } catch {
                const refreshedProjs = await apiFetch<any[]>('/projects').catch(() => []);
                targetProjectId =
                  refreshedProjs.find((p) => String(p.code || '').toUpperCase() === 'HND-JOBS')?.id ||
                  refreshedProjs[0]?.id ||
                  '';
              }
            }
            if (!targetProjectId) {
              throw new Error('Could not find or create a project for Handyman client site tracking.');
            }
            try {
              const createdHndSite = await apiFetch<any>('/sites', {
                method: 'POST',
                body: JSON.stringify({
                  projectId: targetProjectId,
                  code: hndSiteCode,
                  name: `${cust.name} (Handyman Client)`,
                  address: cust.siteAddress || cust.address || undefined,
                }),
              });
              resolvedSiteId = createdHndSite.id;
            } catch {
              const retrySites = await apiFetch<any[]>('/sites').catch(() => []);
              const found = retrySites.find(
                (s) => String(s.code || '').toUpperCase() === hndSiteCode,
              );
              if (!found) throw new Error(`Failed to resolve Handyman client site ${hndSiteCode}`);
              resolvedSiteId = found.id;
            }
          }
          resolvedSiteLabel = booking
            ? `${booking.jobCode} — ${cust.name} (Handyman)`
            : `${cust.code} — ${cust.name} (Handyman Client)`;
        }
      } else {
        const selectedSiteObj = sites.find((s) => s.id === siteId);
        if (selectedSiteObj?.autoProjectId) {
          const createdSite = await apiFetch<any>('/sites', {
            method: 'POST',
            body: JSON.stringify({
              projectId: selectedSiteObj.autoProjectId,
              code: `${selectedSiteObj.autoProjectCode || 'SITE'}-1`,
              name: `${selectedSiteObj.autoProjectName || 'Main'} Site`,
            }),
          });
          resolvedSiteId = createdSite.id;
          resolvedSiteLabel = `${createdSite.code} (${createdSite.name})`;
        } else if (selectedSiteObj) {
          resolvedSiteLabel = `${selectedSiteObj.code} (${selectedSiteObj.name})`;
        }
      }

      // 3. Record direct-to-site purchase with automatic today's date
      await apiFetch('/site-materials/purchases', {
        method: 'POST',
        body: JSON.stringify({
          purchaseDate: autoDate,
          siteId: resolvedSiteId,
          supplierId: resolvedSupplierId,
          purchaseRoute: 'SITE',
          paymentMode: paidNow ? paymentMode : undefined,
          paidNowAmount: paidNow ? amtNum : 0,
          notes:
            notes.trim() ||
            (paidNow
              ? `Direct supplier delivery (${paymentMode} paid)`
              : 'Direct supplier delivery on Udhar / Credit'),
          items: [
            {
              materialId: resolvedMaterialId,
              quantity: qtyNum,
              purchaseRate: calcRate,
              gstRate: 0,
            },
          ],
        }),
      });

      // 4. Direct delivery mode: consume on site right away so no unused warehouse stock builds up
      if (directUse) {
        await apiFetch('/site-materials/consumptions', {
          method: 'POST',
          body: JSON.stringify({
            consumptionDate: autoDate,
            siteId: resolvedSiteId,
            materialId: resolvedMaterialId,
            workActivity: 'Direct Supplier Delivery',
            consumedQty: qtyNum,
            remarks: notes.trim() || 'Direct supplier delivery to site — no stock kept',
          }),
        });
      }

      const payLabel = paidNow ? `Paid via ${paymentMode}` : 'Udhar / Supplier Balance';
      onSuccess(
        `Added ${qtyNum} ${resolvedUom} ${resolvedMaterialName} (${formatINR(amtNum)} • ${resolvedSupplierName} • ${payLabel}) to ${resolvedSiteLabel || 'site'}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add material');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <PackagePlus className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-950">Quick Add Material</h2>
              <p className="text-[11px] text-slate-500">
                Item* → Qty* → Site / Handyman Client* → Amount* • Date: {autoDate} (Auto)
              </p>
            </div>
          </div>
          <button
            type="button"
            tabIndex={-1}
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {/* 1. ITEM * */}
          <div>
            <label className="mb-1 flex items-center justify-between text-xs font-bold text-slate-700">
              <span>
                1. Item <span className="text-red-600">*</span>
              </span>
              {matchedMaterial ? (
                <span className="text-[10px] font-semibold text-emerald-700">
                  Existing: {matchedMaterial.sku} ({matchedMaterial.uom})
                </span>
              ) : itemText.trim() ? (
                <span className="text-[10px] font-medium text-amber-700">
                  New item will be auto-saved
                </span>
              ) : null}
            </label>
            <input
              ref={itemRef}
              list="quick-material-items"
              required
              value={itemText}
              onChange={(e) => handleItemChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (itemText.trim()) qtyRef.current?.focus();
                }
              }}
              placeholder="Type or pick item (e.g. Cement, Sand, Iron cutting blade)..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
            />
            <datalist id="quick-material-items">
              {materials.map((m) => (
                <option key={m.id} value={m.name}>
                  {m.sku} • {m.uom}
                </option>
              ))}
              {CONSTRUCTION_MATERIAL_PRESETS.filter(
                (p) => !materials.some((m) => m.name.toLowerCase() === p.name.toLowerCase()),
              ).map((p) => (
                <option key={p.name} value={p.name}>
                  Preset • {p.uom}
                </option>
              ))}
            </datalist>
          </div>

          {/* 2. QTY * & Unit */}
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-700">
                2. Quantity <span className="text-red-600">*</span>
              </label>
              <input
                ref={qtyRef}
                type="number"
                min="0.001"
                step="any"
                required
                value={qty}
                onChange={(e) => handleQtyChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (Number(qty) > 0) siteRef.current?.focus();
                  }
                }}
                placeholder="e.g. 50"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">Unit</label>
              <select
                tabIndex={-1}
                value={matchedMaterial ? matchedMaterial.uom : uom}
                disabled={Boolean(matchedMaterial)}
                onChange={(e) => setUom(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-sm disabled:opacity-75"
              >
                {STANDARD_UNITS.map((u) => (
                  <option key={u.code} value={u.code}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 3. SITE OR HANDYMAN CLIENT * */}
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              3. Site / Handyman Client <span className="text-red-600">*</span>
            </label>
            <select
              ref={siteRef}
              required
              value={siteId}
              onChange={(e) => setSiteId(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (siteId) {
                    amountRef.current?.focus();
                    amountRef.current?.select();
                  }
                }
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
            >
              <option value="">Select site or handyman client...</option>
              {sites.length > 0 && (
                <optgroup label="Construction & Renovation Sites">
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name}
                      {s.projectName ? ` (${s.projectName})` : ''}
                    </option>
                  ))}
                </optgroup>
              )}
              {handymanBookings.length > 0 && (
                <optgroup label="Handyman Service Jobs (Bookings)">
                  {handymanBookings.map((b) => (
                    <option key={`job-${b.id}`} value={`HANDYMAN_JOB::${b.id}`}>
                      {b.jobCode} — {b.customer?.name || 'Client'}: {b.title}
                    </option>
                  ))}
                </optgroup>
              )}
              {customers.length > 0 && (
                <optgroup label="Handyman Clients">
                  {customers.map((c) => (
                    <option key={`cust-${c.id}`} value={`HANDYMAN_CLIENT::${c.id}`}>
                      {c.code} — {c.name}
                      {c.phone ? ` (${c.phone})` : ''} [Handyman Client]
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          {/* 4. RATE FOR 1 UNIT & TOTAL AMOUNT * (₹ INR) */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Price for 1 {matchedMaterial?.uom || uom} (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={rateInput}
                onChange={(e) => handleRateChange(e.target.value)}
                placeholder="e.g. 450 per 1"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                4. Total Amount (₹ INR) <span className="text-red-600">*</span>
              </label>
              <input
                ref={amountRef}
                type="number"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(e) => handleAmountChange(e.target.value)}
                placeholder="Total ₹ (Enter)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
              />
            </div>
          </div>
          {qtyNum > 0 && amtNum > 0 && (
            <div className="rounded-lg bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-700">
              {qtyNum} {matchedMaterial?.uom || uom} × {formatINR(unitRate)} (per 1 {matchedMaterial?.uom || uom}) ={' '}
              <span className="font-extrabold text-slate-950">{formatINR(amtNum)}</span>
            </div>
          )}

          {/* Always-visible Supplier (auto-saves new name) & Udhar vs Paid Now */}
          <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="col-span-2">
              <label className="mb-1 flex items-center justify-between font-bold text-slate-700">
                <span>Supplier (Pick or Type New)</span>
                {matchedSupplier ? (
                  <span className="text-[10px] font-semibold text-emerald-700">
                    {matchedSupplier.code}
                    {Number(supplierBalances[matchedSupplier.id] || 0) > 0
                      ? ` • Existing Udhar: ${formatINR(supplierBalances[matchedSupplier.id])}`
                      : ''}
                  </span>
                ) : supplierText.trim() ? (
                  <span className="text-[10px] font-medium text-amber-700">
                    New supplier will be auto-saved
                  </span>
                ) : null}
              </label>
              <input
                list="quick-material-suppliers"
                value={supplierText}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setSupplierText(e.target.value)}
                placeholder="Type new supplier name or pick existing..."
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium focus:border-amber-500 focus:outline-none"
              />
              <datalist id="quick-material-suppliers">
                {suppliers.map((sup) => (
                  <option key={sup.id} value={sup.name}>
                    {sup.code}
                    {Number(supplierBalances[sup.id] || 0) > 0
                      ? ` • Udhar: ${formatINR(supplierBalances[sup.id])}`
                      : ''}
                  </option>
                ))}
              </datalist>
            </div>

            <div className="col-span-2">
              <label className="mb-1 block font-bold text-slate-700">Payment Status</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setPaidNow(false)}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-bold transition ${
                    !paidNow
                      ? 'border-amber-600 bg-amber-100 text-amber-950 shadow-sm'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Udhar / Credit (Not Paid)
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setPaidNow(true)}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-bold transition ${
                    paidNow
                      ? 'border-emerald-600 bg-emerald-100 text-emerald-950 shadow-sm'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Paid Now (Cash / UPI)
                </button>
              </div>
            </div>

            {paidNow ? (
              <div className="col-span-2">
                <label className="mb-1 block font-bold text-slate-700">Payment Mode</label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value as any)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium"
                >
                  {PAYMENT_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="col-span-2 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] font-semibold text-amber-900">
                Udhar / Credit: {amtNum > 0 ? formatINR(amtNum) : '₹0.00'} will be added to{' '}
                {matchedSupplier?.name || supplierText.trim() || 'Local Cash Supplier'}&apos;s Supplier Balance.
              </div>
            )}

            <div className="col-span-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-semibold text-slate-700">
                <input
                  tabIndex={-1}
                  type="checkbox"
                  checked={directUse}
                  onChange={(e) => setDirectUse(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>
                  Direct Site Delivery &amp; Use (No Stock Kept)
                  <span className="block text-[10px] font-normal text-slate-500">
                    Expenses directly to site cost so unused Inventory Valuation stays ₹0
                  </span>
                </span>
              </label>
            </div>

            <div className="col-span-2">
              <input
                tabIndex={-1}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Bill / reference note (optional)"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              tabIndex={-1}
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              <PackagePlus className="h-3.5 w-3.5" />
              {submitting ? 'Saving...' : 'Save Material (Enter)'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
