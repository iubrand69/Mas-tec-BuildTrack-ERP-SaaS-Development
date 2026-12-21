'use client';

import React, { useEffect, useState } from 'react';
import { ImagePlus, Layers, Plus, Save, Trash2, Upload, X } from 'lucide-react';
import {
  classifyInteriorBudgetGroup,
  INTERIOR_BUDGET_GROUPS,
  INTERIOR_PRICING_MODE_LABELS,
  INTERIOR_PRICING_MODES,
  INTERIOR_UNITS,
} from '@buildtrack/shared';
import { apiFetch, formatINR } from '@/lib/api';

interface Props {
  open: boolean;
  projectId: string;
  rooms: any[];
  categories: any[];
  materials: any[];
  referenceImages: any[];
  catalogProducts: any[];
  defaultRoomId?: string;
  initialPresetName?: string;
  initialCategoryName?: string;
  editingSelection?: any | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function InteriorSelectionFormModal({
  open,
  projectId,
  rooms,
  categories,
  materials,
  referenceImages,
  catalogProducts,
  defaultRoomId,
  initialPresetName,
  initialCategoryName,
  editingSelection,
  onClose,
  onSaved,
}: Props) {
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [roomId, setRoomId] = useState(defaultRoomId || rooms[0]?.id || '');
  const [categoryId, setCategoryId] = useState('');
  const [categoryName, setCategoryName] = useState(initialCategoryName || 'Living Room');
  const [subcategoryName, setSubcategoryName] = useState('');
  const [budgetGroup, setBudgetGroup] = useState('Furniture');
  const [productName, setProductName] = useState(initialPresetName || '');
  const [brand, setBrand] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [modelNumber, setModelNumber] = useState('');
  const [sku, setSku] = useState('');
  const [primaryImageUrl, setPrimaryImageUrl] = useState('');
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [materialType, setMaterialType] = useState('');
  const [materialGrade, setMaterialGrade] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [thickness, setThickness] = useState('');
  const [colour, setColour] = useState('');
  const [finish, setFinish] = useState('');
  const [texture, setTexture] = useState('');
  const [designPattern, setDesignPattern] = useState('');
  const [technicalSpecs, setTechnicalSpecs] = useState('');
  const [installationMethod, setInstallationMethod] = useState('');
  const [warranty, setWarranty] = useState('');
  const [manufacturerUrl, setManufacturerUrl] = useState('');
  const [productUrl, setProductUrl] = useState('');
  const [datasheetUrl, setDatasheetUrl] = useState('');
  const [pricingMode, setPricingMode] = useState('SUPPLY_AND_INSTALL');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('Nos.');
  const [estimatedRate, setEstimatedRate] = useState('0');
  const [internalCostRate, setInternalCostRate] = useState('0');
  const [materialId, setMaterialId] = useState('');
  const [referenceImageId, setReferenceImageId] = useState('');
  const [isAlternative, setIsAlternative] = useState(false);
  const [comparisonGroupKey, setComparisonGroupKey] = useState('');
  const [remarks, setRemarks] = useState('');
  const [changeReason, setChangeReason] = useState('');
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [alsoSaveToCatalog, setAlsoSaveToCatalog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingSelection) {
      setSelectedCatalogId(editingSelection.productId || '');
      setRoomId(editingSelection.roomId || defaultRoomId || rooms[0]?.id || '');
      setCategoryId(editingSelection.categoryId || '');
      setCategoryName(editingSelection.categoryName || 'Living Room');
      setSubcategoryName(editingSelection.subcategoryName || '');
      setBudgetGroup(
        editingSelection.budgetGroup ||
          classifyInteriorBudgetGroup(editingSelection.categoryName, editingSelection.subcategoryName),
      );
      setProductName(editingSelection.productName || '');
      setBrand(editingSelection.brand || '');
      setManufacturer(editingSelection.manufacturer || '');
      setModelNumber(editingSelection.modelNumber || '');
      setSku(editingSelection.sku || '');
      setPrimaryImageUrl(editingSelection.primaryImageUrl || '');
      setGalleryImages(Array.isArray(editingSelection.galleryImages) ? editingSelection.galleryImages : []);
      setDescription(editingSelection.description || '');
      setMaterialType(editingSelection.materialType || '');
      setMaterialGrade(editingSelection.materialGrade || '');
      setDimensions(editingSelection.dimensions || '');
      setThickness(editingSelection.thickness || '');
      setColour(editingSelection.colour || '');
      setFinish(editingSelection.finish || '');
      setTexture(editingSelection.texture || '');
      setDesignPattern(editingSelection.designPattern || '');
      setTechnicalSpecs(editingSelection.technicalSpecs || '');
      setInstallationMethod(editingSelection.installationMethod || '');
      setWarranty(editingSelection.warranty || '');
      setManufacturerUrl(editingSelection.manufacturerUrl || '');
      setProductUrl(editingSelection.productUrl || '');
      setDatasheetUrl(editingSelection.datasheetUrl || '');
      setPricingMode(editingSelection.pricingMode || 'SUPPLY_AND_INSTALL');
      setQuantity(String(editingSelection.quantity ?? 1));
      setUnit(editingSelection.unit || 'Nos.');
      setEstimatedRate(String(editingSelection.estimatedRate ?? 0));
      setInternalCostRate(String(editingSelection.internalCostRate ?? 0));
      setMaterialId(editingSelection.materialId || '');
      setReferenceImageId(editingSelection.referenceImageId || '');
      setIsAlternative(Boolean(editingSelection.isAlternative));
      setComparisonGroupKey(editingSelection.comparisonGroupKey || '');
      setRemarks(editingSelection.remarks || '');
      setCustomFields(editingSelection.customFields || {});
      setChangeReason('');
      setAlsoSaveToCatalog(false);
    } else {
      const rm = rooms.find((r) => r.id === (defaultRoomId || rooms[0]?.id));
      const cat = categories.find((c) => c.code === rm?.roomType) || categories[0];
      setSelectedCatalogId('');
      setRoomId(rm?.id || '');
      setCategoryId(cat?.id || '');
      setCategoryName(initialCategoryName || cat?.name || rm?.name || 'Living Room');
      setSubcategoryName(initialPresetName || '');
      setBudgetGroup(classifyInteriorBudgetGroup(initialCategoryName || cat?.name, initialPresetName));
      setProductName(initialPresetName || '');
      setBrand('');
      setManufacturer('');
      setModelNumber('');
      setSku('');
      setPrimaryImageUrl('');
      setGalleryImages([]);
      setDescription('');
      setMaterialType('');
      setMaterialGrade('');
      setDimensions('');
      setThickness('');
      setColour('');
      setFinish('');
      setTexture('');
      setDesignPattern('');
      setTechnicalSpecs('');
      setInstallationMethod('');
      setWarranty('');
      setManufacturerUrl('');
      setProductUrl('');
      setDatasheetUrl('');
      setPricingMode('SUPPLY_AND_INSTALL');
      setQuantity('1');
      setUnit('Nos.');
      setEstimatedRate('0');
      setInternalCostRate('0');
      setMaterialId('');
      setReferenceImageId('');
      setIsAlternative(false);
      setComparisonGroupKey('');
      setRemarks('');
      setCustomFields({});
      setChangeReason('');
      setAlsoSaveToCatalog(false);
    }
  }, [open, editingSelection, defaultRoomId, initialPresetName, initialCategoryName, rooms, categories]);

  if (!open) return null;

  const applyCatalogProduct = (prodId: string) => {
    setSelectedCatalogId(prodId);
    const p = catalogProducts.find((c) => c.id === prodId);
    if (!p) return;
    setProductName(p.name || '');
    setCategoryId(p.categoryId || '');
    setCategoryName(p.categoryName || categoryName);
    setSubcategoryName(p.subcategoryName || '');
    setBudgetGroup(classifyInteriorBudgetGroup(p.categoryName, p.subcategoryName));
    setBrand(p.brand || '');
    setManufacturer(p.manufacturer || '');
    setModelNumber(p.modelNumber || '');
    setSku(p.sku || '');
    setPrimaryImageUrl(p.primaryImageUrl || '');
    setGalleryImages((p.images || []).map((i: any) => i.imageUrl));
    setDescription(p.description || '');
    setMaterialType(p.materialType || '');
    setMaterialGrade(p.materialGrade || '');
    setDimensions(p.dimensions || '');
    setThickness(p.thickness || '');
    setColour(p.colour || '');
    setFinish(p.finish || '');
    setTexture(p.texture || '');
    setDesignPattern(p.designPattern || '');
    setTechnicalSpecs(p.technicalSpecs || '');
    setInstallationMethod(p.installationMethod || '');
    setWarranty(p.warranty || '');
    setManufacturerUrl(p.manufacturerUrl || '');
    setProductUrl(p.productUrl || '');
    setDatasheetUrl(p.datasheetUrl || '');
    setUnit(p.defaultUnit || 'Nos.');
    setEstimatedRate(String(p.defaultRate ?? 0));
    setPricingMode(p.pricingMode || 'SUPPLY_AND_INSTALL');
    setMaterialId(p.materialId || '');
    setCustomFields(p.customAttributes || {});
  };

  const handleImageFile = (file: File | undefined, isPrimary: boolean) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (isPrimary) {
          setPrimaryImageUrl(reader.result);
        } else {
          setGalleryImages((prev) => [...prev, reader.result as string]);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDatasheetFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDatasheetUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const activeCategoryObj = categories.find(
    (c) => c.id === categoryId || c.name.toLowerCase() === categoryName.toLowerCase(),
  );
  const customFieldSchema: Array<{ key: string; label: string }> = Array.isArray(
    activeCategoryObj?.customFieldsSchema,
  )
    ? activeCategoryObj.customFieldsSchema
    : [];

  const computedTotal = (Number(quantity) || 0) * (Number(estimatedRate) || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomId) {
      setError('Please select a room first.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      let linkedProductId = selectedCatalogId || undefined;
      if (!editingSelection && alsoSaveToCatalog && !linkedProductId) {
        const savedCatalog = await apiFetch<any>('/interior/products', {
          method: 'POST',
          body: JSON.stringify({
            name: productName,
            categoryId: categoryId || undefined,
            categoryName,
            subcategoryName: subcategoryName || undefined,
            materialId: materialId || undefined,
            brand: brand || undefined,
            manufacturer: manufacturer || undefined,
            modelNumber: modelNumber || undefined,
            sku: sku || undefined,
            primaryImageUrl: primaryImageUrl || undefined,
            galleryImages: galleryImages.map((url) => ({ imageUrl: url })),
            description: description || undefined,
            materialType: materialType || undefined,
            materialGrade: materialGrade || undefined,
            dimensions: dimensions || undefined,
            thickness: thickness || undefined,
            colour: colour || undefined,
            finish: finish || undefined,
            texture: texture || undefined,
            designPattern: designPattern || undefined,
            technicalSpecs: technicalSpecs || undefined,
            installationMethod: installationMethod || undefined,
            warranty: warranty || undefined,
            manufacturerUrl: manufacturerUrl || undefined,
            productUrl: productUrl || undefined,
            datasheetUrl: datasheetUrl || undefined,
            defaultUnit: unit,
            defaultRate: Number(estimatedRate || 0),
            pricingMode,
            customAttributes: customFields,
          }),
        });
        linkedProductId = savedCatalog.id;
      }

      const payload = {
        roomId,
        categoryId: categoryId || undefined,
        productId: linkedProductId,
        materialId: materialId || undefined,
        productName,
        categoryName,
        subcategoryName: subcategoryName || undefined,
        budgetGroup,
        brand: brand || undefined,
        manufacturer: manufacturer || undefined,
        modelNumber: modelNumber || undefined,
        sku: sku || undefined,
        primaryImageUrl: primaryImageUrl || undefined,
        galleryImages,
        description: description || undefined,
        materialType: materialType || undefined,
        materialGrade: materialGrade || undefined,
        dimensions: dimensions || undefined,
        thickness: thickness || undefined,
        colour: colour || undefined,
        finish: finish || undefined,
        texture: texture || undefined,
        designPattern: designPattern || undefined,
        technicalSpecs: technicalSpecs || undefined,
        installationMethod: installationMethod || undefined,
        warranty: warranty || undefined,
        manufacturerUrl: manufacturerUrl || undefined,
        productUrl: productUrl || undefined,
        datasheetUrl: datasheetUrl || undefined,
        customFields,
        pricingMode,
        quantity: Number(quantity || 1),
        unit,
        estimatedRate: Number(estimatedRate || 0),
        internalCostRate: Number(internalCostRate || 0),
        referenceImageId: referenceImageId || undefined,
        isAlternative,
        comparisonGroupKey: comparisonGroupKey || undefined,
        remarks: remarks || undefined,
        ...(editingSelection && changeReason ? { changeReason } : {}),
      };

      if (editingSelection) {
        await apiFetch(`/interior/selections/${editingSelection.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch(`/interior/projects/${projectId}/selections`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product selection');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-700">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {editingSelection ? `Edit Product Selection: ${editingSelection.productName}` : 'Add Interior Product Selection'}
            </h3>
            <p className="text-xs text-slate-500">
              Pick from Reusable Product Catalogue or enter any custom product, finish, dimensions &amp; specs manually.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-700">{error}</div>
          )}

          {/* Quick Pick From Product Catalogue */}
          {!editingSelection && catalogProducts.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
              <label className="mb-1 block font-bold text-amber-900">
                Optional: Pre-fill from Reusable Interior Product Master ({catalogProducts.length} saved items)
              </label>
              <select
                value={selectedCatalogId}
                onChange={(e) => applyCatalogProduct(e.target.value)}
                className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs"
              >
                <option value="">-- Manual Custom Product Entry --</option>
                {catalogProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.sku}] {p.name} {p.brand ? `— ${p.brand}` : ''} {p.modelNumber ? `(${p.modelNumber})` : ''} • {formatINR(p.defaultRate)}/{p.defaultUnit}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Room, Category, Name */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Room / Location *</label>
              <select
                required
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} {r.floor?.name ? `(${r.floor.name})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Product Category *</label>
              <input
                required
                list="interior-categories-datalist"
                value={categoryName}
                onChange={(e) => {
                  setCategoryName(e.target.value);
                  setBudgetGroup(classifyInteriorBudgetGroup(e.target.value, subcategoryName));
                }}
                placeholder="e.g. Living Room, Kitchen, Lighting"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
              <datalist id="interior-categories-datalist">
                {categories.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Subcategory</label>
              <input
                value={subcategoryName}
                onChange={(e) => setSubcategoryName(e.target.value)}
                placeholder="e.g. Modular Kitchen, Chandelier"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold text-slate-700">Product Name *</label>
              <input
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g. Fluted Walnut TV Console Unit"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Brand</label>
              <input
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Hafele / Kohler / Asian Paints"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Manufacturer</label>
              <input
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                placeholder="Manufacturer name"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Model Number</label>
              <input
                value={modelNumber}
                onChange={(e) => setModelNumber(e.target.value)}
                placeholder="e.g. K-7721IN"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">SKU / Product Code</label>
              <input
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="SKU"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Budget Classification</label>
              <select
                value={budgetGroup}
                onChange={(e) => setBudgetGroup(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {INTERIOR_BUDGET_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Link ERP Material (Procurement)</label>
              <select
                value={materialId}
                onChange={(e) => setMaterialId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                <option value="">-- Optional ERP Material Link --</option>
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.sku} — {m.name} ({m.uom})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Material, Dimensions, Colour, Finish */}
          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Material Type</label>
              <input
                value={materialType}
                onChange={(e) => setMaterialType(e.target.value)}
                placeholder="e.g. BWP Marine Ply, Brass"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Material Grade</label>
              <input
                value={materialGrade}
                onChange={(e) => setMaterialGrade(e.target.value)}
                placeholder="e.g. IS 710 / SS 304"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Dimensions (L × W × H)</label>
              <input
                value={dimensions}
                onChange={(e) => setDimensions(e.target.value)}
                placeholder="e.g. 2400 × 450 × 600 mm"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Thickness</label>
              <input
                value={thickness}
                onChange={(e) => setThickness(e.target.value)}
                placeholder="e.g. 18mm + 1mm laminate"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Colour</label>
              <input
                value={colour}
                onChange={(e) => setColour(e.target.value)}
                placeholder="e.g. Warm Walnut / Matte Black"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Finish</label>
              <input
                value={finish}
                onChange={(e) => setFinish(e.target.value)}
                placeholder="e.g. Satin Matte / High Gloss PU"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Texture</label>
              <input
                value={texture}
                onChange={(e) => setTexture(e.target.value)}
                placeholder="e.g. Fluted Woodgrain"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Design / Pattern</label>
              <input
                value={designPattern}
                onChange={(e) => setDesignPattern(e.target.value)}
                placeholder="e.g. Chevron / Contemporary"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Product Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detailed product description for client review"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Technical Specifications</label>
              <textarea
                rows={2}
                value={technicalSpecs}
                onChange={(e) => setTechnicalSpecs(e.target.value)}
                placeholder="Hardware specs, wattage/kelvin, edge banding, load capacity..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Installation Method</label>
              <input
                value={installationMethod}
                onChange={(e) => setInstallationMethod(e.target.value)}
                placeholder="e.g. Wall-mounted / Concealed"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Warranty</label>
              <input
                value={warranty}
                onChange={(e) => setWarranty(e.target.value)}
                placeholder="e.g. 10 Years Brand Warranty"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Manufacturer Website</label>
              <input
                value={manufacturerUrl}
                onChange={(e) => setManufacturerUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Product URL</label>
              <input
                value={productUrl}
                onChange={(e) => setProductUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          {/* Images & Datasheet */}
          <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="block font-bold text-slate-800">Primary Product Image (URL or Upload)</label>
              <div className="flex items-center gap-2">
                {primaryImageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={primaryImageUrl}
                    alt="Preview"
                    className="h-12 w-12 rounded-lg border border-slate-300 object-cover"
                  />
                )}
                <input
                  value={primaryImageUrl}
                  onChange={(e) => setPrimaryImageUrl(e.target.value)}
                  placeholder="Image URL or upload file..."
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold hover:bg-slate-100">
                  <ImagePlus className="h-3.5 w-3.5" /> Upload
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageFile(e.target.files?.[0], true)}
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold hover:bg-slate-100">
                  <Plus className="h-3 w-3" /> Add Gallery Image
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageFile(e.target.files?.[0], false)}
                  />
                </label>
                {galleryImages.map((g, idx) => (
                  <div key={idx} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={g} alt="" className="h-8 w-8 rounded border border-slate-300 object-cover" />
                    <button
                      type="button"
                      onClick={() => setGalleryImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute -right-1 -top-1 rounded-full bg-red-600 p-0.5 text-white"
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block font-bold text-slate-800">Datasheet / Catalogue &amp; Reference Design Link</label>
              <div className="flex items-center gap-2">
                <input
                  value={datasheetUrl}
                  onChange={(e) => setDatasheetUrl(e.target.value)}
                  placeholder="Datasheet PDF URL or upload..."
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold hover:bg-slate-100">
                  <Upload className="h-3.5 w-3.5" /> File
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    className="hidden"
                    onChange={(e) => handleDatasheetFile(e.target.files?.[0])}
                  />
                </label>
              </div>
              <select
                value={referenceImageId}
                onChange={(e) => setReferenceImageId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              >
                <option value="">-- Optional: Link to Room Reference / 3D Render --</option>
                {referenceImages.map((ref) => (
                  <option key={ref.id} value={ref.id}>
                    [{ref.imageType}] {ref.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Custom Fields from Category */}
          {customFieldSchema.length > 0 && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3">
              <div className="mb-2 font-bold text-indigo-900">Custom Category Attributes</div>
              <div className="grid gap-2 sm:grid-cols-3">
                {customFieldSchema.map((cf) => (
                  <div key={cf.key}>
                    <label className="mb-1 block font-semibold">{cf.label}</label>
                    <input
                      value={customFields[cf.key] || ''}
                      onChange={(e) => setCustomFields((prev) => ({ ...prev, [cf.key]: e.target.value }))}
                      className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quantity, Unit, Pricing & Costing */}
          <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-5">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Pricing Mode</label>
              <select
                value={pricingMode}
                onChange={(e) => setPricingMode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
              >
                {INTERIOR_PRICING_MODES.map((m) => (
                  <option key={m} value={m}>
                    {INTERIOR_PRICING_MODE_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Quantity *</label>
              <input
                type="number"
                step="0.001"
                min="0"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Unit</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
              >
                {INTERIOR_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Estimated Rate (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={estimatedRate}
                onChange={(e) => setEstimatedRate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Total Amount (₹)</label>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 font-extrabold text-emerald-800">
                {formatINR(computedTotal)}
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Internal Purchase Cost (₹ Admin Only, hidden from client)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={internalCostRate}
                onChange={(e) => setInternalCostRate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Comparison Group Key</label>
              <input
                value={comparisonGroupKey}
                onChange={(e) => setComparisonGroupKey(e.target.value)}
                placeholder="Optional e.g. LIVING_SOFA_OPTS"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Remarks</label>
              <input
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Site execution notes..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          {editingSelection && (
            <div>
              <label className="mb-1 block font-semibold text-amber-800">
                Revision / Substitution Reason (if modifying an Approved product, fresh client approval will be requested)
              </label>
              <input
                value={changeReason}
                onChange={(e) => setChangeReason(e.target.value)}
                placeholder="Explain change reason..."
                className="w-full rounded-lg border border-amber-300 px-3 py-2"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={isAlternative}
                  onChange={(e) => setIsAlternative(e.target.checked)}
                />
                Mark as Alternative Proposal (for side-by-side comparison)
              </label>
              {!editingSelection && !selectedCatalogId && (
                <label className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                  <input
                    type="checkbox"
                    checked={alsoSaveToCatalog}
                    onChange={(e) => setAlsoSaveToCatalog(e.target.checked)}
                  />
                  Also save to Reusable Product Master
                </label>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 px-4 py-2 font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : editingSelection ? 'Save Product Changes' : 'Add Product Selection'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
