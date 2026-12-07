import type { CountyInfo } from './kenyaCatalog';

export type QuoteAuditStatus =
  | 'Fair'
  | 'High / Overpriced'
  | 'Below Market / Check Quality'
  | 'Unrecognized';

export interface ExtractedFundiLineItem {
  itemName: string;
  category: 'material' | 'labour' | 'transport' | 'other';
  quantity: number;
  unit: string;
  quotedUnitPriceKsh: number;
  quotedTotalKsh: number;
}

export interface AiQuoteRedFlag {
  severity: 'High' | 'Medium' | 'Low';
  item_name: string;
  issue: string;
  action_tip: string;
}

export interface AiQuoteLineItem {
  item: string;
  qty_unit: string;
  quoted_price_kes: number;
  market_benchmark_kes: string;
  status: 'Fair' | 'High' | 'Check Spec';
}

export interface AiQuoteAuditResponse {
  is_valid_quote: boolean;
  quote_type:
    | 'Hardware Materials Quote'
    | 'Fundi Labor Quote'
    | 'Combined Labor & Materials'
    | 'Other';
  verdict: 'Fair Market Quote' | 'Needs Clarification (Vague Specs)' | 'Overpriced / Inflated';
  verdict_summary: string;
  quoted_total_kes: number;
  estimated_fair_total_kes: number;
  potential_savings_kes: number;
  red_flags: AiQuoteRedFlag[];
  line_items: AiQuoteLineItem[];
}

export interface FundiQuoteApiResponse {
  detectedContext: string;
  items: ExtractedFundiLineItem[];
  missingEssentials: string[];
  notes: string;
}

export interface CheckedFundiLineItem extends ExtractedFundiLineItem {
  benchmarkName: string | null;
  benchmarkUnit: string | null;
  benchmarkUnitPriceKsh: number | null;
  variancePct: number | null;
  potentialOverchargeKsh: number;
  status: QuoteAuditStatus;
  guidanceNote: string;
}

export interface FundiQuoteAuditSummary {
  detectedContext: string;
  countyName: string;
  countyMultiplier: number;
  totalQuotedKsh: number;
  totalBenchmarkMatchedKsh: number;
  totalOverchargeKsh: number;
  overpricedCount: number;
  belowMarketCount: number;
  fairCount: number;
  checkedItems: CheckedFundiLineItem[];
  missingEssentials: string[];
  notes: string;
}

interface BenchmarkMatchRule {
  label: string;
  unit: string;
  nairobiBaseKsh: number;
  keywords: RegExp[];
  qualityWarning?: string;
}

const KENYA_AUDIT_BENCHMARKS: BenchmarkMatchRule[] = [
  {
    label: 'Structural Cement 42.5N',
    unit: '/50kg bag',
    nairobiBaseKsh: 855,
    keywords: [/cement.*42\.?5/i, /42\.?5n/i, /structural cement/i],
    qualityWarning: 'Verify KEBS batch date; underweight or caked bags are common in cut-rate offers.',
  },
  {
    label: 'Portland Cement 32.5R',
    unit: '/50kg bag',
    nairobiBaseKsh: 760,
    keywords: [/cement/i, /simba|bamburi|savannah|mombasa cement|nyati/i],
    qualityWarning: 'Confirm 50kg full weight and fresh manufacture date (not >90 days old).',
  },
  {
    label: 'Steel Rebar D16 (12m)',
    unit: '/bar',
    nairobiBaseKsh: 2280,
    keywords: [/d16/i, /y16/i, /16\s*mm.*(?:bar|steel|rebar)/i],
    qualityWarning: 'Check ribbed grade & full 12m length; undersized 14.5mm bars circulate cheaply.',
  },
  {
    label: 'Steel Rebar D12 (12m)',
    unit: '/bar',
    nairobiBaseKsh: 1290,
    keywords: [/d12/i, /y12/i, /12\s*mm.*(?:bar|steel|rebar)/i],
    qualityWarning: 'Verify KS EAS 412-2 ribbing and diameter (beware undersized recycled bars).',
  },
  {
    label: 'Steel Rebar D10 (12m)',
    unit: '/bar',
    nairobiBaseKsh: 920,
    keywords: [/d10/i, /y10/i, /10\s*mm.*(?:bar|steel|rebar)/i],
    qualityWarning: 'Ensure standard 12m length and BS4449/KS ductility rating.',
  },
  {
    label: 'Steel Stirrup Bar D8 (12m)',
    unit: '/bar',
    nairobiBaseKsh: 605,
    keywords: [/d8/i, /r8/i, /y8/i, /stirrup|rings?/i],
  },
  {
    label: 'BRC Slab Mesh A142 (Sheet)',
    unit: '/sheet',
    nairobiBaseKsh: 1350,
    keywords: [/brc.*142/i, /a142/i],
  },
  {
    label: 'BRC Mesh A98 (Roll)',
    unit: '/roll',
    nairobiBaseKsh: 26000,
    keywords: [/brc.*98/i, /a98/i],
  },
  {
    label: 'Clean River Sand',
    unit: '/tonne',
    nairobiBaseKsh: 2050,
    keywords: [/river sand|clean sand|\bsand\b/i],
    qualityWarning: 'Check for clay/silt content and accurate lorry tonnage (10T/14T/20T).',
  },
  {
    label: 'Crushed Ballast 3/4"',
    unit: '/tonne',
    nairobiBaseKsh: 1800,
    keywords: [/ballast|3\/4/i, /aggregate/i],
  },
  {
    label: 'Quarry Dust',
    unit: '/tonne',
    nairobiBaseKsh: 1050,
    keywords: [/quarry dust/i],
  },
  {
    label: 'Hardcore Fill',
    unit: '/tonne',
    nairobiBaseKsh: 850,
    keywords: [/hardcore/i],
  },
  {
    label: 'Machine-Cut Quarry Stone (6"x9")',
    unit: '/piece',
    nairobiBaseKsh: 45,
    keywords: [/cut stone|machine.?cut|quarry stone|building stone|ndarugu/i],
    qualityWarning: 'Below market may indicate soft chalky stone or short 5-inch width.',
  },
  {
    label: 'Binding Wire (25kg Roll)',
    unit: '/roll',
    nairobiBaseKsh: 3500,
    keywords: [/binding wire/i],
  },
  {
    label: 'Hoop Iron (20kg Roll)',
    unit: '/roll',
    nairobiBaseKsh: 3000,
    keywords: [/hoop iron/i],
  },
  {
    label: 'Damp Proof Membrane (DPM Roll)',
    unit: '/roll',
    nairobiBaseKsh: 4500,
    keywords: [/dpm|damp proof membrane|polythene sheet/i],
  },
  {
    label: 'Mabati Gauge 28 Box Profile',
    unit: '/linear m',
    nairobiBaseKsh: 580,
    keywords: [/g28|gauge\s*28|box profile/i],
    qualityWarning: 'Confirm true 0.32mm/G28 steel thickness with a micrometer (avoid G30/G32 swaps).',
  },
  {
    label: 'Mabati Gauge 30 Corrugated',
    unit: '/linear m',
    nairobiBaseKsh: 520,
    keywords: [/g30|gauge\s*30|mabati|iron sheet/i],
    qualityWarning: 'Check zinc/Aluzinc coating weight and gauge stamp on each sheet.',
  },
  {
    label: 'Stone-Coated Roofing Tiles',
    unit: '/m²',
    nairobiBaseKsh: 2800,
    keywords: [/stone.?coated|decra|milano tile|roof tile/i],
  },
  {
    label: 'Treated Cypress Timber 2"x4"',
    unit: '/ft',
    nairobiBaseKsh: 45,
    keywords: [/2\s*x\s*4|cypress|timber|truss wood/i],
    qualityWarning: 'Ensure pressure-treated tanalised timber (non-treated sapwood fails fast).',
  },
  {
    label: 'Ceramic Floor Tiles',
    unit: '/m²',
    nairobiBaseKsh: 1100,
    keywords: [/ceramic.*tile|floor tile/i],
  },
  {
    label: 'Porcelain Floor Tiles',
    unit: '/m²',
    nairobiBaseKsh: 1850,
    keywords: [/porcelain/i],
  },
  {
    label: 'Weatherguard Exterior Paint (20L)',
    unit: '/20L tin',
    nairobiBaseKsh: 15500,
    keywords: [/weatherguard/i],
  },
  {
    label: 'Silk Vinyl Paint (20L)',
    unit: '/20L tin',
    nairobiBaseKsh: 14000,
    keywords: [/silk vinyl|vinyl matt/i],
  },
  {
    label: 'Gypsum Board (12mm)',
    unit: '/board',
    nairobiBaseKsh: 1550,
    keywords: [/gyproc|gypsum/i],
  },
  {
    label: 'Prefabricated Biodigester (1m³)',
    unit: '/unit',
    nairobiBaseKsh: 85000,
    keywords: [/biodigester/i],
  },
  {
    label: 'Mason / Fundi Daily Rate',
    unit: '/day',
    nairobiBaseKsh: 1500,
    keywords: [/mason.*day|fundi.*day|daily labour/i],
  },
];

const DEFAULT_KENYAN_ESSENTIALS = [
  'Damp Proof Course (DPC) & Heavy-Duty DPM Membrane',
  'BRC Slab Mesh A142 / A98 (prevents slab hairline cracking)',
  'Galvanized Binding Wire & Walling Hoop Iron',
  'Anti-termite / Tanalised Timber Treatment for Roof Trusses',
  '10% Hardware Escalation & Transport Offloading Contingency',
];

function findMatchingBenchmark(item: ExtractedFundiLineItem): BenchmarkMatchRule | null {
  // Lump sum multi-week labour quotes cannot be compared against single daily/unit rates reliably
  const unitLower = item.unit.toLowerCase();
  if (
    item.category === 'labour' &&
    (unitLower.includes('lump') || item.quotedTotalKsh > 25000) &&
    item.quantity <= 1
  ) {
    return null;
  }

  for (const rule of KENYA_AUDIT_BENCHMARKS) {
    if (rule.keywords.some((re) => re.test(item.itemName))) {
      return rule;
    }
  }
  return null;
}

export function compareFundiQuoteToBenchmarks(
  raw: FundiQuoteApiResponse,
  county: CountyInfo
): FundiQuoteAuditSummary {
  let totalQuotedKsh = 0;
  let totalBenchmarkMatchedKsh = 0;
  let totalOverchargeKsh = 0;
  let overpricedCount = 0;
  let belowMarketCount = 0;
  let fairCount = 0;

  const checkedItems: CheckedFundiLineItem[] = raw.items.map((item) => {
    totalQuotedKsh += item.quotedTotalKsh;
    const match = findMatchingBenchmark(item);

    if (!match) {
      return {
        ...item,
        benchmarkName: null,
        benchmarkUnit: null,
        benchmarkUnitPriceKsh: null,
        variancePct: null,
        potentialOverchargeKsh: 0,
        status: 'Unrecognized',
        guidanceNote:
          item.category === 'labour'
            ? 'Lump-sum or specialized labour — verify against itemized day rates or m² milestones.'
            : 'Custom/unindexed item — request itemized unit rate or 2nd hardware quote.',
      };
    }

    const countyBenchmarkUnit = Math.round(match.nairobiBaseKsh * county.multiplier);
    const variancePct =
      countyBenchmarkUnit > 0
        ? Math.round(
            ((item.quotedUnitPriceKsh - countyBenchmarkUnit) / countyBenchmarkUnit) * 100
          )
        : 0;

    // Detect likely lorry-load pricing vs per-tonne pricing (e.g., sand/ballast quoted per 14T truck)
    const likelyBulkLorryMismatch =
      (match.unit === '/tonne' && item.quotedUnitPriceKsh > countyBenchmarkUnit * 4) ||
      (match.unit === '/piece' && item.quotedUnitPriceKsh > countyBenchmarkUnit * 10);

    if (likelyBulkLorryMismatch) {
      return {
        ...item,
        benchmarkName: match.label,
        benchmarkUnit: match.unit,
        benchmarkUnitPriceKsh: countyBenchmarkUnit,
        variancePct: null,
        potentialOverchargeKsh: 0,
        status: 'Unrecognized',
        guidanceNote: `Quoted unit looks like a lorry/bulk load rather than ${match.unit}; confirm tonnage or piece count.`,
      };
    }

    totalBenchmarkMatchedKsh += Math.round(countyBenchmarkUnit * item.quantity);

    let status: QuoteAuditStatus = 'Fair';
    let potentialOverchargeKsh = 0;
    let guidanceNote = `Within normal ${county.name} market tolerance (${countyBenchmarkUnit.toLocaleString('en-KE')} ${match.unit}).`;

    if (variancePct > 15) {
      status = 'High / Overpriced';
      potentialOverchargeKsh = Math.max(
        0,
        Math.round((item.quotedUnitPriceKsh - countyBenchmarkUnit) * item.quantity)
      );
      totalOverchargeKsh += potentialOverchargeKsh;
      overpricedCount += 1;
      guidanceNote = `+${variancePct}% above ${county.name} benchmark (${countyBenchmarkUnit.toLocaleString('en-KE')} ${match.unit}). Negotiate or source direct.`;
    } else if (variancePct < -20) {
      status = 'Below Market / Check Quality';
      belowMarketCount += 1;
      guidanceNote =
        match.qualityWarning ||
        `${Math.abs(variancePct)}% below ${county.name} benchmark — confirm exact brand, gauge & weight before paying deposit.`;
    } else {
      fairCount += 1;
    }

    return {
      ...item,
      benchmarkName: match.label,
      benchmarkUnit: match.unit,
      benchmarkUnitPriceKsh: countyBenchmarkUnit,
      variancePct,
      potentialOverchargeKsh,
      status,
      guidanceNote,
    };
  });

  // Merge AI-detected missing essentials with Kenyan site checklist fallback
  const itemTextLower = raw.items.map((i) => i.itemName.toLowerCase()).join(' ');
  const combinedMissing = [...(raw.missingEssentials || [])];
  for (const fallbackItem of DEFAULT_KENYAN_ESSENTIALS) {
    const keyToken = fallbackItem.toLowerCase().includes('dpc')
      ? 'dpc'
      : fallbackItem.toLowerCase().includes('brc')
      ? 'brc'
      : fallbackItem.toLowerCase().includes('binding')
      ? 'binding'
      : fallbackItem.toLowerCase().includes('timber')
      ? 'treat'
      : 'contingency';
    const alreadyPresentInQuote = itemTextLower.includes(keyToken);
    const alreadyListed = combinedMissing.some((m) =>
      m.toLowerCase().includes(keyToken)
    );
    if (!alreadyPresentInQuote && !alreadyListed && combinedMissing.length < 6) {
      combinedMissing.push(fallbackItem);
    }
  }

  return {
    detectedContext: raw.detectedContext,
    countyName: county.name,
    countyMultiplier: county.multiplier,
    totalQuotedKsh: Math.round(totalQuotedKsh),
    totalBenchmarkMatchedKsh: Math.round(totalBenchmarkMatchedKsh),
    totalOverchargeKsh: Math.round(totalOverchargeKsh),
    overpricedCount,
    belowMarketCount,
    fairCount,
    checkedItems,
    missingEssentials: combinedMissing,
    notes: raw.notes,
  };
}

export function normalizeAiAuditToSummary(
  ai: AiQuoteAuditResponse,
  county: CountyInfo
): FundiQuoteAuditSummary {
  const checkedItems: CheckedFundiLineItem[] = ai.line_items.map((li) => {
    const statusMap: Record<string, QuoteAuditStatus> = {
      Fair: 'Fair',
      High: 'High / Overpriced',
      'Check Spec': 'Below Market / Check Quality',
    };
    return {
      itemName: li.item,
      category: 'material',
      quantity: 1,
      unit: li.qty_unit,
      quotedUnitPriceKsh: li.quoted_price_kes,
      quotedTotalKsh: li.quoted_price_kes,
      benchmarkName: li.market_benchmark_kes,
      benchmarkUnit: null,
      benchmarkUnitPriceKsh: null,
      variancePct: null,
      potentialOverchargeKsh: li.status === 'High' ? Math.round(li.quoted_price_kes * 0.15) : 0,
      status: statusMap[li.status] || 'Fair',
      guidanceNote: li.market_benchmark_kes,
    };
  });

  return {
    detectedContext: ai.quote_type,
    countyName: county.name,
    countyMultiplier: county.multiplier,
    totalQuotedKsh: ai.quoted_total_kes,
    totalBenchmarkMatchedKsh: ai.estimated_fair_total_kes,
    totalOverchargeKsh: ai.potential_savings_kes,
    overpricedCount: ai.line_items.filter((l) => l.status === 'High').length,
    belowMarketCount: ai.line_items.filter((l) => l.status === 'Check Spec').length,
    fairCount: ai.line_items.filter((l) => l.status === 'Fair').length,
    checkedItems,
    missingEssentials: ai.red_flags.map((rf) => `${rf.item_name}: ${rf.issue}`),
    notes: ai.verdict_summary,
  };
}
