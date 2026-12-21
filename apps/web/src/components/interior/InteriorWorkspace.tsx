'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Columns3,
  Download,
  FilePlus2,
  FileSpreadsheet,
  FolderKanban,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Package,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import {
  INTERIOR_BUDGET_GROUPS,
  INTERIOR_PACKAGE_PRESETS,
  INTERIOR_PRICING_MODE_LABELS,
  INTERIOR_ROOM_CATEGORIES,
} from '@buildtrack/shared';
import { API_BASE, apiFetch, formatDate, formatINR, getStoredToken } from '@/lib/api';
import { InteriorSelectionFormModal } from './InteriorSelectionFormModal';
import { InteriorCatalogPanel } from './InteriorCatalogPanel';

type WorkspaceTab =
  | 'OVERVIEW'
  | 'FLOORS_ROOMS'
  | 'CATEGORIES'
  | 'CATALOGUE'
  | 'ROOM_SELECTION'
  | 'COMPARISON'
  | 'SPECIFICATIONS'
  | 'BUDGET'
  | 'APPROVAL'
  | 'REPORTS_SYNC';

const TABS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'OVERVIEW', label: '1. Project Overview' },
  { id: 'FLOORS_ROOMS', label: '2. Floors & Rooms' },
  { id: 'CATEGORIES', label: '3. Product Categories' },
  { id: 'CATALOGUE', label: '4. Product Catalogue' },
  { id: 'ROOM_SELECTION', label: '5. Room-Wise Selection' },
  { id: 'COMPARISON', label: '6. Product Comparison' },
  { id: 'SPECIFICATIONS', label: '7. Specifications & Install' },
  { id: 'BUDGET', label: '8. Budget Summary' },
  { id: 'APPROVAL', label: '9. Client Approval' },
  { id: 'REPORTS_SYNC', label: '10. PDF Reports & ERP Sync' },
];

const STATUS_BADGE: Record<string, string> = {
  APPROVED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  PENDING_APPROVAL: 'bg-amber-100 text-amber-800 border-amber-200',
  REJECTED: 'bg-red-100 text-red-800 border-red-200',
  REVISION_REQUESTED: 'bg-blue-100 text-blue-800 border-blue-200',
  ALTERNATIVE_SUGGESTED: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  REPLACED: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function InteriorWorkspace() {
  const [workspaceView, setWorkspaceView] = useState<'DASHBOARD' | 'PROJECT'>('DASHBOARD');
  const [dashSearch, setDashSearch] = useState('');
  const [dashTierFilter, setDashTierFilter] = useState('ALL');
  const [meta, setMeta] = useState<any>(null);
  const [dashboard, setDashboard] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [activeProject, setActiveProject] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('OVERVIEW');
  const [activeRoomId, setActiveRoomId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // New Project Modal
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [npTitle, setNpTitle] = useState('');
  const [npType, setNpType] = useState('COMPLETE_RESIDENTIAL');
  const [npTier, setNpTier] = useState('STANDARD');
  const [npCustomerId, setNpCustomerId] = useState('');
  const [npErpProjectId, setNpErpProjectId] = useState('');
  const [npErpSiteId, setNpErpSiteId] = useState('');
  const [npAreaSqFt, setNpAreaSqFt] = useState('1500');
  const [npAddress, setNpAddress] = useState('');
  const [npInitialRooms, setNpInitialRooms] = useState<string[]>(['LIVING_ROOM', 'MASTER_BEDROOM', 'KITCHEN']);

  // Selection Modal
  const [selModalOpen, setSelModalOpen] = useState(false);
  const [editingSelection, setEditingSelection] = useState<any | null>(null);
  const [presetProductName, setPresetProductName] = useState<string | undefined>(undefined);
  const [presetCategoryName, setPresetCategoryName] = useState<string | undefined>(undefined);

  // Floor / Room Forms
  const [newFloorName, setNewFloorName] = useState('');
  const [newRoomFloorId, setNewRoomFloorId] = useState('');
  const [newRoomType, setNewRoomType] = useState('LIVING_ROOM');
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomArea, setNewRoomArea] = useState('');
  const [newRoomDims, setNewRoomDims] = useState('');

  // Quick-pick category browser in Room-Wise Selection & subcategory quick add
  const [presetCatCode, setPresetCatCode] = useState<string>('');
  const [subcatInputs, setSubcatInputs] = useState<Record<string, string>>({});

  // Custom Category Form
  const [catName, setCatName] = useState('');
  const [catBudgetGroup, setCatBudgetGroup] = useState('Furniture');
  const [catCustomFieldLabel, setCatCustomFieldLabel] = useState('');
  const [catCustomFields, setCatCustomFields] = useState<Array<{ key: string; label: string }>>([]);

  // Reference Image & Mood Board Form
  const [refTitle, setRefTitle] = useState('');
  const [refType, setRefType] = useState('3D_RENDER');
  const [refImageUrl, setRefImageUrl] = useState('');
  const [mbTitle, setMbTitle] = useState('');
  const [mbPalette, setMbPalette] = useState('');
  const [mbDesc, setMbDesc] = useState('');

  // Comparison
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [comparisonData, setComparisonData] = useState<any>(null);

  // Approval
  const [selectedForApproval, setSelectedForApproval] = useState<string[]>([]);
  const [approvalComment, setApprovalComment] = useState('');

  // Budget Charge Inputs
  const [bInstall, setBInstall] = useState('0');
  const [bTransport, setBTransport] = useState('0');
  const [bOther, setBOther] = useState('0');
  const [bDiscountType, setBDiscountType] = useState('FIXED');
  const [bDiscountVal, setBDiscountVal] = useState('0');
  const [bTaxRate, setBTaxRate] = useState('18');

  // Specifications search & install update
  const [specSearch, setSpecSearch] = useState('');
  const [specRoomFilter, setSpecRoomFilter] = useState('');

  // PDF & ERP Sync options
  const [pdfRoomId, setPdfRoomId] = useState('');
  const [pdfCategory, setPdfCategory] = useState('');
  const [pdfSpecSelId, setPdfSpecSelId] = useState('');
  const [combinedConstId, setCombinedConstId] = useState('');
  const [syncCustomerId, setSyncCustomerId] = useState('');
  const [syncErpProjectId, setSyncErpProjectId] = useState('');
  const [syncErpSiteId, setSyncErpSiteId] = useState('');
  const [createdPrs, setCreatedPrs] = useState<any[]>([]);

  const loadAll = useCallback(async (selectProjectId?: string) => {
    try {
      const [m, d, prods] = await Promise.all([
        apiFetch<any>('/interior/meta'),
        apiFetch<any>('/interior/dashboard'),
        apiFetch<any[]>('/interior/products'),
      ]);
      setMeta(m);
      setDashboard(d);
      setProducts(prods);

      const targetId = selectProjectId || activeProject?.id || d.projects?.[0]?.id;
      if (targetId) {
        const full = await apiFetch<any>(`/interior/projects/${targetId}`);
        setActiveProject(full);
        setSyncCustomerId(full.customerId || '');
        setSyncErpProjectId(full.projectId || '');
        setSyncErpSiteId(full.siteId || '');
        setBInstall(String(full.installationCost ?? 0));
        setBTransport(String(full.transportCost ?? 0));
        setBOther(String(full.otherCharges ?? 0));
        setBDiscountType(full.discountType || 'FIXED');
        setBDiscountVal(String(full.discountValue ?? 0));
        setBTaxRate(String(full.taxRate ?? 18));
        if (!activeRoomId || !full.rooms?.some((r: any) => r.id === activeRoomId)) {
          setActiveRoomId(full.rooms?.[0]?.id || '');
        }
        setNewRoomFloorId(full.floors?.[0]?.id || '');
        setPdfRoomId(full.rooms?.[0]?.id || '');
      } else {
        setActiveProject(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Interior Design module');
    } finally {
      setLoading(false);
    }
  }, [activeProject?.id, activeRoomId]);

  useEffect(() => {
    loadAll();
  }, []);

  const refreshActiveProject = async () => {
    if (!activeProject) return;
    await loadAll(activeProject.id);
  };

  const downloadPdf = async (params: Record<string, string | undefined>) => {
    if (!activeProject) return;
    try {
      const token = getStoredToken();
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v) qs.set(k, v);
      });
      const res = await fetch(`${API_BASE}/interior/projects/${activeProject.id}/pdf?${qs.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Failed to generate Interior PDF');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeProject.code}-${params.mode || 'report'}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF download error');
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      const rooms = npInitialRooms.map((code) => {
        const cat = INTERIOR_ROOM_CATEGORIES.find((c) => c.code === code);
        return {
          roomType: code,
          name: cat?.defaultRoomName || code,
          floorName: 'Ground Floor',
        };
      });
      const created = await apiFetch<any>('/interior/projects', {
        method: 'POST',
        body: JSON.stringify({
          title: npTitle,
          projectType: npType,
          packageTier: npTier,
          customerId: npCustomerId || undefined,
          projectId: npErpProjectId || undefined,
          siteId: npErpSiteId || undefined,
          areaSqFt: Number(npAreaSqFt || 0),
          siteAddress: npAddress || undefined,
          floors: [{ name: 'Ground Floor', levelOrder: 1 }],
          rooms,
        }),
      });
      setShowCreateProject(false);
      setNpTitle('');
      setMsg(`Created Interior Project ${created.code} with ${rooms.length} initial rooms.`);
      await loadAll(created.id);
      setWorkspaceView('PROJECT');
      setActiveTab('ROOM_SELECTION');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create interior project');
    }
  };

  const handleAddFloor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !newFloorName.trim()) return;
    try {
      await apiFetch(`/interior/projects/${activeProject.id}/floors`, {
        method: 'POST',
        body: JSON.stringify({ name: newFloorName.trim() }),
      });
      setNewFloorName('');
      await refreshActiveProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add floor');
    }
  };

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !newRoomName.trim()) return;
    try {
      const rm = await apiFetch<any>(`/interior/projects/${activeProject.id}/rooms`, {
        method: 'POST',
        body: JSON.stringify({
          floorId: newRoomFloorId || undefined,
          roomType: newRoomType,
          name: newRoomName.trim(),
          areaSqFt: Number(newRoomArea || 0),
          dimensions: newRoomDims || undefined,
        }),
      });
      setNewRoomName('');
      setNewRoomArea('');
      setNewRoomDims('');
      setActiveRoomId(rm.id);
      await refreshActiveProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add room');
    }
  };

  const handleAddCustomCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    try {
      await apiFetch('/interior/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: catName.trim(),
          budgetGroup: catBudgetGroup,
          customFieldsSchema: catCustomFields,
        }),
      });
      setCatName('');
      setCatCustomFields([]);
      setMsg('Custom category saved.');
      await refreshActiveProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save category');
    }
  };

  const handleRunCompare = async () => {
    if (!activeProject || compareIds.length < 2) {
      setError('Select at least 2 products using the Compare checkboxes first.');
      return;
    }
    try {
      const res = await apiFetch<any>(`/interior/projects/${activeProject.id}/compare`, {
        method: 'POST',
        body: JSON.stringify({ selectionIds: compareIds }),
      });
      setComparisonData(res);
      setActiveTab('COMPARISON');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comparison failed');
    }
  };

  const handleChooseWinner = async (winnerId: string) => {
    if (!activeProject) return;
    try {
      await apiFetch(`/interior/projects/${activeProject.id}/compare/choose`, {
        method: 'POST',
        body: JSON.stringify({
          winnerSelectionId: winnerId,
          loserSelectionIds: compareIds.filter((id) => id !== winnerId),
        }),
      });
      setMsg('Selected final product from comparison; alternatives marked REPLACED.');
      setCompareIds([]);
      setComparisonData(null);
      await refreshActiveProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to select winner');
    }
  };

  const handleApprovalDecision = async (
    decision: 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED' | 'ALTERNATIVE_SUGGESTED' | 'REPLACED',
    ids?: string[],
  ) => {
    const targetIds = ids || selectedForApproval;
    if (!activeProject || !targetIds.length) {
      setError('Select one or more products to apply client approval decision.');
      return;
    }
    try {
      await apiFetch(`/interior/projects/${activeProject.id}/approvals`, {
        method: 'POST',
        body: JSON.stringify({
          selectionIds: targetIds,
          decision,
          comments: approvalComment || undefined,
        }),
      });
      setMsg(`Updated ${targetIds.length} selection(s) → ${decision}.`);
      setSelectedForApproval([]);
      setApprovalComment('');
      await refreshActiveProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval update failed');
    }
  };

  const handleSaveBudgetCharges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    try {
      await apiFetch(`/interior/projects/${activeProject.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          installationCost: Number(bInstall || 0),
          transportCost: Number(bTransport || 0),
          otherCharges: Number(bOther || 0),
          discountType: bDiscountType,
          discountValue: Number(bDiscountVal || 0),
          taxRate: Number(bTaxRate || 0),
        }),
      });
      setMsg('Interior budget charges & taxes recalculated.');
      await refreshActiveProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update budget');
    }
  };

  const handleUploadRefImageFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setRefImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleAddRefImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !refTitle.trim() || !refImageUrl.trim()) return;
    try {
      await apiFetch(`/interior/projects/${activeProject.id}/reference-images`, {
        method: 'POST',
        body: JSON.stringify({
          roomId: activeRoomId || undefined,
          imageType: refType,
          title: refTitle.trim(),
          imageUrl: refImageUrl.trim(),
        }),
      });
      setRefTitle('');
      setRefImageUrl('');
      await refreshActiveProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save reference image');
    }
  };

  const handleCreateMoodBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !mbTitle.trim()) return;
    try {
      await apiFetch(`/interior/projects/${activeProject.id}/mood-boards`, {
        method: 'POST',
        body: JSON.stringify({
          roomId: activeRoomId || undefined,
          title: mbTitle.trim(),
          themePalette: mbPalette.trim() || undefined,
          description: mbDesc.trim() || undefined,
        }),
      });
      setMbTitle('');
      setMbPalette('');
      setMbDesc('');
      await refreshActiveProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create mood board');
    }
  };

  const handleCreateQuotation = async (approvedOnly: boolean) => {
    if (!activeProject) return;
    try {
      const q = await apiFetch<any>(`/interior/projects/${activeProject.id}/create-quotation`, {
        method: 'POST',
        body: JSON.stringify({ approvedOnly, division: 'RENOVATION' }),
      });
      setMsg(`Created Quotation ${q.quotationNumber} (${formatINR(q.grandTotal)}) linked to Interior Project.`);
      await refreshActiveProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create quotation');
    }
  };

  const handlePlanProcurement = async () => {
    if (!activeProject) return;
    try {
      const pr = await apiFetch<any>(`/interior/projects/${activeProject.id}/plan-procurement`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setCreatedPrs((prev) => [pr, ...prev]);
      const custName = pr.project?.customer?.name || pr.project?.clientName || activeProject.customer?.name || activeProject.clientName;
      setMsg(
        `Created Purchase Requisition ${pr.prNumber}${custName ? ` for ${custName}` : ''} (approved material-linked items; no stock deducted).`,
      );
      await refreshActiveProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create Purchase Requisition');
    }
  };

  const handleSaveErpLinks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    setError(null);
    setMsg(null);
    try {
      await apiFetch(`/interior/projects/${activeProject.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          customerId: syncCustomerId || null,
          projectId: syncErpProjectId || null,
          siteId: syncErpSiteId || null,
        }),
      });
      setMsg('Updated linked Customer, ERP Project & Site for Quotation and PR.');
      await refreshActiveProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update Customer / ERP links');
    }
  };

  if (loading) {
    return <div className="p-6 text-sm text-slate-500">Loading Full Interior Design Product Selection Builder...</div>;
  }

  const activeRoom = activeProject?.rooms?.find((r: any) => r.id === activeRoomId);
  const effectivePresetCode = presetCatCode || activeRoom?.roomType || 'LIVING_ROOM';
  const activeRoomCategory =
    INTERIOR_ROOM_CATEGORIES.find((c) => c.code === effectivePresetCode) ||
    INTERIOR_ROOM_CATEGORIES[0];
  const roomSelections = (activeProject?.selections || []).filter((s: any) => s.roomId === activeRoomId);
  const roomRefImages = (activeProject?.referenceImages || []).filter((r: any) => !activeRoomId || !r.roomId || r.roomId === activeRoomId);
  const roomMoodBoards = (activeProject?.moodBoards || []).filter((m: any) => !activeRoomId || !m.roomId || m.roomId === activeRoomId);

  return (
    <div className="space-y-6">
      {/* Header & Project Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-600">
            <Sparkles className="h-3.5 w-3.5" />
            Projects → Interior Design → Interior Product Selection (Independent from Construction Specs)
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            Full Interior Design – Product &amp; Material Selection Builder
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWorkspaceView('DASHBOARD')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
              workspaceView === 'DASHBOARD'
                ? 'bg-slate-950 text-white shadow-sm'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <FolderKanban className="h-3.5 w-3.5" /> Dashboard
          </button>
          {activeProject && (
            <button
              type="button"
              onClick={() => setWorkspaceView('PROJECT')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
                workspaceView === 'PROJECT'
                  ? 'bg-slate-950 text-white shadow-sm'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Project Builder
            </button>
          )}
          {(dashboard?.projects || []).length > 0 && (
            <select
              value={activeProject?.id || ''}
              onChange={(e) => {
                loadAll(e.target.value);
                setWorkspaceView('PROJECT');
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
            >
              {dashboard.projects.map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.title} ({p.packageTier})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setShowCreateProject(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            <Plus className="h-4 w-4" /> New Interior Project
          </button>
        </div>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">{msg}</div>}

      {/* Create Interior Project Modal */}
      {showCreateProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form
            onSubmit={handleCreateProject}
            className="max-h-[90vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-base font-bold text-slate-900">Create Interior Design Selection Project</h2>
              <button type="button" onClick={() => setShowCreateProject(false)} className="text-slate-500 hover:text-slate-900">
                ✕
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold">Project Title *</label>
                <input
                  required
                  value={npTitle}
                  onChange={(e) => setNpTitle(e.target.value)}
                  placeholder="e.g. Horizon Sky Villa Complete Interior"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Interior Project Type</label>
                <select value={npType} onChange={(e) => setNpType(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                  {(meta?.projectTypes || []).map((t: any) => (
                    <option key={t.code} value={t.code}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Package Template (Editable, Non-Restrictive)</label>
                <select value={npTier} onChange={(e) => setNpTier(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                  {INTERIOR_PACKAGE_PRESETS.map((p) => (
                    <option key={p.tier} value={p.tier}>{p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Client / Customer</label>
                <select
                  value={npCustomerId}
                  onChange={(e) => {
                    const cid = e.target.value;
                    setNpCustomerId(cid);
                    const matchedProj = cid ? (meta?.erpProjects || []).find((p: any) => p.customerId === cid) : null;
                    if (matchedProj) {
                      setNpErpProjectId(matchedProj.id);
                      const firstSite = (meta?.erpSites || []).find((s: any) => s.projectId === matchedProj.id);
                      if (firstSite) setNpErpSiteId(firstSite.id);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="">-- Select Customer --</option>
                  {(meta?.customers || []).map((c: any) => (
                    <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Area (Sq. Ft.)</label>
                <input type="number" value={npAreaSqFt} onChange={(e) => setNpAreaSqFt(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Link ERP Project (Optional for Quotation/PR)</label>
                <select value={npErpProjectId} onChange={(e) => setNpErpProjectId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                  <option value="">-- Link Construction/Renovation Project --</option>
                  {(meta?.erpProjects || []).map((p: any) => {
                    const cName = p.customer?.name || p.clientName;
                    return (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}{cName ? ` (${cName})` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Link ERP Site (Optional for PR)</label>
                <select value={npErpSiteId} onChange={(e) => setNpErpSiteId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                  <option value="">-- Select Site --</option>
                  {(meta?.erpSites || [])
                    .filter((s: any) => !npErpProjectId || s.projectId === npErpProjectId)
                    .map((s: any) => (
                      <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
                    ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold">Site / Property Address</label>
                <input value={npAddress} onChange={(e) => setNpAddress(e.target.value)} placeholder="Property location..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block font-semibold">Quick-Create Initial Rooms</label>
              <div className="flex flex-wrap gap-1.5">
                {INTERIOR_ROOM_CATEGORIES.slice(0, 11).map((rc) => {
                  const checked = npInitialRooms.includes(rc.code);
                  return (
                    <button
                      key={rc.code}
                      type="button"
                      onClick={() =>
                        setNpInitialRooms((prev) =>
                          checked ? prev.filter((x) => x !== rc.code) : [...prev, rc.code],
                        )
                      }
                      className={`rounded-lg border px-2.5 py-1 font-semibold ${
                        checked ? 'border-amber-500 bg-amber-100 text-amber-900' : 'border-slate-200 bg-slate-50 text-slate-600'
                      }`}
                    >
                      {checked ? '✓ ' : '+ '}{rc.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreateProject(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold">Cancel</button>
              <button type="submit" className="rounded-lg bg-amber-500 px-5 py-2 font-bold text-slate-950 hover:bg-amber-400">Create Interior Project</button>
            </div>
          </form>
        </div>
      )}

      {workspaceView === 'DASHBOARD' ? (
        <div className="space-y-5 text-xs">
          {/* KPI Summary Cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            {[
              { label: 'Total Interior Projects', value: dashboard?.totalProjects ?? 0, color: 'text-slate-900' },
              { label: 'Floors & Rooms', value: dashboard?.totalRooms ?? 0, color: 'text-amber-700' },
              { label: 'Selected Products', value: dashboard?.totalSelections ?? 0, color: 'text-blue-700' },
              { label: 'Catalogue Products', value: dashboard?.catalogProductCount ?? 0, color: 'text-indigo-700' },
              { label: 'Interior Categories', value: dashboard?.categoryCount ?? 0, color: 'text-slate-800' },
              {
                label: 'Total Estimated Value',
                value: formatINR(dashboard?.totalEstimatedBudget ?? 0),
                color: 'text-emerald-700',
              },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-[11px] font-semibold uppercase text-slate-500">{k.label}</div>
                <div className={`mt-1 text-xl font-extrabold ${k.color}`}>{k.value}</div>
              </div>
            ))}
          </div>

          {/* All Interior Projects Table */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                All Interior Design Projects ({(dashboard?.projects || []).length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    value={dashSearch}
                    onChange={(e) => setDashSearch(e.target.value)}
                    placeholder="Search project, code, client..."
                    className="rounded-lg border border-slate-300 pl-8 pr-3 py-1.5"
                  />
                </div>
                <select
                  value={dashTierFilter}
                  onChange={(e) => setDashTierFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                >
                  <option value="ALL">All Packages</option>
                  {INTERIOR_PACKAGE_PRESETS.map((pkg) => (
                    <option key={pkg.tier} value={pkg.tier}>
                      {pkg.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(dashboard?.projects || []).length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
                <Sparkles className="mx-auto h-9 w-9 text-amber-500" />
                <h3 className="mt-2 text-base font-bold text-slate-900">Start Your First Full Interior Design Project</h3>
                <p className="mx-auto mt-1 max-w-xl text-slate-500">
                  Configure floors, rooms, bespoke product specifications, visual mood boards, side-by-side product comparisons, room budgets, client approvals, and A4 PDF schedules without affecting construction material specifications.
                </p>
                <button
                  type="button"
                  onClick={() => setShowCreateProject(true)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 font-bold text-slate-950 hover:bg-amber-400"
                >
                  <Plus className="h-4 w-4" /> Create Interior Project
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="border-b border-slate-200 uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Project #</th>
                      <th className="py-2 pr-3">Title &amp; Site</th>
                      <th className="py-2 pr-3">Client / Customer</th>
                      <th className="py-2 pr-3">Package &amp; Type</th>
                      <th className="py-2 pr-3">Rooms &amp; Items</th>
                      <th className="py-2 pr-3 text-right">Est. Budget</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(dashboard?.projects || [])
                      .filter((p: any) => {
                        if (dashTierFilter !== 'ALL' && p.packageTier !== dashTierFilter) return false;
                        if (dashSearch.trim()) {
                          const q = dashSearch.trim().toLowerCase();
                          const hay = `${p.code} ${p.title} ${p.customer?.name || ''} ${p.clientName || ''} ${p.siteAddress || ''} ${p.projectType || ''}`.toLowerCase();
                          if (!hay.includes(q)) return false;
                        }
                        return true;
                      })
                      .map((p: any) => (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 pr-3 font-mono font-bold text-slate-900">{p.code}</td>
                          <td className="py-2.5 pr-3">
                            <div className="font-bold text-slate-900">{p.title}</div>
                            <div className="text-[11px] text-slate-500">
                              {p.siteAddress || (p.project ? `Linked ERP: ${p.project.code}` : 'Interior Project')}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3 font-semibold text-slate-800">
                            {p.customer?.name || p.clientName || '—'}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                              {p.packageTier}
                            </span>
                            <div className="mt-0.5 text-[10px] text-slate-500">
                              {String(p.projectType || '').replace(/_/g, ' ')}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3 text-slate-600">
                            {p._count?.floors ?? 0} Fl • {p._count?.rooms ?? 0} Rooms •{' '}
                            <strong>{p._count?.selections ?? 0} Items</strong>
                          </td>
                          <td className="py-2.5 pr-3 text-right font-bold text-emerald-700">
                            {formatINR(p.budget?.finalEstimatedBudget ?? 0)}
                          </td>
                          <td className="py-2.5 text-right">
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await loadAll(p.id);
                                  setWorkspaceView('PROJECT');
                                  setActiveTab('OVERVIEW');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-2.5 py-1 font-semibold text-white hover:bg-slate-800"
                              >
                                Open Builder <ArrowRight className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await loadAll(p.id);
                                  setWorkspaceView('PROJECT');
                                  setActiveTab('ROOM_SELECTION');
                                }}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-800 hover:bg-slate-50"
                              >
                                Rooms &amp; Items
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const token = getStoredToken();
                                  const res = await fetch(`${API_BASE}/interior/projects/${p.id}/pdf?mode=FULL_PROJECT`, {
                                    headers: token ? { Authorization: `Bearer ${token}` } : {},
                                  });
                                  if (!res.ok) return;
                                  const blob = await res.blob();
                                  const url = URL.createObjectURL(blob);
                                  const a = document.createElement('a');
                                  a.href = url;
                                  a.download = `${p.code}-FULL_PROJECT.pdf`;
                                  a.click();
                                  URL.revokeObjectURL(url);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 font-bold text-slate-950 hover:bg-amber-400"
                              >
                                <Download className="h-3 w-3" /> PDF
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : !activeProject ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <Sparkles className="mx-auto h-10 w-10 text-amber-500" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">Start Your First Full Interior Design Project</h2>
          <p className="mx-auto mt-1 max-w-xl text-xs text-slate-500">
            Configure floors, rooms, bespoke product specifications, visual mood boards, side-by-side product comparisons, room budgets, client approvals, and A4 PDF schedules without affecting construction material specifications.
          </p>
          <button
            type="button"
            onClick={() => setShowCreateProject(true)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            <Plus className="h-4 w-4" /> Create Interior Project
          </button>
        </div>
      ) : (
        <>
          {/* 10 Navigation Tabs */}
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === t.id
                    ? 'bg-slate-950 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* TAB 1: PROJECT OVERVIEW */}
          {activeTab === 'OVERVIEW' && (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-xs text-slate-500">Project &amp; Package</div>
                  <div className="mt-1 text-lg font-extrabold text-slate-900">{activeProject.code}</div>
                  <div className="text-xs font-semibold text-amber-700">{activeProject.packageTier} Interior Package</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-xs text-slate-500">Floors &amp; Rooms</div>
                  <div className="mt-1 text-lg font-extrabold text-slate-900">
                    {activeProject.floors?.length || 0} Floors • {activeProject.rooms?.length || 0} Rooms
                  </div>
                  <div className="text-xs text-slate-500">{Number(activeProject.areaSqFt || 0).toLocaleString('en-IN')} Sq. Ft.</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-xs text-slate-500">Selected Interior Products</div>
                  <div className="mt-1 text-lg font-extrabold text-slate-900">
                    {(activeProject.selections || []).filter((s: any) => !s.isAlternative).length} Products
                  </div>
                  <div className="text-xs text-emerald-700">
                    Approved: {(activeProject.selections || []).filter((s: any) => s.approvalStatus === 'APPROVED').length}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-xs text-slate-500">Final Estimated Budget</div>
                  <div className="mt-1 text-lg font-extrabold text-emerald-700">
                    {formatINR(activeProject.budget?.finalEstimatedBudget || 0)}
                  </div>
                  <div className="text-xs text-slate-500">Incl. Tax ({Number(activeProject.taxRate || 0)}%)</div>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-sm">
                  <h3 className="text-sm font-bold text-slate-900">Package Template &amp; Policy Controls</h3>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-semibold">Package Tier</label>
                      <select
                        value={activeProject.packageTier}
                        onChange={(e) =>
                          apiFetch(`/interior/projects/${activeProject.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ packageTier: e.target.value }),
                          }).then(refreshActiveProject)
                        }
                        className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                      >
                        {INTERIOR_PACKAGE_PRESETS.map((p) => (
                          <option key={p.tier} value={p.tier}>{p.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Client Price Visibility</label>
                      <button
                        type="button"
                        onClick={() =>
                          apiFetch(`/interior/projects/${activeProject.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ clientPriceVisible: !activeProject.clientPriceVisible }),
                          }).then(refreshActiveProject)
                        }
                        className={`w-full rounded border px-3 py-1.5 font-bold ${
                          activeProject.clientPriceVisible
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                            : 'border-amber-300 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {activeProject.clientPriceVisible ? '✓ Prices Visible to Client' : 'Hidden from Client Report'}
                      </button>
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="font-bold text-slate-800">
                      {activeProject.packageConfig?.name || `${activeProject.packageTier} Package`}
                    </div>
                    <div className="mt-1 text-slate-600">
                      Spec Standard: {activeProject.packageConfig?.specificationStandard || 'Custom'}
                    </div>
                    <div className="mt-0.5 text-slate-600">
                      Preferred Grades: {activeProject.packageConfig?.preferredGrades || 'Configurable'}
                    </div>
                  </div>
                </div>

                <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-sm">
                  <h3 className="text-sm font-bold text-slate-900">Connected BuildTrack ERP Workflow</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Interior Project',
                      'Rooms & Floors',
                      'Product Selection',
                      'Budget',
                      'Client Approval',
                      'Interior Quotation',
                      'Procurement PR',
                      'Installation',
                    ].map((st, idx) => (
                      <span
                        key={st}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700"
                      >
                        {idx + 1}. {st}
                      </span>
                    ))}
                  </div>
                  <div className="text-slate-600">
                    Client: <strong>{activeProject.customer?.name || activeProject.clientName || 'Unassigned'}</strong> • Linked ERP Project:{' '}
                    <strong>{activeProject.project ? `${activeProject.project.code} (${activeProject.project.name})` : 'Not linked'}</strong>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('ROOM_SELECTION')}
                      className="rounded-lg bg-amber-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-amber-400"
                    >
                      Open Room-Wise Selection →
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadPdf({ mode: 'FULL_PROJECT' })}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-3 py-1.5 font-semibold text-white"
                    >
                      <Download className="h-3.5 w-3.5" /> Full Project PDF
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FLOORS & ROOMS */}
          {activeTab === 'FLOORS_ROOMS' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-sm">
                <h3 className="text-sm font-bold text-slate-900">Floors &amp; Levels ({activeProject.floors?.length || 0})</h3>
                <form onSubmit={handleAddFloor} className="flex gap-2">
                  <input
                    required
                    value={newFloorName}
                    onChange={(e) => setNewFloorName(e.target.value)}
                    placeholder="e.g. First Floor, Penthouse, Mezzanine"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2"
                  />
                  <button type="submit" className="rounded-lg bg-slate-950 px-4 py-2 font-bold text-white">+ Add Floor</button>
                </form>
                <div className="divide-y divide-slate-100">
                  {(activeProject.floors || []).map((f: any) => (
                    <div key={f.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <span className="font-bold text-slate-900">{f.name}</span>
                        <span className="ml-2 text-slate-500">Level #{f.levelOrder}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (!window.confirm(`Delete floor "${f.name}"?`)) return;
                          apiFetch(`/interior/floors/${f.id}`, { method: 'DELETE' }).then(refreshActiveProject);
                        }}
                        className="rounded p-1 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-sm">
                <h3 className="text-sm font-bold text-slate-900">Rooms &amp; Interior Areas ({activeProject.rooms?.length || 0})</h3>
                <form onSubmit={handleAddRoom} className="grid gap-2 sm:grid-cols-2">
                  <select value={newRoomFloorId} onChange={(e) => setNewRoomFloorId(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-2">
                    {(activeProject.floors || []).map((f: any) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                  <select value={newRoomType} onChange={(e) => setNewRoomType(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-2">
                    {INTERIOR_ROOM_CATEGORIES.map((c) => <option key={c.code} value={c.code}>{c.letter}. {c.name}</option>)}
                  </select>
                  <input required placeholder="Room Name (e.g. Master Bedroom) *" value={newRoomName} onChange={(e) => setNewRoomName(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2" />
                  <div className="flex gap-1.5">
                    <input type="number" placeholder="Sq.Ft." value={newRoomArea} onChange={(e) => setNewRoomArea(e.target.value)} className="w-1/2 rounded-lg border border-slate-300 px-2.5 py-2" />
                    <input placeholder="Dims e.g. 14x16ft" value={newRoomDims} onChange={(e) => setNewRoomDims(e.target.value)} className="w-1/2 rounded-lg border border-slate-300 px-2.5 py-2" />
                  </div>
                  <button type="submit" className="sm:col-span-2 rounded-lg bg-amber-500 py-2 font-bold text-slate-950 hover:bg-amber-400">
                    + Add Room to Project
                  </button>
                </form>

                <div className="divide-y divide-slate-100">
                  {(activeProject.rooms || []).map((rm: any) => (
                    <div key={rm.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <div className="font-bold text-slate-900">{rm.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {rm.floor?.name || '-'} • {rm.roomType} • {Number(rm.areaSqFt || 0)} Sq. Ft. {rm.dimensions ? `• ${rm.dimensions}` : ''} • {rm._count?.selections || 0} products
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveRoomId(rm.id);
                            setActiveTab('ROOM_SELECTION');
                          }}
                          className="rounded border border-slate-300 px-2 py-1 font-semibold hover:bg-slate-50"
                        >
                          Select Products
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!window.confirm(`Delete room "${rm.name}" and its selections?`)) return;
                            apiFetch(`/interior/rooms/${rm.id}`, { method: 'DELETE' }).then(refreshActiveProject);
                          }}
                          className="rounded p-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PRODUCT CATEGORIES */}
          {activeTab === 'CATEGORIES' && (
            <div className="grid gap-6 lg:grid-cols-3">
              <form onSubmit={handleAddCustomCategory} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-sm">
                <h3 className="text-sm font-bold text-slate-900">Create Custom Category &amp; Fields</h3>
                <input
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g. Home Spa & Sauna / Acoustic Studio"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
                <select value={catBudgetGroup} onChange={(e) => setCatBudgetGroup(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                  {INTERIOR_BUDGET_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
                <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="font-semibold">Optional Custom Product Fields</div>
                  <div className="flex gap-1.5">
                    <input
                      value={catCustomFieldLabel}
                      onChange={(e) => setCatCustomFieldLabel(e.target.value)}
                      placeholder="Field e.g. Kelvin / Fire Rating"
                      className="flex-1 rounded border border-slate-300 px-2 py-1"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!catCustomFieldLabel.trim()) return;
                        const k = catCustomFieldLabel.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
                        setCatCustomFields((prev) => [...prev, { key: k, label: catCustomFieldLabel.trim() }]);
                        setCatCustomFieldLabel('');
                      }}
                      className="rounded bg-slate-950 px-2.5 py-1 font-bold text-white"
                    >
                      + Field
                    </button>
                  </div>
                  {catCustomFields.map((f) => (
                    <div key={f.key} className="text-[11px] text-slate-600">• {f.label}</div>
                  ))}
                </div>
                <button type="submit" className="w-full rounded-lg bg-amber-500 py-2 font-bold text-slate-950">
                  Save Category
                </button>
              </form>

              <div className="lg:col-span-2 grid gap-3 sm:grid-cols-2">
                {(meta?.categories || []).map((c: any) => (
                  <div key={c.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{c.name}</span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {c.budgetGroup} • {c.subcategories?.length || 0} items
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(c.subcategories || []).map((sub: any) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            if (!activeRoomId) {
                              setError('Create/select a room first.');
                              return;
                            }
                            setEditingSelection(null);
                            setPresetProductName(sub.name);
                            setPresetCategoryName(c.name);
                            setSelModalOpen(true);
                          }}
                          title="Add this product to the active room"
                          className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-amber-400 hover:bg-amber-50"
                        >
                          + {sub.name}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-1.5 border-t border-slate-100 pt-2">
                      <input
                        value={subcatInputs[c.id] || ''}
                        onChange={(e) => setSubcatInputs((prev) => ({ ...prev, [c.id]: e.target.value }))}
                        placeholder="Add custom subcategory/item..."
                        className="min-w-0 flex-1 rounded border border-slate-300 px-2 py-1 text-[11px]"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const name = (subcatInputs[c.id] || '').trim();
                          if (!name) return;
                          await apiFetch(`/interior/categories/${c.id}/subcategories`, {
                            method: 'POST',
                            body: JSON.stringify({ name }),
                          });
                          setSubcatInputs((prev) => ({ ...prev, [c.id]: '' }));
                          await refreshActiveProject();
                        }}
                        className="rounded bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        + Add
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: REUSABLE PRODUCT CATALOGUE */}
          {activeTab === 'CATALOGUE' && (
            <InteriorCatalogPanel
              categories={meta?.categories || []}
              products={products}
              materials={meta?.materials || []}
              activeRoomId={activeRoomId}
              onRefresh={refreshActiveProject}
              onAddProductToRoom={async (prod) => {
                if (!activeRoomId) {
                  setError('Create/select a room first.');
                  return;
                }
                await apiFetch(`/interior/projects/${activeProject.id}/selections`, {
                  method: 'POST',
                  body: JSON.stringify({
                    roomId: activeRoomId,
                    productId: prod.id,
                  }),
                });
                setMsg(`Added "${prod.name}" to room.`);
                await refreshActiveProject();
                setActiveTab('ROOM_SELECTION');
              }}
            />
          )}

          {/* TAB 5: ROOM-WISE VISUAL PRODUCT SELECTION + REFERENCE GALLERY & MOOD BOARD */}
          {activeTab === 'ROOM_SELECTION' && (
            <div className="space-y-5">
              {/* Room Switcher Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(activeProject.rooms || []).map((rm: any) => (
                    <button
                      key={rm.id}
                      type="button"
                      onClick={() => {
                        setActiveRoomId(rm.id);
                        setPresetCatCode('');
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        activeRoomId === rm.id
                          ? 'bg-amber-500 text-slate-950'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {rm.name} ({(activeProject.selections || []).filter((s: any) => s.roomId === rm.id).length})
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {compareIds.length >= 2 && (
                    <button
                      type="button"
                      onClick={handleRunCompare}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <Columns3 className="h-3.5 w-3.5" /> Compare ({compareIds.length})
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!activeRoomId}
                    onClick={() => {
                      setEditingSelection(null);
                      setPresetProductName(undefined);
                      setPresetCategoryName(activeRoomCategory?.name);
                      setSelModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Product / Custom Item
                  </button>
                </div>
              </div>

              {/* Quick Item Presets across All 18 A–R Categories */}
              {activeRoomCategory && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-slate-800">
                      Quick Pick for {activeRoom?.name || 'Active Room'} — Category {activeRoomCategory.letter}. {activeRoomCategory.name} ({activeRoomCategory.items.length} products):
                    </div>
                    <select
                      value={effectivePresetCode}
                      onChange={(e) => setPresetCatCode(e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold"
                    >
                      {INTERIOR_ROOM_CATEGORIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.letter}. {c.name} ({c.items.length})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeRoomCategory.items.map((itemLabel) => (
                      <button
                        key={itemLabel}
                        type="button"
                        onClick={() => {
                          setEditingSelection(null);
                          setPresetProductName(itemLabel);
                          setPresetCategoryName(`${activeRoomCategory.letter}. ${activeRoomCategory.name}`);
                          setSelModalOpen(true);
                        }}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:border-amber-400 hover:bg-amber-50"
                      >
                        + {itemLabel}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Selected Product Cards */}
              {roomSelections.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                  No products selected in <strong>{activeRoom?.name || 'this room'}</strong> yet. Click any preset above or click &ldquo;Add Product / Custom Item&rdquo;.
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {roomSelections.map((sel: any) => {
                    const isCmp = compareIds.includes(sel.id);
                    return (
                      <div key={sel.id} className="rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm">
                        <div className="flex gap-3">
                          {sel.primaryImageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={sel.primaryImageUrl} alt={sel.productName} className="h-20 w-20 shrink-0 rounded-lg border border-slate-200 object-cover" />
                          ) : (
                            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[10px] text-slate-400">
                              No Photo
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-start justify-between gap-1">
                              <div className="font-bold text-slate-900">
                                {sel.productName}
                                {sel.isAlternative && (
                                  <span className="ml-1.5 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] text-indigo-800">ALTERNATIVE</span>
                                )}
                              </div>
                              <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${STATUS_BADGE[sel.approvalStatus] || 'bg-slate-100'}`}>
                                {sel.approvalStatus} (V{sel.versionNumber})
                              </span>
                            </div>
                            <div className="mt-0.5 font-semibold text-amber-700">
                              {sel.brand || 'Custom Brand'} {sel.modelNumber ? `• ${sel.modelNumber}` : ''} {sel.sku ? `(${sel.sku})` : ''}
                            </div>
                            <div className="mt-1 text-[11px] text-slate-600">
                              {[sel.materialType, sel.dimensions, sel.colour, sel.finish].filter(Boolean).join(' • ') || sel.technicalSpecs || '-'}
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-slate-950">
                                {Number(sel.quantity)} {sel.unit} × {sel.estimatedRate != null ? formatINR(sel.estimatedRate) : '—'} ={' '}
                                <span className="text-emerald-700">{sel.totalAmount != null ? formatINR(sel.totalAmount) : 'Hidden'}</span>
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                          <label className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                            <input
                              type="checkbox"
                              checked={isCmp}
                              onChange={() =>
                                setCompareIds((prev) =>
                                  isCmp ? prev.filter((x) => x !== sel.id) : [...prev, sel.id],
                                )
                              }
                            />
                            Compare
                          </label>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => downloadPdf({ mode: 'PRODUCT_SHEET', selectionId: sel.id })}
                              className="rounded border border-slate-200 px-2 py-1 font-semibold hover:bg-slate-50"
                            >
                              Spec PDF
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSelection(sel);
                                setSelModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 font-semibold hover:bg-slate-50"
                            >
                              <Pencil className="h-3 w-3" /> Edit / Substitute
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (!window.confirm(`Delete product selection "${sel.productName}"?`)) return;
                                apiFetch(`/interior/selections/${sel.id}`, { method: 'DELETE' }).then(refreshActiveProject);
                              }}
                              className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Room Reference Gallery (3D Renders, Floor Plans, Elevations) & Mood Boards */}
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm">
                  <div className="font-bold text-slate-900">
                    Room Reference Gallery — 3D Renders, Floor Plans &amp; Elevations ({roomRefImages.length})
                  </div>
                  <form onSubmit={handleAddRefImage} className="grid gap-2 sm:grid-cols-3">
                    <select value={refType} onChange={(e) => setRefType(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5">
                      <option value="3D_RENDER">3D Render</option>
                      <option value="FLOOR_PLAN">Floor Plan</option>
                      <option value="ELEVATION">Elevation Drawing</option>
                      <option value="REFERENCE_PHOTO">Reference Photo</option>
                      <option value="DESIGN_IMAGE">Design Image</option>
                      <option value="MOOD_BOARD">Mood Board Image</option>
                    </select>
                    <input required placeholder="Title *" value={refTitle} onChange={(e) => setRefTitle(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5 sm:col-span-2" />
                    <input required placeholder="Image URL or upload →" value={refImageUrl} onChange={(e) => setRefImageUrl(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5 sm:col-span-2" />
                    <div className="flex gap-1">
                      <label className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded border border-slate-300 bg-slate-50 px-2 py-1.5 font-semibold">
                        <Upload className="h-3.5 w-3.5" /> File
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadRefImageFile(e.target.files?.[0])} />
                      </label>
                      <button type="submit" className="rounded bg-slate-950 px-3 py-1.5 font-bold text-white">Add</button>
                    </div>
                  </form>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {roomRefImages.map((img: any) => (
                      <div key={img.id} className="relative overflow-hidden rounded-lg border border-slate-200">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={img.imageUrl} alt={img.title} className="h-24 w-full object-cover" />
                        <div className="p-1.5">
                          <div className="truncate font-bold">{img.title}</div>
                          <div className="text-[10px] text-slate-500">{img.imageType}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (!window.confirm(`Delete reference image "${img.title}"?`)) return;
                            apiFetch(`/interior/reference-images/${img.id}`, { method: 'DELETE' }).then(refreshActiveProject);
                          }}
                          className="absolute right-1 top-1 rounded bg-red-600 p-1 text-white"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm">
                  <div className="font-bold text-slate-900">Visual Mood Boards ({roomMoodBoards.length})</div>
                  <form onSubmit={handleCreateMoodBoard} className="grid gap-2 sm:grid-cols-2">
                    <input required placeholder="Mood Board Title *" value={mbTitle} onChange={(e) => setMbTitle(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
                    <input placeholder="Palette (e.g. Warm Walnut + Brass)" value={mbPalette} onChange={(e) => setMbPalette(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
                    <input placeholder="Design notes..." value={mbDesc} onChange={(e) => setMbDesc(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5 sm:col-span-2" />
                    <button type="submit" className="sm:col-span-2 rounded bg-slate-950 py-1.5 font-bold text-white">+ Save Mood Board</button>
                  </form>
                  <div className="space-y-2">
                    {roomMoodBoards.map((mb: any) => (
                      <div key={mb.id} className="flex items-start justify-between rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                        <div>
                          <div className="font-bold text-slate-900">{mb.title}</div>
                          {mb.themePalette && <div className="text-[11px] font-semibold text-amber-700">Palette: {mb.themePalette}</div>}
                          {mb.description && <div className="text-[11px] text-slate-600">{mb.description}</div>}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (!window.confirm(`Delete mood board "${mb.title}"?`)) return;
                            apiFetch(`/interior/mood-boards/${mb.id}`, { method: 'DELETE' }).then(refreshActiveProject);
                          }}
                          className="text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: PRODUCT COMPARISON */}
          {activeTab === 'COMPARISON' && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Side-by-Side Product Comparison</h3>
                  <p className="text-slate-500">Pick 2–4 products (or alternative proposals) to compare specs, finish, price &amp; warranty and pick the final product.</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={handleRunCompare} className="rounded-lg bg-indigo-600 px-3.5 py-2 font-bold text-white">
                    Compare Selected ({compareIds.length})
                  </button>
                  {compareIds.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => downloadPdf({ mode: 'COMPARISON', selectionIds: compareIds.join(',') })}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-3.5 py-2 font-bold text-white"
                    >
                      <Download className="h-3.5 w-3.5" /> Comparison PDF
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(activeProject.selections || []).map((sel: any) => {
                  const checked = compareIds.includes(sel.id);
                  return (
                    <button
                      key={sel.id}
                      type="button"
                      onClick={() =>
                        setCompareIds((prev) =>
                          checked ? prev.filter((x) => x !== sel.id) : [...prev, sel.id],
                        )
                      }
                      className={`rounded-lg border px-2.5 py-1 font-semibold ${
                        checked ? 'border-indigo-500 bg-indigo-50 text-indigo-800' : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      {checked ? '✓ ' : '+ '}{sel.productName} {sel.brand ? `(${sel.brand})` : ''}
                    </button>
                  );
                })}
              </div>

              {comparisonData && (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950 text-white">
                      <tr>
                        <th className="p-3">Specification</th>
                        {comparisonData.items.map((item: any) => (
                          <th key={item.id} className="p-3">
                            <div>{item.productName}</div>
                            <button
                              type="button"
                              onClick={() => handleChooseWinner(item.id)}
                              className="mt-1.5 rounded bg-amber-500 px-2.5 py-1 text-[10px] font-bold text-slate-950 hover:bg-amber-400"
                            >
                              Choose Final Product
                            </button>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {comparisonData.rows.map((row: any) => (
                        <tr key={row.key}>
                          <td className="p-3 font-bold text-slate-700">{row.label}</td>
                          {comparisonData.items.map((item: any) => {
                            let val = row.key === 'roomName' ? item.room?.name : item[row.key];
                            if ((row.key === 'estimatedRate' || row.key === 'totalAmount') && val != null) {
                              val = formatINR(val);
                            }
                            return <td key={item.id} className="p-3 text-slate-800">{val || '—'}</td>;
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 7: COMPLETE SPECIFICATIONS & INSTALLATION TRACKING */}
          {activeTab === 'SPECIFICATIONS' && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900">Complete Project Specifications &amp; Installation Tracker</h3>
                <div className="flex gap-2">
                  <input
                    value={specSearch}
                    onChange={(e) => setSpecSearch(e.target.value)}
                    placeholder="Filter specifications..."
                    className="rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                  <select value={specRoomFilter} onChange={(e) => setSpecRoomFilter(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5">
                    <option value="">All Rooms</option>
                    {(activeProject.rooms || []).map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-950 text-white">
                    <tr>
                      <th className="p-2.5">Room / Category</th>
                      <th className="p-2.5">Product &amp; Brand</th>
                      <th className="p-2.5">Material, Dims, Colour &amp; Finish</th>
                      <th className="p-2.5">Qty &amp; Amount</th>
                      <th className="p-2.5">Approval</th>
                      <th className="p-2.5">Installation Stage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(activeProject.selections || [])
                      .filter((s: any) => {
                        const mRoom = !specRoomFilter || s.roomId === specRoomFilter;
                        const q = specSearch.trim().toLowerCase();
                        const mText = !q || [s.productName, s.brand, s.modelNumber, s.colour, s.finish, s.technicalSpecs].filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
                        return mRoom && mText;
                      })
                      .map((sel: any) => {
                        const inst = sel.installationRecords?.[0];
                        return (
                          <tr key={sel.id}>
                            <td className="p-2.5">
                              <div className="font-bold">{sel.room?.name || '-'}</div>
                              <div className="text-[11px] text-slate-500">{sel.categoryName}</div>
                            </td>
                            <td className="p-2.5">
                              <div className="font-bold text-slate-900">{sel.productName}</div>
                              <div className="text-[11px] text-amber-700">{sel.brand || '-'} {sel.modelNumber ? `• ${sel.modelNumber}` : ''}</div>
                            </td>
                            <td className="p-2.5 text-[11px] text-slate-600">
                              {[sel.materialType, sel.dimensions, sel.colour, sel.finish, sel.technicalSpecs].filter(Boolean).join(' • ') || '-'}
                            </td>
                            <td className="p-2.5 font-semibold">
                              <div>{Number(sel.quantity)} {sel.unit}</div>
                              <div>{sel.totalAmount != null ? formatINR(sel.totalAmount) : 'Hidden'}</div>
                            </td>
                            <td className="p-2.5">
                              <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${STATUS_BADGE[sel.approvalStatus] || ''}`}>
                                {sel.approvalStatus}
                              </span>
                            </td>
                            <td className="p-2.5">
                              <select
                                value={inst?.status || 'PLANNED'}
                                onChange={(e) =>
                                  apiFetch(`/interior/selections/${sel.id}/installation`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ status: e.target.value }),
                                  }).then(refreshActiveProject)
                                }
                                className="rounded border border-slate-300 px-2 py-1 text-[11px]"
                              >
                                <option value="PLANNED">PLANNED</option>
                                <option value="IN_PROCUREMENT">IN_PROCUREMENT</option>
                                <option value="DELIVERED">DELIVERED</option>
                                <option value="INSTALLED">INSTALLED</option>
                                <option value="VERIFIED">VERIFIED</option>
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 8: BUDGET SUMMARY */}
          {activeTab === 'BUDGET' && (
            <div className="grid gap-6 lg:grid-cols-3 text-xs">
              <div className="lg:col-span-2 space-y-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="mb-3 text-sm font-bold text-slate-900">Room-Wise Interior Cost Breakdown</h3>
                  <div className="divide-y divide-slate-100">
                    {(activeProject.budget?.roomBreakdown || []).map((rb: any) => (
                      <div key={rb.roomId} className="flex items-center justify-between py-2">
                        <div>
                          <span className="font-bold text-slate-900">{rb.roomName}</span>
                          <span className="ml-2 text-slate-500">({rb.floorName} • {rb.itemCount} items)</span>
                        </div>
                        <span className="font-extrabold text-slate-950">{formatINR(rb.roomTotal)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="mb-3 text-sm font-bold text-slate-900">Category-Wise &amp; Pricing-Mode Cost Breakdown</h3>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {Object.entries(activeProject.budget?.categoryBreakdown || {})
                      .filter(([k]) => k !== 'pricingModes')
                      .map(([k, v]: [string, any]) => (
                        <div key={k} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                          <span className="font-semibold text-slate-700">{k}</span>
                          <span className="font-bold text-slate-950">{formatINR(v)}</span>
                        </div>
                      ))}
                  </div>
                  <div className="mt-4 border-t border-slate-200 pt-3">
                    <div className="mb-2 font-bold text-slate-700">By Pricing Structure:</div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {Object.entries(activeProject.budget?.categoryBreakdown?.pricingModes || {}).map(([pm, v]: [string, any]) => (
                        <div key={pm} className="flex items-center justify-between rounded border border-slate-200 px-3 py-1.5">
                          <span>{(INTERIOR_PRICING_MODE_LABELS as any)[pm] || pm}</span>
                          <span className="font-bold">{formatINR(v)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <form onSubmit={handleSaveBudgetCharges} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm h-fit">
                <h3 className="text-sm font-bold text-slate-900">Additional Costs, Discount &amp; Taxes</h3>
                <div>
                  <label className="mb-1 block font-semibold">Products Subtotal</label>
                  <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 font-bold">
                    {formatINR(activeProject.budget?.productTotal || 0)}
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Installation &amp; Labour Cost (₹)</label>
                  <input type="number" step="0.01" value={bInstall} onChange={(e) => setBInstall(e.target.value)} className="w-full rounded border border-slate-300 px-3 py-1.5" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Transportation Cost (₹)</label>
                  <input type="number" step="0.01" value={bTransport} onChange={(e) => setBTransport(e.target.value)} className="w-full rounded border border-slate-300 px-3 py-1.5" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Other Charges (₹)</label>
                  <input type="number" step="0.01" value={bOther} onChange={(e) => setBOther(e.target.value)} className="w-full rounded border border-slate-300 px-3 py-1.5" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block font-semibold">Discount Type</label>
                    <select value={bDiscountType} onChange={(e) => setBDiscountType(e.target.value)} className="w-full rounded border border-slate-300 px-2 py-1.5">
                      <option value="FIXED">Fixed (₹)</option>
                      <option value="PERCENT">Percent (%)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Discount Value</label>
                    <input type="number" step="0.01" value={bDiscountVal} onChange={(e) => setBDiscountVal(e.target.value)} className="w-full rounded border border-slate-300 px-2 py-1.5" />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">GST / Tax Rate (%)</label>
                  <input type="number" step="0.01" value={bTaxRate} onChange={(e) => setBTaxRate(e.target.value)} className="w-full rounded border border-slate-300 px-3 py-1.5" />
                </div>
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3">
                  <div className="text-[11px] font-bold uppercase text-emerald-800">Final Estimated Interior Budget</div>
                  <div className="mt-1 text-xl font-extrabold text-emerald-900">
                    {formatINR(activeProject.budget?.finalEstimatedBudget || 0)}
                  </div>
                </div>
                <button type="submit" className="w-full rounded-lg bg-slate-950 py-2 font-bold text-white">
                  Save &amp; Recalculate Budget
                </button>
              </form>
            </div>
          )}

          {/* TAB 9: CLIENT APPROVAL & VERSION HISTORY */}
          {activeTab === 'APPROVAL' && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Client Approval &amp; Substitution History</h3>
                  <p className="text-slate-500">Review product selections, submit client decisions with comments, and track substitutions.</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => handleApprovalDecision('APPROVED')} className="rounded bg-emerald-600 px-3 py-1.5 font-bold text-white">
                    ✓ Approve Selected ({selectedForApproval.length})
                  </button>
                  <button type="button" onClick={() => handleApprovalDecision('REVISION_REQUESTED')} className="rounded bg-blue-600 px-3 py-1.5 font-bold text-white">
                    Request Revision
                  </button>
                  <button type="button" onClick={() => handleApprovalDecision('ALTERNATIVE_SUGGESTED')} className="rounded bg-indigo-600 px-3 py-1.5 font-bold text-white">
                    Suggest Alternative
                  </button>
                  <button type="button" onClick={() => handleApprovalDecision('REJECTED')} className="rounded bg-red-600 px-3 py-1.5 font-bold text-white">
                    Reject
                  </button>
                </div>
              </div>

              <input
                value={approvalComment}
                onChange={(e) => setApprovalComment(e.target.value)}
                placeholder="Client comments / feedback for approval decision..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />

              <div className="divide-y divide-slate-100">
                {(activeProject.selections || []).map((sel: any) => {
                  const checked = selectedForApproval.includes(sel.id);
                  return (
                    <div key={sel.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                      <label className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedForApproval((prev) =>
                              checked ? prev.filter((x) => x !== sel.id) : [...prev, sel.id],
                            )
                          }
                        />
                        <div>
                          <div className="font-bold text-slate-900">
                            {sel.productName} <span className="font-normal text-slate-500">({sel.room?.name})</span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {sel.brand || '-'} {sel.modelNumber || ''} • Version V{sel.versionNumber} • {sel.colour || '-'} {sel.finish || ''}
                          </div>
                        </div>
                      </label>
                      <span className={`rounded border px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE[sel.approvalStatus] || ''}`}>
                        {sel.approvalStatus}
                      </span>
                    </div>
                  );
                })}
              </div>

              {(activeProject.approvals || []).length > 0 && (
                <div className="border-t border-slate-200 pt-4">
                  <div className="mb-2 font-bold text-slate-800">Recent Approval Decisions Audit Log</div>
                  <div className="space-y-1.5">
                    {activeProject.approvals.slice(0, 15).map((ap: any) => (
                      <div key={ap.id} className="flex flex-wrap items-center justify-between rounded border border-slate-100 bg-slate-50 px-3 py-1.5 text-[11px]">
                        <span>
                          <strong>{ap.decision}</strong> (V{ap.versionNumber}) by <strong>{ap.decidedByName}</strong>
                          {ap.comments ? ` — "${ap.comments}"` : ''}
                        </span>
                        <span className="text-slate-400">{formatDate(ap.decidedAt)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 10: PDF REPORTS & ERP SYNC */}
          {activeTab === 'REPORTS_SYNC' && (
            <div className="grid gap-6 lg:grid-cols-2 text-xs">
              <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-base font-bold text-slate-900">
                  A4 Interior Specification PDF Reports
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <button type="button" onClick={() => downloadPdf({ mode: 'FULL_PROJECT' })} className="flex items-center justify-center gap-1.5 rounded-lg bg-slate-950 px-3 py-2.5 font-bold text-white">
                    <Download className="h-4 w-4" /> Full Project PDF
                  </button>
                  <button type="button" onClick={() => downloadPdf({ mode: 'CLIENT_APPROVAL' })} className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2.5 font-bold text-white">
                    <Download className="h-4 w-4" /> Client Approval Report
                  </button>
                </div>

                <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="font-bold">Individual Room PDF</div>
                  <div className="flex gap-2">
                    <select value={pdfRoomId} onChange={(e) => setPdfRoomId(e.target.value)} className="flex-1 rounded border border-slate-300 px-2.5 py-1.5">
                      {(activeProject.rooms || []).map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                    <button type="button" onClick={() => downloadPdf({ mode: 'ROOM', roomId: pdfRoomId })} className="rounded bg-amber-500 px-3 py-1.5 font-bold text-slate-950">
                      Room PDF
                    </button>
                  </div>
                </div>

                <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="font-bold">Selected Category PDF</div>
                  <div className="flex gap-2">
                    <input value={pdfCategory} onChange={(e) => setPdfCategory(e.target.value)} placeholder="e.g. Kitchen, Lighting, Furniture" className="flex-1 rounded border border-slate-300 px-2.5 py-1.5" />
                    <button type="button" onClick={() => downloadPdf({ mode: 'CATEGORY', categoryName: pdfCategory })} className="rounded bg-amber-500 px-3 py-1.5 font-bold text-slate-950">
                      Category PDF
                    </button>
                  </div>
                </div>

                <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="font-bold">Optional Combined Construction + Interior Project Report</div>
                  <div className="flex gap-2">
                    <select value={combinedConstId} onChange={(e) => setCombinedConstId(e.target.value)} className="flex-1 rounded border border-slate-300 px-2.5 py-1.5">
                      <option value="">-- Select Construction SPEC Schedule (Optional) --</option>
                      {(meta?.constructionSchedules || []).map((cs: any) => (
                        <option key={cs.id} value={cs.id}>{cs.scheduleNumber} — {cs.title}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!combinedConstId}
                      onClick={() => downloadPdf({ mode: 'FULL_PROJECT', combinedScheduleId: combinedConstId })}
                      className="rounded bg-slate-950 px-3 py-1.5 font-bold text-white disabled:opacity-50"
                    >
                      Combined PDF
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-base font-bold text-slate-900">BuildTrack ERP Integrations</h3>
                <p className="text-slate-600">
                  Selection and approval never deduct inventory or create duplicate accounting entries. Use the actions below to convert approved specifications cleanly into Quotations or Purchase Requisitions.
                </p>

                <form onSubmit={handleSaveErpLinks} className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
                  <div className="sm:col-span-4 text-[11px] font-bold uppercase text-slate-700">
                    Linked Customer, ERP Project &amp; Site (Shown in Quotation &amp; PR)
                  </div>
                  <select
                    value={syncCustomerId}
                    onChange={(e) => {
                      const cid = e.target.value;
                      setSyncCustomerId(cid);
                      const matchedProj = cid ? (meta?.erpProjects || []).find((p: any) => p.customerId === cid) : null;
                      if (matchedProj) {
                        setSyncErpProjectId(matchedProj.id);
                        const firstSite = (meta?.erpSites || []).find((s: any) => s.projectId === matchedProj.id);
                        if (firstSite) setSyncErpSiteId(firstSite.id);
                      }
                    }}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    <option value="">-- Select Customer --</option>
                    {(meta?.customers || []).map((c: any) => (
                      <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
                    ))}
                  </select>
                  <select
                    value={syncErpProjectId}
                    onChange={(e) => {
                      setSyncErpProjectId(e.target.value);
                      const firstSite = (meta?.erpSites || []).find((s: any) => s.projectId === e.target.value);
                      setSyncErpSiteId(firstSite?.id || '');
                    }}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    <option value="">-- Select ERP Project --</option>
                    {(meta?.erpProjects || []).map((p: any) => {
                      const cName = p.customer?.name || p.clientName;
                      return (
                        <option key={p.id} value={p.id}>
                          {p.code} — {p.name}{cName ? ` (${cName})` : ''}
                        </option>
                      );
                    })}
                  </select>
                  <select
                    value={syncErpSiteId}
                    onChange={(e) => setSyncErpSiteId(e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    <option value="">-- Select ERP Site --</option>
                    {(meta?.erpSites || [])
                      .filter((s: any) => !syncErpProjectId || s.projectId === syncErpProjectId)
                      .map((s: any) => (
                        <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
                      ))}
                  </select>
                  <button type="submit" className="rounded-lg bg-slate-950 px-3 py-1.5 font-bold text-white hover:bg-slate-800">
                    Save ERP Link
                  </button>
                </form>

                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="font-bold text-slate-900">1. Create Customer Quotation from Interior Project</div>
                  <div className="text-[11px] text-slate-600">
                    Customer: <strong>{activeProject.customer?.name || activeProject.clientName || 'Not linked (select above)'}</strong>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleCreateQuotation(false)}
                      className="rounded-lg bg-amber-500 px-3.5 py-2 font-bold text-slate-950 hover:bg-amber-400"
                    >
                      Export All Active Items → Quotation
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCreateQuotation(true)}
                      className="rounded-lg bg-slate-950 px-3.5 py-2 font-bold text-white"
                    >
                      Export Approved Only → Quotation
                    </button>
                  </div>
                  {(activeProject.quotationLinks || []).length > 0 && (
                    <div className="pt-2 space-y-1">
                      {activeProject.quotationLinks.map((ql: any) => (
                        <div key={ql.id} className="text-[11px] font-semibold text-emerald-700">
                          ✓ Linked Quotation: {ql.quotation?.quotationNumber}
                          {ql.quotation?.customer?.name || activeProject.customer?.name ? ` • Customer: ${ql.quotation?.customer?.name || activeProject.customer?.name}` : ''} ({ql.quotation?.status} • {formatINR(ql.quotation?.grandTotal)})
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="font-bold text-slate-900">2. Plan Procurement Purchase Requisition (PR)</div>
                  <p className="text-[11px] text-slate-500">
                    Customer: <strong>{activeProject.customer?.name || activeProject.clientName || '—'}</strong> • ERP Project:{' '}
                    <strong>{activeProject.project ? `${activeProject.project.code} (${activeProject.project.name})` : 'Not linked'}</strong> • Site:{' '}
                    <strong>{activeProject.site?.name || 'Not linked'}</strong>. Requires Approved products linked to ERP Material Master. Never deducts stock automatically.
                  </p>
                  <button
                    type="button"
                    onClick={handlePlanProcurement}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700"
                  >
                    <ShoppingCart className="h-4 w-4" /> Plan Purchase Requisition for Approved Materials
                  </button>
                  {createdPrs.length > 0 && (
                    <div className="pt-2 space-y-1">
                      {createdPrs.map((pr: any) => (
                        <div key={pr.id} className="text-[11px] font-semibold text-emerald-700">
                          ✓ Created PR: {pr.prNumber} • Customer: {pr.project?.customer?.name || pr.project?.clientName || activeProject.customer?.name || '—'} • {pr.project?.code} / {pr.site?.name}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Selection Create/Edit Modal */}
      {activeProject && (
        <InteriorSelectionFormModal
          open={selModalOpen}
          projectId={activeProject.id}
          rooms={activeProject.rooms || []}
          categories={meta?.categories || []}
          materials={meta?.materials || []}
          referenceImages={activeProject.referenceImages || []}
          catalogProducts={products}
          defaultRoomId={activeRoomId}
          initialPresetName={presetProductName}
          initialCategoryName={presetCategoryName}
          editingSelection={editingSelection}
          onClose={() => setSelModalOpen(false)}
          onSaved={refreshActiveProject}
        />
      )}
    </div>
  );
}
