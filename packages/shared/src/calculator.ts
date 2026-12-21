// Centralized Construction Material & BOQ Calculation Engine
// Supports exact unit conversion across FEET, INCH, METRE, MM and all 25 construction calculators.

export type CalcLengthUnit = 'FEET' | 'INCH' | 'METRE' | 'MM';

export type CalculatorType =
  | 'WALL'
  | 'BLOCKWORK'
  | 'BRICK'
  | 'STONE_MASONRY'
  | 'CONCRETE'
  | 'PCC'
  | 'RCC'
  | 'SLAB'
  | 'BEAM'
  | 'COLUMN'
  | 'FOUNDATION'
  | 'PLASTER'
  | 'FLOORING'
  | 'TILE'
  | 'PAINTING'
  | 'STEEL'
  | 'EXCAVATION'
  | 'STAIRCASE'
  | 'CEMENT_MORTAR'
  | 'WATERPROOFING'
  | 'ROOFING'
  | 'TILE_ADHESIVE'
  | 'PLUMBING'
  | 'ELECTRICAL'
  | 'CUSTOM';

export interface CalculatorCatalogMeta {
  type: CalculatorType;
  number: number;
  titleKey: string;
  defaultTitle: string;
  category: 'MASONRY' | 'STRUCTURAL' | 'FINISHES' | 'EARTHWORK' | 'MEP' | 'CUSTOM';
  defaultUnit: string;
}

export const CALCULATOR_CATALOG: CalculatorCatalogMeta[] = [
  { type: 'WALL', number: 1, titleKey: 'calc_wall', defaultTitle: 'Wall Calculator (Openings)', category: 'MASONRY', defaultUnit: 'SQFT' },
  { type: 'BLOCKWORK', number: 2, titleKey: 'calc_blockwork', defaultTitle: 'Blockwork Calculator', category: 'MASONRY', defaultUnit: 'NOS' },
  { type: 'BRICK', number: 3, titleKey: 'calc_brick', defaultTitle: 'Brickwork Calculator', category: 'MASONRY', defaultUnit: 'NOS' },
  { type: 'STONE_MASONRY', number: 4, titleKey: 'calc_stone_masonry', defaultTitle: 'Stone Masonry (Laterite / Rubble)', category: 'MASONRY', defaultUnit: 'CUM' },
  { type: 'CONCRETE', number: 5, titleKey: 'calc_concrete', defaultTitle: 'Concrete Calculator', category: 'STRUCTURAL', defaultUnit: 'CUM' },
  { type: 'PCC', number: 6, titleKey: 'calc_pcc', defaultTitle: 'PCC Calculator', category: 'STRUCTURAL', defaultUnit: 'CUM' },
  { type: 'RCC', number: 7, titleKey: 'calc_rcc', defaultTitle: 'RCC Calculator', category: 'STRUCTURAL', defaultUnit: 'CUM' },
  { type: 'SLAB', number: 8, titleKey: 'calc_slab', defaultTitle: 'Slab Calculator', category: 'STRUCTURAL', defaultUnit: 'CUM' },
  { type: 'BEAM', number: 9, titleKey: 'calc_beam', defaultTitle: 'Beam Calculator', category: 'STRUCTURAL', defaultUnit: 'CUM' },
  { type: 'COLUMN', number: 10, titleKey: 'calc_column', defaultTitle: 'Column Calculator', category: 'STRUCTURAL', defaultUnit: 'CUM' },
  { type: 'FOUNDATION', number: 11, titleKey: 'calc_foundation', defaultTitle: 'Foundation Calculator', category: 'STRUCTURAL', defaultUnit: 'CUM' },
  { type: 'PLASTER', number: 12, titleKey: 'calc_plaster', defaultTitle: 'Plaster Calculator', category: 'FINISHES', defaultUnit: 'SQFT' },
  { type: 'FLOORING', number: 13, titleKey: 'calc_flooring', defaultTitle: 'Flooring Calculator', category: 'FINISHES', defaultUnit: 'SQFT' },
  { type: 'TILE', number: 14, titleKey: 'calc_tile', defaultTitle: 'Tile Calculator (Floor & Wall)', category: 'FINISHES', defaultUnit: 'NOS' },
  { type: 'PAINTING', number: 15, titleKey: 'calc_painting', defaultTitle: 'Painting Calculator', category: 'FINISHES', defaultUnit: 'SQFT' },
  { type: 'STEEL', number: 16, titleKey: 'calc_steel', defaultTitle: 'Steel Calculator', category: 'STRUCTURAL', defaultUnit: 'KG' },
  { type: 'EXCAVATION', number: 17, titleKey: 'calc_excavation', defaultTitle: 'Excavation Calculator', category: 'EARTHWORK', defaultUnit: 'CUM' },
  { type: 'STAIRCASE', number: 18, titleKey: 'calc_staircase', defaultTitle: 'Staircase Calculator', category: 'STRUCTURAL', defaultUnit: 'CUM' },
  { type: 'CEMENT_MORTAR', number: 19, titleKey: 'calc_cement_mortar', defaultTitle: 'Cement Mortar Calculator', category: 'MASONRY', defaultUnit: 'CUM' },
  { type: 'WATERPROOFING', number: 20, titleKey: 'calc_waterproofing', defaultTitle: 'Waterproofing Calculator', category: 'FINISHES', defaultUnit: 'SQFT' },
  { type: 'ROOFING', number: 21, titleKey: 'calc_roofing', defaultTitle: 'Roofing Calculator', category: 'STRUCTURAL', defaultUnit: 'SQFT' },
  { type: 'TILE_ADHESIVE', number: 22, titleKey: 'calc_tile_adhesive', defaultTitle: 'Tile Adhesive Calculator', category: 'FINISHES', defaultUnit: 'BAG' },
  { type: 'PLUMBING', number: 23, titleKey: 'calc_plumbing', defaultTitle: 'Plumbing Material Calculator', category: 'MEP', defaultUnit: 'MTR' },
  { type: 'ELECTRICAL', number: 24, titleKey: 'calc_electrical', defaultTitle: 'Electrical Material Calculator', category: 'MEP', defaultUnit: 'MTR' },
  { type: 'CUSTOM', number: 25, titleKey: 'calc_custom', defaultTitle: 'Custom Material Calculator', category: 'CUSTOM', defaultUnit: 'NOS' },
];

export const ESTIMATION_UNITS = [
  'CMT',
  'SMT',
  'CFT',
  'SFT',
  'KG',
  'TON',
  'BAG',
  'NOS',
  'RFT',
  'L.S',
  'DAY',
  'HOUR',
  'LTR',
  'SET',
] as const;

export interface KsrbReferenceItem {
  ksrbCode: string;
  sectionName: string;
  nameOfWork: string;
  unit: string;
}

// Configurable KSRB work-item reference metadata (rates intentionally omitted; user supplies approved rates)
export const KSRB_REFERENCE_ITEMS: KsrbReferenceItem[] = [
  { ksrbCode: 'KSRB 2-1', sectionName: 'Earthwork', nameOfWork: 'Earth work excavation in ordinary soil including lift up to 1.5m and disposal within 50m lead.', unit: 'CMT' },
  { ksrbCode: 'KSRB 14.7-3', sectionName: 'PCC Work', nameOfWork: 'Providing and laying Cement Concrete P.C.C (1:4:8) using 40mm and down size granite including tamping and curing.', unit: 'CMT' },
  { ksrbCode: 'KSRB 4.2.2', sectionName: 'RCC & Structural', nameOfWork: 'Providing and laying Cement Concrete M20 (1:1.5:3) / 1:2:4 for footings, columns, beams, lintels, staircase & slab including steel reinforcement and shuttering.', unit: 'CMT' },
  { ksrbCode: 'KSRB 4-3.1', sectionName: 'RCC & Structural', nameOfWork: 'Providing and laying RCC Chajja / Sunshade concrete (1:1.5:3) finished smooth with formwork and steel.', unit: 'SMT' },
  { ksrbCode: 'KSRB 5-1', sectionName: 'Masonry', nameOfWork: 'Providing Laterite stone masonry in cement mortar (1:8) for foundation and superstructure walls including cost, conveyance & curing.', unit: 'CMT' },
  { ksrbCode: 'KSRB 5-4', sectionName: 'Masonry', nameOfWork: 'Providing Concrete Block / Brick masonry in cement mortar (1:6) for superstructure walls including scaffolding and curing.', unit: 'SMT' },
  { ksrbCode: 'KSRB 15-3.7', sectionName: 'Plastering', nameOfWork: 'Providing plastering in CM (1:3) / (1:4) for walls 12mm to 20mm thick including cost of materials, labour and curing.', unit: 'SMT' },
  { ksrbCode: 'KSRB 15-3.10', sectionName: 'Plastering', nameOfWork: 'Providing ceiling plastering in CM (1:3) 12mm thick including scaffolding, materials, labour and curing.', unit: 'SMT' },
  { ksrbCode: 'KSRB 14.1', sectionName: 'Flooring & Tiling', nameOfWork: 'Providing and laying vitrified / ceramic tile flooring on 1:3 cement mortar / adhesive including pointing and polishing.', unit: 'SMT' },
  { ksrbCode: 'KSRB 15.46.1', sectionName: 'Painting', nameOfWork: 'Distempering / Interior emulsion painting two coats including wall putty preparation, brushing and cleaning.', unit: 'SMT' },
  { ksrbCode: 'KSRB 15.49.10', sectionName: 'Painting', nameOfWork: 'White washing / Ceiling painting two coats over primer coat.', unit: 'SMT' },
  { ksrbCode: 'KSRB 9-11.2', sectionName: 'Joinery (Doors & Windows)', nameOfWork: 'Providing and fixing panelled timber doors & glazed windows with frames, shutters, 4mm glass and standard hardware fixtures.', unit: 'SMT' },
];

export const ESTIMATE_WORK_CATEGORIES = [
  'Earthwork Excavation',
  'PCC Work',
  'RCC Work',
  'Foundation',
  'Laterite Stone Masonry',
  'Brick and Block Masonry',
  'Plastering',
  'Flooring',
  'Tiling',
  'Painting',
  'Doors and Windows',
  'Electrical Work',
  'Plumbing Work',
  'Waterproofing',
  'Staircase',
  'Miscellaneous',
] as const;

export function inferWorkCategory(text: string): string {
  const s = String(text || '').toLowerCase();
  if (/excavat|earth\s*work|trench|backfill/.test(s)) return 'Earthwork Excavation';
  if (/p\.?c\.?c|plain\s*cement|1:4:8|1:5:10/.test(s)) return 'PCC Work';
  if (/r\.?c\.?c|beam|column|slab|lintel|chajja|rebar|steel|shutter/.test(s)) return 'RCC Work';
  if (/foundation|footing|substructure|plinth/.test(s)) return 'Foundation';
  if (/laterite|stone\s*masonry|rubble/.test(s)) return 'Laterite Stone Masonry';
  if (/brick|block|aac|masonry|wall/.test(s)) return 'Brick and Block Masonry';
  if (/plaster|pointing|cement\s*mortar/.test(s)) return 'Plastering';
  if (/tile|tiling|dado|ceramic|vitrified/.test(s)) return 'Tiling';
  if (/floor|granite|marble|screed/.test(s)) return 'Flooring';
  if (/paint|distemper|primer|putty|emulsion|white\s*wash/.test(s)) return 'Painting';
  if (/door|window|shutter|joinery|grill|ventilator|teak|wood/.test(s)) return 'Doors and Windows';
  if (/electr|wire|conduit|switch|mcb|lighting/.test(s)) return 'Electrical Work';
  if (/plumb|sanitar|pipe|cpvc|upvc|swr|water\s*supply|drain/.test(s)) return 'Plumbing Work';
  if (/waterproof|damp/.test(s)) return 'Waterproofing';
  if (/stair|riser|tread/.test(s)) return 'Staircase';
  return 'Miscellaneous';
}

export function roundQty(n: number, decimals = 3): number {
  const f = 10 ** decimals;
  return Math.round(((Number(n) || 0) + Number.EPSILON) * f) / f;
}

export function roundInr(n: number): number {
  return Math.round(((Number(n) || 0) + Number.EPSILON) * 100) / 100;
}

export function toMetres(val: number, unit: CalcLengthUnit = 'FEET'): number {
  const v = Number(val) || 0;
  switch (unit) {
    case 'FEET':
      return v * 0.3048;
    case 'INCH':
      return v * 0.0254;
    case 'MM':
      return v * 0.001;
    case 'METRE':
    default:
      return v;
  }
}

export function toFeet(val: number, unit: CalcLengthUnit = 'FEET'): number {
  const v = Number(val) || 0;
  switch (unit) {
    case 'FEET':
      return v;
    case 'INCH':
      return v / 12;
    case 'MM':
      return v / 304.8;
    case 'METRE':
    default:
      return v / 0.3048;
  }
}

export function toInches(val: number, unit: CalcLengthUnit = 'INCH'): number {
  const v = Number(val) || 0;
  switch (unit) {
    case 'INCH':
      return v;
    case 'FEET':
      return v * 12;
    case 'MM':
      return v / 25.4;
    case 'METRE':
    default:
      return v / 0.0254;
  }
}

export function cumToCft(cum: number): number {
  return cum * 35.3146667;
}

export function sqmToSqft(sqm: number): number {
  return sqm * 10.7639104;
}

export interface CalcOpeningInput {
  type: 'DOOR' | 'WINDOW' | 'VENTILATOR' | 'OTHER';
  width: number;
  widthUnit: CalcLengthUnit;
  height: number;
  heightUnit: CalcLengthUnit;
  quantity: number;
  remarks?: string;
}

export interface CalcMaterialLineResult {
  key: string;
  materialId?: string | null;
  itemName: string;
  description: string;
  unit: string;
  baseQuantity: number;
  wastagePercent: number;
  wastageQuantity: number;
  finalQuantity: number;
  rate: number;
  amount: number;
  gstPercent?: number;
}

export interface CalcLabourLineInput {
  trade: string;
  workers: number;
  dailyWage: number;
  days: number;
  hours?: number;
  overtimeHours?: number;
  overtimeRate?: number;
  productivityRateLabel?: string;
}

export interface CalcLabourLineResult extends CalcLabourLineInput {
  totalCost: number;
}

export interface CalcOutput {
  calculatorType: CalculatorType;
  formulaVersion: string;
  summary: Record<string, number | string | boolean | null>;
  openingsBreakdown?: Array<{
    type: string;
    label: string;
    singleAreaSqFt: number;
    quantity: number;
    totalAreaSqFt: number;
    totalAreaSqM: number;
    deducted: boolean;
    remarks?: string;
  }>;
  warnings: string[];
  assumptions: string[];
  materials: CalcMaterialLineResult[];
  labour: CalcLabourLineResult[];
  totalMaterialCost: number;
  totalLabourCost: number;
  otherCost: number;
  subtotal: number;
  gstPercent: number;
  gstAmount: number;
  grandTotal: number;
  labourPerUnit: number;
}

export interface CalcRateOverrides {
  rates?: Record<string, number>;
  materialIds?: Record<string, string | null>;
  wastages?: Record<string, number>;
  otherCost?: number;
  gstPercent?: number;
  labour?: CalcLabourLineInput[];
}

function buildMaterialLine(
  key: string,
  itemName: string,
  description: string,
  unit: string,
  baseQty: number,
  defaultWastagePct: number,
  defaultRate: number,
  overrides: CalcRateOverrides = {},
  roundUpWhole = false,
): CalcMaterialLineResult {
  const wastagePct =
    overrides.wastages && overrides.wastages[key] !== undefined
      ? Math.max(0, Number(overrides.wastages[key]))
      : Math.max(0, defaultWastagePct);

  const safeBase = Math.max(0, baseQty);
  const rawWastage = (safeBase * wastagePct) / 100;
  const rawFinal = safeBase + rawWastage;
  const finalQty = roundUpWhole ? Math.ceil(rawFinal - 1e-9) : roundQty(rawFinal, 3);
  const finalWastage = roundUpWhole ? roundQty(Math.max(0, finalQty - roundQty(safeBase, 3)), 3) : roundQty(rawWastage, 3);

  const rate =
    overrides.rates && overrides.rates[key] !== undefined
      ? Math.max(0, Number(overrides.rates[key]))
      : Math.max(0, defaultRate);

  const materialId = overrides.materialIds?.[key] || null;
  return {
    key,
    materialId,
    itemName,
    description,
    unit,
    baseQuantity: roundQty(safeBase, 3),
    wastagePercent: wastagePct,
    wastageQuantity: finalWastage,
    finalQuantity: finalQty,
    rate: roundInr(rate),
    amount: roundInr(finalQty * rate),
  };
}

function parseMixRatio(ratioStr: string, partsCount: 2 | 3): number[] {
  const nums = String(ratioStr || '')
    .split(':')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (nums.length >= partsCount) return nums.slice(0, partsCount);
  return partsCount === 2 ? [1, 6] : [1, 1.5, 3];
}

function cementSandFromDryMortar(dryVolCuM: number, ratioStr: string, bagVolCuM = 0.0347, cementKgPerBag = 50) {
  const [cPart, sPart] = parseMixRatio(ratioStr, 2);
  const sumParts = cPart + sPart;
  const cementCuM = (dryVolCuM * cPart) / sumParts;
  const sandCuM = (dryVolCuM * sPart) / sumParts;
  const cementBags = cementCuM / bagVolCuM;
  const cementKg = cementBags * cementKgPerBag;
  const sandCft = cumToCft(sandCuM);
  return { cementCuM, cementBags, cementKg, sandCuM, sandCft };
}

function computeOpenings(
  openings: CalcOpeningInput[] = [],
  minDeductSqFt = 0,
) {
  let totalAllSqFt = 0;
  let totalDeductedSqFt = 0;
  const breakdown = openings.map((o) => {
    const qty = Math.max(0, Number(o.quantity) || 0);
    const wFt = toFeet(o.width, o.widthUnit || 'FEET');
    const hFt = toFeet(o.height, o.heightUnit || 'FEET');
    const singleSqFt = roundQty(wFt * hFt, 4);
    const totalSqFt = roundQty(singleSqFt * qty, 4);
    const totalSqM = roundQty(totalSqFt / 10.7639104, 4);
    const deducted = singleSqFt >= minDeductSqFt;
    totalAllSqFt += totalSqFt;
    if (deducted) totalDeductedSqFt += totalSqFt;
    return {
      type: o.type,
      label: `${o.type} (${o.width} ${o.widthUnit} × ${o.height} ${o.heightUnit})`,
      singleAreaSqFt: roundQty(singleSqFt, 2),
      quantity: qty,
      totalAreaSqFt: roundQty(totalSqFt, 2),
      totalAreaSqM: roundQty(totalSqM, 3),
      deducted,
      remarks: o.remarks,
    };
  });

  return {
    totalAllSqFt: roundQty(totalAllSqFt, 2),
    totalDeductedSqFt: roundQty(totalDeductedSqFt, 2),
    totalDeductedSqM: roundQty(totalDeductedSqFt / 10.7639104, 3),
    breakdown,
  };
}

export function runConstructionCalculator(
  calculatorType: CalculatorType,
  inputs: Record<string, any> = {},
  overrides: CalcRateOverrides = {},
): CalcOutput {
  const assumptions: string[] = [];
  const warnings: string[] = [];
  const materials: CalcMaterialLineResult[] = [];
  let summary: Record<string, any> = {};
  let openingsBreakdown: CalcOutput['openingsBreakdown'];
  let primaryTotalUnits = 1;

  const cementBagVol = Number(inputs.cementBagVolCuM || 0.0347);

  switch (calculatorType) {
    case 'WALL': {
      const lenUnit: CalcLengthUnit = inputs.lengthUnit || inputs.unit || 'FEET';
      const htUnit: CalcLengthUnit = inputs.heightUnit || inputs.unit || 'FEET';
      const thkUnit: CalcLengthUnit = inputs.thicknessUnit || 'INCH';
      const lenFt = toFeet(Number(inputs.wallLength || 0), lenUnit);
      const htFt = toFeet(Number(inputs.wallHeight || 0), htUnit);
      const thkFt = toFeet(Number(inputs.wallThickness || 0), thkUnit);
      const lenM = toMetres(Number(inputs.wallLength || 0), lenUnit);
      const htM = toMetres(Number(inputs.wallHeight || 0), htUnit);
      const thkM = toMetres(Number(inputs.wallThickness || 0), thkUnit);

      const grossSqFt = roundQty(lenFt * htFt, 2);
      const grossSqM = roundQty(lenM * htM, 3);
      const minDeduct = Number(inputs.minOpeningDeductSqFt || 0);
      const ops = computeOpenings(inputs.openings || [], minDeduct);
      openingsBreakdown = ops.breakdown;

      const netSqFt = roundQty(Math.max(0, grossSqFt - ops.totalDeductedSqFt), 2);
      const netSqM = roundQty(netSqFt / 10.7639104, 3);
      const netVolCuM = roundQty(netSqM * thkM, 3);
      const netVolCft = roundQty(netSqFt * thkFt, 2);
      primaryTotalUnits = netSqFt;

      const wallType = inputs.wallType || 'BLOCK'; // BRICK | BLOCK | STONE | CUSTOM
      const ratio = inputs.mortarRatio || '1:6';
      const jointMm = Number(inputs.jointThicknessMm ?? 10);
      const jointM = jointMm / 1000;
      const defaultUnitWaste = Number(inputs.wastagePercent ?? 5);
      const dryFactor = Number(inputs.dryMortarFactor || 1.33);

      summary = {
        grossWallAreaSqFt: grossSqFt,
        grossWallAreaSqM: grossSqM,
        totalOpeningsSqFt: ops.totalDeductedSqFt,
        totalOpeningsAllSqFt: ops.totalAllSqFt,
        netWallAreaSqFt: netSqFt,
        netWallAreaSqM: netSqM,
        wallThicknessInches: roundQty(thkFt * 12, 2),
        netWallVolumeCuM: netVolCuM,
        netWallVolumeCft: netVolCft,
      };

      assumptions.push(
        `Wall ${lenFt.toFixed(2)} ft × ${htFt.toFixed(2)} ft = ${grossSqFt} sq.ft gross`,
        minDeduct > 0
          ? `Openings smaller than ${minDeduct} sq.ft are NOT deducted per configured measurement rule`
          : `All openings deducted (total deducted: ${ops.totalDeductedSqFt} sq.ft)`,
        `Mortar mix 1:${parseMixRatio(ratio, 2)[1]} with ${jointMm}mm joint and dry factor ${dryFactor}`,
      );

      if (wallType === 'BRICK') {
        const unitDimUnit: CalcLengthUnit = inputs.unitDimUnit || 'INCH';
        const bLenM = toMetres(Number(inputs.masonryLength || 9), unitDimUnit);
        const bWidM = toMetres(Number(inputs.masonryWidth || 4.5), unitDimUnit);
        const bHtM = toMetres(Number(inputs.masonryHeight || 3), unitDimUnit);
        const effVolWithJoint = (bLenM + jointM) * (bWidM + jointM) * (bHtM + jointM);
        const baseBricks = effVolWithJoint > 0 ? netVolCuM / effVolWithJoint : 0;
        const brickSolidVol = Math.ceil(baseBricks) * (bLenM * bWidM * bHtM);
        const wetMortar = Math.max(0, netVolCuM - brickSolidVol);
        const dryMortar = wetMortar * dryFactor;
        const mix = cementSandFromDryMortar(dryMortar, ratio, cementBagVol);
        summary.wetMortarCuM = roundQty(wetMortar, 3);
        summary.dryMortarCuM = roundQty(dryMortar, 3);
        materials.push(
          buildMaterialLine('bricks', 'Clay / Fly-Ash Bricks', `${wallType} Masonry Units`, 'NOS', baseBricks, defaultUnitWaste, 0, overrides, true),
          buildMaterialLine('cement', 'OPC/PPC Cement', `Mortar ${ratio} (50kg Bag)`, 'BAG', mix.cementBags, Number(inputs.cementWastagePercent ?? 2), 0, overrides),
          buildMaterialLine('sand', 'River / M-Sand', `Mortar ${ratio} Fine Aggregate`, 'CFT', mix.sandCft, Number(inputs.sandWastagePercent ?? 5), 0, overrides),
        );
      } else if (wallType === 'STONE') {
        const wetMortar = netVolCuM * Number(inputs.stoneMortarShare ?? 0.30);
        const dryMortar = wetMortar * dryFactor;
        const mix = cementSandFromDryMortar(dryMortar, ratio, cementBagVol);
        materials.push(
          buildMaterialLine('stone', 'Rubble / Dressed Stone', `Stone Masonry (${netVolCft} CFT)`, 'CFT', netVolCft, defaultUnitWaste, 0, overrides),
          buildMaterialLine('cement', 'OPC/PPC Cement', `Mortar ${ratio} (50kg Bag)`, 'BAG', mix.cementBags, 2, 0, overrides),
          buildMaterialLine('sand', 'M-Sand / River Sand', `Mortar ${ratio}`, 'CFT', mix.sandCft, 5, 0, overrides),
        );
      } else {
        // BLOCK or CUSTOM
        const unitDimUnit: CalcLengthUnit = inputs.unitDimUnit || 'INCH';
        const blkLenM = toMetres(Number(inputs.masonryLength || 9), unitDimUnit);
        const blkHtM = toMetres(Number(inputs.masonryHeight || 7), unitDimUnit);
        const effFaceSqM = (blkLenM + jointM) * (blkHtM + jointM);
        const baseBlocks = effFaceSqM > 0 ? netSqM / effFaceSqM : 0;
        const grossBlocks = Math.ceil(baseBlocks);
        const blkPhysicalVol = blkLenM * blkHtM * thkM;
        const voidPct = Number(inputs.voidPercent || 0);
        const wetMortar = Math.max(0, netVolCuM - grossBlocks * blkPhysicalVol * (1 - voidPct / 100));
        const dryMortar = wetMortar * dryFactor;
        const mix = cementSandFromDryMortar(dryMortar, ratio, cementBagVol);
        summary.wetMortarCuM = roundQty(wetMortar, 3);
        summary.dryMortarCuM = roundQty(dryMortar, 3);
        materials.push(
          buildMaterialLine('blocks', `${wallType === 'CUSTOM' ? 'Custom' : 'Masonry'} Blocks`, `Face ${(blkLenM * 1000).toFixed(0)}×${(blkHtM * 1000).toFixed(0)}mm`, 'NOS', baseBlocks, defaultUnitWaste, 0, overrides, true),
          buildMaterialLine('cement', 'OPC/PPC Cement', `Mortar ${ratio} (50kg Bag)`, 'BAG', mix.cementBags, Number(inputs.cementWastagePercent ?? 2), 0, overrides),
          buildMaterialLine('sand', 'River / M-Sand', `Mortar ${ratio} Fine Aggregate`, 'CFT', mix.sandCft, Number(inputs.sandWastagePercent ?? 5), 0, overrides),
        );
      }
      break;
    }

    case 'BLOCKWORK': {
      const blkUnit: CalcLengthUnit = inputs.blockUnit || 'INCH';
      const wallThkUnit: CalcLengthUnit = inputs.wallThicknessUnit || 'INCH';
      const jointUnit: CalcLengthUnit = inputs.jointUnit || 'MM';
      const areaUnit: 'SQFT' | 'SQM' = inputs.areaUnit || 'SQFT';

      const blkLenM = toMetres(Number(inputs.blockLength || 9), blkUnit);
      const blkHtM = toMetres(Number(inputs.blockHeight || 7), blkUnit);
      const blkDepthM = toMetres(Number(inputs.blockThickness || inputs.wallThickness || 6), blkUnit);
      const wallThkM = toMetres(Number(inputs.wallThickness || inputs.blockThickness || 6), wallThkUnit);
      const jointM = toMetres(Number(inputs.mortarJoint || 10), jointUnit);

      // Compute Net Wall Area either directly or from Length × Height - Openings
      let grossAreaSqFt = 0;
      let totalOpeningsSqFt = 0;
      let netAreaSqFt = Number(inputs.netWallArea || 0);
      if (Number(inputs.wallLength) > 0 && Number(inputs.wallHeight) > 0) {
        const wUnit = inputs.wallUnit || inputs.unit || 'FEET';
        const lenFt = toFeet(Number(inputs.wallLength), wUnit);
        const htFt = toFeet(Number(inputs.wallHeight), wUnit);
        grossAreaSqFt = roundQty(lenFt * htFt, 2);
        const ops = computeOpenings(inputs.openings || [], Number(inputs.minOpeningDeductSqFt || 0));
        openingsBreakdown = ops.breakdown;
        totalOpeningsSqFt = ops.totalDeductedSqFt;
        netAreaSqFt = Math.max(0, grossAreaSqFt - totalOpeningsSqFt);
      } else {
        if (areaUnit === 'SQM') {
          netAreaSqFt = sqmToSqft(netAreaSqFt);
        }
        grossAreaSqFt = roundQty(netAreaSqFt, 2);
      }

      const netAreaSqM = netAreaSqFt / 10.7639104;
      const effHtM = blkHtM + jointM;
      const effLenM = blkLenM + jointM;
      const blockFaceAreaSqM = effHtM * effLenM;
      const blockFaceAreaSqFt = sqmToSqft(blockFaceAreaSqM);

      const baseBlocksExact = blockFaceAreaSqM > 0 ? netAreaSqM / blockFaceAreaSqM : 0;
      const blockWastePct = Number(inputs.wastagePercent ?? 5);
      const blockLine = buildMaterialLine(
        'blocks',
        `${inputs.blockType || 'SOLID_CONCRETE'} Block`,
        `${inputs.blockLength || 9}×${inputs.blockHeight || 7}×${inputs.blockThickness || 6} ${blkUnit}`,
        'NOS',
        baseBlocksExact,
        blockWastePct,
        0,
        overrides,
        true,
      );

      // Joint-volume mortar calculation: bed joint + vertical perpend joint minus block physical solid volume
      const voidPct = Math.min(80, Math.max(0, Number(inputs.voidPercent ?? (inputs.blockType === 'HOLLOW_CONCRETE' ? 35 : 0))));
      const grossBlocksWhole = Math.ceil(baseBlocksExact);
      const wallVolCuM = netAreaSqM * wallThkM;
      const blockPhysicalVolCuM = blkLenM * blkHtM * blkDepthM;
      const jointOnlyVol = grossBlocksWhole * ((effLenM * effHtM - blkLenM * blkHtM) * wallThkM);
      const rawMortarVol = Math.max(jointOnlyVol, wallVolCuM - grossBlocksWhole * blockPhysicalVolCuM * (1 - voidPct / 100));
      // For solid blocks use actual joint volume + bed depth variance; cap sensibly <= 45% wall volume unless hollow fill specified
      const wetMortarCuM = roundQty(
        voidPct > 0
          ? Math.max(jointOnlyVol, wallVolCuM - grossBlocksWhole * blockPhysicalVolCuM) + (inputs.fillHollowCores ? grossBlocksWhole * blockPhysicalVolCuM * (voidPct / 100) : 0)
          : Math.max(jointOnlyVol, wallVolCuM - grossBlocksWhole * blockPhysicalVolCuM),
        4,
      );

      const dryFactor = Number(inputs.dryMortarFactor || 1.33);
      const dryMortarCuM = roundQty(wetMortarCuM * dryFactor, 4);
      const ratio = inputs.mortarRatio || '1:6';
      const mix = cementSandFromDryMortar(dryMortarCuM, ratio, cementBagVol);
      primaryTotalUnits = roundQty(netAreaSqFt, 2);

      materials.push(
        blockLine,
        buildMaterialLine('cement', 'OPC/PPC Cement', `Joint Mortar ${ratio} (50kg Bag)`, 'BAG', mix.cementBags, Number(inputs.cementWastagePercent ?? 2), 0, overrides),
        buildMaterialLine('sand', 'River / M-Sand', `Joint Mortar ${ratio}`, 'CFT', mix.sandCft, Number(inputs.sandWastagePercent ?? 5), 0, overrides),
      );

      summary = {
        grossWallAreaSqFt: roundQty(grossAreaSqFt, 2),
        totalOpeningsSqFt: roundQty(totalOpeningsSqFt, 2),
        netWallAreaSqFt: roundQty(netAreaSqFt, 2),
        netWallAreaSqM: roundQty(netAreaSqM, 3),
        effectiveBlockHeightIn: roundQty(toInches(effHtM, 'METRE'), 3),
        effectiveBlockLengthIn: roundQty(toInches(effLenM, 'METRE'), 3),
        blockFaceAreaSqFt: roundQty(blockFaceAreaSqFt, 4),
        grossBlockQuantity: Math.ceil(baseBlocksExact),
        wastageBlocks: Math.ceil(blockLine.wastageQuantity),
        totalBlocksRequired: blockLine.finalQuantity,
        wetMortarVolumeCuM: roundQty(wetMortarCuM, 3),
        dryMortarVolumeCuM: roundQty(dryMortarCuM, 3),
        cementBags: roundQty(mix.cementBags, 2),
        sandCft: roundQty(mix.sandCft, 2),
      };

      assumptions.push(
        `Effective Block Size = (${inputs.blockLength || 9} + ${(toInches(jointM, 'METRE')).toFixed(2)}") × (${inputs.blockHeight || 7} + ${(toInches(jointM, 'METRE')).toFixed(2)}")`,
        `Blocks = Net Wall Area (${roundQty(netAreaSqFt, 2)} sq.ft) ÷ Face Area (${roundQty(blockFaceAreaSqFt, 4)} sq.ft), rounded up with ${blockWastePct}% wastage`,
        `Mortar calculated strictly from masonry bed/head joints (not full wall volume)${voidPct > 0 ? `; hollow block void = ${voidPct}%` : ''}`,
      );
      break;
    }

    case 'BRICK': {
      const lenFt = toFeet(Number(inputs.wallLength || 0), inputs.wallUnit || inputs.unit || 'FEET');
      const htFt = toFeet(Number(inputs.wallHeight || 0), inputs.wallUnit || inputs.unit || 'FEET');
      const thkIn = toInches(Number(inputs.wallThickness || (inputs.thicknessPreset === 'ONE_BRICK' ? 9 : 4.5)), inputs.thicknessUnit || 'INCH');
      const thkM = toMetres(thkIn, 'INCH');

      const grossSqFt = roundQty(lenFt * htFt, 2);
      const ops = computeOpenings(inputs.openings || [], Number(inputs.minOpeningDeductSqFt || 0));
      openingsBreakdown = ops.breakdown;
      const netSqFt = Math.max(0, grossSqFt - ops.totalDeductedSqFt);
      const netSqM = netSqFt / 10.7639104;
      const wallVolCuM = netSqM * thkM;

      const brickUnit: CalcLengthUnit = inputs.brickUnit || 'INCH';
      const bLenM = toMetres(Number(inputs.brickLength || 9), brickUnit);
      const bWidM = toMetres(Number(inputs.brickWidth || 4.5), brickUnit);
      const bHtM = toMetres(Number(inputs.brickHeight || 3), brickUnit);
      const jointM = toMetres(Number(inputs.mortarJoint || 10), inputs.jointUnit || 'MM');

      const volBrickWithJoint = (bLenM + jointM) * (bWidM + jointM) * (bHtM + jointM);
      const baseBricks = volBrickWithJoint > 0 ? wallVolCuM / volBrickWithJoint : 0;
      const actualBrickSolidVol = Math.ceil(baseBricks) * (bLenM * bWidM * bHtM);
      const wetMortar = Math.max(wallVolCuM * 0.18, wallVolCuM - actualBrickSolidVol);
      const dryMortar = wetMortar * Number(inputs.dryMortarFactor || 1.33);
      const ratio = inputs.mortarRatio || '1:5';
      const mix = cementSandFromDryMortar(dryMortar, ratio, cementBagVol);
      primaryTotalUnits = roundQty(netSqFt, 2);

      const brickLine = buildMaterialLine('bricks', 'Red Clay / Fly-Ash Bricks', `${roundQty(thkIn, 1)}" wall`, 'NOS', baseBricks, Number(inputs.wastagePercent ?? 5), 0, overrides, true);
      materials.push(
        brickLine,
        buildMaterialLine('cement', 'OPC/PPC Cement', `Mortar ${ratio} (50kg Bag)`, 'BAG', mix.cementBags, Number(inputs.cementWastagePercent ?? 2), 0, overrides),
        buildMaterialLine('sand', 'River / M-Sand', `Mortar ${ratio}`, 'CFT', mix.sandCft, Number(inputs.sandWastagePercent ?? 5), 0, overrides),
      );

      summary = {
        grossWallAreaSqFt: grossSqFt,
        openingDeductionSqFt: ops.totalDeductedSqFt,
        netWallAreaSqFt: roundQty(netSqFt, 2),
        wallVolumeCuM: roundQty(wallVolCuM, 3),
        wallVolumeCft: roundQty(cumToCft(wallVolCuM), 2),
        brickQuantity: brickLine.finalQuantity,
        wetMortarCuM: roundQty(wetMortar, 3),
        dryMortarCuM: roundQty(dryMortar, 3),
        cementBags: roundQty(mix.cementBags, 2),
        sandCft: roundQty(mix.sandCft, 2),
      };
      assumptions.push(
        `Wall thickness ${roundQty(thkIn, 2)} inches`,
        `Brick nominal size with ${roundQty(jointM * 1000, 1)}mm mortar joint`,
        `Dry mortar bulking factor = ${inputs.dryMortarFactor || 1.33}`,
      );
      break;
    }

    case 'CONCRETE': {
      const lenM = toMetres(Number(inputs.length || 0), inputs.unit || 'FEET');
      const widM = toMetres(Number(inputs.width || 0), inputs.unit || 'FEET');
      const depM = toMetres(Number(inputs.depth || inputs.height || 0), inputs.depthUnit || inputs.unit || 'FEET');
      const directVol = Number(inputs.directVolumeCuM || 0);
      const wetVol = directVol > 0 ? directVol : lenM * widM * depM;
      const dryFactor = Number(inputs.dryVolumeFactor || 1.54);
      const dryVol = wetVol * dryFactor;
      const grade = inputs.concreteGrade || 'M20';
      const mixType = inputs.mixDesignType || 'NOMINAL'; // NOMINAL | DESIGN_MIX | CUSTOM
      const wastePct = Number(inputs.wastagePercent ?? 2);

      const gradeRatioDefaults: Record<string, string> = {
        M10: '1:3:6',
        M15: '1:2:4',
        M20: '1:1.5:3',
        M25: '1:1:2',
        M30: '1:0.75:1.5',
      };

      let cementBags = 0;
      let sandCuM = 0;
      let aggCuM = 0;
      let waterLitres = 0;
      const wcRatio = Number(inputs.waterCementRatio || 0.5);

      if (mixType === 'DESIGN_MIX') {
        const cementKgPerCuM = Number(inputs.designCementKgPerCuM || 380);
        const sandKgPerCuM = Number(inputs.designSandKgPerCuM || 680);
        const aggKgPerCuM = Number(inputs.designAggKgPerCuM || 1150);
        const waterLPerCuM = Number(inputs.designWaterLitresPerCuM || cementKgPerCuM * wcRatio);
        cementBags = (wetVol * cementKgPerCuM) / 50;
        sandCuM = (wetVol * sandKgPerCuM) / Number(inputs.sandDensityKgPerCuM || 1600);
        aggCuM = (wetVol * aggKgPerCuM) / Number(inputs.aggDensityKgPerCuM || 1550);
        waterLitres = wetVol * waterLPerCuM;
      } else {
        const ratioStr = mixType === 'CUSTOM' && inputs.customMixRatio ? inputs.customMixRatio : gradeRatioDefaults[grade] || '1:1.5:3';
        const [c, s, a] = parseMixRatio(ratioStr, 3);
        const sumParts = c + s + a;
        const cementCuM = (dryVol * c) / sumParts;
        cementBags = cementCuM / cementBagVol;
        sandCuM = (dryVol * s) / sumParts;
        aggCuM = (dryVol * a) / sumParts;
        waterLitres = cementBags * 50 * wcRatio;
      }

      primaryTotalUnits = roundQty(wetVol, 3);
      const sandCft = cumToCft(sandCuM);
      const aggCft = cumToCft(aggCuM);

      materials.push(
        buildMaterialLine('cement', 'Cement (50kg Bag)', `${grade} ${mixType} Concrete`, 'BAG', cementBags, wastePct, 0, overrides),
        buildMaterialLine('sand', 'River / M-Sand', `${grade} Fine Aggregate`, 'CFT', sandCft, wastePct, 0, overrides),
        buildMaterialLine('aggregate', 'Coarse Aggregate (20mm/12mm)', `${grade} Aggregate`, 'CFT', aggCft, wastePct, 0, overrides),
      );

      summary = {
        wetConcreteVolumeCuM: roundQty(wetVol, 3),
        wetConcreteVolumeCft: roundQty(cumToCft(wetVol), 2),
        dryMaterialVolumeCuM: roundQty(dryVol, 3),
        cementBags: roundQty(cementBags * (1 + wastePct / 100), 2),
        sandCft: roundQty(sandCft * (1 + wastePct / 100), 2),
        aggregateCft: roundQty(aggCft * (1 + wastePct / 100), 2),
        waterRequirementLitres: roundQty(waterLitres, 1),
      };
      assumptions.push(
        mixType === 'DESIGN_MIX'
          ? `Approved Design Mix weights entered per m³ (Sand density ${inputs.sandDensityKgPerCuM || 1600} kg/m³, Agg density ${inputs.aggDensityKgPerCuM || 1550} kg/m³)`
          : `Nominal Mix ${mixType === 'CUSTOM' ? inputs.customMixRatio : gradeRatioDefaults[grade] || '1:1.5:3'}, dry volume factor = ${dryFactor}`,
        `1 bag cement = 50 kg (${cementBagVol} m³), Water-Cement Ratio = ${wcRatio}`,
      );
      break;
    }

    case 'PCC': {
      const lenM = toMetres(Number(inputs.length || 0), inputs.unit || 'FEET');
      const widM = toMetres(Number(inputs.width || 0), inputs.unit || 'FEET');
      const thkM = toMetres(Number(inputs.thickness || 4), inputs.thicknessUnit || 'INCH');
      const wetVol = lenM * widM * thkM;
      const dryFactor = Number(inputs.dryVolumeFactor || 1.54);
      const dryVol = wetVol * dryFactor;
      const ratioStr = inputs.pccMixRatio || '1:4:8';
      const [c, s, a] = parseMixRatio(ratioStr, 3);
      const sumParts = c + s + a;
      const cementBags = (dryVol * c) / sumParts / cementBagVol;
      const sandCft = cumToCft((dryVol * s) / sumParts);
      const aggCft = cumToCft((dryVol * a) / sumParts);
      const wastePct = Number(inputs.wastagePercent ?? 2);
      primaryTotalUnits = roundQty(wetVol, 3);

      materials.push(
        buildMaterialLine('cement', 'Cement (50kg Bag)', `PCC Mix ${ratioStr}`, 'BAG', cementBags, wastePct, 0, overrides),
        buildMaterialLine('sand', 'M-Sand / River Sand', `PCC Mix ${ratioStr}`, 'CFT', sandCft, wastePct, 0, overrides),
        buildMaterialLine('aggregate', 'Coarse Aggregate (40mm/20mm)', `PCC Mix ${ratioStr}`, 'CFT', aggCft, wastePct, 0, overrides),
      );
      summary = {
        pccVolumeCuM: roundQty(wetVol, 3),
        pccVolumeCft: roundQty(cumToCft(wetVol), 2),
        dryVolumeCuM: roundQty(dryVol, 3),
        cementBags: roundQty(cementBags * (1 + wastePct / 100), 2),
        sandCft: roundQty(sandCft * (1 + wastePct / 100), 2),
        aggregateCft: roundQty(aggCft * (1 + wastePct / 100), 2),
      };
      assumptions.push(`PCC Mix Ratio ${ratioStr}, Dry Volume Factor = ${dryFactor}`);
      break;
    }

    case 'PLASTER': {
      const lenFt = toFeet(Number(inputs.wallLength || 0), inputs.unit || 'FEET');
      const htFt = toFeet(Number(inputs.wallHeight || 0), inputs.unit || 'FEET');
      const sides = Math.max(1, Number(inputs.sides || 1));
      const thkM = toMetres(Number(inputs.plasterThicknessMm || 12), inputs.thicknessUnit || 'MM');
      const grossAreaSqFt = roundQty(lenFt * htFt * sides, 2);
      const ops = computeOpenings(inputs.openings || [], Number(inputs.minOpeningDeductSqFt || 0));
      openingsBreakdown = ops.breakdown;
      const netSqFt = Math.max(0, grossAreaSqFt - ops.totalDeductedSqFt * (inputs.deductOpeningsPerSide ? sides : 1));
      const netSqM = netSqFt / 10.7639104;
      const wetMortar = netSqM * thkM;
      const dryFactor = Number(inputs.dryMortarFactor || 1.33);
      const dryMortar = wetMortar * dryFactor;
      const ratio = inputs.mortarRatio || '1:4';
      const mix = cementSandFromDryMortar(dryMortar, ratio, cementBagVol);
      const wastePct = Number(inputs.wastagePercent ?? 5);
      primaryTotalUnits = roundQty(netSqFt, 2);

      materials.push(
        buildMaterialLine('cement', 'Plaster Cement (50kg Bag)', `${inputs.plasterType || 'INTERNAL'} ${roundQty(thkM * 1000, 1)}mm (${ratio})`, 'BAG', mix.cementBags, wastePct, 0, overrides),
        buildMaterialLine('sand', 'Fine Plaster Sand', `Mortar ${ratio}`, 'CFT', mix.sandCft, wastePct, 0, overrides),
      );
      summary = {
        grossPlasterAreaSqFt: grossAreaSqFt,
        openingDeductionSqFt: roundQty(ops.totalDeductedSqFt * (inputs.deductOpeningsPerSide ? sides : 1), 2),
        netPlasterAreaSqFt: roundQty(netSqFt, 2),
        netPlasterAreaSqM: roundQty(netSqM, 3),
        wetMortarVolumeCuM: roundQty(wetMortar, 4),
        dryMortarVolumeCuM: roundQty(dryMortar, 4),
        cementBags: roundQty(mix.cementBags * (1 + wastePct / 100), 2),
        sandCft: roundQty(mix.sandCft * (1 + wastePct / 100), 2),
      };
      assumptions.push(`Plaster ${inputs.plasterType || 'INTERNAL'}, thickness ${roundQty(thkM * 1000, 1)}mm, ${sides} side(s), dry factor ${dryFactor}`);
      break;
    }

    case 'FLOORING': {
      const rmLenM = toMetres(Number(inputs.roomLength || 0), inputs.roomUnit || 'FEET');
      const rmWidM = toMetres(Number(inputs.roomWidth || 0), inputs.roomUnit || 'FEET');
      const rooms = Math.max(1, Number(inputs.numberOfRooms || 1));
      const floorSqM = rmLenM * rmWidM * rooms;
      const floorSqFt = sqmToSqft(floorSqM);

      const tileUnit: CalcLengthUnit = inputs.tileUnit || 'FEET';
      const tLenM = toMetres(Number(inputs.tileLength || 2), tileUnit);
      const tWidM = toMetres(Number(inputs.tileWidth || 2), tileUnit);
      const tThkM = toMetres(Number(inputs.tileThicknessMm || 10), 'MM');
      const jointM = toMetres(Number(inputs.tileJointMm || 2), 'MM');
      const singleTileAreaM = (tLenM + jointM) * (tWidM + jointM);
      const baseTiles = singleTileAreaM > 0 ? floorSqM / singleTileAreaM : 0;
      const wastePct = Number(inputs.wastagePercent ?? 8);

      // Skirting along room perimeter
      const skirtingHtM = toMetres(Number(inputs.skirtingHeightIn || 4), 'INCH');
      const skirtingRunM = Number(inputs.includeSkirting ? 2 * (rmLenM + rmWidM) * rooms : 0);
      const skirtingAreaSqFt = sqmToSqft(skirtingRunM * skirtingHtM);

      const totalAreaSqFtWithSkirting = floorSqFt + skirtingAreaSqFt;
      const totalAreaSqMWithSkirting = totalAreaSqFtWithSkirting / 10.7639104;
      const totalTilesBase = singleTileAreaM > 0 ? totalAreaSqMWithSkirting / singleTileAreaM : 0;

      const tileLine = buildMaterialLine(
        'tiles',
        `${inputs.flooringMaterial || 'VITRIFIED'} Flooring Tiles`,
        `${inputs.tileLength || 2}×${inputs.tileWidth || 2} ${tileUnit}`,
        'NOS',
        totalTilesBase,
        wastePct,
        0,
        overrides,
        true,
      );
      materials.push(tileLine);

      const fixingMethod = inputs.fixingMethod || 'ADHESIVE'; // ADHESIVE | CEMENT_BEDDING
      if (fixingMethod === 'CEMENT_BEDDING') {
        const bedM = toMetres(Number(inputs.beddingThicknessMm || 25), 'MM');
        const dryVol = totalAreaSqMWithSkirting * bedM * 1.33;
        const mix = cementSandFromDryMortar(dryVol, inputs.beddingRatio || '1:4', cementBagVol);
        materials.push(
          buildMaterialLine('cement', 'Cement Bedding (50kg Bag)', `Mortar ${inputs.beddingRatio || '1:4'}`, 'BAG', mix.cementBags, 3, 0, overrides),
          buildMaterialLine('sand', 'River / M-Sand Bedding', `Mortar ${inputs.beddingRatio || '1:4'}`, 'CFT', mix.sandCft, 5, 0, overrides),
        );
      } else {
        const adhBedMm = Number(inputs.adhesiveBedMm || 4);
        const adhKgPerSqM = Number(inputs.adhesiveKgPerSqM || 1.35 * adhBedMm);
        const bagKg = Number(inputs.adhesiveBagKg || 20);
        const adhBags = (totalAreaSqMWithSkirting * adhKgPerSqM) / bagKg;
        materials.push(
          buildMaterialLine('adhesive', 'Polymer Tile Adhesive', `${bagKg}kg Bag (${adhBedMm}mm bed)`, 'BAG', adhBags, 5, 0, overrides, true),
        );
      }

      // Grout estimation: (L+W)/(L*W) * jointWidth * tileDepth * tileFactor (kg)
      const groutFactor = tLenM > 0 && tWidM > 0 ? ((tLenM + tWidM) / (tLenM * tWidM)) * jointM * tThkM * 1600 : 0.25;
      const groutKg = totalAreaSqMWithSkirting * Math.max(0.15, groutFactor);
      materials.push(buildMaterialLine('grout', 'Epoxy / Polymer Tile Grout', `Joint ${inputs.tileJointMm || 2}mm`, 'KG', groutKg, 5, 0, overrides));

      primaryTotalUnits = roundQty(floorSqFt, 2);
      summary = {
        floorAreaSqFt: roundQty(floorSqFt, 2),
        floorAreaSqM: roundQty(floorSqM, 3),
        skirtingAreaSqFt: roundQty(skirtingAreaSqFt, 2),
        baseTiles: Math.ceil(baseTiles),
        wastageTiles: Math.ceil(tileLine.wastageQuantity),
        totalTilesRequired: tileLine.finalQuantity,
        groutKg: roundQty(groutKg * 1.05, 2),
      };
      assumptions.push(
        `Tile size ${inputs.tileLength || 2}×${inputs.tileWidth || 2} ${tileUnit} with ${inputs.tileJointMm || 2}mm joint`,
        `Fixing method: ${fixingMethod}; ${wastePct}% tile wastage applied`,
      );
      break;
    }

    case 'PAINTING': {
      const lenFt = toFeet(Number(inputs.wallLength || 0), inputs.unit || 'FEET');
      const htFt = toFeet(Number(inputs.wallHeight || 0), inputs.unit || 'FEET');
      const walls = Math.max(1, Number(inputs.numberOfWalls || 1));
      const grossSqFt = roundQty(lenFt * htFt * walls, 2);
      const ops = computeOpenings(inputs.openings || [], Number(inputs.minOpeningDeductSqFt || 0));
      openingsBreakdown = ops.breakdown;
      const netSqFt = Math.max(0, grossSqFt - ops.totalDeductedSqFt);
      const coats = Math.max(1, Number(inputs.numberOfCoats || 2));
      const paintCov = Math.max(1, Number(inputs.paintCoverageSqFtPerLitre || 120));
      const primerCov = Math.max(1, Number(inputs.primerCoverageSqFtPerLitre || 140));
      const puttyCov = Math.max(1, Number(inputs.puttyCoverageSqFtPerKg || 14));
      const bucketL = Math.max(1, Number(inputs.bucketSizeLitres || 20));
      const wastePct = Number(inputs.wastagePercent ?? 5);

      const primerL = netSqFt / primerCov;
      const puttyKg = (netSqFt * Number(inputs.puttyCoats || 2)) / puttyCov;
      const paintL = (netSqFt * coats) / paintCov;
      const paintFinalL = paintL * (1 + wastePct / 100);
      const buckets = Math.ceil(paintFinalL / bucketL);
      primaryTotalUnits = roundQty(netSqFt, 2);

      materials.push(
        buildMaterialLine('primer', 'Wall Primer', `1 coat @ ${primerCov} sq.ft/L`, 'LTR', primerL, wastePct, 0, overrides),
        buildMaterialLine('putty', 'Acrylic Wall Putty', `${inputs.puttyCoats || 2} coats @ ${puttyCov} sq.ft/kg`, 'KG', puttyKg, wastePct, 0, overrides),
        buildMaterialLine('paint', 'Emulsion / Exterior Paint', `${coats} coats @ ${paintCov} sq.ft/L (${buckets} buckets of ${bucketL}L)`, 'LTR', paintL, wastePct, 0, overrides),
      );
      summary = {
        grossAreaSqFt: grossSqFt,
        netPaintableAreaSqFt: roundQty(netSqFt, 2),
        primerLitres: roundQty(primerL * (1 + wastePct / 100), 2),
        puttyKg: roundQty(puttyKg * (1 + wastePct / 100), 2),
        paintLitres: roundQty(paintFinalL, 2),
        paintBuckets: buckets,
      };
      assumptions.push(`Coats: ${coats} paint, ${inputs.puttyCoats || 2} putty; coverage ${paintCov} sq.ft/L`);
      break;
    }

    case 'STEEL': {
      // Formula: Steel Weight per metre = Diameter² ÷ 162
      const bars: Array<{ elementType?: string; diameterMm: number; length: number; unit?: CalcLengthUnit; count: number; grade?: string }> =
        Array.isArray(inputs.bars) && inputs.bars.length > 0
          ? inputs.bars
          : [
              {
                elementType: inputs.elementType || 'SLAB',
                diameterMm: Number(inputs.barDiameterMm || 12),
                length: Number(inputs.barLength || 12),
                unit: inputs.unit || 'METRE',
                count: Number(inputs.numberOfBars || 10),
                grade: inputs.steelGrade || 'Fe500D',
              },
            ];
      const wastePct = Number(inputs.wastagePercent ?? 3);
      let totalLenM = 0;
      let totalKgBase = 0;
      bars.forEach((b, idx) => {
        const d = Math.max(1, Number(b.diameterMm || 12));
        const lenM = toMetres(Number(b.length || 0), b.unit || 'METRE') * Math.max(0, Number(b.count || 0));
        const wtPerM = (d * d) / 162;
        const wtKg = lenM * wtPerM;
        totalLenM += lenM;
        totalKgBase += wtKg;
        materials.push(
          buildMaterialLine(
            `steel_${d}mm_${idx}`,
            `TMT Steel ${d}mm (${b.grade || 'Fe500D'})`,
            `${b.elementType || 'RCC'} • ${b.count} bars, Wt/m=${roundQty(wtPerM, 3)} kg/m`,
            'KG',
            wtKg,
            wastePct,
            0,
            overrides,
          ),
        );
      });
      const finalKg = roundQty(totalKgBase * (1 + wastePct / 100), 2);
      primaryTotalUnits = finalKg;
      summary = {
        totalBarLengthM: roundQty(totalLenM, 2),
        baseWeightKg: roundQty(totalKgBase, 2),
        totalWeightKg: finalKg,
        totalWeightTonnes: roundQty(finalKg / 1000, 3),
        firstBarWtPerMetre: bars[0] ? roundQty((bars[0].diameterMm ** 2) / 162, 3) : 0,
      };
      assumptions.push(`Unit weight formula: D² ÷ 162 kg/m (Fe500 steel density 7850 kg/m³)`);
      break;
    }

    case 'EXCAVATION': {
      const sections: Array<{ name?: string; length: number; width: number; depth: number; count: number; unit?: CalcLengthUnit }> =
        Array.isArray(inputs.sections) && inputs.sections.length > 0
          ? inputs.sections
          : [
              {
                name: 'Main Excavation',
                length: Number(inputs.length || 0),
                width: Number(inputs.width || 0),
                depth: Number(inputs.depth || 0),
                count: Math.max(1, Number(inputs.numberOfExcavations || 1)),
                unit: inputs.unit || 'FEET',
              },
            ];
      let netVolCuM = 0;
      for (const sec of sections) {
        const u = sec.unit || inputs.unit || 'FEET';
        netVolCuM += toMetres(sec.length, u) * toMetres(sec.width, u) * toMetres(sec.depth, u) * Math.max(1, sec.count || 1);
      }
      const bulkingPct = Number(inputs.bulkingFactorPercent ?? 25);
      const looseVolCuM = netVolCuM * (1 + bulkingPct / 100);
      const truckCapCuM = Math.max(0.5, Number(inputs.truckCapacityCuM || 6));
      const trips = Math.ceil(looseVolCuM / truckCapCuM);
      const disposalDistKm = Number(inputs.disposalDistanceKm || 5);
      primaryTotalUnits = roundQty(netVolCuM, 3);

      materials.push(
        buildMaterialLine('machinery', 'Excavation Machinery (JCB/Hitachi)', `Soil: ${inputs.soilType || 'MEDIUM'} (${roundQty(netVolCuM, 2)} m³)`, 'CUM', netVolCuM, 0, 0, overrides),
        buildMaterialLine('disposal', 'Soil Disposal / Tipper Trips', `${trips} trip(s) × ${disposalDistKm} km`, 'TRIP', trips, 0, 0, overrides, true),
      );
      summary = {
        excavationVolumeCuM: roundQty(netVolCuM, 3),
        excavationVolumeCft: roundQty(cumToCft(netVolCuM), 2),
        looseSoilVolumeCuM: roundQty(looseVolCuM, 3),
        numberOfTrips: trips,
        disposalDistanceKm: disposalDistKm,
      };
      assumptions.push(`Soil type: ${inputs.soilType || 'MEDIUM'}; Bulking factor = ${bulkingPct}%; Truck capacity = ${truckCapCuM} m³`);
      break;
    }

    case 'SLAB': {
      const sections: Array<{ length: number; width: number; unit?: CalcLengthUnit }> =
        Array.isArray(inputs.sections) && inputs.sections.length > 0
          ? inputs.sections
          : [{ length: Number(inputs.slabLength || 0), width: Number(inputs.slabWidth || 0), unit: inputs.unit || 'FEET' }];
      let grossAreaSqM = 0;
      let totalLenM = 0;
      let totalWidM = 0;
      for (const sec of sections) {
        const u = sec.unit || inputs.unit || 'FEET';
        const lM = toMetres(sec.length, u);
        const wM = toMetres(sec.width, u);
        grossAreaSqM += lM * wM;
        totalLenM += lM;
        totalWidM += wM;
      }
      const ops = computeOpenings(inputs.openings || [], Number(inputs.minOpeningDeductSqFt || 0));
      openingsBreakdown = ops.breakdown;
      const netAreaSqM = Math.max(0, grossAreaSqM - ops.totalDeductedSqM);
      const thkM = toMetres(Number(inputs.slabThickness || 5), inputs.thicknessUnit || 'INCH');
      const wetVol = netAreaSqM * thkM;
      const dryVol = wetVol * 1.54;
      const grade = inputs.concreteGrade || 'M20';
      const [c, s, a] = parseMixRatio(grade === 'M25' ? '1:1:2' : grade === 'M15' ? '1:2:4' : '1:1.5:3', 3);
      const sumParts = c + s + a;
      const cementBags = (dryVol * c) / sumParts / cementBagVol;
      const sandCft = cumToCft((dryVol * s) / sumParts);
      const aggCft = cumToCft((dryVol * a) / sumParts);

      // Preliminary Reinforcement spacing estimate
      const clearCoverM = toMetres(Number(inputs.clearCoverMm || 20), 'MM');
      const mainDia = Number(inputs.mainBarDiameterMm || 10);
      const distDia = Number(inputs.distBarDiameterMm || 8);
      const mainSpacingM = Math.max(0.05, toMetres(Number(inputs.mainBarSpacingMm || 150), 'MM'));
      const distSpacingM = Math.max(0.05, toMetres(Number(inputs.distBarSpacingMm || 200), 'MM'));

      const effL = Math.max(0, totalLenM - 2 * clearCoverM);
      const effW = Math.max(0, totalWidM - 2 * clearCoverM);
      const mainCount = effL > 0 ? Math.floor(effL / mainSpacingM) + 1 : 0;
      const distCount = effW > 0 ? Math.floor(effW / distSpacingM) + 1 : 0;
      const mainKg = mainCount * effW * ((mainDia ** 2) / 162);
      const distKg = distCount * effL * ((distDia ** 2) / 162);
      const steelWaste = Number(inputs.steelWastagePercent ?? 5);
      const concWaste = Number(inputs.wastagePercent ?? 2);
      primaryTotalUnits = roundQty(wetVol, 3);

      materials.push(
        buildMaterialLine('cement', 'Cement (50kg Bag)', `${grade} Slab Concrete`, 'BAG', cementBags, concWaste, 0, overrides),
        buildMaterialLine('sand', 'River / M-Sand', `${grade} Slab Concrete`, 'CFT', sandCft, concWaste, 0, overrides),
        buildMaterialLine('aggregate', 'Coarse Aggregate', `${grade} Slab Concrete`, 'CFT', aggCft, concWaste, 0, overrides),
        buildMaterialLine('main_steel', `Main Reinforcement (${mainDia}mm)`, `@ ${inputs.mainBarSpacingMm || 150}mm c/c`, 'KG', mainKg, steelWaste, 0, overrides),
        buildMaterialLine('dist_steel', `Distribution Steel (${distDia}mm)`, `@ ${inputs.distBarSpacingMm || 200}mm c/c`, 'KG', distKg, steelWaste, 0, overrides),
      );
      summary = {
        slabAreaSqFt: roundQty(sqmToSqft(netAreaSqM), 2),
        concreteVolumeCuM: roundQty(wetVol, 3),
        concreteVolumeCft: roundQty(cumToCft(wetVol), 2),
        cementBags: roundQty(cementBags * (1 + concWaste / 100), 2),
        mainSteelKg: roundQty(mainKg * (1 + steelWaste / 100), 2),
        distributionSteelKg: roundQty(distKg * (1 + steelWaste / 100), 2),
        totalSteelKg: roundQty((mainKg + distKg) * (1 + steelWaste / 100), 2),
      };
      warnings.push('Preliminary Quantity Estimator only — confirm final bar bending schedule with a structural engineer before casting.');
      assumptions.push(`Grade ${grade}, Clear cover ${inputs.clearCoverMm || 20}mm, Main ${mainDia}mm @ ${inputs.mainBarSpacingMm || 150}mm, Dist ${distDia}mm @ ${inputs.distBarSpacingMm || 200}mm`);
      break;
    }

    case 'STAIRCASE': {
      const floorHtM = toMetres(Number(inputs.floorToFloorHeight || 10), inputs.unit || 'FEET');
      const stairWidM = toMetres(Number(inputs.stairWidth || 3.5), inputs.unit || 'FEET');
      const riserMm = Number(inputs.riserHeightMm || 150);
      const treadMm = Number(inputs.treadDepthMm || 250);
      const flights = Math.max(1, Number(inputs.numberOfFlights || 2));
      const landingLenM = toMetres(Number(inputs.landingLength || 3.5), inputs.unit || 'FEET');
      const landingWidM = toMetres(Number(inputs.landingWidth || 3.5), inputs.unit || 'FEET');
      const waistThkM = toMetres(Number(inputs.waistSlabThicknessMm || 150), 'MM');

      const numRisers = Math.max(1, Math.round((floorHtM * 1000) / Math.max(50, riserMm)));
      const actualRiserMm = (floorHtM * 1000) / numRisers;
      const numTreads = Math.max(1, numRisers - flights);
      const runM = (numTreads * treadMm) / 1000;
      const inclinedLenM = Math.sqrt(runM ** 2 + floorHtM ** 2);
      const landingAreaSqM = landingLenM * landingWidM * Math.max(1, flights - 1);

      const waistVol = inclinedLenM * stairWidM * waistThkM;
      const stepVol = 0.5 * (actualRiserMm / 1000) * (treadMm / 1000) * stairWidM * numRisers;
      const landingVol = landingAreaSqM * waistThkM;
      const totalConcCuM = waistVol + stepVol + landingVol;
      const shutteringSqM = (inclinedLenM * stairWidM) + landingAreaSqM + numRisers * (actualRiserMm / 1000) * stairWidM;
      const steelRatioKgPerCuM = Number(inputs.reinforcementKgPerCuM || 95);
      const totalSteelKg = totalConcCuM * steelRatioKgPerCuM;
      const dryVol = totalConcCuM * 1.54;
      const mixRatio = inputs.concreteGrade === 'M25' ? '1:1:2' : '1:1.5:3';
      const [c, s, a] = parseMixRatio(mixRatio, 3);
      const sumP = c + s + a;
      const cementBags = (dryVol * c) / sumP / cementBagVol;
      const sandCft = cumToCft((dryVol * s) / sumP);
      const aggCft = cumToCft((dryVol * a) / sumP);
      const wastePct = Number(inputs.wastagePercent ?? 3);
      primaryTotalUnits = roundQty(totalConcCuM, 3);

      // Building-code ergonomic & comfort check (2R + T rule)
      const twoRPlusT = 2 * actualRiserMm + treadMm;
      if (actualRiserMm > 190 || actualRiserMm < 120) {
        warnings.push(`Riser height (${roundQty(actualRiserMm, 1)} mm) is outside recommended NBC/code range (120–190 mm).`);
      }
      if (treadMm < 220) {
        warnings.push(`Tread depth (${treadMm} mm) is below minimum recommended 220 mm.`);
      }
      if (twoRPlusT < 550 || twoRPlusT > 650) {
        warnings.push(`Ergonomic rule 2R + T = ${roundQty(twoRPlusT, 0)} mm (recommended 550–650 mm).`);
      }

      materials.push(
        buildMaterialLine('cement', 'Cement (50kg Bag)', `${inputs.concreteGrade || 'M20'} Staircase`, 'BAG', cementBags, wastePct, 0, overrides),
        buildMaterialLine('sand', 'River / M-Sand', 'Staircase Concrete', 'CFT', sandCft, wastePct, 0, overrides),
        buildMaterialLine('aggregate', 'Coarse Aggregate', 'Staircase Concrete', 'CFT', aggCft, wastePct, 0, overrides),
        buildMaterialLine('steel', 'TMT Steel Reinforcement', `Assumed @ ${steelRatioKgPerCuM} kg/m³`, 'KG', totalSteelKg, Number(inputs.steelWastagePercent ?? 5), 0, overrides),
      );
      summary = {
        numberOfRisers: numRisers,
        actualRiserMm: roundQty(actualRiserMm, 1),
        numberOfTreads: numTreads,
        totalHorizontalRunFt: roundQty(toFeet(runM, 'METRE'), 2),
        landingAreaSqFt: roundQty(sqmToSqft(landingAreaSqM), 2),
        inclinedSlabLengthFt: roundQty(toFeet(inclinedLenM, 'METRE'), 2),
        concreteVolumeCuM: roundQty(totalConcCuM, 3),
        steelKg: roundQty(totalSteelKg * 1.05, 2),
        shutteringAreaSqFt: roundQty(sqmToSqft(shutteringSqM), 2),
      };
      assumptions.push(`NBC ergonomic check 2R + T (${roundQty(twoRPlusT, 0)}mm); Steel assumption ${steelRatioKgPerCuM} kg/m³`);
      break;
    }

    case 'CEMENT_MORTAR': {
      let wetVol = Number(inputs.directVolumeCuM || 0);
      if (wetVol <= 0) {
        const lenM = toMetres(Number(inputs.length || 0), inputs.unit || 'FEET');
        const widM = toMetres(Number(inputs.width || 0), inputs.unit || 'FEET');
        const thkM = toMetres(Number(inputs.thicknessMm || 15), inputs.thicknessUnit || 'MM');
        wetVol = lenM * widM * thkM;
      }
      const dryFactor = Number(inputs.dryMortarFactor || 1.33);
      const dryVol = wetVol * dryFactor;
      const ratio = inputs.mortarRatio || '1:4';
      const mix = cementSandFromDryMortar(dryVol, ratio, cementBagVol);
      const wastePct = Number(inputs.wastagePercent ?? 5);
      primaryTotalUnits = roundQty(wetVol, 3);

      materials.push(
        buildMaterialLine('cement', 'Cement (50kg Bag)', `Mortar ${ratio}`, 'BAG', mix.cementBags, wastePct, 0, overrides),
        buildMaterialLine('sand', 'River / M-Sand', `Mortar ${ratio}`, 'CFT', mix.sandCft, wastePct, 0, overrides),
      );
      summary = {
        wetMortarVolumeCuM: roundQty(wetVol, 4),
        dryMortarVolumeCuM: roundQty(dryVol, 4),
        cementVolumeCuM: roundQty(mix.cementCuM, 4),
        cementBags: roundQty(mix.cementBags * (1 + wastePct / 100), 2),
        sandCft: roundQty(mix.sandCft * (1 + wastePct / 100), 2),
      };
      assumptions.push(`Ratio ${ratio}, Dry Volume Factor = ${dryFactor}`);
      break;
    }

    case 'TILE_ADHESIVE': {
      const lenM = toMetres(Number(inputs.length || 0), inputs.unit || 'FEET');
      const widM = toMetres(Number(inputs.width || 0), inputs.unit || 'FEET');
      const areaSqM = Number(inputs.directAreaSqFt || 0) > 0 ? Number(inputs.directAreaSqFt) / 10.7639104 : lenM * widM;
      const areaSqFt = sqmToSqft(areaSqM);
      const bedMm = Number(inputs.bedThicknessMm || 5);
      const kgPerSqMPerMm = Number(inputs.kgPerSqMPerMm || 1.35);
      const bagKg = Number(inputs.bagSizeKg || 20);
      const wastePct = Number(inputs.wastagePercent ?? 5);
      const adhKg = areaSqM * bedMm * kgPerSqMPerMm;
      const adhBags = adhKg / bagKg;
      const groutKg = areaSqM * Number(inputs.groutKgPerSqM || 0.3);
      primaryTotalUnits = roundQty(areaSqFt, 2);

      materials.push(
        buildMaterialLine('adhesive', `Tile Adhesive (${bagKg}kg Bag)`, `${bedMm}mm bed @ ${kgPerSqMPerMm} kg/m²/mm`, 'BAG', adhBags, wastePct, 0, overrides, true),
        buildMaterialLine('grout', 'Tile Joint Grout', 'Polymer/Epoxy Grout', 'KG', groutKg, wastePct, 0, overrides),
      );
      summary = {
        areaSqFt: roundQty(areaSqFt, 2),
        areaSqM: roundQty(areaSqM, 3),
        adhesiveKg: roundQty(adhKg * (1 + wastePct / 100), 2),
        adhesiveBags: Math.ceil(adhBags * (1 + wastePct / 100)),
        groutKg: roundQty(groutKg * (1 + wastePct / 100), 2),
      };
      assumptions.push(`Coverage: ${kgPerSqMPerMm} kg/m² per mm thickness; Bag size = ${bagKg}kg`);
      break;
    }

    case 'WATERPROOFING': {
      const lenM = toMetres(Number(inputs.length || 0), inputs.unit || 'FEET');
      const widM = toMetres(Number(inputs.width || 0), inputs.unit || 'FEET');
      const parapetM = toMetres(Number(inputs.parapetHeight || 1), inputs.unit || 'FEET');
      const baseAreaSqM = lenM * widM;
      const upTurnAreaSqM = inputs.includeUpTurn ? 2 * (lenM + widM) * parapetM : 0;
      const totalAreaSqFt = sqmToSqft(baseAreaSqM + upTurnAreaSqM);
      const coats = Math.max(1, Number(inputs.coats || 2));
      const covSqFtPerUnit = Math.max(1, Number(inputs.coverageSqFtPerUnit || 25));
      const wastePct = Number(inputs.wastagePercent ?? 5);
      const wpQty = (totalAreaSqFt * coats) / covSqFtPerUnit;
      const primerQty = totalAreaSqFt / Number(inputs.primerCoverageSqFt || 100);
      primaryTotalUnits = roundQty(totalAreaSqFt, 2);

      materials.push(
        buildMaterialLine('waterproofing', `${inputs.systemType || 'LIQUID_MEMBRANE'} Waterproofing`, `${coats} coats @ ${covSqFtPerUnit} sq.ft/unit`, 'LTR', wpQty, wastePct, 0, overrides),
        buildMaterialLine('primer', 'Waterproofing Primer / Bonding Coat', `1 coat`, 'LTR', primerQty, wastePct, 0, overrides),
      );
      summary = {
        totalAreaSqFt: roundQty(totalAreaSqFt, 2),
        waterproofingQty: roundQty(wpQty * (1 + wastePct / 100), 2),
        primerQty: roundQty(primerQty * (1 + wastePct / 100), 2),
      };
      assumptions.push(`System: ${inputs.systemType || 'LIQUID_MEMBRANE'}, ${coats} coats`);
      break;
    }

    case 'ROOFING': {
      const lenFt = toFeet(Number(inputs.length || 0), inputs.unit || 'FEET');
      const widFt = toFeet(Number(inputs.width || 0), inputs.unit || 'FEET');
      const pitchDeg = Number(inputs.pitchAngleDeg || 15);
      const slopeFactor = 1 / Math.max(0.2, Math.cos((pitchDeg * Math.PI) / 180));
      const slopedAreaSqFt = lenFt * widFt * slopeFactor;
      const sheetLenFt = toFeet(Number(inputs.sheetLength || 10), inputs.sheetUnit || 'FEET');
      const sheetWidFt = toFeet(Number(inputs.sheetWidth || 3.5), inputs.sheetUnit || 'FEET');
      const overlapPct = Number(inputs.overlapPercent ?? 12);
      const effSheetSqFt = Math.max(0.5, sheetLenFt * sheetWidFt * (1 - overlapPct / 100));
      const sheets = slopedAreaSqFt / effSheetSqFt;
      const wastePct = Number(inputs.wastagePercent ?? 5);
      const sheetLine = buildMaterialLine('sheets', 'Roofing Sheets / Tiles', `${pitchDeg}° pitch (${overlapPct}% overlap)`, 'NOS', sheets, wastePct, 0, overrides, true);
      const fasteners = sheetLine.finalQuantity * Number(inputs.screwsPerSheet || 12);
      primaryTotalUnits = roundQty(slopedAreaSqFt, 2);

      materials.push(
        sheetLine,
        buildMaterialLine('fasteners', 'Self-Drilling Roof Screws', `${inputs.screwsPerSheet || 12} per sheet`, 'NOS', fasteners, 5, 0, overrides, true),
      );
      summary = {
        planAreaSqFt: roundQty(lenFt * widFt, 2),
        slopedRoofAreaSqFt: roundQty(slopedAreaSqFt, 2),
        totalSheetsRequired: sheetLine.finalQuantity,
        ridgeLengthFt: roundQty(lenFt, 2),
        fastenersCount: Math.ceil(fasteners * 1.05),
      };
      assumptions.push(`Slope factor 1/cos(${pitchDeg}°) = ${roundQty(slopeFactor, 3)}; Side/end overlap = ${overlapPct}%`);
      break;
    }

    case 'FOUNDATION': {
      const count = Math.max(1, Number(inputs.footingCount || 1));
      const u: CalcLengthUnit = inputs.unit || 'FEET';
      const fL = toMetres(Number(inputs.footingLength || 5), u);
      const fW = toMetres(Number(inputs.footingWidth || 5), u);
      const fD = toMetres(Number(inputs.footingDepth || 1.5), u);
      const pccOffsetM = toMetres(Number(inputs.pccOffsetIn || 6), 'INCH');
      const pccThkM = toMetres(Number(inputs.pccThicknessIn || 4), 'INCH');
      const excDepthM = toMetres(Number(inputs.excavationDepth || 5), u);

      const excVol = (fL + 2 * pccOffsetM) * (fW + 2 * pccOffsetM) * excDepthM * count;
      const pccVol = (fL + 2 * pccOffsetM) * (fW + 2 * pccOffsetM) * pccThkM * count;
      const footingConcVol = fL * fW * fD * count;
      const dryVol = footingConcVol * 1.54;
      const mix = parseMixRatio(inputs.concreteGrade === 'M25' ? '1:1:2' : '1:1.5:3', 3);
      const sumP = mix[0] + mix[1] + mix[2];
      const cementBags = (dryVol * mix[0]) / sumP / cementBagVol + (pccVol * 1.54) / 13 / cementBagVol;
      const sandCft = cumToCft((dryVol * mix[1]) / sumP + (pccVol * 1.54 * 4) / 13);
      const aggCft = cumToCft((dryVol * mix[2]) / sumP + (pccVol * 1.54 * 8) / 13);
      const steelKg = footingConcVol * Number(inputs.steelKgPerCuM || 85);
      const shutteringSqFt = sqmToSqft(2 * (fL + fW) * fD * count);
      const wastePct = Number(inputs.wastagePercent ?? 2);
      primaryTotalUnits = roundQty(footingConcVol, 3);

      materials.push(
        buildMaterialLine('cement', 'Cement (50kg Bag)', `${count} footings + PCC`, 'BAG', cementBags, wastePct, 0, overrides),
        buildMaterialLine('sand', 'River / M-Sand', 'Foundation RCC + PCC', 'CFT', sandCft, wastePct, 0, overrides),
        buildMaterialLine('aggregate', 'Coarse Aggregate', 'Foundation RCC + PCC', 'CFT', aggCft, wastePct, 0, overrides),
        buildMaterialLine('steel', 'TMT Steel Reinforcement', `Assumed ${inputs.steelKgPerCuM || 85} kg/m³`, 'KG', steelKg, Number(inputs.steelWastagePercent ?? 5), 0, overrides),
      );
      summary = {
        excavationVolumeCuM: roundQty(excVol, 3),
        pccVolumeCuM: roundQty(pccVol, 3),
        footingConcreteVolumeCuM: roundQty(footingConcVol, 3),
        cementBags: roundQty(cementBags * (1 + wastePct / 100), 2),
        estimatedSteelKg: roundQty(steelKg * 1.05, 2),
        shutteringAreaSqFt: roundQty(shutteringSqFt, 2),
      };
      assumptions.push(`${count} isolated footings; PCC offset 6" with 1:4:8 nominal mix; steel @ ${inputs.steelKgPerCuM || 85} kg/m³`);
      break;
    }

    case 'STONE_MASONRY': {
      const stoneType = String(inputs.stoneType || 'LATERITE');
      const u: CalcLengthUnit = inputs.unit || 'FEET';
      const lenFt = toFeet(Number(inputs.wallLength || 0), u);
      const htFt = toFeet(Number(inputs.wallHeight || 0), u);
      const thkM = toMetres(Number(inputs.wallThickness || 9), inputs.thicknessUnit || 'INCH');
      const grossSqFt = roundQty(lenFt * htFt, 2);
      const ops = computeOpenings(inputs.openings || [], Number(inputs.minOpeningDeductSqFt || 0));
      openingsBreakdown = ops.breakdown;
      const netSqFt = Number(inputs.directVolumeCuM) > 0 ? 0 : Math.max(0, grossSqFt - ops.totalDeductedSqFt);
      const netVolCuM =
        Number(inputs.directVolumeCuM) > 0
          ? Number(inputs.directVolumeCuM)
          : (netSqFt / 10.7639104) * thkM;

      const sUnit: CalcLengthUnit = inputs.stoneUnit || 'INCH';
      const stL = toMetres(Number(inputs.stoneLength || (stoneType === 'LATERITE' ? 14 : 12)), sUnit);
      const stH = toMetres(Number(inputs.stoneHeight || (stoneType === 'LATERITE' ? 8 : 6)), sUnit);
      const stW = toMetres(Number(inputs.stoneWidth || (stoneType === 'LATERITE' ? 9 : 8)), sUnit);
      const jointM = toMetres(Number(inputs.mortarJointMm || 15), 'MM');
      const singleWithJointVol = Math.max(0.0005, (stL + jointM) * (stH + jointM) * stW);
      const mortarFraction =
        stoneType === 'RANDOM_RUBBLE' ? 0.35 : Number(inputs.mortarFraction ?? 0.22);
      const stoneCount =
        stoneType === 'RANDOM_RUBBLE' ? 0 : netVolCuM / singleWithJointVol;
      const stoneCuM = stoneType === 'RANDOM_RUBBLE' ? netVolCuM * 1.1 : 0;
      const wetMortar = netVolCuM * mortarFraction;
      const dryMortar = wetMortar * Number(inputs.dryMortarFactor || 1.33);
      const ratio = inputs.mortarRatio || '1:8';
      const mix = cementSandFromDryMortar(dryMortar, ratio, cementBagVol);
      const wastePct = Number(inputs.wastagePercent ?? 5);
      primaryTotalUnits = roundQty(netVolCuM, 3);

      if (stoneType === 'RANDOM_RUBBLE') {
        materials.push(
          buildMaterialLine('stone', 'Random Rubble / Granite Stone', `CM ${ratio} Stone Masonry`, 'CUM', stoneCuM, wastePct, 0, overrides),
        );
      } else {
        materials.push(
          buildMaterialLine(
            'stones',
            stoneType === 'LATERITE' ? 'Dressed Laterite Stones' : 'Dressed Building Stones',
            `${inputs.stoneLength || 14}×${inputs.stoneHeight || 8}×${inputs.stoneWidth || 9} ${sUnit}`,
            'NOS',
            stoneCount,
            wastePct,
            0,
            overrides,
            true,
          ),
        );
      }
      materials.push(
        buildMaterialLine('cement', 'Cement (50kg Bag)', `Stone Masonry Mortar ${ratio}`, 'BAG', mix.cementBags, 2, 0, overrides),
        buildMaterialLine('sand', 'River / M-Sand', `Mortar ${ratio}`, 'CFT', mix.sandCft, 5, 0, overrides),
      );
      summary = {
        grossWallAreaSqFt: grossSqFt,
        totalOpeningsSqFt: ops.totalDeductedSqFt,
        netWallAreaSqFt: roundQty(netSqFt, 2),
        masonryVolumeCuM: roundQty(netVolCuM, 3),
        stoneCountOrCuM: stoneType === 'RANDOM_RUBBLE' ? roundQty(stoneCuM, 3) : Math.ceil(stoneCount * (1 + wastePct / 100)),
        wetMortarCuM: roundQty(wetMortar, 3),
        cementBags: roundQty(mix.cementBags * 1.02, 2),
        sandCft: roundQty(mix.sandCft * 1.05, 2),
      };
      assumptions.push(`Stone type: ${stoneType}, mortar ratio ${ratio}, mortar share ${(mortarFraction * 100).toFixed(0)}% of masonry volume`);
      break;
    }

    case 'RCC': {
      const u: CalcLengthUnit = inputs.unit || 'FEET';
      const lenM = toMetres(Number(inputs.length || 0), u);
      const widM = toMetres(Number(inputs.width || 0), u);
      const depthM = toMetres(Number(inputs.depth || 0.5), inputs.depthUnit || u);
      const qtyCount = Math.max(1, Number(inputs.count || 1));
      const wetVol = Number(inputs.directVolumeCuM) > 0 ? Number(inputs.directVolumeCuM) : lenM * widM * depthM * qtyCount;
      const dryFactor = Number(inputs.dryVolumeFactor || 1.54);
      const dryVol = wetVol * dryFactor;
      const grade = inputs.concreteGrade || 'M20';
      const mixStr = grade === 'M25' ? '1:1:2' : grade === 'M15' ? '1:2:4' : '1:1.5:3';
      const [c, s, a] = parseMixRatio(inputs.customMixRatio || mixStr, 3);
      const sumP = c + s + a;
      const cementBags = (dryVol * c) / sumP / cementBagVol;
      const sandCft = cumToCft((dryVol * s) / sumP);
      const aggCft = cumToCft((dryVol * a) / sumP);
      const steelKg = wetVol * Number(inputs.steelKgPerCuM || 95);
      const wastePct = Number(inputs.wastagePercent ?? 2);
      const steelWaste = Number(inputs.steelWastagePercent ?? 5);
      primaryTotalUnits = roundQty(wetVol, 3);

      materials.push(
        buildMaterialLine('cement', 'OPC 53 / PPC Cement (50kg)', `RCC ${grade} (${c}:${s}:${a})`, 'BAG', cementBags, wastePct, 0, overrides),
        buildMaterialLine('sand', 'River / M-Sand', `RCC ${grade}`, 'CFT', sandCft, wastePct, 0, overrides),
        buildMaterialLine('aggregate', 'Coarse Aggregate (20mm)', `RCC ${grade}`, 'CFT', aggCft, wastePct, 0, overrides),
        buildMaterialLine('steel', 'TMT Steel Reinforcement (Fe550D)', `${inputs.steelKgPerCuM || 95} kg/m³`, 'KG', steelKg, steelWaste, 0, overrides),
      );
      summary = {
        wetVolumeCuM: roundQty(wetVol, 3),
        wetVolumeCft: roundQty(cumToCft(wetVol), 2),
        dryVolumeCuM: roundQty(dryVol, 3),
        cementBags: roundQty(cementBags * (1 + wastePct / 100), 2),
        sandCft: roundQty(sandCft * (1 + wastePct / 100), 2),
        aggregateCft: roundQty(aggCft * (1 + wastePct / 100), 2),
        steelKg: roundQty(steelKg * (1 + steelWaste / 100), 2),
      };
      assumptions.push(`RCC Grade ${grade} (${c}:${s}:${a}), dry volume factor ${dryFactor}, preliminary steel @ ${inputs.steelKgPerCuM || 95} kg/m³`);
      break;
    }

    case 'BEAM': {
      const u: CalcLengthUnit = inputs.unit || 'FEET';
      const spanM = toMetres(Number(inputs.spanLength || 15), u);
      const bM = toMetres(Number(inputs.beamWidthIn || 9), inputs.sectionUnit || 'INCH');
      const dM = toMetres(Number(inputs.beamDepthIn || 18), inputs.sectionUnit || 'INCH');
      const count = Math.max(1, Number(inputs.beamCount || 1));
      const wetVol = spanM * bM * dM * count;
      const dryVol = wetVol * 1.54;
      const grade = inputs.concreteGrade || 'M20';
      const [c, s, a] = parseMixRatio(grade === 'M25' ? '1:1:2' : '1:1.5:3', 3);
      const sumP = c + s + a;
      const cementBags = (dryVol * c) / sumP / cementBagVol;
      const sandCft = cumToCft((dryVol * s) / sumP);
      const aggCft = cumToCft((dryVol * a) / sumP);

      const mainBarsCount = Math.max(2, Number(inputs.mainBarsCount || 4));
      const mainDia = Number(inputs.mainBarDiameterMm || 16);
      const stirDia = Number(inputs.stirrupDiameterMm || 8);
      const stirSpacingM = Math.max(0.05, toMetres(Number(inputs.stirrupSpacingMm || 150), 'MM'));
      const clearCoverM = toMetres(Number(inputs.clearCoverMm || 25), 'MM');
      const devLenM = (45 * mainDia) / 1000;
      const mainSteelKg = count * mainBarsCount * (spanM + devLenM) * ((mainDia ** 2) / 162);
      const stirPerimM = 2 * Math.max(0.05, bM - 2 * clearCoverM) + 2 * Math.max(0.05, dM - 2 * clearCoverM) + 0.15;
      const stirCount = Math.floor(spanM / stirSpacingM) + 1;
      const stirSteelKg = count * stirCount * stirPerimM * ((stirDia ** 2) / 162);
      const shutteringSqFt = sqmToSqft(count * spanM * (bM + 2 * dM));
      const wastePct = Number(inputs.wastagePercent ?? 2);
      const steelWaste = Number(inputs.steelWastagePercent ?? 5);
      primaryTotalUnits = roundQty(wetVol, 3);

      materials.push(
        buildMaterialLine('cement', 'Cement (50kg Bag)', `${count} Beam(s) ${grade}`, 'BAG', cementBags, wastePct, 0, overrides),
        buildMaterialLine('sand', 'River / M-Sand', `Beam RCC ${grade}`, 'CFT', sandCft, wastePct, 0, overrides),
        buildMaterialLine('aggregate', 'Coarse Aggregate', `Beam RCC ${grade}`, 'CFT', aggCft, wastePct, 0, overrides),
        buildMaterialLine('main_steel', `Main Beam Steel (${mainDia}mm)`, `${mainBarsCount} bars/beam`, 'KG', mainSteelKg, steelWaste, 0, overrides),
        buildMaterialLine('stirrups', `Stirrup Steel (${stirDia}mm)`, `@ ${inputs.stirrupSpacingMm || 150}mm c/c`, 'KG', stirSteelKg, steelWaste, 0, overrides),
      );
      summary = {
        concreteVolumeCuM: roundQty(wetVol, 3),
        concreteVolumeCft: roundQty(cumToCft(wetVol), 2),
        cementBags: roundQty(cementBags * (1 + wastePct / 100), 2),
        mainSteelKg: roundQty(mainSteelKg * (1 + steelWaste / 100), 2),
        stirrupSteelKg: roundQty(stirSteelKg * (1 + steelWaste / 100), 2),
        totalSteelKg: roundQty((mainSteelKg + stirSteelKg) * (1 + steelWaste / 100), 2),
        shutteringAreaSqFt: roundQty(shutteringSqFt, 2),
      };
      assumptions.push(`${count} beam(s), section ${inputs.beamWidthIn || 9}×${inputs.beamDepthIn || 18} ${inputs.sectionUnit || 'INCH'}, anchorage 45d`);
      warnings.push('Preliminary Quantity Estimator only — confirm final beam bar bending schedule with a structural engineer.');
      break;
    }

    case 'COLUMN': {
      const u: CalcLengthUnit = inputs.unit || 'FEET';
      const htM = toMetres(Number(inputs.columnHeight || 10), u);
      const bM = toMetres(Number(inputs.columnWidthIn || 9), inputs.sectionUnit || 'INCH');
      const dM = toMetres(Number(inputs.columnDepthIn || 15), inputs.sectionUnit || 'INCH');
      const count = Math.max(1, Number(inputs.columnCount || 1));
      const wetVol = htM * bM * dM * count;
      const dryVol = wetVol * 1.54;
      const grade = inputs.concreteGrade || 'M20';
      const [c, s, a] = parseMixRatio(grade === 'M25' ? '1:1:2' : '1:1.5:3', 3);
      const sumP = c + s + a;
      const cementBags = (dryVol * c) / sumP / cementBagVol;
      const sandCft = cumToCft((dryVol * s) / sumP);
      const aggCft = cumToCft((dryVol * a) / sumP);

      const mainBarsCount = Math.max(4, Number(inputs.mainBarsCount || 6));
      const mainDia = Number(inputs.mainBarDiameterMm || 16);
      const tieDia = Number(inputs.tieDiameterMm || 8);
      const tieSpacingM = Math.max(0.05, toMetres(Number(inputs.tieSpacingMm || 150), 'MM'));
      const clearCoverM = toMetres(Number(inputs.clearCoverMm || 40), 'MM');
      const lapM = (50 * mainDia) / 1000;
      const mainSteelKg = count * mainBarsCount * (htM + lapM) * ((mainDia ** 2) / 162);
      const tiePerimM = 2 * Math.max(0.05, bM - 2 * clearCoverM) + 2 * Math.max(0.05, dM - 2 * clearCoverM) + 0.16;
      const tieCount = Math.floor(htM / tieSpacingM) + 1;
      const tieSteelKg = count * tieCount * tiePerimM * ((tieDia ** 2) / 162);
      const shutteringSqFt = sqmToSqft(count * 2 * (bM + dM) * htM);
      const wastePct = Number(inputs.wastagePercent ?? 2);
      const steelWaste = Number(inputs.steelWastagePercent ?? 5);
      primaryTotalUnits = roundQty(wetVol, 3);

      materials.push(
        buildMaterialLine('cement', 'Cement (50kg Bag)', `${count} Column(s) ${grade}`, 'BAG', cementBags, wastePct, 0, overrides),
        buildMaterialLine('sand', 'River / M-Sand', `Column RCC ${grade}`, 'CFT', sandCft, wastePct, 0, overrides),
        buildMaterialLine('aggregate', 'Coarse Aggregate', `Column RCC ${grade}`, 'CFT', aggCft, wastePct, 0, overrides),
        buildMaterialLine('main_steel', `Vertical Bars (${mainDia}mm)`, `${mainBarsCount} bars/col + 50d lap`, 'KG', mainSteelKg, steelWaste, 0, overrides),
        buildMaterialLine('ties', `Lateral Ties (${tieDia}mm)`, `@ ${inputs.tieSpacingMm || 150}mm c/c`, 'KG', tieSteelKg, steelWaste, 0, overrides),
      );
      summary = {
        concreteVolumeCuM: roundQty(wetVol, 3),
        concreteVolumeCft: roundQty(cumToCft(wetVol), 2),
        cementBags: roundQty(cementBags * (1 + wastePct / 100), 2),
        mainSteelKg: roundQty(mainSteelKg * (1 + steelWaste / 100), 2),
        tieSteelKg: roundQty(tieSteelKg * (1 + steelWaste / 100), 2),
        totalSteelKg: roundQty((mainSteelKg + tieSteelKg) * (1 + steelWaste / 100), 2),
        shutteringAreaSqFt: roundQty(shutteringSqFt, 2),
      };
      assumptions.push(`${count} column(s), 40mm clear cover, 50d lap allowance`);
      warnings.push('Preliminary Quantity Estimator only — confirm final column reinforcement with a structural engineer.');
      break;
    }

    case 'TILE': {
      const areaLengthM = toMetres(Number(inputs.length || 12), inputs.unit || 'FEET');
      const areaWidthM = toMetres(Number(inputs.width || 10), inputs.unit || 'FEET');
      const countAreas = Math.max(1, Number(inputs.count || 1));
      const grossSqM = areaLengthM * areaWidthM * countAreas;
      const ops = computeOpenings(inputs.openings || [], 0);
      openingsBreakdown = ops.breakdown;
      const netSqM = Math.max(0, grossSqM - ops.totalDeductedSqM);
      const netSqFt = sqmToSqft(netSqM);

      const tUnit: CalcLengthUnit = inputs.tileUnit || 'FEET';
      const tL = toMetres(Number(inputs.tileLength || 2), tUnit);
      const tW = toMetres(Number(inputs.tileWidth || 2), tUnit);
      const jointM = toMetres(Number(inputs.tileJointMm || 2), 'MM');
      const singleTileM = Math.max(0.005, (tL + jointM) * (tW + jointM));
      const baseTiles = netSqM / singleTileM;
      const wastePct = Number(inputs.wastagePercent ?? 8);
      const tileLine = buildMaterialLine('tiles', `${inputs.tileType || 'FLOOR'} Tiles`, `${inputs.tileLength || 2}×${inputs.tileWidth || 2} ${tUnit}`, 'NOS', baseTiles, wastePct, 0, overrides, true);
      const adhesiveBags = (netSqM * Number(inputs.adhesiveBedMm || 4) * 1.35) / 20;
      const groutKg = netSqM * 0.3;
      primaryTotalUnits = roundQty(netSqFt, 2);

      materials.push(
        tileLine,
        buildMaterialLine('adhesive', 'Tile Adhesive (20kg Bag)', `${inputs.adhesiveBedMm || 4}mm bed`, 'BAG', adhesiveBags, 5, 0, overrides, true),
        buildMaterialLine('grout', 'Tile Grout', `${inputs.tileJointMm || 2}mm joint`, 'KG', groutKg, 5, 0, overrides),
      );
      summary = {
        netTileAreaSqFt: roundQty(netSqFt, 2),
        netTileAreaSqM: roundQty(netSqM, 3),
        totalTilesRequired: tileLine.finalQuantity,
        boxesEstimated: Math.ceil(tileLine.finalQuantity / Math.max(1, Number(inputs.tilesPerBox || 4))),
        adhesiveBags: Math.ceil(adhesiveBags * 1.05),
      };
      assumptions.push(`Tile size ${inputs.tileLength || 2}×${inputs.tileWidth || 2} ${tUnit}, wastage ${wastePct}%`);
      break;
    }

    case 'PLUMBING': {
      const bathrooms = Math.max(1, Number(inputs.bathroomCount || 2));
      const kitchens = Math.max(0, Number(inputs.kitchenCount ?? 1));
      const floors = Math.max(1, Number(inputs.floors || 1));
      const pipeRunPerWetAreaM = Number(inputs.pipeRunPerWetAreaM || 18);
      const cpvcMtr = (bathrooms + kitchens) * pipeRunPerWetAreaM * floors;
      const swrMtr = (bathrooms * 12 + kitchens * 6) * floors;
      const fittingsNos = Math.ceil((bathrooms + kitchens) * 18 * floors);
      const solventCans = Math.ceil((cpvcMtr + swrMtr) / 45);
      const wastePct = Number(inputs.wastagePercent ?? 5);
      primaryTotalUnits = roundQty(cpvcMtr + swrMtr, 1);

      materials.push(
        buildMaterialLine('cpvc_pipe', 'CPVC Hot & Cold Water Pipes', `${bathrooms} Bath + ${kitchens} Kitchen × ${floors} Flr`, 'MTR', cpvcMtr, wastePct, 0, overrides),
        buildMaterialLine('swr_pipe', 'UPVC / SWR Drainage Pipes (75/110mm)', 'Soil, waste & vent lines', 'MTR', swrMtr, wastePct, 0, overrides),
        buildMaterialLine('fittings', 'Plumbing Fittings (Elbows, Tees, Valves)', 'Assorted CPVC/SWR fittings', 'NOS', fittingsNos, wastePct, 0, overrides, true),
        buildMaterialLine('solvent', 'Solvent Cement & Sealant', 'Pipe jointing adhesive', 'NOS', solventCans, 0, 0, overrides, true),
      );
      summary = {
        cpvcPipesMtr: roundQty(cpvcMtr * (1 + wastePct / 100), 1),
        swrPipesMtr: roundQty(swrMtr * (1 + wastePct / 100), 1),
        totalFittings: Math.ceil(fittingsNos * (1 + wastePct / 100)),
        wetPoints: (bathrooms + kitchens) * floors,
      };
      assumptions.push(`Estimated ${pipeRunPerWetAreaM}m CPVC supply + 12m SWR per bathroom across ${floors} floor(s)`);
      break;
    }

    case 'ELECTRICAL': {
      const areaSqFt = Number(inputs.builtUpAreaSqFt || 1000);
      const lightPoints = Math.max(1, Number(inputs.lightPoints || Math.ceil(areaSqFt / 60)));
      const powerPoints = Math.max(1, Number(inputs.powerPoints || Math.ceil(areaSqFt / 120)));
      const wire15Mtr = lightPoints * Number(inputs.wirePerLightPointM || 12);
      const wire25Mtr = powerPoints * Number(inputs.wirePerPowerPointM || 16);
      const conduitMtr = Math.ceil((wire15Mtr + wire25Mtr) * 0.42);
      const switchesCount = lightPoints + powerPoints;
      const wastePct = Number(inputs.wastagePercent ?? 5);
      primaryTotalUnits = areaSqFt;

      materials.push(
        buildMaterialLine('wire_15', '1.5 sq.mm Copper Wire (Lighting)', `${lightPoints} lighting points`, 'MTR', wire15Mtr, wastePct, 0, overrides),
        buildMaterialLine('wire_25', '2.5 / 4 sq.mm Copper Wire (Power/AC)', `${powerPoints} power points`, 'MTR', wire25Mtr, wastePct, 0, overrides),
        buildMaterialLine('conduit', 'PVC Conduit Pipes (20/25mm)', 'Concealed wall/slab conduits', 'MTR', conduitMtr, wastePct, 0, overrides),
        buildMaterialLine('switches', 'Modular Switches, Sockets & Boxes', `${switchesCount} points`, 'SET', switchesCount, 3, 0, overrides, true),
      );
      summary = {
        builtUpAreaSqFt: areaSqFt,
        lightingWireMtr: roundQty(wire15Mtr * (1 + wastePct / 100), 1),
        powerWireMtr: roundQty(wire25Mtr * (1 + wastePct / 100), 1),
        pvcConduitMtr: roundQty(conduitMtr * (1 + wastePct / 100), 1),
        totalPoints: switchesCount,
      };
      assumptions.push(`${lightPoints} light points, ${powerPoints} power/AC points for ${areaSqFt} sq.ft area`);
      break;
    }

    case 'CUSTOM':
    default: {
      const customItems: Array<{
        key?: string;
        itemName: string;
        description?: string;
        unit: string;
        baseQuantity: number;
        wastagePercent?: number;
        rate?: number;
        materialId?: string | null;
      }> = Array.isArray(inputs.customItems) ? inputs.customItems : [];
      customItems.forEach((ci, idx) => {
        const k = ci.key || `custom_${idx}`;
        const matLine = buildMaterialLine(
          k,
          ci.itemName || `Custom Item ${idx + 1}`,
          ci.description || '',
          ci.unit || 'NOS',
          Number(ci.baseQuantity || 0),
          Number(ci.wastagePercent ?? inputs.wastagePercent ?? 0),
          Number(ci.rate || 0),
          overrides,
        );
        if (ci.materialId && !matLine.materialId) matLine.materialId = ci.materialId;
        materials.push(matLine);
      });
      const customArea = Number(inputs.customLength || 0) * Number(inputs.customWidth || 1);
      primaryTotalUnits = customArea > 0 ? customArea : Math.max(1, materials.reduce((s, m) => s + m.finalQuantity, 0));
      summary = {
        itemCount: materials.length,
        measuredQuantity: roundQty(primaryTotalUnits, 2),
      };
      assumptions.push('Custom user-configured item quantities, wastage percentages, and rates');
      break;
    }
  }

  const labourInput: CalcLabourLineInput[] = Array.isArray(overrides.labour)
    ? overrides.labour
    : Array.isArray(inputs.labour)
      ? inputs.labour
      : [];

  const labour: CalcLabourLineResult[] = labourInput.map((l) => {
    const workers = Math.max(0, Number(l.workers || 0));
    const wage = Math.max(0, Number(l.dailyWage || 0));
    const days = Math.max(0, Number(l.days || 0));
    const otHrs = Math.max(0, Number(l.overtimeHours || 0));
    const otRate = Math.max(0, Number(l.overtimeRate || 0));
    const totalCost = roundInr(workers * wage * days + otHrs * otRate);
    return { ...l, totalCost };
  });

  const totalMaterialCost = roundInr(materials.reduce((s, m) => s + m.amount, 0));
  const totalLabourCost = roundInr(labour.reduce((s, l) => s + l.totalCost, 0));
  const otherCost = roundInr(Math.max(0, Number(overrides.otherCost ?? inputs.otherCost ?? 0)));
  const subtotal = roundInr(totalMaterialCost + totalLabourCost + otherCost);
  const gstPercent = Math.max(0, Number(overrides.gstPercent ?? inputs.gstPercent ?? 0));
  const gstAmount = roundInr((subtotal * gstPercent) / 100);
  const grandTotal = roundInr(subtotal + gstAmount);
  const labourPerUnit = primaryTotalUnits > 0 ? roundInr(totalLabourCost / primaryTotalUnits) : 0;

  return {
    calculatorType,
    formulaVersion: '1.0',
    summary,
    openingsBreakdown,
    warnings,
    assumptions,
    materials,
    labour,
    totalMaterialCost,
    totalLabourCost,
    otherCost,
    subtotal,
    gstPercent,
    gstAmount,
    grandTotal,
    labourPerUnit,
  };
}
