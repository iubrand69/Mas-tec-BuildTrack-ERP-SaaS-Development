// Built-in English & Construction ERP Spelling Checker utility (zero external network calls)

const TYPO_MAP: Record<string, string> = {
  // Construction & materials typos
  matarial: 'material',
  matarials: 'materials',
  marterial: 'material',
  meterial: 'material',
  meterials: 'materials',
  cemnt: 'cement',
  cment: 'cement',
  seament: 'cement',
  concret: 'concrete',
  concreet: 'concrete',
  aggreagte: 'aggregate',
  agregate: 'aggregate',
  aggrigate: 'aggregate',
  plasterng: 'plastering',
  plastaring: 'plastering',
  plastr: 'plaster',
  watrproofing: 'waterproofing',
  waterprofing: 'waterproofing',
  waterproffing: 'waterproofing',
  watter: 'water',
  mansory: 'masonry',
  masonary: 'masonry',
  foundaton: 'foundation',
  foundtion: 'foundation',
  excavaton: 'excavation',
  excavasion: 'excavation',
  reinforcment: 'reinforcement',
  reinforsment: 'reinforcement',
  shuterng: 'shuttering',
  shutering: 'shuttering',
  formwrk: 'formwork',
  laterit: 'laterite',
  latrite: 'laterite',
  vitrifed: 'vitrified',
  vitrifyed: 'vitrified',
  ceramc: 'ceramic',
  seramic: 'ceramic',
  adhesve: 'adhesive',
  adhisive: 'adhesive',
  emulson: 'emulsion',
  emultion: 'emulsion',
  primr: 'primer',
  puti: 'putty',
  enaml: 'enamel',
  polsh: 'polish',
  electical: 'electrical',
  electrcal: 'electrical',
  elctrical: 'electrical',
  pluming: 'plumbing',
  plmbing: 'plumbing',
  senitary: 'sanitary',
  sanitry: 'sanitary',
  condut: 'conduit',
  condiut: 'conduit',
  swithc: 'switch',
  swithces: 'switches',
  switchs: 'switches',
  kichen: 'kitchen',
  kitchn: 'kitchen',
  bathrom: 'bathroom',
  bathroon: 'bathroom',
  bedrom: 'bedroom',
  bedroon: 'bedroom',
  balcny: 'balcony',
  starcse: 'staircase',
  staircas: 'staircase',
  carpentary: 'carpentry',
  carpentery: 'carpentry',
  almunium: 'aluminium',
  aluminim: 'aluminium',
  granit: 'granite',
  marbel: 'marble',
  floring: 'flooring',
  florring: 'flooring',
  tilling: 'tiling',
  celing: 'ceiling',
  cieling: 'ceiling',
  paiting: 'painting',
  paintng: 'painting',
  gyspum: 'gypsum',
  plywod: 'plywood',
  plywud: 'plywood',
  hardwar: 'hardware',
  fiting: 'fitting',
  fitings: 'fittings',
  valv: 'valve',
  valvs: 'valves',
  drainag: 'drainage',
  paver: 'paver',
  compund: 'compound',
  boundry: 'boundary',
  boundray: 'boundary',
  // Business, ERP & common English typos
  quatation: 'quotation',
  qotation: 'quotation',
  quotaton: 'quotation',
  estmate: 'estimate',
  estimat: 'estimate',
  suplier: 'supplier',
  suplyer: 'supplier',
  suppliyer: 'supplier',
  coustomer: 'customer',
  custmer: 'customer',
  customr: 'customer',
  projct: 'project',
  proejct: 'project',
  laber: 'labour',
  labur: 'labour',
  technican: 'technician',
  tecnician: 'technician',
  invoce: 'invoice',
  invoic: 'invoice',
  payemnt: 'payment',
  paymnt: 'payment',
  reciept: 'receipt',
  recipt: 'receipt',
  recieved: 'received',
  receved: 'received',
  balence: 'balance',
  balnce: 'balance',
  waranty: 'warranty',
  warenty: 'warranty',
  maintanance: 'maintenance',
  maintenence: 'maintenance',
  rennovation: 'renovation',
  rennovate: 'renovate',
  constuction: 'construction',
  constructon: 'construction',
  demoliton: 'demolition',
  descreption: 'description',
  discription: 'description',
  specfication: 'specification',
  specificaton: 'specification',
  speling: 'spelling',
  spellig: 'spelling',
  speel: 'spell',
  speeling: 'spelling',
  posible: 'possible',
  seperate: 'separate',
  seprate: 'separate',
  prise: 'price',
  qnty: 'quantity',
  quantiy: 'quantity',
  reqisition: 'requisition',
  requisiton: 'requisition',
  purchse: 'purchase',
  purchas: 'purchase',
  acount: 'account',
  acounting: 'accounting',
  adress: 'address',
  addres: 'address',
  managr: 'manager',
  supervisr: 'supervisor',
  enginer: 'engineer',
  contactor: 'contractor',
  subcontactor: 'subcontractor',
  availble: 'available',
  availabel: 'available',
  complet: 'complete',
  compleat: 'complete',
  aproved: 'approved',
  aprove: 'approve',
  cancled: 'cancelled',
  cancelld: 'cancelled',
  cheque: 'cheque',
  chaque: 'cheque',
  chque: 'cheque',
  lenght: 'length',
  hight: 'height',
  widht: 'width',
  thicknes: 'thickness',
  standerd: 'standard',
  qulity: 'quality',
  qualitiy: 'quality',
  categry: 'category',
  catagory: 'category',
  catagries: 'categories',
  sute: 'suite',
  posibale: 'possible',
  plase: 'please',
  plese: 'please',
  necesary: 'necessary',
  neccessary: 'necessary',
  reccomend: 'recommend',
  immediatly: 'immediately',
  genrate: 'generate',
  genrat: 'generate',
  delet: 'delete',
  updte: 'update',
  remaning: 'remaining',
  expence: 'expense',
  expences: 'expenses',
  profitt: 'profit',
  transprot: 'transport',
  transportaton: 'transportation',
  installaton: 'installation',
  instalation: 'installation',
  interor: 'interior',
  exteror: 'exterior',
  furnitur: 'furniture',
  wardrob: 'wardrobe',
  cupbord: 'cupboard',
  crockry: 'crockery',
  chandalier: 'chandelier',
  exhauste: 'exhaust',
  faucett: 'faucet',
  mixerr: 'mixer',
  showerr: 'shower',
  toilett: 'toilet',
  basinn: 'basin',
  laminat: 'laminate',
  venner: 'veneer',
  flutted: 'fluted',
  pannel: 'panel',
  pannels: 'panels',
  screedd: 'screed',
  curingg: 'curing',
  blockworkk: 'blockwork',
  brickworkk: 'brickwork',
};

const DICTIONARY_WORDS: string[] = [
  // Construction materials & civil engineering
  'cement', 'concrete', 'aggregate', 'aggregates', 'sand', 'mortar', 'plaster', 'plastering',
  'waterproofing', 'waterproof', 'masonry', 'foundation', 'excavation', 'backfilling', 'footing',
  'footings', 'column', 'columns', 'beam', 'beams', 'slab', 'slabs', 'staircase', 'lintel',
  'lintels', 'parapet', 'reinforcement', 'steel', 'binding', 'wire', 'shuttering', 'formwork',
  'centering', 'curing', 'laterite', 'brick', 'bricks', 'brickwork', 'block', 'blocks',
  'blockwork', 'hollow', 'solid', 'lightweight', 'crushed', 'stone', 'quarry', 'dust',
  'vitrified', 'ceramic', 'porcelain', 'granite', 'marble', 'natural', 'anti', 'skid',
  'parking', 'tile', 'tiles', 'tiling', 'adhesive', 'polymer', 'epoxy', 'grout', 'grouting',
  'spacer', 'spacers', 'skirting', 'flooring', 'wall', 'walls', 'ceiling', 'ceilings',
  'gypsum', 'board', 'boards', 'channel', 'channels', 'framing', 'perimeter', 'putty',
  'primer', 'interior', 'exterior', 'emulsion', 'weatherproof', 'enamel', 'paint', 'painting',
  'polish', 'wood', 'wooden', 'melamine', 'texture', 'decorative', 'finish', 'finishing',
  'plywood', 'marine', 'shutter', 'shutters', 'door', 'doors', 'window', 'windows', 'frame',
  'frames', 'aluminium', 'sliding', 'glass', 'toughened', 'lock', 'locks', 'hinges', 'handle',
  'handles', 'hardware', 'stopper', 'stoppers', 'electrical', 'wiring', 'copper', 'coil',
  'conduit', 'conduits', 'switch', 'switches', 'socket', 'sockets', 'modular', 'plate',
  'plates', 'distribution', 'earthing', 'lighting', 'fixture', 'fixtures', 'chandelier',
  'pendant', 'cove', 'exhaust', 'plumbing', 'sanitary', 'pipe', 'pipes', 'fitting', 'fittings',
  'mixer', 'mixers', 'faucet', 'faucets', 'shower', 'basin', 'basins', 'closet', 'flush',
  'tank', 'tanks', 'overhead', 'pump', 'pumps', 'valve', 'valves', 'drainage', 'trap',
  'traps', 'kitchen', 'sink', 'wardrobe', 'wardrobes', 'cabinet', 'cabinets', 'sofa',
  'table', 'chair', 'chairs', 'bed', 'headboard', 'mirror', 'curtain', 'curtains',
  'blinds', 'carpet', 'carpets', 'laminate', 'veneer', 'fluted', 'panel', 'panels',
  'acoustic', 'wallpaper', 'paving', 'paver', 'interlocking', 'compound', 'gate', 'garden',
  'landscaping', 'outdoor', 'rainwater', 'harvesting', 'elastomeric', 'membrane', 'termite',
  'chemical', 'treatment', 'mesh', 'nails', 'scaffolding', 'demolition', 'carpentry',
  // ERP, commercial & project terms
  'material', 'materials', 'construction', 'renovation', 'handyman', 'maintenance', 'annual',
  'contract', 'warranty', 'service', 'services', 'project', 'projects', 'site', 'sites',
  'customer', 'customers', 'client', 'clients', 'supplier', 'suppliers', 'contractor',
  'subcontractor', 'technician', 'technicians', 'labour', 'worker', 'workers', 'mason',
  'helper', 'painter', 'plumber', 'electrician', 'carpenter', 'engineer', 'supervisor',
  'manager', 'accountant', 'admin', 'company', 'quotation', 'quotations', 'estimate',
  'estimates', 'estimation', 'requisition', 'requisitions', 'purchase', 'order', 'orders',
  'invoice', 'invoices', 'invoicing', 'receipt', 'receipts', 'payment', 'payments',
  'advance', 'balance', 'outstanding', 'amount', 'total', 'subtotal', 'discount', 'tax',
  'taxable', 'rate', 'price', 'quantity', 'unit', 'units', 'feet', 'square', 'cubic',
  'meter', 'metre', 'running', 'kilogram', 'tonne', 'litre', 'litres', 'number', 'numbers',
  'bag', 'bags', 'piece', 'pieces', 'category', 'categories', 'brand', 'model', 'series',
  'grade', 'size', 'thickness', 'dimensions', 'length', 'width', 'height', 'depth',
  'colour', 'color', 'specification', 'specifications', 'technical', 'description',
  'remarks', 'notes', 'address', 'billing', 'phone', 'mobile', 'email', 'location',
  'room', 'rooms', 'living', 'dining', 'bedroom', 'bathroom', 'balcony', 'entrance',
  'foyer', 'office', 'study', 'pooja', 'ground', 'first', 'second', 'floor', 'floors',
  'residential', 'commercial', 'apartment', 'villa', 'house', 'building', 'retail',
  'turnkey', 'handover', 'package', 'standard', 'premium', 'luxury', 'custom', 'basic',
  'approved', 'pending', 'draft', 'sent', 'rejected', 'revised', 'completed', 'active',
  'planned', 'issued', 'consumed', 'received', 'returned', 'damaged', 'wastage', 'stock',
  'inventory', 'warehouse', 'store', 'transfer', 'adjustment', 'audit', 'report', 'reports',
  'summary', 'schedule', 'approval', 'spelling', 'checker', 'presets', 'preset',
  // High-frequency standard English words
  'the', 'and', 'for', 'with', 'from', 'this', 'that', 'all', 'new', 'work', 'works',
  'item', 'items', 'only', 'both', 'after', 'before', 'above', 'below', 'inside', 'outside',
  'external', 'internal', 'main', 'extra', 'additional', 'other', 'same', 'first', 'final',
  'good', 'best', 'high', 'heavy', 'heavy-duty', 'light', 'grade', 'coat', 'two', 'three',
  'four', 'five', 'six', 'eight', 'ten', 'inch', 'inches', 'plus', 'per', 'area', 'room',
  'supply', 'install', 'installation', 'fixing', 'replace', 'replacement', 'repair', 'repairs',
  'clean', 'cleaning', 'testing', 'check', 'checking', 'required', 'included', 'excluded',
  'optional', 'separate', 'payment', 'received', 'cheque', 'bank', 'cash', 'transfer',
  'date', 'name', 'code', 'status', 'action', 'actions', 'save', 'edit', 'update', 'delete',
  'create', 'created', 'updated', 'added', 'removed', 'pending', 'please', 'note', 'total',
];

const DICT_SET = new Set<string>(DICTIONARY_WORDS);
// Include values of TYPO_MAP in valid dictionary too
for (const val of Object.values(TYPO_MAP)) {
  DICT_SET.add(val);
}

function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (__, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + cost);
      }
    }
  }
  return dp[m][n];
}

export interface SpellingIssue {
  word: string;
  suggestion: string;
  index: number;
}

function matchCase(original: string, suggestion: string): string {
  if (original === original.toUpperCase() && original.length > 1) return suggestion.toUpperCase();
  if (original[0] && original[0] === original[0].toUpperCase()) {
    return suggestion[0].toUpperCase() + suggestion.slice(1);
  }
  return suggestion;
}

export function findSpellingIssues(text: string): SpellingIssue[] {
  if (!text || text.trim().length < 3) return [];
  const issues: SpellingIssue[] = [];
  const regex = /\b([A-Za-z]{3,})\b/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[1];
    // Skip ALL-CAPS codes / acronyms up to 5 chars (like OPC, PPC, TMT, CPVC, SWR, AAC, PVC)
    if (raw === raw.toUpperCase() && raw.length <= 5) continue;
    const lower = raw.toLowerCase();
    if (DICT_SET.has(lower)) continue;

    if (TYPO_MAP[lower]) {
      issues.push({
        word: raw,
        suggestion: matchCase(raw, TYPO_MAP[lower]),
        index: match.index,
      });
      continue;
    }

    // Check fuzzy dictionary match (edit distance <= 2 for longer words, <= 1 for short words)
    const maxDist = lower.length >= 6 ? 2 : 1;
    let bestWord = '';
    let bestDist = maxDist + 1;
    for (const candidate of DICT_SET) {
      if (Math.abs(candidate.length - lower.length) > maxDist) continue;
      if (candidate[0] !== lower[0] && maxDist === 1) continue;
      const d = editDistance(lower, candidate);
      if (d < bestDist) {
        bestDist = d;
        bestWord = candidate;
        if (d === 1) break;
      }
    }
    if (bestWord && bestWord !== lower) {
      issues.push({
        word: raw,
        suggestion: matchCase(raw, bestWord),
        index: match.index,
      });
    }
  }
  return issues;
}

export function applySpellingFix(text: string, issue: SpellingIssue): string {
  const before = text.slice(0, issue.index);
  const after = text.slice(issue.index + issue.word.length);
  return `${before}${issue.suggestion}${after}`;
}

export function applyAllSpellingFixes(text: string): { fixedText: string; count: number } {
  const issues = findSpellingIssues(text);
  if (issues.length === 0) return { fixedText: text, count: 0 };
  let next = text;
  // Apply from end to start so indices stay valid
  for (let i = issues.length - 1; i >= 0; i--) {
    next = applySpellingFix(next, issues[i]);
  }
  return { fixedText: next, count: issues.length };
}

/**
 * Finds only high-confidence known typo matches from TYPO_MAP (safe for automatic replacement
 * on word boundary / blur without accidentally altering proper names or uncommon technical terms).
 */
export function findConfidentTypoFixes(text: string, onlyBeforeIndex?: number): SpellingIssue[] {
  if (!text || text.trim().length < 3) return [];
  const limit = onlyBeforeIndex !== undefined ? onlyBeforeIndex : text.length;
  const issues: SpellingIssue[] = [];
  const regex = /\b([A-Za-z]{3,})\b/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[1];
    const endIdx = match.index + raw.length;
    if (endIdx > limit) continue;
    if (raw === raw.toUpperCase() && raw.length <= 5) continue;
    const lower = raw.toLowerCase();
    if (TYPO_MAP[lower]) {
      issues.push({
        word: raw,
        suggestion: matchCase(raw, TYPO_MAP[lower]),
        index: match.index,
      });
    }
  }
  return issues;
}

export function applyConfidentTypoFixes(
  text: string,
  onlyBeforeIndex?: number,
): { fixedText: string; fixes: SpellingIssue[] } {
  const fixes = findConfidentTypoFixes(text, onlyBeforeIndex);
  if (fixes.length === 0) return { fixedText: text, fixes: [] };
  let next = text;
  for (let i = fixes.length - 1; i >= 0; i--) {
    next = applySpellingFix(next, fixes[i]);
  }
  return { fixedText: next, fixes };
}
