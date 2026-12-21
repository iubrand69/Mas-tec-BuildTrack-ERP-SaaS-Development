'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Layers,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  TURNKEY_DEFAULT_MILESTONES,
  TURNKEY_SCOPE_STAGES,
  TURNKEY_SCOPE_STATUSES,
  TurnkeyScopeStatus,
} from '@buildtrack/shared';
import { formatINR } from '@/lib/api';

export interface TurnkeyPackageState {
  chargeableAreaSqFt: number;
  ratePerSqFt: number;
  approvedAdditionalWork: number;
  additionalWorkDescription: string;
  buildingType: string;
  numberOfFloors: number;
  floorAreas: Array<{ floor: string; areaSqFt: number }>;
  projectDuration: string;
  warrantyPeriod: string;
  defectLiabilityTerms: string;
  electricalInclusionsNote: string;
  plumbingInclusionsNote: string;
  scopeMatrix: Array<{
    stageCode: string;
    stageTitle: string;
    itemName: string;
    status: TurnkeyScopeStatus;
    notes: string;
  }>;
  exclusionsMatrix: Array<{
    itemName: string;
    status: string;
    notes: string;
  }>;
  internalBreakdown: {
    materialCost: number;
    labourCost: number;
    electricalCost: number;
    plumbingCost: number;
    flooringCost: number;
    doorsWindowsCost: number;
    finishingCost: number;
    contractorPayments: number;
    otherExpenses: number;
  };
}

export function TurnkeyPackageBuilder({
  turnkey,
  onChange,
  materialSpecScheduleId,
  onSelectMaterialSpec,
  materialSchedules,
  paymentSchedule,
  onChangePaymentSchedule,
  grandTotal,
  onApplyTurnkeySummaryToLines,
}: {
  turnkey: TurnkeyPackageState;
  onChange: (next: TurnkeyPackageState) => void;
  materialSpecScheduleId: string;
  onSelectMaterialSpec: (id: string) => void;
  materialSchedules: any[];
  paymentSchedule: Array<{ milestone: string; percent: number }>;
  onChangePaymentSchedule: (next: Array<{ milestone: string; percent: number }>) => void;
  grandTotal: number;
  onApplyTurnkeySummaryToLines: (
    areaSqFt: number,
    ratePerSqFt: number,
    additionalWork: number,
    additionalDesc: string,
  ) => void;
}) {
  const [expandedStage, setExpandedStage] = useState<string>('STAGE_1_FOUNDATION');
  const [showExclusions, setShowExclusions] = useState(true);

  const area = Math.max(0, Number(turnkey.chargeableAreaSqFt || 0));
  const rate = Math.max(0, Number(turnkey.ratePerSqFt || 0));
  const addWork = Math.max(0, Number(turnkey.approvedAdditionalWork || 0));
  const baseContract = Math.round(area * rate * 100) / 100;
  const pctSum = Math.round(paymentSchedule.reduce((s, m) => s + Number(m.percent || 0), 0) * 100) / 100;

  const selectedSpec = materialSchedules.find((s) => s.id === materialSpecScheduleId) || null;

  const setField = (patch: Partial<TurnkeyPackageState>) => {
    const next = { ...turnkey, ...patch };
    onChange(next);
    if (
      patch.chargeableAreaSqFt !== undefined ||
      patch.ratePerSqFt !== undefined ||
      patch.approvedAdditionalWork !== undefined ||
      patch.additionalWorkDescription !== undefined
    ) {
      onApplyTurnkeySummaryToLines(
        Number(next.chargeableAreaSqFt || 0),
        Number(next.ratePerSqFt || 0),
        Number(next.approvedAdditionalWork || 0),
        next.additionalWorkDescription || '',
      );
    }
  };

  const updateScopeRow = (
    stageCode: string,
    itemName: string,
    patch: Partial<{ status: TurnkeyScopeStatus; notes: string }>,
  ) => {
    const nextMatrix = turnkey.scopeMatrix.map((r) =>
      r.stageCode === stageCode && r.itemName === itemName ? { ...r, ...patch } : r,
    );
    setField({ scopeMatrix: nextMatrix });
  };

  const setStageAllStatus = (stageCode: string, status: TurnkeyScopeStatus) => {
    const nextMatrix = turnkey.scopeMatrix.map((r) =>
      r.stageCode === stageCode ? { ...r, status } : r,
    );
    setField({ scopeMatrix: nextMatrix });
  };

  return (
    <div className="space-y-5 text-xs">
      {/* 1. TURNKEY PACKAGE RATE & AREA CALCULATOR */}
      <div className="rounded-xl border-2 border-amber-400 bg-amber-50/40 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-950">
              FOUNDATION TO FINAL HANDOVER — COMPLETE TURNKEY CONSTRUCTION PACKAGE
            </h3>
            <p className="text-slate-600">
              Enter total chargeable construction area (Sq. Ft.) &amp; all-inclusive turnkey rate per Sq. Ft. — scope, material report, milestones &amp; contract totals calculate live.
            </p>
          </div>
          <div className="rounded-lg bg-slate-950 px-4 py-2 text-right text-white">
            <div className="text-[10px] text-amber-400 font-bold uppercase">Base Contract Amount</div>
            <div className="text-base font-extrabold">{formatINR(baseContract)}</div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block font-bold text-slate-700">Total Chargeable Area (Sq. Ft.) *</label>
            <input
              type="number"
              min="0"
              step="any"
              value={turnkey.chargeableAreaSqFt}
              onChange={(e) => setField({ chargeableAreaSqFt: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-extrabold text-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold text-slate-700">All-Inclusive Rate Per Sq. Ft. (₹) *</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={turnkey.ratePerSqFt}
              onChange={(e) => setField({ ratePerSqFt: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-extrabold text-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Approved Additional Work (₹ Optional)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={turnkey.approvedAdditionalWork}
              onChange={(e) => setField({ approvedAdditionalWork: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-bold"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Additional Work Description</label>
            <input
              value={turnkey.additionalWorkDescription}
              onChange={(e) => setField({ additionalWorkDescription: e.target.value })}
              placeholder="e.g. Sump / Compound / Elevation upgrade"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Building Type</label>
            <input
              value={turnkey.buildingType}
              onChange={(e) => setField({ buildingType: e.target.value })}
              placeholder="e.g. Residential Villa G+1"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Number of Floors</label>
            <input
              type="number"
              min="1"
              value={turnkey.numberOfFloors}
              onChange={(e) => setField({ numberOfFloors: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Project Duration</label>
            <input
              value={turnkey.projectDuration}
              onChange={(e) => setField({ projectDuration: e.target.value })}
              placeholder="e.g. 12 Months from Commencement"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Structural &amp; Work Warranty</label>
            <input
              value={turnkey.warrantyPeriod}
              onChange={(e) => setField({ warrantyPeriod: e.target.value })}
              placeholder="e.g. 10 Years Structural / 1 Year Waterproofing"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="mb-1 block font-semibold text-slate-700">Defect Liability Terms</label>
            <input
              value={turnkey.defectLiabilityTerms}
              onChange={(e) => setField({ defectLiabilityTerms: e.target.value })}
              placeholder="e.g. 12 months defect liability period after final handover for agreed workmanship defects."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            />
          </div>
        </div>

        {/* Floor-wise Area Breakdown */}
        <div className="rounded-lg border border-amber-200 bg-white p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-slate-900">Floor-wise Construction Area Breakdown (Sq. Ft.)</strong>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const total = turnkey.floorAreas.reduce((s, f) => s + Number(f.areaSqFt || 0), 0);
                  setField({ chargeableAreaSqFt: total, numberOfFloors: turnkey.floorAreas.length });
                }}
                className="rounded border border-amber-400 bg-amber-50 px-2.5 py-1 font-bold text-amber-900"
              >
                Use Floor Sum ({turnkey.floorAreas.reduce((s, f) => s + Number(f.areaSqFt || 0), 0)} Sq. Ft.)
              </button>
              <button
                type="button"
                onClick={() =>
                  setField({
                    floorAreas: [...turnkey.floorAreas, { floor: `Floor ${turnkey.floorAreas.length + 1}`, areaSqFt: 1000 }],
                  })
                }
                className="inline-flex items-center gap-1 rounded bg-slate-950 px-2.5 py-1 font-bold text-white"
              >
                <Plus className="h-3 w-3" /> Add Floor
              </button>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {turnkey.floorAreas.map((fl, fIdx) => (
              <div key={fIdx} className="flex items-center gap-1.5 rounded border p-1.5 bg-slate-50">
                <input
                  value={fl.floor}
                  onChange={(e) => {
                    const next = [...turnkey.floorAreas];
                    next[fIdx] = { ...fl, floor: e.target.value };
                    setField({ floorAreas: next });
                  }}
                  className="w-1/2 rounded border bg-white px-2 py-1 font-semibold"
                />
                <input
                  type="number"
                  min="0"
                  value={fl.areaSqFt}
                  onChange={(e) => {
                    const next = [...turnkey.floorAreas];
                    next[fIdx] = { ...fl, areaSqFt: Number(e.target.value) };
                    setField({ floorAreas: next });
                  }}
                  className="w-1/3 rounded border bg-white px-2 py-1 text-right font-bold"
                />
                <button
                  type="button"
                  onClick={() =>
                    setField({ floorAreas: turnkey.floorAreas.filter((_, idx) => idx !== fIdx) })
                  }
                  className="text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 2. CLIENT MATERIAL SELECTION REPORT LINKER (APPENDIX A) */}
      <div className="rounded-xl border border-blue-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <ClipboardCheck className="h-4 w-4 text-blue-600" />
              Attach Client Material Selection Report (Appendix A)
            </h3>
            <p className="text-slate-500">
              Links approved brands, grades, sizes, colours &amp; finishes into the Turnkey Quotation PDF without exposing internal purchase prices.
            </p>
          </div>
          <select
            value={materialSpecScheduleId}
            onChange={(e) => onSelectMaterialSpec(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-semibold sm:w-auto sm:min-w-[280px]"
          >
            <option value="">No Material Selection Schedule Linked</option>
            {materialSchedules.map((ms) => (
              <option key={ms.id} value={ms.id}>
                {ms.scheduleNumber} — {ms.title} [{ms.status} • {(ms.items || []).length} items]
              </option>
            ))}
          </select>
        </div>

        {selectedSpec && (
          <div className="rounded-lg border border-blue-100 bg-blue-50/40 p-3 space-y-2">
            <div className="font-bold text-blue-950">
              Linked Appendix A: {selectedSpec.scheduleNumber} — {selectedSpec.title} (Rev V{selectedSpec.revisionNumber} • {selectedSpec.status})
            </div>
            <div className="max-h-36 overflow-x-auto overflow-y-auto rounded border bg-white">
              <table className="w-full min-w-[480px] text-left text-[11px]">
                <thead className="border-b bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="p-1.5">Stage</th>
                    <th className="p-1.5">Material</th>
                    <th className="p-1.5">Brand</th>
                    <th className="p-1.5">Grade / Size / Finish</th>
                    <th className="p-1.5">Application</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(selectedSpec.items || [])
                    .filter((x: any) => !x.isAlternative)
                    .map((mi: any) => (
                      <tr key={mi.id}>
                        <td className="p-1.5 font-semibold text-blue-800">{mi.materialCategory}</td>
                        <td className="p-1.5 font-bold">{mi.materialName}</td>
                        <td className="p-1.5">{mi.brandName || '-'}</td>
                        <td className="p-1.5">{[mi.grade, mi.size, mi.colour, mi.finish].filter(Boolean).join(' | ') || '-'}</td>
                        <td className="p-1.5">{mi.applicationArea || '-'}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* 3. FOUNDATION-TO-HANDOVER 12-STAGE SCOPE CONTROL MATRIX */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <Layers className="h-4 w-4 text-amber-600" />
            All-Inclusive Construction Scope Matrix (12 Stages — Confirm Before Finalizing)
          </h3>
          <p className="text-slate-500">
            Confirm each activity as Included in Per Sq. Ft. Rate, Excluded, Optional Upgrade, Separately Charged, or Client Supplied.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Electrical Fixtures &amp; Appliances Inclusion Definition</label>
            <input
              value={turnkey.electricalInclusionsNote}
              onChange={(e) => setField({ electricalInclusionsNote: e.target.value })}
              placeholder="e.g. Concealed wiring, switches & DB included; Decorative lights, fans & appliances excluded."
              className="w-full rounded border border-slate-300 px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Plumbing Tanks, Pumps, Geysers &amp; Premium Sanitary Definition</label>
            <input
              value={turnkey.plumbingInclusionsNote}
              onChange={(e) => setField({ plumbingInclusionsNote: e.target.value })}
              placeholder="e.g. Standard sanitary fixtures & 1000L tank included; Pressure pump & solar geyser optional."
              className="w-full rounded border border-slate-300 px-2.5 py-1.5"
            />
          </div>
        </div>

        <div className="space-y-2">
          {TURNKEY_SCOPE_STAGES.map((st) => {
            const stRows = turnkey.scopeMatrix.filter((r) => r.stageCode === st.stageCode);
            const includedCnt = stRows.filter((r) => r.status === 'INCLUDED').length;
            const isOpen = expandedStage === st.stageCode;
            return (
              <div key={st.stageCode} className="rounded-lg border border-slate-200 overflow-hidden">
                <div
                  onClick={() => setExpandedStage(isOpen ? '' : st.stageCode)}
                  className="flex flex-wrap items-center justify-between gap-2 cursor-pointer bg-slate-50 px-3 py-2.5 hover:bg-slate-100"
                >
                  <div className="flex items-center gap-2">
                    {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    <span className="font-bold text-slate-900">{st.stageTitle}</span>
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      {includedCnt}/{stRows.length} Included
                    </span>
                  </div>
                  <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setStageAllStatus(st.stageCode, 'INCLUDED')}
                      className="rounded border bg-white px-2 py-0.5 text-[10px] font-semibold hover:bg-emerald-50"
                    >
                      Include All
                    </button>
                    <button
                      type="button"
                      onClick={() => setStageAllStatus(st.stageCode, 'EXCLUDED')}
                      className="rounded border bg-white px-2 py-0.5 text-[10px] font-semibold text-red-700 hover:bg-red-50"
                    >
                      Exclude All
                    </button>
                  </div>
                </div>
                {isOpen && (
                  <div className="divide-y divide-slate-100 bg-white">
                    {stRows.map((row) => (
                      <div key={row.itemName} className="grid gap-2 sm:grid-cols-12 items-center px-3 py-2">
                        <div className="sm:col-span-5 font-medium text-slate-900">{row.itemName}</div>
                        <div className="sm:col-span-4">
                          <select
                            value={row.status}
                            onChange={(e) =>
                              updateScopeRow(st.stageCode, row.itemName, { status: e.target.value as TurnkeyScopeStatus })
                            }
                            className="w-full rounded border border-slate-300 px-2 py-1 font-semibold"
                          >
                            {TURNKEY_SCOPE_STATUSES.map((opt) => (
                              <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-3">
                          <input
                            value={row.notes}
                            onChange={(e) => updateScopeRow(st.stageCode, row.itemName, { notes: e.target.value })}
                            placeholder="Spec / condition note"
                            className="w-full rounded border border-slate-200 px-2 py-1"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. EXPLICIT EXCLUSIONS & SPECIAL CONDITIONS */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <div
          onClick={() => setShowExclusions(!showExclusions)}
          className="flex cursor-pointer items-center justify-between"
        >
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-red-600" />
            Exclusions &amp; Special Conditions (Explicit Contractor Confirmation)
          </h3>
          {showExclusions ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </div>
        {showExclusions && (
          <div className="grid gap-2 sm:grid-cols-2">
            {turnkey.exclusionsMatrix.map((ex, eIdx) => (
              <div key={ex.itemName} className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 p-2 bg-slate-50/50">
                <span className="font-medium text-slate-900">{ex.itemName}</span>
                <select
                  value={ex.status}
                  onChange={(e) => {
                    const next = [...turnkey.exclusionsMatrix];
                    next[eIdx] = { ...ex, status: e.target.value };
                    setField({ exclusionsMatrix: next });
                  }}
                  className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold"
                >
                  <option value="EXCLUDED">Excluded from Contract</option>
                  <option value="INCLUDED">Included in Package</option>
                  <option value="CLIENT_SUPPLIED">Client Supplied</option>
                  <option value="OPTIONAL">Optional Upgrade / Extra</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5. STAGE-WISE PAYMENT MILESTONES (VALIDATED TO 100%) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Stage-Wise Payment Milestones Schedule</h3>
            <div className={`font-bold ${Math.abs(pctSum - 100) <= 0.05 ? 'text-emerald-700' : 'text-red-600'}`}>
              Total Scheduled: {pctSum}% {Math.abs(pctSum - 100) <= 0.05 ? '(Valid 100%)' : '(Must equal 100% to save)'}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onChangePaymentSchedule([...TURNKEY_DEFAULT_MILESTONES])}
              className="rounded border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50"
            >
              Reset 9 Turnkey Milestones
            </button>
            <button
              type="button"
              onClick={() =>
                onChangePaymentSchedule([...paymentSchedule, { milestone: 'New Stage Milestone', percent: 0 }])
              }
              className="inline-flex items-center gap-1 rounded bg-slate-950 px-2.5 py-1 font-bold text-white"
            >
              <Plus className="h-3 w-3" /> Add Milestone
            </button>
          </div>
        </div>
        <div className="space-y-1.5">
          {paymentSchedule.map((m, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-12 items-center">
              <input
                value={m.milestone}
                onChange={(e) => {
                  const next = [...paymentSchedule];
                  next[idx] = { ...m, milestone: e.target.value };
                  onChangePaymentSchedule(next);
                }}
                className="sm:col-span-6 rounded border px-2.5 py-1.5 font-semibold"
              />
              <div className="sm:col-span-2 flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={m.percent}
                  onChange={(e) => {
                    const next = [...paymentSchedule];
                    next[idx] = { ...m, percent: Number(e.target.value) };
                    onChangePaymentSchedule(next);
                  }}
                  className="w-full rounded border px-2 py-1.5 text-right font-bold"
                />
                <span>%</span>
              </div>
              <div className="sm:col-span-3 text-right font-bold text-slate-900">
                {formatINR((grandTotal * Number(m.percent || 0)) / 100)}
              </div>
              <button
                type="button"
                onClick={() => onChangePaymentSchedule(paymentSchedule.filter((_, i) => i !== idx))}
                className="text-red-600 justify-self-end"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
