'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  History,
  IndianRupee,
  Layers,
  PackageCheck,
  Plus,
  Printer,
  Search,
  Share2,
  ShoppingCart,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  CALCULATOR_CATALOG,
  CalcLabourLineInput,
  CalcLengthUnit,
  CalcOpeningInput,
  CalcOutput,
  CalculatorType,
  ESTIMATE_WORK_CATEGORIES,
  ESTIMATION_UNITS,
  KSRB_REFERENCE_ITEMS,
  runConstructionCalculator,
} from '@buildtrack/shared';
import { apiFetch, downloadAuthedPdf, formatINR } from '@/lib/api';
import { CALC_TITLES, CALC_UI, CalcLanguage } from '@/lib/calculator-i18n';
import { EstimateWorkItemDrawer } from './EstimateWorkItemDrawer';

const UNITS: CalcLengthUnit[] = ['FEET', 'INCH', 'METRE', 'MM'];
const TRADES = [
  'Mason',
  'Stone Mason',
  'Helper',
  'Electrician',
  'Plumber',
  'Carpenter',
  'Painter',
  'Tile Worker',
  'Steel Fixer',
  'Excavation Labour',
];

function getDefaultInputs(type: CalculatorType): Record<string, any> {
  switch (type) {
    case 'WALL':
      return {
        wallLength: 16,
        wallHeight: 10,
        wallThickness: 6,
        unit: 'FEET',
        thicknessUnit: 'INCH',
        wallType: 'BLOCK',
        masonryLength: 9,
        masonryHeight: 7,
        unitDimUnit: 'INCH',
        jointThicknessMm: 10,
        mortarRatio: '1:6',
        wastagePercent: 5,
        minOpeningDeductSqFt: 0,
        openings: [
          { type: 'WINDOW', width: 4, widthUnit: 'FEET', height: 6, heightUnit: 'FEET', quantity: 1, remarks: 'Main Window' },
          { type: 'DOOR', width: 36, widthUnit: 'INCH', height: 7, heightUnit: 'FEET', quantity: 1, remarks: 'Entry Door' },
        ],
      };
    case 'BLOCKWORK':
      return {
        wallLength: 16,
        wallHeight: 10,
        wallUnit: 'FEET',
        wallThickness: 6,
        wallThicknessUnit: 'INCH',
        blockType: 'SOLID_CONCRETE',
        blockLength: 9,
        blockHeight: 7,
        blockThickness: 6,
        blockUnit: 'INCH',
        mortarJoint: 10,
        jointUnit: 'MM',
        mortarRatio: '1:6',
        wastagePercent: 5,
        voidPercent: 0,
        netWallArea: '',
        areaUnit: 'SQFT',
        openings: [],
      };
    case 'BRICK':
      return {
        wallLength: 20,
        wallHeight: 10,
        unit: 'FEET',
        thicknessPreset: 'HALF_BRICK',
        wallThickness: 4.5,
        thicknessUnit: 'INCH',
        brickLength: 9,
        brickWidth: 4.5,
        brickHeight: 3,
        brickUnit: 'INCH',
        mortarJoint: 10,
        jointUnit: 'MM',
        mortarRatio: '1:5',
        wastagePercent: 5,
        openings: [],
      };
    case 'CONCRETE':
      return {
        length: 20,
        width: 15,
        depth: 0.5,
        unit: 'FEET',
        depthUnit: 'FEET',
        concreteGrade: 'M20',
        mixDesignType: 'NOMINAL',
        customMixRatio: '1:1.5:3',
        waterCementRatio: 0.5,
        designCementKgPerCuM: 380,
        designSandKgPerCuM: 680,
        designAggKgPerCuM: 1150,
        wastagePercent: 2,
      };
    case 'PCC':
      return {
        length: 20,
        width: 15,
        thickness: 4,
        unit: 'FEET',
        thicknessUnit: 'INCH',
        pccMixRatio: '1:4:8',
        wastagePercent: 2,
      };
    case 'PLASTER':
      return {
        wallLength: 16,
        wallHeight: 10,
        unit: 'FEET',
        plasterType: 'INTERNAL',
        plasterThicknessMm: 12,
        thicknessUnit: 'MM',
        sides: 1,
        mortarRatio: '1:4',
        wastagePercent: 5,
        deductOpeningsPerSide: true,
        openings: [],
      };
    case 'FLOORING':
      return {
        roomLength: 14,
        roomWidth: 12,
        roomUnit: 'FEET',
        numberOfRooms: 1,
        flooringMaterial: 'VITRIFIED',
        tileLength: 2,
        tileWidth: 2,
        tileUnit: 'FEET',
        tileThicknessMm: 10,
        tileJointMm: 2,
        fixingMethod: 'ADHESIVE',
        beddingRatio: '1:4',
        beddingThicknessMm: 25,
        adhesiveBedMm: 4,
        adhesiveBagKg: 20,
        includeSkirting: true,
        skirtingHeightIn: 4,
        wastagePercent: 8,
      };
    case 'PAINTING':
      return {
        wallLength: 15,
        wallHeight: 10,
        unit: 'FEET',
        numberOfWalls: 4,
        numberOfCoats: 2,
        puttyCoats: 2,
        paintCoverageSqFtPerLitre: 120,
        primerCoverageSqFtPerLitre: 140,
        puttyCoverageSqFtPerKg: 14,
        bucketSizeLitres: 20,
        wastagePercent: 5,
        openings: [],
      };
    case 'STEEL':
      return {
        wastagePercent: 3,
        bars: [
          { elementType: 'SLAB', diameterMm: 10, length: 12, unit: 'METRE', count: 25, grade: 'Fe500D' },
          { elementType: 'BEAM', diameterMm: 16, length: 12, unit: 'METRE', count: 10, grade: 'Fe500D' },
        ],
      };
    case 'EXCAVATION':
      return {
        unit: 'FEET',
        soilType: 'MEDIUM',
        bulkingFactorPercent: 25,
        truckCapacityCuM: 6,
        disposalDistanceKm: 8,
        sections: [{ name: 'Footing Pits', length: 6, width: 6, depth: 5, count: 6, unit: 'FEET' }],
      };
    case 'SLAB':
      return {
        unit: 'FEET',
        sections: [{ length: 30, width: 20, unit: 'FEET' }],
        slabThickness: 5,
        thicknessUnit: 'INCH',
        concreteGrade: 'M20',
        mainBarDiameterMm: 10,
        distBarDiameterMm: 8,
        mainBarSpacingMm: 150,
        distBarSpacingMm: 200,
        clearCoverMm: 20,
        wastagePercent: 2,
        steelWastagePercent: 5,
        openings: [],
      };
    case 'TILE_ADHESIVE':
      return {
        length: 16,
        width: 12,
        unit: 'FEET',
        bedThicknessMm: 5,
        kgPerSqMPerMm: 1.35,
        bagSizeKg: 20,
        wastagePercent: 5,
      };
    case 'CEMENT_MORTAR':
      return {
        length: 20,
        width: 10,
        unit: 'FEET',
        thicknessMm: 15,
        thicknessUnit: 'MM',
        mortarRatio: '1:4',
        dryMortarFactor: 1.33,
        wastagePercent: 5,
      };
    case 'WATERPROOFING':
      return {
        length: 25,
        width: 20,
        unit: 'FEET',
        systemType: 'LIQUID_MEMBRANE',
        includeUpTurn: true,
        parapetHeight: 1,
        coats: 2,
        coverageSqFtPerUnit: 25,
        wastagePercent: 5,
      };
    case 'ROOFING':
      return {
        length: 30,
        width: 20,
        unit: 'FEET',
        pitchAngleDeg: 15,
        sheetLength: 10,
        sheetWidth: 3.5,
        sheetUnit: 'FEET',
        overlapPercent: 12,
        screwsPerSheet: 12,
        wastagePercent: 5,
      };
    case 'STAIRCASE':
      return {
        unit: 'FEET',
        floorToFloorHeight: 10.5,
        stairWidth: 3.5,
        riserHeightMm: 150,
        treadDepthMm: 250,
        numberOfFlights: 2,
        landingLength: 7,
        landingWidth: 3.5,
        waistSlabThicknessMm: 150,
        concreteGrade: 'M20',
        reinforcementKgPerCuM: 95,
        wastagePercent: 3,
      };
    case 'FOUNDATION':
      return {
        unit: 'FEET',
        footingCount: 8,
        footingLength: 5,
        footingWidth: 5,
        footingDepth: 1.5,
        excavationDepth: 5,
        pccOffsetIn: 6,
        pccThicknessIn: 4,
        concreteGrade: 'M20',
        steelKgPerCuM: 85,
        wastagePercent: 2,
      };
    case 'STONE_MASONRY':
      return {
        wallLength: 30,
        wallHeight: 6,
        wallThickness: 12,
        unit: 'FEET',
        thicknessUnit: 'INCH',
        stoneType: 'SIZE_STONE',
        mortarRatio: '1:6',
        wastagePercent: 5,
        openings: [],
      };
    case 'RCC':
      return {
        length: 20,
        width: 12,
        depth: 0.75,
        unit: 'FEET',
        concreteGrade: 'M20',
        steelKgPerCuM: 90,
        wastagePercent: 3,
      };
    case 'BEAM':
      return {
        spanLength: 16,
        beamWidthIn: 9,
        beamDepthIn: 18,
        unit: 'FEET',
        beamCount: 4,
        concreteGrade: 'M20',
        mainBarsCount: 4,
        mainBarDiameterMm: 16,
        stirrupDiameterMm: 8,
        stirrupSpacingMm: 150,
        wastagePercent: 2,
        steelWastagePercent: 5,
      };
    case 'COLUMN':
      return {
        columnHeight: 10.5,
        columnWidthIn: 9,
        columnDepthIn: 15,
        unit: 'FEET',
        columnCount: 6,
        concreteGrade: 'M20',
        mainBarsCount: 6,
        mainBarDiameterMm: 16,
        tieDiameterMm: 8,
        tieSpacingMm: 150,
        wastagePercent: 2,
        steelWastagePercent: 5,
      };
    case 'TILE':
      return {
        length: 25,
        width: 18,
        unit: 'FEET',
        count: 1,
        tileLength: 2,
        tileWidth: 2,
        tileUnit: 'FEET',
        adhesiveBedMm: 4,
        tileJointMm: 2,
        wastagePercent: 8,
      };
    case 'PLUMBING':
      return {
        bathroomCount: 2,
        kitchenCount: 1,
        floors: 1,
        pipeRunPerWetAreaM: 18,
        wastagePercent: 5,
      };
    case 'ELECTRICAL':
      return {
        builtUpAreaSqFt: 1000,
        lightPoints: 18,
        powerPoints: 9,
        wirePerLightPointM: 12,
        wirePerPowerPointM: 16,
        wastagePercent: 5,
      };
    case 'CUSTOM':
    default:
      return {
        wastagePercent: 5,
        customItems: [
          { key: 'custom_0', itemName: 'MS Grill / Gate Work', description: 'Fabrication', unit: 'KG', baseQuantity: 120, wastagePercent: 5, rate: 95 },
        ],
      };
  }
}

export function CalculatorWorkspace() {
  const lang: CalcLanguage = 'en';
  const t = CALC_UI[lang];

  const [tab, setTab] = useState<'CALC' | 'SAVED' | 'BOQ' | 'ESTIMATES' | 'REPORTS' | 'RATES'>('CALC');
  const [selectedType, setSelectedType] = useState<CalculatorType | null>('WALL');

  // ERP Reference data
  const [meta, setMeta] = useState<any>(null);
  const [customers, setCustomers] = useState<any[]>([]);
  const [savedCalcs, setSavedCalcs] = useState<any[]>([]);
  const [boqs, setBoqs] = useState<any[]>([]);
  const [estimates, setEstimates] = useState<any[]>([]);
  const [activeEstimate, setActiveEstimate] = useState<any | null>(null);
  const [targetEstimateId, setTargetEstimateId] = useState('');
  const [estStockCheck, setEstStockCheck] = useState<any | null>(null);

  // Estimation Builder / Excel Import state
  const [newEstTitle, setNewEstTitle] = useState('Proposed Residential Construction Estimate');
  const [newEstType, setNewEstType] = useState('NEW_CONSTRUCTION');
  const [newEstCustId, setNewEstCustId] = useState('');
  const [newEstClientName, setNewEstClientName] = useState('');
  const [newEstSiteAddr, setNewEstSiteAddr] = useState('');
  const [newEstBldgType, setNewEstBldgType] = useState('Residential G+1');
  const [newEstFloors, setNewEstFloors] = useState('2');
  const [newEstGst, setNewEstGst] = useState('0');
  const [excelPreview, setExcelPreview] = useState<any | null>(null);
  const [excelFileB64, setExcelFileB64] = useState('');
  const [excelFilename, setExcelFilename] = useState('');
  const [excelMap, setExcelMap] = useState({ slNoCol: 0, nameCol: 1, qtyCol: 2, unitCol: 3, rateCol: 4, amountCol: 5 });

  // Custom item quick add inside Active Estimate
  const [addRowSl, setAddRowSl] = useState('');
  const [addRowKsrb, setAddRowKsrb] = useState('');
  const [addRowFloor, setAddRowFloor] = useState('Ground Floor');
  const [addRowName, setAddRowName] = useState('');
  const [addRowQty, setAddRowQty] = useState('1');
  const [addRowUnit, setAddRowUnit] = useState('NOS');
  const [addRowMatRate, setAddRowMatRate] = useState('0');
  const [addRowLabRate, setAddRowLabRate] = useState('0');
  const [addRowEqRate, setAddRowEqRate] = useState('0');
  const [addRowCat, setAddRowCat] = useState<string>('Earthwork Excavation');
  const [addRowIsPct, setAddRowIsPct] = useState(false);
  const [addRowPctVal, setAddRowPctVal] = useState('7');

  // Work Item Detail Drawer & Estimate table search/filter/sort/group state
  const [selectedEstItemId, setSelectedEstItemId] = useState<string | null>(null);
  const [estSearch, setEstSearch] = useState('');
  const [estFilterCat, setEstFilterCat] = useState('ALL');
  const [estFilterFloor, setEstFilterFloor] = useState('ALL');
  const [estSort, setEstSort] = useState<'ORDER' | 'SL' | 'AMT_DESC' | 'AMT_ASC' | 'QTY_DESC'>('ORDER');
  const [estGroupBy, setEstGroupBy] = useState<'NONE' | 'CATEGORY' | 'FLOOR'>('NONE');
  const [collapsedEstGroups, setCollapsedEstGroups] = useState<Record<string, boolean>>({});

  // 13 Reports state
  const [reportType, setReportType] = useState('MATERIAL_QUANTITY');
  const [reportData, setReportData] = useState<any | null>(null);

  // Active calculation state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingStatus, setEditingStatus] = useState<string>('DRAFT');
  const [editingVersion, setEditingVersion] = useState<number>(1);
  const [title, setTitle] = useState('Bedroom Wall W-001 Estimate');
  const [projectId, setProjectId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [buildingName, setBuildingName] = useState('');
  const [floorName, setFloorName] = useState('Ground Floor');
  const [roomName, setRoomName] = useState('Bedroom');
  const [wallReference, setWallReference] = useState('W-001');
  const [workActivity, setWorkActivity] = useState('Masonry & Opening Deduction');
  const [notes, setNotes] = useState('');

  const [inputs, setInputs] = useState<Record<string, any>>(() => getDefaultInputs('WALL'));
  const [ratesOverride, setRatesOverride] = useState<Record<string, number>>({});
  const [materialIdLinks, setMaterialIdLinks] = useState<Record<string, string | null>>({});
  const [wastagesOverride, setWastagesOverride] = useState<Record<string, number>>({});
  const [labourLines, setLabourLines] = useState<CalcLabourLineInput[]>([
    { trade: 'Mason', workers: 1, dailyWage: 900, days: 2, overtimeHours: 0, overtimeRate: 0 },
    { trade: 'Helper', workers: 1, dailyWage: 600, days: 2, overtimeHours: 0, overtimeRate: 0 },
  ]);
  const [otherCost, setOtherCost] = useState('0');
  const [gstPercent, setGstPercent] = useState('18');

  // Version comparison & BOQ creation states
  const [versionModalCalc, setVersionModalCalc] = useState<any | null>(null);
  const [selectedCalcIdsForBoq, setSelectedCalcIdsForBoq] = useState<string[]>([]);
  const [activeBoq, setActiveBoq] = useState<any | null>(null);
  const [boqTitle, setBoqTitle] = useState('Combined Construction BOQ');
  const [boqStockCheck, setBoqStockCheck] = useState<any | null>(null);
  const [quoteCustId, setQuoteCustId] = useState('');

  // Material Price form state
  const [rateMatId, setRateMatId] = useState('');
  const [rateSiteId, setRateSiteId] = useState('');
  const [rateSupId, setRateSupId] = useState('');
  const [rateBrand, setRateBrand] = useState('');
  const [rateSpec, setRateSpec] = useState('');
  const [rateLocal, setRateLocal] = useState('');
  const [rateMarket, setRateMarket] = useState('');
  const [rateBag, setRateBag] = useState('');
  const [rateKg, setRateKg] = useState('');
  const [rateTonne, setRateTonne] = useState('');
  const [rateCft, setRateCft] = useState('');
  const [rateCum, setRateCum] = useState('');
  const [rateSqft, setRateSqft] = useState('');
  const [rateSqm, setRateSqm] = useState('');
  const [ratePiece, setRatePiece] = useState('');
  const [rateLitre, setRateLitre] = useState('');
  const [rateGst, setRateGst] = useState('18');

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadAll = async (targetSiteId = siteId) => {
    try {
      const [mRes, cRes, bRes, eRes, custRes] = await Promise.all([
        apiFetch<any>(`/calculator/meta${targetSiteId ? `?siteId=${targetSiteId}` : ''}`),
        apiFetch<any[]>('/calculator/calculations'),
        apiFetch<any[]>('/calculator/boqs'),
        apiFetch<any[]>('/calculator/estimates').catch(() => []),
        apiFetch<any[]>('/customers').catch(() => []),
      ]);
      setMeta(mRes);
      setSavedCalcs(cRes);
      setBoqs(bRes);
      setEstimates(eRes || []);
      setCustomers(custRes || []);
      if (!projectId && mRes.projects?.length) setProjectId(mRes.projects[0].id);
      if (!siteId && mRes.sites?.length) setSiteId(mRes.sites[0].id);
      if (!rateMatId && mRes.materials?.length) setRateMatId(mRes.materials[0].id);
      if (!quoteCustId && custRes?.length) setQuoteCustId(custRes[0].id);
      if (bRes?.length && !activeBoq) setActiveBoq(bRes[0]);
      if (eRes?.length && !activeEstimate) setActiveEstimate(eRes[0]);
      if (eRes?.length && !targetEstimateId) setTargetEstimateId(eRes[0].id);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load calculator workspace');
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchCalculatorType = (nextType: CalculatorType) => {
    setSelectedType(nextType);
    setEditingId(null);
    setEditingStatus('DRAFT');
    setEditingVersion(1);
    setTitle(CALC_TITLES[nextType][lang]);
    setInputs(getDefaultInputs(nextType));
    setRatesOverride({});
    setMaterialIdLinks({});
    setWastagesOverride({});
    setTab('CALC');
  };

  // Auto-match existing material rates from Material Master / CalculatorMaterialRate
  const lookupMaterialRate = (materialId: string): number => {
    if (!meta) return 0;
    const siteRate = (meta.materialRates || []).find(
      (r: any) => r.materialId === materialId && (!siteId || r.siteId === siteId || !r.siteId),
    );
    if (siteRate && Number(siteRate.localPurchaseRate) > 0) return Number(siteRate.localPurchaseRate);
    const mat = (meta.materials || []).find((m: any) => m.id === materialId);
    return Number(mat?.standardRate || 0);
  };

  // Live deterministic output via centralized engine
  const liveOutput: CalcOutput | null = useMemo(() => {
    if (!selectedType) return null;
    return runConstructionCalculator(selectedType, inputs, {
      rates: ratesOverride,
      materialIds: materialIdLinks,
      wastages: wastagesOverride,
      labour: labourLines,
      otherCost: Number(otherCost || 0),
      gstPercent: Number(gstPercent || 0),
    });
  }, [selectedType, inputs, ratesOverride, materialIdLinks, wastagesOverride, labourLines, otherCost, gstPercent]);

  const handleSaveCalculation = async (asNewVersion = false) => {
    if (!selectedType) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    const overridesPayload = {
      rates: ratesOverride,
      materialIds: materialIdLinks,
      wastages: wastagesOverride,
      labour: labourLines,
      otherCost: Number(otherCost || 0),
      gstPercent: Number(gstPercent || 0),
    };
    try {
      if (editingId && asNewVersion) {
        const updated = await apiFetch<any>(`/calculator/calculations/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title,
            language: lang,
            projectId: projectId || null,
            siteId: siteId || null,
            buildingName,
            floorName,
            roomName,
            wallReference,
            workActivity,
            inputs,
            overrides: overridesPayload,
            notes,
            changeNote: `Updated v${editingVersion + 1} from calculator`,
          }),
        });
        setEditingVersion(updated.versionNumber);
        setEditingStatus(updated.status);
        setMsg(`Saved ${updated.calcNumber} (Version ${updated.versionNumber}).`);
      } else {
        const created = await apiFetch<any>('/calculator/calculations', {
          method: 'POST',
          body: JSON.stringify({
            title,
            calculatorType: selectedType,
            language: lang,
            projectId: projectId || undefined,
            siteId: siteId || undefined,
            buildingName,
            floorName,
            roomName,
            wallReference,
            workActivity,
            inputs,
            overrides: overridesPayload,
            notes,
          }),
        });
        setEditingId(created.id);
        setEditingVersion(created.versionNumber);
        setEditingStatus(created.status);
        setMsg(`Saved calculation ${created.calcNumber} (V1).`);
      }
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  const loadSavedCalcIntoEditor = async (id: string) => {
    setBusy(true);
    setErr(null);
    try {
      const c = await apiFetch<any>(`/calculator/calculations/${id}`);
      setSelectedType(c.calculatorType as CalculatorType);
      setEditingId(c.id);
      setEditingStatus(c.status);
      setEditingVersion(c.versionNumber);
      setTitle(c.title);
      setProjectId(c.projectId || '');
      setSiteId(c.siteId || '');
      setBuildingName(c.buildingName || '');
      setFloorName(c.floorName || '');
      setRoomName(c.roomName || '');
      setWallReference(c.wallReference || '');
      setWorkActivity(c.workActivity || '');
      setNotes(c.notes || '');
      setInputs(c.inputs || getDefaultInputs(c.calculatorType as CalculatorType));
      setLabourLines(Array.isArray(c.labourLines) ? c.labourLines : []);
      setOtherCost(String(c.otherCost || 0));
      setGstPercent(String(c.gstPercent || 0));

      const rMap: Record<string, number> = {};
      const mMap: Record<string, string | null> = {};
      const wMap: Record<string, number> = {};
      for (const m of Array.isArray(c.materialLines) ? c.materialLines : []) {
        if (m.key) {
          rMap[m.key] = Number(m.rate || 0);
          mMap[m.key] = m.materialId || null;
          wMap[m.key] = Number(m.wastagePercent || 0);
        }
      }
      setRatesOverride(rMap);
      setMaterialIdLinks(mMap);
      setWastagesOverride(wMap);
      setTab('CALC');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load calculation');
    } finally {
      setBusy(false);
    }
  };

  const exportCalcCsv = () => {
    if (!liveOutput) return;
    const rows = [
      ['Item', 'Description', 'Unit', 'Base Qty', 'Wastage %', 'Wastage Qty', 'Final Qty', 'Rate (INR)', 'Amount (INR)'],
      ...liveOutput.materials.map((m) => [
        `"${m.itemName}"`,
        `"${m.description}"`,
        m.unit,
        m.baseQuantity,
        m.wastagePercent,
        m.wastageQuantity,
        m.finalQuantity,
        m.rate,
        m.amount,
      ]),
      ...liveOutput.labour.map((l) => [
        `"Labour: ${l.trade}"`,
        `"${l.workers} workers × ${l.days} days"`,
        'MAN-DAY',
        l.workers * l.days,
        0,
        0,
        l.workers * l.days,
        l.dailyWage,
        l.totalCost,
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedType || 'CALC'}-estimate.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const shareWhatsApp = () => {
    if (!liveOutput) return;
    const matLines = liveOutput.materials
      .map((m) => `• ${m.itemName}: ${m.finalQuantity} ${m.unit} (${formatINR(m.amount)})`)
      .join('\n');
    const text = encodeURIComponent(
      `*${title}*\nType: ${selectedType}\n${matLines}\nTotal Material: ${formatINR(liveOutput.totalMaterialCost)}\nLabour: ${formatINR(liveOutput.totalLabourCost)}\nGrand Total (incl. GST): ${formatINR(liveOutput.grandTotal)}`,
    );
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const handleCreateBoq = async (calcIds: string[]) => {
    if (calcIds.length === 0) {
      setErr('Select or save at least one calculation to generate a BOQ');
      return;
    }
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const created = await apiFetch<any>('/calculator/boqs', {
        method: 'POST',
        body: JSON.stringify({
          title: boqTitle || `${title} — BOQ`,
          projectId: projectId || undefined,
          siteId: siteId || undefined,
          calculationIds: calcIds,
          gstRate: Number(gstPercent || 18),
        }),
      });
      setActiveBoq(created);
      setBoqStockCheck(null);
      setSelectedCalcIdsForBoq([]);
      setTab('BOQ');
      setMsg(`Created BOQ ${created.boqNumber} cleanly.`);
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'BOQ creation failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckStock = async (boqId: string) => {
    setBusy(true);
    setErr(null);
    try {
      const res = await apiFetch<any>(
        `/calculator/boqs/${boqId}/inventory-check${siteId ? `?siteId=${siteId}` : ''}`,
      );
      setBoqStockCheck(res);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Inventory check failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePrFromBoq = async (boqId: string) => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const pr = await apiFetch<any>(`/calculator/boqs/${boqId}/create-pr`, {
        method: 'POST',
        body: JSON.stringify({
          projectId: projectId || activeBoq?.projectId || undefined,
          siteId: siteId || activeBoq?.siteId || undefined,
          onlyShortage: true,
        }),
      });
      setMsg(`Created Purchase Requisition ${pr.prNumber} for shortage items.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to create PR');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateQuoteFromBoq = async (boqId: string) => {
    if (!quoteCustId) {
      setErr('Select a customer to convert BOQ to Quotation');
      return;
    }
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const qtn = await apiFetch<any>(`/calculator/boqs/${boqId}/create-quotation`, {
        method: 'POST',
        body: JSON.stringify({ customerId: quoteCustId }),
      });
      setMsg(`Created Quotation ${qtn.quotationNumber} from BOQ.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to create Quotation');
    } finally {
      setBusy(false);
    }
  };

  const handleAddCalcToEstimate = async (calcId: string, estId = targetEstimateId) => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      if (estId) {
        const updated = await apiFetch<any>(`/calculator/estimates/${estId}/add-calculation`, {
          method: 'POST',
          body: JSON.stringify({ calculationId: calcId }),
        });
        setActiveEstimate(updated);
        setMsg(`Added calculation to Estimate ${updated.estimateNumber} cleanly.`);
        setTab('ESTIMATES');
        await loadAll();
      } else {
        const created = await apiFetch<any>('/calculator/estimates', {
          method: 'POST',
          body: JSON.stringify({
            title: newEstTitle || `${title} — Cost Estimate`,
            estimateType: newEstType,
            projectId: projectId || undefined,
            siteId: siteId || undefined,
            customerId: newEstCustId || undefined,
            clientName: newEstClientName || undefined,
            calculationIds: [calcId],
            gstPercent: Number(newEstGst || 0),
          }),
        });
        setActiveEstimate(created);
        setTargetEstimateId(created.id);
        setMsg(`Created Estimate ${created.estimateNumber} from calculation.`);
        setTab('ESTIMATES');
        await loadAll();
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to add calculation to Estimate');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateBlankEstimate = async () => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const created = await apiFetch<any>('/calculator/estimates', {
        method: 'POST',
        body: JSON.stringify({
          title: newEstTitle || 'New Construction Estimate',
          estimateType: newEstType,
          customerId: newEstCustId || undefined,
          clientName: newEstClientName || undefined,
          projectId: projectId || undefined,
          siteId: siteId || undefined,
          siteAddress: newEstSiteAddr || undefined,
          buildingType: newEstBldgType || undefined,
          numberOfFloors: Number(newEstFloors || 1),
          gstPercent: Number(newEstGst || 0),
          items: [],
        }),
      });
      setActiveEstimate(created);
      setTargetEstimateId(created.id);
      setMsg(`Created Construction Estimate ${created.estimateNumber}.`);
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to create estimate');
    } finally {
      setBusy(false);
    }
  };

  const handleExcelFileChange = async (file: File | null) => {
    if (!file) return;
    setExcelFilename(file.name);
    const reader = new FileReader();
    reader.onload = async () => {
      const b64 = String(reader.result || '');
      setExcelFileB64(b64);
      setBusy(true);
      setErr(null);
      try {
        const res = await apiFetch<any>('/calculator/estimates/excel-preview', {
          method: 'POST',
          body: JSON.stringify({ filename: file.name, fileBase64: b64 }),
        });
        setExcelPreview(res);
        if (res.detectedMapping) setExcelMap(res.detectedMapping);
        if (res.detectedTitle) setNewEstTitle(res.detectedTitle);
        if (res.clientHint && !newEstClientName) setNewEstClientName(res.clientHint);
      } catch (e) {
        setErr(e instanceof Error ? e.message : 'Excel preview failed');
      } finally {
        setBusy(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRePreviewExcel = async () => {
    if (!excelFileB64 || !excelFilename) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await apiFetch<any>('/calculator/estimates/excel-preview', {
        method: 'POST',
        body: JSON.stringify({
          filename: excelFilename,
          fileBase64: excelFileB64,
          columnMapping: excelMap,
        }),
      });
      setExcelPreview(res);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Re-preview failed');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmExcelImport = async () => {
    if (!excelPreview) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const created = await apiFetch<any>('/calculator/estimates/excel-import', {
        method: 'POST',
        body: JSON.stringify({
          filename: excelPreview.filename,
          title: newEstTitle || excelPreview.detectedTitle,
          estimateType: newEstType,
          customerId: newEstCustId || undefined,
          clientName: newEstClientName || undefined,
          projectId: projectId || undefined,
          siteId: siteId || undefined,
          siteAddress: newEstSiteAddr || undefined,
          buildingType: newEstBldgType || undefined,
          numberOfFloors: Number(newEstFloors || 2),
          gstPercent: Number(newEstGst || 0),
          items: excelPreview.items,
          warnings: excelPreview.warnings,
        }),
      });
      setActiveEstimate(created);
      setTargetEstimateId(created.id);
      setExcelPreview(null);
      setExcelFileB64('');
      setMsg(`Imported ${created.items?.length || 0} rows from ${created.sourceFilename || 'Excel'} into ${created.estimateNumber}.`);
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Excel import failed');
    } finally {
      setBusy(false);
    }
  };

  const loadReport = async (rType = reportType) => {
    setBusy(true);
    setErr(null);
    try {
      const params = new URLSearchParams({ type: rType });
      if (projectId) params.set('projectId', projectId);
      if (siteId) params.set('siteId', siteId);
      const res = await apiFetch<any>(`/calculator/reports?${params.toString()}`);
      setReportData(res);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load report');
    } finally {
      setBusy(false);
    }
  };

  const exportReportCsv = () => {
    if (!reportData?.rows?.length) return;
    const keys = Object.keys(reportData.rows[0]);
    const csvRows = [
      keys.join(','),
      ...reportData.rows.map((row: any) =>
        keys.map((k) => `"${String(row[k] ?? '').replace(/"/g, '""')}"`).join(','),
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reportType.toLowerCase()}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredSites = useMemo(() => {
    if (!meta?.sites) return [];
    if (!projectId) return meta.sites;
    return meta.sites.filter((s: any) => s.projectId === projectId);
  }, [meta, projectId]);

  const handleSaveEstimateItem = async (itemId: string, payload: Record<string, any>) => {
    if (!activeEstimate) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const updated = await apiFetch<any>(`/calculator/estimates/${activeEstimate.id}/items/${itemId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setActiveEstimate(updated);
      setMsg(`Saved changes to work item "${payload.nameOfWork || ''}" & updated Grand Total.`);
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to save work item changes');
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicateEstimateItem = async (itemId: string) => {
    if (!activeEstimate) return;
    setBusy(true);
    setErr(null);
    try {
      const updated = await apiFetch<any>(
        `/calculator/estimates/${activeEstimate.id}/items/${itemId}/duplicate`,
        { method: 'POST' },
      );
      setActiveEstimate(updated);
      setMsg('Duplicated work item cleanly.');
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to duplicate work item');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteEstimateItem = async (itemId: string) => {
    if (!activeEstimate) return;
    if (!window.confirm('Delete this work item from the Estimate?')) return;
    setBusy(true);
    setErr(null);
    try {
      const updated = await apiFetch<any>(
        `/calculator/estimates/${activeEstimate.id}/items/${itemId}`,
        { method: 'DELETE' },
      );
      setActiveEstimate(updated);
      setSelectedEstItemId(null);
      setMsg('Deleted work item and recalculated Estimate totals.');
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to delete work item');
    } finally {
      setBusy(false);
    }
  };

  const estimateItemsFiltered = useMemo(() => {
    const items: any[] = activeEstimate?.items || [];
    const q = estSearch.trim().toLowerCase();
    const filtered = items.filter((it) => {
      if (estFilterCat !== 'ALL') {
        const cat = it.workCategory || it.sectionName || 'Miscellaneous';
        if (cat !== estFilterCat) return false;
      }
      if (estFilterFloor !== 'ALL') {
        const fl = it.floorName || 'General';
        if (fl !== estFilterFloor) return false;
      }
      if (q) {
        const hay = `${it.slNo || ''} ${it.nameOfWork || ''} ${it.fullDescription || ''} ${it.ksrbCode || ''} ${it.workCategory || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...filtered];
    if (estSort === 'SL') {
      sorted.sort((a, b) => String(a.slNo || '').localeCompare(String(b.slNo || ''), undefined, { numeric: true }));
    } else if (estSort === 'AMT_DESC') {
      sorted.sort((a, b) => Number(b.amount || 0) - Number(a.amount || 0));
    } else if (estSort === 'AMT_ASC') {
      sorted.sort((a, b) => Number(a.amount || 0) - Number(b.amount || 0));
    } else if (estSort === 'QTY_DESC') {
      sorted.sort((a, b) => Number(b.quantity || 0) - Number(a.quantity || 0));
    }
    return sorted;
  }, [activeEstimate, estSearch, estFilterCat, estFilterFloor, estSort]);

  const estimateGroups = useMemo(() => {
    if (estGroupBy === 'NONE') {
      return [{ key: 'ALL', label: '', items: estimateItemsFiltered }];
    }
    const map = new Map<string, any[]>();
    for (const it of estimateItemsFiltered) {
      const grp =
        estGroupBy === 'CATEGORY'
          ? it.workCategory || it.sectionName || 'Miscellaneous'
          : it.floorName || 'General / All Floors';
      const arr = map.get(grp) || [];
      arr.push(it);
      map.set(grp, arr);
    }
    return Array.from(map.entries()).map(([k, list]) => ({ key: k, label: k, items: list }));
  }, [estimateItemsFiltered, estGroupBy]);

  const selectedEstItem = useMemo(() => {
    if (!selectedEstItemId || !activeEstimate?.items) return null;
    return activeEstimate.items.find((x: any) => x.id === selectedEstItemId) || null;
  }, [selectedEstItemId, activeEstimate]);

  const setInp = (k: string, v: any) => setInputs((prev) => ({ ...prev, [k]: v }));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm print:hidden">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <Calculator className="h-5 w-5 text-amber-600" />
            {t.moduleTitle}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">{t.moduleSub}</p>
        </div>
      </div>

      {/* Top Navigation Tabs */}
      <div className="flex flex-wrap gap-2 print:hidden">
        {(
          [
            ['CALC', t.tabDashboard, Calculator],
            ['SAVED', `${t.tabSaved} (${savedCalcs.length})`, History],
            ['BOQ', `${t.tabBoq} (${boqs.length})`, ClipboardList],
            ['ESTIMATES', `${t.tabEstimates} (${estimates.length})`, FileText],
            ['REPORTS', t.tabReports, BarChart3],
            ['RATES', t.tabRates, IndianRupee],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              if (id === 'REPORTS' && !reportData) loadReport(reportType);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
              tab === id
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {err && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700">{err}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">{msg}</div>}

      {/* ===================================================================== */}
      {/* TAB 1: 25 CALCULATORS DASHBOARD + ACTIVE WORKSPACE                    */}
      {/* ===================================================================== */}
      {tab === 'CALC' && (
        <div className="space-y-5">
          {/* 25 Calculators Grid */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm print:hidden">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Select Construction Calculator ({CALCULATOR_CATALOG.length} Specialized Calculators)
              </h2>
            </div>
            <div className="grid gap-2 sm:grid-cols-3 md:grid-cols-6">
              {CALCULATOR_CATALOG.map((c) => {
                const active = selectedType === c.type;
                return (
                  <button
                    key={c.type}
                    type="button"
                    onClick={() => switchCalculatorType(c.type)}
                    className={`rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                      active
                        ? 'border-slate-950 bg-slate-950 text-white shadow'
                        : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:border-amber-400 hover:bg-amber-50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] opacity-75">
                      <span>#{c.number}</span>
                      <span>{c.defaultUnit}</span>
                    </div>
                    <div className="mt-0.5 font-bold leading-snug">{CALC_TITLES[c.type][lang]}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedType && liveOutput && (
            <div className="space-y-5">
              {/* Project / Site / Location Metadata */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {CALC_TITLES[selectedType][lang]}
                      {editingId && (
                        <span className="ml-2 rounded bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                          V{editingVersion} • {editingStatus}
                        </span>
                      )}
                    </h2>
                  </div>
                  <div className="flex flex-wrap gap-1.5 print:hidden">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSaveCalculation(false)}
                      className="rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {t.saveCalc}
                    </button>
                    {editingId && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleSaveCalculation(true)}
                          className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                        >
                          {t.updateVersion}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            await apiFetch(`/calculator/calculations/${editingId}/approve`, { method: 'POST' });
                            setEditingStatus('APPROVED');
                            setMsg('Calculation approved.');
                            await loadAll();
                          }}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          {t.approve}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCreateBoq([editingId])}
                          className="rounded-lg border border-indigo-400 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
                        >
                          {t.createBoq}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleAddCalcToEstimate(editingId)}
                          className="rounded-lg border border-amber-500 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                        >
                          {t.addToEstimate}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadAuthedPdf(`/calculator/calculations/${editingId}/pdf`, `${title}.pdf`)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50"
                        >
                          <Download className="h-3.5 w-3.5" /> {t.downloadPdf}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={exportCalcCsv}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" /> {t.exportCsv}
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50"
                    >
                      <Printer className="h-3.5 w-3.5" /> {t.print}
                    </button>
                    <button
                      type="button"
                      onClick={shareWhatsApp}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800"
                    >
                      <Share2 className="h-3.5 w-3.5" /> {t.shareWhatsapp}
                    </button>
                  </div>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                  <div className="lg:col-span-2">
                    <label className="mb-1 block font-semibold text-slate-600">Calculation Title *</label>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">{t.project}</label>
                    <select
                      value={projectId}
                      onChange={(e) => {
                        setProjectId(e.target.value);
                        setSiteId('');
                      }}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                    >
                      <option value="">All / Unlinked</option>
                      {(meta?.projects || []).map((p: any) => (
                        <option key={p.id} value={p.id}>
                          {p.code} — {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">{t.site}</label>
                    <select
                      value={siteId}
                      onChange={(e) => {
                        setSiteId(e.target.value);
                        loadAll(e.target.value);
                      }}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                    >
                      <option value="">Select site...</option>
                      {filteredSites.map((s: any) => (
                        <option key={s.id} value={s.id}>
                          {s.code} — {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">{t.building}</label>
                    <input
                      value={buildingName}
                      onChange={(e) => setBuildingName(e.target.value)}
                      placeholder="Tower A / Block 1"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">{t.floor}</label>
                    <input
                      value={floorName}
                      onChange={(e) => setFloorName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">{t.room}</label>
                    <input
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">{t.wallRef}</label>
                    <input
                      value={wallReference}
                      onChange={(e) => setWallReference(e.target.value)}
                      placeholder="W-001"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                    />
                  </div>
                </div>
              </div>

              {/* ============================================================= */}
              {/* CALCULATOR-SPECIFIC INPUTS                                    */}
              {/* ============================================================= */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-4 text-xs">
                <h3 className="text-sm font-bold text-slate-900">Dimensions &amp; Technical Inputs</h3>

                {/* 1. WALL CALCULATOR */}
                {selectedType === 'WALL' && (
                  <div className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Length</label>
                        <input
                          type="number"
                          step="any"
                          value={inputs.wallLength ?? 0}
                          onChange={(e) => setInp('wallLength', Number(e.target.value))}
                          className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-bold"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Height</label>
                        <input
                          type="number"
                          step="any"
                          value={inputs.wallHeight ?? 0}
                          onChange={(e) => setInp('wallHeight', Number(e.target.value))}
                          className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-bold"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">L/H Unit</label>
                        <select
                          value={inputs.unit || 'FEET'}
                          onChange={(e) => setInp('unit', e.target.value)}
                          className="w-full rounded border border-slate-300 px-2 py-1.5"
                        >
                          {UNITS.map((u) => (
                            <option key={u} value={u}>{u}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Thickness</label>
                        <input
                          type="number"
                          step="any"
                          value={inputs.wallThickness ?? 6}
                          onChange={(e) => setInp('wallThickness', Number(e.target.value))}
                          className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-bold"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Thk Unit</label>
                        <select
                          value={inputs.thicknessUnit || 'INCH'}
                          onChange={(e) => setInp('thicknessUnit', e.target.value)}
                          className="w-full rounded border border-slate-300 px-2 py-1.5"
                        >
                          {UNITS.map((u) => (
                            <option key={u} value={u}>{u}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Wall Type</label>
                        <select
                          value={inputs.wallType || 'BLOCK'}
                          onChange={(e) => setInp('wallType', e.target.value)}
                          className="w-full rounded border border-slate-300 px-2 py-1.5 font-semibold"
                        >
                          <option value="BLOCK">Block</option>
                          <option value="BRICK">Brick</option>
                          <option value="STONE">Stone</option>
                          <option value="CUSTOM">Custom</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Unit Length</label>
                        <input
                          type="number"
                          step="any"
                          value={inputs.masonryLength ?? 9}
                          onChange={(e) => setInp('masonryLength', Number(e.target.value))}
                          className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Unit Height</label>
                        <input
                          type="number"
                          step="any"
                          value={inputs.masonryHeight ?? 7}
                          onChange={(e) => setInp('masonryHeight', Number(e.target.value))}
                          className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Block/Brick Unit</label>
                        <select
                          value={inputs.unitDimUnit || 'INCH'}
                          onChange={(e) => setInp('unitDimUnit', e.target.value)}
                          className="w-full rounded border border-slate-300 px-2 py-1.5"
                        >
                          {UNITS.map((u) => (
                            <option key={u} value={u}>{u}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Joint (mm)</label>
                        <input
                          type="number"
                          value={inputs.jointThicknessMm ?? 10}
                          onChange={(e) => setInp('jointThicknessMm', Number(e.target.value))}
                          className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Mortar Mix</label>
                        <input
                          value={inputs.mortarRatio || '1:6'}
                          onChange={(e) => setInp('mortarRatio', e.target.value)}
                          className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Min Deduct (sq.ft)</label>
                        <input
                          type="number"
                          min="0"
                          step="0.1"
                          value={inputs.minOpeningDeductSqFt ?? 0}
                          onChange={(e) => setInp('minOpeningDeductSqFt', Number(e.target.value))}
                          title="0 deducts all openings; set e.g. 1.08 per IS-1200 rule"
                          className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                        />
                      </div>
                    </div>

                    {/* Door / Window Openings Table */}
                    <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-amber-950">Door, Window &amp; Ventilator Openings Deduction</strong>
                        <button
                          type="button"
                          onClick={() =>
                            setInp('openings', [
                              ...(inputs.openings || []),
                              { type: 'WINDOW', width: 4, widthUnit: 'FEET', height: 4, heightUnit: 'FEET', quantity: 1, remarks: '' },
                            ])
                          }
                          className="rounded-lg bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          {t.addOpening}
                        </button>
                      </div>
                      {(inputs.openings || []).map((op: CalcOpeningInput, idx: number) => (
                        <div key={idx} className="grid gap-2 sm:grid-cols-8 items-center rounded border border-amber-200 bg-white p-2">
                          <select
                            value={op.type}
                            onChange={(e) => {
                              const next = [...inputs.openings];
                              next[idx] = { ...op, type: e.target.value as any };
                              setInp('openings', next);
                            }}
                            className="rounded border border-slate-300 px-2 py-1 font-semibold"
                          >
                            <option value="DOOR">Door</option>
                            <option value="WINDOW">Window</option>
                            <option value="VENTILATOR">Ventilator</option>
                            <option value="OTHER">Other</option>
                          </select>
                          <input
                            type="number"
                            step="any"
                            value={op.width}
                            onChange={(e) => {
                              const next = [...inputs.openings];
                              next[idx] = { ...op, width: Number(e.target.value) };
                              setInp('openings', next);
                            }}
                            placeholder="Width"
                            className="rounded border border-slate-300 px-2 py-1"
                          />
                          <select
                            value={op.widthUnit}
                            onChange={(e) => {
                              const next = [...inputs.openings];
                              next[idx] = { ...op, widthUnit: e.target.value as CalcLengthUnit };
                              setInp('openings', next);
                            }}
                            className="rounded border border-slate-300 px-1.5 py-1"
                          >
                            {UNITS.map((u) => (
                              <option key={u} value={u}>{u}</option>
                            ))}
                          </select>
                          <input
                            type="number"
                            step="any"
                            value={op.height}
                            onChange={(e) => {
                              const next = [...inputs.openings];
                              next[idx] = { ...op, height: Number(e.target.value) };
                              setInp('openings', next);
                            }}
                            placeholder="Height"
                            className="rounded border border-slate-300 px-2 py-1"
                          />
                          <select
                            value={op.heightUnit}
                            onChange={(e) => {
                              const next = [...inputs.openings];
                              next[idx] = { ...op, heightUnit: e.target.value as CalcLengthUnit };
                              setInp('openings', next);
                            }}
                            className="rounded border border-slate-300 px-1.5 py-1"
                          >
                            {UNITS.map((u) => (
                              <option key={u} value={u}>{u}</option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min="1"
                            value={op.quantity}
                            onChange={(e) => {
                              const next = [...inputs.openings];
                              next[idx] = { ...op, quantity: Number(e.target.value) };
                              setInp('openings', next);
                            }}
                            placeholder="Qty"
                            className="rounded border border-slate-300 px-2 py-1 font-bold"
                          />
                          <input
                            value={op.remarks || ''}
                            onChange={(e) => {
                              const next = [...inputs.openings];
                              next[idx] = { ...op, remarks: e.target.value };
                              setInp('openings', next);
                            }}
                            placeholder="Location/Note"
                            className="rounded border border-slate-300 px-2 py-1"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setInp(
                                'openings',
                                (inputs.openings || []).filter((_: any, i: number) => i !== idx),
                              )
                            }
                            className="text-red-600 hover:text-red-800 justify-self-end"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}

                      {/* Gross / Opening / Net Area Summary Strip */}
                      <div className="grid gap-2 sm:grid-cols-4 pt-1">
                        <div className="rounded bg-white px-3 py-2 border border-slate-200">
                          <div className="text-[10px] font-bold uppercase text-slate-500">{t.grossArea}</div>
                          <div className="text-sm font-extrabold text-slate-900">
                            {liveOutput.summary.grossWallAreaSqFt} sq.ft
                          </div>
                        </div>
                        <div className="rounded bg-white px-3 py-2 border border-red-200">
                          <div className="text-[10px] font-bold uppercase text-red-700">{t.openingDeduct}</div>
                          <div className="text-sm font-extrabold text-red-700">
                            -{liveOutput.summary.totalOpeningsSqFt} sq.ft
                          </div>
                        </div>
                        <div className="rounded bg-emerald-100/80 px-3 py-2 border border-emerald-300">
                          <div className="text-[10px] font-bold uppercase text-emerald-900">{t.netArea}</div>
                          <div className="text-sm font-extrabold text-slate-950">
                            {liveOutput.summary.netWallAreaSqFt} sq.ft
                          </div>
                        </div>
                        <div className="rounded bg-white px-3 py-2 border border-slate-200">
                          <div className="text-[10px] font-bold uppercase text-slate-500">Net Volume</div>
                          <div className="text-sm font-extrabold text-slate-900">
                            {liveOutput.summary.netWallVolumeCuM} m³ ({liveOutput.summary.netWallVolumeCft} CFT)
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. BLOCKWORK CALCULATOR */}
                {selectedType === 'BLOCKWORK' && (
                  <div className="space-y-4">
                    {/* Step 1: Wall Length × Height */}
                    <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-indigo-950">1. Wall Dimensions (Length × Height)</strong>
                        <span className="text-[11px] text-slate-600">
                          Leave Length &amp; Height blank only if entering Net Wall Area directly below.
                        </span>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-5">
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Wall Length *</label>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={inputs.wallLength ?? ''}
                            onChange={(e) => setInp('wallLength', e.target.value === '' ? '' : Number(e.target.value))}
                            placeholder="e.g. 16"
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-bold"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Wall Height *</label>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={inputs.wallHeight ?? ''}
                            onChange={(e) => setInp('wallHeight', e.target.value === '' ? '' : Number(e.target.value))}
                            placeholder="e.g. 10"
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-bold"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Wall Unit</label>
                          <select
                            value={inputs.wallUnit || 'FEET'}
                            onChange={(e) => setInp('wallUnit', e.target.value)}
                            className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-semibold"
                          >
                            {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-slate-700">Wall Thickness (in)</label>
                          <input
                            type="number"
                            step="any"
                            value={inputs.wallThickness ?? 6}
                            onChange={(e) => setInp('wallThickness', Number(e.target.value))}
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-slate-500">Direct Net Area Override (sq.ft)</label>
                          <input
                            type="number"
                            step="any"
                            value={inputs.netWallArea ?? ''}
                            disabled={Number(inputs.wallLength) > 0 && Number(inputs.wallHeight) > 0}
                            onChange={(e) => setInp('netWallArea', e.target.value === '' ? '' : Number(e.target.value))}
                            placeholder={Number(inputs.wallLength) > 0 && Number(inputs.wallHeight) > 0 ? 'Auto (L×H - Openings)' : 'Optional sq.ft'}
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 disabled:bg-slate-100 disabled:text-slate-500"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Step 2: Door, Window & Ventilator Openings Deduction */}
                    <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-amber-950">2. Door, Window &amp; Ventilator Openings Deduction</strong>
                        <button
                          type="button"
                          onClick={() =>
                            setInp('openings', [
                              ...(inputs.openings || []),
                              { type: 'WINDOW', width: 4, widthUnit: 'FEET', height: 4, heightUnit: 'FEET', quantity: 1, remarks: '' },
                            ])
                          }
                          className="rounded-lg bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          {t.addOpening}
                        </button>
                      </div>
                      {(inputs.openings || []).map((op: CalcOpeningInput, idx: number) => (
                        <div key={idx} className="grid gap-2 sm:grid-cols-8 items-center rounded border border-amber-200 bg-white p-2">
                          <select
                            value={op.type}
                            onChange={(e) => {
                              const next = [...inputs.openings];
                              next[idx] = { ...op, type: e.target.value as any };
                              setInp('openings', next);
                            }}
                            className="rounded border border-slate-300 px-2 py-1 font-semibold"
                          >
                            <option value="DOOR">Door</option>
                            <option value="WINDOW">Window</option>
                            <option value="VENTILATOR">Ventilator</option>
                            <option value="OTHER">Other</option>
                          </select>
                          <input
                            type="number"
                            step="any"
                            value={op.width}
                            onChange={(e) => {
                              const next = [...inputs.openings];
                              next[idx] = { ...op, width: Number(e.target.value) };
                              setInp('openings', next);
                            }}
                            placeholder="Width"
                            className="rounded border border-slate-300 px-2 py-1"
                          />
                          <select
                            value={op.widthUnit}
                            onChange={(e) => {
                              const next = [...inputs.openings];
                              next[idx] = { ...op, widthUnit: e.target.value as CalcLengthUnit };
                              setInp('openings', next);
                            }}
                            className="rounded border border-slate-300 px-1.5 py-1"
                          >
                            {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                          </select>
                          <input
                            type="number"
                            step="any"
                            value={op.height}
                            onChange={(e) => {
                              const next = [...inputs.openings];
                              next[idx] = { ...op, height: Number(e.target.value) };
                              setInp('openings', next);
                            }}
                            placeholder="Height"
                            className="rounded border border-slate-300 px-2 py-1"
                          />
                          <select
                            value={op.heightUnit}
                            onChange={(e) => {
                              const next = [...inputs.openings];
                              next[idx] = { ...op, heightUnit: e.target.value as CalcLengthUnit };
                              setInp('openings', next);
                            }}
                            className="rounded border border-slate-300 px-1.5 py-1"
                          >
                            {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                          </select>
                          <input
                            type="number"
                            min="1"
                            value={op.quantity}
                            onChange={(e) => {
                              const next = [...inputs.openings];
                              next[idx] = { ...op, quantity: Number(e.target.value) };
                              setInp('openings', next);
                            }}
                            placeholder="Qty"
                            className="rounded border border-slate-300 px-2 py-1 font-bold"
                          />
                          <input
                            value={op.remarks || ''}
                            onChange={(e) => {
                              const next = [...inputs.openings];
                              next[idx] = { ...op, remarks: e.target.value };
                              setInp('openings', next);
                            }}
                            placeholder="Location/Note"
                            className="rounded border border-slate-300 px-2 py-1"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setInp('openings', (inputs.openings || []).filter((_: any, i: number) => i !== idx))
                            }
                            className="text-red-600 hover:text-red-800 justify-self-end"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}

                      <div className="grid gap-2 sm:grid-cols-3 pt-1">
                        <div className="rounded bg-white px-3 py-2 border border-slate-200">
                          <div className="text-[10px] font-bold uppercase text-slate-500">{t.grossArea}</div>
                          <div className="text-sm font-extrabold text-slate-900">
                            {liveOutput.summary.grossWallAreaSqFt ?? liveOutput.summary.netWallAreaSqFt} sq.ft
                          </div>
                        </div>
                        <div className="rounded bg-white px-3 py-2 border border-red-200">
                          <div className="text-[10px] font-bold uppercase text-red-700">{t.openingDeduct}</div>
                          <div className="text-sm font-extrabold text-red-700">
                            -{liveOutput.summary.totalOpeningsSqFt ?? 0} sq.ft
                          </div>
                        </div>
                        <div className="rounded bg-emerald-100/80 px-3 py-2 border border-emerald-300">
                          <div className="text-[10px] font-bold uppercase text-emerald-900">{t.netArea}</div>
                          <div className="text-sm font-extrabold text-slate-950">
                            {liveOutput.summary.netWallAreaSqFt} sq.ft ({liveOutput.summary.netWallAreaSqM} m²)
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Step 3: Block Dimensions & Mortar Specs */}
                    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Block Type</label>
                        <select
                          value={inputs.blockType || 'SOLID_CONCRETE'}
                          onChange={(e) => {
                            const bt = e.target.value;
                            setInputs((p) => ({ ...p, blockType: bt, voidPercent: bt === 'HOLLOW_CONCRETE' ? 35 : 0 }));
                          }}
                          className="w-full rounded border border-slate-300 px-2 py-1.5 font-semibold"
                        >
                          <option value="SOLID_CONCRETE">Solid Concrete Block</option>
                          <option value="HOLLOW_CONCRETE">Hollow Concrete Block</option>
                          <option value="AAC">AAC Block</option>
                          <option value="FLY_ASH">Fly Ash Block</option>
                          <option value="RED_CLAY">Red Clay Block</option>
                          <option value="LATERITE">Laterite Block</option>
                          <option value="CUSTOM">Custom Block</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Block Length</label>
                        <input type="number" step="any" value={inputs.blockLength ?? 9} onChange={(e) => setInp('blockLength', Number(e.target.value))} className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-bold" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Block Height</label>
                        <input type="number" step="any" value={inputs.blockHeight ?? 7} onChange={(e) => setInp('blockHeight', Number(e.target.value))} className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-bold" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Block Thickness</label>
                        <input type="number" step="any" value={inputs.blockThickness ?? 6} onChange={(e) => setInp('blockThickness', Number(e.target.value))} className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Block Size Unit</label>
                        <select value={inputs.blockUnit || 'INCH'} onChange={(e) => setInp('blockUnit', e.target.value)} className="w-full rounded border border-slate-300 px-2 py-1.5">
                          {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Mortar Joint (mm)</label>
                        <input type="number" step="any" value={inputs.mortarJoint ?? 10} onChange={(e) => setInp('mortarJoint', Number(e.target.value))} className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Void % (Hollow)</label>
                        <input type="number" min="0" max="80" value={inputs.voidPercent ?? 0} onChange={(e) => setInp('voidPercent', Number(e.target.value))} className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Mortar Ratio / Waste %</label>
                        <div className="flex gap-1">
                          <input value={inputs.mortarRatio || '1:6'} onChange={(e) => setInp('mortarRatio', e.target.value)} className="w-1/2 rounded border border-slate-300 px-2 py-1.5" />
                          <input type="number" value={inputs.wastagePercent ?? 5} onChange={(e) => setInp('wastagePercent', Number(e.target.value))} className="w-1/2 rounded border border-slate-300 px-2 py-1.5" />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. BRICK, PLASTER, CONCRETE, PCC, FLOORING, PAINTING, STEEL, EXCAVATION, SLAB, STAIRCASE, ETC */}
                {selectedType !== 'WALL' && selectedType !== 'BLOCKWORK' && selectedType !== 'STEEL' && selectedType !== 'EXCAVATION' && selectedType !== 'CUSTOM' && (
                  <div className="space-y-3">
                    {/* SLAB SECTIONS (Length × Width, supports multiple slab bays) */}
                    {selectedType === 'SLAB' && (
                      <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <strong className="text-indigo-950">Slab Dimensions &amp; Sections (Length × Width)</strong>
                          <button
                            type="button"
                            onClick={() =>
                              setInp('sections', [
                                ...(Array.isArray(inputs.sections) && inputs.sections.length > 0
                                  ? inputs.sections
                                  : [{ length: 30, width: 20, unit: inputs.unit || 'FEET' }]),
                                { length: 12, width: 10, unit: inputs.unit || 'FEET' },
                              ])
                            }
                            className="rounded-lg bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-white"
                          >
                            + Add Slab Section
                          </button>
                        </div>
                        {(Array.isArray(inputs.sections) && inputs.sections.length > 0
                          ? inputs.sections
                          : [{ length: Number(inputs.slabLength || 30), width: Number(inputs.slabWidth || 20), unit: inputs.unit || 'FEET' }]
                        ).map((sec: any, idx: number) => (
                          <div key={idx} className="grid gap-2 sm:grid-cols-5 items-end rounded border border-indigo-200 bg-white p-2.5">
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                Section #{idx + 1} Length *
                              </label>
                              <input
                                type="number"
                                step="any"
                                min="0"
                                value={sec.length ?? ''}
                                onChange={(e) => {
                                  const base =
                                    Array.isArray(inputs.sections) && inputs.sections.length > 0
                                      ? [...inputs.sections]
                                      : [{ length: 30, width: 20, unit: inputs.unit || 'FEET' }];
                                  base[idx] = { ...sec, length: Number(e.target.value) };
                                  setInp('sections', base);
                                }}
                                placeholder="Length"
                                className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-bold"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                Width *
                              </label>
                              <input
                                type="number"
                                step="any"
                                min="0"
                                value={sec.width ?? ''}
                                onChange={(e) => {
                                  const base =
                                    Array.isArray(inputs.sections) && inputs.sections.length > 0
                                      ? [...inputs.sections]
                                      : [{ length: 30, width: 20, unit: inputs.unit || 'FEET' }];
                                  base[idx] = { ...sec, width: Number(e.target.value) };
                                  setInp('sections', base);
                                }}
                                placeholder="Width"
                                className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-bold"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-slate-600">Unit</label>
                              <select
                                value={sec.unit || inputs.unit || 'FEET'}
                                onChange={(e) => {
                                  const base =
                                    Array.isArray(inputs.sections) && inputs.sections.length > 0
                                      ? [...inputs.sections]
                                      : [{ length: 30, width: 20, unit: inputs.unit || 'FEET' }];
                                  base[idx] = { ...sec, unit: e.target.value };
                                  setInp('sections', base);
                                }}
                                className="w-full rounded border border-slate-300 px-2 py-1.5 font-semibold"
                              >
                                {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                              </select>
                            </div>
                            <div className="rounded bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700">
                              Area: {((Number(sec.length) || 0) * (Number(sec.width) || 0)).toFixed(2)} sq.{sec.unit === 'METRE' ? 'm' : sec.unit === 'INCH' ? 'in' : sec.unit === 'MM' ? 'mm' : 'ft'}
                            </div>
                            <div className="flex justify-end">
                              {(inputs.sections || []).length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setInp(
                                      'sections',
                                      (inputs.sections || []).filter((_: any, i: number) => i !== idx),
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1.5 text-red-600 hover:bg-red-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" /> Remove
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
                      {Object.entries(inputs)
                        .filter(([k]) => !['openings', 'sections', 'bars', 'customItems', 'labour'].includes(k))
                        .map(([k, val]) => {
                          const isUnit = k.toLowerCase().endsWith('unit');
                          if (isUnit) {
                            return (
                              <div key={k}>
                                <label className="mb-1 block font-semibold text-slate-600 capitalize">{k.replace(/([A-Z])/g, ' $1')}</label>
                                <select
                                  value={String(val || 'FEET')}
                                  onChange={(e) => setInp(k, e.target.value)}
                                  className="w-full rounded border border-slate-300 px-2 py-1.5"
                                >
                                  {k === 'areaUnit'
                                    ? ['SQFT', 'SQM'].map((u) => <option key={u} value={u}>{u}</option>)
                                    : UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                                </select>
                              </div>
                            );
                          }
                          if (typeof val === 'boolean') {
                            return (
                              <div key={k} className="flex items-end pb-1">
                                <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                                  <input type="checkbox" checked={val} onChange={(e) => setInp(k, e.target.checked)} />
                                  <span className="capitalize">{k.replace(/([A-Z])/g, ' $1')}</span>
                                </label>
                              </div>
                            );
                          }
                          if (k === 'concreteGrade') {
                            return (
                              <div key={k}>
                                <label className="mb-1 block font-semibold text-slate-600">Concrete Grade</label>
                                <select value={String(val)} onChange={(e) => setInp(k, e.target.value)} className="w-full rounded border border-slate-300 px-2 py-1.5 font-semibold">
                                  {['M10', 'M15', 'M20', 'M25', 'M30'].map((g) => <option key={g} value={g}>{g}</option>)}
                                </select>
                              </div>
                            );
                          }
                          if (k === 'mixDesignType') {
                            return (
                              <div key={k}>
                                <label className="mb-1 block font-semibold text-slate-600">Mix Design Type</label>
                                <select value={String(val)} onChange={(e) => setInp(k, e.target.value)} className="w-full rounded border border-slate-300 px-2 py-1.5 font-semibold">
                                  <option value="NOMINAL">Nominal Mix</option>
                                  <option value="DESIGN_MIX">Design Mix (Weights/m³)</option>
                                  <option value="CUSTOM">Custom Mix Ratio</option>
                                </select>
                              </div>
                            );
                          }
                          if (k === 'flooringMaterial') {
                            return (
                              <div key={k}>
                                <label className="mb-1 block font-semibold text-slate-600">Flooring Material</label>
                                <select value={String(val)} onChange={(e) => setInp(k, e.target.value)} className="w-full rounded border border-slate-300 px-2 py-1.5 font-semibold">
                                  {['CERAMIC', 'VITRIFIED', 'MARBLE', 'GRANITE', 'NATURAL_STONE', 'CUSTOM'].map((m) => <option key={m} value={m}>{m}</option>)}
                                </select>
                              </div>
                            );
                          }
                          if (k === 'fixingMethod') {
                            return (
                              <div key={k}>
                                <label className="mb-1 block font-semibold text-slate-600">Fixing Method</label>
                                <select value={String(val)} onChange={(e) => setInp(k, e.target.value)} className="w-full rounded border border-slate-300 px-2 py-1.5 font-semibold">
                                  <option value="ADHESIVE">Tile Adhesive</option>
                                  <option value="CEMENT_BEDDING">Cement / Sand Bedding</option>
                                </select>
                              </div>
                            );
                          }
                          return (
                            <div key={k}>
                              <label className="mb-1 block font-semibold text-slate-600 capitalize">{k.replace(/([A-Z])/g, ' $1')}</label>
                              <input
                                type={typeof val === 'number' ? 'number' : 'text'}
                                step="any"
                                value={val ?? ''}
                                onChange={(e) => setInp(k, typeof val === 'number' ? Number(e.target.value) : e.target.value)}
                                className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-semibold"
                              />
                            </div>
                          );
                        })}
                    </div>

                    {/* Openings / Cutout Deductions for Brick, Plaster, Painting, Slab */}
                    {['BRICK', 'PLASTER', 'PAINTING', 'SLAB'].includes(selectedType) && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <strong className="text-amber-950">
                            {selectedType === 'SLAB'
                              ? 'Slab Cutouts / Stairwell & Shaft Openings Deduction'
                              : 'Door, Window & Ventilator Openings Deduction'}
                          </strong>
                          <button
                            type="button"
                            onClick={() =>
                              setInp('openings', [
                                ...(inputs.openings || []),
                                { type: 'OTHER', width: 4, widthUnit: 'FEET', height: 4, heightUnit: 'FEET', quantity: 1, remarks: selectedType === 'SLAB' ? 'Stairwell Cutout' : '' },
                              ])
                            }
                            className="rounded-lg bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-white"
                          >
                            + Add Opening / Cutout
                          </button>
                        </div>
                        {(inputs.openings || []).map((op: CalcOpeningInput, idx: number) => (
                          <div key={idx} className="grid gap-2 sm:grid-cols-8 items-center rounded border border-amber-200 bg-white p-2">
                            <select
                              value={op.type}
                              onChange={(e) => {
                                const next = [...inputs.openings];
                                next[idx] = { ...op, type: e.target.value as any };
                                setInp('openings', next);
                              }}
                              className="rounded border border-slate-300 px-2 py-1 font-semibold"
                            >
                              <option value="DOOR">Door</option>
                              <option value="WINDOW">Window</option>
                              <option value="VENTILATOR">Ventilator</option>
                              <option value="OTHER">Cutout / Other</option>
                            </select>
                            <input
                              type="number"
                              step="any"
                              value={op.width}
                              onChange={(e) => {
                                const next = [...inputs.openings];
                                next[idx] = { ...op, width: Number(e.target.value) };
                                setInp('openings', next);
                              }}
                              placeholder="Width"
                              className="rounded border border-slate-300 px-2 py-1"
                            />
                            <select
                              value={op.widthUnit}
                              onChange={(e) => {
                                const next = [...inputs.openings];
                                next[idx] = { ...op, widthUnit: e.target.value as CalcLengthUnit };
                                setInp('openings', next);
                              }}
                              className="rounded border border-slate-300 px-1.5 py-1"
                            >
                              {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                            </select>
                            <input
                              type="number"
                              step="any"
                              value={op.height}
                              onChange={(e) => {
                                const next = [...inputs.openings];
                                next[idx] = { ...op, height: Number(e.target.value) };
                                setInp('openings', next);
                              }}
                              placeholder="Length / Height"
                              className="rounded border border-slate-300 px-2 py-1"
                            />
                            <select
                              value={op.heightUnit}
                              onChange={(e) => {
                                const next = [...inputs.openings];
                                next[idx] = { ...op, heightUnit: e.target.value as CalcLengthUnit };
                                setInp('openings', next);
                              }}
                              className="rounded border border-slate-300 px-1.5 py-1"
                            >
                              {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                            </select>
                            <input
                              type="number"
                              min="1"
                              value={op.quantity}
                              onChange={(e) => {
                                const next = [...inputs.openings];
                                next[idx] = { ...op, quantity: Number(e.target.value) };
                                setInp('openings', next);
                              }}
                              placeholder="Qty"
                              className="rounded border border-slate-300 px-2 py-1 font-bold"
                            />
                            <input
                              value={op.remarks || ''}
                              onChange={(e) => {
                                const next = [...inputs.openings];
                                next[idx] = { ...op, remarks: e.target.value };
                                setInp('openings', next);
                              }}
                              placeholder="Location/Note"
                              className="rounded border border-slate-300 px-2 py-1"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setInp('openings', (inputs.openings || []).filter((_: any, i: number) => i !== idx))
                              }
                              className="text-red-600 hover:text-red-800 justify-self-end"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                        {/* Gross / Openings / Net Area Summary Strip */}
                        <div className="grid gap-2 sm:grid-cols-3 pt-1">
                          <div className="rounded bg-white px-3 py-2 border border-slate-200">
                            <div className="text-[10px] font-bold uppercase text-slate-500">{t.grossArea}</div>
                            <div className="text-sm font-extrabold text-slate-900">
                              {String(
                                liveOutput.summary.grossWallAreaSqFt ??
                                  liveOutput.summary.grossPlasterAreaSqFt ??
                                  liveOutput.summary.grossAreaSqFt ??
                                  liveOutput.summary.slabAreaSqFt ??
                                  0,
                              )}{' '}
                              sq.ft
                            </div>
                          </div>
                          <div className="rounded bg-white px-3 py-2 border border-red-200">
                            <div className="text-[10px] font-bold uppercase text-red-700">{t.openingDeduct}</div>
                            <div className="text-sm font-extrabold text-red-700">
                              -
                              {String(
                                liveOutput.summary.totalOpeningsSqFt ??
                                  liveOutput.summary.openingDeductionSqFt ??
                                  0,
                              )}{' '}
                              sq.ft
                            </div>
                          </div>
                          <div className="rounded bg-emerald-100/80 px-3 py-2 border border-emerald-300">
                            <div className="text-[10px] font-bold uppercase text-emerald-900">{t.netArea}</div>
                            <div className="text-sm font-extrabold text-slate-950">
                              {String(
                                liveOutput.summary.netWallAreaSqFt ??
                                  liveOutput.summary.netPlasterAreaSqFt ??
                                  liveOutput.summary.netAreaSqFt ??
                                  liveOutput.summary.slabAreaSqFt ??
                                  0,
                              )}{' '}
                              sq.ft
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* STEEL BAR LIST */}
                {selectedType === 'STEEL' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <strong>Reinforcement Bar Schedule (D² ÷ 162 kg/m)</strong>
                      <button
                        type="button"
                        onClick={() =>
                          setInp('bars', [
                            ...(inputs.bars || []),
                            { elementType: 'COLUMN', diameterMm: 16, length: 12, unit: 'METRE', count: 8, grade: 'Fe500D' },
                          ])
                        }
                        className="rounded bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        + Add Bar Row
                      </button>
                    </div>
                    {(inputs.bars || []).map((b: any, idx: number) => (
                      <div key={idx} className="grid gap-2 sm:grid-cols-7 items-center rounded border border-slate-200 p-2">
                        <select
                          value={b.elementType}
                          onChange={(e) => {
                            const next = [...inputs.bars];
                            next[idx] = { ...b, elementType: e.target.value };
                            setInp('bars', next);
                          }}
                          className="rounded border border-slate-300 px-2 py-1"
                        >
                          {['SLAB', 'BEAM', 'COLUMN', 'FOOTING', 'STAIRCASE'].map((el) => <option key={el} value={el}>{el}</option>)}
                        </select>
                        <select
                          value={[8, 10, 12, 16, 20, 25, 32].includes(b.diameterMm) ? b.diameterMm : 'CUSTOM'}
                          onChange={(e) => {
                            const v = e.target.value === 'CUSTOM' ? 14 : Number(e.target.value);
                            const next = [...inputs.bars];
                            next[idx] = { ...b, diameterMm: v };
                            setInp('bars', next);
                          }}
                          className="rounded border border-slate-300 px-2 py-1 font-bold"
                        >
                          {[8, 10, 12, 16, 20, 25, 32].map((d) => <option key={d} value={d}>{d} mm</option>)}
                          <option value="CUSTOM">Custom mm</option>
                        </select>
                        <input
                          type="number"
                          value={b.diameterMm}
                          onChange={(e) => {
                            const next = [...inputs.bars];
                            next[idx] = { ...b, diameterMm: Number(e.target.value) };
                            setInp('bars', next);
                          }}
                          placeholder="Dia (mm)"
                          className="rounded border border-slate-300 px-2 py-1"
                        />
                        <input
                          type="number"
                          step="any"
                          value={b.length}
                          onChange={(e) => {
                            const next = [...inputs.bars];
                            next[idx] = { ...b, length: Number(e.target.value) };
                            setInp('bars', next);
                          }}
                          placeholder="Bar Length"
                          className="rounded border border-slate-300 px-2 py-1"
                        />
                        <select
                          value={b.unit || 'METRE'}
                          onChange={(e) => {
                            const next = [...inputs.bars];
                            next[idx] = { ...b, unit: e.target.value };
                            setInp('bars', next);
                          }}
                          className="rounded border border-slate-300 px-2 py-1"
                        >
                          {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                        </select>
                        <input
                          type="number"
                          value={b.count}
                          onChange={(e) => {
                            const next = [...inputs.bars];
                            next[idx] = { ...b, count: Number(e.target.value) };
                            setInp('bars', next);
                          }}
                          placeholder="Count"
                          className="rounded border border-slate-300 px-2 py-1 font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => setInp('bars', (inputs.bars || []).filter((_: any, i: number) => i !== idx))}
                          className="text-red-600 justify-self-end"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* EXCAVATION MULTI-SECTIONS */}
                {selectedType === 'EXCAVATION' && (
                  <div className="space-y-3">
                    <div className="grid gap-2 sm:grid-cols-4">
                      <div>
                        <label className="mb-1 block font-semibold">Soil Type</label>
                        <select value={inputs.soilType || 'MEDIUM'} onChange={(e) => setInp('soilType', e.target.value)} className="w-full rounded border border-slate-300 px-2 py-1.5">
                          {['SOFT', 'MEDIUM', 'HARD_ROCK', 'SANDY'].map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold">Bulking Factor %</label>
                        <input type="number" value={inputs.bulkingFactorPercent ?? 25} onChange={(e) => setInp('bulkingFactorPercent', Number(e.target.value))} className="w-full rounded border border-slate-300 px-2 py-1.5" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold">Truck Capacity (m³)</label>
                        <input type="number" step="0.5" value={inputs.truckCapacityCuM ?? 6} onChange={(e) => setInp('truckCapacityCuM', Number(e.target.value))} className="w-full rounded border border-slate-300 px-2 py-1.5" />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold">Disposal Distance (km)</label>
                        <input type="number" value={inputs.disposalDistanceKm ?? 8} onChange={(e) => setInp('disposalDistanceKm', Number(e.target.value))} className="w-full rounded border border-slate-300 px-2 py-1.5" />
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <strong>Excavation Pits / Trenches</strong>
                      <button
                        type="button"
                        onClick={() => setInp('sections', [...(inputs.sections || []), { name: 'Trench', length: 20, width: 3, depth: 4, count: 1, unit: 'FEET' }])}
                        className="rounded bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        + Add Section
                      </button>
                    </div>
                    {(inputs.sections || []).map((sec: any, idx: number) => (
                      <div key={idx} className="grid gap-2 sm:grid-cols-7 items-center rounded border border-slate-200 p-2">
                        <input value={sec.name || ''} onChange={(e) => { const n = [...inputs.sections]; n[idx] = { ...sec, name: e.target.value }; setInp('sections', n); }} placeholder="Section Name" className="rounded border px-2 py-1" />
                        <input type="number" step="any" value={sec.length} onChange={(e) => { const n = [...inputs.sections]; n[idx] = { ...sec, length: Number(e.target.value) }; setInp('sections', n); }} placeholder="Length" className="rounded border px-2 py-1" />
                        <input type="number" step="any" value={sec.width} onChange={(e) => { const n = [...inputs.sections]; n[idx] = { ...sec, width: Number(e.target.value) }; setInp('sections', n); }} placeholder="Width" className="rounded border px-2 py-1" />
                        <input type="number" step="any" value={sec.depth} onChange={(e) => { const n = [...inputs.sections]; n[idx] = { ...sec, depth: Number(e.target.value) }; setInp('sections', n); }} placeholder="Depth" className="rounded border px-2 py-1" />
                        <input type="number" min="1" value={sec.count} onChange={(e) => { const n = [...inputs.sections]; n[idx] = { ...sec, count: Number(e.target.value) }; setInp('sections', n); }} placeholder="Count" className="rounded border px-2 py-1 font-bold" />
                        <select value={sec.unit || 'FEET'} onChange={(e) => { const n = [...inputs.sections]; n[idx] = { ...sec, unit: e.target.value }; setInp('sections', n); }} className="rounded border px-2 py-1">
                          {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                        </select>
                        <button type="button" onClick={() => setInp('sections', inputs.sections.filter((_: any, i: number) => i !== idx))} className="text-red-600 justify-self-end"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {/* CUSTOM ITEMS */}
                {selectedType === 'CUSTOM' && (
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <strong>Custom BOQ / Material Items</strong>
                      <button
                        type="button"
                        onClick={() =>
                          setInp('customItems', [
                            ...(inputs.customItems || []),
                            { key: `custom_${Date.now()}`, itemName: 'New Custom Material', description: '', unit: 'NOS', baseQuantity: 10, wastagePercent: 5, rate: 0 },
                          ])
                        }
                        className="rounded bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        + Add Custom Item
                      </button>
                    </div>
                    {(inputs.customItems || []).map((ci: any, idx: number) => (
                      <div key={idx} className="grid gap-2 sm:grid-cols-6 items-center rounded border border-slate-200 p-2">
                        <input value={ci.itemName} onChange={(e) => { const n = [...inputs.customItems]; n[idx] = { ...ci, itemName: e.target.value }; setInp('customItems', n); }} placeholder="Item Name" className="rounded border px-2 py-1 font-semibold" />
                        <input value={ci.description || ''} onChange={(e) => { const n = [...inputs.customItems]; n[idx] = { ...ci, description: e.target.value }; setInp('customItems', n); }} placeholder="Specification" className="rounded border px-2 py-1" />
                        <input value={ci.unit} onChange={(e) => { const n = [...inputs.customItems]; n[idx] = { ...ci, unit: e.target.value }; setInp('customItems', n); }} placeholder="Unit" className="rounded border px-2 py-1" />
                        <input type="number" step="any" value={ci.baseQuantity} onChange={(e) => { const n = [...inputs.customItems]; n[idx] = { ...ci, baseQuantity: Number(e.target.value) }; setInp('customItems', n); }} placeholder="Base Qty" className="rounded border px-2 py-1 font-bold" />
                        <input type="number" step="0.01" value={ci.rate} onChange={(e) => { const n = [...inputs.customItems]; n[idx] = { ...ci, rate: Number(e.target.value) }; setInp('customItems', n); }} placeholder="Rate ₹" className="rounded border px-2 py-1" />
                        <button type="button" onClick={() => setInp('customItems', inputs.customItems.filter((_: any, i: number) => i !== idx))} className="text-red-600 justify-self-end"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {/* STONE MASONRY */}
                {selectedType === 'STONE_MASONRY' && (
                  <div className="grid gap-3 sm:grid-cols-4">
                    <div>
                      <label className="mb-1 block font-semibold">Length</label>
                      <input type="number" step="any" value={inputs.wallLength ?? 30} onChange={(e) => setInp('wallLength', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Height</label>
                      <input type="number" step="any" value={inputs.wallHeight ?? 6} onChange={(e) => setInp('wallHeight', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">L/H Unit</label>
                      <select value={inputs.unit || 'FEET'} onChange={(e) => setInp('unit', e.target.value)} className="w-full rounded border px-2 py-1.5">
                        {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Thickness (in)</label>
                      <input type="number" step="any" value={inputs.wallThickness ?? 12} onChange={(e) => setInp('wallThickness', Number(e.target.value))} className="w-full rounded border px-2 py-1.5" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Stone Type</label>
                      <select value={inputs.stoneType || 'SIZE_STONE'} onChange={(e) => setInp('stoneType', e.target.value)} className="w-full rounded border px-2 py-1.5">
                        <option value="SIZE_STONE">Size Stone (SS)</option>
                        <option value="RANDOM_RUBBLE">Random Rubble (RR)</option>
                        <option value="COURSED_RUBBLE">Coursed Rubble (CR)</option>
                        <option value="LATERITE">Laterite Stone</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Mortar Ratio</label>
                      <input value={inputs.mortarRatio || '1:6'} onChange={(e) => setInp('mortarRatio', e.target.value)} className="w-full rounded border px-2 py-1.5" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Wastage %</label>
                      <input type="number" step="0.5" value={inputs.wastagePercent ?? 5} onChange={(e) => setInp('wastagePercent', Number(e.target.value))} className="w-full rounded border px-2 py-1.5" />
                    </div>
                  </div>
                )}

                {/* RCC WORK */}
                {selectedType === 'RCC' && (
                  <div className="grid gap-3 sm:grid-cols-4">
                    <div>
                      <label className="mb-1 block font-semibold">Length</label>
                      <input type="number" step="any" value={inputs.length ?? 20} onChange={(e) => setInp('length', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Width</label>
                      <input type="number" step="any" value={inputs.width ?? 12} onChange={(e) => setInp('width', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Depth / Thickness</label>
                      <input type="number" step="any" value={inputs.depth ?? 0.75} onChange={(e) => setInp('depth', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Unit</label>
                      <select value={inputs.unit || 'FEET'} onChange={(e) => setInp('unit', e.target.value)} className="w-full rounded border px-2 py-1.5">
                        {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Concrete Grade</label>
                      <select value={inputs.concreteGrade || 'M20'} onChange={(e) => setInp('concreteGrade', e.target.value)} className="w-full rounded border px-2 py-1.5">
                        <option value="M15">M15</option>
                        <option value="M20">M20</option>
                        <option value="M25">M25</option>
                        <option value="M30">M30</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Steel kg / CuM</label>
                      <input type="number" value={inputs.steelKgPerCuM ?? 90} onChange={(e) => setInp('steelKgPerCuM', Number(e.target.value))} className="w-full rounded border px-2 py-1.5" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Wastage %</label>
                      <input type="number" step="0.5" value={inputs.wastagePercent ?? 3} onChange={(e) => setInp('wastagePercent', Number(e.target.value))} className="w-full rounded border px-2 py-1.5" />
                    </div>
                  </div>
                )}

                {/* BEAM */}
                {selectedType === 'BEAM' && (
                  <div className="grid gap-3 sm:grid-cols-5">
                    <div>
                      <label className="mb-1 block font-semibold">Span Length</label>
                      <input type="number" step="any" value={inputs.spanLength ?? 16} onChange={(e) => setInp('spanLength', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Width (in)</label>
                      <input type="number" step="any" value={inputs.beamWidthIn ?? 9} onChange={(e) => setInp('beamWidthIn', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Depth (in)</label>
                      <input type="number" step="any" value={inputs.beamDepthIn ?? 18} onChange={(e) => setInp('beamDepthIn', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Unit</label>
                      <select value={inputs.unit || 'FEET'} onChange={(e) => setInp('unit', e.target.value)} className="w-full rounded border px-2 py-1.5">
                        {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">No. of Beams</label>
                      <input type="number" min="1" value={inputs.beamCount ?? 4} onChange={(e) => setInp('beamCount', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Main Bars (Qty / Dia mm)</label>
                      <div className="flex gap-1">
                        <input type="number" value={inputs.mainBarsCount ?? 4} onChange={(e) => setInp('mainBarsCount', Number(e.target.value))} className="w-1/2 rounded border px-2 py-1" />
                        <input type="number" value={inputs.mainBarDiameterMm ?? 16} onChange={(e) => setInp('mainBarDiameterMm', Number(e.target.value))} className="w-1/2 rounded border px-2 py-1" />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Stirrup Dia / Spacing mm</label>
                      <div className="flex gap-1">
                        <input type="number" value={inputs.stirrupDiameterMm ?? 8} onChange={(e) => setInp('stirrupDiameterMm', Number(e.target.value))} className="w-1/2 rounded border px-2 py-1" />
                        <input type="number" value={inputs.stirrupSpacingMm ?? 150} onChange={(e) => setInp('stirrupSpacingMm', Number(e.target.value))} className="w-1/2 rounded border px-2 py-1" />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Concrete Grade</label>
                      <select value={inputs.concreteGrade || 'M20'} onChange={(e) => setInp('concreteGrade', e.target.value)} className="w-full rounded border px-2 py-1.5">
                        <option value="M20">M20</option>
                        <option value="M25">M25</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Wastage % / Steel %</label>
                      <div className="flex gap-1">
                        <input type="number" step="0.5" value={inputs.wastagePercent ?? 2} onChange={(e) => setInp('wastagePercent', Number(e.target.value))} className="w-1/2 rounded border px-2 py-1" />
                        <input type="number" step="0.5" value={inputs.steelWastagePercent ?? 5} onChange={(e) => setInp('steelWastagePercent', Number(e.target.value))} className="w-1/2 rounded border px-2 py-1" />
                      </div>
                    </div>
                  </div>
                )}

                {/* COLUMN */}
                {selectedType === 'COLUMN' && (
                  <div className="grid gap-3 sm:grid-cols-5">
                    <div>
                      <label className="mb-1 block font-semibold">Column Height</label>
                      <input type="number" step="any" value={inputs.columnHeight ?? 10.5} onChange={(e) => setInp('columnHeight', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Width (in)</label>
                      <input type="number" step="any" value={inputs.columnWidthIn ?? 9} onChange={(e) => setInp('columnWidthIn', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Depth (in)</label>
                      <input type="number" step="any" value={inputs.columnDepthIn ?? 15} onChange={(e) => setInp('columnDepthIn', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Unit</label>
                      <select value={inputs.unit || 'FEET'} onChange={(e) => setInp('unit', e.target.value)} className="w-full rounded border px-2 py-1.5">
                        {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">No. of Columns</label>
                      <input type="number" min="1" value={inputs.columnCount ?? 6} onChange={(e) => setInp('columnCount', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Main Bars (Qty / Dia mm)</label>
                      <div className="flex gap-1">
                        <input type="number" value={inputs.mainBarsCount ?? 6} onChange={(e) => setInp('mainBarsCount', Number(e.target.value))} className="w-1/2 rounded border px-2 py-1" />
                        <input type="number" value={inputs.mainBarDiameterMm ?? 16} onChange={(e) => setInp('mainBarDiameterMm', Number(e.target.value))} className="w-1/2 rounded border px-2 py-1" />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Tie Dia / Spacing mm</label>
                      <div className="flex gap-1">
                        <input type="number" value={inputs.tieDiameterMm ?? 8} onChange={(e) => setInp('tieDiameterMm', Number(e.target.value))} className="w-1/2 rounded border px-2 py-1" />
                        <input type="number" value={inputs.tieSpacingMm ?? 150} onChange={(e) => setInp('tieSpacingMm', Number(e.target.value))} className="w-1/2 rounded border px-2 py-1" />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Concrete Grade</label>
                      <select value={inputs.concreteGrade || 'M20'} onChange={(e) => setInp('concreteGrade', e.target.value)} className="w-full rounded border px-2 py-1.5">
                        <option value="M20">M20</option>
                        <option value="M25">M25</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Wastage % / Steel %</label>
                      <div className="flex gap-1">
                        <input type="number" step="0.5" value={inputs.wastagePercent ?? 2} onChange={(e) => setInp('wastagePercent', Number(e.target.value))} className="w-1/2 rounded border px-2 py-1" />
                        <input type="number" step="0.5" value={inputs.steelWastagePercent ?? 5} onChange={(e) => setInp('steelWastagePercent', Number(e.target.value))} className="w-1/2 rounded border px-2 py-1" />
                      </div>
                    </div>
                  </div>
                )}

                {/* TILE */}
                {selectedType === 'TILE' && (
                  <div className="grid gap-3 sm:grid-cols-6">
                    <div>
                      <label className="mb-1 block font-semibold">Area Length</label>
                      <input type="number" step="any" value={inputs.length ?? 25} onChange={(e) => setInp('length', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Area Width</label>
                      <input type="number" step="any" value={inputs.width ?? 18} onChange={(e) => setInp('width', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Tile L × W (ft)</label>
                      <div className="flex gap-1">
                        <input type="number" step="any" value={inputs.tileLength ?? 2} onChange={(e) => setInp('tileLength', Number(e.target.value))} className="w-1/2 rounded border px-2 py-1" />
                        <input type="number" step="any" value={inputs.tileWidth ?? 2} onChange={(e) => setInp('tileWidth', Number(e.target.value))} className="w-1/2 rounded border px-2 py-1" />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Adhesive Bed (mm)</label>
                      <input type="number" value={inputs.adhesiveBedMm ?? 4} onChange={(e) => setInp('adhesiveBedMm', Number(e.target.value))} className="w-full rounded border px-2 py-1.5" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Joint Width (mm)</label>
                      <input type="number" value={inputs.tileJointMm ?? 2} onChange={(e) => setInp('tileJointMm', Number(e.target.value))} className="w-full rounded border px-2 py-1.5" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Wastage %</label>
                      <input type="number" step="0.5" value={inputs.wastagePercent ?? 8} onChange={(e) => setInp('wastagePercent', Number(e.target.value))} className="w-full rounded border px-2 py-1.5" />
                    </div>
                  </div>
                )}

                {/* PLUMBING */}
                {selectedType === 'PLUMBING' && (
                  <div className="grid gap-3 sm:grid-cols-5">
                    <div>
                      <label className="mb-1 block font-semibold">Bathrooms</label>
                      <input type="number" min="1" value={inputs.bathroomCount ?? 2} onChange={(e) => setInp('bathroomCount', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Kitchens</label>
                      <input type="number" min="0" value={inputs.kitchenCount ?? 1} onChange={(e) => setInp('kitchenCount', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Floors</label>
                      <input type="number" min="1" value={inputs.floors ?? 1} onChange={(e) => setInp('floors', Number(e.target.value))} className="w-full rounded border px-2 py-1.5" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Pipe Run / Area (m)</label>
                      <input type="number" value={inputs.pipeRunPerWetAreaM ?? 18} onChange={(e) => setInp('pipeRunPerWetAreaM', Number(e.target.value))} className="w-full rounded border px-2 py-1.5" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Wastage %</label>
                      <input type="number" step="0.5" value={inputs.wastagePercent ?? 5} onChange={(e) => setInp('wastagePercent', Number(e.target.value))} className="w-full rounded border px-2 py-1.5" />
                    </div>
                  </div>
                )}

                {/* ELECTRICAL */}
                {selectedType === 'ELECTRICAL' && (
                  <div className="grid gap-3 sm:grid-cols-6">
                    <div>
                      <label className="mb-1 block font-semibold">Built-up Area (sq.ft)</label>
                      <input type="number" value={inputs.builtUpAreaSqFt ?? 1000} onChange={(e) => setInp('builtUpAreaSqFt', Number(e.target.value))} className="w-full rounded border px-2 py-1.5 font-bold" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Light Points</label>
                      <input type="number" value={inputs.lightPoints ?? 18} onChange={(e) => setInp('lightPoints', Number(e.target.value))} className="w-full rounded border px-2 py-1.5" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Power / AC Points</label>
                      <input type="number" value={inputs.powerPoints ?? 9} onChange={(e) => setInp('powerPoints', Number(e.target.value))} className="w-full rounded border px-2 py-1.5" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Light Wire (m/pt)</label>
                      <input type="number" value={inputs.wirePerLightPointM ?? 12} onChange={(e) => setInp('wirePerLightPointM', Number(e.target.value))} className="w-full rounded border px-2 py-1.5" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Power Wire (m/pt)</label>
                      <input type="number" value={inputs.wirePerPowerPointM ?? 16} onChange={(e) => setInp('wirePerPowerPointM', Number(e.target.value))} className="w-full rounded border px-2 py-1.5" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Wastage %</label>
                      <input type="number" step="0.5" value={inputs.wastagePercent ?? 5} onChange={(e) => setInp('wastagePercent', Number(e.target.value))} className="w-full rounded border px-2 py-1.5" />
                    </div>
                  </div>
                )}

                {/* Warnings (e.g. Staircase NBC Code or Slab Preliminary Disclaimer) */}
                {liveOutput.warnings.length > 0 && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
                    {liveOutput.warnings.map((w, i) => (
                      <div key={i} className="flex items-center gap-1.5 font-semibold">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" /> {w}
                      </div>
                    ))}
                  </div>
                )}

                {/* Calculated Output Metrics Strip */}
                <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
                  {Object.entries(liveOutput.summary).map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                      <div className="text-[10px] font-bold uppercase text-slate-500">
                        {k.replace(/([A-Z])/g, ' $1')}
                      </div>
                      <div className="text-sm font-extrabold text-slate-900">{String(v)}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* ============================================================= */}
              {/* REQUIRED MATERIALS TABLE + RATE LINKING + WASTAGE             */}
              {/* ============================================================= */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs overflow-x-auto">
                <h3 className="text-sm font-bold text-slate-900">{t.materialsTitle}</h3>
                <table className="w-full text-left">
                  <thead className="border-b border-slate-200 uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-2">Material &amp; Spec</th>
                      <th className="py-2 pr-2">Link Material Master Rate</th>
                      <th className="py-2 pr-2 text-right">Base Qty</th>
                      <th className="py-2 pr-2 text-right">Wastage %</th>
                      <th className="py-2 pr-2 text-right">Wastage Qty</th>
                      <th className="py-2 pr-2 text-right">Final Qty</th>
                      <th className="py-2 pr-2 text-right">Rate (₹)</th>
                      <th className="py-2 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {liveOutput.materials.map((m) => (
                      <tr key={m.key}>
                        <td className="py-2 pr-2">
                          <div className="font-bold text-slate-900">{m.itemName}</div>
                          <div className="text-[10px] text-slate-500">{m.description}</div>
                        </td>
                        <td className="py-2 pr-2">
                          <select
                            value={materialIdLinks[m.key] || ''}
                            onChange={(e) => {
                              const matId = e.target.value || null;
                              setMaterialIdLinks((prev) => ({ ...prev, [m.key]: matId }));
                              if (matId) {
                                const fetchedRate = lookupMaterialRate(matId);
                                if (fetchedRate > 0) {
                                  setRatesOverride((prev) => ({ ...prev, [m.key]: fetchedRate }));
                                }
                              }
                            }}
                            className="max-w-[200px] rounded border border-slate-300 px-2 py-1 text-[11px]"
                          >
                            <option value="">Manual / Unlinked</option>
                            {(meta?.materials || []).map((mat: any) => (
                              <option key={mat.id} value={mat.id}>
                                {mat.sku} — {mat.name} ({formatINR(lookupMaterialRate(mat.id))}/{mat.uom})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 pr-2 text-right font-medium">{m.baseQuantity} {m.unit}</td>
                        <td className="py-2 pr-2 text-right">
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            value={wastagesOverride[m.key] ?? m.wastagePercent}
                            onChange={(e) =>
                              setWastagesOverride((prev) => ({ ...prev, [m.key]: Number(e.target.value) }))
                            }
                            className="w-16 rounded border border-slate-300 px-1.5 py-1 text-right font-semibold"
                          />
                        </td>
                        <td className="py-2 pr-2 text-right text-amber-800">{m.wastageQuantity} {m.unit}</td>
                        <td className="py-2 pr-2 text-right font-extrabold text-slate-950">
                          {m.finalQuantity} {m.unit}
                        </td>
                        <td className="py-2 pr-2 text-right">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={ratesOverride[m.key] ?? m.rate}
                            onChange={(e) =>
                              setRatesOverride((prev) => ({ ...prev, [m.key]: Number(e.target.value) }))
                            }
                            className="w-24 rounded border border-slate-300 px-2 py-1 text-right font-bold"
                          />
                        </td>
                        <td className="py-2 text-right font-extrabold text-slate-900">
                          {formatINR(m.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* ============================================================= */}
              {/* LABOUR COST CALCULATOR + GRAND SUMMARY + ASSUMPTIONS          */}
              {/* ============================================================= */}
              <div className="grid gap-5 lg:grid-cols-3 text-xs">
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-2 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <Users className="h-4 w-4 text-emerald-600" /> {t.labourTitle}
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setLabourLines((prev) => [
                          ...prev,
                          { trade: 'Mason', workers: 1, dailyWage: 900, days: 1, overtimeHours: 0, overtimeRate: 0 },
                        ])
                      }
                      className="rounded-lg bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      {t.addLabour}
                    </button>
                  </div>
                  {labourLines.map((l, idx) => (
                    <div key={idx} className="grid gap-2 sm:grid-cols-6 items-center rounded border border-slate-200 p-2">
                      <select
                        value={l.trade}
                        onChange={(e) => {
                          const tr = e.target.value;
                          const matched = (meta?.labourTrades || []).find((x: any) => x.trade === tr);
                          const n = [...labourLines];
                          n[idx] = { ...l, trade: tr, dailyWage: matched ? Number(matched.avgDailyWage) : l.dailyWage };
                          setLabourLines(n);
                        }}
                        className="rounded border border-slate-300 px-2 py-1 font-semibold"
                      >
                        {Array.from(new Set([...TRADES, ...(meta?.labourTrades || []).map((x: any) => x.trade)])).map((tr) => (
                          <option key={tr} value={tr}>{tr}</option>
                        ))}
                      </select>
                      <div>
                        <span className="block text-[9px] text-slate-500">Workers</span>
                        <input
                          type="number"
                          min="0"
                          value={l.workers}
                          onChange={(e) => {
                            const n = [...labourLines];
                            n[idx] = { ...l, workers: Number(e.target.value) };
                            setLabourLines(n);
                          }}
                          className="w-full rounded border px-2 py-1"
                        />
                      </div>
                      <div>
                        <span className="block text-[9px] text-slate-500">Daily Wage ₹</span>
                        <input
                          type="number"
                          min="0"
                          value={l.dailyWage}
                          onChange={(e) => {
                            const n = [...labourLines];
                            n[idx] = { ...l, dailyWage: Number(e.target.value) };
                            setLabourLines(n);
                          }}
                          className="w-full rounded border px-2 py-1"
                        />
                      </div>
                      <div>
                        <span className="block text-[9px] text-slate-500">Days</span>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={l.days}
                          onChange={(e) => {
                            const n = [...labourLines];
                            n[idx] = { ...l, days: Number(e.target.value) };
                            setLabourLines(n);
                          }}
                          className="w-full rounded border px-2 py-1"
                        />
                      </div>
                      <div className="text-right font-bold text-slate-900">
                        {formatINR(l.workers * l.dailyWage * l.days + (l.overtimeHours || 0) * (l.overtimeRate || 0))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setLabourLines((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-red-600 justify-self-end"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}

                  <div className="border-t pt-2">
                    <div className="font-bold text-slate-700 mb-1">{t.assumptionsTitle}</div>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-500">
                      {liveOutput.assumptions.map((a, idx) => (
                        <li key={idx}>{a}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Grand Totals Box */}
                <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 shadow-sm space-y-2.5">
                  <h3 className="text-sm font-bold text-slate-900">Estimate Cost Summary</h3>
                  <div className="flex justify-between">
                    <span>{t.materialCost}:</span>
                    <strong>{formatINR(liveOutput.totalMaterialCost)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>{t.labourCost}:</span>
                    <strong>{formatINR(liveOutput.totalLabourCost)}</strong>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Labour Cost / Unit:</span>
                    <span>{formatINR(liveOutput.labourPerUnit)}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600">Other Cost ₹</label>
                      <input type="number" min="0" value={otherCost} onChange={(e) => setOtherCost(e.target.value)} className="w-full rounded border bg-white px-2 py-1" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600">GST %</label>
                      <input type="number" min="0" value={gstPercent} onChange={(e) => setGstPercent(e.target.value)} className="w-full rounded border bg-white px-2 py-1" />
                    </div>
                  </div>
                  <div className="flex justify-between">
                    <span>GST ({liveOutput.gstPercent}%):</span>
                    <strong>{formatINR(liveOutput.gstAmount)}</strong>
                  </div>
                  <div className="flex justify-between border-t border-amber-300 pt-2 text-base font-extrabold text-slate-950">
                    <span>{t.grandTotal}:</span>
                    <span>{formatINR(liveOutput.grandTotal)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: SAVED CALCULATIONS + MULTI-CALC BOQ GENERATOR + VERSION HISTORY */}
      {/* ===================================================================== */}
      {tab === 'SAVED' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Project-Wise Saved Calculations ({savedCalcs.length})
              </h2>
              <p className="text-slate-500">
                Select multiple saved calculations to combine them into a single deduplicated Project BOQ.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={boqTitle}
                onChange={(e) => setBoqTitle(e.target.value)}
                placeholder="BOQ Title..."
                className="rounded-lg border border-slate-300 px-3 py-1.5"
              />
              <button
                type="button"
                disabled={selectedCalcIdsForBoq.length === 0 || busy}
                onClick={() => handleCreateBoq(selectedCalcIdsForBoq)}
                className="rounded-lg bg-slate-950 px-3.5 py-2 font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                Combine Selected ({selectedCalcIdsForBoq.length}) into BOQ →
              </button>
              <button
                type="button"
                disabled={selectedCalcIdsForBoq.length === 0 || busy}
                onClick={async () => {
                  for (const cid of selectedCalcIdsForBoq) {
                    await handleAddCalcToEstimate(cid, targetEstimateId);
                  }
                }}
                className="rounded-lg bg-amber-500 px-3.5 py-2 font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                Add Selected to Estimate →
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-2">Select</th>
                  <th className="py-2 pr-3">Ref # / Type</th>
                  <th className="py-2 pr-3">Title &amp; Location</th>
                  <th className="py-2 pr-3">Project / Site</th>
                  <th className="py-2 pr-3 text-right">Ver / Status</th>
                  <th className="py-2 pr-3 text-right">Grand Total</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {savedCalcs.map((c) => {
                  const checked = selectedCalcIdsForBoq.includes(c.id);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedCalcIdsForBoq((prev) =>
                              prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id],
                            )
                          }
                        />
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-mono font-bold text-slate-900">{c.calcNumber}</div>
                        <div className="text-[10px] text-amber-800 font-semibold">{c.calculatorType}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-slate-900">{c.title}</div>
                        <div className="text-[10px] text-slate-500">
                          {[c.buildingName, c.floorName, c.roomName, c.wallReference].filter(Boolean).join(' • ') || '—'}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div>{c.project ? `${c.project.code} — ${c.project.name}` : '—'}</div>
                        <div className="text-[10px] text-slate-500">{c.site ? `${c.site.code} — ${c.site.name}` : 'No Site'}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-right">
                        <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${c.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                          V{c.versionNumber} • {c.status}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-extrabold">{formatINR(c.grandTotal)}</td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex flex-wrap gap-1 justify-end">
                          <button type="button" onClick={() => loadSavedCalcIntoEditor(c.id)} className="rounded border px-2 py-1 font-semibold hover:bg-slate-100">Edit</button>
                          <button
                            type="button"
                            onClick={async () => {
                              const full = await apiFetch(`/calculator/calculations/${c.id}`);
                              setVersionModalCalc(full);
                            }}
                            className="rounded border px-2 py-1 font-semibold hover:bg-slate-100"
                          >
                            Versions ({c._count?.versions || c.versionNumber})
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/calculator/calculations/${c.id}/duplicate`, { method: 'POST' });
                              setMsg(`Duplicated ${c.calcNumber}.`);
                              await loadAll();
                            }}
                            className="rounded border px-2 py-1 font-semibold hover:bg-slate-100"
                          >
                            <Copy className="inline h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadAuthedPdf(`/calculator/calculations/${c.id}/pdf`, `${c.calcNumber}.pdf`)}
                            className="rounded border px-2 py-1 font-semibold hover:bg-slate-100"
                          >
                            PDF
                          </button>
                          {c.status === 'DRAFT' && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (!window.confirm(`Delete calculation ${c.calcNumber}?`)) return;
                                await apiFetch(`/calculator/calculations/${c.id}`, { method: 'DELETE' });
                                await loadAll();
                              }}
                              className="rounded border border-red-200 px-2 py-1 text-red-700 hover:bg-red-50"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Version History Modal */}
      {versionModalCalc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between border-b pb-2">
              <strong className="text-sm">{versionModalCalc.calcNumber} — Version History</strong>
              <button type="button" onClick={() => setVersionModalCalc(null)} className="rounded border px-2 py-1">Close</button>
            </div>
            {(versionModalCalc.versions || []).map((v: any) => (
              <div key={v.id} className="rounded border border-slate-200 p-3 flex justify-between items-center">
                <div>
                  <div className="font-bold">Version {v.versionNumber} — {v.changeNote || 'Saved'}</div>
                  <div className="text-slate-500">{v.createdAt?.slice(0, 10)} • Material: {formatINR(v.totalMaterialCost)} • Labour: {formatINR(v.totalLabourCost)}</div>
                </div>
                <div className="font-extrabold text-sm">{formatINR(v.grandTotal)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: BOQ GENERATOR + LIVE INVENTORY CHECK + PR & QUOTATION          */}
      {/* ===================================================================== */}
      {tab === 'BOQ' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <label className="font-bold text-slate-700">Select BOQ:</label>
              <select
                value={activeBoq?.id || ''}
                onChange={async (e) => {
                  const id = e.target.value;
                  if (!id) return;
                  const b = await apiFetch(`/calculator/boqs/${id}`);
                  setActiveBoq(b);
                  setBoqStockCheck(null);
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold"
              >
                {boqs.length === 0 && <option value="">No BOQs yet — select calculations in Saved tab</option>}
                {boqs.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.boqNumber} — {b.title} ({formatINR(b.grandTotal)})
                  </option>
                ))}
              </select>
            </div>
            {activeBoq && (
              <div className="flex flex-wrap items-center gap-2">
                {activeBoq.status !== 'APPROVED' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/calculator/boqs/${activeBoq.id}/approve`, { method: 'POST' });
                      const b = await apiFetch<any>(`/calculator/boqs/${activeBoq.id}`);
                      setActiveBoq(b);
                      setMsg(`BOQ ${b.boqNumber} approved.`);
                      await loadAll();
                    }}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white"
                  >
                    Approve BOQ
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCheckStock(activeBoq.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 font-bold text-white"
                >
                  <PackageCheck className="h-3.5 w-3.5" /> {t.checkStock}
                </button>
                <button
                  type="button"
                  onClick={() => downloadAuthedPdf(`/calculator/boqs/${activeBoq.id}/pdf`, `${activeBoq.boqNumber}.pdf`)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold"
                >
                  <Download className="h-3.5 w-3.5" /> BOQ PDF
                </button>
              </div>
            )}
          </div>

          {activeBoq && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap justify-between gap-3 border-b pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {activeBoq.boqNumber} — {activeBoq.title}
                  </h3>
                  <div className="text-slate-500">
                    Status: <strong>{activeBoq.status}</strong> • Grand Total (incl. {activeBoq.gstRate}% GST):{' '}
                    <strong className="text-slate-950">{formatINR(activeBoq.grandTotal)}</strong>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={quoteCustId}
                    onChange={(e) => setQuoteCustId(e.target.value)}
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  >
                    <option value="">Customer for Quotation...</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleCreateQuoteFromBoq(activeBoq.id)}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-amber-400"
                  >
                    {t.convertQuote}
                  </button>
                </div>
              </div>

              <table className="w-full text-left">
                <thead className="border-b border-slate-200 uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Floor / Section</th>
                    <th className="py-2 pr-3">Item &amp; Description</th>
                    <th className="py-2 pr-3">Unit</th>
                    <th className="py-2 pr-3 text-right">Quantity</th>
                    <th className="py-2 pr-3 text-right">Material ₹</th>
                    <th className="py-2 pr-3 text-right">Labour ₹</th>
                    <th className="py-2 pr-3 text-right">Total Rate</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(activeBoq.items || []).map((it: any) => (
                    <tr key={it.id}>
                      <td className="py-2 pr-3 text-[11px] text-slate-500">
                        <div>{it.floorName || 'General'}</div>
                        <div>{it.sectionName || it.category}</div>
                      </td>
                      <td className="py-2 pr-3">
                        <div className="font-bold text-slate-900">{it.itemName}</div>
                        <div className="text-[10px] text-slate-500">{it.description}</div>
                      </td>
                      <td className="py-2 pr-3">{it.unit}</td>
                      <td className="py-2 pr-3 text-right font-bold">{it.quantity}</td>
                      <td className="py-2 pr-3 text-right">{formatINR(it.materialRate || 0)}</td>
                      <td className="py-2 pr-3 text-right">{formatINR(it.labourRate || 0)}</td>
                      <td className="py-2 pr-3 text-right font-semibold">{formatINR(it.rate)}</td>
                      <td className="py-2 text-right font-bold">{formatINR(it.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {boqStockCheck && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong className="text-sm text-indigo-950">
                        Live Inventory Comparison (Read-Only — Stock Not Deducted)
                      </strong>
                      <div className="text-slate-600">
                        Estimated Purchase Cost for Shortage: <strong>{formatINR(boqStockCheck.totalShortageValue)}</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCreatePrFromBoq(activeBoq.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-3 py-2 font-bold text-white"
                    >
                      <ShoppingCart className="h-3.5 w-3.5" /> {t.createPr}
                    </button>
                  </div>
                  <table className="w-full text-left bg-white rounded-lg overflow-hidden">
                    <thead className="border-b uppercase text-slate-500 bg-slate-50">
                      <tr>
                        <th className="p-2">Material</th>
                        <th className="p-2 text-right">Required Qty</th>
                        <th className="p-2 text-right">Available Site Stock</th>
                        <th className="p-2 text-right">Required Purchase (Shortage)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(boqStockCheck.lines || []).map((l: any, idx: number) => (
                        <tr key={idx}>
                          <td className="p-2 font-bold">{l.itemName} ({l.unit})</td>
                          <td className="p-2 text-right">{l.requiredQty}</td>
                          <td className="p-2 text-right text-emerald-700 font-semibold">{l.availableStock}</td>
                          <td className="p-2 text-right font-extrabold text-amber-800">{l.shortageQty}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: CONSTRUCTION ESTIMATION BUILDER & EXCEL IMPORT (Shireen Manzil)*/}
      {/* ===================================================================== */}
      {tab === 'ESTIMATES' && (
        <div className="space-y-4 text-xs">
          {/* Top Create / Excel Upload Card */}
          <div className="grid gap-4 lg:grid-cols-2 print:hidden">
            {/* Manual Construction Estimate Form */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Create New Construction Estimate</h3>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCreateBlankEstimate}
                  className="rounded-lg bg-slate-950 px-3 py-1.5 font-bold text-white hover:bg-slate-800"
                >
                  + Create Estimate
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold">Estimate Title *</label>
                  <input value={newEstTitle} onChange={(e) => setNewEstTitle(e.target.value)} className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-semibold" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Estimate Type</label>
                  <select value={newEstType} onChange={(e) => setNewEstType(e.target.value)} className="w-full rounded border border-slate-300 px-2 py-1.5">
                    <option value="NEW_CONSTRUCTION">New Construction</option>
                    <option value="RESIDENTIAL_BUILDING">Residential Building</option>
                    <option value="COMMERCIAL_BUILDING">Commercial Building</option>
                    <option value="RENOVATION">Renovation</option>
                    <option value="HANDYMAN">Handyman Services</option>
                    <option value="REPAIR_MAINTENANCE">Repair &amp; Maintenance</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Client / Customer</label>
                  <select value={newEstCustId} onChange={(e) => setNewEstCustId(e.target.value)} className="w-full rounded border border-slate-300 px-2 py-1.5">
                    <option value="">Manual Client Name Below</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Client Name (Optional)</label>
                  <input value={newEstClientName} onChange={(e) => setNewEstClientName(e.target.value)} placeholder="e.g. Shireen Manzil" className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Building Type / Floors / GST%</label>
                  <div className="flex gap-1">
                    <input value={newEstBldgType} onChange={(e) => setNewEstBldgType(e.target.value)} placeholder="G+1" className="w-1/2 rounded border px-2 py-1.5" />
                    <input type="number" min="1" value={newEstFloors} onChange={(e) => setNewEstFloors(e.target.value)} className="w-1/4 rounded border px-2 py-1.5" title="Floors" />
                    <input type="number" min="0" value={newEstGst} onChange={(e) => setNewEstGst(e.target.value)} className="w-1/4 rounded border px-2 py-1.5" title="GST %" />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold">Site Address</label>
                  <input value={newEstSiteAddr} onChange={(e) => setNewEstSiteAddr(e.target.value)} placeholder="Plot / Site Address" className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
                </div>
              </div>
            </div>

            {/* Excel Import Card (Shireen Manzil Format) */}
            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <Upload className="h-4 w-4 text-amber-700" /> Import Excel Estimation (.xlsx / .xls / .csv)
                </h3>
                {excelPreview && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleConfirmExcelImport}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700"
                  >
                    Confirm &amp; Import ({excelPreview.items?.length || 0} Rows)
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-600">
                Maps <strong>SL.NO. | NAME OF WORK | QTY. | UNIT | RATE | AMOUNT</strong>, extracts KSRB codes, Ground/First Floor splits, and 7% percentage rows without altering imported values.
              </p>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => handleExcelFileChange(e.target.files?.[0] || null)}
                className="block w-full rounded border border-slate-300 bg-white p-2 text-xs font-semibold"
              />

              {excelPreview && (
                <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      Preview: {excelPreview.detectedTitle} ({excelPreview.summary?.workItems} work rows, {excelPreview.summary?.percentageItems} % rows)
                    </span>
                    <span className="font-extrabold text-emerald-700">
                      Detected Total: {formatINR(excelPreview.summary?.detectedExcelGrandTotal || 0)}
                    </span>
                  </div>

                  {/* Column Mapping Override */}
                  <div className="grid grid-cols-6 gap-1 text-[10px]">
                    {(
                      [
                        ['slNoCol', 'SL Col'],
                        ['nameCol', 'Work Col'],
                        ['qtyCol', 'Qty Col'],
                        ['unitCol', 'Unit Col'],
                        ['rateCol', 'Rate Col'],
                        ['amountCol', 'Amt Col'],
                      ] as const
                    ).map(([k, lbl]) => (
                      <div key={k}>
                        <span className="text-slate-500">{lbl}</span>
                        <input
                          type="number"
                          min="0"
                          value={(excelMap as any)[k]}
                          onChange={(e) => setExcelMap((p) => ({ ...p, [k]: Number(e.target.value) }))}
                          className="w-full rounded border px-1 py-0.5 font-mono"
                        />
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleRePreviewExcel}
                    className="rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold hover:bg-slate-100"
                  >
                    Re-parse with Column Mapping
                  </button>

                  {excelPreview.warnings?.length > 0 && (
                    <div className="max-h-28 overflow-y-auto rounded border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-900 space-y-0.5">
                      <div className="font-bold">Import Validation Warnings ({excelPreview.warnings.length}):</div>
                      {excelPreview.warnings.map((w: any, wi: number) => (
                        <div key={wi}>• [{w.severity}] {w.message}</div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Saved Estimates Selector & Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm print:hidden">
            <div className="flex flex-wrap items-center gap-2">
              <label className="font-bold text-slate-700">Active Estimate:</label>
              <select
                value={activeEstimate?.id || ''}
                onChange={async (e) => {
                  const id = e.target.value;
                  if (!id) return;
                  const full = await apiFetch<any>(`/calculator/estimates/${id}`);
                  setActiveEstimate(full);
                  setTargetEstimateId(id);
                  setEstStockCheck(null);
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold"
              >
                {estimates.length === 0 && <option value="">No estimates created or imported yet</option>}
                {estimates.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.estimateNumber} — {e.title} ({formatINR(e.grandTotal)}) [{e.status}]
                  </option>
                ))}
              </select>
            </div>
            {activeEstimate && (
              <div className="flex flex-wrap items-center gap-2">
                {activeEstimate.status !== 'APPROVED' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      await apiFetch(`/calculator/estimates/${activeEstimate.id}/approve`, { method: 'POST' });
                      const full = await apiFetch<any>(`/calculator/estimates/${activeEstimate.id}`);
                      setActiveEstimate(full);
                      setMsg(`Approved ${full.estimateNumber}.`);
                      await loadAll();
                    }}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white"
                  >
                    Approve Estimate
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    const chk = await apiFetch<any>(
                      `/calculator/estimates/${activeEstimate.id}/inventory-check${siteId ? `?siteId=${siteId}` : ''}`,
                    );
                    setEstStockCheck(chk);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 font-bold text-white"
                >
                  <PackageCheck className="h-3.5 w-3.5" /> Check Stock
                </button>
                <button
                  type="button"
                  onClick={() => downloadAuthedPdf(`/calculator/estimates/${activeEstimate.id}/pdf`, `${activeEstimate.estimateNumber}.pdf`)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold"
                >
                  <Download className="h-3.5 w-3.5" /> Estimate PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold"
                >
                  <Printer className="h-3.5 w-3.5" /> Print
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const txt = encodeURIComponent(
                      `*${activeEstimate.estimateNumber}: ${activeEstimate.title}*\nClient: ${activeEstimate.customer?.name || activeEstimate.clientName || '-'}\nWork Subtotal: ${formatINR(activeEstimate.subtotal)}\nGrand Total: ${formatINR(activeEstimate.grandTotal)}`,
                    );
                    window.open(`https://wa.me/?text=${txt}`, '_blank', 'noopener,noreferrer');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800"
                >
                  <Share2 className="h-3.5 w-3.5" /> WhatsApp
                </button>
              </div>
            )}
          </div>

          {activeEstimate && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap justify-between gap-3 border-b pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {activeEstimate.estimateNumber} — {activeEstimate.title}
                  </h3>
                  <div className="text-slate-600">
                    Type: <strong>{activeEstimate.estimateType}</strong> • Client:{' '}
                    <strong>{activeEstimate.customer?.name || activeEstimate.clientName || 'Walk-in / Self'}</strong> • Status:{' '}
                    <span className="font-bold text-amber-800">{activeEstimate.status}</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-slate-500">Subtotal: {formatINR(activeEstimate.subtotal)} • % Additions: {formatINR(activeEstimate.percentageAdditions)}</div>
                  <div className="text-lg font-extrabold text-slate-950">Grand Total: {formatINR(activeEstimate.grandTotal)}</div>
                </div>
              </div>

              {/* Add Line Item / KSRB Reference Row (Only while Draft) */}
              {activeEstimate.status !== 'APPROVED' && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2 print:hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong>Add Work Item or KSRB Reference Row</strong>
                    <select
                      value=""
                      onChange={(e) => {
                        const ref = KSRB_REFERENCE_ITEMS.find((k) => k.ksrbCode === e.target.value);
                        if (ref) {
                          setAddRowKsrb(ref.ksrbCode);
                          setAddRowName(ref.nameOfWork);
                          setAddRowUnit(ref.unit);
                        }
                      }}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                    >
                      <option value="">Pick KSRB Reference Description (Rates entered manually)...</option>
                      {KSRB_REFERENCE_ITEMS.map((k) => (
                        <option key={k.ksrbCode} value={k.ksrbCode}>
                          {k.ksrbCode} — {k.nameOfWork.slice(0, 65)} ({k.unit})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-9 items-end">
                    <div>
                      <span className="block text-[10px] text-slate-500">Sl.No</span>
                      <input value={addRowSl} onChange={(e) => setAddRowSl(e.target.value)} placeholder="1.1" className="w-full rounded border bg-white px-2 py-1" />
                    </div>
                    <div className="sm:col-span-2">
                      <span className="block text-[10px] text-slate-500">Name of Work *</span>
                      <input value={addRowName} onChange={(e) => setAddRowName(e.target.value)} placeholder="Description..." className="w-full rounded border bg-white px-2 py-1 font-semibold" />
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">Work Category</span>
                      <select value={addRowCat} onChange={(e) => setAddRowCat(e.target.value)} className="w-full rounded border bg-white px-2 py-1">
                        {ESTIMATE_WORK_CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">Floor</span>
                      <select value={addRowFloor} onChange={(e) => setAddRowFloor(e.target.value)} className="w-full rounded border bg-white px-2 py-1">
                        <option value="Ground Floor">Ground Floor</option>
                        <option value="First Floor">First Floor</option>
                        <option value="Second Floor">Second Floor</option>
                        <option value="Terrace">Terrace</option>
                      </select>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">Qty / Unit</span>
                      <div className="flex gap-1">
                        <input type="number" step="any" value={addRowQty} onChange={(e) => setAddRowQty(e.target.value)} className="w-1/2 rounded border bg-white px-1.5 py-1" />
                        <select value={addRowUnit} onChange={(e) => setAddRowUnit(e.target.value)} className="w-1/2 rounded border bg-white px-1 py-1">
                          {ESTIMATION_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                        </select>
                      </div>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">Mat / Lab ₹</span>
                      <div className="flex gap-1">
                        <input type="number" step="0.01" value={addRowMatRate} onChange={(e) => setAddRowMatRate(e.target.value)} placeholder="Mat" className="w-1/2 rounded border bg-white px-1.5 py-1" />
                        <input type="number" step="0.01" value={addRowLabRate} onChange={(e) => setAddRowLabRate(e.target.value)} placeholder="Lab" className="w-1/2 rounded border bg-white px-1.5 py-1" />
                      </div>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">Equip / Other ₹</span>
                      <input type="number" step="0.01" value={addRowEqRate} onChange={(e) => setAddRowEqRate(e.target.value)} className="w-full rounded border bg-white px-2 py-1" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="flex items-center gap-1 text-[10px]">
                        <input type="checkbox" checked={addRowIsPct} onChange={(e) => setAddRowIsPct(e.target.checked)} />
                        <span>% Item ({addRowPctVal}%)</span>
                      </label>
                      <button
                        type="button"
                        disabled={busy || !addRowName.trim()}
                        onClick={async () => {
                          const matR = Number(addRowMatRate || 0);
                          const labR = Number(addRowLabRate || 0);
                          const eqR = Number(addRowEqRate || 0);
                          const nextItems = [
                            ...(activeEstimate.items || []),
                            {
                              slNo: addRowSl || String((activeEstimate.items?.length || 0) + 1),
                              ksrbCode: addRowKsrb || null,
                              workCategory: addRowCat,
                              floorName: addRowFloor,
                              nameOfWork: addRowName.trim(),
                              fullDescription: addRowName.trim(),
                              quantity: Number(addRowQty || 0),
                              unit: addRowIsPct ? 'L.S' : addRowUnit,
                              materialRate: matR,
                              labourRate: labR,
                              equipmentRate: eqR,
                              rate: matR + labR + eqR,
                              isPercentageItem: addRowIsPct,
                              percentageValue: addRowIsPct ? Number(addRowPctVal || 7) : 0,
                            },
                          ];
                          const updated = await apiFetch<any>(`/calculator/estimates/${activeEstimate.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ items: nextItems }),
                          });
                          setActiveEstimate(updated);
                          setAddRowName('');
                          setAddRowSl('');
                          setAddRowKsrb('');
                          await loadAll();
                        }}
                        className="rounded bg-slate-950 px-2.5 py-1.5 font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        + Add Line
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Search, Category/Floor Filters, Sort & Grouping Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 print:hidden">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2 top-1.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      value={estSearch}
                      onChange={(e) => setEstSearch(e.target.value)}
                      placeholder="Search Sl No., description, KSRB..."
                      className="w-56 rounded border border-slate-300 bg-white pl-7 pr-2 py-1 text-xs"
                    />
                  </div>
                  <select value={estFilterCat} onChange={(e) => setEstFilterCat(e.target.value)} className="rounded border border-slate-300 bg-white px-2 py-1 text-xs">
                    <option value="ALL">All Categories</option>
                    {ESTIMATE_WORK_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <select value={estFilterFloor} onChange={(e) => setEstFilterFloor(e.target.value)} className="rounded border border-slate-300 bg-white px-2 py-1 text-xs">
                    <option value="ALL">All Floors</option>
                    {Array.from(new Set((activeEstimate.items || []).map((x: any) => x.floorName || 'General'))).map((fl: any) => (
                      <option key={fl} value={fl}>{fl}</option>
                    ))}
                  </select>
                  <select value={estSort} onChange={(e) => setEstSort(e.target.value as any)} className="rounded border border-slate-300 bg-white px-2 py-1 text-xs">
                    <option value="ORDER">Sort: Original Order</option>
                    <option value="SL">Sort: SL No.</option>
                    <option value="AMT_DESC">Sort: Amount High → Low</option>
                    <option value="AMT_ASC">Sort: Amount Low → High</option>
                    <option value="QTY_DESC">Sort: Quantity High → Low</option>
                  </select>
                  <select value={estGroupBy} onChange={(e) => setEstGroupBy(e.target.value as any)} className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold">
                    <option value="NONE">View: Flat Table</option>
                    <option value="CATEGORY">Group by Category</option>
                    <option value="FLOOR">Group by Floor</option>
                  </select>
                </div>
                {estGroupBy !== 'NONE' && (
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCollapsedEstGroups({})}
                      className="rounded border bg-white px-2 py-1 text-[11px] font-semibold hover:bg-slate-100"
                    >
                      Expand All
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next: Record<string, boolean> = {};
                        estimateGroups.forEach((g) => {
                          next[g.key] = true;
                        });
                        setCollapsedEstGroups(next);
                      }}
                      className="rounded border bg-white px-2 py-1 text-[11px] font-semibold hover:bg-slate-100"
                    >
                      Collapse All
                    </button>
                  </div>
                )}
              </div>

              <div className="text-[11px] text-amber-800 font-medium print:hidden">
                Click any work item row below to open its full Work Item Detail Page (edit description, dimensions, material/labour/equipment rates, GST, duplicate or delete).
              </div>

              {/* Estimate Items Table (SL NO. | NAME OF WORK / KSRB / FLOOR | QTY. | UNIT | RATE (₹) | AMOUNT (₹)) */}
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="border-b border-slate-200 uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-2">SL NO.</th>
                      <th className="py-2 pr-3">NAME OF WORK / KSRB / FLOOR</th>
                      <th className="py-2 pr-3 text-right">QTY.</th>
                      <th className="py-2 pr-3">UNIT</th>
                      <th className="py-2 pr-3 text-right">RATE (₹)</th>
                      <th className="py-2 text-right">AMOUNT (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {estimateGroups.map((grp) => {
                      const isCollapsed = estGroupBy !== 'NONE' && Boolean(collapsedEstGroups[grp.key]);
                      const grpTotal = grp.items.reduce((s, x) => s + Number(x.amount || 0), 0);
                      return (
                        <React.Fragment key={grp.key}>
                          {estGroupBy !== 'NONE' && (
                            <tr
                              onClick={() =>
                                setCollapsedEstGroups((p) => ({ ...p, [grp.key]: !p[grp.key] }))
                              }
                              className="cursor-pointer bg-slate-900 text-white font-bold hover:bg-slate-800"
                            >
                              <td colSpan={5} className="px-2 py-2">
                                <span className="inline-flex items-center gap-1.5">
                                  {isCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                                  {grp.label} ({grp.items.length} items)
                                </span>
                              </td>
                              <td className="px-2 py-2 text-right text-amber-300">{formatINR(grpTotal)}</td>
                            </tr>
                          )}
                          {!isCollapsed &&
                            grp.items.map((it: any) => (
                              <tr
                                key={it.id}
                                onClick={() => setSelectedEstItemId(it.id)}
                                title="Click to open Work Item Details"
                                className={`cursor-pointer transition hover:bg-amber-50/80 ${
                                  selectedEstItemId === it.id
                                    ? 'bg-amber-100/80'
                                    : it.isSectionHeader
                                      ? 'bg-slate-100 font-bold'
                                      : it.isPercentageItem
                                        ? 'bg-amber-50/50 font-semibold'
                                        : ''
                                }`}
                              >
                                <td className="py-2.5 pr-2 font-mono font-bold text-slate-800">
                                  <span className="inline-flex items-center gap-1">
                                    <Eye className="h-3 w-3 text-slate-400 print:hidden" />
                                    {it.slNo || '-'}
                                  </span>
                                </td>
                                <td className="py-2.5 pr-3">
                                  <div className="font-medium text-slate-950">{it.nameOfWork}</div>
                                  <div className="text-[10px] text-slate-500">
                                    {[it.workCategory, it.ksrbCode, it.floorName].filter(Boolean).join(' • ')}
                                  </div>
                                </td>
                                <td className="py-2.5 pr-3 text-right font-semibold">
                                  {Number(it.quantity) > 0 ? it.quantity : '-'}
                                </td>
                                <td className="py-2.5 pr-3">{it.unit}</td>
                                <td className="py-2.5 pr-3 text-right">
                                  {Number(it.rate) > 0 ? formatINR(it.rate) : '-'}
                                </td>
                                <td className="py-2.5 text-right font-extrabold text-slate-950">
                                  {formatINR(it.amount)}
                                </td>
                              </tr>
                            ))}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {selectedEstItem && (
                <EstimateWorkItemDrawer
                  estimate={activeEstimate}
                  item={selectedEstItem}
                  itemsList={estimateItemsFiltered.length ? estimateItemsFiltered : activeEstimate.items || []}
                  busy={busy}
                  onClose={() => setSelectedEstItemId(null)}
                  onSelectItem={(next) => setSelectedEstItemId(next.id)}
                  onSaveItem={handleSaveEstimateItem}
                  onDuplicateItem={handleDuplicateEstimateItem}
                  onDeleteItem={handleDeleteEstimateItem}
                />
              )}

              {estStockCheck && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong className="text-sm text-indigo-950">Estimate Material Shortage Check (Stock Not Deducted)</strong>
                      <div className="text-slate-600">Estimated Purchase Cost: <strong>{formatINR(estStockCheck.totalShortageValue)}</strong></div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const pr = await apiFetch<any>(`/calculator/estimates/${activeEstimate.id}/create-pr`, {
                          method: 'POST',
                          body: JSON.stringify({
                            projectId: projectId || activeEstimate.projectId || undefined,
                            siteId: siteId || activeEstimate.siteId || undefined,
                            onlyShortage: true,
                          }),
                        });
                        setMsg(`Created Purchase Requisition ${pr.prNumber} from Estimate.`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-3 py-2 font-bold text-white"
                    >
                      <ShoppingCart className="h-3.5 w-3.5" /> Create PR for Shortage
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 5: 13 CALCULATOR & ESTIMATION REPORTS                             */}
      {/* ===================================================================== */}
      {tab === 'REPORTS' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm print:hidden">
            <div className="flex flex-wrap items-center gap-2">
              <label className="font-bold text-slate-700">Select Report (13 Reports):</label>
              <select
                value={reportType}
                onChange={(e) => {
                  setReportType(e.target.value);
                  loadReport(e.target.value);
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold"
              >
                <option value="MATERIAL_QUANTITY">1. Material Quantity Report</option>
                <option value="WALL_WISE">2. Wall-wise Material Report</option>
                <option value="FLOOR_WISE_BOQ">3. Floor-wise BOQ Report</option>
                <option value="PROJECT_MATERIAL_ESTIMATE">4. Project Material Estimate</option>
                <option value="CEMENT_REQUIREMENT">5. Cement Requirement Report</option>
                <option value="SAND_REQUIREMENT">6. Sand Requirement Report</option>
                <option value="MASONRY_REQUIREMENT">7. Block / Brick / Stone Requirement Report</option>
                <option value="STEEL_REQUIREMENT">8. Steel Requirement Report</option>
                <option value="LABOUR_COST">9. Labour Cost Report</option>
                <option value="MATERIAL_COST">10. Material Cost Report</option>
                <option value="ESTIMATED_VS_ACTUAL">11. Estimated vs Actual Cost Report</option>
                <option value="MATERIAL_SHORTAGE">12. Material Shortage Report</option>
                <option value="COMPLETE_PROJECT_ESTIMATE">13. Complete Project Estimate Report</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => loadReport(reportType)} className="rounded-lg bg-slate-950 px-3 py-1.5 font-bold text-white">
                Refresh Report
              </button>
              <button type="button" onClick={exportReportCsv} className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 font-semibold">
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" /> Export CSV
              </button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 font-semibold">
                <Printer className="h-3.5 w-3.5" /> Print
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <strong className="text-sm text-slate-900">{reportType.replace(/_/g, ' ')} REPORT</strong>
              <span className="font-extrabold text-slate-950">Total Cost: {formatINR(reportData?.totalCost || 0)}</span>
            </div>
            {(!reportData?.rows || reportData.rows.length === 0) ? (
              <div className="py-6 text-center text-slate-500">No records matched the current Project/Site filters.</div>
            ) : (
              <table className="w-full text-left">
                <thead className="border-b border-slate-200 uppercase text-slate-500">
                  <tr>
                    {Object.keys(reportData.rows[0]).map((col) => (
                      <th key={col} className="py-2 pr-3">{col.replace(/([A-Z])/g, ' $1')}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportData.rows.map((row: any, rIdx: number) => (
                    <tr key={rIdx}>
                      {Object.entries(row).map(([k, v], cIdx) => (
                        <td key={cIdx} className="py-2 pr-3">
                          {typeof v === 'number' && /cost|amount|value|variance/i.test(k) ? formatINR(v) : String(v ?? '-')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 6: MATERIAL PRICE MANAGEMENT                                      */}
      {/* ===================================================================== */}
      {tab === 'RATES' && (
        <div className="space-y-4 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setErr(null);
              try {
                await apiFetch('/calculator/material-rates', {
                  method: 'PUT',
                  body: JSON.stringify({
                    materialId: rateMatId,
                    siteId: rateSiteId || undefined,
                    supplierId: rateSupId || undefined,
                    brand: rateBrand || undefined,
                    specification: rateSpec || undefined,
                    localPurchaseRate: Number(rateLocal || 0),
                    localMarketRate: Number(rateMarket || 0),
                    ratePerBag: Number(rateBag || 0),
                    ratePerKg: Number(rateKg || 0),
                    ratePerTonne: Number(rateTonne || 0),
                    ratePerCft: Number(rateCft || 0),
                    ratePerCum: Number(rateCum || 0),
                    ratePerSqft: Number(rateSqft || 0),
                    ratePerSqm: Number(rateSqm || 0),
                    ratePerPiece: Number(ratePiece || 0),
                    ratePerLitre: Number(rateLitre || 0),
                    gstRate: Number(rateGst || 18),
                  }),
                });
                setMsg('Saved material rate to Master Price Table.');
                await loadAll();
              } catch (er) {
                setErr(er instanceof Error ? er.message : 'Failed to save material rate');
              } finally {
                setBusy(false);
              }
            }}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-900">Maintain Material &amp; Site-Specific Rates (₹ INR)</h3>
            <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              <select value={rateMatId} onChange={(e) => setRateMatId(e.target.value)} className="rounded border px-2 py-1.5" required>
                {(meta?.materials || []).map((m: any) => (
                  <option key={m.id} value={m.id}>{m.sku} — {m.name} ({m.uom})</option>
                ))}
              </select>
              <select value={rateSiteId} onChange={(e) => setRateSiteId(e.target.value)} className="rounded border px-2 py-1.5">
                <option value="">All Sites (Company Default)</option>
                {(meta?.sites || []).map((s: any) => (
                  <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
                ))}
              </select>
              <select value={rateSupId} onChange={(e) => setRateSupId(e.target.value)} className="rounded border px-2 py-1.5">
                <option value="">Any Supplier</option>
                {(meta?.suppliers || []).map((sup: any) => (
                  <option key={sup.id} value={sup.id}>{sup.name}</option>
                ))}
              </select>
              <input value={rateBrand} onChange={(e) => setRateBrand(e.target.value)} placeholder="Brand" className="rounded border px-2 py-1.5" />
              <input value={rateSpec} onChange={(e) => setRateSpec(e.target.value)} placeholder="Specification / Grade" className="rounded border px-2 py-1.5" />
              <input type="number" step="0.01" required value={rateLocal} onChange={(e) => setRateLocal(e.target.value)} placeholder="Purchase Rate ₹ *" className="rounded border px-2 py-1.5 font-bold" />
              <input type="number" step="0.01" value={rateMarket} onChange={(e) => setRateMarket(e.target.value)} placeholder="Market Rate ₹" className="rounded border px-2 py-1.5" />
              <input type="number" step="0.01" value={rateGst} onChange={(e) => setRateGst(e.target.value)} placeholder="GST %" className="rounded border px-2 py-1.5" />
              <input type="number" step="0.01" value={rateBag} onChange={(e) => setRateBag(e.target.value)} placeholder="Per Bag ₹" className="rounded border px-2 py-1.5" />
              <input type="number" step="0.01" value={rateKg} onChange={(e) => setRateKg(e.target.value)} placeholder="Per KG ₹" className="rounded border px-2 py-1.5" />
              <input type="number" step="0.01" value={rateTonne} onChange={(e) => setRateTonne(e.target.value)} placeholder="Per Tonne ₹" className="rounded border px-2 py-1.5" />
              <input type="number" step="0.01" value={rateCft} onChange={(e) => setRateCft(e.target.value)} placeholder="Per CFT ₹" className="rounded border px-2 py-1.5" />
              <input type="number" step="0.01" value={rateCum} onChange={(e) => setRateCum(e.target.value)} placeholder="Per CuM ₹" className="rounded border px-2 py-1.5" />
              <input type="number" step="0.01" value={rateSqft} onChange={(e) => setRateSqft(e.target.value)} placeholder="Per SqFt ₹" className="rounded border px-2 py-1.5" />
              <input type="number" step="0.01" value={rateSqm} onChange={(e) => setRateSqm(e.target.value)} placeholder="Per SqM ₹" className="rounded border px-2 py-1.5" />
              <input type="number" step="0.01" value={ratePiece} onChange={(e) => setRatePiece(e.target.value)} placeholder="Per Piece ₹" className="rounded border px-2 py-1.5" />
              <input type="number" step="0.01" value={rateLitre} onChange={(e) => setRateLitre(e.target.value)} placeholder="Per Litre ₹" className="rounded border px-2 py-1.5" />
            </div>
            <button type="submit" disabled={busy} className="rounded-lg bg-slate-950 px-4 py-2 font-bold text-white">
              Save Material Rate
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
            <h4 className="mb-2 font-bold text-slate-900">Configured Material Rates</h4>
            <table className="w-full text-left">
              <thead className="border-b uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Material &amp; Spec</th>
                  <th className="py-2 pr-3">Brand / Supplier</th>
                  <th className="py-2 pr-3">Site</th>
                  <th className="py-2 pr-3 text-right">Purchase / Market</th>
                  <th className="py-2 pr-3 text-right">Bag / KG / Tonne</th>
                  <th className="py-2 pr-3 text-right">CFT / CuM</th>
                  <th className="py-2 text-right">SqFt / SqM / Pcs / Ltr</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(meta?.materialRates || []).map((r: any) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-3">
                      <div className="font-bold">{r.material?.name} ({r.material?.uom})</div>
                      {r.specification && <div className="text-[10px] text-slate-500">{r.specification}</div>}
                    </td>
                    <td className="py-2 pr-3">{r.brand || '—'} • {r.supplier?.name || 'Any'}</td>
                    <td className="py-2 pr-3">{r.site ? `${r.site.code} — ${r.site.name}` : 'All Sites'}</td>
                    <td className="py-2 pr-3 text-right font-extrabold">{formatINR(r.localPurchaseRate)} / {formatINR(r.localMarketRate || 0)}</td>
                    <td className="py-2 pr-3 text-right">{formatINR(r.ratePerBag)} / {formatINR(r.ratePerKg)} / {formatINR(r.ratePerTonne || 0)}</td>
                    <td className="py-2 pr-3 text-right">{formatINR(r.ratePerCft)} / {formatINR(r.ratePerCum)}</td>
                    <td className="py-2 text-right">{formatINR(r.ratePerSqft)} / {formatINR(r.ratePerSqm || 0)} / {formatINR(r.ratePerPiece)} / {formatINR(r.ratePerLitre || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
