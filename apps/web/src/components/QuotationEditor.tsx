'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRightCircle,
  Building,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  GitBranch,
  Hammer,
  Lock,
  Mail,
  MessageSquare,
  Paperclip,
  Plus,
  Printer,
  Save,
  Send,
  Trash2,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  amountInWordsINR,
  buildDefaultTurnkeyScopeMatrix,
  calculateQuotationTotals,
  CONSTRUCTION_SECTIONS,
  HANDYMAN_SECTIONS,
  Permission,
  QUOTATION_SCOPE_KEYS,
  QUOTATION_UNITS,
  RENOVATION_ROOMS,
  RENOVATION_SECTIONS,
  TURNKEY_COST_HEADS,
  TURNKEY_DEFAULT_EXCLUSIONS,
  TURNKEY_DEFAULT_MILESTONES,
} from '@buildtrack/shared';
import { apiFetch, CONSTRUCTION_MATERIAL_PRESETS, formatDate, formatINR } from '@/lib/api';
import { useAuth } from './AuthContext';
import { downloadQuotationPdf, QuotationPrintModal } from './QuotationPrintModal';
import { TurnkeyPackageBuilder, TurnkeyPackageState } from './TurnkeyPackageBuilder';

type Division = 'HANDYMAN' | 'NEW_CONSTRUCTION' | 'RENOVATION';

interface EditorSection {
  tempId: string;
  title: string;
  roomName: string;
  sectionType: 'WORK' | 'ROOM';
  notes: string;
}

interface EditorItem {
  sectionTempId: string;
  workCategory: string;
  itemCode: string;
  description: string;
  specifications: string;
  brandMaterial: string;
  sizeDimensions: string;
  unit: string;
  customUnit: string;
  quantity: number;
  materialRate: number;
  labourRate: number;
  equipmentRate: number;
  unitRate: number;
  discountType: 'FIXED' | 'PERCENT';
  discountValue: number;
  taxRate: string;
  internalMaterialCost: number;
  internalLabourCost: number;
  internalEquipmentCost: number;
  warrantyText: string;
  existingCondition: string;
  proposedWork: string;
  colorFinish: string;
  notes: string;
  materialId?: string;
  sourceBoqRef?: string;
  itemMode?: 'MANPOWER' | 'FULL';
  showExtras?: boolean;
  showBrandSize?: boolean;
  showSplitRates?: boolean;
  showDiscountTax?: boolean;
  showWarrantyNotes?: boolean;
}

interface PresetDef {
  key: string;
  label: string;
  section: string;
  description: string;
  unit: string;
  isManpower?: boolean;
}

const DIVISION_PRESETS: Record<Division, PresetDef[]> = {
  NEW_CONSTRUCTION: [
    { key: 'nc-jcb', label: 'JCB / Site Cleaning', section: '1. Site Preparation', description: 'JCB & Site Cleaning Work', unit: 'Hour' },
    { key: 'nc-excavation', label: 'Excavation', section: '2. Excavation', description: 'Foundation Excavation & Earthwork', unit: 'Cubic Feet' },
    { key: 'nc-foundation', label: 'Foundation & PCC', section: '3. Foundation', description: 'Foundation & PCC Concrete Work', unit: 'Cubic Feet' },
    { key: 'nc-rcc', label: 'RCC & Shuttering', section: '5. RCC Work', description: 'RCC Slab, Beam & Column Work', unit: 'Cubic Feet' },
    { key: 'nc-steel', label: 'Steel Work', section: '6. Reinforcement Steel', description: 'TMT Steel Supply & Binding', unit: 'Kg' },
    { key: 'nc-masonry', label: 'Brick / Block Masonry', section: '8. Brick / Block Masonry', description: 'Brick / Block Wall Masonry', unit: 'Sq. Ft.' },
    { key: 'nc-plaster', label: 'Plastering', section: '9. Plastering', description: 'Internal & External Plastering', unit: 'Sq. Ft.' },
    { key: 'nc-waterproof', label: 'Waterproofing', section: '10. Waterproofing', description: 'Bathroom & Terrace Waterproofing', unit: 'Sq. Ft.' },
    { key: 'nc-tiling', label: 'Flooring & Tiling', section: '12. Tiling', description: 'Floor & Wall Tiles Supply + Fixing', unit: 'Sq. Ft.' },
    { key: 'nc-plumbing', label: 'Plumbing', section: '13. Plumbing', description: 'Complete Plumbing & Sanitary Work', unit: 'Job' },
    { key: 'nc-electrical', label: 'Electrical', section: '14. Electrical', description: 'Concealed Electrical Wiring & Fittings', unit: 'Job' },
    { key: 'nc-doors', label: 'Doors & Windows', section: '15. Doors and Windows', description: 'Doors, Frames & Window Frames', unit: 'Nos.' },
    { key: 'nc-painting', label: 'Painting', section: '16. Painting', description: 'Putty, Primer & Emulsion Painting', unit: 'Sq. Ft.' },
    { key: 'nc-ceiling', label: 'False Ceiling', section: '17. False Ceiling', description: 'Gypsum / POP False Ceiling', unit: 'Sq. Ft.' },
    { key: 'nc-mason', label: 'Mason (Days)', section: 'Primary Scope', description: 'Mason Manpower', unit: 'Day', isManpower: true },
    { key: 'nc-helper', label: 'Helper (Days)', section: 'Primary Scope', description: 'Helper Manpower', unit: 'Day', isManpower: true },
  ],
  RENOVATION: [
    { key: 'rn-demo', label: 'Demolition & Debris', section: '1. Demolition', description: 'Demolition & Debris Removal', unit: 'Job' },
    { key: 'rn-civil', label: 'Civil Repairs', section: '2. Civil Repairs', description: 'Civil Repairs & Patch Masonry', unit: 'Sq. Ft.' },
    { key: 'rn-plumbing', label: 'Plumbing', section: '4. Plumbing', description: 'Plumbing Pipe & Fitting Replacement', unit: 'Job' },
    { key: 'rn-elec', label: 'Electrical', section: '5. Electrical', description: 'Electrical Rewiring & Switchboards', unit: 'Job' },
    { key: 'rn-wp', label: 'Waterproofing', section: '6. Waterproofing', description: 'Bathroom / Wet Area Waterproofing', unit: 'Sq. Ft.' },
    { key: 'rn-tiling', label: 'Floor & Wall Tiling', section: '8. Wall and Floor Tiling', description: 'Tiles Removal & New Tiling', unit: 'Sq. Ft.' },
    { key: 'rn-paint', label: 'Painting', section: '9. Painting', description: 'Interior Painting & Polishing', unit: 'Sq. Ft.' },
    { key: 'rn-carpentry', label: 'Carpentry / Kitchen', section: '10. Carpentry', description: 'Modular Kitchen & Wardrobe Work', unit: 'Sq. Ft.' },
    { key: 'rn-ceiling', label: 'False Ceiling', section: '13. False Ceiling', description: 'False Ceiling & Lighting Cutouts', unit: 'Sq. Ft.' },
    { key: 'rn-clean', label: 'Final Cleaning', section: '16. Final Cleaning', description: 'Post-Renovation Deep Cleaning', unit: 'Job' },
    { key: 'rn-mason', label: 'Mason (Days)', section: 'Primary Scope', description: 'Mason Manpower', unit: 'Day', isManpower: true },
    { key: 'rn-helper', label: 'Helper (Days)', section: 'Primary Scope', description: 'Helper Manpower', unit: 'Day', isManpower: true },
  ],
  HANDYMAN: [
    { key: 'hm-visit', label: 'Visiting / Inspection', section: 'Primary Scope', description: 'Site Visit & Inspection Charges', unit: 'Job', isManpower: true },
    { key: 'hm-plumb', label: 'Plumbing Repair', section: 'Plumbing', description: 'Pipe / Tap / Leakage Repair', unit: 'Job' },
    { key: 'hm-elec', label: 'Electrical Repair', section: 'Electrical', description: 'Switch / Wiring / MCB Repair', unit: 'Job' },
    { key: 'hm-carp', label: 'Carpentry / Lock', section: 'Carpentry', description: 'Door / Lock / Hinge Repair', unit: 'Job' },
    { key: 'hm-paint', label: 'Painting Touch-up', section: 'Painting', description: 'Wall Patch & Paint Touch-up', unit: 'Sq. Ft.' },
    { key: 'hm-mason', label: 'Mason (Days)', section: 'Primary Scope', description: 'Mason Manpower', unit: 'Day', isManpower: true },
    { key: 'hm-helper', label: 'Helper (Days)', section: 'Primary Scope', description: 'Helper Manpower', unit: 'Day', isManpower: true },
  ],
};

const emptyItem = (sectionTempId = '', workCategory = 'General'): EditorItem => ({
  sectionTempId,
  workCategory,
  itemCode: '',
  description: '',
  specifications: '',
  brandMaterial: '',
  sizeDimensions: '',
  unit: 'Nos.',
  customUnit: '',
  quantity: 1,
  materialRate: 0,
  labourRate: 0,
  equipmentRate: 0,
  unitRate: 0,
  discountType: 'FIXED',
  discountValue: 0,
  taxRate: '',
  internalMaterialCost: 0,
  internalLabourCost: 0,
  internalEquipmentCost: 0,
  warrantyText: '',
  existingCondition: '',
  proposedWork: '',
  colorFinish: '',
  notes: '',
  itemMode: 'FULL',
  showExtras: false,
});

const emptyManpowerItem = (sectionTempId = '', role = 'Manpower'): EditorItem => ({
  ...emptyItem(sectionTempId, role),
  unit: 'Day',
  quantity: 1,
  itemMode: 'MANPOWER',
  showExtras: false,
});

const MANPOWER_REGEX =
  /mason|helper|labour|labor|painter|plumber|electrician|carpenter|welder|foreman|supervisor|worker|manpower|fitter|tiler/i;

function resolveItemMode(it: EditorItem): 'MANPOWER' | 'FULL' {
  if (it.itemMode) return it.itemMode;
  if (
    Number(it.materialRate) === 0 &&
    Number(it.equipmentRate) === 0 &&
    !it.brandMaterial &&
    !it.sizeDimensions &&
    !it.warrantyText &&
    (MANPOWER_REGEX.test(`${it.workCategory} ${it.description}`) || ['Day', 'Hour'].includes(it.unit))
  ) {
    return 'MANPOWER';
  }
  return 'FULL';
}

export function QuotationEditor({
  quotationId,
  initialMode = 'QUOTATION',
  initialTemplateId,
  initialTurnkey = false,
}: {
  quotationId?: string;
  initialMode?: 'ESTIMATE' | 'QUOTATION';
  initialTemplateId?: string;
  initialTurnkey?: boolean;
}) {
  const router = useRouter();
  const { user, hasPermission } = useAuth();
  const allowCosting = user?.isSuperAdmin || hasPermission(Permission.QUOTATIONS_COSTING_READ);
  const today = new Date().toISOString().slice(0, 10);

  const [loading, setLoading] = useState(Boolean(quotationId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'BUILDER' | 'INTERNAL' | 'TERMS' | 'ATTACHMENTS' | 'REVISIONS'>('BUILDER');
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [decisionModal, setDecisionModal] = useState<'ACCEPTED' | 'REJECTED' | 'UNDER_NEGOTIATION' | null>(null);
  const [decisionName, setDecisionName] = useState('');
  const [decisionEmail, setDecisionEmail] = useState('');
  const [decisionComments, setDecisionComments] = useState('');
  const [decisionFollowUpDate, setDecisionFollowUpDate] = useState('');
  const [decisionSubmitting, setDecisionSubmitting] = useState(false);

  // Master data
  const [companySettings, setCompanySettings] = useState<any>(null);
  const [customers, setCustomers] = useState<any[]>([]);
  const [importSources, setImportSources] = useState<any>({
    materials: [],
    serviceCatalog: [],
    labourRates: [],
    boqSources: [],
    clientMaterialSchedules: [],
  });
  const [templates, setTemplates] = useState<any[]>([]);
  const [companyTerms, setCompanyTerms] = useState<any[]>([]);

  // Loaded server quotation record (when editing)
  const [savedRecord, setSavedRecord] = useState<any | null>(null);

  // Form state
  const [docMode, setDocMode] = useState<'ESTIMATE' | 'QUOTATION'>(initialMode);
  const [division, setDivision] = useState<Division>(initialTurnkey ? 'NEW_CONSTRUCTION' : 'HANDYMAN');
  const [quotationDate, setQuotationDate] = useState(today);
  const [validUntil, setValidUntil] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [projectName, setProjectName] = useState('');
  const [projectLocation, setProjectLocation] = useState('');
  const [customerReference, setCustomerReference] = useState('');
  const [subject, setSubject] = useState(
    initialTurnkey ? 'Foundation to Final Handover — Complete Turnkey Construction Quotation' : '',
  );
  const [description, setDescription] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [pricingFormat, setPricingFormat] = useState<
    'DETAILED' | 'SUMMARY' | 'ITEM_WISE' | 'LABOUR_ONLY' | 'MATERIAL_ONLY' | 'LUMP_SUM' | 'TURNKEY_SQFT'
  >(initialTurnkey ? 'TURNKEY_SQFT' : 'DETAILED');
  const [isTurnkeyPackage, setIsTurnkeyPackage] = useState<boolean>(initialTurnkey);
  const [materialSpecScheduleId, setMaterialSpecScheduleId] = useState<string>('');
  const [turnkeyPackage, setTurnkeyPackage] = useState<TurnkeyPackageState>(() => ({
    chargeableAreaSqFt: 3500,
    ratePerSqFt: 2000,
    approvedAdditionalWork: 0,
    additionalWorkDescription: '',
    buildingType: 'Residential Villa (G+1)',
    numberOfFloors: 2,
    floorAreas: [
      { floor: 'Ground Floor', areaSqFt: 1850 },
      { floor: 'First Floor', areaSqFt: 1650 },
    ],
    projectDuration: '12 Months from Commencement',
    warrantyPeriod: '10 Years Structural Warranty / 1 Year Waterproofing',
    defectLiabilityTerms: '12 Months Defect Liability Period after Final Key Handover',
    electricalInclusionsNote: 'Concealed FR-LSH wiring, modular switches & DB included; light fixtures, fans & appliances excluded unless selected.',
    plumbingInclusionsNote: 'CPVC/SWR concealed plumbing & standard sanitary fixtures included; overhead tank, booster pump & geysers as specified.',
    scopeMatrix: buildDefaultTurnkeyScopeMatrix(),
    exclusionsMatrix: TURNKEY_DEFAULT_EXCLUSIONS.map((itemName) => ({
      itemName,
      status: 'EXCLUDED',
      notes: '',
    })),
    internalBreakdown: {
      materialCost: 0,
      labourCost: 0,
      electricalCost: 0,
      plumbingCost: 0,
      flooringCost: 0,
      doorsWindowsCost: 0,
      finishingCost: 0,
      contractorPayments: 0,
      otherExpenses: 0,
    },
  }));

  // Customer selection or inline new customer
  const [customerMode, setCustomerMode] = useState<'EXISTING' | 'NEW'>('EXISTING');
  const [customerId, setCustomerId] = useState('');
  const [newCustomer, setNewCustomer] = useState({
    name: '',
    customerType: 'INDIVIDUAL',
    companyName: '',
    contactPerson: '',
    phone: '',
    whatsappPhone: '',
    email: '',
    gstin: '',
    pan: '',
    stateCode: '27',
    billingAddress: '',
    siteAddress: '',
    city: '',
    pinCode: '',
    country: 'India',
    notes: '',
    additionalContacts: [] as Array<{ name: string; phone: string; email: string }>,
    additionalAddresses: [] as Array<{ label: string; address: string }>,
  });

  // Division details
  const [divisionDetails, setDivisionDetails] = useState<Record<string, any>>({});

  // Sections & items
  const [sections, setSections] = useState<EditorSection[]>([
    { tempId: 'sec-1', title: initialTurnkey ? 'Turnkey Construction Package' : 'Primary Scope', roomName: '', sectionType: 'WORK', notes: '' },
  ]);
  const [items, setItems] = useState<EditorItem[]>(() =>
    initialTurnkey
      ? [
          {
            ...emptyItem('sec-1', 'Turnkey All-Inclusive Construction'),
            itemCode: 'TURNKEY-BASE',
            description: 'Complete Turnkey Construction (Foundation to Final Handover) — All-Inclusive Rate per Sq. Ft.',
            unit: 'Sq. Ft.',
            quantity: 3500,
            unitRate: 2000,
            materialRate: 1200,
            labourRate: 800,
          },
        ]
      : [emptyItem('sec-1', 'General')],
  );

  // Pricing & GST
  const [taxMode, setTaxMode] = useState<'EXCLUSIVE' | 'INCLUSIVE'>('EXCLUSIVE');
  const [gstRate, setGstRate] = useState(18);
  const [roundOffEnabled, setRoundOffEnabled] = useState(true);
  const [overallDiscountType, setOverallDiscountType] = useState<'FIXED' | 'PERCENT'>('FIXED');
  const [overallDiscountValue, setOverallDiscountValue] = useState(0);
  const [transportationCost, setTransportationCost] = useState(0);
  const [otherCharges, setOtherCharges] = useState(0);
  const [advancePercent, setAdvancePercent] = useState(initialTurnkey ? 10 : 30);
  const [paymentSchedule, setPaymentSchedule] = useState<Array<{ milestone: string; percent: number }>>(() =>
    initialTurnkey
      ? [...TURNKEY_DEFAULT_MILESTONES]
      : [
          { milestone: 'Advance on Acceptance', percent: 30 },
          { milestone: 'Material & Execution Progress', percent: 50 },
          { milestone: 'Final Handover', percent: 20 },
        ],
  );

  // Internal costing (Admin Only)
  const [internalTransportCost, setInternalTransportCost] = useState(0);
  const [overheadCost, setOverheadCost] = useState(0);
  const [contingencyCost, setContingencyCost] = useState(0);

  // Scope & Terms
  const [scopeSections, setScopeSections] = useState<Record<string, string>>({});
  const [customClauses, setCustomClauses] = useState<Array<{ title: string; content: string }>>([]);

  // Attachments & Revision form
  const [attTitle, setAttTitle] = useState('');
  const [attCategory, setAttCategory] = useState('DRAWING');
  const [attIncludePdf, setAttIncludePdf] = useState(true);
  const [revisionReason, setRevisionReason] = useState('');

  // Follow-up
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpNotes, setFollowUpNotes] = useState('');

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId) || null,
    [customers, customerId],
  );

  const loadMasterData = async () => {
    try {
      const [comp, custs, imports, tpls, terms] = await Promise.all([
        apiFetch<any>('/company/settings').catch(() => null),
        apiFetch<any[]>('/customers'),
        apiFetch<any>('/quotations/imports/sources'),
        apiFetch<any[]>('/quotations/templates'),
        apiFetch<any[]>('/quotations/terms'),
      ]);
      if (comp) {
        setCompanySettings(comp);
        if (!quotationId) {
          setGstRate(Number(comp.defaultGstRate ?? 18));
          setCurrency(comp.currency || 'INR');
        }
      }
      setCustomers(custs);
      if (!quotationId && custs.length > 0 && !customerId) {
        setCustomerId(custs[0].id);
        setProjectLocation(custs[0].siteAddress || custs[0].address || '');
      }
      setImportSources(imports);
      setTemplates(tpls);
      setCompanyTerms(terms);

      if (!quotationId && initialTemplateId) {
        const matchTpl = tpls.find((t) => t.id === initialTemplateId);
        if (matchTpl) applyTemplate(matchTpl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load quotation builder data');
    }
  };

  const hydrateFromRecord = (q: any) => {
    setSavedRecord(q);
    setDocMode(q.docMode);
    setDivision(q.division);
    setQuotationDate(String(q.quotationDate).slice(0, 10));
    setValidUntil(q.validUntil ? String(q.validUntil).slice(0, 10) : '');
    setReferenceNumber(q.referenceNumber || '');
    setProjectName(q.projectName || '');
    setProjectLocation(q.projectLocation || '');
    setCustomerReference(q.customerReference || '');
    setSubject(q.subject || '');
    setDescription(q.description || '');
    setCurrency(q.currency || 'INR');
    setPricingFormat(q.pricingFormat || 'DETAILED');
    setIsTurnkeyPackage(Boolean(q.isTurnkeyPackage || q.pricingFormat === 'TURNKEY_SQFT'));
    setMaterialSpecScheduleId(q.materialSpecScheduleId || '');
    if (q.turnkeyPackage && typeof q.turnkeyPackage === 'object' && Object.keys(q.turnkeyPackage).length > 0) {
      setTurnkeyPackage((prev) => ({
        ...prev,
        ...q.turnkeyPackage,
        internalBreakdown: {
          ...prev.internalBreakdown,
          ...(q.turnkeyPackage.internalBreakdown || {}),
        },
      }));
    }
    setCustomerMode('EXISTING');
    setCustomerId(q.customerId);
    setDivisionDetails(q.divisionDetails || {});
    setTaxMode(q.taxMode || 'EXCLUSIVE');
    setGstRate(Number(q.gstRate ?? 18));
    setRoundOffEnabled(Boolean(q.roundOffEnabled));
    setOverallDiscountType(q.overallDiscountType || 'FIXED');
    setOverallDiscountValue(Number(q.overallDiscountValue ?? 0));
    setTransportationCost(Number(q.transportationCost ?? 0));
    setOtherCharges(Number(q.otherCharges ?? 0));
    setAdvancePercent(Number(q.advancePercent ?? 0));
    if (Array.isArray(q.paymentSchedule) && q.paymentSchedule.length > 0) {
      setPaymentSchedule(q.paymentSchedule);
    }
    setInternalTransportCost(Number(q.internalTransportCost ?? 0));
    setOverheadCost(Number(q.overheadCost ?? 0));
    setContingencyCost(Number(q.contingencyCost ?? 0));
    setScopeSections(q.scopeSections || {});
    setCustomClauses(Array.isArray(q.customClauses) ? q.customClauses : []);
    setFollowUpDate(q.followUpDate ? String(q.followUpDate).slice(0, 10) : '');
    setFollowUpNotes(q.followUpNotes || '');

    const secs: EditorSection[] =
      Array.isArray(q.sections) && q.sections.length > 0
        ? q.sections.map((s: any) => ({
            tempId: s.id,
            title: s.title,
            roomName: s.roomName || '',
            sectionType: s.sectionType || 'WORK',
            notes: s.notes || '',
          }))
        : [{ tempId: 'sec-1', title: 'Primary Scope', roomName: '', sectionType: 'WORK', notes: '' }];
    setSections(secs);

    const mappedItems: EditorItem[] = (q.items || []).map((it: any) => ({
      sectionTempId: it.sectionId || secs[0]?.tempId || 'sec-1',
      workCategory: it.workCategory || 'General',
      itemCode: it.itemCode || '',
      description: it.description || '',
      specifications: it.specifications || '',
      brandMaterial: it.brandMaterial || '',
      sizeDimensions: it.sizeDimensions || '',
      unit: it.unit || 'Nos.',
      customUnit: it.customUnit || '',
      quantity: Number(it.quantity ?? 1),
      materialRate: Number(it.materialRate ?? 0),
      labourRate: Number(it.labourRate ?? 0),
      equipmentRate: Number(it.equipmentRate ?? 0),
      unitRate: Number(it.unitRate ?? 0),
      discountType: it.discountType || 'FIXED',
      discountValue: Number(it.discountValue ?? 0),
      taxRate: it.taxRate !== null && it.taxRate !== undefined ? String(it.taxRate) : '',
      internalMaterialCost: Number(it.internalMaterialCost ?? it.materialRate ?? 0),
      internalLabourCost: Number(it.internalLabourCost ?? it.labourRate ?? 0),
      internalEquipmentCost: Number(it.internalEquipmentCost ?? it.equipmentRate ?? 0),
      warrantyText: it.warrantyText || '',
      existingCondition: it.existingCondition || '',
      proposedWork: it.proposedWork || '',
      colorFinish: it.colorFinish || '',
      notes: it.notes || '',
      materialId: it.materialId || undefined,
      sourceBoqRef: it.sourceBoqRef || undefined,
    }));
    setItems(mappedItems.length > 0 ? mappedItems : [emptyItem(secs[0].tempId)]);
  };

  const loadQuotation = async (id: string) => {
    setLoading(true);
    try {
      const q = await apiFetch<any>(`/quotations/${id}`);
      hydrateFromRecord(q);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load quotation');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMasterData();
    if (quotationId) {
      loadQuotation(quotationId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quotationId]);

  const applyTemplate = (tpl: any) => {
    setDivision(tpl.division);
    const p = tpl.payload || {};
    if (p.subject) setSubject(p.subject);
    if (!projectName) setProjectName(tpl.name);
    if (Array.isArray(p.sections) && p.sections.length > 0) {
      setSections(
        p.sections.map((s: any, idx: number) => ({
          tempId: s.tempId || `tpl-sec-${idx + 1}`,
          title: s.title || 'Work Section',
          roomName: s.roomName || '',
          sectionType: s.sectionType || (s.roomName ? 'ROOM' : 'WORK'),
          notes: s.notes || '',
        })),
      );
    }
    if (Array.isArray(p.items) && p.items.length > 0) {
      setItems(
        p.items.map((it: any) => ({
          ...emptyItem(it.sectionTempId || p.sections?.[0]?.tempId || 'sec-1', it.workCategory || 'General'),
          ...it,
          quantity: Number(it.quantity ?? 1),
          materialRate: Number(it.materialRate ?? 0),
          labourRate: Number(it.labourRate ?? 0),
          equipmentRate: Number(it.equipmentRate ?? 0),
          unitRate:
            Number(it.materialRate ?? 0) + Number(it.labourRate ?? 0) + Number(it.equipmentRate ?? 0) ||
            Number(it.unitRate ?? 0),
          internalMaterialCost: Number(it.internalMaterialCost ?? it.materialRate ?? 0),
          internalLabourCost: Number(it.internalLabourCost ?? it.labourRate ?? 0),
          internalEquipmentCost: Number(it.internalEquipmentCost ?? it.equipmentRate ?? 0),
          taxRate: it.taxRate !== undefined && it.taxRate !== null ? String(it.taxRate) : '',
        })),
      );
    }
    setMsg(`Loaded template: ${tpl.name}`);
  };

  const calcPreview = useMemo(() => {
    const custState =
      customerMode === 'NEW' ? newCustomer.stateCode : selectedCustomer?.stateCode || '27';
    return calculateQuotationTotals(
      items.map((it) => ({
        quantity: Number(it.quantity || 0),
        materialRate: Number(it.materialRate || 0),
        labourRate: Number(it.labourRate || 0),
        equipmentRate: Number(it.equipmentRate || 0),
        unitRate: Number(it.unitRate || 0),
        discountType: it.discountType,
        discountValue: Number(it.discountValue || 0),
        taxRate: it.taxRate !== '' ? Number(it.taxRate) : null,
        internalMaterialCost: Number(it.internalMaterialCost || 0),
        internalLabourCost: Number(it.internalLabourCost || 0),
        internalEquipmentCost: Number(it.internalEquipmentCost || 0),
      })),
      {
        defaultGstRate: Number(gstRate || 0),
        taxMode,
        companyStateCode: companySettings?.stateCode || '27',
        customerStateCode: custState,
        transportationCost,
        otherCharges,
        overallDiscountType,
        overallDiscountValue,
        roundOffEnabled,
        advancePercent,
        internalTransportCost,
        overheadCost,
        contingencyCost,
      },
    );
  }, [
    items,
    gstRate,
    taxMode,
    companySettings,
    customerMode,
    newCustomer.stateCode,
    selectedCustomer,
    transportationCost,
    otherCharges,
    overallDiscountType,
    overallDiscountValue,
    roundOffEnabled,
    advancePercent,
    internalTransportCost,
    overheadCost,
    contingencyCost,
  ]);

  const divisionSectionsList =
    division === 'HANDYMAN'
      ? HANDYMAN_SECTIONS
      : division === 'NEW_CONSTRUCTION'
        ? CONSTRUCTION_SECTIONS
        : RENOVATION_SECTIONS;

  const updateItem = (idx: number, patch: Partial<EditorItem>) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        const next = { ...it, ...patch };
        const compSum =
          Number(next.materialRate || 0) +
          Number(next.labourRate || 0) +
          Number(next.equipmentRate || 0);
        if (
          patch.materialRate !== undefined ||
          patch.labourRate !== undefined ||
          patch.equipmentRate !== undefined
        ) {
          next.unitRate = compSum;
        }
        return next;
      }),
    );
  };

  const addSection = (title: string, roomName = '') => {
    const tempId = `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setSections((prev) => [
      ...prev,
      { tempId, title, roomName, sectionType: roomName ? 'ROOM' : 'WORK', notes: '' },
    ]);
    return tempId;
  };

  const buildPayload = () => ({
    docMode,
    division,
    quotationDate,
    validUntil: validUntil || undefined,
    referenceNumber: referenceNumber || undefined,
    customerId: customerMode === 'EXISTING' ? customerId : undefined,
    newCustomer: customerMode === 'NEW' ? newCustomer : undefined,
    projectName: projectName.trim() || subject.trim() || `${division} Project`,
    projectLocation: projectLocation || undefined,
    customerReference: customerReference || undefined,
    subject: subject || undefined,
    description: description || undefined,
    currency,
    pricingFormat,
    isTurnkeyPackage: Boolean(isTurnkeyPackage || pricingFormat === 'TURNKEY_SQFT'),
    turnkeyPackage: Boolean(isTurnkeyPackage || pricingFormat === 'TURNKEY_SQFT') ? turnkeyPackage : {},
    materialSpecScheduleId: materialSpecScheduleId || undefined,
    divisionDetails,
    taxMode,
    gstRate: Number(gstRate),
    roundOffEnabled,
    overallDiscountType,
    overallDiscountValue: Number(overallDiscountValue),
    transportationCost: Number(transportationCost),
    otherCharges: Number(otherCharges),
    advancePercent: Number(advancePercent),
    paymentSchedule,
    internalTransportCost: Number(internalTransportCost),
    overheadCost: Number(overheadCost),
    contingencyCost: Number(contingencyCost),
    scopeSections,
    customClauses,
    followUpDate: followUpDate || undefined,
    followUpNotes: followUpNotes || undefined,
    sections: sections.map((s, idx) => ({ ...s, sortOrder: idx + 1 })),
    items: items
      .filter((it) => it.description.trim().length > 0)
      .map(
        ({
          itemMode: _itemMode,
          showExtras: _showExtras,
          showBrandSize: _showBrandSize,
          showSplitRates: _showSplitRates,
          showDiscountTax: _showDiscountTax,
          showWarrantyNotes: _showWarrantyNotes,
          ...it
        }) => ({
          ...it,
          taxRate: it.taxRate !== '' ? Number(it.taxRate) : null,
        }),
      ),
  });

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setMsg(null);
    const payload = buildPayload();
    if (payload.items.length === 0) {
      setError('Add at least one line item with a Work Description before saving.');
      return;
    }
    setSaving(true);
    try {
      if (savedRecord?.id) {
        const updated = await apiFetch<any>(`/quotations/${savedRecord.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        hydrateFromRecord(updated);
        setMsg(`Saved ${updated.quotationNumber} (Grand Total ${formatINR(updated.grandTotal)}).`);
      } else {
        const created = await apiFetch<any>('/quotations', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMsg(`Created ${created.quotationNumber}!`);
        router.push(`/quotations/${created.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleTransition = async (action: string) => {
    if (!savedRecord?.id) return;
    setError(null);
    setMsg(null);
    try {
      const updated = await apiFetch<any>(`/quotations/${savedRecord.id}/transition`, {
        method: 'POST',
        body: JSON.stringify({ action, followUpDate: followUpDate || undefined, followUpNotes }),
      });
      hydrateFromRecord(updated);
      setMsg(`Workflow action "${action}" completed. Status is now ${updated.status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    }
  };

  const openDecisionModal = (mode: 'ACCEPTED' | 'REJECTED' | 'UNDER_NEGOTIATION') => {
    setDecisionName(savedRecord?.customer?.name || '');
    setDecisionEmail(savedRecord?.customer?.email || '');
    setDecisionComments('');
    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + 3);
    setDecisionFollowUpDate(followUpDate || nextDate.toISOString().slice(0, 10));
    setDecisionModal(mode);
  };

  const handleManualDecisionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!savedRecord?.id || !decisionModal) return;
    if (!decisionName.trim()) {
      setError('Please enter Customer / Party Confirmation Name.');
      return;
    }
    setError(null);
    setMsg(null);
    setDecisionSubmitting(true);
    try {
      await apiFetch(`/quotations/${savedRecord.id}/decide`, {
        method: 'POST',
        body: JSON.stringify({
          decision: decisionModal,
          customerName: decisionName.trim(),
          customerEmail: decisionEmail.trim() || undefined,
          comments: decisionComments.trim() || undefined,
          followUpDate: decisionModal === 'UNDER_NEGOTIATION' ? decisionFollowUpDate || undefined : undefined,
          followUpNotes:
            decisionModal === 'UNDER_NEGOTIATION' ? decisionComments.trim() || undefined : undefined,
        }),
      });
      const label =
        decisionModal === 'ACCEPTED'
          ? 'Approved (ACCEPTED)'
          : decisionModal === 'REJECTED'
            ? 'Declined (REJECTED)'
            : 'Delayed / Follow-up Scheduled (UNDER NEGOTIATION)';
      setDecisionModal(null);
      await loadQuotation(savedRecord.id);
      setMsg(`Recorded manual customer decision: ${label}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record decision');
    } finally {
      setDecisionSubmitting(false);
    }
  };

  const handleRevise = async () => {
    if (!savedRecord?.id) return;
    if (!revisionReason.trim()) {
      setError('Enter a revision reason first.');
      return;
    }
    setError(null);
    setMsg(null);
    try {
      const updated = await apiFetch<any>(`/quotations/${savedRecord.id}/revise`, {
        method: 'POST',
        body: JSON.stringify({
          revisionReason,
          revisedItems: buildPayload().items,
        }),
      });
      setRevisionReason('');
      hydrateFromRecord(updated);
      setMsg(`Created Revision V${updated.versionNumber} with preserved version snapshot.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Revision creation failed');
    }
  };

  const handleConvert = async () => {
    if (!savedRecord?.id) return;
    setError(null);
    setMsg(null);
    try {
      const res = await apiFetch<any>(`/quotations/${savedRecord.id}/convert`, {
        method: 'POST',
      });
      if (res.quotation) hydrateFromRecord(res.quotation);
      setMsg(
        res.convertedType === 'SERVICE_JOB'
          ? `Converted into Handyman Service Job ${res.booking?.bookingNumber}!`
          : `Converted into ${res.convertedType.replace('_', ' ')} ${res.project?.code}!`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conversion failed');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !savedRecord?.id) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await apiFetch(`/quotations/${savedRecord.id}/attachments`, {
          method: 'POST',
          body: JSON.stringify({
            category: attCategory,
            title: attTitle.trim() || file.name,
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            fileDataUrl: String(reader.result),
            includeInPdf: attIncludePdf,
          }),
        });
        setAttTitle('');
        await loadQuotation(savedRecord.id);
        setMsg(`Uploaded attachment "${file.name}".`);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Attachment upload failed');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAsTemplate = async () => {
    const name = window.prompt('Template Name:', projectName || `${division} Standard Template`);
    if (!name?.trim()) return;
    try {
      await apiFetch('/quotations/templates', {
        method: 'POST',
        body: JSON.stringify({
          name,
          division,
          templateType: 'FULL_QUOTATION',
          payload: {
            subject,
            sections,
            items,
          },
        }),
      });
      const updated = await apiFetch<any[]>('/quotations/templates');
      setTemplates(updated);
      setMsg(`Saved reusable template "${name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save template');
    }
  };

  const handleApplyTermsTemplate = () => {
    if (companyTerms.length === 0) {
      setError('No company terms templates configured yet.');
      return;
    }
    const merged = { ...scopeSections };
    for (const t of companyTerms) {
      merged[t.sectionKey] = t.content;
    }
    setScopeSections(merged);
    setMsg(`Applied ${companyTerms.length} standard terms & scope clauses.`);
  };

  const approvalUrl =
    typeof window !== 'undefined' && savedRecord?.approvalToken
      ? `${window.location.origin}/quote-approval/${savedRecord.approvalToken}`
      : '';

  if (loading) {
    return <div className="p-8 text-sm text-slate-600">Loading estimation workspace...</div>;
  }

  return (
    <div className="min-w-0 space-y-6 overflow-x-hidden">
      {/* Header & Top Action Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="break-words text-lg font-bold text-slate-900 sm:text-xl">
              {savedRecord
                ? `${savedRecord.quotationNumber} (V${savedRecord.versionNumber})`
                : docMode === 'ESTIMATE'
                  ? 'Create New Cost Estimate'
                  : 'Create New Customer Quotation'}
            </h1>
            {savedRecord && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                {savedRecord.status}
              </span>
            )}
            <span className="rounded bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white">
              {division.replace('_', ' ')}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Unified MasTec Estimation & Quotation Engine — INR ({currency}), Customer vs Internal Costing, GST & Revisions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={docMode}
            onChange={(e) => setDocMode(e.target.value as 'ESTIMATE' | 'QUOTATION')}
            disabled={Boolean(savedRecord)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
          >
            <option value="ESTIMATE">Mode: Cost Estimate</option>
            <option value="QUOTATION">Mode: Customer Quotation</option>
          </select>

          {savedRecord?.status === 'ACCEPTED' ? (
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                const reason = window.prompt(
                  `Create Revision V${savedRecord.versionNumber + 1} with your edits (original V${savedRecord.versionNumber} stays archived).\nEnter edit / revision reason:`,
                  'Admin edit after approval',
                );
                if (!reason?.trim()) return;
                setError(null);
                setMsg(null);
                setSaving(true);
                try {
                  const payload = buildPayload();
                  const updated = await apiFetch<any>(`/quotations/${savedRecord.id}/revise`, {
                    method: 'POST',
                    body: JSON.stringify({
                      revisionReason: reason.trim(),
                      revisedItems: payload.items,
                      updatePayload: payload,
                    }),
                  });
                  hydrateFromRecord(updated);
                  setMsg(`Saved edits as Revision V${updated.versionNumber} (Status: ${updated.status}).`);
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Revision edit failed');
                } finally {
                  setSaving(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <GitBranch className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : `Edit via Revision (V${savedRecord.versionNumber + 1})`}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSave()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />{' '}
              {saving ? 'Saving...' : savedRecord ? 'Save Edited Changes' : 'Save Quotation'}
            </button>
          )}

          {savedRecord && (
            <>
              <button
                type="button"
                onClick={() => setShowPrintModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" /> Preview / Print
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadQuotationPdf(
                    savedRecord.id,
                    `${savedRecord.quotationNumber}-V${savedRecord.versionNumber}.pdf`,
                    pricingFormat,
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
              >
                <Download className="h-3.5 w-3.5" /> Download PDF
              </button>
            </>
          )}
        </div>
      </div>

      {/* Workflow, Share & Conversion Bar for saved quotations */}
      {savedRecord && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {savedRecord.docMode === 'ESTIMATE' && (
              <button
                type="button"
                onClick={async () => {
                  const res = await apiFetch<any>(`/quotations/${savedRecord.id}/promote`, { method: 'POST' });
                  hydrateFromRecord(res);
                  setMsg(`Converted Estimate into Customer Quotation ${res.quotationNumber}`);
                }}
                className="inline-flex items-center gap-1 rounded bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white"
              >
                <ArrowRightCircle className="h-3.5 w-3.5" /> Convert Estimate → Quotation
              </button>
            )}
            {savedRecord.status === 'DRAFT' && (
              <button
                type="button"
                onClick={() => handleTransition('SUBMIT_REVIEW')}
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100"
              >
                Submit for Review
              </button>
            )}
            {['DRAFT', 'PENDING_REVIEW', 'REVISED'].includes(savedRecord.status) && (
              <button
                type="button"
                onClick={() => handleTransition('APPROVE_INTERNAL')}
                className="rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                Approve Internally
              </button>
            )}
            {!['ACCEPTED', 'REJECTED', 'EXPIRED'].includes(savedRecord.status) && (
              <button
                type="button"
                onClick={() => handleTransition('MARK_SENT')}
                className="inline-flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Send className="h-3.5 w-3.5" /> Mark Sent to Customer
              </button>
            )}
            {!savedRecord.convertedAt && savedRecord.status !== 'ACCEPTED' && (
              <button
                type="button"
                onClick={() => openDecisionModal('ACCEPTED')}
                className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Manual Approve
              </button>
            )}
            {!savedRecord.convertedAt && !['ACCEPTED', 'REJECTED'].includes(savedRecord.status) && (
              <button
                type="button"
                onClick={() => openDecisionModal('REJECTED')}
                className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                <XCircle className="h-3.5 w-3.5" /> Decline
              </button>
            )}
            {!savedRecord.convertedAt && savedRecord.status !== 'ACCEPTED' && (
              <button
                type="button"
                onClick={() => openDecisionModal('UNDER_NEGOTIATION')}
                className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
              >
                <Clock className="h-3.5 w-3.5" /> Delay / Follow-up
              </button>
            )}
            {!['ACCEPTED', 'REJECTED', 'EXPIRED'].includes(savedRecord.status) && (
              <button
                type="button"
                onClick={() => handleTransition('MARK_EXPIRED')}
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Mark Expired
              </button>
            )}
            {savedRecord.status === 'ACCEPTED' && !savedRecord.convertedAt && (
              <button
                type="button"
                onClick={handleConvert}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" /> CONVERT TO PROJECT / JOB
              </button>
            )}
            {savedRecord.convertedBooking && (
              <Link
                href="/services"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-900"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Converted Service Job: {savedRecord.convertedBooking.bookingNumber}
              </Link>
            )}
            {savedRecord.convertedProject && (
              <Link
                href={savedRecord.convertedProject.projectCategory === 'RENOVATION' ? '/renovation' : '/projects'}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-900"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Converted Project: {savedRecord.convertedProject.code}
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(approvalUrl);
                apiFetch(`/quotations/${savedRecord.id}/share-log`, {
                  method: 'POST',
                  body: JSON.stringify({ channel: 'APPROVAL_LINK', details: approvalUrl }),
                }).catch(() => {});
                setMsg(`Customer approval link copied: ${approvalUrl}`);
              }}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100"
            >
              <Copy className="h-3.5 w-3.5" /> Copy Approval Link
            </button>
            {approvalUrl && (
              <a
                href={approvalUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded border border-indigo-300 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Open Portal
              </a>
            )}
            <a
              href={`mailto:${savedRecord.customer?.email || ''}?subject=${encodeURIComponent(
                `Quotation ${savedRecord.quotationNumber} - ${savedRecord.projectName}`,
              )}&body=${encodeURIComponent(
                `Dear ${savedRecord.customer?.name},\n\nPlease review and approve Quotation ${savedRecord.quotationNumber} (${formatINR(
                  savedRecord.grandTotal,
                )}) using the link below:\n${approvalUrl}`,
              )}`}
              onClick={() =>
                apiFetch(`/quotations/${savedRecord.id}/share-log`, {
                  method: 'POST',
                  body: JSON.stringify({ channel: 'EMAIL' }),
                }).catch(() => {})
              }
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100"
            >
              <Mail className="h-3.5 w-3.5" /> Email
            </a>
            <a
              href={`https://wa.me/${String(savedRecord.customer?.whatsappPhone || savedRecord.customer?.phone || '').replace(
                /[^0-9]/g,
                '',
              )}?text=${encodeURIComponent(
                `Hello ${savedRecord.customer?.name}, please review Quotation ${savedRecord.quotationNumber} (${formatINR(
                  savedRecord.grandTotal,
                )}): ${approvalUrl}`,
              )}`}
              target="_blank"
              rel="noreferrer"
              onClick={() =>
                apiFetch(`/quotations/${savedRecord.id}/share-log`, {
                  method: 'POST',
                  body: JSON.stringify({ channel: 'WHATSAPP' }),
                }).catch(() => {})
              }
              className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <MessageSquare className="h-3.5 w-3.5" /> WhatsApp
            </a>
          </div>
        </div>
      )}

      {savedRecord?.status === 'ACCEPTED' && (
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs text-indigo-900">
          This quotation is currently <strong>ACCEPTED</strong>. You can modify any items, rates, or terms below and click{' '}
          <strong>Edit via Revision (V{savedRecord.versionNumber + 1})</strong> above to save your edits as a new version while preserving the approved history.
        </div>
      )}

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      {/* Mandatory Business Division Selection & Template Loader */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">1. Select Business Division (Mandatory)</h2>
            <p className="text-xs text-slate-500">
              Dynamically configures fields, work sections & quotation templates under one unified engine.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              defaultValue=""
              onChange={(e) => {
                const tpl = templates.find((t) => t.id === e.target.value);
                if (tpl) applyTemplate(tpl);
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium"
            >
              <option value="">Load Saved Template...</option>
              {templates
                .filter((t) => t.division === division || !savedRecord)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    [{t.division}] {t.name}
                  </option>
                ))}
            </select>
            <button
              type="button"
              onClick={handleSaveAsTemplate}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
            >
              Save as Template
            </button>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {(
            [
              {
                id: 'HANDYMAN' as Division,
                label: 'Handyman Services',
                desc: 'Inspection, plumbing, electrical, carpentry & repair jobs',
                icon: Wrench,
              },
              {
                id: 'NEW_CONSTRUCTION' as Division,
                label: 'New Construction',
                desc: 'Turnkey plot/building RCC, masonry, finishing & lump-sum BOQ',
                icon: Building,
              },
              {
                id: 'RENOVATION' as Division,
                label: 'Renovation Services',
                desc: 'Room-wise remodeling, demolition, kitchen/bath & interiors',
                icon: Hammer,
              },
            ] as const
          ).map((d) => {
            const Icon = d.icon;
            const active = division === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setDivision(d.id)}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                  active
                    ? 'border-amber-500 bg-amber-50 ring-1 ring-amber-500'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div
                  className={`rounded-lg p-2 ${
                    active ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">{d.label}</div>
                  <div className="text-xs text-slate-500">{d.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Workspace Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('BUILDER')}
          className={`rounded-lg px-3.5 py-2 text-xs font-bold ${
            activeTab === 'BUILDER' ? 'bg-slate-950 text-white' : 'bg-white text-slate-700 border border-slate-200'
          }`}
        >
          Customer Quotation & Estimate Builder
        </button>
        {allowCosting && (
          <button
            type="button"
            onClick={() => setActiveTab('INTERNAL')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
              activeTab === 'INTERNAL' ? 'bg-slate-950 text-white' : 'bg-white text-slate-700 border border-slate-200'
            }`}
          >
            <Lock className="h-3.5 w-3.5 text-amber-500" /> Internal Estimation (Admin Only)
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveTab('TERMS')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
            activeTab === 'TERMS' ? 'bg-slate-950 text-white' : 'bg-white text-slate-700 border border-slate-200'
          }`}
        >
          <FileCheck2 className="h-3.5 w-3.5" /> Scope, Exclusions & Terms
        </button>
        {savedRecord && (
          <>
            <button
              type="button"
              onClick={() => setActiveTab('ATTACHMENTS')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
                activeTab === 'ATTACHMENTS' ? 'bg-slate-950 text-white' : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              <Paperclip className="h-3.5 w-3.5" /> Attachments ({savedRecord.attachments?.length || 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('REVISIONS')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
                activeTab === 'REVISIONS' ? 'bg-slate-950 text-white' : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" /> Revisions (V{savedRecord.versionNumber}) & Approvals
            </button>
          </>
        )}
      </div>

      {/* TAB 1: BUILDER & CUSTOMER QUOTATION */}
      {activeTab === 'BUILDER' && (
        <div className="space-y-6">
          {/* Customer + Quotation Meta */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Customer Card */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">2. Customer Details</h3>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setCustomerMode('EXISTING')}
                    className={`rounded px-2.5 py-1 text-xs font-semibold ${
                      customerMode === 'EXISTING' ? 'bg-slate-950 text-white' : 'border border-slate-300'
                    }`}
                  >
                    Select Saved
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomerMode('NEW')}
                    className={`rounded px-2.5 py-1 text-xs font-semibold ${
                      customerMode === 'NEW' ? 'bg-amber-500 text-slate-950' : 'border border-slate-300'
                    }`}
                  >
                    + Create Customer
                  </button>
                </div>
              </div>

              {customerMode === 'EXISTING' ? (
                <div className="space-y-3">
                  <select
                    value={customerId}
                    onChange={(e) => {
                      const c = customers.find((x) => x.id === e.target.value);
                      setCustomerId(e.target.value);
                      if (c) setProjectLocation(c.siteAddress || c.address || '');
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">Select Customer...</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name} {c.companyName ? `(${c.companyName})` : ''} • {c.phone || 'No phone'}
                      </option>
                    ))}
                  </select>
                  {selectedCustomer && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                      <div className="font-bold text-slate-900">
                        {selectedCustomer.name} ({selectedCustomer.customerType})
                      </div>
                      {selectedCustomer.companyName && <div>Company: {selectedCustomer.companyName}</div>}
                      <div>
                        Contact: {selectedCustomer.contactPerson || '—'} • Ph: {selectedCustomer.phone || '—'} • WhatsApp:{' '}
                        {selectedCustomer.whatsappPhone || selectedCustomer.phone || '—'}
                      </div>
                      <div>
                        Email: {selectedCustomer.email || '—'} • GSTIN: {selectedCustomer.gstin || '—'} • PAN:{' '}
                        {selectedCustomer.pan || '—'}
                      </div>
                      <div>
                        Billing: {selectedCustomer.billingAddress || selectedCustomer.address || '—'} ({selectedCustomer.city || ''}{' '}
                        {selectedCustomer.pinCode || ''}, {selectedCustomer.country || 'India'})
                      </div>
                      <div>Site: {selectedCustomer.siteAddress || selectedCustomer.address || '—'}</div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
                  <select
                    value={newCustomer.customerType}
                    onChange={(e) => setNewCustomer({ ...newCustomer, customerType: e.target.value })}
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  >
                    <option value="INDIVIDUAL">Individual</option>
                    <option value="COMPANY">Company</option>
                    <option value="RESIDENTIAL">Residential</option>
                    <option value="COMMERCIAL">Commercial</option>
                  </select>
                  <input
                    placeholder="Client Name *"
                    value={newCustomer.name}
                    onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    placeholder="Company Name"
                    value={newCustomer.companyName}
                    onChange={(e) => setNewCustomer({ ...newCustomer, companyName: e.target.value })}
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    placeholder="Contact Person"
                    value={newCustomer.contactPerson}
                    onChange={(e) => setNewCustomer({ ...newCustomer, contactPerson: e.target.value })}
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    placeholder="Mobile Number"
                    value={newCustomer.phone}
                    onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    placeholder="WhatsApp Number"
                    value={newCustomer.whatsappPhone}
                    onChange={(e) => setNewCustomer({ ...newCustomer, whatsappPhone: e.target.value })}
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    placeholder="Email Address"
                    value={newCustomer.email}
                    onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })}
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    placeholder="GSTIN"
                    value={newCustomer.gstin}
                    onChange={(e) => setNewCustomer({ ...newCustomer, gstin: e.target.value })}
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    placeholder="PAN"
                    value={newCustomer.pan}
                    onChange={(e) => setNewCustomer({ ...newCustomer, pan: e.target.value })}
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    placeholder="Billing Address"
                    value={newCustomer.billingAddress}
                    onChange={(e) => setNewCustomer({ ...newCustomer, billingAddress: e.target.value })}
                    className="sm:col-span-2 rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    placeholder="Site / Service Address"
                    value={newCustomer.siteAddress}
                    onChange={(e) => {
                      setNewCustomer({ ...newCustomer, siteAddress: e.target.value });
                      setProjectLocation(e.target.value);
                    }}
                    className="sm:col-span-2 rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    placeholder="City"
                    value={newCustomer.city}
                    onChange={(e) => setNewCustomer({ ...newCustomer, city: e.target.value })}
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    placeholder="PIN Code"
                    value={newCustomer.pinCode}
                    onChange={(e) => setNewCustomer({ ...newCustomer, pinCode: e.target.value })}
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    placeholder="Country"
                    value={newCustomer.country}
                    onChange={(e) => setNewCustomer({ ...newCustomer, country: e.target.value })}
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    placeholder="Customer Notes"
                    value={newCustomer.notes}
                    onChange={(e) => setNewCustomer({ ...newCustomer, notes: e.target.value })}
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
              )}
            </div>

            {/* Quotation Info Card */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-sm font-bold text-slate-900">3. Quotation & Project Information</h3>
              <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Quotation Date</label>
                  <input
                    type="date"
                    value={quotationDate}
                    onChange={(e) => setQuotationDate(e.target.value)}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Valid Until Date</label>
                  <input
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <input
                  placeholder="Project / Job Name *"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  placeholder="Project / Service Location"
                  value={projectLocation}
                  onChange={(e) => setProjectLocation(e.target.value)}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  placeholder="Reference Number"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  placeholder="Customer Reference"
                  value={customerReference}
                  onChange={(e) => setCustomerReference(e.target.value)}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  placeholder="Quotation Subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="sm:col-span-2 rounded border border-slate-300 px-2.5 py-1.5"
                />
                <select
                  value={pricingFormat}
                  onChange={(e) => {
                    const fmt = e.target.value as any;
                    setPricingFormat(fmt);
                    if (fmt === 'TURNKEY_SQFT') {
                      setIsTurnkeyPackage(true);
                      if (division === 'HANDYMAN') setDivision('NEW_CONSTRUCTION');
                      if (paymentSchedule.length <= 3) setPaymentSchedule([...TURNKEY_DEFAULT_MILESTONES]);
                    } else {
                      setIsTurnkeyPackage(false);
                    }
                  }}
                  className="rounded border border-slate-300 px-2.5 py-1.5 font-semibold"
                >
                  <option value="DETAILED">Format: Detailed Quotation</option>
                  <option value="TURNKEY_SQFT">Format: Turnkey Package (All-Inclusive Per Sq. Ft.)</option>
                  <option value="SUMMARY">Format: Summary Quotation</option>
                  <option value="ITEM_WISE">Format: Item-Wise Quotation</option>
                  <option value="LABOUR_ONLY">Format: Labour-Only</option>
                  <option value="MATERIAL_ONLY">Format: Material-Only</option>
                  <option value="LUMP_SUM">Format: Lump-Sum Project</option>
                </select>
                <input
                  placeholder="Currency (INR)"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
                <textarea
                  rows={2}
                  placeholder="Quotation Description / Executive Summary"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="sm:col-span-2 rounded border border-slate-300 px-2.5 py-1.5"
                />
              </div>
            </div>
          </div>

          {/* Division Specific Form Fields */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-bold text-slate-900">
              4. {division.replace('_', ' ')} Specific Details
            </h3>
            {division === 'HANDYMAN' && (
              <div className="grid gap-3 sm:grid-cols-3 text-xs">
                <input
                  placeholder="Service Category (e.g. PLUMBING, ELECTRICAL)"
                  value={divisionDetails.serviceCategory || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, serviceCategory: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  placeholder="Service Name (e.g. Leak Detection & Pipe Replacement)"
                  value={divisionDetails.serviceName || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, serviceName: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  type="date"
                  placeholder="Expected Work Date"
                  value={divisionDetails.expectedWorkDate || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, expectedWorkDate: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  placeholder="Problem Description / Customer Complaint"
                  value={divisionDetails.problemDescription || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, problemDescription: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  placeholder="Inspection Findings"
                  value={divisionDetails.inspectionFindings || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, inspectionFindings: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  placeholder="Required Repair / Installation Details"
                  value={divisionDetails.requiredRepair || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, requiredRepair: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
              </div>
            )}
            {division === 'NEW_CONSTRUCTION' && (
              <div className="grid gap-3 sm:grid-cols-4 text-xs">
                <input
                  placeholder="Plot Area (e.g. 2400 Sq. Ft.)"
                  value={divisionDetails.plotArea || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, plotArea: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  placeholder="Built-up Area (e.g. 4200 Sq. Ft.)"
                  value={divisionDetails.builtUpArea || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, builtUpArea: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  placeholder="Number of Floors (e.g. G+2)"
                  value={divisionDetails.floorsCount || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, floorsCount: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <select
                  value={divisionDetails.buildingType || 'RESIDENTIAL'}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, buildingType: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                >
                  <option value="RESIDENTIAL">Building: Residential</option>
                  <option value="COMMERCIAL">Building: Commercial</option>
                  <option value="INDUSTRIAL">Building: Industrial</option>
                </select>
                <input
                  placeholder="Construction Type (RCC Frame / Steel)"
                  value={divisionDetails.constructionType || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, constructionType: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  placeholder="Project Duration (e.g. 12 Months)"
                  value={divisionDetails.projectDuration || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, projectDuration: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  type="date"
                  value={divisionDetails.proposedStartDate || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, proposedStartDate: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  type="date"
                  value={divisionDetails.expectedCompletionDate || ''}
                  onChange={(e) =>
                    setDivisionDetails({ ...divisionDetails, expectedCompletionDate: e.target.value })
                  }
                  className="rounded border border-slate-300 px-3 py-2"
                />
              </div>
            )}
            {division === 'RENOVATION' && (
              <div className="grid gap-3 sm:grid-cols-4 text-xs">
                <input
                  placeholder="Property Type (2BHK Flat / Villa / Office)"
                  value={divisionDetails.propertyType || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, propertyType: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  placeholder="Renovation Area (Sq. Ft.)"
                  value={divisionDetails.renovationArea || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, renovationArea: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  placeholder="Number of Rooms"
                  value={divisionDetails.roomsCount || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, roomsCount: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  type="date"
                  value={divisionDetails.inspectionDate || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, inspectionDate: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  placeholder="Existing Property Condition"
                  value={divisionDetails.existingCondition || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, existingCondition: e.target.value })}
                  className="sm:col-span-2 rounded border border-slate-300 px-3 py-2"
                />
                <input
                  placeholder="Customer Requirements & Renovation Scope"
                  value={divisionDetails.customerRequirements || ''}
                  onChange={(e) => setDivisionDetails({ ...divisionDetails, customerRequirements: e.target.value })}
                  className="sm:col-span-2 rounded border border-slate-300 px-3 py-2"
                />
              </div>
            )}
          </div>

          {/* Turnkey Construction All-Inclusive Per Sq. Ft. Builder */}
          {(isTurnkeyPackage || pricingFormat === 'TURNKEY_SQFT') && (
            <TurnkeyPackageBuilder
              turnkey={turnkeyPackage}
              onChange={setTurnkeyPackage}
              materialSpecScheduleId={materialSpecScheduleId}
              onSelectMaterialSpec={setMaterialSpecScheduleId}
              materialSchedules={importSources.clientMaterialSchedules || []}
              paymentSchedule={paymentSchedule}
              onChangePaymentSchedule={setPaymentSchedule}
              grandTotal={calcPreview.grandTotal}
              onApplyTurnkeySummaryToLines={(areaSqFt, ratePerSqFt, additionalWork, additionalDesc) => {
                const secId = sections[0]?.tempId || 'sec-1';
                const nextRows: EditorItem[] = [
                  {
                    ...emptyItem(secId, 'Turnkey All-Inclusive Construction'),
                    itemCode: 'TURNKEY-BASE',
                    description: 'Complete Turnkey Construction (Foundation to Final Handover) — All-Inclusive Rate per Sq. Ft.',
                    unit: 'Sq. Ft.',
                    quantity: areaSqFt,
                    unitRate: ratePerSqFt,
                    materialRate: Math.round(ratePerSqFt * 0.6 * 100) / 100,
                    labourRate: Math.round(ratePerSqFt * 0.4 * 100) / 100,
                  },
                ];
                if (additionalWork > 0) {
                  nextRows.push({
                    ...emptyItem(secId, 'Approved Additional Work'),
                    itemCode: 'TURNKEY-ADD',
                    description: additionalDesc.trim() || 'Approved Additional Construction Work',
                    unit: 'Job',
                    quantity: 1,
                    unitRate: additionalWork,
                    materialRate: additionalWork,
                    labourRate: 0,
                  });
                }
                setItems(nextRows);
              }}
            />
          )}

          {/* 5. Detailed Estimation Builder */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                5. Detailed Estimation Builder ({items.length} items)
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {/* Import Material Master */}
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const m = importSources.materials.find((x: any) => x.id === e.target.value);
                    if (!m) return;
                    setItems((prev) => [
                      ...prev,
                      {
                        ...emptyItem(sections[0]?.tempId || '', m.category || 'Material'),
                        itemCode: m.code,
                        description: m.name,
                        unit: m.unit || 'Nos.',
                        materialRate: Number(m.rate || 0),
                        unitRate: Number(m.rate || 0),
                        internalMaterialCost: Number(m.rate || 0),
                        taxRate: String(m.gstRate ?? ''),
                        materialId: m.id,
                      },
                    ]);
                    e.target.value = '';
                  }}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                >
                  <option value="">+ Import Material Master...</option>
                  {importSources.materials.map((m: any) => (
                    <option key={m.id} value={m.id}>
                      {m.code} — {m.name} ({formatINR(m.rate)}/{m.unit})
                    </option>
                  ))}
                </select>

                {/* Import Service Catalog */}
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const s = importSources.serviceCatalog.find((x: any) => x.id === e.target.value);
                    if (!s) return;
                    setItems((prev) => [
                      ...prev,
                      {
                        ...emptyItem(sections[0]?.tempId || '', s.category),
                        itemCode: s.code,
                        description: s.name,
                        unit: 'Job',
                        labourRate: Number(s.rate || 0),
                        unitRate: Number(s.rate || 0),
                        internalLabourCost: Number(s.rate || 0),
                      },
                    ]);
                    e.target.value = '';
                  }}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                >
                  <option value="">+ Import Service Rate...</option>
                  {importSources.serviceCatalog.map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({formatINR(s.rate)})
                    </option>
                  ))}
                </select>

                {/* Import Labour Worker Rate */}
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const w = importSources.labourRates.find((x: any) => x.id === e.target.value);
                    if (!w) return;
                    setItems((prev) => [
                      ...prev,
                      {
                        ...emptyManpowerItem(sections[0]?.tempId || '', w.skillType || 'Manpower'),
                        itemCode: w.code,
                        description: `${w.skillType} — ${w.fullName}`,
                        unit: w.unit || 'Day',
                        labourRate: Number(w.rate || 0),
                        unitRate: Number(w.rate || 0),
                        internalLabourCost: Number(w.rate || 0),
                      },
                    ]);
                    e.target.value = '';
                  }}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                >
                  <option value="">+ Import Labour Rate...</option>
                  {importSources.labourRates.map((w: any) => (
                    <option key={w.id} value={w.id}>
                      {w.fullName} ({w.skillType}) — {formatINR(w.rate)}/{w.unit}
                    </option>
                  ))}
                </select>

                {/* Import Project BOQ / Scope */}
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const p = importSources.boqSources.find((x: any) => x.projectId === e.target.value);
                    if (!p || !p.items?.length) return;
                    const secId = addSection(`BOQ: ${p.name}`);
                    const imported: EditorItem[] = p.items.map((b: any) => ({
                      ...emptyItem(secId, b.workCategory),
                      description: b.description,
                      unit: b.unit || 'Sq. Ft.',
                      quantity: Number(b.quantity || 1),
                      materialRate: Number(b.rate || 0),
                      unitRate: Number(b.rate || 0),
                      sourceBoqRef: b.id,
                    }));
                    setItems((prev) => [...prev, ...imported]);
                    e.target.value = '';
                  }}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                >
                  <option value="">+ Import Project BOQ...</option>
                  {importSources.boqSources
                    .filter((p: any) => p.items?.length > 0)
                    .map((p: any) => (
                      <option key={p.projectId} value={p.projectId}>
                        {p.code} — {p.name} ({p.items.length} items)
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {/* Quick Tick-Box Work Presets */}
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 text-xs">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-900">Quick Presets — Tick what you need</span>
                  <span className="ml-2 text-slate-600">
                    (Tick a box to add it with simple fields; untick to remove)
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {DIVISION_PRESETS[division].map((preset) => {
                  const checked = items.some(
                    (it) =>
                      it.itemCode === preset.key ||
                      it.description.trim().toLowerCase() === preset.description.toLowerCase(),
                  );
                  return (
                    <label
                      key={preset.key}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-medium transition ${
                        checked
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-900 shadow-sm'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            const secId = addSection(
                              preset.section,
                              division === 'RENOVATION' ? 'General' : '',
                            );
                            const newRow: EditorItem = preset.isManpower
                              ? {
                                  ...emptyManpowerItem(secId, preset.section),
                                  itemCode: preset.key,
                                  description: preset.description,
                                  unit: preset.unit,
                                }
                              : {
                                  ...emptyItem(secId, preset.section),
                                  itemCode: preset.key,
                                  description: preset.description,
                                  unit: preset.unit,
                                };
                            setItems((prev) => {
                              const cleaned =
                                prev.length === 1 && !prev[0].description.trim() ? [] : prev;
                              return [...cleaned, newRow];
                            });
                          } else {
                            setItems((prev) => {
                              const filtered = prev.filter(
                                (it) =>
                                  it.itemCode !== preset.key &&
                                  it.description.trim().toLowerCase() !==
                                    preset.description.toLowerCase(),
                              );
                              return filtered.length > 0
                                ? filtered
                                : [emptyItem(sections[0]?.tempId || 'sec-1', 'General')];
                            });
                          }
                        }}
                      />
                      <span>{preset.label}</span>
                    </label>
                  );
                })}
              </div>

              <div className="mt-3 border-t border-amber-200/80 pt-3">
                <div className="mb-1.5">
                  <span className="font-bold text-slate-900">Construction Material Presets — Tick to include</span>
                  <span className="ml-2 text-slate-600">(Pre-fills standard unit & default INR rate)</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {CONSTRUCTION_MATERIAL_PRESETS.map((mat) => {
                    const checked = items.some(
                      (it) =>
                        it.itemCode === mat.sku ||
                        it.description.trim().toLowerCase() === mat.name.toLowerCase(),
                    );
                    return (
                      <label
                        key={mat.sku}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-medium transition ${
                          checked
                            ? 'border-amber-500 bg-amber-100 text-amber-950 shadow-sm'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              const secId = addSection('Materials Supply');
                              const newRow: EditorItem = {
                                ...emptyItem(secId, mat.category),
                                itemCode: mat.sku,
                                description: mat.name,
                                unit: mat.quotationUnit,
                                materialRate: mat.standardRate,
                                unitRate: mat.standardRate,
                                internalMaterialCost: mat.standardRate,
                                taxRate: String(mat.gstRate),
                              };
                              setItems((prev) => {
                                const cleaned =
                                  prev.length === 1 && !prev[0].description.trim() ? [] : prev;
                                return [...cleaned, newRow];
                              });
                            } else {
                              setItems((prev) => {
                                const filtered = prev.filter(
                                  (it) =>
                                    it.itemCode !== mat.sku &&
                                    it.description.trim().toLowerCase() !== mat.name.toLowerCase(),
                                );
                                return filtered.length > 0
                                  ? filtered
                                  : [emptyItem(sections[0]?.tempId || 'sec-1', 'General')];
                              });
                            }
                          }}
                        />
                        <span>{mat.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Section / Room quick adder */}
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-3 text-xs">
              <span className="font-semibold text-slate-700">Work Sections / Rooms:</span>
              <select
                defaultValue=""
                onChange={(e) => {
                  if (!e.target.value) return;
                  const newSecId = addSection(e.target.value, division === 'RENOVATION' ? 'Living Room' : '');
                  setItems((prev) => [...prev, emptyItem(newSecId, e.target.value)]);
                  e.target.value = '';
                }}
                className="rounded border border-slate-300 bg-white px-2.5 py-1"
              >
                <option value="">+ Add {division.replace('_', ' ')} Preset Section...</option>
                {divisionSectionsList.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              {division === 'RENOVATION' && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (!e.target.value) return;
                    const newSecId = addSection('Room Renovation Scope', e.target.value);
                    setItems((prev) => [...prev, emptyItem(newSecId, 'Renovation')]);
                    e.target.value = '';
                  }}
                  className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 font-medium text-amber-900"
                >
                  <option value="">+ Add Renovation Room...</option>
                  {RENOVATION_ROOMS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => addSection('Custom Section')}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold hover:bg-slate-100"
              >
                <Plus className="h-3 w-3" /> Blank Section
              </button>
            </div>

            {/* Sections list */}
            <div className="mb-4 flex flex-wrap gap-2">
              {sections.map((sec, sIdx) => (
                <div
                  key={sec.tempId}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs"
                >
                  {division === 'RENOVATION' && (
                    <input
                      placeholder="Room"
                      value={sec.roomName}
                      onChange={(e) =>
                        setSections((prev) =>
                          prev.map((x, idx) => (idx === sIdx ? { ...x, roomName: e.target.value } : x)),
                        )
                      }
                      className="w-24 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-semibold"
                    />
                  )}
                  <input
                    value={sec.title}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((x, idx) => (idx === sIdx ? { ...x, title: e.target.value } : x)),
                      )
                    }
                    className="w-40 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-semibold"
                  />
                  {sections.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setSections((prev) => prev.filter((_, idx) => idx !== sIdx))}
                      className="text-red-600 hover:text-red-800"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Line Items Editor */}
            <div className="space-y-3">
              {items.map((it, idx) => {
                const lineCalc = calcPreview.items[idx];
                const mode = resolveItemMode(it);
                const qtyLabel = it.unit === 'Day' ? 'Days' : it.unit === 'Hour' ? 'Hours' : 'Quantity';
                return (
                  <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-900 px-2 py-0.5 font-bold text-white">
                          #{idx + 1}
                        </span>
                        <select
                          value={it.sectionTempId}
                          onChange={(e) => updateItem(idx, { sectionTempId: e.target.value })}
                          className="rounded border border-slate-300 bg-white px-2 py-1 font-medium"
                        >
                          {sections.map((s) => (
                            <option key={s.tempId} value={s.tempId}>
                              {s.roomName ? `${s.roomName} — ` : ''}
                              {s.title}
                            </option>
                          ))}
                        </select>
                        <input
                          placeholder={mode === 'MANPOWER' ? 'Role (Mason, Helper...)' : 'Work Category'}
                          value={it.workCategory}
                          onChange={(e) => updateItem(idx, { workCategory: e.target.value })}
                          className="w-36 rounded border border-slate-300 bg-white px-2 py-1"
                        />
                        {mode === 'FULL' && (
                          <input
                            placeholder="Item Code"
                            value={it.itemCode}
                            onChange={(e) => updateItem(idx, { itemCode: e.target.value })}
                            className="w-24 rounded border border-slate-300 bg-white px-2 py-1"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            updateItem(idx, {
                              itemMode: mode === 'MANPOWER' ? 'FULL' : 'MANPOWER',
                              ...(mode === 'FULL'
                                ? {
                                    unit: ['Day', 'Hour', 'Job', 'Lot'].includes(it.unit) ? it.unit : 'Day',
                                    materialRate: 0,
                                    equipmentRate: 0,
                                    brandMaterial: '',
                                    sizeDimensions: '',
                                    warrantyText: '',
                                  }
                                : {}),
                            })
                          }
                          className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                            mode === 'MANPOWER'
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {mode === 'MANPOWER' ? 'Manpower Mode (Simple)' : 'Switch to Manpower'}
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">
                          Rate: {formatINR(lineCalc?.unitRate || 0)}/{it.unit === 'Custom' ? it.customUnit || 'Unit' : it.unit} • Total: {formatINR(lineCalc?.finalAmount || 0)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setItems((prev) => [...prev, { ...it }])}
                          title="Duplicate item"
                          className="rounded border border-slate-300 bg-white p-1 hover:bg-slate-100"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev))
                          }
                          title="Delete item"
                          className="rounded border border-red-200 bg-white p-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {mode === 'MANPOWER' ? (
                      <div className="space-y-2">
                        <div className="grid gap-2 sm:grid-cols-12">
                          <div className="sm:col-span-4">
                            <label className="block text-[10px] font-semibold text-slate-500">
                              Manpower / Job Title *
                            </label>
                            <input
                              placeholder="e.g. Mason, Helper, Painter..."
                              value={it.description}
                              onChange={(e) => updateItem(idx, { description: e.target.value })}
                              className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-medium"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[10px] font-semibold text-slate-500">
                              Work Details (Optional)
                            </label>
                            <input
                              placeholder="e.g. Plastering, patch work..."
                              value={it.specifications}
                              onChange={(e) => updateItem(idx, { specifications: e.target.value })}
                              className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-500">Basis</label>
                            <select
                              value={it.unit}
                              onChange={(e) => updateItem(idx, { unit: e.target.value })}
                              className="w-full rounded border border-slate-300 bg-white px-2 py-1.5"
                            >
                              <option value="Day">Day</option>
                              <option value="Hour">Hour</option>
                              <option value="Job">Job</option>
                              <option value="Lot">Lot</option>
                              <option value="Custom">Custom</option>
                            </select>
                          </div>
                          <div className="sm:col-span-1">
                            <label className="block text-[10px] font-semibold text-slate-500">{qtyLabel}</label>
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              value={it.quantity}
                              onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })}
                              className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-semibold"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-500">
                              Price / {it.unit === 'Custom' ? it.customUnit || 'Unit' : it.unit} (₹)
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={it.labourRate}
                              onChange={(e) =>
                                updateItem(idx, {
                                  labourRate: Number(e.target.value),
                                  materialRate: 0,
                                  equipmentRate: 0,
                                })
                              }
                              className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-semibold"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => updateItem(idx, { showExtras: !it.showExtras })}
                            className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:underline"
                          >
                            {it.showExtras ? 'Hide Discount / Tax' : '+ Discount / Tax Override (Optional)'}
                          </button>
                          {it.unit === 'Custom' && (
                            <input
                              placeholder="Custom Unit"
                              value={it.customUnit}
                              onChange={(e) => updateItem(idx, { customUnit: e.target.value })}
                              className="w-36 rounded border border-slate-300 bg-white px-2 py-1"
                            />
                          )}
                        </div>

                        {it.showExtras && (
                          <div className="grid gap-2 border-t border-slate-200 pt-2 sm:grid-cols-3">
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-500">Item Discount</label>
                              <div className="flex gap-1">
                                <select
                                  value={it.discountType}
                                  onChange={(e) => updateItem(idx, { discountType: e.target.value as any })}
                                  className="rounded border border-slate-300 bg-white px-1 py-1"
                                >
                                  <option value="FIXED">₹</option>
                                  <option value="PERCENT">%</option>
                                </select>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={it.discountValue}
                                  onChange={(e) => updateItem(idx, { discountValue: Number(e.target.value) })}
                                  className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-500">Tax % (Override)</label>
                              <input
                                type="number"
                                min="0"
                                max="28"
                                placeholder={`${gstRate}%`}
                                value={it.taxRate}
                                onChange={(e) => updateItem(idx, { taxRate: e.target.value })}
                                className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-500">Notes</label>
                              <input
                                placeholder="Optional note"
                                value={it.notes}
                                onChange={(e) => updateItem(idx, { notes: e.target.value })}
                                className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {(() => {
                          const hasBrandSize = Boolean(it.showBrandSize || it.brandMaterial || it.sizeDimensions);
                          const hasSplitRates = Boolean(
                            it.showSplitRates ||
                              it.equipmentRate > 0 ||
                              (it.materialRate > 0 && it.labourRate > 0),
                          );
                          const hasDiscountTax = Boolean(
                            it.showDiscountTax || it.discountValue > 0 || it.taxRate !== '',
                          );
                          const hasWarrantyNotes = Boolean(
                            it.showWarrantyNotes || it.warrantyText || it.notes || it.colorFinish,
                          );
                          const combinedRate =
                            Number(it.materialRate || 0) +
                            Number(it.labourRate || 0) +
                            Number(it.equipmentRate || 0);

                          return (
                            <>
                              {/* Simple Essential Row (always shown) */}
                              <div className="grid gap-2 sm:grid-cols-12">
                                <div className="sm:col-span-4">
                                  <label className="block text-[10px] font-semibold text-slate-500">
                                    Work / Item Name *
                                  </label>
                                  <input
                                    placeholder="e.g. JCB Work, Brickwork, Tiles..."
                                    value={it.description}
                                    onChange={(e) => updateItem(idx, { description: e.target.value })}
                                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-medium"
                                  />
                                </div>
                                <div className="sm:col-span-3">
                                  <label className="block text-[10px] font-semibold text-slate-500">
                                    Short Note / Scope (Optional)
                                  </label>
                                  <input
                                    placeholder="e.g. for site cleaning..."
                                    value={it.specifications}
                                    onChange={(e) => updateItem(idx, { specifications: e.target.value })}
                                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                                  />
                                </div>
                                <div className="sm:col-span-2">
                                  <label className="block text-[10px] font-semibold text-slate-500">Unit</label>
                                  <select
                                    value={it.unit}
                                    onChange={(e) => updateItem(idx, { unit: e.target.value })}
                                    className="w-full rounded border border-slate-300 bg-white px-2 py-1.5"
                                  >
                                    {QUOTATION_UNITS.map((u) => (
                                      <option key={u} value={u}>
                                        {u}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div className="sm:col-span-1">
                                  <label className="block text-[10px] font-semibold text-slate-500">{qtyLabel}</label>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={it.quantity}
                                    onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })}
                                    className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-semibold"
                                  />
                                </div>
                                {!hasSplitRates && (
                                  <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-semibold text-slate-500">
                                      Price / {it.unit === 'Custom' ? it.customUnit || 'Unit' : it.unit} (₹)
                                    </label>
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      value={combinedRate}
                                      onChange={(e) => {
                                        const val = Number(e.target.value);
                                        if (it.labourRate > 0 && it.materialRate === 0) {
                                          updateItem(idx, { labourRate: val, materialRate: 0, equipmentRate: 0 });
                                        } else {
                                          updateItem(idx, { materialRate: val, labourRate: 0, equipmentRate: 0 });
                                        }
                                      }}
                                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-semibold"
                                    />
                                  </div>
                                )}
                              </div>

                              {it.unit === 'Custom' && (
                                <input
                                  placeholder="Custom Unit"
                                  value={it.customUnit}
                                  onChange={(e) => updateItem(idx, { customUnit: e.target.value })}
                                  className="w-44 rounded border border-slate-300 bg-white px-2 py-1"
                                />
                              )}

                              {/* Progressive Disclosure Tick-Boxes: tick only if you want extra details */}
                              <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-600">
                                <span className="font-semibold text-slate-500">Add extra details:</span>
                                <label className="inline-flex cursor-pointer items-center gap-1">
                                  <input
                                    type="checkbox"
                                    checked={hasBrandSize}
                                    onChange={(e) =>
                                      updateItem(idx, {
                                        showBrandSize: e.target.checked,
                                        ...(!e.target.checked ? { brandMaterial: '', sizeDimensions: '' } : {}),
                                      })
                                    }
                                  />
                                  Brand & Size
                                </label>
                                <label className="inline-flex cursor-pointer items-center gap-1">
                                  <input
                                    type="checkbox"
                                    checked={hasSplitRates}
                                    onChange={(e) =>
                                      updateItem(idx, {
                                        showSplitRates: e.target.checked,
                                        ...(!e.target.checked
                                          ? { materialRate: combinedRate, labourRate: 0, equipmentRate: 0 }
                                          : {}),
                                      })
                                    }
                                  />
                                  Split Material / Labour / Equip
                                </label>
                                <label className="inline-flex cursor-pointer items-center gap-1">
                                  <input
                                    type="checkbox"
                                    checked={hasDiscountTax}
                                    onChange={(e) =>
                                      updateItem(idx, {
                                        showDiscountTax: e.target.checked,
                                        ...(!e.target.checked ? { discountValue: 0, taxRate: '' } : {}),
                                      })
                                    }
                                  />
                                  Discount & Tax %
                                </label>
                                <label className="inline-flex cursor-pointer items-center gap-1">
                                  <input
                                    type="checkbox"
                                    checked={hasWarrantyNotes}
                                    onChange={(e) =>
                                      updateItem(idx, {
                                        showWarrantyNotes: e.target.checked,
                                        ...(!e.target.checked ? { warrantyText: '', notes: '', colorFinish: '' } : {}),
                                      })
                                    }
                                  />
                                  Warranty & Notes
                                </label>
                              </div>

                              {hasBrandSize && (
                                <div className="grid gap-2 border-t border-slate-200 pt-2 sm:grid-cols-2">
                                  <input
                                    placeholder="Brand / Material"
                                    value={it.brandMaterial}
                                    onChange={(e) => updateItem(idx, { brandMaterial: e.target.value })}
                                    className="rounded border border-slate-300 bg-white px-2 py-1"
                                  />
                                  <input
                                    placeholder="Size / Dimensions"
                                    value={it.sizeDimensions}
                                    onChange={(e) => updateItem(idx, { sizeDimensions: e.target.value })}
                                    className="rounded border border-slate-300 bg-white px-2 py-1"
                                  />
                                </div>
                              )}

                              {hasSplitRates && (
                                <div className="grid gap-2 border-t border-slate-200 pt-2 sm:grid-cols-3">
                                  <div>
                                    <label className="block text-[10px] font-semibold text-slate-500">Material Rate (₹)</label>
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      value={it.materialRate}
                                      onChange={(e) => updateItem(idx, { materialRate: Number(e.target.value) })}
                                      className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10px] font-semibold text-slate-500">Labour Rate (₹)</label>
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      value={it.labourRate}
                                      onChange={(e) => updateItem(idx, { labourRate: Number(e.target.value) })}
                                      className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10px] font-semibold text-slate-500">Equip / Other (₹)</label>
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      value={it.equipmentRate}
                                      onChange={(e) => updateItem(idx, { equipmentRate: Number(e.target.value) })}
                                      className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                                    />
                                  </div>
                                </div>
                              )}

                              {hasDiscountTax && (
                                <div className="grid gap-2 border-t border-slate-200 pt-2 sm:grid-cols-2">
                                  <div>
                                    <label className="block text-[10px] font-semibold text-slate-500">Item Discount</label>
                                    <div className="flex gap-1">
                                      <select
                                        value={it.discountType}
                                        onChange={(e) => updateItem(idx, { discountType: e.target.value as any })}
                                        className="rounded border border-slate-300 bg-white px-1 py-1"
                                      >
                                        <option value="FIXED">₹</option>
                                        <option value="PERCENT">%</option>
                                      </select>
                                      <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={it.discountValue}
                                        onChange={(e) => updateItem(idx, { discountValue: Number(e.target.value) })}
                                        className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                                      />
                                    </div>
                                  </div>
                                  <div>
                                    <label className="block text-[10px] font-semibold text-slate-500">Tax % (Override)</label>
                                    <input
                                      type="number"
                                      min="0"
                                      max="28"
                                      placeholder={`${gstRate}%`}
                                      value={it.taxRate}
                                      onChange={(e) => updateItem(idx, { taxRate: e.target.value })}
                                      className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                                    />
                                  </div>
                                </div>
                              )}

                              {hasWarrantyNotes && (
                                <div className="grid gap-2 border-t border-slate-200 pt-2 sm:grid-cols-2">
                                  <input
                                    placeholder="Warranty (e.g. 12 Months)"
                                    value={it.warrantyText}
                                    onChange={(e) => updateItem(idx, { warrantyText: e.target.value })}
                                    className="rounded border border-slate-300 bg-white px-2 py-1"
                                  />
                                  <input
                                    placeholder={division === 'RENOVATION' ? 'Colour / Finish' : 'Item Notes'}
                                    value={division === 'RENOVATION' ? it.colorFinish : it.notes}
                                    onChange={(e) =>
                                      updateItem(
                                        idx,
                                        division === 'RENOVATION'
                                          ? { colorFinish: e.target.value }
                                          : { notes: e.target.value },
                                      )
                                    }
                                    className="rounded border border-slate-300 bg-white px-2 py-1"
                                  />
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setItems((prev) => [...prev, emptyManpowerItem(sections[0]?.tempId || '', 'Manpower')])}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <Plus className="h-3.5 w-3.5" /> Add Mason / Helper / Manpower
              </button>
              <button
                type="button"
                onClick={() => setItems((prev) => [...prev, emptyItem(sections[0]?.tempId || '', 'General')])}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" /> Add Work / Material Line Item
              </button>
            </div>
          </div>

          {/* 6. Calculation Engine & Taxes */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm text-xs space-y-3">
              <h3 className="text-sm font-bold text-slate-900">6. Taxes, Discounts & Payment Schedule</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Tax Mode</label>
                  <select
                    value={taxMode}
                    onChange={(e) => setTaxMode(e.target.value as any)}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                  >
                    <option value="EXCLUSIVE">Exclusive (+ GST Added)</option>
                    <option value="INCLUSIVE">Inclusive (GST Included in Rates)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Company GST Rate (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="28"
                    step="0.5"
                    value={gstRate}
                    onChange={(e) => setGstRate(Number(e.target.value))}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Transportation (INR ₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={transportationCost}
                    onChange={(e) => setTransportationCost(Number(e.target.value))}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Other Charges (INR ₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={otherCharges}
                    onChange={(e) => setOtherCharges(Number(e.target.value))}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Overall Discount</label>
                  <div className="flex gap-1">
                    <select
                      value={overallDiscountType}
                      onChange={(e) => setOverallDiscountType(e.target.value as any)}
                      className="rounded border border-slate-300 px-2 py-1.5"
                    >
                      <option value="FIXED">Fixed ₹</option>
                      <option value="PERCENT">Percent %</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      value={overallDiscountValue}
                      onChange={(e) => setOverallDiscountValue(Number(e.target.value))}
                      className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Advance Required (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={advancePercent}
                    onChange={(e) => setAdvancePercent(Number(e.target.value))}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={roundOffEnabled}
                  onChange={(e) => setRoundOffEnabled(e.target.checked)}
                />
                Round off Grand Total to nearest Rupee (INR)
              </label>

              <div className="border-t border-slate-200 pt-3">
                <div className="mb-1 font-bold text-slate-700">Follow-up Schedule</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    placeholder="Follow-up notes"
                    value={followUpNotes}
                    onChange={(e) => setFollowUpNotes(e.target.value)}
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm text-xs space-y-1.5">
              <h3 className="mb-2 text-sm font-bold text-slate-900">Quotation Financial Summary</h3>
              <div className="flex justify-between"><span>Total Material Cost:</span><span>{formatINR(calcPreview.totalMaterialCost)}</span></div>
              <div className="flex justify-between"><span>Total Labour Cost:</span><span>{formatINR(calcPreview.totalLabourCost)}</span></div>
              <div className="flex justify-between"><span>Equipment + Transport + Other:</span><span>{formatINR(calcPreview.totalEquipmentCost + calcPreview.transportationCost + calcPreview.otherCharges)}</span></div>
              <div className="flex justify-between font-semibold border-t border-slate-100 pt-1"><span>Subtotal:</span><span>{formatINR(calcPreview.subtotal)}</span></div>
              <div className="flex justify-between text-red-600"><span>Discounts (Item + Overall):</span><span>-{formatINR(calcPreview.itemDiscountTotal + calcPreview.overallDiscountAmount)}</span></div>
              <div className="flex justify-between font-semibold"><span>Taxable Amount:</span><span>{formatINR(calcPreview.taxableAmount)}</span></div>
              {calcPreview.cgstAmount > 0 && <div className="flex justify-between"><span>CGST:</span><span>{formatINR(calcPreview.cgstAmount)}</span></div>}
              {calcPreview.sgstAmount > 0 && <div className="flex justify-between"><span>SGST:</span><span>{formatINR(calcPreview.sgstAmount)}</span></div>}
              {calcPreview.igstAmount > 0 && <div className="flex justify-between"><span>IGST:</span><span>{formatINR(calcPreview.igstAmount)}</span></div>}
              {calcPreview.roundOffAmount !== 0 && <div className="flex justify-between"><span>Round Off:</span><span>{formatINR(calcPreview.roundOffAmount)}</span></div>}
              <div className="flex justify-between border-t border-slate-300 pt-2 text-base font-extrabold text-slate-950">
                <span>Grand Total:</span><span>{formatINR(calcPreview.grandTotal)}</span>
              </div>
              <div className="text-[11px] text-slate-500">{amountInWordsINR(calcPreview.grandTotal)}</div>
              <div className="flex justify-between pt-1 text-amber-800 font-semibold">
                <span>Advance ({advancePercent}%): {formatINR(calcPreview.advanceAmount)}</span>
                <span>Balance: {formatINR(calcPreview.balanceAmount)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: INTERNAL ESTIMATION — ADMIN ONLY */}
      {activeTab === 'INTERNAL' && allowCosting && (
        <div className="rounded-xl border border-amber-300 bg-white p-5 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Internal Estimation & Profitability Analysis (Admin / Estimator Only)
              </h3>
              <p className="text-xs text-red-600 font-medium">
                Confidential: Actual purchase costs, internal labour costs, overheads & profit margins are NEVER exposed in customer quotations or PDFs.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Internal Transport Cost (₹)</label>
              <input
                type="number"
                min="0"
                value={internalTransportCost}
                onChange={(e) => setInternalTransportCost(Number(e.target.value))}
                className="w-full rounded border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Company Overhead (₹)</label>
              <input
                type="number"
                min="0"
                value={overheadCost}
                onChange={(e) => setOverheadCost(Number(e.target.value))}
                className="w-full rounded border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Risk Contingency (₹)</label>
              <input
                type="number"
                min="0"
                value={contingencyCost}
                onChange={(e) => setContingencyCost(Number(e.target.value))}
                className="w-full rounded border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Actual Cost (Mat + Lab + Eqp)</div>
              <div className="text-lg font-bold text-slate-900">
                {formatINR(calcPreview.internalMaterialCost + calcPreview.internalLabourCost + calcPreview.internalEquipmentCost)}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Estimated Total Cost (incl. Overhead)</div>
              <div className="text-lg font-bold text-slate-900">{formatINR(calcPreview.estimatedTotalCost)}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Quoted Revenue (Excl. GST)</div>
              <div className="text-lg font-bold text-slate-900">{formatINR(calcPreview.taxableAmount)}</div>
            </div>
            <div
              className={`rounded-lg border p-3 ${
                calcPreview.expectedProfitAmount >= 0
                  ? 'border-emerald-300 bg-emerald-50'
                  : 'border-red-300 bg-red-50'
              }`}
            >
              <div className="text-xs text-slate-600">Expected Profit & Margin</div>
              <div className="text-lg font-extrabold text-slate-950">
                {formatINR(calcPreview.expectedProfitAmount)} ({calcPreview.expectedProfitMargin}%)
              </div>
            </div>
          </div>

          {/* Turnkey Confidential Internal Costing Breakdown & Actual Project Costing */}
          {(isTurnkeyPackage || pricingFormat === 'TURNKEY_SQFT') && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-sm text-slate-900">
                  Turnkey Internal Costing Breakdown (Confidential — Never Shown to Client)
                </strong>
                {(() => {
                  const bd = turnkeyPackage.internalBreakdown;
                  const bdSum =
                    Number(bd.materialCost || 0) +
                    Number(bd.labourCost || 0) +
                    Number(bd.electricalCost || 0) +
                    Number(bd.plumbingCost || 0) +
                    Number(bd.flooringCost || 0) +
                    Number(bd.doorsWindowsCost || 0) +
                    Number(bd.finishingCost || 0) +
                    Number(bd.contractorPayments || 0) +
                    Number(bd.otherExpenses || 0) +
                    Number(overheadCost || 0) +
                    Number(contingencyCost || 0);
                  const estProf = calcPreview.taxableAmount - bdSum;
                  return (
                    <span className="font-extrabold text-slate-950">
                      Turnkey Est. Cost: {formatINR(bdSum)} • Est. Profit: {formatINR(estProf)}
                    </span>
                  );
                })()}
              </div>
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {TURNKEY_COST_HEADS.map((head) => (
                  <div key={head.key}>
                    <label className="mb-1 block font-semibold text-slate-600">{head.label} (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={turnkeyPackage.internalBreakdown[head.key]}
                      onChange={(e) =>
                        setTurnkeyPackage((prev) => ({
                          ...prev,
                          internalBreakdown: {
                            ...prev.internalBreakdown,
                            [head.key]: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-bold"
                    />
                  </div>
                ))}
              </div>
              {savedRecord?.actualProjectCosting && (
                <div className="grid gap-3 sm:grid-cols-3 rounded-lg border border-indigo-200 bg-indigo-50 p-3">
                  <div>
                    <div className="text-slate-600">Total Actual Project Cost (Site Ledgers)</div>
                    <div className="text-base font-extrabold text-slate-950">
                      {formatINR(savedRecord.actualProjectCosting.totalActualProjectCost)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-600">Actual Material + Labour + Contractor</div>
                    <div className="font-bold text-slate-800">
                      {formatINR(savedRecord.actualProjectCosting.actualMaterialCost)} +{' '}
                      {formatINR(savedRecord.actualProjectCosting.actualLabourCost)} +{' '}
                      {formatINR(savedRecord.actualProjectCosting.contractorPayments)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-600">Actual Profit (Taxable Contract - Actual)</div>
                    <div className="text-base font-extrabold text-emerald-700">
                      {formatINR(savedRecord.actualProjectCosting.actualProfit)}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 pr-3">Qty</th>
                  <th className="py-2 pr-3">Internal Material Unit Cost (₹)</th>
                  <th className="py-2 pr-3">Internal Labour Unit Cost (₹)</th>
                  <th className="py-2 pr-3">Internal Equip Unit Cost (₹)</th>
                  <th className="py-2 text-right">Customer Rate vs Internal Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-2 pr-3 font-medium">{it.description || `Item #${idx + 1}`}</td>
                    <td className="py-2 pr-3">{it.quantity} {it.unit}</td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min="0"
                        value={it.internalMaterialCost}
                        onChange={(e) => updateItem(idx, { internalMaterialCost: Number(e.target.value) })}
                        className="w-28 rounded border border-slate-300 px-2 py-1"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min="0"
                        value={it.internalLabourCost}
                        onChange={(e) => updateItem(idx, { internalLabourCost: Number(e.target.value) })}
                        className="w-28 rounded border border-slate-300 px-2 py-1"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min="0"
                        value={it.internalEquipmentCost}
                        onChange={(e) => updateItem(idx, { internalEquipmentCost: Number(e.target.value) })}
                        className="w-28 rounded border border-slate-300 px-2 py-1"
                      />
                    </td>
                    <td className="py-2 text-right font-semibold">
                      {formatINR(calcPreview.items[idx]?.unitRate || 0)} vs{' '}
                      {formatINR(it.internalMaterialCost + it.internalLabourCost + it.internalEquipmentCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: SCOPE & TERMS */}
      {activeTab === 'TERMS' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">Scope of Work, Exclusions & Terms (24 Sections)</h3>
            <button
              type="button"
              onClick={handleApplyTermsTemplate}
              className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
            >
              Load Standard Company Terms
            </button>
          </div>
          <div className="grid gap-3 md:grid-cols-2 text-xs">
            {QUOTATION_SCOPE_KEYS.map((k) => (
              <div key={k.key}>
                <label className="mb-1 block font-semibold text-slate-700">{k.label}</label>
                <textarea
                  rows={2}
                  value={scopeSections[k.key] || ''}
                  onChange={(e) => setScopeSections({ ...scopeSections, [k.key]: e.target.value })}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              </div>
            ))}
          </div>

          <div className="border-t border-slate-200 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">Custom Quotation Clauses</span>
              <button
                type="button"
                onClick={() => setCustomClauses((prev) => [...prev, { title: '', content: '' }])}
                className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold"
              >
                <Plus className="h-3 w-3" /> Add Custom Clause
              </button>
            </div>
            <div className="space-y-2">
              {customClauses.map((c, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-3 text-xs">
                  <input
                    placeholder="Clause Title"
                    value={c.title}
                    onChange={(e) =>
                      setCustomClauses((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)),
                      )
                    }
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    placeholder="Clause Text"
                    value={c.content}
                    onChange={(e) =>
                      setCustomClauses((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, content: e.target.value } : x)),
                      )
                    }
                    className="sm:col-span-2 rounded border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ATTACHMENTS */}
      {activeTab === 'ATTACHMENTS' && savedRecord && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Drawings, Photos, BOQ & Catalogue Attachments</h3>
          <div className="grid gap-3 sm:grid-cols-4 text-xs items-end rounded-lg bg-slate-50 p-3">
            <select
              value={attCategory}
              onChange={(e) => setAttCategory(e.target.value)}
              className="rounded border border-slate-300 bg-white px-2.5 py-2"
            >
              <option value="DRAWING">Architectural Drawing</option>
              <option value="FLOOR_PLAN">Floor Plan</option>
              <option value="BOQ">BOQ File</option>
              <option value="MATERIAL_SPEC">Material Specifications</option>
              <option value="CATALOGUE">Product Catalogue</option>
              <option value="SITE_PHOTO">Site Photograph</option>
              <option value="INSPECTION_REPORT">Inspection Report</option>
              <option value="DESIGN_REF">Design Reference</option>
              <option value="OTHER">Other Document</option>
            </select>
            <input
              placeholder="Document Title"
              value={attTitle}
              onChange={(e) => setAttTitle(e.target.value)}
              className="rounded border border-slate-300 bg-white px-2.5 py-2"
            />
            <label className="inline-flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={attIncludePdf}
                onChange={(e) => setAttIncludePdf(e.target.checked)}
              />
              Include in Customer PDF
            </label>
            <input type="file" onChange={handleFileUpload} className="text-xs" />
          </div>

          <div className="space-y-2 text-xs">
            {(savedRecord.attachments || []).map((att: any) => (
              <div
                key={att.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3"
              >
                <div>
                  <span className="mr-2 rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {att.category}
                  </span>
                  <strong>{att.title}</strong> <span className="text-slate-500">({att.fileName})</span>
                </div>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={att.includeInPdf}
                      onChange={async (e) => {
                        await apiFetch(`/quotations/${savedRecord.id}/attachments/${att.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ includeInPdf: e.target.checked }),
                        });
                        await loadQuotation(savedRecord.id);
                      }}
                    />
                    Include in PDF
                  </label>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/quotations/${savedRecord.id}/attachments/${att.id}`, {
                        method: 'DELETE',
                      });
                      await loadQuotation(savedRecord.id);
                    }}
                    className="text-red-600 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: REVISIONS & APPROVALS */}
      {activeTab === 'REVISIONS' && savedRecord && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Create New Quotation Revision</h3>
            <p className="text-xs text-slate-500">
              Snapshots current Version V{savedRecord.versionNumber} and lets you modify pricing/items safely without overwriting history.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                placeholder="Revision Reason (e.g. Customer requested Italian marble & extra electrical points)"
                value={revisionReason}
                onChange={(e) => setRevisionReason(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={handleRevise}
                className="rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Create Revision V{savedRecord.versionNumber + 1}
              </button>
            </div>

            {(savedRecord.versions || []).length > 0 && (
              <div className="mt-3 space-y-2 text-xs">
                {savedRecord.versions.map((v: any) => (
                  <div key={v.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="flex justify-between font-bold text-slate-900">
                      <span>{v.quotationNumber} — {v.revisionReason}</span>
                      <span>
                        {formatINR(v.previousAmount)} → {formatINR(v.revisedAmount)}
                      </span>
                    </div>
                    <div className="mt-1 text-slate-600">
                      Added: {v.diffSummary?.addedItems?.length || 0} • Removed:{' '}
                      {v.diffSummary?.removedItems?.length || 0} • Modified:{' '}
                      {v.diffSummary?.modifiedItems?.length || 0}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Customer Approvals & Audit Activity</h3>
            {(savedRecord.approvals || []).map((a: any) => (
              <div key={a.id} className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs">
                <div className="font-bold">
                  {a.decision} by {a.customerName} ({formatDate(a.decidedAt)})
                </div>
                {a.comments && <div className="text-slate-700">Comments: {a.comments}</div>}
                {a.signatureData?.startsWith('data:image/') && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.signatureData} alt="Signature" className="mt-2 h-12 border bg-white p-1" />
                )}
              </div>
            ))}
            <div className="space-y-1 text-xs">
              {(savedRecord.activityLogs || []).slice(0, 12).map((log: any) => (
                <div key={log.id} className="flex justify-between border-b border-slate-100 py-1">
                  <span>
                    <strong>{log.action}:</strong> {log.details}
                  </span>
                  <span className="text-slate-500">{formatDate(log.createdAt)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showPrintModal && savedRecord && (
        <QuotationPrintModal
          quotation={savedRecord}
          initialFormat={pricingFormat}
          onClose={() => setShowPrintModal(false)}
        />
      )}

      {decisionModal && savedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form
            onSubmit={handleManualDecisionSubmit}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Record Customer Decision — {savedRecord.quotationNumber}
                </h3>
                <p className="text-slate-500">
                  Manually record customer approval, decline, or delay/follow-up for audit history.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDecisionModal(null)}
                className="rounded border border-slate-300 px-2 py-1 font-semibold text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDecisionModal('ACCEPTED')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold ${
                  decisionModal === 'ACCEPTED'
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-300 bg-white text-slate-700'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Approve (Accepted)
              </button>
              <button
                type="button"
                onClick={() => setDecisionModal('REJECTED')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold ${
                  decisionModal === 'REJECTED'
                    ? 'bg-red-600 text-white'
                    : 'border border-slate-300 bg-white text-slate-700'
                }`}
              >
                <XCircle className="h-3.5 w-3.5" /> Decline (Rejected)
              </button>
              <button
                type="button"
                onClick={() => setDecisionModal('UNDER_NEGOTIATION')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold ${
                  decisionModal === 'UNDER_NEGOTIATION'
                    ? 'bg-amber-500 text-slate-950'
                    : 'border border-slate-300 bg-white text-slate-700'
                }`}
              >
                <Clock className="h-3.5 w-3.5" /> Delay / Follow-up
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Customer / Party Name *</label>
                <input
                  required
                  placeholder="Confirmed by whom?"
                  value={decisionName}
                  onChange={(e) => setDecisionName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Customer Email (Optional)</label>
                <input
                  type="email"
                  placeholder="email@example.com"
                  value={decisionEmail}
                  onChange={(e) => setDecisionEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                />
              </div>
            </div>

            {decisionModal === 'UNDER_NEGOTIATION' && (
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Next Follow-up / Delay Until Date</label>
                <input
                  type="date"
                  value={decisionFollowUpDate}
                  onChange={(e) => setDecisionFollowUpDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                {decisionModal === 'ACCEPTED'
                  ? 'Approval Confirmation Notes (Phone / WhatsApp / Signed Copy)'
                  : decisionModal === 'REJECTED'
                    ? 'Decline / Rejection Reason'
                    : 'Delay / Negotiation Reason'}
              </label>
              <textarea
                rows={3}
                placeholder={
                  decisionModal === 'ACCEPTED'
                    ? 'e.g. Customer confirmed over phone / WhatsApp and paid advance...'
                    : decisionModal === 'REJECTED'
                      ? 'e.g. Customer declined due to budget or postponed project...'
                      : 'e.g. Customer requested 1-week delay / asked for revised rates...'
                }
                value={decisionComments}
                onChange={(e) => setDecisionComments(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setDecisionModal(null)}
                className="rounded-lg border border-slate-300 px-3 py-2 font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={decisionSubmitting}
                className={`rounded-lg px-4 py-2 font-bold ${
                  decisionModal === 'ACCEPTED'
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : decisionModal === 'REJECTED'
                      ? 'bg-red-600 text-white hover:bg-red-500'
                      : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                }`}
              >
                {decisionSubmitting
                  ? 'Saving...'
                  : decisionModal === 'ACCEPTED'
                    ? 'Confirm Customer Approval'
                    : decisionModal === 'REJECTED'
                      ? 'Confirm Decline'
                      : 'Save Delay & Follow-up'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
