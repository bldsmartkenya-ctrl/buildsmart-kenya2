import { getLiveCatalogItemAverage, type LiveRatesMap } from '../lib/appsScriptSync';
import { FORM_LIVE_RATES } from './liveRatesCatalog';

export type TradeSpecValue = string | boolean | number;
export type TradeSpecsMap = Record<string, TradeSpecValue>;

export interface TradeSpecSelectOption {
  id: string;
  label: string;
  materialMultiplier: number;
  labourMultiplier: number;
}

export interface TradeSpecField {
  key: string;
  label: string;
  kind: 'select' | 'toggle';
  defaultValue: string | boolean;
  options?: TradeSpecSelectOption[];
  materialAddPerUnitKsh?: number;
  labourAddPerUnitKsh?: number;
  materialAddFlatKsh?: number;
  labourAddFlatKsh?: number;
  materialMultiplier?: number;
  labourMultiplier?: number;
  toggleSummaryLabel?: string;
}

export interface TradeRateBenchmarkItem {
  key: string;
  label: string;
  unit: string;
  defaultBaseKsh: number;
  category: 'material' | 'labour';
  weightShare: number;
  isPercentage?: boolean;
}

export interface TradeSpecSchema {
  tradeId: string;
  materialShare: number;
  fields: TradeSpecField[];
  rateItems: TradeRateBenchmarkItem[];
}

export const RATE_KEY_PREFIX = 'rate_';

export function rateKeyFor(itemKey: string): string {
  return `${RATE_KEY_PREFIX}${itemKey}`;
}

export const TRADE_SPECS_CATALOG: Record<string, TradeSpecSchema> = {
  form01: {
    tradeId: 'form01',
    materialShare: 0.72,
    fields: [
      {
        key: 'sheetProfile',
        label: 'Sheet Profile & Material',
        kind: 'select',
        defaultValue: 'box-g28',
        options: [
          { id: 'box-g28', label: 'Box Profile G28', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'box-g30', label: 'Box Profile G30', materialMultiplier: 0.88, labourMultiplier: 1.0 },
          { id: 'corrugated', label: 'Corrugated G28 / G30 / G32', materialMultiplier: 0.82, labourMultiplier: 0.96 },
          { id: 'versatile-roman', label: 'Versatile / Roman Tile G28/G30', materialMultiplier: 1.24, labourMultiplier: 1.1 },
          { id: 'stone-coated', label: 'Stone-Coated Steel Tiles (Decra/Milano)', materialMultiplier: 1.62, labourMultiplier: 1.25 },
          { id: 'clay-concrete', label: 'Clay / Concrete Roof Tiles', materialMultiplier: 1.78, labourMultiplier: 1.38 },
          { id: 'polycarbonate', label: 'Polycarbonate / Skylight Sheets', materialMultiplier: 1.35, labourMultiplier: 1.12 },
        ],
      },
      {
        key: 'trussStructure',
        label: 'Truss Structure',
        kind: 'select',
        defaultValue: 'cypress',
        options: [
          { id: 'cypress', label: 'Treated Cypress Timber (4×2 / 3×2)', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'bluegum', label: 'Treated Bluegum / Eucalyptus', materialMultiplier: 0.9, labourMultiplier: 1.0 },
          { id: 'pine', label: 'Treated Pine', materialMultiplier: 1.05, labourMultiplier: 1.0 },
          { id: 'lgs-steel', label: 'Light-Gauge Steel (LGS) Trusses', materialMultiplier: 1.32, labourMultiplier: 1.15 },
          { id: 'mild-steel-rhs', label: 'Structural Mild Steel (RHS/CHS)', materialMultiplier: 1.46, labourMultiplier: 1.24 },
        ],
      },
      {
        key: 'roofStyle',
        label: 'Roof Style & Pitch',
        kind: 'select',
        defaultValue: 'simple-gable',
        options: [
          { id: 'simple-gable', label: 'Simple Gable Roof', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'hip-valley', label: 'Hip / Valley Roof (Higher wastage)', materialMultiplier: 1.14, labourMultiplier: 1.18 },
          { id: 'mono-pitch', label: 'Mono-Pitch / Lean-To', materialMultiplier: 0.94, labourMultiplier: 0.95 },
          { id: 'butterfly', label: 'Butterfly Roof', materialMultiplier: 1.12, labourMultiplier: 1.16 },
          { id: 'flat-parapet', label: 'Flat Concrete Parapet Roof', materialMultiplier: 1.08, labourMultiplier: 1.12 },
        ],
      },
      {
        key: 'fasciaSoffits',
        label: 'Fascia & Soffits',
        kind: 'select',
        defaultValue: 'cypress-600',
        options: [
          { id: 'cypress-600', label: 'Treated Cypress Fascia + 600mm Overhang', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'pvc-wpc', label: 'PVC / WPC Cladding Soffit', materialMultiplier: 1.1, labourMultiplier: 1.06 },
          { id: 'aluminium-fascia', label: 'Aluminium Fascia', materialMultiplier: 1.16, labourMultiplier: 1.08 },
          { id: 'fibre-cement', label: 'Fibre-Cement Board', materialMultiplier: 1.07, labourMultiplier: 1.05 },
        ],
      },
      {
        key: 'includeGutters',
        label: 'PVC / Aluminium Gutters & Downpipes',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 220,
        labourAddPerUnitKsh: 75,
        toggleSummaryLabel: 'Gutters & Downpipes',
      },
      {
        key: 'includeSisalation',
        label: 'Sisalation / Double-Sided Foil Insulation',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 185,
        labourAddPerUnitKsh: 55,
        toggleSummaryLabel: 'Sisalation Foil Insulation',
      },
      {
        key: 'includeRidgeFlashings',
        label: 'Ridge Caps & Valley Flashings',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 120,
        labourAddPerUnitKsh: 40,
        toggleSummaryLabel: 'Ridge Caps & Valley Flashings',
      },
      {
        key: 'includeSolarBrackets',
        label: 'Solar Panel Roof Brackets',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 14500,
        labourAddFlatKsh: 4500,
        toggleSummaryLabel: 'Solar Panel Roof Brackets',
      },
    ],
    rateItems: [
      { key: 'mabatiTile', label: 'Mabati / Roof Tile', unit: 'KSh/m²', defaultBaseKsh: 980, category: 'material', weightShare: 0.62 },
      { key: 'timberTruss', label: 'Timber / Truss', unit: 'KSh/ft', defaultBaseKsh: 145, category: 'material', weightShare: 0.38 },
      { key: 'fundiLabour', label: 'Fundi Labour', unit: 'KSh/m²', defaultBaseKsh: 780, category: 'labour', weightShare: 1.0 },
    ],
  },

  form02: {
    tradeId: 'form02',
    materialShare: 0.68,
    fields: [
      {
        key: 'soilCondition',
        label: 'Soil & Foundation Type',
        kind: 'select',
        defaultValue: 'red-firm',
        options: [
          { id: 'red-firm', label: 'Red / Firm Soil (Strip)', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'black-cotton', label: 'Black Cotton (Deep Strip / Raft / Pad)', materialMultiplier: 1.26, labourMultiplier: 1.24 },
          { id: 'rocky-murram', label: 'Rocky / Murram', materialMultiplier: 1.08, labourMultiplier: 1.2 },
          { id: 'sloped-stepped', label: 'Sloped / Stepped Plot', materialMultiplier: 1.18, labourMultiplier: 1.22 },
          { id: 'high-water-table', label: 'High Water Table (Waterproofed)', materialMultiplier: 1.24, labourMultiplier: 1.26 },
        ],
      },
      {
        key: 'cementGrade',
        label: 'Cement Grade',
        kind: 'select',
        defaultValue: '32-5n',
        options: [
          { id: '32-5n', label: '32.5N Masonry/Plaster (Bamburi/Simba)', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: '42-5n', label: '42.5N High-Strength Structural', materialMultiplier: 1.09, labourMultiplier: 1.0 },
          { id: '42-5r', label: '42.5R Rapid-Hardening / Waterproof', materialMultiplier: 1.14, labourMultiplier: 1.02 },
        ],
      },
      {
        key: 'wallingUnits',
        label: 'Walling Units',
        kind: 'select',
        defaultValue: 'machine-cut',
        options: [
          { id: 'machine-cut', label: 'Machine-Cut Stone 6"×9" (Ndarugu/Thika)', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'bush-stone', label: 'Hand-Dressed Bush Stone', materialMultiplier: 1.1, labourMultiplier: 1.14 },
          { id: 'hollow-blocks', label: 'Concrete Hollow Blocks (4"/6"/8")', materialMultiplier: 0.93, labourMultiplier: 0.92 },
          { id: 'solid-blocks', label: 'Solid Concrete Blocks', materialMultiplier: 0.98, labourMultiplier: 0.96 },
          { id: 'issb', label: 'Interlocking Stabilised Soil Blocks (ISSB)', materialMultiplier: 0.85, labourMultiplier: 0.88 },
          { id: 'burnt-bricks', label: 'Burnt Clay Bricks', materialMultiplier: 0.96, labourMultiplier: 1.08 },
          { id: 'precast-panels', label: 'Precast Concrete Panels', materialMultiplier: 1.16, labourMultiplier: 0.84 },
        ],
      },
      {
        key: 'slabMesh',
        label: 'Slab & Steel Mesh',
        kind: 'select',
        defaultValue: 'brc-a142',
        options: [
          { id: 'brc-a142', label: 'BRC A142 Mesh + 100mm Slab', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'brc-a98', label: 'BRC A98 Mesh', materialMultiplier: 0.92, labourMultiplier: 0.97 },
          { id: 'brc-a66', label: 'BRC A66 Mesh', materialMultiplier: 0.87, labourMultiplier: 0.95 },
          { id: 'rebar-grid', label: 'Y10 / Y12 / Y16 Rebar Grid', materialMultiplier: 1.24, labourMultiplier: 1.14 },
          { id: 'strip-only', label: 'Strip Foundation Only (No Slab)', materialMultiplier: 0.68, labourMultiplier: 0.74 },
        ],
      },
      {
        key: 'includeDpcDpm',
        label: 'DPC & 1000-Gauge DPM Polythene',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 190,
        labourAddPerUnitKsh: 65,
        toggleSummaryLabel: 'DPC & 1000-Gauge DPM',
      },
      {
        key: 'includeAntiTermite',
        label: 'Anti-Termite Soil Treatment',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 145,
        labourAddPerUnitKsh: 45,
        toggleSummaryLabel: 'Anti-Termite Treatment',
      },
      {
        key: 'includeKeyPointing',
        label: 'External Key-Pointing / Bush-Hammering',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 280,
        labourAddPerUnitKsh: 210,
        toggleSummaryLabel: 'External Key-Pointing',
      },
      {
        key: 'includePlaster14',
        label: 'Internal & External Plaster (1:4)',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 440,
        labourAddPerUnitKsh: 260,
        toggleSummaryLabel: 'Internal/External Plaster (1:4)',
      },
      {
        key: 'includeHoopIron',
        label: 'Hoop Iron & Wall Ties',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 95,
        labourAddPerUnitKsh: 30,
        toggleSummaryLabel: 'Hoop Iron & Wall Ties',
      },
    ],
    rateItems: [
      { key: 'cement', label: 'Cement', unit: 'KSh/50kg', defaultBaseKsh: 760, category: 'material', weightShare: 0.34 },
      { key: 'wallUnit', label: 'Quarry Stone / Block', unit: 'KSh/pc', defaultBaseKsh: 55, category: 'material', weightShare: 0.4 },
      { key: 'rebarD12', label: 'Rebar D12', unit: 'KSh/bar', defaultBaseKsh: 1290, category: 'material', weightShare: 0.26 },
      { key: 'fundiLabour', label: 'Fundi Labour', unit: 'KSh/m²', defaultBaseKsh: 3040, category: 'labour', weightShare: 1.0 },
    ],
  },

  form03: {
    tradeId: 'form03',
    materialShare: 0.62,
    fields: [
      {
        key: 'paverThickness',
        label: 'Thickness & Load Grade',
        kind: 'select',
        defaultValue: '60mm',
        options: [
          { id: '50mm', label: '50mm Pedestrian / Walkway', materialMultiplier: 0.88, labourMultiplier: 0.96 },
          { id: '60mm', label: '60mm Residential / Light Cars', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: '80mm', label: '80mm Heavy Duty / Trucks & Rigs', materialMultiplier: 1.24, labourMultiplier: 1.08 },
          { id: '100mm', label: '100mm Industrial Yard', materialMultiplier: 1.44, labourMultiplier: 1.15 },
        ],
      },
      {
        key: 'paverStyle',
        label: 'Paver Profile & Colour',
        kind: 'select',
        defaultValue: 'trihex-grey',
        options: [
          { id: 'trihex-grey', label: 'Trihex / Zigzag Interlocking Grey', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'brick-rect', label: 'Brick / Rectangular', materialMultiplier: 1.06, labourMultiplier: 1.03 },
          { id: 'uni-paver', label: 'Uni-Paver / Cobble Stone', materialMultiplier: 1.12, labourMultiplier: 1.06 },
          { id: 'hexagonal', label: 'Hexagonal', materialMultiplier: 1.08, labourMultiplier: 1.05 },
          { id: 'eco-grass', label: 'Eco-Grass Pavers', materialMultiplier: 1.16, labourMultiplier: 1.08 },
          { id: 'coloured', label: 'Coloured (Charcoal / Terracotta / Yellow)', materialMultiplier: 1.18, labourMultiplier: 1.06 },
          { id: 'exposed-agg', label: 'Exposed Aggregate', materialMultiplier: 1.28, labourMultiplier: 1.1 },
        ],
      },
      {
        key: 'subbaseCompaction',
        label: 'Sub-Base & Compaction',
        kind: 'select',
        defaultValue: 'hardcore-150',
        options: [
          { id: 'hardcore-150', label: '150mm Hand-Packed Hardcore + Dust', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'murram-200', label: '200mm Compacted Murram + Hardcore', materialMultiplier: 1.14, labourMultiplier: 1.12 },
          { id: 'geotextile', label: 'Geotextile Membrane (Black Cotton)', materialMultiplier: 1.24, labourMultiplier: 1.18 },
          { id: 'vibratory-roller', label: 'Vibratory Compactor / Roller Hire', materialMultiplier: 1.08, labourMultiplier: 1.22 },
        ],
      },
      {
        key: 'includeKerbstones',
        label: 'Precast Concrete Road Kerbstones',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 260,
        labourAddPerUnitKsh: 110,
        toggleSummaryLabel: 'Concrete Road Kerbstones',
      },
      {
        key: 'includeEdgeRestraints',
        label: 'Flush Edge Restraints',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 140,
        labourAddPerUnitKsh: 60,
        toggleSummaryLabel: 'Flush Edge Restraints',
      },
      {
        key: 'includeDrainageChannel',
        label: 'Stormwater Drainage Channel & Grating',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 310,
        labourAddPerUnitKsh: 140,
        toggleSummaryLabel: 'Stormwater Drainage & Grating',
      },
      {
        key: 'includeAntiMossSealer',
        label: 'Clear Anti-Moss & Oil Sealer',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 165,
        labourAddPerUnitKsh: 55,
        toggleSummaryLabel: 'Anti-Moss & Oil Sealer',
      },
    ],
    rateItems: [
      { key: 'cabroPavers', label: 'Cabro Pavers', unit: 'KSh/m²', defaultBaseKsh: 920, category: 'material', weightShare: 0.65 },
      { key: 'quarryDustHardcore', label: 'Quarry Dust / Hardcore', unit: 'KSh/tonne', defaultBaseKsh: 1850, category: 'material', weightShare: 0.23 },
      { key: 'kerbstones', label: 'Kerbstones', unit: 'KSh/pc', defaultBaseKsh: 480, category: 'material', weightShare: 0.12 },
      { key: 'labour', label: 'Labour', unit: 'KSh/m²', defaultBaseKsh: 700, category: 'labour', weightShare: 1.0 },
    ],
  },

  form04: {
    tradeId: 'form04',
    materialShare: 0.7,
    fields: [
      {
        key: 'systemType',
        label: 'System Type',
        kind: 'select',
        defaultValue: 'biodigester',
        options: [
          { id: 'biodigester', label: 'Anaerobic Biodigester (Zero-Exhauster)', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'masonry-septic', label: 'Masonry Septic Tank + Soak Pit', materialMultiplier: 1.18, labourMultiplier: 1.45 },
          { id: 'prefab-tank', label: 'Prefab Fibreglass / Poly Septic Tank', materialMultiplier: 1.08, labourMultiplier: 0.92 },
          { id: 'modular-biobox', label: 'Modular Bio-Box System', materialMultiplier: 1.15, labourMultiplier: 1.05 },
          { id: 'vip-latrine', label: 'VIP Pit Latrine (Upcountry)', materialMultiplier: 0.45, labourMultiplier: 0.62 },
        ],
      },
      {
        key: 'capacity',
        label: 'Household Capacity',
        kind: 'select',
        defaultValue: '3-4-bed',
        options: [
          { id: '1-2-bed', label: '1–2 Bedroom (5–8 Users)', materialMultiplier: 0.88, labourMultiplier: 0.92 },
          { id: '3-4-bed', label: '3–4 Bedroom (10–15 Users)', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: '5-plus-mansion', label: '5+ Bedroom Mansion (20 Users)', materialMultiplier: 1.32, labourMultiplier: 1.18 },
          { id: 'apartments', label: 'Rental Flats / Commercial (30–100+ Users)', materialMultiplier: 1.98, labourMultiplier: 1.48 },
        ],
      },
      {
        key: 'groundCondition',
        label: 'Ground Condition',
        kind: 'select',
        defaultValue: 'red-soil',
        options: [
          { id: 'red-soil', label: 'Normal Draining Red Soil', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'black-cotton', label: 'Black Cotton / Clay (Low Percolation)', materialMultiplier: 1.16, labourMultiplier: 1.24 },
          { id: 'high-water-table', label: 'High Water Table / Marshy', materialMultiplier: 1.24, labourMultiplier: 1.32 },
          { id: 'rocky-breaker', label: 'Rocky Ground (Breaker Hire)', materialMultiplier: 1.14, labourMultiplier: 1.45 },
        ],
      },
      {
        key: 'includeGreaseTrap',
        label: 'Kitchen Grease Trap',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 7500,
        labourAddFlatKsh: 2500,
        toggleSummaryLabel: 'Kitchen Grease Trap',
      },
      {
        key: 'includeHeavyManhole',
        label: 'Heavy-Duty Driveway-Rated Manhole Cover',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 8500,
        labourAddFlatKsh: 1800,
        toggleSummaryLabel: 'Driveway-Rated Manhole Cover',
      },
      {
        key: 'includeFrenchDrain',
        label: 'French Drain / Soakaway Trench',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 11000,
        labourAddFlatKsh: 5500,
        toggleSummaryLabel: 'French Drain / Soakaway',
      },
      {
        key: 'includeVentBioStarter',
        label: 'Vent Pipes & Bio-Enzyme Starter',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 4800,
        labourAddFlatKsh: 1600,
        toggleSummaryLabel: 'Vent Pipes & Bio-Enzyme Starter',
      },
    ],
    rateItems: [
      { key: 'tankUnit', label: 'Biodigester / Tank Unit', unit: 'KSh', defaultBaseKsh: 52000, category: 'material', weightShare: 0.78 },
      { key: 'excavationMasonry', label: 'Excavation & Masonry', unit: 'KSh', defaultBaseKsh: 25500, category: 'labour', weightShare: 1.0 },
      { key: 'plumbingTieIn', label: 'Plumbing Tie-In', unit: 'KSh', defaultBaseKsh: 7500, category: 'material', weightShare: 0.22 },
    ],
  },

  form05: {
    tradeId: 'form05',
    materialShare: 0.58,
    fields: [
      {
        key: 'paintTier',
        label: 'Paint Type & Tier',
        kind: 'select',
        defaultValue: 'economy-emulsion',
        options: [
          { id: 'economy-emulsion', label: 'Economy Emulsion / Matte (Interior)', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'silk-vinyl', label: 'Washable Silk Vinyl / Satin', materialMultiplier: 1.28, labourMultiplier: 1.05 },
          { id: 'soft-sheen', label: 'Soft Sheen', materialMultiplier: 1.22, labourMultiplier: 1.04 },
          { id: 'weatherguard', label: 'Weatherguard / Exterior Shield', materialMultiplier: 1.38, labourMultiplier: 1.08 },
          { id: 'textured-coat', label: 'Textured Coat (Wallmaster / Ruff n Tuff)', materialMultiplier: 1.56, labourMultiplier: 1.25 },
          { id: 'damp-seal', label: 'Damp-Seal / Waterproofing Membrane', materialMultiplier: 1.44, labourMultiplier: 1.14 },
          { id: 'gloss-enamel', label: 'Gloss / Enamel Oil Paint', materialMultiplier: 1.32, labourMultiplier: 1.15 },
          { id: 'clear-varnish', label: 'Clear Timber Varnish / Stain', materialMultiplier: 1.26, labourMultiplier: 1.12 },
          { id: 'epoxy-floor', label: 'Epoxy Floor Paint', materialMultiplier: 1.65, labourMultiplier: 1.28 },
        ],
      },
      {
        key: 'surfacePrep',
        label: 'Surface Prep & Coats',
        kind: 'select',
        defaultValue: 'new-plaster-2',
        options: [
          { id: 'new-plaster-2', label: 'New Plaster (Primer + Undercoat + 2 Coats)', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'full-skimming-3', label: 'Full Gypsum/Putty Skimming + 3 Coats', materialMultiplier: 1.32, labourMultiplier: 1.4 },
          { id: 'repainting-2', label: 'Repainting (Scrape + Undercoat + 2 Coats)', materialMultiplier: 0.82, labourMultiplier: 0.88 },
          { id: 'pressure-wash-crack', label: 'Exterior Pressure Wash & Crack-Filling', materialMultiplier: 1.12, labourMultiplier: 1.22 },
        ],
      },
      {
        key: 'includeAntiDampWash',
        label: 'Anti-Damp / Anti-Fungal Wash (Coastal/Humid)',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 55,
        labourAddPerUnitKsh: 30,
        toggleSummaryLabel: 'Anti-Damp / Fungal Wash',
      },
      {
        key: 'includeWoodSteelGloss',
        label: 'Wood & Steel Grille Gloss Paint',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 65,
        labourAddPerUnitKsh: 45,
        toggleSummaryLabel: 'Wood & Steel Gloss Paint',
      },
      {
        key: 'includeCeilingMatte',
        label: 'Brilliant White Ceiling Matte',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 45,
        labourAddPerUnitKsh: 25,
        toggleSummaryLabel: 'Brilliant White Ceiling Matte',
      },
    ],
    rateItems: [
      { key: 'paintBucket', label: 'Paint', unit: 'KSh/20L', defaultBaseKsh: 11800, category: 'material', weightShare: 0.7 },
      { key: 'undercoatPutty', label: 'Undercoat / Skim Putty', unit: 'KSh/unit', defaultBaseKsh: 3200, category: 'material', weightShare: 0.3 },
      { key: 'painterLabour', label: 'Painter Labour', unit: 'KSh/m²', defaultBaseKsh: 200, category: 'labour', weightShare: 1.0 },
    ],
  },

  form06: {
    tradeId: 'form06',
    materialShare: 0.76,
    fields: [
      {
        key: 'windowFrame',
        label: 'Window Frame Type',
        kind: 'select',
        defaultValue: 'mild-steel-12',
        options: [
          { id: 'mild-steel-12', label: 'Mild Steel Casement (1.2mm Standard)', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'heavy-steel-15', label: 'Heavy Steel Casement (1.5mm)', materialMultiplier: 1.16, labourMultiplier: 1.06 },
          { id: 'powder-aluminium', label: 'Powder-Coated Aluminium', materialMultiplier: 1.32, labourMultiplier: 1.15 },
          { id: 'thermal-aluminium', label: 'Thermal-Break Aluminium', materialMultiplier: 1.54, labourMultiplier: 1.2 },
          { id: 'upvc-double', label: 'UPVC Double-Glazed', materialMultiplier: 1.62, labourMultiplier: 1.25 },
          { id: 'solid-timber', label: 'Solid Timber Casement (Cypress/Mahogany)', materialMultiplier: 1.28, labourMultiplier: 1.16 },
        ],
      },
      {
        key: 'glassSecurity',
        label: 'Glass & Security',
        kind: 'select',
        defaultValue: 'clear-float',
        options: [
          { id: 'clear-float', label: 'Clear 4mm / 5mm / 6mm Float', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'tinted', label: 'Tinted (Bronze / Grey / Green)', materialMultiplier: 1.12, labourMultiplier: 1.0 },
          { id: 'one-way', label: 'One-Way Reflective', materialMultiplier: 1.18, labourMultiplier: 1.02 },
          { id: 'frosted-obscure', label: 'Frosted / Obscure (Bathrooms)', materialMultiplier: 1.08, labourMultiplier: 1.0 },
          { id: 'laminated-toughened', label: 'Laminated / Toughened Safety Glass', materialMultiplier: 1.28, labourMultiplier: 1.06 },
        ],
      },
      {
        key: 'interiorDoors',
        label: 'Interior Doors',
        kind: 'select',
        defaultValue: 'hollow-flush',
        options: [
          { id: 'hollow-flush', label: 'Standard Hollow-Core Flush', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'semi-solid-flush', label: 'Semi-Solid Engineered Flush', materialMultiplier: 1.1, labourMultiplier: 1.04 },
          { id: 'solid-cypress-pine', label: 'Solid Cypress / Pine Panel', materialMultiplier: 1.2, labourMultiplier: 1.08 },
          { id: 'mahogany-mvule', label: 'Solid Mahogany / Mvule / Elgon Teak', materialMultiplier: 1.48, labourMultiplier: 1.18 },
          { id: 'wpc-waterproof', label: 'WPC Waterproof Bathroom Door', materialMultiplier: 1.16, labourMultiplier: 1.05 },
          { id: 'aluminium-glass-door', label: 'Aluminium / Frosted Glass Door', materialMultiplier: 1.28, labourMultiplier: 1.12 },
        ],
      },
      {
        key: 'mainEntranceDoor',
        label: 'Main Entrance Door',
        kind: 'select',
        defaultValue: 'heavy-steel-door',
        options: [
          { id: 'heavy-steel-door', label: 'Heavy Steel Casement Door', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'imported-security', label: 'Imported Steel Security Door (Turkish/CN)', materialMultiplier: 1.22, labourMultiplier: 1.1 },
          { id: 'solid-hardwood-double', label: 'Solid Hardwood Double Door', materialMultiplier: 1.35, labourMultiplier: 1.2 },
          { id: 'pivot-glass-entrance', label: 'Pivot / Glass-Panelled Entrance', materialMultiplier: 1.52, labourMultiplier: 1.28 },
        ],
      },
      {
        key: 'includeBurglarGrilles',
        label: 'Mild-Steel Burglar Grilles',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 3200,
        labourAddPerUnitKsh: 900,
        toggleSummaryLabel: 'Mild-Steel Burglar Grilles',
      },
      {
        key: 'includeMosquitoMesh',
        label: 'Mosquito Mesh Screens',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 1350,
        labourAddPerUnitKsh: 400,
        toggleSummaryLabel: 'Mosquito Mesh Screens',
      },
      {
        key: 'includeHeavyLocks',
        label: 'Union / Yale / CISA Heavy-Duty Locks',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 1850,
        labourAddPerUnitKsh: 350,
        toggleSummaryLabel: 'Union/Yale/CISA Heavy Locks',
      },
      {
        key: 'includeDoorClosers',
        label: 'Hydraulic Door Closers',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 9500,
        labourAddFlatKsh: 2500,
        toggleSummaryLabel: 'Hydraulic Door Closers',
      },
    ],
    rateItems: [
      { key: 'windowFrameGlass', label: 'Window Frame + Glass', unit: 'KSh/m²', defaultBaseKsh: 8500, category: 'material', weightShare: 0.45 },
      { key: 'interiorDoor', label: 'Interior Door + Frame', unit: 'KSh/unit', defaultBaseKsh: 12500, category: 'material', weightShare: 0.3 },
      { key: 'securityMainDoor', label: 'Security Main Door', unit: 'KSh/unit', defaultBaseKsh: 38000, category: 'material', weightShare: 0.25 },
      { key: 'fittingLabour', label: 'Fitting Labour', unit: 'KSh/opening', defaultBaseKsh: 3480, category: 'labour', weightShare: 1.0 },
    ],
  },

  form07: {
    tradeId: 'form07',
    materialShare: 0.66,
    fields: [
      {
        key: 'structureType',
        label: 'Structure Type',
        kind: 'select',
        defaultValue: 'bungalow',
        options: [
          { id: 'bungalow', label: 'Single-Storey Bungalow', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'maisonette', label: 'Double-Storey Maisonette', materialMultiplier: 1.12, labourMultiplier: 1.16 },
          { id: 'townhouse-villa', label: 'Townhouse / Villa', materialMultiplier: 1.18, labourMultiplier: 1.2 },
          { id: 'bedsitter-flats', label: 'Bedsitter / 1-Bed Rental Flats', materialMultiplier: 0.94, labourMultiplier: 0.96 },
          { id: 'perimeter-gatehouse', label: 'Perimeter Wall + Gatehouse Add-On', materialMultiplier: 1.09, labourMultiplier: 1.1 },
        ],
      },
      {
        key: 'soilTerrain',
        label: 'Soil & Terrain',
        kind: 'select',
        defaultValue: 'red-flat',
        options: [
          { id: 'red-flat', label: 'Red Soil / Flat Plot', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'black-cotton', label: 'Black Cotton Soil', materialMultiplier: 1.07, labourMultiplier: 1.06 },
          { id: 'sloped-retaining', label: 'Sloped / Retaining-Wall Plot', materialMultiplier: 1.09, labourMultiplier: 1.12 },
          { id: 'rocky-murram', label: 'Rocky / Murram', materialMultiplier: 1.04, labourMultiplier: 1.08 },
          { id: 'coastal-saline', label: 'Coastal / Saline Zone', materialMultiplier: 1.1, labourMultiplier: 1.06 },
        ],
      },
      {
        key: 'wallSlabSystem',
        label: 'Wall & Slab System',
        kind: 'select',
        defaultValue: 'quarry-rc',
        options: [
          { id: 'quarry-rc', label: 'Machine-Cut Quarry Stone + RC Slab', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'concrete-blocks', label: 'Concrete Blocks', materialMultiplier: 0.95, labourMultiplier: 0.94 },
          { id: 'eps-precast', label: 'EPS / Precast Wall Panels', materialMultiplier: 0.92, labourMultiplier: 0.85 },
          { id: 'issb-eco', label: 'ISSB Eco-Build', materialMultiplier: 0.88, labourMultiplier: 0.9 },
        ],
      },
      {
        key: 'finishTier',
        label: 'Finish Tier',
        kind: 'select',
        defaultValue: 'standard-homeowner',
        options: [
          { id: 'economy-rental', label: 'Economy / Rental Spec', materialMultiplier: 0.75, labourMultiplier: 0.8 },
          { id: 'standard-homeowner', label: 'Standard Kenyan Homeowner Spec', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'mid-high', label: 'Mid-High Spec', materialMultiplier: 1.22, labourMultiplier: 1.14 },
          { id: 'executive-diaspora', label: 'Executive / Diaspora Turnkey Spec', materialMultiplier: 1.44, labourMultiplier: 1.3 },
        ],
      },
      {
        key: 'roofChoice',
        label: 'Roof Specification',
        kind: 'select',
        defaultValue: 'mabati-g28',
        options: [
          { id: 'mabati-g28', label: 'Box Profile Mabati G28', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'stone-coated', label: 'Stone-Coated Tiles', materialMultiplier: 1.06, labourMultiplier: 1.04 },
          { id: 'flat-waterproof', label: 'Concrete Flat Roof + Waterproofing', materialMultiplier: 1.12, labourMultiplier: 1.12 },
        ],
      },
      {
        key: 'includeMep13',
        label: 'Include 13% MEP (7% Plumbing · 6% Electrical)',
        kind: 'toggle',
        defaultValue: false,
        materialMultiplier: 1.13,
        labourMultiplier: 1.13,
        toggleSummaryLabel: '13% MEP Allowance',
      },
      {
        key: 'includeSepticAllowance',
        label: 'Include Septic / Biodigester Allowance',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 65000,
        labourAddFlatKsh: 25000,
        toggleSummaryLabel: 'Septic / Biodigester Allowance',
      },
      {
        key: 'includeTankTower',
        label: 'Include Water Tank & Tower',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 52000,
        labourAddFlatKsh: 14000,
        toggleSummaryLabel: 'Water Tank & Tower',
      },
    ],
    rateItems: [
      { key: 'turnkeyRate', label: 'Turnkey Build Rate', unit: 'KSh/m²', defaultBaseKsh: 39500, category: 'material', weightShare: 0.55 },
      { key: 'cement', label: 'Cement', unit: 'KSh/50kg', defaultBaseKsh: 680, category: 'material', weightShare: 0.25 },
      { key: 'rebarD12', label: 'Rebar D12', unit: 'KSh/bar', defaultBaseKsh: 1100, category: 'material', weightShare: 0.2 },
      { key: 'labourSharePct', label: 'Labour Share', unit: '%', defaultBaseKsh: 34, category: 'labour', weightShare: 1.0, isPercentage: true },
    ],
  },

  form08: {
    tradeId: 'form08',
    materialShare: 0.7,
    fields: [
      {
        key: 'flooringType',
        label: 'Flooring Type',
        kind: 'select',
        defaultValue: 'ceramic',
        options: [
          { id: 'ceramic', label: 'Ceramic (300/400/600×600mm)', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'porcelain', label: 'Porcelain (600/800/1200×600mm)', materialMultiplier: 1.38, labourMultiplier: 1.16 },
          { id: 'wood-plank', label: 'Wood-Look Plank', materialMultiplier: 1.42, labourMultiplier: 1.18 },
          { id: 'granito', label: 'Granito / Vitrified', materialMultiplier: 1.48, labourMultiplier: 1.2 },
          { id: 'mazeras-slate', label: 'Natural Mazeras / Slate Stone', materialMultiplier: 1.24, labourMultiplier: 1.22 },
          { id: 'terrazzo', label: 'Terrazzo (In-Situ Polish)', materialMultiplier: 0.96, labourMultiplier: 1.18 },
          { id: 'red-oxide', label: 'Red Oxide / Pigmented Screed', materialMultiplier: 0.68, labourMultiplier: 0.88 },
          { id: 'laminate-spc', label: 'Laminate / SPC Vinyl Click', materialMultiplier: 1.32, labourMultiplier: 0.92 },
          { id: 'epoxy-polished', label: 'Epoxy / Polished Concrete', materialMultiplier: 1.54, labourMultiplier: 1.26 },
        ],
      },
      {
        key: 'areaSlipRating',
        label: 'Area & Slip Rating',
        kind: 'select',
        defaultValue: 'dry-living',
        options: [
          { id: 'dry-living', label: 'Dry Living / Bedrooms', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'wet-nonslip', label: 'Wet Bathrooms/Kitchen (R10/R11 + Seal)', materialMultiplier: 1.18, labourMultiplier: 1.12 },
          { id: 'outdoor-verandah', label: 'Outdoor Verandah / Balcony', materialMultiplier: 1.12, labourMultiplier: 1.08 },
          { id: 'wall-cladding', label: 'Wall Cladding / Feature Wall', materialMultiplier: 1.2, labourMultiplier: 1.22 },
        ],
      },
      {
        key: 'adhesiveGrout',
        label: 'Adhesive & Grout',
        kind: 'select',
        defaultValue: 'standard-adhesive',
        options: [
          { id: 'cement-sand', label: 'Standard Cement-Sand Mortar', materialMultiplier: 0.88, labourMultiplier: 0.98 },
          { id: 'standard-adhesive', label: 'Standard Tile Adhesive', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'flexible-polymer', label: 'Flexible Polymer Adhesive (Sika/Bostik)', materialMultiplier: 1.16, labourMultiplier: 1.05 },
          { id: 'epoxy-grout', label: 'Epoxy Anti-Mould Grout', materialMultiplier: 1.24, labourMultiplier: 1.1 },
        ],
      },
      {
        key: 'includeSkirting',
        label: '100mm Tile Skirting',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 95,
        labourAddPerUnitKsh: 45,
        toggleSummaryLabel: '100mm Tile Skirting',
      },
      {
        key: 'includeEdgeTrims',
        label: 'PVC / Aluminium / Brass Edge Trims',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 55,
        labourAddPerUnitKsh: 20,
        toggleSummaryLabel: 'Edge Trims',
      },
      {
        key: 'includeSpacersClips',
        label: 'Tile Spacers & Levelling Clips',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 45,
        labourAddPerUnitKsh: 15,
        toggleSummaryLabel: 'Spacers & Levelling Clips',
      },
      {
        key: 'includeFloorScreed',
        label: 'Floor Screed Levelling Allowance',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 210,
        labourAddPerUnitKsh: 110,
        toggleSummaryLabel: 'Floor Screed Levelling',
      },
    ],
    rateItems: [
      { key: 'tileMaterial', label: 'Tile / Flooring Material', unit: 'KSh/m²', defaultBaseKsh: 1020, category: 'material', weightShare: 0.72 },
      { key: 'adhesiveBag', label: 'Adhesive', unit: 'KSh/20kg', defaultBaseKsh: 780, category: 'material', weightShare: 0.28 },
      { key: 'fundiLabour', label: 'Fundi Labour', unit: 'KSh/m²', defaultBaseKsh: 555, category: 'labour', weightShare: 1.0 },
    ],
  },

  form09: {
    tradeId: 'form09',
    materialShare: 0.6,
    fields: [
      {
        key: 'ceilingSystem',
        label: 'Ceiling System',
        kind: 'select',
        defaultValue: 'standard-12mm',
        options: [
          { id: 'standard-12mm', label: '12mm Gypsum Board on Steel Channels', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'moisture-green', label: 'Moisture-Resistant Green Board (Wet)', materialMultiplier: 1.24, labourMultiplier: 1.05 },
          { id: 'fire-pink', label: 'Fire-Rated Pink Board', materialMultiplier: 1.32, labourMultiplier: 1.08 },
          { id: 'pvc-vinyl-tg', label: 'PVC / Vinyl T&G Ceiling', materialMultiplier: 0.88, labourMultiplier: 0.86 },
          { id: 'cypress-pine-tg', label: 'Cypress / Pine Timber T&G', materialMultiplier: 1.18, labourMultiplier: 1.15 },
          { id: 'acoustic-grid', label: 'Acoustic Mineral-Fibre Grid', materialMultiplier: 1.15, labourMultiplier: 0.94 },
          { id: 'fibre-cement-eaves', label: 'Fibre-Cement Board (Verandah/Eaves)', materialMultiplier: 1.08, labourMultiplier: 1.06 },
        ],
      },
      {
        key: 'designComplexity',
        label: 'Design Complexity',
        kind: 'select',
        defaultValue: 'flat-flush',
        options: [
          { id: 'flat-flush', label: 'Flat Flush Ceiling', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'single-tray-led', label: 'Single Recessed Tray / Bulkhead + LED', materialMultiplier: 1.22, labourMultiplier: 1.32 },
          { id: 'multi-tier', label: 'Multi-Tier / Geometric Bulkhead', materialMultiplier: 1.4, labourMultiplier: 1.55 },
          { id: 'coffered-beam', label: 'Coffered / Beam Ceiling', materialMultiplier: 1.48, labourMultiplier: 1.62 },
        ],
      },
      {
        key: 'edgeCornice',
        label: 'Edge & Cornice',
        kind: 'select',
        defaultValue: 'standard-cornice',
        options: [
          { id: 'standard-cornice', label: 'Standard Gypsum Cornices + Skim & Paint', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'shadow-gap', label: 'Shadow-Gap / Trimless Modern Edge', materialMultiplier: 1.12, labourMultiplier: 1.18 },
          { id: 'centre-roses', label: 'Decorative Centre Roses / Medallions', materialMultiplier: 1.16, labourMultiplier: 1.14 },
        ],
      },
      {
        key: 'includeInsulation',
        label: 'Fibreglass / Rockwool / Foil Insulation',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 290,
        labourAddPerUnitKsh: 90,
        toggleSummaryLabel: 'Acoustic / Thermal Insulation',
      },
      {
        key: 'includeCurtainPelmets',
        label: 'Concealed Curtain Pelmets',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 130,
        labourAddPerUnitKsh: 85,
        toggleSummaryLabel: 'Concealed Curtain Pelmets',
      },
      {
        key: 'includeAccessHatch',
        label: 'Access Hatch / Trapdoor',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 3500,
        labourAddFlatKsh: 1500,
        toggleSummaryLabel: 'Ceiling Access Hatch',
      },
    ],
    rateItems: [
      { key: 'gypsumBoard', label: 'Gypsum / Ceiling Board', unit: 'KSh/sheet', defaultBaseKsh: 1450, category: 'material', weightShare: 0.56 },
      { key: 'steelChannels', label: 'Steel Channels & Screws', unit: 'KSh/m²', defaultBaseKsh: 620, category: 'material', weightShare: 0.44 },
      { key: 'fundiLabour', label: 'Fundi Labour', unit: 'KSh/m²', defaultBaseKsh: 880, category: 'labour', weightShare: 1.0 },
    ],
  },

  form10: {
    tradeId: 'form10',
    materialShare: 0.74,
    fields: [
      {
        key: 'carcassDoors',
        label: 'Carcass & Doors',
        kind: 'select',
        defaultValue: 'melamine',
        options: [
          { id: 'melamine', label: 'Melamine Chipboard', materialMultiplier: 0.92, labourMultiplier: 0.96 },
          { id: 'acrylic-mdf', label: 'High-Gloss / Matte Acrylic MDF', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'blockboard-pine', label: 'Blockboard / Solid Pine', materialMultiplier: 1.16, labourMultiplier: 1.1 },
          { id: 'marine-board', label: 'Waterproof Marine Board (Sink Base)', materialMultiplier: 1.26, labourMultiplier: 1.12 },
          { id: 'solid-hardwood', label: 'Solid Hardwood (Mahogany/Oak/Cypress)', materialMultiplier: 1.48, labourMultiplier: 1.24 },
          { id: 'aluminium-glass', label: 'Aluminium-Frame Glass Doors', materialMultiplier: 1.32, labourMultiplier: 1.15 },
        ],
      },
      {
        key: 'countertopSurface',
        label: 'Countertop Surface',
        kind: 'select',
        defaultValue: 'local-granite',
        options: [
          { id: 'local-granite', label: 'Local Black / Star Galaxy Granite', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'imported-granite', label: 'Imported Granite', materialMultiplier: 1.24, labourMultiplier: 1.08 },
          { id: 'engineered-quartz', label: 'Engineered Quartz', materialMultiplier: 1.32, labourMultiplier: 1.12 },
          { id: 'marble', label: 'Marble', materialMultiplier: 1.46, labourMultiplier: 1.18 },
          { id: 'terrazzo-cast', label: 'Terrazzo Cast-In-Situ', materialMultiplier: 0.86, labourMultiplier: 1.12 },
          { id: 'formica', label: 'Formica / Post-Form Worktop', materialMultiplier: 0.74, labourMultiplier: 0.88 },
        ],
      },
      {
        key: 'backsplash',
        label: 'Backsplash',
        kind: 'select',
        defaultValue: 'ceramic-subway',
        options: [
          { id: 'ceramic-subway', label: 'Ceramic Subway / Mosaic Tiles', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'porcelain-slab', label: 'Porcelain Slab', materialMultiplier: 1.16, labourMultiplier: 1.08 },
          { id: 'tempered-glass', label: 'Tempered Painted Glass', materialMultiplier: 1.22, labourMultiplier: 1.1 },
          { id: 'quartz-upstand', label: 'Quartz / Granite Upstand', materialMultiplier: 1.26, labourMultiplier: 1.1 },
        ],
      },
      {
        key: 'includeSoftClose',
        label: 'Soft-Close Hinges & Telescopic Runners',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 11500,
        labourAddFlatKsh: 2500,
        toggleSummaryLabel: 'Soft-Close Hinges & Runners',
      },
      {
        key: 'includePullOutPantry',
        label: 'Pull-Out Pantry / Magic Corner / Spice Rack',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 24000,
        labourAddFlatKsh: 4500,
        toggleSummaryLabel: 'Pull-Out Pantry / Magic Corner',
      },
      {
        key: 'includeDoubleSink',
        label: 'Double-Bowl Stainless / Granite Sink',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 14500,
        labourAddFlatKsh: 3000,
        toggleSummaryLabel: 'Double-Bowl Sink',
      },
      {
        key: 'includeHoodDucting',
        label: 'Cooker Hood Ducting',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 8500,
        labourAddFlatKsh: 2500,
        toggleSummaryLabel: 'Cooker Hood Ducting',
      },
      {
        key: 'includeOvenTower',
        label: 'Built-In Oven/Microwave Tower',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 26000,
        labourAddFlatKsh: 6500,
        toggleSummaryLabel: 'Built-In Oven/Microwave Tower',
      },
      {
        key: 'includeKitchenIsland',
        label: 'Kitchen Island / Breakfast Bar',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 44000,
        labourAddFlatKsh: 12000,
        toggleSummaryLabel: 'Kitchen Island / Breakfast Bar',
      },
    ],
    rateItems: [
      { key: 'cabinetry', label: 'Cabinetry', unit: 'KSh/linear m', defaultBaseKsh: 10500, category: 'material', weightShare: 0.56 },
      { key: 'countertop', label: 'Countertop', unit: 'KSh/linear m', defaultBaseKsh: 5400, category: 'material', weightShare: 0.28 },
      { key: 'sinkHardware', label: 'Sink & Hardware Allowance', unit: 'KSh', defaultBaseKsh: 19500, category: 'material', weightShare: 0.16 },
      { key: 'joineryLabour', label: 'Joinery Labour', unit: 'KSh/linear m', defaultBaseKsh: 5590, category: 'labour', weightShare: 1.0 },
    ],
  },

  form11: {
    tradeId: 'form11',
    materialShare: 0.72,
    fields: [
      {
        key: 'pipeworkSpec',
        label: 'Pipework Spec',
        kind: 'select',
        defaultValue: 'ppr-pvc',
        options: [
          { id: 'ppr-pvc', label: 'Standard PPR (Hot/Cold) + PVC Waste', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'pn20-acoustic', label: 'Heavy-Duty PN20/25 PPR + Acoustic PVC', materialMultiplier: 1.2, labourMultiplier: 1.1 },
          { id: 'copper-pex', label: 'Copper / PEX Concealed Piping', materialMultiplier: 1.44, labourMultiplier: 1.22 },
          { id: 'hdpe-main', label: 'HDPE Main Supply Line', materialMultiplier: 1.08, labourMultiplier: 1.05 },
        ],
      },
      {
        key: 'sanitaryTier',
        label: 'Sanitary Ware Tier',
        kind: 'select',
        defaultValue: 'mid-twyford',
        options: [
          { id: 'economy-local', label: 'Economy Local (Standard Ceramic WC/Basin)', materialMultiplier: 0.78, labourMultiplier: 0.92 },
          { id: 'mid-twyford', label: 'Mid-Range (Twyford / Ideal / Kohler)', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'executive-wallhung', label: 'Executive (Wall-Hung WC + Rain Mixer)', materialMultiplier: 1.62, labourMultiplier: 1.25 },
        ],
      },
      {
        key: 'waterHeating',
        label: 'Water Heating',
        kind: 'select',
        defaultValue: 'instant-showers',
        options: [
          { id: 'instant-showers', label: 'Instant Electric Showers (Lorenzetti/Enerbras)', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'solar-heater', label: 'Solar Water Heater (150L / 200L / 300L)', materialMultiplier: 1.48, labourMultiplier: 1.24 },
          { id: 'electric-geyser', label: 'Electric Storage Geyser', materialMultiplier: 1.22, labourMultiplier: 1.1 },
        ],
      },
      {
        key: 'includePlasticTank',
        label: '2,000L–10,000L Plastic Tank (Roto/Kentank)',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 28000,
        labourAddFlatKsh: 4500,
        toggleSummaryLabel: 'Plastic Water Tank',
      },
      {
        key: 'includeTankTower',
        label: 'Elevated Steel Tank Tower (3m–6m)',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 32000,
        labourAddFlatKsh: 9500,
        toggleSummaryLabel: 'Elevated Steel Tank Tower',
      },
      {
        key: 'includeSumpTank',
        label: 'Underground Masonry Sump Tank',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 45000,
        labourAddFlatKsh: 18000,
        toggleSummaryLabel: 'Underground Sump Tank',
      },
      {
        key: 'includeBoosterPump',
        label: 'Automatic Booster Pump',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 18000,
        labourAddFlatKsh: 4000,
        toggleSummaryLabel: 'Automatic Booster Pump',
      },
      {
        key: 'includeWaterFilter',
        label: 'Whole-House Water Filter',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 14500,
        labourAddFlatKsh: 3500,
        toggleSummaryLabel: 'Whole-House Water Filter',
      },
      {
        key: 'includeTrapsChambers',
        label: 'Floor/Gully Traps & Inspection Chambers',
        kind: 'toggle',
        defaultValue: false,
        materialAddPerUnitKsh: 1450,
        labourAddPerUnitKsh: 650,
        toggleSummaryLabel: 'Traps & Inspection Chambers',
      },
    ],
    rateItems: [
      { key: 'sanitarySet', label: 'Sanitary Set', unit: 'KSh/point', defaultBaseKsh: 5000, category: 'material', weightShare: 0.45 },
      { key: 'pprPvcPiping', label: 'PPR / PVC Piping', unit: 'KSh/point', defaultBaseKsh: 3000, category: 'material', weightShare: 0.32 },
      { key: 'tankSolarProvision', label: 'Tank / Solar Provision', unit: 'KSh', defaultBaseKsh: 39500, category: 'material', weightShare: 0.23 },
      { key: 'plumberLabour', label: 'Plumber Labour', unit: 'KSh/point', defaultBaseKsh: 3000, category: 'labour', weightShare: 1.0 },
    ],
  },

  form12: {
    tradeId: 'form12',
    materialShare: 0.68,
    fields: [
      {
        key: 'wiringConduit',
        label: 'Wiring & Conduit',
        kind: 'select',
        defaultValue: 'concealed-pvc',
        options: [
          { id: 'concealed-pvc', label: 'Concealed PVC Conduit + EA/Coast Copper', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'surface-trunking', label: 'Surface PVC Trunking', materialMultiplier: 0.86, labourMultiplier: 0.85 },
          { id: 'armoured-swa', label: 'Armoured SWA Underground Cable', materialMultiplier: 1.34, labourMultiplier: 1.18 },
        ],
      },
      {
        key: 'supplyDistribution',
        label: 'Supply & Distribution',
        kind: 'select',
        defaultValue: 'single-phase',
        options: [
          { id: 'single-phase', label: 'Single-Phase KPLC + MCBs + SPD', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'three-phase', label: 'Three-Phase + Auto Phase Selector', materialMultiplier: 1.28, labourMultiplier: 1.22 },
          { id: 'gen-changeover', label: 'Manual / Auto Generator Changeover', materialMultiplier: 1.22, labourMultiplier: 1.15 },
          { id: 'prepaid-meter', label: 'Pre-Paid KPLC Meter Box', materialMultiplier: 1.06, labourMultiplier: 1.04 },
        ],
      },
      {
        key: 'backupSolar',
        label: 'Backup & Solar Readiness',
        kind: 'select',
        defaultValue: 'grid-only',
        options: [
          { id: 'grid-only', label: 'Grid Only', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'hybrid-inverter', label: 'Hybrid Inverter + Lithium Sub-DB Split', materialMultiplier: 1.32, labourMultiplier: 1.2 },
          { id: 'off-grid-solar', label: 'Full Off-Grid Solar Wiring', materialMultiplier: 1.48, labourMultiplier: 1.28 },
        ],
      },
      {
        key: 'switchesLighting',
        label: 'Switches & Lighting',
        kind: 'select',
        defaultValue: 'standard-white',
        options: [
          { id: 'standard-white', label: 'Standard White Switches/Sockets', materialMultiplier: 1.0, labourMultiplier: 1.0 },
          { id: 'glass-smart-wifi', label: 'Glass / Metallic / Smart Wi-Fi Switches', materialMultiplier: 1.34, labourMultiplier: 1.12 },
          { id: 'led-cove', label: 'LED Downlights & Cove Strips', materialMultiplier: 1.24, labourMultiplier: 1.15 },
          { id: 'chandeliers-sconces', label: 'Chandeliers / Wall Sconces', materialMultiplier: 1.38, labourMultiplier: 1.18 },
          { id: 'outdoor-floodlights', label: 'Outdoor Floodlights & Motion Sensors', materialMultiplier: 1.18, labourMultiplier: 1.1 },
        ],
      },
      {
        key: 'includeEarthLightning',
        label: 'Copper Earth Rod + Lightning Arrestor',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 14500,
        labourAddFlatKsh: 4500,
        toggleSummaryLabel: 'Copper Earth Rod & Arrestor',
      },
      {
        key: 'includeCookerIsolators',
        label: '45A Cooker Unit & Shower Isolators',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 6500,
        labourAddFlatKsh: 2400,
        toggleSummaryLabel: '45A Cooker & Shower Isolators',
      },
      {
        key: 'includeCctv',
        label: 'CCTV Camera Cabling',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 9500,
        labourAddFlatKsh: 4500,
        toggleSummaryLabel: 'CCTV Camera Cabling',
      },
      {
        key: 'includeFenceGateMotor',
        label: 'Electric Fence / Gate Motor Power',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 11000,
        labourAddFlatKsh: 4000,
        toggleSummaryLabel: 'Electric Fence & Gate Power',
      },
      {
        key: 'includeFibreLanTv',
        label: 'Fibre / LAN / TV Coax Conduit',
        kind: 'toggle',
        defaultValue: false,
        materialAddFlatKsh: 7500,
        labourAddFlatKsh: 3500,
        toggleSummaryLabel: 'Fibre / LAN / TV Conduit',
      },
    ],
    rateItems: [
      { key: 'wiringConduitRate', label: 'Wiring & Conduit', unit: 'KSh/point', defaultBaseKsh: 1050, category: 'material', weightShare: 0.45 },
      { key: 'switchesFixturesRate', label: 'Switches & Fixtures', unit: 'KSh/point', defaultBaseKsh: 710, category: 'material', weightShare: 0.35 },
      { key: 'dbBackupSetup', label: 'DB / Backup Setup', unit: 'KSh', defaultBaseKsh: 18500, category: 'material', weightShare: 0.2 },
      { key: 'electricianLabour', label: 'Electrician Labour', unit: 'KSh/point', defaultBaseKsh: 830, category: 'labour', weightShare: 1.0 },
    ],
  },
};

export function getDefaultTradeSpecs(tradeId: string): TradeSpecsMap {
  const schema = TRADE_SPECS_CATALOG[tradeId];
  if (!schema) return {};
  const defaults: TradeSpecsMap = {};
  for (const field of schema.fields) {
    defaults[field.key] = field.defaultValue;
  }
  return defaults;
}

export function resolveTradeSpecs(
  tradeId: string,
  overrides?: TradeSpecsMap
): TradeSpecsMap {
  const defaults = getDefaultTradeSpecs(tradeId);
  if (!overrides) return defaults;
  return { ...defaults, ...overrides };
}

export interface TradeUnifiedRateRow {
  id: string;
  category: 'material' | 'labour';
  name: string;
  unit: string;
  defaultValue: number;
  value: number;
  isCustom: boolean;
  weightShare: number;
}

export function getTradeEditableRateRows(
  tradeId: string,
  countyMultiplier: number,
  specs?: TradeSpecsMap,
  liveRates: LiveRatesMap | null = null
): TradeUnifiedRateRow[] {
  const catalogRows = FORM_LIVE_RATES[tradeId] || [];
  if (catalogRows.length === 0) return [];

  const materialRows = catalogRows.filter((r) => r.category === 'material');
  const labourRows = catalogRows.filter((r) => r.category === 'labour');
  const materialWeight = materialRows.length > 0 ? 1 / materialRows.length : 0;
  const labourWeight = labourRows.length > 0 ? 1 / labourRows.length : 0;

  return catalogRows.map((item) => {
    const liveAvg = getLiveCatalogItemAverage(tradeId, item.id, item.average, liveRates);
    const defaultValue = Math.max(1, Math.round(liveAvg * countyMultiplier));
    const raw = specs?.[rateKeyFor(item.id)];
    let value = defaultValue;
    let isCustom = false;
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
      const rounded = Math.max(1, Math.round(raw));
      if (rounded !== defaultValue) {
        value = rounded;
        isCustom = true;
      }
    }
    return {
      id: item.id,
      category: item.category,
      name: item.name,
      unit: item.unit,
      defaultValue,
      value,
      isCustom,
      weightShare: item.category === 'material' ? materialWeight : labourWeight,
    };
  });
}

export function getDefaultBenchmarkRateValue(
  item: TradeRateBenchmarkItem,
  countyMultiplier: number
): number {
  if (item.isPercentage) return item.defaultBaseKsh;
  return Math.max(1, Math.round(item.defaultBaseKsh * countyMultiplier));
}

export function getEffectiveTradeRateValue(
  item: TradeRateBenchmarkItem,
  countyMultiplier: number,
  specs?: TradeSpecsMap
): { value: number; isCustom: boolean; defaultValue: number } {
  const defaultValue = getDefaultBenchmarkRateValue(item, countyMultiplier);
  const raw = specs?.[rateKeyFor(item.key)];
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    const rounded = item.isPercentage
      ? Math.max(5, Math.min(85, Math.round(raw)))
      : Math.max(1, Math.round(raw));
    if (rounded !== defaultValue) {
      return { value: rounded, isCustom: true, defaultValue };
    }
  }
  return { value: defaultValue, isCustom: false, defaultValue };
}

export function hasCustomTradeRates(
  tradeId: string,
  countyMultiplier: number,
  specs?: TradeSpecsMap,
  liveRates: LiveRatesMap | null = null
): boolean {
  if (!specs) return false;
  return getTradeEditableRateRows(tradeId, countyMultiplier, specs, liveRates).some(
    (r) => r.isCustom
  );
}

export function stripCustomTradeRates(specs?: TradeSpecsMap): TradeSpecsMap {
  if (!specs) return {};
  const cleaned: TradeSpecsMap = {};
  for (const [k, v] of Object.entries(specs)) {
    if (!k.startsWith(RATE_KEY_PREFIX)) {
      cleaned[k] = v;
    }
  }
  return cleaned;
}

export function getActiveTradeSpecLabels(
  tradeId: string,
  overrides?: TradeSpecsMap,
  countyMultiplier = 1,
  liveRates: LiveRatesMap | null = null
): string[] {
  const schema = TRADE_SPECS_CATALOG[tradeId];
  if (!schema) return [];
  const resolved = resolveTradeSpecs(tradeId, overrides);
  const labels: string[] = [];

  for (const field of schema.fields) {
    const val = resolved[field.key];
    if (field.kind === 'select' && field.options) {
      if (val !== field.defaultValue) {
        const opt = field.options.find((o) => o.id === val);
        if (opt) {
          labels.push(`${field.label}: ${opt.label}`);
        }
      }
    } else if (field.kind === 'toggle' && val === true) {
      labels.push(field.toggleSummaryLabel || field.label);
    }
  }

  for (const row of getTradeEditableRateRows(tradeId, countyMultiplier, overrides, liveRates)) {
    if (row.isCustom) {
      labels.push(
        `Custom ${row.name}: KSh ${row.value.toLocaleString('en-KE')} (${row.unit})`
      );
    }
  }

  return labels;
}

export function computeTradeCostWithSpecs(params: {
  tradeId: string;
  qty: number;
  baseRate: number;
  countyMultiplier: number;
  specs?: TradeSpecsMap;
  liveRates?: LiveRatesMap | null;
}): {
  materialsKsh: number;
  labourKsh: number;
  grandTotalKsh: number;
  appliedSpecLabels: string[];
} {
  const { tradeId, qty, baseRate, countyMultiplier, specs, liveRates = null } = params;
  const schema = TRADE_SPECS_CATALOG[tradeId];
  const materialShare = schema?.materialShare ?? 0.68;

  const baseTotal = qty * baseRate * countyMultiplier;
  let materialMult = 1;
  let labourMult = 1;
  let materialAdd = 0;
  let labourAdd = 0;

  if (schema) {
    const resolved = resolveTradeSpecs(tradeId, specs);
    for (const field of schema.fields) {
      const val = resolved[field.key];
      if (field.kind === 'select' && field.options) {
        const opt = field.options.find((o) => o.id === val) || field.options[0];
        if (opt) {
          materialMult *= opt.materialMultiplier;
          labourMult *= opt.labourMultiplier;
        }
      } else if (field.kind === 'toggle' && val === true) {
        if (field.materialMultiplier) {
          materialMult *= field.materialMultiplier;
        }
        if (field.labourMultiplier) {
          labourMult *= field.labourMultiplier;
        }
        if (field.materialAddPerUnitKsh) {
          materialAdd += field.materialAddPerUnitKsh * qty * countyMultiplier;
        }
        if (field.labourAddPerUnitKsh) {
          labourAdd += field.labourAddPerUnitKsh * qty * countyMultiplier;
        }
        if (field.materialAddFlatKsh) {
          materialAdd += field.materialAddFlatKsh * countyMultiplier;
        }
        if (field.labourAddFlatKsh) {
          labourAdd += field.labourAddFlatKsh * countyMultiplier;
        }
      }
    }
  }

  let matRateDelta = 0;
  let labRateDelta = 0;
  for (const row of getTradeEditableRateRows(tradeId, countyMultiplier, specs, liveRates)) {
    if (row.isCustom) {
      const ratioDelta = row.value / row.defaultValue - 1;
      if (row.category === 'material') {
        matRateDelta += row.weightShare * ratioDelta;
      } else {
        labRateDelta += row.weightShare * ratioDelta;
      }
    }
  }
  materialMult *= Math.max(0.2, 1 + matRateDelta);
  labourMult *= Math.max(0.2, 1 + labRateDelta);

  const baseMaterials = baseTotal * materialShare;
  const baseLabour = baseTotal * (1 - materialShare);

  const materialsKsh = Math.round(baseMaterials * materialMult + materialAdd);
  const labourKsh = Math.round(baseLabour * labourMult + labourAdd);
  const grandTotalKsh = materialsKsh + labourKsh;

  return {
    materialsKsh,
    labourKsh,
    grandTotalKsh,
    appliedSpecLabels: getActiveTradeSpecLabels(tradeId, specs, countyMultiplier, liveRates),
  };
}
