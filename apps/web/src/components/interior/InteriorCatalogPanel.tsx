'use client';

import React, { useState } from 'react';
import { ImagePlus, Layers, PackagePlus, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { INTERIOR_BUDGET_GROUPS, INTERIOR_PRICING_MODES, INTERIOR_UNITS } from '@buildtrack/shared';
import { apiFetch, formatINR } from '@/lib/api';

interface Props {
  categories: any[];
  products: any[];
  materials: any[];
  activeRoomId?: string;
  onRefresh: () => Promise<void>;
  onAddProductToRoom?: (product: any) => void;
}

export function InteriorCatalogPanel({
  categories,
  products,
  materials,
  activeRoomId,
  onRefresh,
  onAddProductToRoom,
}: Props) {
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterBrand, setFilterBrand] = useState('');
  const [filterMaterial, setFilterMaterial] = useState('');
  const [filterColour, setFilterColour] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add/Edit Product form state
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [pCatName, setPCatName] = useState('Living Room');
  const [pSubName, setPSubName] = useState('');
  const [pBrand, setPBrand] = useState('');
  const [pManufacturer, setPManufacturer] = useState('');
  const [pModel, setPModel] = useState('');
  const [pSku, setPSku] = useState('');
  const [pMaterialType, setPMaterialType] = useState('');
  const [pGrade, setPGrade] = useState('');
  const [pDimensions, setPDimensions] = useState('');
  const [pThickness, setPThickness] = useState('');
  const [pColour, setPColour] = useState('');
  const [pFinish, setPFinish] = useState('');
  const [pSpecs, setPSpecs] = useState('');
  const [pWarranty, setPWarranty] = useState('');
  const [pUnit, setPUnit] = useState('Nos.');
  const [pRate, setPRate] = useState('0');
  const [pPricingMode, setPPricingMode] = useState('SUPPLY_AND_INSTALL');
  const [pImageUrl, setPImageUrl] = useState('');
  const [pGallery, setPGallery] = useState<string[]>([]);
  const [pDatasheetUrl, setPDatasheetUrl] = useState('');
  const [pMaterialId, setPMaterialId] = useState('');

  const filtered = products.filter((p) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      [p.name, p.brand, p.modelNumber, p.sku, p.categoryName, p.materialType, p.colour, p.finish]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    const matchesCat = !filterCategory || String(p.categoryName).toLowerCase().includes(filterCategory.toLowerCase());
    const matchesBrand = !filterBrand || String(p.brand || '').toLowerCase().includes(filterBrand.toLowerCase());
    const matchesMat = !filterMaterial || String(p.materialType || '').toLowerCase().includes(filterMaterial.toLowerCase());
    const matchesCol = !filterColour || String(p.colour || '').toLowerCase().includes(filterColour.toLowerCase());
    return matchesSearch && matchesCat && matchesBrand && matchesMat && matchesCol;
  });

  const resetForm = () => {
    setEditingProdId(null);
    setPName('');
    setPCatName('Living Room');
    setPSubName('');
    setPBrand('');
    setPManufacturer('');
    setPModel('');
    setPSku('');
    setPMaterialType('');
    setPGrade('');
    setPDimensions('');
    setPThickness('');
    setPColour('');
    setPFinish('');
    setPSpecs('');
    setPWarranty('');
    setPUnit('Nos.');
    setPRate('0');
    setPPricingMode('SUPPLY_AND_INSTALL');
    setPImageUrl('');
    setPGallery([]);
    setPDatasheetUrl('');
    setPMaterialId('');
  };

  const openEdit = (p: any) => {
    setEditingProdId(p.id);
    setPName(p.name || '');
    setPCatName(p.categoryName || 'Living Room');
    setPSubName(p.subcategoryName || '');
    setPBrand(p.brand || '');
    setPManufacturer(p.manufacturer || '');
    setPModel(p.modelNumber || '');
    setPSku(p.sku || '');
    setPMaterialType(p.materialType || '');
    setPGrade(p.materialGrade || '');
    setPDimensions(p.dimensions || '');
    setPThickness(p.thickness || '');
    setPColour(p.colour || '');
    setPFinish(p.finish || '');
    setPSpecs(p.technicalSpecs || '');
    setPWarranty(p.warranty || '');
    setPUnit(p.defaultUnit || 'Nos.');
    setPRate(String(p.defaultRate ?? 0));
    setPPricingMode(p.pricingMode || 'SUPPLY_AND_INSTALL');
    setPImageUrl(p.primaryImageUrl || '');
    setPGallery((p.images || []).map((i: any) => i.imageUrl));
    setPDatasheetUrl(p.datasheetUrl || '');
    setPMaterialId(p.materialId || '');
    setShowProductForm(true);
  };

  const handleUpload = (file: File | undefined, target: 'primary' | 'gallery' | 'datasheet') => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      if (target === 'primary') setPImageUrl(reader.result);
      else if (target === 'gallery') setPGallery((prev) => [...prev, reader.result as string]);
      else setPDatasheetUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      const catMatch = categories.find((c) => c.name.toLowerCase() === pCatName.toLowerCase());
      const payload = {
        name: pName,
        categoryId: catMatch?.id,
        categoryName: pCatName,
        subcategoryName: pSubName || undefined,
        materialId: pMaterialId || undefined,
        brand: pBrand || undefined,
        manufacturer: pManufacturer || undefined,
        modelNumber: pModel || undefined,
        sku: pSku || undefined,
        materialType: pMaterialType || undefined,
        materialGrade: pGrade || undefined,
        dimensions: pDimensions || undefined,
        thickness: pThickness || undefined,
        colour: pColour || undefined,
        finish: pFinish || undefined,
        technicalSpecs: pSpecs || undefined,
        warranty: pWarranty || undefined,
        defaultUnit: pUnit,
        defaultRate: Number(pRate || 0),
        pricingMode: pPricingMode,
        primaryImageUrl: pImageUrl || undefined,
        galleryImages: pGallery.map((imageUrl) => ({ imageUrl })),
        datasheetUrl: pDatasheetUrl || undefined,
      };
      if (editingProdId) {
        await apiFetch(`/interior/products/${editingProdId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setMsg(`Updated catalogue product "${pName}".`);
      } else {
        await apiFetch('/interior/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMsg(`Added "${pName}" to Reusable Interior Product Master.`);
      }
      resetForm();
      setShowProductForm(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product');
    }
  };

  const handleDeactivate = async (p: any) => {
    if (!window.confirm(`Remove catalogue product "${p.name}"?`)) return;
    try {
      await apiFetch(`/interior/products/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: false }),
      });
      setMsg(`Deactivated "${p.name}".`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to deactivate product');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Reusable Interior Product Master &amp; Image Library ({filtered.length})
          </h3>
          <p className="text-xs text-slate-500">
            Save interior furniture, modular fixtures, lighting, finishes &amp; appliances once and reuse across projects.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetForm();
            setShowProductForm((v) => !v);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
        >
          <Plus className="h-4 w-4" /> Add New Catalogue Product
        </button>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">{msg}</div>}

      {showProductForm && (
        <form
          onSubmit={handleSaveProduct}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm"
        >
          <div className="font-bold text-slate-900">
            {editingProdId ? 'Edit Catalogue Product' : 'Create Reusable Interior Product'}
          </div>
          <div className="grid gap-2.5 sm:grid-cols-4">
            <input required placeholder="Product Name *" value={pName} onChange={(e) => setPName(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5 sm:col-span-2" />
            <input required list="catalog-cats-list" placeholder="Category *" value={pCatName} onChange={(e) => setPCatName(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <datalist id="catalog-cats-list">
              {categories.map((c) => <option key={c.id} value={c.name} />)}
            </datalist>
            <input placeholder="Subcategory" value={pSubName} onChange={(e) => setPSubName(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
          </div>
          <div className="grid gap-2.5 sm:grid-cols-4">
            <input placeholder="Brand" value={pBrand} onChange={(e) => setPBrand(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <input placeholder="Manufacturer" value={pManufacturer} onChange={(e) => setPManufacturer(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <input placeholder="Model Number" value={pModel} onChange={(e) => setPModel(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <input placeholder="SKU (auto if blank)" value={pSku} onChange={(e) => setPSku(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
          </div>
          <div className="grid gap-2.5 sm:grid-cols-6">
            <input placeholder="Material Type" value={pMaterialType} onChange={(e) => setPMaterialType(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <input placeholder="Grade" value={pGrade} onChange={(e) => setPGrade(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <input placeholder="Dimensions (LxWxH)" value={pDimensions} onChange={(e) => setPDimensions(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <input placeholder="Thickness" value={pThickness} onChange={(e) => setPThickness(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <input placeholder="Colour" value={pColour} onChange={(e) => setPColour(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <input placeholder="Finish" value={pFinish} onChange={(e) => setPFinish(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
          </div>
          <div className="grid gap-2.5 sm:grid-cols-4">
            <input placeholder="Technical Specifications" value={pSpecs} onChange={(e) => setPSpecs(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5 sm:col-span-2" />
            <input placeholder="Warranty" value={pWarranty} onChange={(e) => setPWarranty(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <select value={pMaterialId} onChange={(e) => setPMaterialId(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5">
              <option value="">ERP Material Link (optional)</option>
              {materials.map((m) => <option key={m.id} value={m.id}>{m.sku} — {m.name}</option>)}
            </select>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-5">
            <select value={pUnit} onChange={(e) => setPUnit(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5">
              {INTERIOR_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
            <input type="number" step="0.01" placeholder="Default Rate (₹)" value={pRate} onChange={(e) => setPRate(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
            <select value={pPricingMode} onChange={(e) => setPPricingMode(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5">
              {INTERIOR_PRICING_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <label className="flex cursor-pointer items-center justify-center gap-1 rounded border border-slate-300 bg-slate-50 px-2 py-1.5 font-semibold">
              <ImagePlus className="h-3.5 w-3.5" /> Primary Photo
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0], 'primary')} />
            </label>
            <label className="flex cursor-pointer items-center justify-center gap-1 rounded border border-slate-300 bg-slate-50 px-2 py-1.5 font-semibold">
              <Upload className="h-3.5 w-3.5" /> Datasheet
              <input type="file" accept=".pdf,image/*" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0], 'datasheet')} />
            </label>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={() => setShowProductForm(false)} className="rounded border border-slate-300 px-3 py-1.5 font-semibold">Cancel</button>
            <button type="submit" className="rounded bg-slate-950 px-4 py-1.5 font-bold text-white">Save Product</button>
          </div>
        </form>
      )}

      {/* Search & Multi-Attribute Filters */}
      <div className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs sm:grid-cols-5">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product, SKU, model, specs..."
            className="w-full rounded border border-slate-300 py-1.5 pl-8 pr-2"
          />
        </div>
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="rounded border border-slate-300 px-2.5 py-1.5"
        >
          <option value="">All Categories ({products.length})</option>
          {categories.map((c) => {
            const cnt = products.filter((p) => p.categoryName === c.name).length;
            return (
              <option key={c.id} value={c.name}>
                {c.name} ({cnt})
              </option>
            );
          })}
        </select>
        <input placeholder="Filter Brand..." value={filterBrand} onChange={(e) => setFilterBrand(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
        <div className="flex gap-1.5">
          <input placeholder="Material..." value={filterMaterial} onChange={(e) => setFilterMaterial(e.target.value)} className="w-1/2 rounded border border-slate-300 px-2 py-1.5" />
          <input placeholder="Colour..." value={filterColour} onChange={(e) => setFilterColour(e.target.value)} className="w-1/2 rounded border border-slate-300 px-2 py-1.5" />
        </div>
      </div>

      {/* Visual Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          No saved products match your filters. Click &ldquo;Add New Catalogue Product&rdquo; above or save any custom room product directly into the master.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <div key={p.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 text-xs shadow-sm">
              <div className="flex gap-3">
                {p.primaryImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.primaryImageUrl} alt={p.name} className="h-16 w-16 shrink-0 rounded-lg border border-slate-200 object-cover" />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[10px] text-slate-400">
                    No Image
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold text-slate-900">{p.name}</div>
                  <div className="text-[11px] font-semibold text-amber-700">
                    {p.brand || 'Custom Brand'} {p.modelNumber ? `• ${p.modelNumber}` : ''}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {p.categoryName} {p.colour ? `• ${p.colour}` : ''} {p.finish ? `• ${p.finish}` : ''}
                  </div>
                  <div className="mt-1 font-extrabold text-slate-950">
                    {formatINR(p.defaultRate)} / {p.defaultUnit}
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
                <span className="font-mono text-[10px] text-slate-400">{p.sku}</span>
                <div className="flex items-center gap-1.5">
                  {onAddProductToRoom && activeRoomId && (
                    <button
                      type="button"
                      onClick={() => onAddProductToRoom(p)}
                      className="rounded bg-amber-500 px-2 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                    >
                      + Add to Room
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50"
                    title="Edit Product"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeactivate(p)}
                    className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
                    title="Deactivate Product"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
