export enum Permission {
  // Platform
  SAAS_MANAGE_TENANTS = 'SAAS_MANAGE_TENANTS',
  // Company & RBAC
  COMPANY_SETTINGS_READ = 'COMPANY_SETTINGS_READ',
  COMPANY_SETTINGS_WRITE = 'COMPANY_SETTINGS_WRITE',
  USERS_READ = 'USERS_READ',
  USERS_MANAGE = 'USERS_MANAGE',
  ROLES_MANAGE = 'ROLES_MANAGE',
  AUDIT_READ = 'AUDIT_READ',
  // Projects & Sites
  PROJECTS_READ = 'PROJECTS_READ',
  PROJECTS_WRITE = 'PROJECTS_WRITE',
  SITES_READ = 'SITES_READ',
  SITES_WRITE = 'SITES_WRITE',
  // Labour & Wages
  LABOUR_READ = 'LABOUR_READ',
  LABOUR_WRITE = 'LABOUR_WRITE',
  ATTENDANCE_READ = 'ATTENDANCE_READ',
  ATTENDANCE_WRITE = 'ATTENDANCE_WRITE',
  WORK_MEASUREMENT_WRITE = 'WORK_MEASUREMENT_WRITE',
  WAGES_CALCULATE = 'WAGES_CALCULATE',
  WAGES_APPROVE = 'WAGES_APPROVE',
  LABOUR_PAYMENT_WRITE = 'LABOUR_PAYMENT_WRITE',
  // Procurement & Inventory
  SUPPLIERS_READ = 'SUPPLIERS_READ',
  SUPPLIERS_WRITE = 'SUPPLIERS_WRITE',
  MATERIALS_READ = 'MATERIALS_READ',
  MATERIALS_WRITE = 'MATERIALS_WRITE',
  PR_READ = 'PR_READ',
  PR_WRITE = 'PR_WRITE',
  PR_APPROVE = 'PR_APPROVE',
  PO_READ = 'PO_READ',
  PO_WRITE = 'PO_WRITE',
  PO_APPROVE = 'PO_APPROVE',
  GRN_WRITE = 'GRN_WRITE',
  INVENTORY_READ = 'INVENTORY_READ',
  STOCK_TRANSFER_WRITE = 'STOCK_TRANSFER_WRITE',
  MATERIAL_CONSUMPTION_WRITE = 'MATERIAL_CONSUMPTION_WRITE',
  MATERIAL_WASTAGE_RETURN_WRITE = 'MATERIAL_WASTAGE_RETURN_WRITE',
  // Accounting
  ACCOUNTING_READ = 'ACCOUNTING_READ',
  ACCOUNTING_POST = 'ACCOUNTING_POST',
  // Customers, Renovation, Handyman, Maintenance & Service Invoicing
  CUSTOMERS_READ = 'CUSTOMERS_READ',
  CUSTOMERS_WRITE = 'CUSTOMERS_WRITE',
  RENOVATION_READ = 'RENOVATION_READ',
  RENOVATION_WRITE = 'RENOVATION_WRITE',
  SERVICES_READ = 'SERVICES_READ',
  SERVICES_WRITE = 'SERVICES_WRITE',
  TECHNICIANS_WRITE = 'TECHNICIANS_WRITE',
  AMC_WRITE = 'AMC_WRITE',
  WARRANTY_WRITE = 'WARRANTY_WRITE',
  SERVICE_INVOICE_WRITE = 'SERVICE_INVOICE_WRITE',
  // Document Management & Printing
  DOCUMENTS_READ_ALL = 'DOCUMENTS_READ_ALL',
  DOCUMENTS_PRINT_DOWNLOAD = 'DOCUMENTS_PRINT_DOWNLOAD',
  DOCUMENTS_INVOICE_PAYMENT = 'DOCUMENTS_INVOICE_PAYMENT',
  DOCUMENTS_JOB_TECH = 'DOCUMENTS_JOB_TECH',
  // Estimation & Quotation Builder
  QUOTATIONS_READ = 'QUOTATIONS_READ',
  QUOTATIONS_WRITE = 'QUOTATIONS_WRITE',
  QUOTATIONS_APPROVE_INTERNAL = 'QUOTATIONS_APPROVE_INTERNAL',
  QUOTATIONS_SEND = 'QUOTATIONS_SEND',
  QUOTATIONS_COSTING_READ = 'QUOTATIONS_COSTING_READ',
  QUOTATIONS_CONVERT = 'QUOTATIONS_CONVERT',
  QUOTATIONS_TEMPLATES_WRITE = 'QUOTATIONS_TEMPLATES_WRITE',
  // Site-wise Financial Management
  SITE_FINANCIALS_READ = 'SITE_FINANCIALS_READ',
  SITE_FINANCIALS_WRITE = 'SITE_FINANCIALS_WRITE',
  // Site-wise Material Approvals & Valuation
  SITE_MATERIALS_APPROVE = 'SITE_MATERIALS_APPROVE',
  // Full Interior Design Product & Material Selection
  INTERIOR_READ = 'INTERIOR_READ',
  INTERIOR_WRITE = 'INTERIOR_WRITE',
  INTERIOR_APPROVE = 'INTERIOR_APPROVE',
  INTERIOR_BUDGET_READ = 'INTERIOR_BUDGET_READ',
}

export const ALL_PERMISSIONS: Permission[] = Object.values(Permission);

export const SYSTEM_ROLE_DEFAULTS: Record<string, Permission[]> = {
  COMPANY_ADMIN: ALL_PERMISSIONS.filter((p) => p !== Permission.SAAS_MANAGE_TENANTS),
  COMPANY_OWNER: ALL_PERMISSIONS.filter((p) => p !== Permission.SAAS_MANAGE_TENANTS),
  ESTIMATOR: [
    Permission.COMPANY_SETTINGS_READ,
    Permission.CUSTOMERS_READ,
    Permission.CUSTOMERS_WRITE,
    Permission.PROJECTS_READ,
    Permission.MATERIALS_READ,
    Permission.LABOUR_READ,
    Permission.SERVICES_READ,
    Permission.RENOVATION_READ,
    Permission.QUOTATIONS_READ,
    Permission.QUOTATIONS_WRITE,
    Permission.QUOTATIONS_COSTING_READ,
    Permission.QUOTATIONS_TEMPLATES_WRITE,
    Permission.DOCUMENTS_PRINT_DOWNLOAD,
    Permission.INTERIOR_READ,
    Permission.INTERIOR_WRITE,
    Permission.INTERIOR_BUDGET_READ,
  ],
  SALESPERSON: [
    Permission.COMPANY_SETTINGS_READ,
    Permission.CUSTOMERS_READ,
    Permission.CUSTOMERS_WRITE,
    Permission.PROJECTS_READ,
    Permission.SERVICES_READ,
    Permission.QUOTATIONS_READ,
    Permission.QUOTATIONS_WRITE,
    Permission.QUOTATIONS_SEND,
    Permission.DOCUMENTS_PRINT_DOWNLOAD,
  ],
  PROJECT_MANAGER: [
    Permission.COMPANY_SETTINGS_READ,
    Permission.USERS_READ,
    Permission.PROJECTS_READ,
    Permission.PROJECTS_WRITE,
    Permission.SITES_READ,
    Permission.SITES_WRITE,
    Permission.LABOUR_READ,
    Permission.ATTENDANCE_READ,
    Permission.WORK_MEASUREMENT_WRITE,
    Permission.WAGES_CALCULATE,
    Permission.WAGES_APPROVE,
    Permission.SUPPLIERS_READ,
    Permission.MATERIALS_READ,
    Permission.PR_READ,
    Permission.PR_WRITE,
    Permission.PR_APPROVE,
    Permission.PO_READ,
    Permission.PO_APPROVE,
    Permission.INVENTORY_READ,
    Permission.STOCK_TRANSFER_WRITE,
    Permission.MATERIAL_CONSUMPTION_WRITE,
    Permission.MATERIAL_WASTAGE_RETURN_WRITE,
    Permission.ACCOUNTING_READ,
    Permission.AUDIT_READ,
    Permission.CUSTOMERS_READ,
    Permission.CUSTOMERS_WRITE,
    Permission.RENOVATION_READ,
    Permission.RENOVATION_WRITE,
    Permission.SERVICES_READ,
    Permission.SERVICES_WRITE,
    Permission.AMC_WRITE,
    Permission.WARRANTY_WRITE,
    Permission.DOCUMENTS_PRINT_DOWNLOAD,
    Permission.DOCUMENTS_JOB_TECH,
    Permission.QUOTATIONS_READ,
    Permission.QUOTATIONS_WRITE,
    Permission.QUOTATIONS_APPROVE_INTERNAL,
    Permission.QUOTATIONS_CONVERT,
    Permission.SITE_FINANCIALS_READ,
    Permission.SITE_FINANCIALS_WRITE,
    Permission.SITE_MATERIALS_APPROVE,
    Permission.INTERIOR_READ,
    Permission.INTERIOR_WRITE,
    Permission.INTERIOR_APPROVE,
    Permission.INTERIOR_BUDGET_READ,
  ],
  SITE_ENGINEER: [
    Permission.PROJECTS_READ,
    Permission.SITES_READ,
    Permission.LABOUR_READ,
    Permission.ATTENDANCE_READ,
    Permission.ATTENDANCE_WRITE,
    Permission.WORK_MEASUREMENT_WRITE,
    Permission.MATERIALS_READ,
    Permission.PR_READ,
    Permission.PR_WRITE,
    Permission.PO_READ,
    Permission.GRN_WRITE,
    Permission.INVENTORY_READ,
    Permission.STOCK_TRANSFER_WRITE,
    Permission.MATERIAL_CONSUMPTION_WRITE,
    Permission.MATERIAL_WASTAGE_RETURN_WRITE,
    Permission.RENOVATION_READ,
    Permission.RENOVATION_WRITE,
    Permission.SERVICES_READ,
  ],
  STORE_KEEPER: [
    Permission.PROJECTS_READ,
    Permission.SITES_READ,
    Permission.SUPPLIERS_READ,
    Permission.MATERIALS_READ,
    Permission.MATERIALS_WRITE,
    Permission.PR_READ,
    Permission.PO_READ,
    Permission.GRN_WRITE,
    Permission.INVENTORY_READ,
    Permission.STOCK_TRANSFER_WRITE,
    Permission.MATERIAL_CONSUMPTION_WRITE,
    Permission.MATERIAL_WASTAGE_RETURN_WRITE,
    Permission.RENOVATION_READ,
    Permission.RENOVATION_WRITE,
    Permission.SERVICES_READ,
    Permission.SITE_MATERIALS_APPROVE,
  ],
  PROCUREMENT_OFFICER: [
    Permission.PROJECTS_READ,
    Permission.SITES_READ,
    Permission.SUPPLIERS_READ,
    Permission.SUPPLIERS_WRITE,
    Permission.MATERIALS_READ,
    Permission.MATERIALS_WRITE,
    Permission.PR_READ,
    Permission.PR_WRITE,
    Permission.PO_READ,
    Permission.PO_WRITE,
    Permission.INVENTORY_READ,
    Permission.ACCOUNTING_READ,
  ],
  LABOUR_SUPERVISOR: [
    Permission.PROJECTS_READ,
    Permission.SITES_READ,
    Permission.LABOUR_READ,
    Permission.LABOUR_WRITE,
    Permission.ATTENDANCE_READ,
    Permission.ATTENDANCE_WRITE,
    Permission.WORK_MEASUREMENT_WRITE,
    Permission.WAGES_CALCULATE,
  ],
  ACCOUNTANT: [
    Permission.COMPANY_SETTINGS_READ,
    Permission.PROJECTS_READ,
    Permission.SITES_READ,
    Permission.LABOUR_READ,
    Permission.ATTENDANCE_READ,
    Permission.WAGES_CALCULATE,
    Permission.WAGES_APPROVE,
    Permission.LABOUR_PAYMENT_WRITE,
    Permission.SUPPLIERS_READ,
    Permission.MATERIALS_READ,
    Permission.PO_READ,
    Permission.INVENTORY_READ,
    Permission.ACCOUNTING_READ,
    Permission.ACCOUNTING_POST,
    Permission.AUDIT_READ,
    Permission.CUSTOMERS_READ,
    Permission.SERVICES_READ,
    Permission.SERVICE_INVOICE_WRITE,
    Permission.AMC_WRITE,
    Permission.DOCUMENTS_INVOICE_PAYMENT,
    Permission.DOCUMENTS_PRINT_DOWNLOAD,
    Permission.QUOTATIONS_READ,
    Permission.QUOTATIONS_COSTING_READ,
    Permission.SITE_FINANCIALS_READ,
    Permission.SITE_FINANCIALS_WRITE,
    Permission.SITE_MATERIALS_APPROVE,
    Permission.INTERIOR_READ,
    Permission.INTERIOR_BUDGET_READ,
  ],
  INTERIOR_DESIGNER: [
    Permission.COMPANY_SETTINGS_READ,
    Permission.CUSTOMERS_READ,
    Permission.CUSTOMERS_WRITE,
    Permission.PROJECTS_READ,
    Permission.SITES_READ,
    Permission.MATERIALS_READ,
    Permission.PR_READ,
    Permission.PR_WRITE,
    Permission.QUOTATIONS_READ,
    Permission.QUOTATIONS_WRITE,
    Permission.DOCUMENTS_PRINT_DOWNLOAD,
    Permission.INTERIOR_READ,
    Permission.INTERIOR_WRITE,
    Permission.INTERIOR_APPROVE,
    Permission.INTERIOR_BUDGET_READ,
  ],
  SERVICE_COORDINATOR: [
    Permission.CUSTOMERS_READ,
    Permission.CUSTOMERS_WRITE,
    Permission.PROJECTS_READ,
    Permission.SITES_READ,
    Permission.MATERIALS_READ,
    Permission.INVENTORY_READ,
    Permission.MATERIAL_CONSUMPTION_WRITE,
    Permission.SERVICES_READ,
    Permission.SERVICES_WRITE,
    Permission.TECHNICIANS_WRITE,
    Permission.AMC_WRITE,
    Permission.WARRANTY_WRITE,
    Permission.SERVICE_INVOICE_WRITE,
    Permission.DOCUMENTS_PRINT_DOWNLOAD,
    Permission.DOCUMENTS_JOB_TECH,
    Permission.DOCUMENTS_INVOICE_PAYMENT,
    Permission.QUOTATIONS_READ,
    Permission.QUOTATIONS_WRITE,
    Permission.QUOTATIONS_SEND,
    Permission.QUOTATIONS_CONVERT,
    Permission.SITE_FINANCIALS_READ,
    Permission.SITE_FINANCIALS_WRITE,
    Permission.SITE_MATERIALS_APPROVE,
  ],
  TECHNICIAN: [
    Permission.SERVICES_READ,
    Permission.DOCUMENTS_JOB_TECH,
    Permission.QUOTATIONS_READ,
    Permission.QUOTATIONS_WRITE,
  ],
  CUSTOMER: [
    Permission.SERVICES_READ,
    Permission.QUOTATIONS_READ,
    Permission.INTERIOR_READ,
    Permission.INTERIOR_APPROVE,
    Permission.DOCUMENTS_PRINT_DOWNLOAD,
  ],
};

export interface GstBreakdown {
  taxableAmount: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  totalAmount: number;
  supplyType: 'INTRA_STATE' | 'INTER_STATE';
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateGstBreakdown(
  taxableAmount: number,
  gstRatePercent: number,
  companyStateCode?: string | null,
  counterpartyStateCode?: string | null,
): GstBreakdown {
  const cleanTaxable = roundMoney(taxableAmount);
  const isInterState =
    Boolean(companyStateCode) &&
    Boolean(counterpartyStateCode) &&
    companyStateCode!.trim().toUpperCase() !== counterpartyStateCode!.trim().toUpperCase();

  if (isInterState) {
    const igstAmount = roundMoney((cleanTaxable * gstRatePercent) / 100);
    return {
      taxableAmount: cleanTaxable,
      cgstRate: 0,
      sgstRate: 0,
      igstRate: gstRatePercent,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount,
      totalTax: igstAmount,
      totalAmount: roundMoney(cleanTaxable + igstAmount),
      supplyType: 'INTER_STATE',
    };
  }

  const halfRate = gstRatePercent / 2;
  const cgstAmount = roundMoney((cleanTaxable * halfRate) / 100);
  const sgstAmount = roundMoney((cleanTaxable * halfRate) / 100);
  const totalTax = roundMoney(cgstAmount + sgstAmount);
  return {
    taxableAmount: cleanTaxable,
    cgstRate: halfRate,
    sgstRate: halfRate,
    igstRate: 0,
    cgstAmount,
    sgstAmount,
    igstAmount: 0,
    totalTax,
    totalAmount: roundMoney(cleanTaxable + totalTax),
    supplyType: 'INTRA_STATE',
  };
}

export const INDIAN_STATE_CODES: Array<{ code: string; name: string }> = [
  { code: '27', name: 'Maharashtra (27)' },
  { code: '29', name: 'Karnataka (29)' },
  { code: '07', name: 'Delhi (07)' },
  { code: '33', name: 'Tamil Nadu (33)' },
  { code: '24', name: 'Gujarat (24)' },
  { code: '36', name: 'Telangana (36)' },
  { code: '06', name: 'Haryana (06)' },
  { code: '09', name: 'Uttar Pradesh (09)' },
  { code: '19', name: 'West Bengal (19)' },
  { code: '08', name: 'Rajasthan (08)' },
];

export enum DocumentType {
  CUSTOMER_BOOKING_RECEIPT = 'CUSTOMER_BOOKING_RECEIPT',
  JOB_DETAILS_REPORT = 'JOB_DETAILS_REPORT',
  TECHNICIAN_ASSIGNMENT_SHEET = 'TECHNICIAN_ASSIGNMENT_SHEET',
  SERVICE_INSPECTION_REPORT = 'SERVICE_INSPECTION_REPORT',
  SERVICE_QUOTATION = 'SERVICE_QUOTATION',
  CUSTOMER_APPROVED_ESTIMATE = 'CUSTOMER_APPROVED_ESTIMATE',
  MATERIAL_CONSUMPTION_REPORT = 'MATERIAL_CONSUMPTION_REPORT',
  JOB_COMPLETION_REPORT = 'JOB_COMPLETION_REPORT',
  BEFORE_AFTER_PHOTOS_REPORT = 'BEFORE_AFTER_PHOTOS_REPORT',
  CUSTOMER_COMPLETION_ACK = 'CUSTOMER_COMPLETION_ACK',
  CUSTOMER_INVOICE = 'CUSTOMER_INVOICE',
  PAYMENT_RECEIPT = 'PAYMENT_RECEIPT',
  TECHNICIAN_WORK_REPORT = 'TECHNICIAN_WORK_REPORT',
  TECHNICIAN_EARNINGS_STATEMENT = 'TECHNICIAN_EARNINGS_STATEMENT',
  WARRANTY_CERTIFICATE = 'WARRANTY_CERTIFICATE',
  AMC_SERVICE_REPORT = 'AMC_SERVICE_REPORT',
}

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  [DocumentType.CUSTOMER_BOOKING_RECEIPT]: '1. Customer Service Booking Receipt',
  [DocumentType.JOB_DETAILS_REPORT]: '2. Job Details Report',
  [DocumentType.TECHNICIAN_ASSIGNMENT_SHEET]: '3. Technician Job Assignment Sheet',
  [DocumentType.SERVICE_INSPECTION_REPORT]: '4. Service Inspection Report',
  [DocumentType.SERVICE_QUOTATION]: '5. Service Quotation / Estimate',
  [DocumentType.CUSTOMER_APPROVED_ESTIMATE]: '6. Customer Approved Estimate',
  [DocumentType.MATERIAL_CONSUMPTION_REPORT]: '7. Material Consumption Report',
  [DocumentType.JOB_COMPLETION_REPORT]: '8. Job Completion Report',
  [DocumentType.BEFORE_AFTER_PHOTOS_REPORT]: '9. Before & After Job Photos Report',
  [DocumentType.CUSTOMER_COMPLETION_ACK]: '10. Customer Work Completion Acknowledgement',
  [DocumentType.CUSTOMER_INVOICE]: '11. Customer GST Invoice',
  [DocumentType.PAYMENT_RECEIPT]: '12. Payment Receipt',
  [DocumentType.TECHNICIAN_WORK_REPORT]: '13. Technician Work Report',
  [DocumentType.TECHNICIAN_EARNINGS_STATEMENT]: '14. Technician Earnings Statement',
  [DocumentType.WARRANTY_CERTIFICATE]: '15. Warranty Certificate',
  [DocumentType.AMC_SERVICE_REPORT]: '16. AMC Service Report',
};

export function amountInWordsINR(amount: number): string {
  const num = roundMoney(Math.max(0, amount));
  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (n: number): string => {
    if (n === 0) return '';
    if (n < 20) return ones[n];
    return `${tens[Math.floor(n / 10)]}${n % 10 ? ' ' + ones[n % 10] : ''}`.trim();
  };

  const threeDigits = (n: number): string => {
    if (n === 0) return '';
    const h = Math.floor(n / 100);
    const rem = n % 100;
    return `${h ? ones[h] + ' Hundred' : ''}${h && rem ? ' ' : ''}${twoDigits(rem)}`.trim();
  };

  const convertInt = (n: number): string => {
    if (n === 0) return 'Zero';
    const crore = Math.floor(n / 10000000);
    const lakh = Math.floor((n % 10000000) / 100000);
    const thousand = Math.floor((n % 100000) / 1000);
    const rest = n % 1000;
    const parts: string[] = [];
    if (crore) parts.push(`${convertInt(crore)} Crore`);
    if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
    if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
    if (rest) parts.push(threeDigits(rest));
    return parts.join(' ').trim();
  };

  const rupeeWords = `Rupees ${convertInt(rupees)}`;
  if (paise > 0) {
    return `${rupeeWords} and ${twoDigits(paise)} Paise Only`;
  }
  return `${rupeeWords} Only`;
}

export * from './quotations';
export * from './calculator';
export * from './material-specs';
export * from './theme';
export * from './interior-design';
