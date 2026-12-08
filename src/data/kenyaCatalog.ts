import { KENYA_47_COUNTIES } from '../config/kenyaCounties.js';
import {
  getLiveFinishTierRate,
  getLiveTradeBaseRate,
  type LiveRatesMap,
} from '../lib/appsScriptSync';
import {
  computeTradeCostWithSpecs,
  type TradeSpecsMap,
} from './tradeSpecs';

export type ViewId =
  | 'home'
  | 'quote'
  | 'trades'
  | 'toolkits'
  | 'guides'
  | 'partners'
  | 'workspace'
  | 'privacy';

export type HouseTypeId = 'bungalow' | 'maisonette' | 'bedsitter';
export type LivingSizeId = 'compact' | 'standard' | 'spacious';
export type RoofTypeId = 'pitched-mabati' | 'stone-coated' | 'hidden-parapet' | 'flat-slab';
export type FinishTierId = 'economy' | 'standard' | 'premium';
export type ProductId =
  | 'single-quote'
  | 'trade-material-calc'
  | 'home-builder-tracker'
  | 'builder-pass-30d'
  | 'builder-pass-upgrade'
  | 'ai-scan-topup-20'
  | 'contractor-pro-30d';

export interface CountyInfo {
  code: string;
  name: string;
  region?: string;
  multiplier: number;
  note: string;
}

export interface TradeItem {
  id: string;
  group: 'structural' | 'interior';
  name: string;
  unit: string;
  baseRate: number;
  defaultQty: number;
}

export interface BenchmarkMaterial {
  name: string;
  base: number;
  unit: string;
}

export interface BuilderGuide {
  title: string;
  summary: string;
  spec: {
    houseType: HouseTypeId;
    bedrooms: number;
    bathrooms: number;
    livingSize: LivingSizeId;
    roofType: RoofTypeId;
    finishTier: FinishTierId;
    countyCode: string;
    soilCode: SoilCodeId;
  };
}

export type SoilCodeId =
  | 'red-firm'
  | 'rocky-ground'
  | 'sandy-coastal'
  | 'shallow-black-cotton'
  | 'deep-black-cotton'
  | 'black-cotton'
  | 'sloped-rocky';

export interface RoofStyleConfig {
  id: RoofTypeId;
  label: string;
  totalMultiplier: number;
  weights: {
    phase1: number;
    phase2: number;
    phase3: number;
    phase4: number;
  };
  phase2Subtitle?: string;
  phase3Subtitle?: string;
}

export interface SoilConfig {
  id: SoilCodeId;
  label: string;
  substructureMultiplier: number;
  description: string;
  shortLabel: string;
}

export const COUNTIES: CountyInfo[] = KENYA_47_COUNTIES as unknown as CountyInfo[];

export const ROOF_STYLE_CONFIGS: Record<RoofTypeId, RoofStyleConfig> = {
  'pitched-mabati': {
    id: 'pitched-mabati',
    label: 'Pitched Mabati (1.00×)',
    totalMultiplier: 1.00,
    weights: { phase1: 0.195, phase2: 0.310, phase3: 0.165, phase4: 0.330 },
  },
  'stone-coated': {
    id: 'stone-coated',
    label: 'Stone-Coated Tiles (1.06×)',
    totalMultiplier: 1.06,
    weights: { phase1: 0.195, phase2: 0.310, phase3: 0.210, phase4: 0.285 },
  },
  'hidden-parapet': {
    id: 'hidden-parapet',
    label: 'Hidden / Parapet Roof (1.08×)',
    totalMultiplier: 1.08,
    weights: { phase1: 0.195, phase2: 0.340, phase3: 0.165, phase4: 0.300 },
  },
  'flat-slab': {
    id: 'flat-slab',
    label: 'Flat Concrete Slab (1.15×)',
    totalMultiplier: 1.15,
    weights: { phase1: 0.200, phase2: 0.380, phase3: 0.110, phase4: 0.310 },
    phase2Subtitle: 'Ground & upper walling, columns, reinforced concrete roof slab & parapet',
    phase3Subtitle: 'Slab waterproofing (APP membrane/screed), windows, external doors & grilles',
  },
};

export const ROOF_MAP: Record<RoofTypeId, { label: string; mult: number }> = {
  'pitched-mabati': { label: 'Pitched Mabati (1.00×)', mult: 1.00 },
  'stone-coated': { label: 'Stone-Coated Tiles (1.06×)', mult: 1.06 },
  'hidden-parapet': { label: 'Hidden / Parapet Roof (1.08×)', mult: 1.08 },
  'flat-slab': { label: 'Flat Concrete Slab (1.15×)', mult: 1.15 },
};

export const SOIL_CONFIGS: Record<string, SoilConfig> = {
  'red-firm': {
    id: 'red-firm',
    label: 'Red Soil / Firm Murram (1.00×)',
    substructureMultiplier: 1.00,
    description: 'Strip excavation, concrete blinding, foundation walling & slab',
    shortLabel: 'Red Soil · 1.00×',
  },
  'rocky-ground': {
    id: 'rocky-ground',
    label: 'Rocky Ground (1.15×)',
    substructureMultiplier: 1.15,
    description: 'Mechanical rock breaking, shallow strip footings & ground slab',
    shortLabel: 'Rocky Ground · 1.15×',
  },
  'sandy-coastal': {
    id: 'sandy-coastal',
    label: 'Sandy / Coastal Soil (1.25×)',
    substructureMultiplier: 1.25,
    description: 'Wide reinforced strip footings, anti-termite treatment & slab',
    shortLabel: 'Sandy / Coastal · 1.25×',
  },
  'shallow-black-cotton': {
    id: 'shallow-black-cotton',
    label: 'Shallow Black Cotton <1.5m (1.40×)',
    substructureMultiplier: 1.40,
    description: 'Full black cotton excavation, cart-away, deep hardcore fill & strip footing',
    shortLabel: 'Shallow Black Cotton · 1.40×',
  },
  'deep-black-cotton': {
    id: 'deep-black-cotton',
    label: 'Deep Black Cotton >1.5m (1.65×)',
    substructureMultiplier: 1.65,
    description: 'Deep pad/column foundations or reinforced raft slab (Y12/Y16 steel)',
    shortLabel: 'Deep Black Cotton · 1.65×',
  },
  'black-cotton': {
    id: 'shallow-black-cotton',
    label: 'Shallow Black Cotton <1.5m (1.40×)',
    substructureMultiplier: 1.40,
    description: 'Full black cotton excavation, cart-away, deep hardcore fill & strip footing',
    shortLabel: 'Shallow Black Cotton · 1.40×',
  },
  'sloped-rocky': {
    id: 'rocky-ground',
    label: 'Rocky Ground (1.15×)',
    substructureMultiplier: 1.15,
    description: 'Mechanical rock breaking, shallow strip footings & ground slab',
    shortLabel: 'Rocky Ground · 1.15×',
  },
};

export const SOIL_MAP: Record<SoilCodeId, { label: string; mult: number }> = {
  'red-firm': { label: 'Red Soil / Firm Murram (1.00×)', mult: 1.00 },
  'rocky-ground': { label: 'Rocky Ground (1.15×)', mult: 1.15 },
  'sandy-coastal': { label: 'Sandy / Coastal Soil (1.25×)', mult: 1.25 },
  'shallow-black-cotton': { label: 'Shallow Black Cotton <1.5m (1.40×)', mult: 1.40 },
  'deep-black-cotton': { label: 'Deep Black Cotton >1.5m (1.65×)', mult: 1.65 },
  'black-cotton': { label: 'Shallow Black Cotton <1.5m (1.40×)', mult: 1.40 },
  'sloped-rocky': { label: 'Rocky Ground (1.15×)', mult: 1.15 },
};

export const FINISH_TIER_MAP: Record<FinishTierId, { label: string; ratePerSqm: number }> = {
  economy: { label: 'Economy (KSh 29,500/m²)', ratePerSqm: 29500 },
  standard: { label: 'Standard (KSh 39,500/m²)', ratePerSqm: 39500 },
  premium: { label: 'Premium (KSh 56,000/m²)', ratePerSqm: 56000 },
};

export const TRADES: TradeItem[] = [
  { id: 'form01', group: 'structural', name: '01. Roofing & Mabati', unit: 'm²', baseRate: 2300, defaultQty: 140 },
  { id: 'form02', group: 'structural', name: '02. Foundation & Stone Walls', unit: 'm²', baseRate: 7800, defaultQty: 120 },
  { id: 'form03', group: 'structural', name: '03. Compound Paving & Driveway', unit: 'm²', baseRate: 1550, defaultQty: 80 },
  { id: 'form04', group: 'structural', name: '04. Septic Tank & Drainage', unit: 'unit', baseRate: 72000, defaultQty: 1 },
  { id: 'form05', group: 'structural', name: '05. House Painting', unit: 'm²', baseRate: 390, defaultQty: 320 },
  { id: 'form06', group: 'structural', name: '06. Doors & Windows', unit: 'opening', baseRate: 11800, defaultQty: 14 },
  { id: 'form07', group: 'structural', name: '07. Complete House Build', unit: 'm²', baseRate: 39500, defaultQty: 124 },
  { id: 'form08', group: 'interior', name: '08. Floor & Wall Tiling', unit: 'm²', baseRate: 1550, defaultQty: 110 },
  { id: 'form09', group: 'interior', name: '09. Ceiling & Gypsum', unit: 'm²', baseRate: 1800, defaultQty: 110 },
  { id: 'form10', group: 'interior', name: '10. Kitchen Cabinets', unit: 'linear m', baseRate: 17500, defaultQty: 6 },
  { id: 'form11', group: 'interior', name: '11. Plumbing & Bathrooms', unit: 'point', baseRate: 10500, defaultQty: 10 },
  { id: 'form12', group: 'interior', name: '12. House Wiring & Lights', unit: 'point', baseRate: 2100, defaultQty: 36 },
];

export const BENCHMARKS: BenchmarkMaterial[] = [
  { name: 'Cement (32.5R/42.5N)', base: 680, unit: '/50kg' },
  { name: 'Rebar D12 (12m)', base: 1100, unit: '/bar' },
  { name: 'Clean River Sand', base: 1750, unit: '/tonne' },
  { name: 'Ballast 3/4"', base: 1550, unit: '/tonne' },
  { name: 'Mabati G28 Box', base: 490, unit: '/m' },
];

export const GUIDES: BuilderGuide[] = [
  {
    title: 'Cost of Building a 3-Bedroom Bungalow in Kiambu (2026)',
    summary: 'Full breakdown of substructure, walling, roofing, and 13% MEP for a 106–124 m² Kiambu build.',
    spec: {
      houseType: 'bungalow',
      bedrooms: 3,
      bathrooms: 2,
      livingSize: 'standard',
      roofType: 'pitched-mabati',
      finishTier: 'standard',
      countyCode: '022',
      soilCode: 'red-firm',
    },
  },
  {
    title: 'Building on Black Cotton Soil in Kenya: Foundation Mistakes',
    summary: 'Why Juja, Syokimau, and Kitengela plots add ~28% to substructure costs and how to budget.',
    spec: {
      houseType: 'bungalow',
      bedrooms: 3,
      bathrooms: 2,
      livingSize: 'standard',
      roofType: 'pitched-mabati',
      finishTier: 'standard',
      countyCode: '034',
      soilCode: 'black-cotton',
    },
  },
  {
    title: 'Biodigester vs. Septic Tank in Kenya: 2026 Price Guide',
    summary: 'Compare 1m³ biodigesters (KSh 85,000) against traditional stone-lined septic pits.',
    spec: {
      houseType: 'bungalow',
      bedrooms: 4,
      bathrooms: 3,
      livingSize: 'spacious',
      roofType: 'stone-coated',
      finishTier: 'standard',
      countyCode: '047',
      soilCode: 'red-firm',
    },
  },
  {
    title: 'Mabati Gauge 28 vs. Stone-Coated Roof Tiles (2026)',
    summary: 'See the ~6% total build difference when upgrading a 4-bedroom maisonette roof.',
    spec: {
      houseType: 'maisonette',
      bedrooms: 4,
      bathrooms: 3,
      livingSize: 'spacious',
      roofType: 'stone-coated',
      finishTier: 'premium',
      countyCode: '047',
      soilCode: 'red-firm',
    },
  },
];

export type ExplainerKey =
  | 'soil'
  | 'roof'
  | 'septic'
  | 'brc'
  | 'painting'
  | 'openings'
  | 'tiling'
  | 'gypsum'
  | 'kitchen'
  | 'plumbing'
  | 'electrical';

export const EXPLAINERS: Record<ExplainerKey, { title: string; chipLabel: string; body: string }> = {
  soil: {
    title: 'Black Cotton vs. Red Soil',
    chipLabel: 'Black Cotton vs Red Soil',
    body: 'Red soil supports standard strip footings (1.00×). Black cotton soil swells when wet, requiring deeper excavation, hardcore fill, and reinforced strip/pad footings (+28% on substructure only).',
  },
  roof: {
    title: 'Mabati Gauge 28 vs. Stone-Coated',
    chipLabel: 'G28 vs Stone-Coated',
    body: 'Gauge 28 Box Profile Mabati is the Kenyan value benchmark. Stone-coated tiles add ~6% to total build cost (or higher on roof-only quotes) for acoustic insulation and aesthetic upgrades.',
  },
  septic: {
    title: 'Biodigester vs. Septic Tank',
    chipLabel: 'Biodigester vs Septic',
    body: 'A 1m³ biodigester (from ~KSh 72,000) fits tight quarter-acre or 50×100 plots with minimal emptying, while a stone-lined septic and soak pit suits larger compounds and adds masonry labour.',
  },
  brc: {
    title: 'BRC Mesh A142 vs. A98',
    chipLabel: 'BRC A142 vs A98',
    body: 'A142 is heavier structural steel mesh used for suspended slabs and heavy driveways; A98 is lighter mesh used for ground-floor screeds and light pedestrian paving.',
  },
  painting: {
    title: 'Silk Vinyl vs. Weatherguard',
    chipLabel: 'Silk Vinyl vs Weatherguard',
    body: 'Use washable Silk Vinyl on interior walls for easy cleaning, and UV-resistant Silicone Weatherguard on exterior facades exposed to sun and rain.',
  },
  openings: {
    title: 'Steel Casement vs. Powder Aluminium',
    chipLabel: 'Steel vs Aluminium Windows',
    body: 'Mild-steel casements offer lower upfront cost and built-in security bars; powder-coated aluminium resists coastal corrosion and adds sleek double-track glazing options.',
  },
  tiling: {
    title: 'Ceramic vs. Porcelain Tiles',
    chipLabel: 'Ceramic vs Porcelain',
    body: 'Ceramic tiles work well in bedrooms and light living rooms; denser porcelain requires polymer-modified adhesive and handles heavy foot traffic, wet kitchens, and verandahs.',
  },
  gypsum: {
    title: 'Standard 12mm vs. Moisture Green Board',
    chipLabel: 'Standard vs Green Gypsum',
    body: 'Use 12mm standard gypsum boards on dry living ceilings and moisture-resistant green boards (or PVC T&G) in bathrooms and kitchens to prevent sagging.',
  },
  kitchen: {
    title: 'Melamine MDF vs. Marine Board',
    chipLabel: 'MDF vs Marine Board',
    body: 'Melamine MDF keeps wardrobe and upper-cabinet costs lean, while waterproof marine plywood protects under-sink carcasses from plumbing leaks.',
  },
  plumbing: {
    title: 'PPR Pipework & Solar Sizing',
    chipLabel: 'PPR Pipes & Solar Heating',
    body: 'Heat-fused PPR pipes prevent joint leaks behind plastered walls. Pre-piping for a 200L–300L solar collector during rough-in avoids breaking tiles later.',
  },
  electrical: {
    title: 'Single-Phase vs. Hybrid Solar DB',
    chipLabel: 'KPLC Phase & Solar Sub-DB',
    body: 'Most Kenyan 3–4 bed homes run on single-phase KPLC supply; adding a hybrid inverter sub-DB during first fix separates essential backup circuits cleanly.',
  },
};

export function getExplainersForMode(mode: string): ExplainerKey[] {
  switch (mode) {
    case 'form01':
      return ['roof'];
    case 'form02':
      return ['soil', 'brc'];
    case 'form03':
      return ['brc', 'soil'];
    case 'form04':
      return ['septic', 'soil'];
    case 'form05':
      return ['painting'];
    case 'form06':
      return ['openings'];
    case 'form07':
      return ['soil', 'roof', 'septic', 'brc'];
    case 'form08':
      return ['tiling'];
    case 'form09':
      return ['gypsum'];
    case 'form10':
      return ['kitchen'];
    case 'form11':
      return ['plumbing', 'septic'];
    case 'form12':
      return ['electrical'];
    default:
      return ['soil', 'roof', 'septic', 'brc'];
  }
}

export const PRODUCTS: Record<
  ProductId,
  { id: ProductId; title: string; priceKsh: number }
> = {
  'single-quote': {
    id: 'single-quote',
    title: 'Single Quote / Floor Plan PDF Download',
    priceKsh: 350,
  },
  'trade-material-calc': {
    id: 'trade-material-calc',
    title: '6-in-1 Trade Material Calculator Spreadsheet (.xlsx)',
    priceKsh: 950,
  },
  'home-builder-tracker': {
    id: 'home-builder-tracker',
    title: '2026 Kenyan Home Builder Budget & M-Pesa Tracker (.xlsx)',
    priceKsh: 1500,
  },
  'builder-pass-30d': {
    id: 'builder-pass-30d',
    title: 'All-Access Homeowner Pass (1-Time · 20 AI Scans)',
    priceKsh: 1550,
  },
  'builder-pass-upgrade': {
    id: 'builder-pass-upgrade',
    title: 'All-Access Homeowner Pass Upgrade (KSh 350 Credit)',
    priceKsh: 1200,
  },
  'ai-scan-topup-20': {
    id: 'ai-scan-topup-20',
    title: '+20 AI Floor-Plan Scans Top-Up',
    priceKsh: 500,
  },
  'contractor-pro-30d': {
    id: 'contractor-pro-30d',
    title: 'Contractor / QS Pro (30-Day Pass · 100 AI Scans)',
    priceKsh: 3500,
  },
};

export function fmtKsh(n: number): string {
  return 'KSh ' + Math.round(n).toLocaleString('en-KE');
}

export interface EstimateInput {
  mode: string; // 'space-builder' or 'form01'..'form12'
  countyCode: string;
  houseType: HouseTypeId;
  bedrooms: number;
  bathrooms: number;
  livingSize: LivingSizeId;
  soilCode: SoilCodeId;
  roofType: RoofTypeId;
  finishTier: FinishTierId;
  includeMep: boolean;
  singleTradeQty: number;
  overrideSqm?: number;
  tradeSpecs?: Record<string, TradeSpecsMap>;
}

export interface EstimateOutput {
  county: CountyInfo;
  isSpaceBuilder: boolean;
  tradeName: string;
  areaLabel: string;
  sqm: number;
  substructureKsh: number;
  superstructureKsh: number;
  mepKsh: number;
  plumbingKsh?: number;
  electricalKsh?: number;
  phaseBreakdown?: {
    phase1Ksh: number;
    phase2Ksh: number;
    phase3Ksh: number;
    phase4FinishesKsh: number;
  };
  materialsKsh: number;
  labourKsh: number;
  appliedSpecLabels: string[];
  grandTotalKsh: number;
}

export function calculateEstimate(
  input: EstimateInput,
  liveRates: LiveRatesMap | null = null
): EstimateOutput {
  const county = COUNTIES.find((c) => c.code === input.countyCode) || COUNTIES[0];
  const isSpaceBuilder = input.mode === 'space-builder' || input.mode === 'ai-floorplan-scan';

  if (isSpaceBuilder) {
    const beds = Math.max(1, Math.min(8, Number(input.bedrooms) || 3));
    const baths = Math.max(1, Math.min(6, Number(input.bathrooms) || 2));
    const livingSqm =
      input.livingSize === 'spacious' ? 58 : input.livingSize === 'compact' ? 36 : 46;
    const houseOffset =
      input.houseType === 'maisonette' ? 18 : input.houseType === 'bedsitter' ? 24 : 0;
    const computedSqm = Math.round(livingSqm + beds * 16 + baths * 6 + houseOffset);
    const sqm =
      typeof input.overrideSqm === 'number' &&
      Number.isFinite(input.overrideSqm) &&
      input.overrideSqm >= 25
        ? Math.max(25, Math.min(1200, Math.round(input.overrideSqm)))
        : computedSqm;

    const tierRate = getLiveFinishTierRate(
      input.finishTier,
      FINISH_TIER_MAP[input.finishTier].ratePerSqm,
      liveRates
    );
    const roofConfig = ROOF_STYLE_CONFIGS[input.roofType] || ROOF_STYLE_CONFIGS['pitched-mabati'];
    const soilConfig = SOIL_CONFIGS[input.soilCode] || SOIL_CONFIGS['red-firm'];

    // 1. Calculate baseline shell + finishes using area, regional rate, and roof style multiplier
    const regionalRate = tierRate * county.multiplier;
    const baselineTotal = Math.round(sqm * regionalRate * roofConfig.totalMultiplier);

    // 2. Baseline phase amounts using roof style weights
    const phase1Baseline = baselineTotal * roofConfig.weights.phase1;
    // 3. Multiply ONLY phase1Cost by soilType.substructureMultiplier (rounded to nearest KSh 500)
    const phase1Cost = Math.round((phase1Baseline * soilConfig.substructureMultiplier) / 500) * 500;
    const phase2Cost = Math.round(baselineTotal * roofConfig.weights.phase2);
    const phase3Cost = Math.round(baselineTotal * roofConfig.weights.phase3);
    const phase4FinishesCost = Math.round(baselineTotal * roofConfig.weights.phase4);

    // 4. Kenya 13% MEP allowance (7% Plumbing · 6% Electrical) when includeMep is enabled
    const baseShellAndFinishesKsh = phase1Cost + phase2Cost + phase3Cost + phase4FinishesCost;
    const includeMep = Boolean(input.includeMep);
    const mepKsh = includeMep ? Math.round(baseShellAndFinishesKsh * 0.13) : 0;
    const plumbingKsh = includeMep ? Math.round(baseShellAndFinishesKsh * 0.07) : 0;
    const electricalKsh = includeMep ? Math.max(0, mepKsh - plumbingKsh) : 0;

    const substructureKsh = phase1Cost;
    const superstructureKsh = phase2Cost + phase3Cost + phase4FinishesCost;
    const grandTotalKsh = substructureKsh + superstructureKsh + mepKsh;

    return {
      county,
      isSpaceBuilder: true,
      tradeName: `Space Builder (${input.houseType})`,
      areaLabel: `${sqm} m²`,
      sqm,
      substructureKsh,
      superstructureKsh,
      mepKsh,
      plumbingKsh,
      electricalKsh,
      phaseBreakdown: {
        phase1Ksh: phase1Cost,
        phase2Ksh: phase2Cost,
        phase3Ksh: phase3Cost,
        phase4FinishesKsh: phase4FinishesCost,
      },
      materialsKsh: Math.round(grandTotalKsh * 0.66),
      labourKsh: grandTotalKsh - Math.round(grandTotalKsh * 0.66),
      appliedSpecLabels: [],
      grandTotalKsh,
    };
  }

  const trade = TRADES.find((t) => t.id === input.mode) || TRADES[0];
  const qty = Math.max(1, Number(input.singleTradeQty) || 1);
  const effectiveBaseRate = getLiveTradeBaseRate(trade.id, trade.baseRate, liveRates);
  const tradeResult = computeTradeCostWithSpecs({
    tradeId: trade.id,
    qty,
    baseRate: effectiveBaseRate,
    countyMultiplier: county.multiplier,
    specs: input.tradeSpecs?.[trade.id],
    liveRates,
  });

  return {
    county,
    isSpaceBuilder: false,
    tradeName: trade.name,
    areaLabel: `${qty} ${trade.unit}`,
    sqm: qty,
    substructureKsh: tradeResult.materialsKsh,
    superstructureKsh: tradeResult.labourKsh,
    mepKsh: 0,
    materialsKsh: tradeResult.materialsKsh,
    labourKsh: tradeResult.labourKsh,
    appliedSpecLabels: tradeResult.appliedSpecLabels,
    grandTotalKsh: tradeResult.grandTotalKsh,
  };
}
