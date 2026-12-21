'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  ESTIMATE_WORK_CATEGORIES,
  ESTIMATION_UNITS,
  roundInr,
  roundQty,
} from '@buildtrack/shared';
import { formatINR } from '@/lib/api';

export interface EstimateWorkItemDrawerProps {
  estimate: any;
  item: any;
  itemsList: any[];
  busy?: boolean;
  onClose: () => void;
  onSelectItem: (item: any) => void;
  onSaveItem: (itemId: string, payload: Record<string, any>) => Promise<void>;
  onDuplicateItem: (itemId: string) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
}

export function EstimateWorkItemDrawer({
  estimate,
  item,
  itemsList,
  busy = false,
  onClose,
  onSelectItem,
  onSaveItem,
  onDuplicateItem,
  onDeleteItem,
}: EstimateWorkItemDrawerProps) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Local editable form state populated from the selected item
  const [slNo, setSlNo] = useState('');
  const [workCategory, setWorkCategory] = useState('Miscellaneous');
  const [ksrbCode, setKsrbCode] = useState('');
  const [floorName, setFloorName] = useState('');
  const [nameOfWork, setNameOfWork] = useState('');
  const [fullDescription, setFullDescription] = useState('');
  const [specifications, setSpecifications] = useState('');
  const [unit, setUnit] = useState('CMT');

  const [measurementMethod, setMeasurementMethod] = useState<'DIRECT' | 'DIMENSIONS'>('DIRECT');
  const [quantity, setQuantity] = useState('0');
  const [dimLength, setDimLength] = useState('0');
  const [dimWidth, setDimWidth] = useState('0');
  const [dimHeight, setDimHeight] = useState('0');
  const [dimDepth, setDimDepth] = useState('0');
  const [dimCount, setDimCount] = useState('1');
  const [measurementNotes, setMeasurementNotes] = useState('');

  const [materialRate, setMaterialRate] = useState('0');
  const [labourRate, setLabourRate] = useState('0');
  const [equipmentRate, setEquipmentRate] = useState('0');
  const [gstPercent, setGstPercent] = useState('0');
  const [gstIncludedInRate, setGstIncludedInRate] = useState(false);

  const syncFromItem = (src: any) => {
    setSlNo(String(src.slNo || ''));
    setWorkCategory(src.workCategory || src.sectionName || 'Miscellaneous');
    setKsrbCode(src.ksrbCode || '');
    setFloorName(src.floorName || '');
    setNameOfWork(src.nameOfWork || '');
    setFullDescription(src.fullDescription || src.nameOfWork || '');
    setSpecifications(src.specifications || '');
    setUnit(src.unit || 'NOS');
    setMeasurementMethod((src.measurementMethod as 'DIRECT' | 'DIMENSIONS') || 'DIRECT');
    setQuantity(String(src.quantity ?? 0));
    setDimLength(String(src.dimLength ?? 0));
    setDimWidth(String(src.dimWidth ?? 0));
    setDimHeight(String(src.dimHeight ?? 0));
    setDimDepth(String(src.dimDepth ?? 0));
    setDimCount(String(src.dimCount ?? 1));
    setMeasurementNotes(src.measurementNotes || '');
    const mR = Number(src.materialRate || 0);
    const lR = Number(src.labourRate || 0);
    const eR = Number(src.equipmentRate || 0);
    // Preserve total rate cleanly if components were zero (e.g. direct Excel import)
    const totR = Number(src.rate || 0);
    setMaterialRate(String(mR === 0 && lR === 0 && eR === 0 && totR > 0 ? totR : mR));
    setLabourRate(String(lR));
    setEquipmentRate(String(eR));
    setGstPercent(String(src.gstPercent ?? 0));
    setGstIncludedInRate(Boolean(src.gstIncludedInRate));
  };

  useEffect(() => {
    if (item) {
      syncFromItem(item);
      setEditing(false);
      setConfirmDelete(false);
    }
  }, [item]);

  // Dimension-based auto-calculation
  const dimComputedQty = useMemo(() => {
    const l = Number(dimLength || 0);
    const w = Number(dimWidth || 0);
    const h = Number(dimHeight || 0);
    const d = Number(dimDepth || 0);
    const n = Math.max(0, Number(dimCount || 1));
    if (l <= 0 && w <= 0 && h <= 0 && d <= 0) return Number(quantity || 0);
    const lenF = l > 0 ? l : 1;
    const widF = w > 0 ? w : 1;
    const htOrDepF = d > 0 ? d : h > 0 ? h : 1;
    return roundQty(lenF * widF * htOrDepF * (n > 0 ? n : 1), 3);
  }, [dimLength, dimWidth, dimHeight, dimDepth, dimCount, quantity]);

  const effectiveQty = measurementMethod === 'DIMENSIONS' ? dimComputedQty : Number(quantity || 0);
  const matR = roundInr(Number(materialRate || 0));
  const labR = roundInr(Number(labourRate || 0));
  const eqR = roundInr(Number(equipmentRate || 0));
  const totalRate = roundInr(matR + labR + eqR);

  const materialCost = roundInr(effectiveQty * matR);
  const labourCost = roundInr(effectiveQty * labR);
  const otherCost = roundInr(effectiveQty * eqR);
  const totalAmount = item.isPercentageItem
    ? Number(item.amount || 0)
    : effectiveQty > 0 && totalRate > 0
      ? roundInr(effectiveQty * totalRate)
      : roundInr(Number(item.amount || 0));

  const gstPct = Math.max(0, Number(gstPercent || 0));
  const gstAmount =
    gstPct > 0
      ? gstIncludedInRate
        ? roundInr(totalAmount - totalAmount / (1 + gstPct / 100))
        : roundInr((totalAmount * gstPct) / 100)
      : 0;
  const finalAmount = gstIncludedInRate ? totalAmount : roundInr(totalAmount + gstAmount);

  const currentIdx = itemsList.findIndex((x) => x.id === item.id);
  const prevItem = currentIdx > 0 ? itemsList[currentIdx - 1] : null;
  const nextItem = currentIdx >= 0 && currentIdx < itemsList.length - 1 ? itemsList[currentIdx + 1] : null;

  const handleSave = async () => {
    await onSaveItem(item.id, {
      slNo,
      workCategory,
      ksrbCode: ksrbCode.trim() || undefined,
      floorName: floorName.trim() || undefined,
      nameOfWork: nameOfWork.trim(),
      fullDescription: fullDescription.trim() || nameOfWork.trim(),
      specifications: specifications.trim() || undefined,
      unit: unit.trim() || 'NOS',
      measurementMethod,
      quantity: effectiveQty,
      dimLength: Number(dimLength || 0),
      dimWidth: Number(dimWidth || 0),
      dimHeight: Number(dimHeight || 0),
      dimDepth: Number(dimDepth || 0),
      dimCount: Number(dimCount || 1),
      measurementNotes: measurementNotes.trim() || undefined,
      materialRate: matR,
      labourRate: labR,
      equipmentRate: eqR,
      rate: totalRate,
      amount: totalAmount,
      gstPercent: gstPct,
      gstIncludedInRate,
    });
    setEditing(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        {/* Sticky Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-950 px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-semibold hover:bg-slate-700"
            >
              <X className="h-3.5 w-3.5" /> Back
            </button>
            <div>
              <div className="text-[11px] text-amber-400 font-bold">
                {estimate.estimateNumber} • SL NO: {slNo || '-'} {ksrbCode ? `• ${ksrbCode}` : ''}
              </div>
              <div className="text-sm font-bold">{workCategory} Details</div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              disabled={!prevItem}
              onClick={() => prevItem && onSelectItem(prevItem)}
              className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 font-semibold hover:bg-slate-800 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Previous Item
            </button>
            <button
              type="button"
              disabled={!nextItem}
              onClick={() => nextItem && onSelectItem(nextItem)}
              className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 font-semibold hover:bg-slate-800 disabled:opacity-40"
            >
              Next Item <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {!editing ? (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-3 py-1.5 font-bold text-white hover:bg-slate-800"
              >
                <Edit3 className="h-3.5 w-3.5" /> Edit
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busy || !nameOfWork.trim()}
                  onClick={handleSave}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" /> Save Changes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    syncFromItem(item);
                    setEditing(false);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
              </>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => onDuplicateItem(item.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-100"
            >
              <Copy className="h-3.5 w-3.5" /> Duplicate Item
            </button>
          </div>

          <div>
            {!confirmDelete ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-white px-3 py-1.5 font-semibold text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete Item
              </button>
            ) : (
              <div className="flex items-center gap-1.5 rounded-lg border border-red-400 bg-red-50 px-2.5 py-1">
                <span className="font-bold text-red-800">Delete this item?</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onDeleteItem(item.id)}
                  className="rounded bg-red-600 px-2 py-0.5 font-bold text-white"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded border bg-white px-2 py-0.5 font-semibold"
                >
                  No
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Scrollable 5-Section Detail Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* SECTION A: WORK ITEM INFORMATION */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <h3 className="border-b border-slate-100 pb-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-800">
              A. Work Item Information
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-slate-500">Serial Number (SL NO.)</label>
                {editing ? (
                  <input value={slNo} onChange={(e) => setSlNo(e.target.value)} className="w-full rounded border px-2.5 py-1.5 font-mono font-bold" />
                ) : (
                  <div className="font-mono font-bold text-slate-900">{slNo || '-'}</div>
                )}
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-500">Work Category</label>
                {editing ? (
                  <select value={workCategory} onChange={(e) => setWorkCategory(e.target.value)} className="w-full rounded border px-2.5 py-1.5 font-semibold">
                    {ESTIMATE_WORK_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                ) : (
                  <div className="font-bold text-amber-800">{workCategory}</div>
                )}
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-500">KSRB Reference Number</label>
                {editing ? (
                  <input value={ksrbCode} onChange={(e) => setKsrbCode(e.target.value)} placeholder="e.g. KSRB 2-1" className="w-full rounded border px-2.5 py-1.5 font-mono" />
                ) : (
                  <div className="font-mono text-slate-900">{ksrbCode || '—'}</div>
                )}
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-500">Floor</label>
                {editing ? (
                  <input value={floorName} onChange={(e) => setFloorName(e.target.value)} placeholder="Ground Floor / First Floor" className="w-full rounded border px-2.5 py-1.5" />
                ) : (
                  <div className="text-slate-900">{floorName || 'General / All Floors'}</div>
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-slate-500">Work Name (Main Table Heading)</label>
                {editing ? (
                  <input value={nameOfWork} onChange={(e) => setNameOfWork(e.target.value)} className="w-full rounded border px-2.5 py-1.5 font-bold" />
                ) : (
                  <div className="font-bold text-slate-950 whitespace-pre-wrap break-words leading-relaxed">{nameOfWork}</div>
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-slate-500">Full Work Description (Untruncated)</label>
                {editing ? (
                  <textarea rows={3} value={fullDescription} onChange={(e) => setFullDescription(e.target.value)} className="w-full rounded border px-2.5 py-1.5" />
                ) : (
                  <div className="rounded-lg bg-slate-50 p-3 text-slate-800 whitespace-pre-wrap break-words leading-relaxed">
                    {fullDescription || nameOfWork}
                  </div>
                )}
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-500">Technical Specifications</label>
                {editing ? (
                  <input value={specifications} onChange={(e) => setSpecifications(e.target.value)} placeholder="Mix grade, brand, lead/lift..." className="w-full rounded border px-2.5 py-1.5" />
                ) : (
                  <div className="text-slate-700 whitespace-pre-wrap">{specifications || 'Standard IS / KSRB specifications'}</div>
                )}
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-500">Measurement Unit</label>
                {editing ? (
                  <select value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full rounded border px-2.5 py-1.5 font-bold">
                    {ESTIMATION_UNITS.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                ) : (
                  <div className="font-bold text-slate-900">{unit}</div>
                )}
              </div>
            </div>
          </section>

          {/* SECTION B: QUANTITY DETAILS */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800">
                B. Quantity Details
              </h3>
              {editing && (
                <select
                  value={measurementMethod}
                  onChange={(e) => setMeasurementMethod(e.target.value as 'DIRECT' | 'DIMENSIONS')}
                  className="rounded border px-2 py-1 text-[11px] font-bold"
                >
                  <option value="DIRECT">Direct Quantity Entry</option>
                  <option value="DIMENSIONS">Calculate from Dimensions (L × W × H/D × No.)</option>
                </select>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-semibold text-slate-500">Quantity</label>
                {editing && measurementMethod === 'DIRECT' ? (
                  <input type="number" step="any" min="0" value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-full rounded border px-2.5 py-1.5 font-extrabold text-slate-950" />
                ) : (
                  <div className="text-base font-extrabold text-slate-950">{effectiveQty} {unit}</div>
                )}
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-500">Measurement Method</label>
                <div className="font-semibold text-slate-800">
                  {measurementMethod === 'DIMENSIONS' ? 'Dimension Formula (L×W×H/D×N)' : 'Direct Quantity Entry'}
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-500">Unit</label>
                <div className="font-bold text-slate-900">{unit}</div>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-5 rounded-lg border border-slate-100 bg-slate-50 p-3">
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-slate-500">Length</label>
                {editing ? (
                  <input type="number" step="any" value={dimLength} onChange={(e) => setDimLength(e.target.value)} className="w-full rounded border bg-white px-2 py-1" />
                ) : (
                  <div className="font-mono font-semibold">{dimLength}</div>
                )}
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-slate-500">Width</label>
                {editing ? (
                  <input type="number" step="any" value={dimWidth} onChange={(e) => setDimWidth(e.target.value)} className="w-full rounded border bg-white px-2 py-1" />
                ) : (
                  <div className="font-mono font-semibold">{dimWidth}</div>
                )}
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-slate-500">Height</label>
                {editing ? (
                  <input type="number" step="any" value={dimHeight} onChange={(e) => setDimHeight(e.target.value)} className="w-full rounded border bg-white px-2 py-1" />
                ) : (
                  <div className="font-mono font-semibold">{dimHeight}</div>
                )}
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-slate-500">Depth</label>
                {editing ? (
                  <input type="number" step="any" value={dimDepth} onChange={(e) => setDimDepth(e.target.value)} className="w-full rounded border bg-white px-2 py-1" />
                ) : (
                  <div className="font-mono font-semibold">{dimDepth}</div>
                )}
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-slate-500">Number (Nos.)</label>
                {editing ? (
                  <input type="number" step="any" value={dimCount} onChange={(e) => setDimCount(e.target.value)} className="w-full rounded border bg-white px-2 py-1 font-bold" />
                ) : (
                  <div className="font-mono font-bold">{dimCount}</div>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-500">Measurement Notes</label>
              {editing ? (
                <input value={measurementNotes} onChange={(e) => setMeasurementNotes(e.target.value)} placeholder="e.g. Lift up to 1.5m, ordinary soil..." className="w-full rounded border px-2.5 py-1.5" />
              ) : (
                <div className="text-slate-600">{measurementNotes || '—'}</div>
              )}
            </div>
          </section>

          {/* SECTION C: RATE DETAILS */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <h3 className="border-b border-slate-100 pb-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-800">
              C. Rate Details (Total Rate = Material + Labour + Equipment/Other)
            </h3>
            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block font-semibold text-slate-500">Material Rate (₹)</label>
                {editing ? (
                  <input type="number" step="0.01" min="0" value={materialRate} onChange={(e) => setMaterialRate(e.target.value)} className="w-full rounded border px-2 py-1.5 font-bold" />
                ) : (
                  <div className="font-bold text-slate-900">{formatINR(matR)}</div>
                )}
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-500">Labour Rate (₹)</label>
                {editing ? (
                  <input type="number" step="0.01" min="0" value={labourRate} onChange={(e) => setLabourRate(e.target.value)} className="w-full rounded border px-2 py-1.5 font-bold" />
                ) : (
                  <div className="font-bold text-slate-900">{formatINR(labR)}</div>
                )}
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-500">Equipment / Other Rate (₹)</label>
                {editing ? (
                  <input type="number" step="0.01" min="0" value={equipmentRate} onChange={(e) => setEquipmentRate(e.target.value)} className="w-full rounded border px-2 py-1.5 font-bold" />
                ) : (
                  <div className="font-bold text-slate-900">{formatINR(eqR)}</div>
                )}
              </div>
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5">
                <label className="block text-[10px] font-bold uppercase text-amber-800">Total Rate (₹)</label>
                <div className="text-sm font-extrabold text-slate-950">{formatINR(totalRate)}</div>
              </div>
            </div>
          </section>

          {/* SECTION D: AMOUNT CALCULATION */}
          <section className="rounded-xl border border-slate-900 bg-slate-950 p-4 text-white space-y-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wide text-amber-400">
              D. Amount Calculation (Amount = Quantity × Total Rate)
            </h3>
            <div className="grid gap-3 sm:grid-cols-3 pt-1">
              <div>
                <div className="text-[10px] text-slate-400">Quantity</div>
                <div className="text-sm font-bold">{effectiveQty} {unit}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Rate</div>
                <div className="text-sm font-bold">{formatINR(totalRate)}</div>
              </div>
              <div>
                <div className="text-[10px] text-amber-300">Amount</div>
                <div className="text-lg font-extrabold text-amber-400">{formatINR(totalAmount)}</div>
              </div>
            </div>
          </section>

          {/* SECTION E: FINANCIAL INFORMATION */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <h3 className="border-b border-slate-100 pb-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-800">
              E. Financial Information
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <div className="text-slate-500">Material Cost</div>
                <div className="font-bold text-slate-900">{formatINR(materialCost)}</div>
              </div>
              <div>
                <div className="text-slate-500">Labour Cost</div>
                <div className="font-bold text-slate-900">{formatINR(labourCost)}</div>
              </div>
              <div>
                <div className="text-slate-500">Other / Equipment Cost</div>
                <div className="font-bold text-slate-900">{formatINR(otherCost)}</div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 border-t border-slate-100 pt-3 items-center">
              <div>
                <label className="mb-1 block font-semibold text-slate-500">Item GST %</label>
                {editing ? (
                  <input type="number" step="0.5" min="0" value={gstPercent} onChange={(e) => setGstPercent(e.target.value)} className="w-full rounded border px-2 py-1" />
                ) : (
                  <div className="font-semibold">{gstPct}%</div>
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    disabled={!editing}
                    checked={gstIncludedInRate}
                    onChange={(e) => setGstIncludedInRate(e.target.checked)}
                  />
                  <span>Rate already includes GST (do not apply GST twice)</span>
                </label>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 rounded-lg bg-slate-50 p-3">
              <div>
                <div className="text-slate-500">Base Amount</div>
                <div className="font-bold text-slate-900">{formatINR(totalAmount)}</div>
              </div>
              <div>
                <div className="text-slate-500">{gstIncludedInRate ? 'Included GST' : `GST (${gstPct}%)`}</div>
                <div className="font-bold text-slate-900">{formatINR(gstAmount)}</div>
              </div>
              <div>
                <div className="font-bold text-emerald-800">Final Amount</div>
                <div className="text-base font-extrabold text-emerald-700">{formatINR(finalAmount)}</div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
