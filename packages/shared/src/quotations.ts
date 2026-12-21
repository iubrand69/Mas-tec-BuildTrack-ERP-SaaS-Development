import { calculateGstBreakdown, roundMoney } from './index';

export const QUOTATION_UNITS = [
  'Nos.',
  'Sq. Ft.',
  'Sq. Meter',
  'Running Feet',
  'Cubic Feet',
  'Cubic Meter',
  'Kg',
  'Ton',
  'Litre',
  'Hour',
  'Day',
  'Job',
  'Lot',
  'Set',
  'Custom',
] as const;

export const HANDYMAN_SECTIONS = [
  'Visiting & Inspection',
  'Plumbing & Pipework',
  'Electrical & Wiring',
  'Carpentry & Hardware',
  'Installation & Commissioning',
  'Materials & Spare Parts',
  'Transportation & Emergency',
  'Additional & Testing Work',
] as const;

export const CONSTRUCTION_SECTIONS = [
  '1. Site Preparation',
  '2. Excavation',
  '3. Foundation',
  '4. PCC Work',
  '5. RCC Work',
  '6. Reinforcement Steel',
  '7. Shuttering',
  '8. Brick / Block Masonry',
  '9. Plastering',
  '10. Waterproofing',
  '11. Flooring',
  '12. Tiling',
  '13. Plumbing',
  '14. Electrical',
  '15. Doors and Windows',
  '16. Painting',
  '17. False Ceiling',
  '18. Interior Work',
  '19. External Development',
  '20. Other Works',
] as const;

export const RENOVATION_SECTIONS = [
  '1. Demolition',
  '2. Civil Repairs',
  '3. Masonry',
  '4. Plumbing',
  '5. Electrical',
  '6. Waterproofing',
  '7. Flooring',
  '8. Wall and Floor Tiling',
  '9. Painting',
  '10. Carpentry',
  '11. Kitchen Renovation',
  '12. Bathroom Renovation',
  '13. False Ceiling',
  '14. Interior Decoration',
  '15. Doors and Windows',
  '16. Final Cleaning',
  '17. Other Work',
] as const;

export const RENOVATION_ROOMS = [
  'Living Room',
  'Master Bedroom',
  'Bedroom 2',
  'Kitchen',
  'Bathroom 1',
  'Bathroom 2',
  'Balcony',
  'Other Areas',
] as const;

export const QUOTATION_SCOPE_KEYS: Array<{ key: string; label: string }> = [
  { key: 'introduction', label: 'Introduction' },
  { key: 'projectOverview', label: 'Project Overview' },
  { key: 'detailedScope', label: 'Detailed Scope of Work' },
  { key: 'materialSpecs', label: 'Material Specifications' },
  { key: 'brandsQuality', label: 'Brands & Quality Standards' },
  { key: 'executionMethod', label: 'Work Execution Method' },
  { key: 'projectDuration', label: 'Project Duration' },
  { key: 'deliverySchedule', label: 'Delivery Schedule' },
  { key: 'paymentTerms', label: 'Payment Terms' },
  { key: 'advancePayment', label: 'Advance Payment' },
  { key: 'progressPayment', label: 'Progress Payment' },
  { key: 'finalPayment', label: 'Final Payment' },
  { key: 'gstAndTaxes', label: 'GST & Taxes' },
  { key: 'warranty', label: 'Warranty' },
  { key: 'maintenance', label: 'Maintenance' },
  { key: 'exclusions', label: 'Exclusions' },
  { key: 'customerResponsibilities', label: 'Customer Responsibilities' },
  { key: 'siteAccessUtilities', label: 'Site Access & Utilities' },
  { key: 'changeRequests', label: 'Change Requests' },
  { key: 'additionalWorkCharges', label: 'Additional Work Charges' },
  { key: 'cancellationPolicy', label: 'Cancellation Policy' },
  { key: 'delayConditions', label: 'Delay Conditions' },
  { key: 'validity', label: 'Validity of Quotation' },
  { key: 'otherTerms', label: 'Other Terms & Conditions' },
];

export type QuotationDiscountType = 'FIXED' | 'PERCENT';
export type QuotationTaxMode = 'EXCLUSIVE' | 'INCLUSIVE';

export interface QuotationCalcLineInput {
  quantity: number;
  materialRate?: number;
  labourRate?: number;
  equipmentRate?: number;
  unitRate?: number;
  discountType?: QuotationDiscountType;
  discountValue?: number;
  taxRate?: number | null;
  internalMaterialCost?: number;
  internalLabourCost?: number;
  internalEquipmentCost?: number;
}

export interface QuotationCalcOptions {
  defaultGstRate: number;
  taxMode: QuotationTaxMode;
  companyStateCode?: string | null;
  customerStateCode?: string | null;
  transportationCost?: number;
  otherCharges?: number;
  overallDiscountType?: QuotationDiscountType;
  overallDiscountValue?: number;
  roundOffEnabled?: boolean;
  advancePercent?: number;
  advanceAmountOverride?: number | null;
  internalTransportCost?: number;
  overheadCost?: number;
  contingencyCost?: number;
}

export interface QuotationCalcLineOutput {
  unitRate: number;
  lineTotal: number;
  discountAmount: number;
  taxAmount: number;
  finalAmount: number;
  materialTotal: number;
  labourTotal: number;
  equipmentTotal: number;
  internalMaterialTotal: number;
  internalLabourTotal: number;
  internalEquipmentTotal: number;
}

export interface QuotationCalculationResult {
  items: QuotationCalcLineOutput[];
  totalMaterialCost: number;
  totalLabourCost: number;
  totalEquipmentCost: number;
  transportationCost: number;
  otherCharges: number;
  subtotal: number;
  itemDiscountTotal: number;
  overallDiscountAmount: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  roundOffAmount: number;
  grandTotal: number;
  advanceAmount: number;
  balanceAmount: number;
  internalMaterialCost: number;
  internalLabourCost: number;
  internalEquipmentCost: number;
  internalTransportCost: number;
  overheadCost: number;
  contingencyCost: number;
  estimatedTotalCost: number;
  expectedProfitAmount: number;
  expectedProfitMargin: number;
}

export function calculateQuotationTotals(
  rawItems: QuotationCalcLineInput[],
  opts: QuotationCalcOptions,
): QuotationCalculationResult {
  const defaultGst = Math.max(0, Number(opts.defaultGstRate ?? 0));
  const transport = Math.max(0, Number(opts.transportationCost ?? 0));
  const other = Math.max(0, Number(opts.otherCharges ?? 0));

  let totalMaterialCost = 0;
  let totalLabourCost = 0;
  let totalEquipmentCost = 0;
  let subtotalBeforeItemDiscount = 0;
  let itemDiscountTotal = 0;
  let intMatTotal = 0;
  let intLabTotal = 0;
  let intEqpTotal = 0;

  const intermediate = rawItems.map((it) => {
    const qty = Math.max(0, Number(it.quantity ?? 0));
    const matRate = Math.max(0, Number(it.materialRate ?? 0));
    const labRate = Math.max(0, Number(it.labourRate ?? 0));
    const eqpRate = Math.max(0, Number(it.equipmentRate ?? 0));
    const componentSum = roundMoney(matRate + labRate + eqpRate);
    const unitRate =
      it.unitRate !== undefined && it.unitRate !== null && Number(it.unitRate) > 0 && componentSum === 0
        ? roundMoney(Number(it.unitRate))
        : componentSum > 0
          ? componentSum
          : roundMoney(Math.max(0, Number(it.unitRate ?? 0)));

    const lineTotal = roundMoney(qty * unitRate);
    const matTot = roundMoney(qty * matRate);
    const labTot = roundMoney(qty * labRate);
    const eqpTot = roundMoney(qty * eqpRate);

    const dType: QuotationDiscountType = it.discountType === 'PERCENT' ? 'PERCENT' : 'FIXED';
    const dVal = Math.max(0, Number(it.discountValue ?? 0));
    const discountAmount =
      dType === 'PERCENT'
        ? roundMoney((lineTotal * Math.min(100, dVal)) / 100)
        : roundMoney(Math.min(lineTotal, dVal));

    const netAfterItemDiscount = roundMoney(lineTotal - discountAmount);
    const effTaxRate =
      it.taxRate !== undefined && it.taxRate !== null ? Math.max(0, Number(it.taxRate)) : defaultGst;

    const iMat = roundMoney(qty * Math.max(0, Number(it.internalMaterialCost ?? matRate)));
    const iLab = roundMoney(qty * Math.max(0, Number(it.internalLabourCost ?? labRate)));
    const iEqp = roundMoney(qty * Math.max(0, Number(it.internalEquipmentCost ?? eqpRate)));

    totalMaterialCost = roundMoney(totalMaterialCost + matTot);
    totalLabourCost = roundMoney(totalLabourCost + labTot);
    totalEquipmentCost = roundMoney(totalEquipmentCost + eqpTot);
    subtotalBeforeItemDiscount = roundMoney(subtotalBeforeItemDiscount + lineTotal);
    itemDiscountTotal = roundMoney(itemDiscountTotal + discountAmount);
    intMatTotal = roundMoney(intMatTotal + iMat);
    intLabTotal = roundMoney(intLabTotal + iLab);
    intEqpTotal = roundMoney(intEqpTotal + iEqp);

    return {
      unitRate,
      lineTotal,
      discountAmount,
      netAfterItemDiscount,
      effTaxRate,
      matTot,
      labTot,
      eqpTot,
      iMat,
      iLab,
      iEqp,
    };
  });

  const subtotalAfterItemDiscount = roundMoney(
    subtotalBeforeItemDiscount - itemDiscountTotal + transport + other,
  );

  const oDiscType: QuotationDiscountType =
    opts.overallDiscountType === 'PERCENT' ? 'PERCENT' : 'FIXED';
  const oDiscVal = Math.max(0, Number(opts.overallDiscountValue ?? 0));
  const overallDiscountAmount =
    oDiscType === 'PERCENT'
      ? roundMoney((subtotalAfterItemDiscount * Math.min(100, oDiscVal)) / 100)
      : roundMoney(Math.min(subtotalAfterItemDiscount, oDiscVal));

  const discountRatio =
    subtotalAfterItemDiscount > 0
      ? Math.max(0, (subtotalAfterItemDiscount - overallDiscountAmount) / subtotalAfterItemDiscount)
      : 1;

  let taxableAmount = 0;
  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  const itemOutputs: QuotationCalcLineOutput[] = intermediate.map((row) => {
    const netAfterAll = roundMoney(row.netAfterItemDiscount * discountRatio);
    let baseForTax = netAfterAll;
    if (opts.taxMode === 'INCLUSIVE' && row.effTaxRate > 0) {
      baseForTax = roundMoney(netAfterAll / (1 + row.effTaxRate / 100));
    }
    const gst = calculateGstBreakdown(
      baseForTax,
      row.effTaxRate,
      opts.companyStateCode,
      opts.customerStateCode,
    );

    taxableAmount = roundMoney(taxableAmount + gst.taxableAmount);
    cgstAmount = roundMoney(cgstAmount + gst.cgstAmount);
    sgstAmount = roundMoney(sgstAmount + gst.sgstAmount);
    igstAmount = roundMoney(igstAmount + gst.igstAmount);

    const lineTaxExclusiveBase =
      opts.taxMode === 'INCLUSIVE' && row.effTaxRate > 0
        ? roundMoney(row.netAfterItemDiscount / (1 + row.effTaxRate / 100))
        : row.netAfterItemDiscount;
    const lineOnlyTax = roundMoney((lineTaxExclusiveBase * row.effTaxRate) / 100);
    const finalAmount =
      opts.taxMode === 'INCLUSIVE'
        ? row.netAfterItemDiscount
        : roundMoney(row.netAfterItemDiscount + lineOnlyTax);

    return {
      unitRate: row.unitRate,
      lineTotal: row.lineTotal,
      discountAmount: row.discountAmount,
      taxAmount: lineOnlyTax,
      finalAmount,
      materialTotal: row.matTot,
      labourTotal: row.labTot,
      equipmentTotal: row.eqpTot,
      internalMaterialTotal: row.iMat,
      internalLabourTotal: row.iLab,
      internalEquipmentTotal: row.iEqp,
    };
  });

  // Apply GST on transport + other charges proportionally after overall discount
  const extraAfterDiscount = roundMoney((transport + other) * discountRatio);
  if (extraAfterDiscount > 0) {
    const extraBase =
      opts.taxMode === 'INCLUSIVE' && defaultGst > 0
        ? roundMoney(extraAfterDiscount / (1 + defaultGst / 100))
        : extraAfterDiscount;
    const extraGst = calculateGstBreakdown(
      extraBase,
      defaultGst,
      opts.companyStateCode,
      opts.customerStateCode,
    );
    taxableAmount = roundMoney(taxableAmount + extraGst.taxableAmount);
    cgstAmount = roundMoney(cgstAmount + extraGst.cgstAmount);
    sgstAmount = roundMoney(sgstAmount + extraGst.sgstAmount);
    igstAmount = roundMoney(igstAmount + extraGst.igstAmount);
  }

  const totalTax = roundMoney(cgstAmount + sgstAmount + igstAmount);
  const rawGrandTotal = roundMoney(taxableAmount + totalTax);
  const roundOffEnabled = opts.roundOffEnabled !== false;
  const grandTotal = roundOffEnabled ? Math.round(rawGrandTotal) : rawGrandTotal;
  const roundOffAmount = roundMoney(grandTotal - rawGrandTotal);

  const advanceAmount =
    opts.advanceAmountOverride !== undefined &&
    opts.advanceAmountOverride !== null &&
    Number(opts.advanceAmountOverride) > 0
      ? roundMoney(Math.min(grandTotal, Number(opts.advanceAmountOverride)))
      : roundMoney((grandTotal * Math.max(0, Math.min(100, Number(opts.advancePercent ?? 0)))) / 100);
  const balanceAmount = roundMoney(Math.max(0, grandTotal - advanceAmount));

  const internalTransportCost = roundMoney(
    Math.max(0, Number(opts.internalTransportCost ?? transport)),
  );
  const overheadCost = roundMoney(Math.max(0, Number(opts.overheadCost ?? 0)));
  const contingencyCost = roundMoney(Math.max(0, Number(opts.contingencyCost ?? 0)));
  const estimatedTotalCost = roundMoney(
    intMatTotal + intLabTotal + intEqpTotal + internalTransportCost + overheadCost + contingencyCost,
  );
  const expectedProfitAmount = roundMoney(taxableAmount - estimatedTotalCost);
  const expectedProfitMargin =
    taxableAmount > 0 ? roundMoney((expectedProfitAmount / taxableAmount) * 100) : 0;

  return {
    items: itemOutputs,
    totalMaterialCost,
    totalLabourCost,
    totalEquipmentCost,
    transportationCost: roundMoney(transport),
    otherCharges: roundMoney(other),
    subtotal: roundMoney(subtotalBeforeItemDiscount + transport + other),
    itemDiscountTotal,
    overallDiscountAmount,
    taxableAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalTax,
    roundOffAmount,
    grandTotal,
    advanceAmount,
    balanceAmount,
    internalMaterialCost: intMatTotal,
    internalLabourCost: intLabTotal,
    internalEquipmentCost: intEqpTotal,
    internalTransportCost,
    overheadCost,
    contingencyCost,
    estimatedTotalCost,
    expectedProfitAmount,
    expectedProfitMargin,
  };
}

export type TurnkeyScopeStatus =
  | 'INCLUDED'
  | 'EXCLUDED'
  | 'OPTIONAL_UPGRADE'
  | 'SEPARATELY_CHARGED'
  | 'CLIENT_SUPPLIED';

export const TURNKEY_SCOPE_STATUSES: Array<{ value: TurnkeyScopeStatus; label: string }> = [
  { value: 'INCLUDED', label: 'Included in Per Sq. Ft. Rate' },
  { value: 'EXCLUDED', label: 'Excluded from Contract' },
  { value: 'OPTIONAL_UPGRADE', label: 'Optional Upgrade' },
  { value: 'SEPARATELY_CHARGED', label: 'Separately Charged' },
  { value: 'CLIENT_SUPPLIED', label: 'Client Supplied' },
];

export interface TurnkeyScopeStageDef {
  stageOrder: number;
  stageCode: string;
  stageTitle: string;
  items: string[];
}

export const TURNKEY_SCOPE_STAGES: TurnkeyScopeStageDef[] = [
  {
    stageOrder: 1,
    stageCode: 'STAGE_1_FOUNDATION',
    stageTitle: 'Stage 1 – Site Preparation & Foundation',
    items: [
      'Site clearing',
      'Excavation',
      'Earthwork',
      'PCC',
      'Foundation footing',
      'RCC foundation',
      'Reinforcement steel',
      'Shuttering and formwork',
      'Foundation masonry',
      'Anti-termite treatment, if specified',
      'Backfilling',
      'Foundation waterproofing, if specified',
    ],
  },
  {
    stageOrder: 2,
    stageCode: 'STAGE_2_RCC',
    stageTitle: 'Stage 2 – Structural RCC Work',
    items: [
      'RCC columns',
      'RCC beams',
      'RCC slabs',
      'Staircase RCC',
      'Lintels',
      'Chajjas',
      'Reinforcement steel',
      'Binding wire',
      'Shuttering',
      'Concrete',
      'Curing',
    ],
  },
  {
    stageOrder: 3,
    stageCode: 'STAGE_3_MASONRY',
    stageTitle: 'Stage 3 – Masonry & Wall Construction',
    items: [
      'External walls',
      'Internal partition walls',
      'Laterite stone masonry',
      'Concrete blocks',
      'Brickwork',
      'Mortar',
      'Wall openings',
      'Parapet walls',
    ],
  },
  {
    stageOrder: 4,
    stageCode: 'STAGE_4_PLASTERING',
    stageTitle: 'Stage 4 – Plastering & Waterproofing',
    items: [
      'Internal wall plaster',
      'External wall plaster',
      'Ceiling plaster',
      'Bathroom waterproofing',
      'Terrace waterproofing',
      'Balcony waterproofing',
      'Kitchen wet-area waterproofing',
      'Wall putty',
      'Surface preparation',
    ],
  },
  {
    stageOrder: 5,
    stageCode: 'STAGE_5_FLOORING',
    stageTitle: 'Stage 5 – Flooring & Tiling',
    items: [
      'Living room flooring',
      'Bedroom flooring',
      'Kitchen flooring',
      'Bathroom floor tiles',
      'Bathroom wall tiles',
      'Balcony tiles',
      'Staircase tiles or stone',
      'Skirting',
      'Tile adhesive',
      'Grouting',
      'Installation and polishing where applicable',
    ],
  },
  {
    stageOrder: 6,
    stageCode: 'STAGE_6_DOORS_WINDOWS',
    stageTitle: 'Stage 6 – Doors & Windows',
    items: [
      'Main entrance door',
      'Bedroom doors',
      'Bathroom doors',
      'Door frames',
      'Door shutters',
      'UPVC / Aluminium / Wooden windows as selected',
      'Window frames',
      'Glass',
      'Grills, if specified',
      'Locks',
      'Hinges',
      'Handles',
      'Other agreed hardware and installation',
    ],
  },
  {
    stageOrder: 7,
    stageCode: 'STAGE_7_ELECTRICAL',
    stageTitle: 'Stage 7 – Electrical Work',
    items: [
      'Electrical wiring',
      'Conduits',
      'Switch boxes',
      'Modular switches',
      'Sockets',
      'Distribution board',
      'MCB',
      'RCCB / ELCB',
      'Earthing',
      'Lighting points',
      'Fan points',
      'Exhaust fan points',
      'Light fixtures, decorative lights, fans & appliances',
      'Installation and testing',
    ],
  },
  {
    stageOrder: 8,
    stageCode: 'STAGE_8_PLUMBING',
    stageTitle: 'Stage 8 – Plumbing & Sanitary Work',
    items: [
      'Water supply pipelines',
      'Drainage pipelines',
      'CPVC / UPVC / PVC pipes as specified',
      'Plumbing fittings',
      'Bathroom sanitary fixtures',
      'Wash basins',
      'Water closets',
      'Flush tanks',
      'Showers',
      'Mixers',
      'Health faucets',
      'Kitchen sink',
      'Floor traps',
      'Water tank connections',
      'Pump connections',
      'Water tanks, pumps, geysers & premium sanitary accessories',
      'Installation and testing',
    ],
  },
  {
    stageOrder: 9,
    stageCode: 'STAGE_9_CEILING_INTERIOR',
    stageTitle: 'Stage 9 – Ceiling & Interior Finishing',
    items: [
      'Gypsum ceiling, if specified',
      'POP work',
      'False ceiling framework',
      'Ceiling finishing',
      'Agreed decorative wall panels',
      'Kitchen cabinets, if selected',
      'Wardrobes, if selected',
      'Interior carpentry, if selected',
      'Hardware installation',
    ],
  },
  {
    stageOrder: 10,
    stageCode: 'STAGE_10_PAINTING',
    stageTitle: 'Stage 10 – Painting & Final Finishing',
    items: [
      'Interior primer',
      'Exterior primer',
      'Wall putty',
      'Interior emulsion',
      'Exterior weatherproof paint',
      'Enamel painting',
      'Wood polishing',
      'Texture finish, if specified',
      'Final touch-up',
      'Cleaning',
    ],
  },
  {
    stageOrder: 11,
    stageCode: 'STAGE_11_EXTERNAL',
    stageTitle: 'Stage 11 – External Development',
    items: [
      'Compound wall, if included',
      'Main gate, if included',
      'External paving, if included',
      'Rainwater drainage',
      'External plumbing',
      'External electrical work',
      'Landscaping, if included',
      'Site finishing',
    ],
  },
  {
    stageOrder: 12,
    stageCode: 'STAGE_12_HANDOVER',
    stageTitle: 'Stage 12 – Testing & Final Handover',
    items: [
      'Electrical testing',
      'Plumbing pressure testing',
      'Drainage testing',
      'Waterproofing checks',
      'Door and window inspection',
      'Finishing inspection',
      'Snag list preparation',
      'Rectification of agreed defects',
      'Final cleaning',
      'Customer inspection',
      'Handover documentation',
      'Warranty documents',
      'Final key handover',
    ],
  },
];

export const TURNKEY_DEFAULT_EXCLUSIONS: string[] = [
  'Land purchase',
  'Government approval and statutory fees',
  'Architect and structural consultant fees',
  'Borewell',
  'Utility connection charges',
  'External government infrastructure',
  'Loose furniture',
  'Home appliances',
  'Solar systems',
  'Air-conditioning equipment',
  'Lift installation',
  'Premium decorative lighting',
  'Boundary wall and landscaping if not selected',
  'Unforeseen ground conditions',
  'Work outside the approved drawings',
];

export const TURNKEY_DEFAULT_MILESTONES: Array<{ milestone: string; percent: number }> = [
  { milestone: 'Agreement and Booking', percent: 10 },
  { milestone: 'Foundation Completion', percent: 15 },
  { milestone: 'Plinth Completion', percent: 10 },
  { milestone: 'Ground Floor RCC', percent: 15 },
  { milestone: 'First Floor RCC', percent: 15 },
  { milestone: 'Masonry Completion', percent: 10 },
  { milestone: 'Plastering and Waterproofing', percent: 10 },
  { milestone: 'Flooring, Electrical and Plumbing', percent: 10 },
  { milestone: 'Final Finishing and Handover', percent: 5 },
];

export const TURNKEY_COST_HEADS = [
  { key: 'materialCost', label: 'Material Cost' },
  { key: 'labourCost', label: 'Labour Cost' },
  { key: 'electricalCost', label: 'Electrical Cost' },
  { key: 'plumbingCost', label: 'Plumbing Cost' },
  { key: 'flooringCost', label: 'Flooring Cost' },
  { key: 'doorsWindowsCost', label: 'Doors & Windows Cost' },
  { key: 'finishingCost', label: 'Finishing Cost' },
  { key: 'contractorPayments', label: 'Contractor Payments' },
  { key: 'otherExpenses', label: 'Other Expenses' },
] as const;

export function buildDefaultTurnkeyScopeMatrix(): Array<{
  stageCode: string;
  stageTitle: string;
  itemName: string;
  status: TurnkeyScopeStatus;
  notes: string;
}> {
  const rows: Array<{
    stageCode: string;
    stageTitle: string;
    itemName: string;
    status: TurnkeyScopeStatus;
    notes: string;
  }> = [];
  for (const st of TURNKEY_SCOPE_STAGES) {
    for (const itemName of st.items) {
      rows.push({
        stageCode: st.stageCode,
        stageTitle: st.stageTitle,
        itemName,
        status: 'INCLUDED',
        notes: '',
      });
    }
  }
  return rows;
}

