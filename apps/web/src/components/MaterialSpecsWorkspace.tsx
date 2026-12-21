'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderKanban,
  History,
  Layers,
  PackageCheck,
  Plus,
  Printer,
  Save,
  Search,
  Send,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CLIENT_MATERIAL_STAGES,
  ClientSpecApprovalStatus,
} from '@buildtrack/shared';
import { apiFetch, downloadAuthedPdf } from '@/lib/api';

interface SpecDraftItem {
  localKey: string;
  id?: string;
  stageCode: string;
  stageTitle: string;
  stageOrder: number;
  materialCategory: string;
  materialName: string;
  brandName: string;
  productSeries: string;
  modelNumber: string;
  grade: string;
  size: string;
  thickness: string;
  colour: string;
  finish: string;
  quality: string;
  technicalSpec: string;
  applicationArea: string;
  floorName: string;
  roomName: string;
  manufacturer: string;
  imageUrl: string;
  referenceUrl: string;
  remarks: string;
  catalogId?: string | null;
  materialId?: string | null;
  boqItemRef: string;
  isAlternative: boolean;
  parentItemId?: string | null;
  optionStatus: string;
  clientNote: string;
}

const WIZARD_STEPS = [
  { step: 1, label: '1. Select Project & Client' },
  { step: 2, label: '2. Select Construction Stage' },
  { step: 3, label: '3. Select Materials' },
  { step: 4, label: '4. Brand & Specifications' },
  { step: 5, label: '5. Review Material Schedule' },
  { step: 6, label: '6. Generate Client PDF' },
] as const;

const STATUS_BADGE: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700',
  PENDING_APPROVAL: 'bg-blue-100 text-blue-800',
  APPROVED: 'bg-emerald-100 text-emerald-800',
  CHANGES_REQUESTED: 'bg-amber-100 text-amber-900',
  REJECTED: 'bg-red-100 text-red-700',
};

export function MaterialSpecsWorkspace() {
  const [view, setView] = useState<'DASHBOARD' | 'WIZARD' | 'CATALOGUE'>('DASHBOARD');
  const [step, setStep] = useState<number>(1);

  const [meta, setMeta] = useState<any>(null);
  const [dashboard, setDashboard] = useState<any>(null);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [catalogItems, setCatalogItems] = useState<any[]>([]);
  const [customStages, setCustomStages] = useState<Array<{ stageCode: string; stageTitle: string; shortLabel: string }>>([]);

  // Active Schedule / Wizard state
  const [activeSchedId, setActiveSchedId] = useState<string | null>(null);
  const [activeSchedMeta, setActiveSchedMeta] = useState<any | null>(null);
  const [title, setTitle] = useState('Project Material Specification Schedule');
  const [projectId, setProjectId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [clientName, setClientName] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  const [projectOverview, setProjectOverview] = useState('');
  const [contractorSignedBy, setContractorSignedBy] = useState('');
  const [changeReason, setChangeReason] = useState('');

  // Stage & Material Selection states
  const [activeStageCode, setActiveStageCode] = useState<string>(CLIENT_MATERIAL_STAGES[0].stageCode);
  const [expandedStages, setExpandedStages] = useState<Record<string, boolean>>({
    [CLIENT_MATERIAL_STAGES[0].stageCode]: true,
  });
  const [matSearch, setMatSearch] = useState('');
  const [selectedItems, setSelectedItems] = useState<SpecDraftItem[]>([]);
  const [activeEditKey, setActiveEditKey] = useState<string | null>(null);

  // Custom Stage / Custom Material inputs
  const [newCatTitle, setNewCatTitle] = useState('');
  const [newMatName, setNewMatName] = useState('');
  const [newMatApp, setNewMatApp] = useState('');

  // Review Grouping & Approval / BOQ-Stock Check states
  const [reviewGroupBy, setReviewGroupBy] = useState<'STAGE' | 'FLOOR' | 'ROOM' | 'APPLICATION'>('STAGE');
  const [stockCheckRes, setStockCheckRes] = useState<any | null>(null);
  const [clientDecision, setClientDecision] = useState<ClientSpecApprovalStatus>('APPROVED');
  const [clientSignedBy, setClientSignedBy] = useState('');
  const [clientComments, setClientComments] = useState('');

  // Reusable Brand Catalogue form state
  const [catEditingId, setCatEditingId] = useState<string | null>(null);
  const [catStageCode, setCatStageCode] = useState(CLIENT_MATERIAL_STAGES[1].stageCode);
  const [catMatName, setCatMatName] = useState('');
  const [catBrandName, setCatBrandName] = useState('');
  const [catSeries, setCatSeries] = useState('');
  const [catModel, setCatModel] = useState('');
  const [catGrade, setCatGrade] = useState('');
  const [catSize, setCatSize] = useState('');
  const [catSpec, setCatSpec] = useState('');
  const [catColour, setCatColour] = useState('');
  const [catFinish, setCatFinish] = useState('');
  const [catImg, setCatImg] = useState('');
  const [catWarranty, setCatWarranty] = useState('');
  const [catMfr, setCatMfr] = useState('');
  const [catFilterStage, setCatFilterStage] = useState('ALL');
  const [catSearch, setCatSearch] = useState('');

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const loadAll = async () => {
    try {
      const [mRes, dRes, sRes, cRes] = await Promise.all([
        apiFetch<any>('/material-specs/meta'),
        apiFetch<any>('/material-specs/dashboard'),
        apiFetch<any[]>('/material-specs/schedules'),
        apiFetch<any[]>('/material-specs/catalog'),
      ]);
      setMeta(mRes);
      setDashboard(dRes);
      setSchedules(sRes || []);
      setCatalogItems(cRes || []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load Client Material Selection module');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const allStages = useMemo(() => {
    return [
      ...CLIENT_MATERIAL_STAGES,
      ...customStages.map((cs, i) => ({
        stageOrder: 13 + i,
        stageCode: cs.stageCode,
        stageTitle: cs.stageTitle,
        shortLabel: cs.shortLabel,
        items: [],
      })),
    ];
  }, [customStages]);

  const resetWizardNew = () => {
    setActiveSchedId(null);
    setActiveSchedMeta(null);
    setTitle('Project Material Specification Schedule');
    setProjectId(meta?.projects?.[0]?.id || '');
    setSiteId('');
    setCustomerId(meta?.customers?.[0]?.id || '');
    setClientName(meta?.customers?.[0]?.name || '');
    setSiteAddress(meta?.customers?.[0]?.siteAddress || '');
    setProjectOverview('');
    setContractorSignedBy('');
    setChangeReason('');
    setSelectedItems([]);
    setActiveEditKey(null);
    setStockCheckRes(null);
    setStep(1);
    setView('WIZARD');
  };

  const openScheduleInWizard = (sched: any, startStep = 4) => {
    setActiveSchedId(sched.id);
    setActiveSchedMeta(sched);
    setTitle(sched.title || '');
    setProjectId(sched.projectId || '');
    setSiteId(sched.siteId || '');
    setCustomerId(sched.customerId || '');
    setClientName(sched.clientName || sched.customer?.name || '');
    setSiteAddress(sched.siteAddress || sched.site?.address || '');
    setProjectOverview(sched.projectOverview || '');
    setContractorSignedBy(sched.contractorSignedBy || '');
    setClientComments(sched.clientComments || '');
    setClientSignedBy(sched.clientSignedBy || '');
    const mapped: SpecDraftItem[] = (sched.items || []).map((it: any, idx: number) => ({
      localKey: `${it.id || idx}-${it.materialName}`,
      id: it.id,
      stageCode: it.stageCode,
      stageTitle: it.stageTitle,
      stageOrder: it.stageOrder,
      materialCategory: it.materialCategory,
      materialName: it.materialName,
      brandName: it.brandName || '',
      productSeries: it.productSeries || '',
      modelNumber: it.modelNumber || '',
      grade: it.grade || '',
      size: it.size || '',
      thickness: it.thickness || '',
      colour: it.colour || '',
      finish: it.finish || '',
      quality: it.quality || '',
      technicalSpec: it.technicalSpec || '',
      applicationArea: it.applicationArea || '',
      floorName: it.floorName || '',
      roomName: it.roomName || '',
      manufacturer: it.manufacturer || '',
      imageUrl: it.imageUrl || '',
      referenceUrl: it.referenceUrl || '',
      remarks: it.remarks || '',
      catalogId: it.catalogId || null,
      materialId: it.materialId || null,
      boqItemRef: it.boqItemRef || '',
      isAlternative: Boolean(it.isAlternative),
      parentItemId: it.parentItemId || null,
      optionStatus: it.optionStatus || 'SELECTED',
      clientNote: it.clientNote || '',
    }));
    setSelectedItems(mapped);
    setActiveEditKey(mapped[0]?.localKey || null);
    setStockCheckRes(null);
    setStep(startStep);
    setView('WIZARD');
  };

  // Manual checkbox toggle (NO auto-selection)
  const toggleStageTemplateItem = (
    stage: { stageOrder: number; stageCode: string; stageTitle: string; shortLabel: string },
    tpl: { key: string; materialName: string; defaultApplication: string },
  ) => {
    const existingIdx = selectedItems.findIndex(
      (x) => !x.isAlternative && x.stageCode === stage.stageCode && x.materialName === tpl.materialName,
    );
    if (existingIdx >= 0) {
      const removedKey = selectedItems[existingIdx].localKey;
      setSelectedItems((prev) => prev.filter((_, i) => i !== existingIdx));
      if (activeEditKey === removedKey) setActiveEditKey(null);
    } else {
      const key = `${stage.stageCode}::${tpl.key}::${Date.now()}`;
      const newItem: SpecDraftItem = {
        localKey: key,
        stageCode: stage.stageCode,
        stageTitle: stage.stageTitle,
        stageOrder: stage.stageOrder,
        materialCategory: stage.shortLabel,
        materialName: tpl.materialName,
        brandName: '',
        productSeries: '',
        modelNumber: '',
        grade: '',
        size: '',
        thickness: '',
        colour: '',
        finish: '',
        quality: '',
        technicalSpec: '',
        applicationArea: tpl.defaultApplication,
        floorName: 'Ground Floor',
        roomName: '',
        manufacturer: '',
        imageUrl: '',
        referenceUrl: '',
        remarks: '',
        catalogId: null,
        materialId: null,
        boqItemRef: '',
        isAlternative: false,
        optionStatus: 'SELECTED',
        clientNote: '',
      };
      setSelectedItems((prev) => [...prev, newItem]);
      setActiveEditKey(key);
    }
  };

  const handleSelectAllStage = (stage: any) => {
    const toAdd: SpecDraftItem[] = [];
    for (const tpl of stage.items || []) {
      const exists = selectedItems.some(
        (x) => !x.isAlternative && x.stageCode === stage.stageCode && x.materialName === tpl.materialName,
      );
      if (!exists) {
        toAdd.push({
          localKey: `${stage.stageCode}::${tpl.key}::${Math.random().toString(36).slice(2, 7)}`,
          stageCode: stage.stageCode,
          stageTitle: stage.stageTitle,
          stageOrder: stage.stageOrder,
          materialCategory: stage.shortLabel,
          materialName: tpl.materialName,
          brandName: '',
          productSeries: '',
          modelNumber: '',
          grade: '',
          size: '',
          thickness: '',
          colour: '',
          finish: '',
          quality: '',
          technicalSpec: '',
          applicationArea: tpl.defaultApplication,
          floorName: 'Ground Floor',
          roomName: '',
          manufacturer: '',
          imageUrl: '',
          referenceUrl: '',
          remarks: '',
          catalogId: null,
          materialId: null,
          boqItemRef: '',
          isAlternative: false,
          optionStatus: 'SELECTED',
          clientNote: '',
        });
      }
    }
    if (toAdd.length) {
      setSelectedItems((prev) => [...prev, ...toAdd]);
      if (!activeEditKey) setActiveEditKey(toAdd[0].localKey);
    }
  };

  const handleDeselectStage = (stageCode: string) => {
    setSelectedItems((prev) => prev.filter((x) => x.stageCode !== stageCode));
  };

  const activeEditItem = useMemo(
    () => selectedItems.find((x) => x.localKey === activeEditKey) || selectedItems[0] || null,
    [selectedItems, activeEditKey],
  );

  const updateActiveField = (field: keyof SpecDraftItem, value: any) => {
    if (!activeEditItem) return;
    setSelectedItems((prev) =>
      prev.map((x) => (x.localKey === activeEditItem.localKey ? { ...x, [field]: value } : x)),
    );
  };

  const handleSaveSchedule = async (silent = false) => {
    setBusy(true);
    setErr(null);
    if (!silent) setMsg(null);
    const payload = {
      title: title.trim() || 'Project Material Specification Schedule',
      projectId: projectId || undefined,
      siteId: siteId || undefined,
      customerId: customerId || undefined,
      clientName: clientName.trim() || undefined,
      siteAddress: siteAddress.trim() || undefined,
      projectOverview: projectOverview.trim() || undefined,
      contractorSignedBy: contractorSignedBy.trim() || undefined,
      changeReason: changeReason.trim() || undefined,
      items: selectedItems,
    };
    try {
      let saved: any;
      if (activeSchedId) {
        saved = await apiFetch<any>(`/material-specs/schedules/${activeSchedId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        saved = await apiFetch<any>('/material-specs/schedules', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setActiveSchedId(saved.id);
      }
      setActiveSchedMeta(saved);
      if (!silent) {
        setMsg(
          `Saved ${saved.scheduleNumber} (Rev V${saved.revisionNumber} • ${saved.status}). Stock and accounting unchanged.`,
        );
      }
      await loadAll();
      return saved;
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to save Material Schedule');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleSaveItemToCatalog = async (it: SpecDraftItem) => {
    if (!it.brandName.trim()) {
      setErr('Enter a Brand Name before saving to reusable Catalogue');
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await apiFetch('/material-specs/catalog', {
        method: 'POST',
        body: JSON.stringify({
          stageCode: it.stageCode,
          stageTitle: it.stageTitle,
          materialCategory: it.materialCategory,
          materialName: it.materialName,
          brandName: it.brandName,
          productSeries: it.productSeries || undefined,
          modelNumber: it.modelNumber || undefined,
          grade: it.grade || undefined,
          size: it.size || undefined,
          thickness: it.thickness || undefined,
          specification: it.technicalSpec || undefined,
          colour: it.colour || undefined,
          finish: it.finish || undefined,
          quality: it.quality || undefined,
          imageUrl: it.imageUrl || undefined,
          datasheetUrl: it.referenceUrl || undefined,
          manufacturerDetails: it.manufacturer || undefined,
          materialId: it.materialId || undefined,
        }),
      });
      setMsg(`Saved "${it.brandName} — ${it.materialName}" to Reusable Brand Catalogue.`);
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to save to catalogue');
    } finally {
      setBusy(false);
    }
  };

  const groupedReviewItems = useMemo(() => {
    const primary = selectedItems.filter((i) => !i.isAlternative);
    const map = new Map<string, SpecDraftItem[]>();
    for (const it of primary) {
      const grpKey =
        reviewGroupBy === 'STAGE'
          ? it.stageTitle
          : reviewGroupBy === 'FLOOR'
            ? it.floorName || 'All Floors'
            : reviewGroupBy === 'ROOM'
              ? it.roomName || 'General / Common'
              : it.applicationArea || 'General Application';
      const arr = map.get(grpKey) || [];
      arr.push(it);
      map.set(grpKey, arr);
    }
    return Array.from(map.entries()).map(([label, items]) => ({ label, items }));
  }, [selectedItems, reviewGroupBy]);

  const catalogStageCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of catalogItems || []) {
      counts[c.stageCode] = (counts[c.stageCode] || 0) + 1;
    }
    return counts;
  }, [catalogItems]);

  const filteredCatalog = useMemo(() => {
    return (catalogItems || []).filter((c) => {
      if (catFilterStage !== 'ALL' && c.stageCode !== catFilterStage) return false;
      if (catSearch.trim()) {
        const hay = `${c.materialCategory || ''} ${c.stageTitle || ''} ${c.materialName} ${c.brandName} ${c.modelNumber || ''} ${c.grade || ''} ${c.specification || ''}`.toLowerCase();
        if (!hay.includes(catSearch.trim().toLowerCase())) return false;
      }
      return true;
    });
  }, [catalogItems, catFilterStage, catSearch]);

  const boqOptions = useMemo(() => {
    const boqs = meta?.boqs || [];
    const list: Array<{ label: string; value: string }> = [];
    for (const b of boqs) {
      if (projectId && b.projectId && b.projectId !== projectId) continue;
      for (const bi of b.items || []) {
        list.push({
          value: bi.id,
          label: `${b.boqNumber}: ${bi.itemName} (${bi.quantity} ${bi.unit})`,
        });
      }
    }
    return list;
  }, [meta, projectId]);

  const shareWhatsApp = () => {
    const primary = selectedItems.filter((i) => !i.isAlternative);
    const lines = primary
      .slice(0, 15)
      .map((i) => `• ${i.materialCategory}: ${i.materialName} (${i.brandName || 'TBD'} ${i.grade || ''})`)
      .join('\n');
    const txt = encodeURIComponent(
      `*PROJECT MATERIAL SPECIFICATION SCHEDULE*\nDoc: ${activeSchedMeta?.scheduleNumber || 'Draft'}\nTitle: ${title}\nClient: ${clientName || '-'}\n\nSelected Materials (${primary.length}):\n${lines}`,
    );
    window.open(`https://wa.me/?text=${txt}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-5">
      {/* Top SaaS Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm print:hidden">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <ClipboardCheck className="h-5 w-5 text-blue-600" />
            Client Material Selection &amp; Specification Builder
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Manually choose construction materials from Foundation to Finishing, set brands &amp; specs, manage approvals &amp; client-safe PDF schedules.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setView('DASHBOARD')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
              view === 'DASHBOARD' ? 'bg-blue-600 text-white shadow-sm' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <FolderKanban className="h-3.5 w-3.5" /> Dashboard
          </button>
          <button
            type="button"
            onClick={resetWizardNew}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
              view === 'WIZARD' ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-950 text-white hover:bg-slate-800'
            }`}
          >
            <Plus className="h-3.5 w-3.5" /> New Material Schedule Wizard
          </button>
          <button
            type="button"
            onClick={() => setView('CATALOGUE')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
              view === 'CATALOGUE' ? 'bg-blue-600 text-white shadow-sm' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" /> Brand Catalogue ({catalogItems.length})
          </button>
        </div>
      </div>

      {err && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700 print:hidden">{err}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800 print:hidden">{msg}</div>}

      {/* =================================================================== */}
      {/* VIEW 1: MATERIAL SELECTION DASHBOARD                                */}
      {/* =================================================================== */}
      {view === 'DASHBOARD' && (
        <div className="space-y-5 text-xs">
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Total Projects', value: dashboard?.totalProjects ?? 0, color: 'text-slate-900' },
              { label: 'Draft Schedules', value: dashboard?.draftCount ?? 0, color: 'text-slate-700' },
              { label: 'Pending Approval', value: dashboard?.pendingApprovalCount ?? 0, color: 'text-blue-700' },
              { label: 'Approved Schedules', value: dashboard?.approvedCount ?? 0, color: 'text-emerald-700' },
              { label: 'Change Requests', value: dashboard?.changeRequestedCount ?? 0, color: 'text-amber-700' },
              { label: 'Brand Catalogue Items', value: dashboard?.catalogCount ?? 0, color: 'text-indigo-700' },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-[11px] font-semibold uppercase text-slate-500">{k.label}</div>
                <div className={`mt-1 text-2xl font-extrabold ${k.color}`}>{k.value}</div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">Recently Updated Project Material Schedules</h2>
              <button
                type="button"
                onClick={resetWizardNew}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" /> Start Specification Wizard
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-slate-200 uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Schedule #</th>
                    <th className="py-2 pr-3">Title &amp; Project</th>
                    <th className="py-2 pr-3">Client</th>
                    <th className="py-2 pr-3 text-right">Materials / Rev</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {schedules.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No client material schedules created yet. Click <strong>Start Specification Wizard</strong> to begin selecting materials.
                      </td>
                    </tr>
                  )}
                  {schedules.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-3 font-mono font-bold text-slate-900">{s.scheduleNumber}</td>
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-slate-900">{s.title}</div>
                        <div className="text-[10px] text-slate-500">
                          {s.project ? `${s.project.code} — ${s.project.name} (${s.project.projectCategory})` : 'General Project'}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">{s.customer?.name || s.clientName || '—'}</td>
                      <td className="py-2.5 pr-3 text-right font-semibold">
                        {(s.items || []).length} items • V{s.revisionNumber}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE[s.status] || 'bg-slate-100'}`}>
                          {s.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => openScheduleInWizard(s, 3)}
                            className="rounded border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-100"
                          >
                            Edit Wizard
                          </button>
                          <button
                            type="button"
                            onClick={() => openScheduleInWizard(s, 5)}
                            className="rounded border border-blue-300 bg-blue-50 px-2.5 py-1 font-semibold text-blue-800 hover:bg-blue-100"
                          >
                            Review
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              downloadAuthedPdf(`/material-specs/schedules/${s.id}/pdf`, `${s.scheduleNumber}.pdf`)
                            }
                            className="rounded border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-100"
                          >
                            PDF
                          </button>
                          {s.status !== 'APPROVED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setPendingDelete({
                                  title: 'Confirm Schedule Deletion',
                                  message: `Are you sure you want to delete material schedule ${s.scheduleNumber} (${s.title})? This action cannot be undone.`,
                                  confirmLabel: 'Yes, Delete Schedule',
                                  onConfirm: async () => {
                                    await apiFetch(`/material-specs/schedules/${s.id}`, { method: 'DELETE' });
                                    setMsg(`Deleted schedule ${s.scheduleNumber}.`);
                                    await loadAll();
                                  },
                                });
                              }}
                              className="rounded border border-red-200 px-2 py-1 text-red-700 hover:bg-red-50"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 2: 6-STEP NUMBERED SPECIFICATION WIZARD                        */}
      {/* =================================================================== */}
      {view === 'WIZARD' && (
        <div className="space-y-4 text-xs">
          {/* Stepper Bar (All Steps Clickable) */}
          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm print:hidden">
            <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {WIZARD_STEPS.map((ws) => {
                const active = step === ws.step;
                const completed = step > ws.step;
                return (
                  <button
                    key={ws.step}
                    type="button"
                    onClick={() => setStep(ws.step)}
                    className={`rounded-lg border px-3 py-2 text-left font-bold transition ${
                      active
                        ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                        : completed
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300'
                    }`}
                  >
                    {ws.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
              <div className="text-slate-600">
                {activeSchedMeta ? (
                  <span>
                    Active Schedule: <strong className="text-slate-900">{activeSchedMeta.scheduleNumber}</strong> • Rev{' '}
                    <strong>V{activeSchedMeta.revisionNumber}</strong> •{' '}
                    <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE[activeSchedMeta.status] || ''}`}>
                      {activeSchedMeta.status}
                    </span>
                  </span>
                ) : (
                  <span>New Draft Specification • {selectedItems.filter((x) => !x.isAlternative).length} materials selected</span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={step === 1}
                  onClick={() => setStep((s) => Math.max(1, s - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Back
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSaveSchedule(false)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-3 py-1.5 font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" /> Save Draft
                </button>
                <button
                  type="button"
                  onClick={() => setStep(5)}
                  className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 font-bold text-blue-800 hover:bg-blue-100"
                >
                  Preview Schedule
                </button>
                <button
                  type="button"
                  disabled={step === 6}
                  onClick={() => setStep((s) => Math.min(6, s + 1))}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white hover:bg-blue-700 disabled:opacity-40"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* STEP 1: SELECT PROJECT & CLIENT */}
          {step === 1 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-slate-900">Step 1 — Select Project, Site &amp; Client</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="lg:col-span-2">
                  <label className="mb-1 block font-semibold text-slate-600">Schedule Title *</label>
                  <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-bold" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Project (Construction / Renovation)</label>
                  <select
                    value={projectId}
                    onChange={(e) => {
                      const pid = e.target.value;
                      setProjectId(pid);
                      const p = (meta?.projects || []).find((x: any) => x.id === pid);
                      if (p?.customerId) {
                        setCustomerId(p.customerId);
                        const c = (meta?.customers || []).find((cx: any) => cx.id === p.customerId);
                        if (c) {
                          setClientName(c.name);
                          setSiteAddress(c.siteAddress || siteAddress);
                        }
                      } else if (p?.clientName) {
                        setClientName(p.clientName);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    <option value="">General / Unlinked Project</option>
                    {(meta?.projects || []).map((p: any) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name} ({p.projectCategory})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Site</label>
                  <select
                    value={siteId}
                    onChange={(e) => {
                      setSiteId(e.target.value);
                      const s = (meta?.sites || []).find((x: any) => x.id === e.target.value);
                      if (s?.address) setSiteAddress(s.address);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    <option value="">All / Primary Site</option>
                    {(meta?.sites || [])
                      .filter((s: any) => !projectId || s.projectId === projectId)
                      .map((s: any) => (
                        <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Existing Client / Customer</label>
                  <select
                    value={customerId}
                    onChange={(e) => {
                      setCustomerId(e.target.value);
                      const c = (meta?.customers || []).find((x: any) => x.id === e.target.value);
                      if (c) {
                        setClientName(c.name);
                        if (c.siteAddress) setSiteAddress(c.siteAddress);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    <option value="">Manual Client Name</option>
                    {(meta?.customers || []).map((c: any) => (
                      <option key={c.id} value={c.id}>{c.name} {c.phone ? `(${c.phone})` : ''}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Client Name (Shown on PDF)</label>
                  <input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Client full name" className="w-full rounded-lg border border-slate-300 px-3 py-2 font-semibold" />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-slate-600">Site Address</label>
                  <input value={siteAddress} onChange={(e) => setSiteAddress(e.target.value)} placeholder="Complete project / site address" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Contractor Authorized Signatory</label>
                  <input value={contractorSignedBy} onChange={(e) => setContractorSignedBy(e.target.value)} placeholder="Engineer / Contractor Name" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block font-semibold text-slate-600">Project Overview / Scope Note</label>
                  <textarea rows={2} value={projectOverview} onChange={(e) => setProjectOverview(e.target.value)} placeholder="Summary of architectural style, floors & client quality preferences..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
              </div>
              {activeSchedMeta?.status === 'APPROVED' && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900">
                  <strong>Revision Notice:</strong> Saving edits to an Approved schedule creates Revision <strong>V{(activeSchedMeta.revisionNumber || 1) + 1}</strong> and resets status to <strong>PENDING_APPROVAL</strong> without overwriting the prior approved snapshot.
                  <input value={changeReason} onChange={(e) => setChangeReason(e.target.value)} placeholder="Reason for revision (recommended)..." className="mt-2 w-full rounded border border-amber-300 bg-white px-2.5 py-1.5" />
                </div>
              )}
            </div>
          )}

          {/* STEP 2: SELECT CONSTRUCTION STAGE */}
          {step === 2 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Step 2 — Construction Stages (Foundation to Finishing)</h2>
                  <p className="text-slate-500">Click any stage card to jump directly into selecting its materials in Step 3.</p>
                </div>
                <div className="flex gap-2">
                  <input
                    value={newCatTitle}
                    onChange={(e) => setNewCatTitle(e.target.value)}
                    placeholder="Add custom stage / category..."
                    className="rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newCatTitle.trim()) return;
                      const code = `CUSTOM_${Date.now()}`;
                      setCustomStages((p) => [...p, { stageCode: code, stageTitle: newCatTitle.trim(), shortLabel: newCatTitle.trim() }]);
                      setActiveStageCode(code);
                      setExpandedStages((p) => ({ ...p, [code]: true }));
                      setNewCatTitle('');
                      setStep(3);
                    }}
                    className="rounded-lg bg-slate-950 px-3 py-1.5 font-bold text-white"
                  >
                    + Add Custom Stage
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {allStages.map((st) => {
                  const count = selectedItems.filter((x) => !x.isAlternative && x.stageCode === st.stageCode).length;
                  const active = activeStageCode === st.stageCode;
                  return (
                    <button
                      key={st.stageCode}
                      type="button"
                      onClick={() => {
                        setActiveStageCode(st.stageCode);
                        setExpandedStages((p) => ({ ...p, [st.stageCode]: true }));
                        setStep(3);
                      }}
                      className={`rounded-xl border p-4 text-left transition ${
                        active
                          ? 'border-blue-600 bg-blue-50/70 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-blue-400 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-slate-950 text-[11px] font-bold text-white">
                          {st.stageOrder}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            count > 0 ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {count} selected
                        </span>
                      </div>
                      <div className="mt-2 font-bold text-slate-900">{st.stageTitle}</div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {st.items.length > 0 ? `${st.items.length} standard items available` : 'Custom category'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 3: MANUAL MATERIAL SELECTION (EXPANDABLE CARDS, CHECKBOXES, NO AUTO-SELECT) */}
          {step === 3 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Step 3 — Manual Material Selection</h2>
                  <p className="text-slate-500">Expand any construction stage and check only the materials included in this project.</p>
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    value={matSearch}
                    onChange={(e) => setMatSearch(e.target.value)}
                    placeholder="Filter materials across all stages..."
                    className="w-64 rounded-lg border border-slate-300 pl-8 pr-3 py-1.5"
                  />
                </div>
              </div>

              <div className="space-y-3">
                {allStages.map((st) => {
                  const stageSelected = selectedItems.filter((x) => !x.isAlternative && x.stageCode === st.stageCode);
                  const filteredTemplates = st.items.filter(
                    (it) => !matSearch.trim() || it.materialName.toLowerCase().includes(matSearch.trim().toLowerCase()),
                  );
                  if (matSearch.trim() && filteredTemplates.length === 0 && stageSelected.length === 0) return null;
                  const expanded = Boolean(expandedStages[st.stageCode]) || Boolean(matSearch.trim());

                  return (
                    <div key={st.stageCode} className="rounded-xl border border-slate-200 overflow-hidden">
                      <div
                        onClick={() => setExpandedStages((p) => ({ ...p, [st.stageCode]: !p[st.stageCode] }))}
                        className="flex flex-wrap items-center justify-between gap-2 cursor-pointer bg-slate-50 px-4 py-3 hover:bg-slate-100"
                      >
                        <div className="flex items-center gap-2">
                          {expanded ? <ChevronDown className="h-4 w-4 text-slate-600" /> : <ChevronRight className="h-4 w-4 text-slate-600" />}
                          <Layers className="h-4 w-4 text-blue-600" />
                          <span className="font-bold text-slate-900">{st.stageTitle}</span>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${stageSelected.length ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'}`}>
                            {stageSelected.length} selected
                          </span>
                        </div>
                        <div className="flex gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {st.items.length > 0 && (
                            <button
                              type="button"
                              onClick={() => handleSelectAllStage(st)}
                              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-blue-50"
                            >
                              Select All
                            </button>
                          )}
                          {stageSelected.length > 0 && (
                            <button
                              type="button"
                              onClick={() => handleDeselectStage(st.stageCode)}
                              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                            >
                              Deselect All
                            </button>
                          )}
                        </div>
                      </div>

                      {expanded && (
                        <div className="p-4 space-y-3 bg-white">
                          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {filteredTemplates.map((tpl) => {
                              const checkedItem = selectedItems.find(
                                (x) => !x.isAlternative && x.stageCode === st.stageCode && x.materialName === tpl.materialName,
                              );
                              const isChecked = Boolean(checkedItem);
                              return (
                                <label
                                  key={tpl.key}
                                  className={`flex items-start gap-2.5 cursor-pointer rounded-lg border p-2.5 transition ${
                                    isChecked ? 'border-blue-500 bg-blue-50/70' : 'border-slate-200 hover:border-slate-300'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => toggleStageTemplateItem(st, tpl)}
                                    className="mt-0.5 h-4 w-4 rounded accent-blue-600"
                                  />
                                  <div className="flex-1">
                                    <div className="font-semibold text-slate-900">{tpl.materialName}</div>
                                    <div className="text-[10px] text-slate-500">{tpl.defaultApplication}</div>
                                  </div>
                                </label>
                              );
                            })}
                          </div>

                          {/* Custom selected materials inside this stage */}
                          {stageSelected.filter((s) => !st.items.some((t) => t.materialName === s.materialName)).length > 0 && (
                            <div className="border-t border-slate-100 pt-2">
                              <div className="mb-1 text-[11px] font-bold text-slate-600">Custom Added Materials:</div>
                              <div className="flex flex-wrap gap-2">
                                {stageSelected
                                  .filter((s) => !st.items.some((t) => t.materialName === s.materialName))
                                  .map((cs) => (
                                    <span key={cs.localKey} className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 font-semibold text-blue-900">
                                      {cs.materialName}
                                      <button
                                        type="button"
                                        onClick={() => setSelectedItems((p) => p.filter((x) => x.localKey !== cs.localKey))}
                                        className="text-red-700 hover:text-red-900"
                                      >
                                        ×
                                      </button>
                                    </span>
                                  ))}
                              </div>
                            </div>
                          )}

                          {/* Quick Add Custom Material in Stage */}
                          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                            <input
                              value={activeStageCode === st.stageCode ? newMatName : ''}
                              onFocus={() => setActiveStageCode(st.stageCode)}
                              onChange={(e) => {
                                setActiveStageCode(st.stageCode);
                                setNewMatName(e.target.value);
                              }}
                              placeholder={`Add custom material to ${st.shortLabel}...`}
                              className="flex-1 min-w-[200px] rounded border border-slate-300 px-2.5 py-1.5"
                            />
                            <input
                              value={activeStageCode === st.stageCode ? newMatApp : ''}
                              onChange={(e) => setNewMatApp(e.target.value)}
                              placeholder="Application area"
                              className="w-44 rounded border border-slate-300 px-2.5 py-1.5"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!newMatName.trim()) return;
                                const key = `${st.stageCode}::CUSTOM::${Date.now()}`;
                                const added: SpecDraftItem = {
                                  localKey: key,
                                  stageCode: st.stageCode,
                                  stageTitle: st.stageTitle,
                                  stageOrder: st.stageOrder,
                                  materialCategory: st.shortLabel,
                                  materialName: newMatName.trim(),
                                  brandName: '',
                                  productSeries: '',
                                  modelNumber: '',
                                  grade: '',
                                  size: '',
                                  thickness: '',
                                  colour: '',
                                  finish: '',
                                  quality: '',
                                  technicalSpec: '',
                                  applicationArea: newMatApp.trim() || 'Project Specification',
                                  floorName: 'Ground Floor',
                                  roomName: '',
                                  manufacturer: '',
                                  imageUrl: '',
                                  referenceUrl: '',
                                  remarks: '',
                                  materialId: null,
                                  boqItemRef: '',
                                  isAlternative: false,
                                  optionStatus: 'SELECTED',
                                  clientNote: '',
                                };
                                setSelectedItems((p) => [...p, added]);
                                setActiveEditKey(key);
                                setNewMatName('');
                                setNewMatApp('');
                              }}
                              className="rounded-lg bg-slate-950 px-3 py-1.5 font-bold text-white"
                            >
                              + Add Custom Material
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 4: SELECT BRAND & SPECIFICATIONS (CLICK ANY SELECTED MATERIAL) */}
          {step === 4 && (
            <div className="grid gap-4 lg:grid-cols-12">
              {/* Left Sidebar: Selected Materials List */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-4 space-y-2 max-h-[720px] overflow-y-auto">
                <div className="flex items-center justify-between border-b pb-2">
                  <strong className="text-sm text-slate-900">Selected Materials ({selectedItems.length})</strong>
                  <button type="button" onClick={() => setStep(3)} className="text-blue-600 font-bold hover:underline">
                    + Pick More
                  </button>
                </div>
                {selectedItems.length === 0 && (
                  <div className="py-6 text-center text-slate-500">
                    No materials selected yet. Go to Step 3 to check materials.
                  </div>
                )}
                {selectedItems.map((it) => {
                  const isAct = activeEditItem?.localKey === it.localKey;
                  return (
                    <button
                      key={it.localKey}
                      type="button"
                      onClick={() => setActiveEditKey(it.localKey)}
                      className={`w-full rounded-lg border p-2.5 text-left transition ${
                        isAct ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase text-blue-700">
                          {it.materialCategory} {it.isAlternative ? '• ALTERNATIVE' : ''}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500">
                          {it.brandName ? it.brandName : 'Set Brand'}
                        </span>
                      </div>
                      <div className="font-bold text-slate-900">{it.materialName}</div>
                      {it.grade && <div className="text-[10px] text-slate-500">{it.grade}</div>}
                    </button>
                  );
                })}
              </div>

              {/* Right Panel: Brand, Specs, Image Preview, Catalogue Link & Alternatives */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8 space-y-4">
                {!activeEditItem ? (
                  <div className="py-16 text-center text-slate-500">
                    Select a material on the left to enter its Brand, Grade, Size, Technical Specification &amp; Application Area.
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                      <div>
                        <span className="text-[11px] font-bold uppercase text-blue-600">{activeEditItem.stageTitle}</span>
                        <h3 className="text-base font-bold text-slate-900">
                          {activeEditItem.materialName} {activeEditItem.isAlternative && '(Alternative Option)'}
                        </h3>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSaveItemToCatalog(activeEditItem)}
                          className="rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1.5 font-bold text-blue-800 hover:bg-blue-100"
                        >
                          Save to Catalogue
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const key = `${activeEditItem.localKey}::DUP::${Date.now()}`;
                            const copy: SpecDraftItem = {
                              ...activeEditItem,
                              id: undefined,
                              localKey: key,
                              materialName: `${activeEditItem.materialName} (Variant)`,
                            };
                            setSelectedItems((p) => [...p, copy]);
                            setActiveEditKey(key);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 font-semibold hover:bg-slate-50"
                        >
                          <Copy className="h-3 w-3" /> Duplicate
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const key = `${activeEditItem.localKey}::ALT::${Date.now()}`;
                            const alt: SpecDraftItem = {
                              ...activeEditItem,
                              id: undefined,
                              localKey: key,
                              isAlternative: true,
                              parentItemId: activeEditItem.id || null,
                              optionStatus: 'ALTERNATIVE',
                              brandName: '',
                              remarks: `Alternative option for ${activeEditItem.materialName}`,
                            };
                            setSelectedItems((p) => [...p, alt]);
                            setActiveEditKey(key);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 py-1.5 font-bold text-indigo-800 hover:bg-indigo-100"
                        >
                          <Sparkles className="h-3 w-3" /> Add Alternative
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedItems((p) => p.filter((x) => x.localKey !== activeEditItem.localKey));
                            setActiveEditKey(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 font-semibold text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3 w-3" /> Remove
                        </button>
                      </div>
                    </div>

                    {/* Pick from Reusable Brand Catalogue */}
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <label className="mb-1 block font-bold text-slate-700">Apply from Reusable Brand Catalogue (Optional):</label>
                      <select
                        value=""
                        onChange={(e) => {
                          const cat = (catalogItems || []).find((c) => c.id === e.target.value);
                          if (cat) {
                            setSelectedItems((prev) =>
                              prev.map((x) =>
                                x.localKey === activeEditItem.localKey
                                  ? {
                                      ...x,
                                      catalogId: cat.id,
                                      brandName: cat.brandName || '',
                                      productSeries: cat.productSeries || '',
                                      modelNumber: cat.modelNumber || '',
                                      grade: cat.grade || '',
                                      size: cat.size || '',
                                      thickness: cat.thickness || '',
                                      colour: cat.colour || '',
                                      finish: cat.finish || '',
                                      quality: cat.quality || '',
                                      technicalSpec: cat.specification || '',
                                      manufacturer: cat.manufacturerDetails || '',
                                      imageUrl: cat.imageUrl || '',
                                      referenceUrl: cat.datasheetUrl || '',
                                      materialId: cat.materialId || x.materialId,
                                    }
                                  : x,
                              ),
                            );
                          }
                        }}
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                      >
                        <option value="">Select saved Brand / Product specification...</option>
                        <optgroup label={`Matching Stage (${activeEditItem.materialCategory})`}>
                          {catalogItems
                            .filter((c) => c.stageCode === activeEditItem.stageCode)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.materialName} — {c.brandName} {c.grade || c.modelNumber || c.specification || ''}
                              </option>
                            ))}
                        </optgroup>
                        <optgroup label="Other Construction Stages">
                          {catalogItems
                            .filter((c) => c.stageCode !== activeEditItem.stageCode)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                [{c.materialCategory}] {c.materialName} — {c.brandName} {c.grade || c.modelNumber || ''}
                              </option>
                            ))}
                        </optgroup>
                      </select>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Material Name *</label>
                        <input value={activeEditItem.materialName} onChange={(e) => updateActiveField('materialName', e.target.value)} className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-bold" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Brand *</label>
                        <input value={activeEditItem.brandName} onChange={(e) => updateActiveField('brandName', e.target.value)} placeholder="Enter brand name" className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-bold" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Product Model / Series</label>
                        <input value={activeEditItem.modelNumber} onChange={(e) => updateActiveField('modelNumber', e.target.value)} placeholder="Model / Code" className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Grade (e.g. OPC 53, Fe 500D, M20)</label>
                        <input value={activeEditItem.grade} onChange={(e) => updateActiveField('grade', e.target.value)} className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Size (e.g. 600 × 1200 mm)</label>
                        <input value={activeEditItem.size} onChange={(e) => updateActiveField('size', e.target.value)} className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Thickness</label>
                        <input value={activeEditItem.thickness} onChange={(e) => updateActiveField('thickness', e.target.value)} placeholder="e.g. 6-inch / 12mm" className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Colour / Shade</label>
                        <input value={activeEditItem.colour} onChange={(e) => updateActiveField('colour', e.target.value)} className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Finish (Matte / Gloss / Satin)</label>
                        <input value={activeEditItem.finish} onChange={(e) => updateActiveField('finish', e.target.value)} className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Quality Tier</label>
                        <input value={activeEditItem.quality} onChange={(e) => updateActiveField('quality', e.target.value)} placeholder="First Quality / Premium" className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Application Area</label>
                        <input value={activeEditItem.applicationArea} onChange={(e) => updateActiveField('applicationArea', e.target.value)} className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Floor &amp; Room</label>
                        <div className="flex gap-1">
                          <input value={activeEditItem.floorName} onChange={(e) => updateActiveField('floorName', e.target.value)} placeholder="Floor" className="w-1/2 rounded border px-2 py-1.5" />
                          <input value={activeEditItem.roomName} onChange={(e) => updateActiveField('roomName', e.target.value)} placeholder="Room" className="w-1/2 rounded border px-2 py-1.5" />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Manufacturer</label>
                        <input value={activeEditItem.manufacturer} onChange={(e) => updateActiveField('manufacturer', e.target.value)} className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="mb-1 block font-semibold text-slate-600">Technical Specification</label>
                        <textarea rows={2} value={activeEditItem.technicalSpec} onChange={(e) => updateActiveField('technicalSpec', e.target.value)} placeholder="IS standard, water absorption, density, wire gauge, mix ratio..." className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Product Image URL</label>
                        <input value={activeEditItem.imageUrl} onChange={(e) => updateActiveField('imageUrl', e.target.value)} placeholder="https://..." className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Reference / Datasheet URL</label>
                        <input value={activeEditItem.referenceUrl} onChange={(e) => updateActiveField('referenceUrl', e.target.value)} placeholder="https://..." className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Remarks</label>
                        <input value={activeEditItem.remarks} onChange={(e) => updateActiveField('remarks', e.target.value)} className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                      </div>

                      {/* Optional Material Master & BOQ Links (Read-Only Spec Alignment Only) */}
                      <div>
                        <label className="mb-1 block font-semibold text-slate-500">Link Material Master (Optional)</label>
                        <select value={activeEditItem.materialId || ''} onChange={(e) => updateActiveField('materialId', e.target.value || null)} className="w-full rounded border border-slate-300 px-2 py-1.5">
                          <option value="">None</option>
                          {(meta?.materials || []).map((m: any) => (
                            <option key={m.id} value={m.id}>{m.sku} — {m.name} ({m.uom})</option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block font-semibold text-slate-500">Link BOQ Item (Optional)</label>
                        <select value={activeEditItem.boqItemRef} onChange={(e) => updateActiveField('boqItemRef', e.target.value)} className="w-full rounded border border-slate-300 px-2 py-1.5">
                          <option value="">Unlinked</option>
                          {boqOptions.map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {activeEditItem.imageUrl && (
                      <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={activeEditItem.imageUrl} alt={activeEditItem.materialName} className="h-16 w-16 rounded object-cover border" />
                        <div>
                          <div className="font-bold text-slate-800">Product Preview</div>
                          {activeEditItem.referenceUrl && (
                            <a href={activeEditItem.referenceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:underline">
                              Open Technical Datasheet <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* STEP 5: REVIEW CLIENT MATERIAL SCHEDULE + ALTERNATIVES + CLIENT APPROVAL */}
          {step === 5 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Step 5 — Client Material Schedule Preview (No Internal Pricing Shown)</h2>
                    <div className="text-slate-500">
                      Project: <strong>{title}</strong> • Client: <strong>{clientName || '—'}</strong> •{' '}
                      <strong>{selectedItems.filter((i) => !i.isAlternative).length}</strong> selected materials
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 print:hidden">
                    <select value={reviewGroupBy} onChange={(e) => setReviewGroupBy(e.target.value as any)} className="rounded border border-slate-300 px-2.5 py-1.5 font-semibold">
                      <option value="STAGE">Group by Stage</option>
                      <option value="FLOOR">Group by Floor</option>
                      <option value="ROOM">Group by Room</option>
                      <option value="APPLICATION">Group by Application</option>
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        const saved = await handleSaveSchedule(true);
                        if (saved) {
                          const chk = await apiFetch<any>(`/material-specs/schedules/${saved.id}/stock-boq-check`);
                          setStockCheckRes(chk);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1.5 font-bold text-indigo-800 hover:bg-indigo-100"
                    >
                      <PackageCheck className="h-3.5 w-3.5" /> Check Stock &amp; BOQ
                    </button>
                  </div>
                </div>

                {groupedReviewItems.length === 0 ? (
                  <div className="py-8 text-center text-slate-500">No materials selected yet. Go back to Step 3 to add materials.</div>
                ) : (
                  <div className="space-y-4">
                    {groupedReviewItems.map((grp) => (
                      <div key={grp.label} className="overflow-x-auto rounded-lg border border-slate-200">
                        <div className="bg-slate-900 px-3 py-2 text-xs font-bold text-white">{grp.label}</div>
                        <table className="w-full text-left">
                          <thead className="border-b bg-slate-50 text-[11px] uppercase text-slate-500">
                            <tr>
                              <th className="p-2.5">Stage</th>
                              <th className="p-2.5">Material</th>
                              <th className="p-2.5">Brand &amp; Model</th>
                              <th className="p-2.5">Grade / Specification</th>
                              <th className="p-2.5">Application</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {grp.items.map((it) => (
                              <tr key={it.localKey} className="hover:bg-blue-50/40">
                                <td className="p-2.5 font-semibold text-blue-800">{it.materialCategory}</td>
                                <td className="p-2.5 font-bold text-slate-900">{it.materialName}</td>
                                <td className="p-2.5">{[it.brandName || 'To Be Confirmed', it.modelNumber].filter(Boolean).join(' • ')}</td>
                                <td className="p-2.5 text-slate-700">
                                  {[it.grade, it.size, it.thickness, it.colour, it.finish, it.technicalSpec].filter(Boolean).join(' | ') || 'Standard'}
                                </td>
                                <td className="p-2.5">{[it.applicationArea, it.floorName, it.roomName].filter(Boolean).join(' • ') || '-'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </div>
                )}

                {/* Alternative Options Shown Separately */}
                {selectedItems.some((i) => i.isAlternative) && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-2">
                    <strong className="text-indigo-950">Alternative Material Options Proposed</strong>
                    <div className="space-y-1.5">
                      {selectedItems
                        .filter((i) => i.isAlternative)
                        .map((alt) => (
                          <div key={alt.localKey} className="flex flex-wrap items-center justify-between gap-2 rounded bg-white p-2.5 border border-indigo-100">
                            <div>
                              <span className="font-bold text-slate-900">{alt.materialName}</span> — {alt.brandName || 'Alt Brand'}{' '}
                              {alt.size || alt.grade} ({alt.materialCategory})
                            </div>
                            <span className="rounded bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">{alt.optionStatus}</span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {/* Optional Read-Only Stock & BOQ Check (Admin Only) */}
                {stockCheckRes && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                    <div className="font-bold text-slate-900">Read-Only Stock &amp; BOQ Alignment Check (Admin View — Not on Client PDF)</div>
                    <table className="w-full text-left bg-white rounded border">
                      <thead className="border-b text-[10px] uppercase text-slate-500">
                        <tr>
                          <th className="p-2">Material</th>
                          <th className="p-2">Stock Linked SKU</th>
                          <th className="p-2 text-right">Available Stock</th>
                          <th className="p-2">BOQ Spec Match</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {(stockCheckRes.lines || []).map((l: any, idx: number) => (
                          <tr key={idx}>
                            <td className="p-2 font-semibold">{l.materialName} ({l.brandName})</td>
                            <td className="p-2 font-mono">{l.linkedMaterialSku || 'Not linked'}</td>
                            <td className="p-2 text-right font-bold text-emerald-700">{l.availableStock} {l.uom || ''}</td>
                            <td className="p-2">{l.boqAlignedItem || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Client Approval & Revision Workflow */}
                <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-3 print:hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-sm text-slate-900">Client Approval &amp; Revision Tracking</strong>
                    <button
                      type="button"
                      disabled={busy || selectedItems.length === 0}
                      onClick={async () => {
                        const saved = await handleSaveSchedule(true);
                        if (!saved) return;
                        await apiFetch(`/material-specs/schedules/${saved.id}/submit`, { method: 'POST' });
                        const fresh = await apiFetch<any>(`/material-specs/schedules/${saved.id}`);
                        setActiveSchedMeta(fresh);
                        setMsg(`Submitted ${fresh.scheduleNumber} (Rev V${fresh.revisionNumber}) for Client Approval.`);
                        await loadAll();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white hover:bg-blue-700"
                    >
                      <Send className="h-3.5 w-3.5" /> Mark Pending Client Approval
                    </button>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-4">
                    <select value={clientDecision} onChange={(e) => setClientDecision(e.target.value as any)} className="rounded border bg-white px-2.5 py-1.5 font-bold">
                      <option value="APPROVED">Approve Materials</option>
                      <option value="CHANGES_REQUESTED">Request Changes</option>
                      <option value="REJECTED">Reject Selection</option>
                    </select>
                    <input value={clientSignedBy} onChange={(e) => setClientSignedBy(e.target.value)} placeholder="Client Signatory Name" className="rounded border bg-white px-2.5 py-1.5" />
                    <input value={clientComments} onChange={(e) => setClientComments(e.target.value)} placeholder="Client approval / change comments..." className="sm:col-span-2 rounded border bg-white px-2.5 py-1.5" />
                  </div>
                  <button
                    type="button"
                    disabled={busy || selectedItems.length === 0}
                    onClick={async () => {
                      const saved = await handleSaveSchedule(true);
                      if (!saved) return;
                      const dec = await apiFetch<any>(`/material-specs/schedules/${saved.id}/client-decision`, {
                        method: 'POST',
                        body: JSON.stringify({
                          decision: clientDecision,
                          clientSignedBy,
                          clientComments,
                        }),
                      });
                      setActiveSchedMeta(dec);
                      setMsg(`Recorded Client Decision: ${dec.status} (Rev V${dec.revisionNumber}).`);
                      await loadAll();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-2 font-bold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Record Client Decision
                  </button>

                  {activeSchedMeta?.revisions?.length > 0 && (
                    <div className="border-t border-blue-200 pt-2 space-y-1">
                      <div className="flex items-center gap-1 font-bold text-slate-700">
                        <History className="h-3.5 w-3.5" /> Revision History ({activeSchedMeta.revisions.length})
                      </div>
                      {activeSchedMeta.revisions.map((r: any) => (
                        <div key={r.id} className="text-[11px] text-slate-600">
                          • <strong>Rev V{r.revisionNumber}</strong> [{r.status}] — {r.changeReason || 'Updated'}{' '}
                          {r.clientComments ? `| Client Note: "${r.clientComments}"` : ''}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 6: GENERATE CLIENT PDF, PRINT & SHARE */}
          {step === 6 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                <div>
                  <div className="text-[11px] font-bold uppercase text-blue-600">Step 6 — Final Client Output</div>
                  <h2 className="text-lg font-extrabold text-slate-950">PROJECT MATERIAL SPECIFICATION &amp; SELECTION SCHEDULE</h2>
                  <div className="text-slate-600">
                    {activeSchedMeta?.scheduleNumber || 'Unsaved Draft'} • Rev V{activeSchedMeta?.revisionNumber || 1} •{' '}
                    Client: <strong>{clientName || '—'}</strong> • Status: <strong>{activeSchedMeta?.status || 'DRAFT'}</strong>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 print:hidden">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      const saved = await handleSaveSchedule(true);
                      if (saved) {
                        await downloadAuthedPdf(
                          `/material-specs/schedules/${saved.id}/pdf`,
                          `${saved.scheduleNumber}-V${saved.revisionNumber}.pdf`,
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 font-bold text-white hover:bg-blue-700"
                  >
                    <Download className="h-4 w-4" /> Save &amp; Download Client PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-semibold hover:bg-slate-50"
                  >
                    <Printer className="h-4 w-4" /> Print Schedule
                  </button>
                  <button
                    type="button"
                    onClick={shareWhatsApp}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    <Share2 className="h-4 w-4" /> Share WhatsApp
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-emerald-900">
                <strong>Client Financial Privacy Guaranteed:</strong> This A4 PDF and print view displays only stages, materials, brands, grades, specifications, product images &amp; application areas — internal purchase rates, supplier balances, discounts, and margins are strictly excluded.
              </div>

              <table className="w-full text-left border rounded-lg overflow-hidden">
                <thead className="bg-slate-900 text-white text-[11px] uppercase">
                  <tr>
                    <th className="p-2.5">Stage</th>
                    <th className="p-2.5">Material</th>
                    <th className="p-2.5">Brand &amp; Model</th>
                    <th className="p-2.5">Grade / Specification</th>
                    <th className="p-2.5">Application Area</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {selectedItems
                    .filter((x) => !x.isAlternative)
                    .map((it) => (
                      <tr key={it.localKey}>
                        <td className="p-2.5 font-semibold text-blue-800">{it.materialCategory}</td>
                        <td className="p-2.5 font-bold">{it.materialName}</td>
                        <td className="p-2.5">{[it.brandName || 'TBD', it.modelNumber].filter(Boolean).join(' • ')}</td>
                        <td className="p-2.5">{[it.grade, it.size, it.thickness, it.finish, it.technicalSpec].filter(Boolean).join(' | ') || '—'}</td>
                        <td className="p-2.5">{[it.applicationArea, it.floorName].filter(Boolean).join(' • ') || '—'}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 3: REUSABLE BRAND & PRODUCT CATALOGUE                          */}
      {/* =================================================================== */}
      {view === 'CATALOGUE' && (
        <div className="space-y-4 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setErr(null);
              try {
                const payload = {
                  stageCode: catStageCode,
                  materialName: catMatName,
                  brandName: catBrandName,
                  productSeries: catSeries || undefined,
                  modelNumber: catModel || undefined,
                  grade: catGrade || undefined,
                  size: catSize || undefined,
                  specification: catSpec || undefined,
                  colour: catColour || undefined,
                  finish: catFinish || undefined,
                  imageUrl: catImg || undefined,
                  warrantyInfo: catWarranty || undefined,
                  manufacturerDetails: catMfr || undefined,
                };
                if (catEditingId) {
                  await apiFetch(`/material-specs/catalog/${catEditingId}`, {
                    method: 'PATCH',
                    body: JSON.stringify(payload),
                  });
                  setMsg(`Updated "${catBrandName} — ${catMatName}" in Company Brand Catalogue.`);
                } else {
                  await apiFetch('/material-specs/catalog', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                  });
                  setMsg(`Added "${catBrandName} — ${catMatName}" to Company Brand Catalogue.`);
                }
                setCatEditingId(null);
                setCatMatName('');
                setCatBrandName('');
                setCatSeries('');
                setCatModel('');
                setCatGrade('');
                setCatSize('');
                setCatSpec('');
                setCatColour('');
                setCatFinish('');
                setCatImg('');
                setCatWarranty('');
                setCatMfr('');
                await loadAll();
              } catch (er) {
                setErr(er instanceof Error ? er.message : 'Failed to save catalogue item');
              } finally {
                setBusy(false);
              }
            }}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                {catEditingId ? 'Edit Brand & Product Specification' : 'Add Brand & Product Specification to Company Catalogue'}
              </h3>
              {catEditingId && (
                <button
                  type="button"
                  onClick={() => {
                    setCatEditingId(null);
                    setCatMatName('');
                    setCatBrandName('');
                    setCatSeries('');
                    setCatModel('');
                    setCatGrade('');
                    setCatSize('');
                    setCatSpec('');
                    setCatColour('');
                    setCatFinish('');
                    setCatImg('');
                    setCatWarranty('');
                    setCatMfr('');
                  }}
                  className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              <select value={catStageCode} onChange={(e) => setCatStageCode(e.target.value)} className="rounded border px-2 py-1.5 font-semibold">
                {CLIENT_MATERIAL_STAGES.map((s) => (
                  <option key={s.stageCode} value={s.stageCode}>{s.stageTitle}</option>
                ))}
              </select>
              <input required value={catMatName} onChange={(e) => setCatMatName(e.target.value)} placeholder="Material Name * (e.g. Cement)" className="rounded border px-2.5 py-1.5 font-bold" />
              <input required value={catBrandName} onChange={(e) => setCatBrandName(e.target.value)} placeholder="Brand Name *" className="rounded border px-2.5 py-1.5 font-bold" />
              <input value={catSeries} onChange={(e) => setCatSeries(e.target.value)} placeholder="Product Series" className="rounded border px-2.5 py-1.5" />
              <input value={catModel} onChange={(e) => setCatModel(e.target.value)} placeholder="Model Number" className="rounded border px-2.5 py-1.5" />
              <input value={catGrade} onChange={(e) => setCatGrade(e.target.value)} placeholder="Grade (OPC 53 / Fe 500D)" className="rounded border px-2.5 py-1.5" />
              <input value={catSize} onChange={(e) => setCatSize(e.target.value)} placeholder="Size (600x1200 mm)" className="rounded border px-2.5 py-1.5" />
              <input value={catColour} onChange={(e) => setCatColour(e.target.value)} placeholder="Colour" className="rounded border px-2.5 py-1.5" />
              <input value={catFinish} onChange={(e) => setCatFinish(e.target.value)} placeholder="Finish / Surface" className="rounded border px-2.5 py-1.5" />
              <input value={catSpec} onChange={(e) => setCatSpec(e.target.value)} placeholder="Technical Spec" className="rounded border px-2.5 py-1.5" />
              <input value={catImg} onChange={(e) => setCatImg(e.target.value)} placeholder="Image URL" className="rounded border px-2.5 py-1.5" />
              <input value={catWarranty} onChange={(e) => setCatWarranty(e.target.value)} placeholder="Warranty Info" className="rounded border px-2.5 py-1.5" />
              <input value={catMfr} onChange={(e) => setCatMfr(e.target.value)} placeholder="Manufacturer" className="sm:col-span-2 rounded border px-2.5 py-1.5" />
              <button type="submit" disabled={busy} className="rounded-lg bg-blue-600 px-4 py-1.5 font-bold text-white hover:bg-blue-700">
                {catEditingId ? 'Update Specification' : 'Save to Catalogue'}
              </button>
            </div>
          </form>

          {/* 12 Construction Category Filter Pills */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-slate-600">Construction Stage Categories (12 Stages)</span>
              <span className="text-[11px] text-slate-500">{catalogItems.length} Total Construction Products</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCatFilterStage('ALL')}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  catFilterStage === 'ALL'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                All Categories ({catalogItems.length})
              </button>
              {CLIENT_MATERIAL_STAGES.map((s) => (
                <button
                  key={s.stageCode}
                  type="button"
                  onClick={() => setCatFilterStage(s.stageCode)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    catFilterStage === s.stageCode
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {s.stageOrder}. {s.shortLabel} ({catalogStageCounts[s.stageCode] ?? 0})
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-bold text-slate-900">Saved Brand &amp; Product Catalogue ({filteredCatalog.length})</h4>
              <div className="flex gap-2">
                <input value={catSearch} onChange={(e) => setCatSearch(e.target.value)} placeholder="Search brand, material, grade..." className="rounded border px-2.5 py-1" />
                <select value={catFilterStage} onChange={(e) => setCatFilterStage(e.target.value)} className="rounded border px-2 py-1">
                  <option value="ALL">All 12 Stages</option>
                  {CLIENT_MATERIAL_STAGES.map((s) => (
                    <option key={s.stageCode} value={s.stageCode}>{s.stageTitle}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Stage / Category</th>
                    <th className="py-2 pr-3">Material</th>
                    <th className="py-2 pr-3">Brand &amp; Model</th>
                    <th className="py-2 pr-3">Grade / Size / Finish</th>
                    <th className="py-2 pr-3">Warranty / Mfg</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCatalog.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2 pr-3 font-semibold text-blue-800">{c.materialCategory}</td>
                      <td className="py-2 pr-3 font-bold text-slate-900">{c.materialName}</td>
                      <td className="py-2 pr-3">
                        <strong>{c.brandName}</strong> {c.modelNumber ? `• ${c.modelNumber}` : ''}
                      </td>
                      <td className="py-2 pr-3">{[c.grade, c.size, c.colour, c.finish, c.specification].filter(Boolean).join(' | ') || '—'}</td>
                      <td className="py-2 pr-3 text-[11px] text-slate-500">{[c.warrantyInfo, c.manufacturerDetails].filter(Boolean).join(' • ') || '—'}</td>
                      <td className="py-2 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setCatEditingId(c.id);
                              setCatStageCode(c.stageCode || CLIENT_MATERIAL_STAGES[0].stageCode);
                              setCatMatName(c.materialName || '');
                              setCatBrandName(c.brandName || '');
                              setCatSeries(c.productSeries || '');
                              setCatModel(c.modelNumber || '');
                              setCatGrade(c.grade || '');
                              setCatSize(c.size || '');
                              setCatColour(c.colour || '');
                              setCatFinish(c.finish || '');
                              setCatSpec(c.specification || '');
                              setCatImg(c.imageUrl || '');
                              setCatWarranty(c.warrantyInfo || '');
                              setCatMfr(c.manufacturerDetails || '');
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="rounded border border-blue-200 px-2 py-1 text-blue-700 hover:bg-blue-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPendingDelete({
                                title: 'Confirm Catalogue Removal',
                                message: `Are you sure you want to remove "${c.brandName} — ${c.materialName}" from the Company Brand Catalogue?`,
                                confirmLabel: 'Yes, Remove Item',
                                onConfirm: async () => {
                                  await apiFetch(`/material-specs/catalog/${c.id}`, { method: 'DELETE' });
                                  setMsg(`Removed "${c.brandName} — ${c.materialName}" from Brand Catalogue.`);
                                  await loadAll();
                                },
                              });
                            }}
                            className="rounded border border-red-200 px-2 py-1 text-red-700 hover:bg-red-50"
                          >
                            Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {pendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 print:hidden"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <h3 id="confirm-delete-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
              {pendingDelete.title}
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {pendingDelete.message}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingDelete(null)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const action = pendingDelete.onConfirm;
                  setPendingDelete(null);
                  setBusy(true);
                  setErr(null);
                  try {
                    await action();
                  } catch (e) {
                    setErr(e instanceof Error ? e.message : 'Delete failed');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded-lg bg-red-600 px-4 py-2 font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {pendingDelete.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
