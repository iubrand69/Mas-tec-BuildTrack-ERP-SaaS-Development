export type ErpStatus = 'AVAILABLE' | 'COMING_SOON';

export interface ErpProduct {
  id: string;
  name: string;
  subtitle: string;
  industry: string;
  description: string;
  status: ErpStatus;
  features: string[];
  exploreHref?: string;
  loginHref?: string;
  iconKey:
    | 'building'
    | 'grid'
    | 'shoppingBasket'
    | 'wrench'
    | 'store'
    | 'footprints'
    | 'layers'
    | 'warehouse'
    | 'shirt'
    | 'anchor';
}

export const ERP_PRODUCTS: ErpProduct[] = [
  {
    id: 'buildtrack',
    name: 'MasTec BuildTrack ERP',
    subtitle: 'Construction Management SaaS',
    industry: 'Construction',
    description:
      'End-to-end multi-tenant construction ERP covering BOQ estimation, KSRB workflows, site financials, labour wages, procurement, and GST accounting.',
    status: 'AVAILABLE',
    features: [
      'Project Management',
      'BOQ & Estimation',
      'Labour Management',
      'Material Management',
      'Site Expenses',
      'Project Costing',
    ],
    exploreHref: 'https://mastec.store/demo',
    loginHref: 'https://mastec.store/login',
    iconKey: 'building',
  },
  {
    id: 'tiles-showroom',
    name: 'Tiles Showroom ERP',
    subtitle: 'Tile, Sanitary & Surface Retail',
    industry: 'Retail',
    description:
      'Batch, shade, and box-sq.ft. inventory control, showroom quotations, breakage tracking, and contractor commission billing.',
    status: 'COMING_SOON',
    features: ['Shade & Batch Stock', 'Box / Sq.Ft. Billing', 'Showroom Quotations'],
    iconKey: 'grid',
  },
  {
    id: 'grocery',
    name: 'Grocery ERP',
    subtitle: 'Retail & Kirana Operations',
    industry: 'Retail',
    description:
      'Fast POS billing, barcode inventory, expiry & batch alerts, supplier purchase ledgers, and GST-compliant invoicing.',
    status: 'COMING_SOON',
    features: ['Fast POS Billing', 'Expiry & Batch Alerts', 'Supplier Ledgers'],
    iconKey: 'shoppingBasket',
  },
  {
    id: 'hardware',
    name: 'Hardware ERP',
    subtitle: 'Tools, Fasteners & Electricals',
    industry: 'Wholesale',
    description:
      'Multi-unit SKU catalog, wholesale & retail price tiers, credit udhar management, and counter billing.',
    status: 'COMING_SOON',
    features: ['Multi-Unit SKUs', 'Price Tiers', 'Credit & Udhar Tracking'],
    iconKey: 'wrench',
  },
  {
    id: 'supermarket',
    name: 'Supermarket ERP',
    subtitle: 'Multi-Counter Retail Chains',
    industry: 'Retail',
    description:
      'Centralized multi-lane POS, shelf replenishment, loyalty programs, vendor rebates, and store-wise profitability.',
    status: 'COMING_SOON',
    features: ['Multi-Lane POS', 'Auto Replenishment', 'Store Analytics'],
    iconKey: 'store',
  },
  {
    id: 'shoes-showroom',
    name: 'Shoes Showroom ERP',
    subtitle: 'Footwear Size & Style Matrix',
    industry: 'Fashion',
    description:
      'Size-color-style matrix stock, barcode tagging, seasonal collections, exchange workflows, and multi-branch transfers.',
    status: 'COMING_SOON',
    features: ['Size & Style Matrix', 'Barcode Tagging', 'Branch Transfers'],
    iconKey: 'footprints',
  },
  {
    id: 'building-materials',
    name: 'Building Materials ERP',
    subtitle: 'Cement, Steel & Aggregates Trade',
    industry: 'Wholesale',
    description:
      'Weighbridge dispatch, bulk yard stock, fleet trip billing, site delivery challans, and dealer credit limits.',
    status: 'COMING_SOON',
    features: ['Yard Stock & Dispatch', 'Delivery Challans', 'Dealer Credit Control'],
    iconKey: 'layers',
  },
  {
    id: 'warehouse',
    name: 'Warehouse ERP',
    subtitle: '3PL, Bin & Logistics Control',
    industry: 'Warehousing',
    description:
      'Bin/rack location mapping, inward/outward GRN, FIFO/FEFO picking, cycle counts, and multi-client billing.',
    status: 'COMING_SOON',
    features: ['Bin & Rack Mapping', 'FIFO / FEFO Picking', 'Cycle Counts'],
    iconKey: 'warehouse',
  },
  {
    id: 'garments',
    name: 'Garments ERP',
    subtitle: 'Apparel Manufacturing & Retail',
    industry: 'Manufacturing',
    description:
      'Fabric & trim BOM, job-work tracking, size-assortment packing, showroom POS, and GST e-invoicing.',
    status: 'COMING_SOON',
    features: ['Apparel BOM & Job Work', 'Size Assortments', 'Showroom & Wholesale'],
    iconKey: 'shirt',
  },
  {
    id: 'fisheries-harbour',
    name: 'B2B Fisheries Harbour ERP',
    subtitle: 'Auction, Cold-Chain & Export Trade',
    industry: 'Fisheries',
    description:
      'Harbour auction lot recording, catch-weight grading, ice/cold-storage inventory, boat settlement, and B2B buyer ledgers.',
    status: 'COMING_SOON',
    features: ['Auction Lot Recording', 'Cold-Chain Weighting', 'Boat & Buyer Ledgers'],
    iconKey: 'anchor',
  },
];

export const INDUSTRIES = [
  { name: 'Construction', desc: 'Contractors, builders, civil & interior teams', icon: 'building' },
  { name: 'Retail', desc: 'Showrooms, supermarkets & multi-counter stores', icon: 'store' },
  { name: 'Wholesale', desc: 'Building supply, hardware & bulk distributors', icon: 'layers' },
  { name: 'Manufacturing', desc: 'Apparel, fabrication & production workflows', icon: 'factory' },
  { name: 'Distribution', desc: 'Regional dispatch, fleet & dealer networks', icon: 'truck' },
  { name: 'Warehousing', desc: 'Bin-level stock, 3PL & cold-storage hubs', icon: 'warehouse' },
  { name: 'Fashion', desc: 'Footwear, garments & size-matrix retail', icon: 'shirt' },
  { name: 'Fisheries', desc: 'Harbour auctions, boat settlements & B2B trade', icon: 'anchor' },
] as const;

export const WHY_MASTEC = [
  {
    title: 'Industry-Specific ERP Solutions',
    desc: 'Purpose-built workflows tailored to each sector instead of forcing generic templates onto specialized trades.',
  },
  {
    title: 'Independent Business Applications',
    desc: 'Each ERP runs cleanly as a focused application for its industry while sharing enterprise-grade reliability.',
  },
  {
    title: 'Centralized SaaS Ecosystem',
    desc: 'Unified MasTec identity, governance, and platform standards across every product in the suite.',
  },
  {
    title: 'Scalable Architecture',
    desc: 'Multi-tenant isolation designed to grow from single-branch teams to multi-location enterprises.',
  },
  {
    title: 'Cloud-Based Business Management',
    desc: 'Accessible from office, warehouse, showroom, or field with secure encrypted browser access.',
  },
  {
    title: 'Subscription-Based Access',
    desc: 'Flexible SaaS plans with approval-governed onboarding and predictable operational costs.',
  },
];

export const HOW_IT_WORKS = [
  { step: '01', title: 'Choose your industry.', desc: 'Identify the operational vertical that matches your business.' },
  { step: '02', title: 'Select your ERP.', desc: 'Pick an active MasTec ERP product built for your daily workflows.' },
  { step: '03', title: 'Subscribe to a plan.', desc: 'Select a billing cycle and complete workspace approval.' },
  { step: '04', title: 'Configure your business.', desc: 'Set up branches, roles, tax rules, and master catalogs.' },
  { step: '05', title: 'Manage your operations.', desc: 'Run projects, stock, billing, and financials in real time.' },
];
