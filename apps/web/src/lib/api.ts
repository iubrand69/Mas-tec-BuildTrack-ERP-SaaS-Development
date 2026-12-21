function resolveApiBase(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (typeof window !== 'undefined') {
    const isLocalHost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (
      !configured ||
      configured.includes('yourdomain.com') ||
      (!isLocalHost && (configured.includes('127.0.0.1') || configured.includes('localhost')))
    ) {
      return isLocalHost ? 'http://127.0.0.1:4000/api/v1' : '/api/v1';
    }
  }
  return configured || 'http://127.0.0.1:4000/api/v1';
}

export const API_BASE = resolveApiBase();

const TOKEN_KEY = 'buildtrack_token';

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (Array.isArray(errBody?.message)) {
        message = errBody.message.join('; ');
      } else if (errBody?.message) {
        message = String(errBody.message);
      }
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export function formatINR(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  return String(value).slice(0, 10);
}

export async function downloadAuthedPdf(path: string, filename: string): Promise<void> {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(`Failed to download PDF (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const STANDARD_UNITS: Array<{ code: string; label: string }> = [
  { code: 'SQFT', label: 'SQFT (Sq. Feet)' },
  { code: 'RFT', label: 'RFT (Running Feet)' },
  { code: 'CFT', label: 'CFT (Cubic Feet)' },
  { code: 'MTR', label: 'MTR (Meter)' },
  { code: 'SQM', label: 'SQM (Sq. Meter)' },
  { code: 'CUM', label: 'CUM (Cubic Meter)' },
  { code: 'NOS', label: 'NOS (Numbers / Pcs)' },
  { code: 'BAG', label: 'BAG (Cement / Material Bag)' },
  { code: 'KG', label: 'KG (Kilogram)' },
  { code: 'MT', label: 'MT (Metric Ton)' },
  { code: 'LTR', label: 'LTR (Liter)' },
  { code: 'SET', label: 'SET (Set)' },
  { code: 'LS', label: 'LS (Lump Sum)' },
  { code: 'HRS', label: 'HRS (Hours)' },
];

export interface ConstructionMaterialPreset {
  sku: string;
  name: string;
  category: string;
  uom: string;
  quotationUnit: string;
  gstRate: number;
  standardRate: number;
  reorderLevel: number;
}

export const CONSTRUCTION_MATERIAL_PRESETS: ConstructionMaterialPreset[] = [
  // Cement & Concrete
  { sku: 'MAT-CEM53', name: 'OPC 53 Grade Cement (50kg Bag)', category: 'CEMENT', uom: 'BAG', quotationUnit: 'Nos.', gstRate: 28, standardRate: 390, reorderLevel: 50 },
  { sku: 'MAT-PPC', name: 'PPC Cement (50kg Bag)', category: 'CEMENT', uom: 'BAG', quotationUnit: 'Nos.', gstRate: 28, standardRate: 370, reorderLevel: 50 },
  { sku: 'MAT-WCEM', name: 'White Cement (25kg Bag)', category: 'CEMENT', uom: 'BAG', quotationUnit: 'Nos.', gstRate: 28, standardRate: 580, reorderLevel: 10 },
  { sku: 'MAT-RMC20', name: 'Ready-Mix Concrete M20 Grade', category: 'CONCRETE', uom: 'CUM', quotationUnit: 'Cubic Meter', gstRate: 18, standardRate: 5200, reorderLevel: 10 },
  { sku: 'MAT-RMC25', name: 'Ready-Mix Concrete M25 Grade', category: 'CONCRETE', uom: 'CUM', quotationUnit: 'Cubic Meter', gstRate: 18, standardRate: 5600, reorderLevel: 10 },

  // Steel & Reinforcement
  { sku: 'MAT-TMT8', name: 'TMT Steel Bar Fe550 (8mm/10mm/12mm)', category: 'STEEL', uom: 'KG', quotationUnit: 'Kg', gstRate: 18, standardRate: 68, reorderLevel: 500 },
  { sku: 'MAT-TMT16', name: 'TMT Steel Bar Fe550D (16mm/20mm/25mm)', category: 'STEEL', uom: 'KG', quotationUnit: 'Kg', gstRate: 18, standardRate: 67, reorderLevel: 500 },
  { sku: 'MAT-BWIRE', name: 'GI Binding Wire (20 Gauge)', category: 'STEEL', uom: 'KG', quotationUnit: 'Kg', gstRate: 18, standardRate: 85, reorderLevel: 50 },
  { sku: 'MAT-MESH', name: 'Fiber / Chicken Crack Prevention Mesh', category: 'STEEL', uom: 'SQFT', quotationUnit: 'Sq. Ft.', gstRate: 18, standardRate: 12, reorderLevel: 200 },

  // Sand & Aggregates
  { sku: 'MAT-MSAND', name: 'M-Sand / Manufactured Sand', category: 'AGGREGATE', uom: 'CFT', quotationUnit: 'Cubic Feet', gstRate: 5, standardRate: 55, reorderLevel: 200 },
  { sku: 'MAT-RSAND', name: 'River Sand (Plastering Grade)', category: 'AGGREGATE', uom: 'CFT', quotationUnit: 'Cubic Feet', gstRate: 5, standardRate: 70, reorderLevel: 200 },
  { sku: 'MAT-AGG20', name: 'Crushed Stone Aggregate 20mm', category: 'AGGREGATE', uom: 'CFT', quotationUnit: 'Cubic Feet', gstRate: 5, standardRate: 48, reorderLevel: 200 },
  { sku: 'MAT-AGG12', name: 'Crushed Stone Aggregate 12mm (Baby Jelly)', category: 'AGGREGATE', uom: 'CFT', quotationUnit: 'Cubic Feet', gstRate: 5, standardRate: 50, reorderLevel: 150 },
  { sku: 'MAT-DUST', name: 'Quarry Dust / Stone Dust Filling', category: 'AGGREGATE', uom: 'CFT', quotationUnit: 'Cubic Feet', gstRate: 5, standardRate: 35, reorderLevel: 200 },

  // Masonry, Bricks, Blocks & Laterite
  { sku: 'MAT-BRK', name: 'Red Clay Bricks (Standard)', category: 'MASONRY', uom: 'NOS', quotationUnit: 'Nos.', gstRate: 12, standardRate: 9, reorderLevel: 1000 },
  { sku: 'MAT-AAC', name: 'AAC Lightweight Blocks (600x200x150mm)', category: 'MASONRY', uom: 'NOS', quotationUnit: 'Nos.', gstRate: 12, standardRate: 62, reorderLevel: 300 },
  { sku: 'MAT-SBLK4', name: 'Solid Concrete Block 4 Inch', category: 'MASONRY', uom: 'NOS', quotationUnit: 'Nos.', gstRate: 12, standardRate: 38, reorderLevel: 300 },
  { sku: 'MAT-SBLK6', name: 'Solid Concrete Block 6 Inch', category: 'MASONRY', uom: 'NOS', quotationUnit: 'Nos.', gstRate: 12, standardRate: 48, reorderLevel: 300 },
  { sku: 'MAT-SBLK8', name: 'Solid Concrete Block 8 Inch', category: 'MASONRY', uom: 'NOS', quotationUnit: 'Nos.', gstRate: 12, standardRate: 58, reorderLevel: 200 },
  { sku: 'MAT-HBLK6', name: 'Hollow Concrete Block 6 Inch', category: 'MASONRY', uom: 'NOS', quotationUnit: 'Nos.', gstRate: 12, standardRate: 42, reorderLevel: 300 },
  { sku: 'MAT-LATR', name: 'Laterite Dressed Stone Block', category: 'MASONRY', uom: 'NOS', quotationUnit: 'Nos.', gstRate: 5, standardRate: 45, reorderLevel: 500 },
  { sku: 'MAT-FLYB', name: 'Fly Ash Bricks (Standard)', category: 'MASONRY', uom: 'NOS', quotationUnit: 'Nos.', gstRate: 12, standardRate: 7, reorderLevel: 1000 },

  // Formwork, Shuttering & Wood
  { sku: 'MAT-SPLY', name: 'Shuttering Plywood (12mm Film Faced)', category: 'FORMWORK', uom: 'NOS', quotationUnit: 'Nos.', gstRate: 18, standardRate: 1450, reorderLevel: 20 },
  { sku: 'MAT-BWP', name: 'Marine / BWP Plywood 19mm (8x4 ft)', category: 'CARPENTRY', uom: 'SQFT', quotationUnit: 'Sq. Ft.', gstRate: 18, standardRate: 115, reorderLevel: 100 },
  { sku: 'MAT-NAILS', name: 'Wire Nails & Shuttering Hardware', category: 'FORMWORK', uom: 'KG', quotationUnit: 'Kg', gstRate: 18, standardRate: 95, reorderLevel: 25 },

  // Flooring, Tiling & Stone
  { sku: 'MAT-TILES', name: 'Vitrified Floor Tiles (2x2 ft)', category: 'TILING', uom: 'SQFT', quotationUnit: 'Sq. Ft.', gstRate: 18, standardRate: 55, reorderLevel: 200 },
  { sku: 'MAT-ANTIT', name: 'Anti-Skid Ceramic Bathroom/Balcony Tiles', category: 'TILING', uom: 'SQFT', quotationUnit: 'Sq. Ft.', gstRate: 18, standardRate: 48, reorderLevel: 150 },
  { sku: 'MAT-GRAN', name: 'Granite Slab (Kitchen Counter / Staircase)', category: 'TILING', uom: 'SQFT', quotationUnit: 'Sq. Ft.', gstRate: 18, standardRate: 165, reorderLevel: 50 },
  { sku: 'MAT-MARB', name: 'Marble / Natural Cladding Stone', category: 'TILING', uom: 'SQFT', quotationUnit: 'Sq. Ft.', gstRate: 18, standardRate: 210, reorderLevel: 50 },
  { sku: 'MAT-ADH', name: 'Tile Adhesive / Polymer Mortar (20kg)', category: 'TILING', uom: 'BAG', quotationUnit: 'Nos.', gstRate: 18, standardRate: 340, reorderLevel: 25 },
  { sku: 'MAT-GROUT', name: 'Polymer / Epoxy Tile Grout (1kg Pack)', category: 'TILING', uom: 'KG', quotationUnit: 'Kg', gstRate: 18, standardRate: 180, reorderLevel: 20 },
  { sku: 'MAT-SPCR', name: 'Tile Levelling Spacers (2mm/3mm)', category: 'TILING', uom: 'SET', quotationUnit: 'Set', gstRate: 18, standardRate: 150, reorderLevel: 15 },

  // Waterproofing & Treatment
  { sku: 'MAT-WP', name: 'Waterproofing Chemical Compound', category: 'WATERPROOFING', uom: 'LTR', quotationUnit: 'Litre', gstRate: 18, standardRate: 280, reorderLevel: 20 },
  { sku: 'MAT-WPMEM', name: 'Elastomeric Liquid Waterproof Membrane', category: 'WATERPROOFING', uom: 'LTR', quotationUnit: 'Litre', gstRate: 18, standardRate: 420, reorderLevel: 15 },
  { sku: 'MAT-ATRM', name: 'Anti-Termite Soil Treatment Chemical', category: 'WATERPROOFING', uom: 'LTR', quotationUnit: 'Litre', gstRate: 18, standardRate: 650, reorderLevel: 10 },

  // Painting, Putty & Polish
  { sku: 'MAT-PUTTY', name: 'White Cement Wall Putty (40kg Bag)', category: 'PAINTING', uom: 'BAG', quotationUnit: 'Nos.', gstRate: 18, standardRate: 780, reorderLevel: 20 },
  { sku: 'MAT-PRIMI', name: 'Interior Water-Based Wall Primer', category: 'PAINTING', uom: 'LTR', quotationUnit: 'Litre', gstRate: 18, standardRate: 195, reorderLevel: 25 },
  { sku: 'MAT-PRIME', name: 'Exterior Damp-Proof Wall Primer', category: 'PAINTING', uom: 'LTR', quotationUnit: 'Litre', gstRate: 18, standardRate: 225, reorderLevel: 25 },
  { sku: 'MAT-PAINT', name: 'Interior Emulsion Paint', category: 'PAINTING', uom: 'LTR', quotationUnit: 'Litre', gstRate: 18, standardRate: 320, reorderLevel: 40 },
  { sku: 'MAT-PEXT', name: 'Exterior Weatherproof Emulsion Paint', category: 'PAINTING', uom: 'LTR', quotationUnit: 'Litre', gstRate: 18, standardRate: 410, reorderLevel: 30 },
  { sku: 'MAT-ENML', name: 'Synthetic Enamel Metal & Grill Paint', category: 'PAINTING', uom: 'LTR', quotationUnit: 'Litre', gstRate: 18, standardRate: 310, reorderLevel: 15 },
  { sku: 'MAT-POLSH', name: 'Wood Polish / PU / Melamine Finish', category: 'PAINTING', uom: 'LTR', quotationUnit: 'Litre', gstRate: 18, standardRate: 520, reorderLevel: 10 },

  // Plumbing & Sanitary
  { sku: 'MAT-CPVC', name: 'CPVC / UPVC Plumbing Pipes', category: 'PLUMBING', uom: 'MTR', quotationUnit: 'Running Feet', gstRate: 18, standardRate: 140, reorderLevel: 50 },
  { sku: 'MAT-PVC', name: 'PVC Electrical & Rainwater Pipes', category: 'PLUMBING', uom: 'MTR', quotationUnit: 'Meter', gstRate: 18, standardRate: 95, reorderLevel: 50 },
  { sku: 'MAT-SWR', name: 'SWR Drainage Pipes & Fittings (110mm/75mm)', category: 'PLUMBING', uom: 'MTR', quotationUnit: 'Meter', gstRate: 18, standardRate: 260, reorderLevel: 40 },
  { sku: 'MAT-SANF', name: 'Bathroom Sanitary Fixtures & Mixers Set', category: 'PLUMBING', uom: 'SET', quotationUnit: 'Set', gstRate: 18, standardRate: 8500, reorderLevel: 5 },
  { sku: 'MAT-WTANK', name: 'Triple-Layer Overhead Water Tank (1000L)', category: 'PLUMBING', uom: 'NOS', quotationUnit: 'Nos.', gstRate: 18, standardRate: 7800, reorderLevel: 2 },

  // Electrical
  { sku: 'MAT-WIRE', name: 'Copper Electrical Wire Coil (FR-LSH)', category: 'ELECTRICAL', uom: 'MTR', quotationUnit: 'Meter', gstRate: 18, standardRate: 45, reorderLevel: 100 },
  { sku: 'MAT-WCON', name: 'HMS PVC Electrical Conduit Pipe (20mm/25mm)', category: 'ELECTRICAL', uom: 'MTR', quotationUnit: 'Meter', gstRate: 18, standardRate: 32, reorderLevel: 100 },
  { sku: 'MAT-MCB', name: 'Distribution Board, MCB & RCCB Set', category: 'ELECTRICAL', uom: 'SET', quotationUnit: 'Set', gstRate: 18, standardRate: 3800, reorderLevel: 5 },
  { sku: 'MAT-SWTCH', name: 'Modular Switches, Sockets & Plates', category: 'ELECTRICAL', uom: 'NOS', quotationUnit: 'Nos.', gstRate: 18, standardRate: 145, reorderLevel: 50 },

  // Ceiling, Doors & External
  { sku: 'MAT-GYPS', name: 'Gypsum False Ceiling Board (6x4 ft)', category: 'CEILING', uom: 'NOS', quotationUnit: 'Nos.', gstRate: 18, standardRate: 460, reorderLevel: 25 },
  { sku: 'MAT-POP', name: 'Plaster of Paris (POP 25kg Bag)', category: 'CEILING', uom: 'BAG', quotationUnit: 'Nos.', gstRate: 18, standardRate: 280, reorderLevel: 20 },
  { sku: 'MAT-CHANN', name: 'GI Ceiling Perimeter & Framing Channels', category: 'CEILING', uom: 'MTR', quotationUnit: 'Meter', gstRate: 18, standardRate: 85, reorderLevel: 60 },
  { sku: 'MAT-FLUSH', name: 'Flush Door Shutter (30mm/32mm)', category: 'DOORS_WINDOWS', uom: 'SQFT', quotationUnit: 'Sq. Ft.', gstRate: 18, standardRate: 165, reorderLevel: 50 },
  { sku: 'MAT-ALWIN', name: 'UPVC / Aluminium Sliding Window Frame & Glass', category: 'DOORS_WINDOWS', uom: 'SQFT', quotationUnit: 'Sq. Ft.', gstRate: 18, standardRate: 420, reorderLevel: 50 },
  { sku: 'MAT-LOCK', name: 'Mortise Door Lock, Hinges & SS Handle Set', category: 'DOORS_WINDOWS', uom: 'SET', quotationUnit: 'Set', gstRate: 18, standardRate: 1450, reorderLevel: 10 },
  { sku: 'MAT-PAVR', name: 'Interlocking Concrete Paver Blocks (60mm)', category: 'EXTERNAL', uom: 'SQFT', quotationUnit: 'Sq. Ft.', gstRate: 18, standardRate: 58, reorderLevel: 250 },
];
