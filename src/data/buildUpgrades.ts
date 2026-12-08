import type { LiveRatesMap } from '../lib/appsScriptSync';
import {
  calculateEstimate,
  fmtKsh,
  FINISH_TIER_MAP,
  ROOF_STYLE_CONFIGS,
  SOIL_CONFIGS,
  type EstimateInput,
  type EstimateOutput,
  type RoofTypeId,
  type SoilCodeId,
} from './kenyaCatalog';

export interface PhaseCashflowItem {
  phaseNumber: 1 | 2 | 3 | 4;
  label: string;
  scopeHint: string;
  sharePct: number;
  amountKsh: number;
}

export interface SmartSwapSuggestion {
  id: string;
  title: string;
  description: string;
  deltaKsh: number; // negative = savings, positive = cost impact
  impactLabel: string;
  kind: 'savings' | 'risk';
  applyPatch?: Partial<EstimateInput>;
}

export interface RebalancedEstimateResult {
  phases: PhaseCashflowItem[];
  rebalancedGrandTotalKsh: number;
  rebalancedSubstructureKsh: number;
  rebalancedSuperstructureKsh: number;
  rebalancedMepKsh: number;
  rebalancedMaterialsKsh: number;
  rebalancedLabourKsh: number;
  totalSavingsKsh: number;
  appliedSwapNotes: string[];
}

interface SingleTradeSwapSpec {
  id: string;
  title: string;
  description: string;
  kind: 'savings' | 'risk';
  pct: number; // positive proportion of trade total (e.g. 0.24 = 24%)
  riskVerb?: string;
}

export function isFullBuildMode(mode: string): boolean {
  return mode === 'space-builder' || mode === 'ai-floorplan-scan' || mode === 'form07';
}

function getEffectiveFullBuildParams(input: EstimateInput): {
  roofType: RoofTypeId;
  soilCode: SoilCodeId;
  isEconomyFinish: boolean;
  isMaisonette: boolean;
  includeMep: boolean;
} {
  if (input.mode !== 'form07') {
    return {
      roofType: input.roofType,
      soilCode: input.soilCode,
      isEconomyFinish: input.finishTier === 'economy',
      isMaisonette: input.houseType === 'maisonette',
      includeMep: input.includeMep,
    };
  }

  const specs = input.tradeSpecs?.form07 || {};
  const roofChoice = String(specs.roofChoice || 'mabati-g28');
  const soilTerrain = String(specs.soilTerrain || 'red-flat');
  const finishTier = String(specs.finishTier || 'standard-homeowner');
  const structureType = String(specs.structureType || 'bungalow');
  const includeMep = Boolean(specs.includeMep13 ?? false);

  const roofType: RoofTypeId =
    roofChoice === 'flat-waterproof'
      ? 'flat-slab'
      : roofChoice === 'stone-coated'
      ? 'stone-coated'
      : 'pitched-mabati';

  const soilCode: SoilCodeId =
    soilTerrain === 'black-cotton'
      ? 'black-cotton'
      : soilTerrain === 'coastal-saline'
      ? 'sandy-coastal'
      : soilTerrain === 'rocky-murram' || soilTerrain === 'sloped-retaining'
      ? 'rocky-ground'
      : 'red-firm';

  return {
    roofType,
    soilCode,
    isEconomyFinish: finishTier === 'economy-rental',
    isMaisonette: structureType === 'maisonette' || structureType === 'townhouse-villa',
    includeMep,
  };
}

function isBlackCottonSoil(soilCode: SoilCodeId): boolean {
  return (
    soilCode === 'black-cotton' ||
    soilCode === 'shallow-black-cotton' ||
    soilCode === 'deep-black-cotton'
  );
}

/**
 * Computes a phase/trade-scoped adjustment rounded to the nearest KSh 500
 * and strictly capped at <= 40% of the affected phase/trade cost.
 */
function computeBoundedDelta(affectedScopeCostKsh: number, pct: number): number {
  const safeCost = Math.max(0, affectedScopeCostKsh);
  if (safeCost <= 0) return 0;
  const maxAllowedRounded = Math.floor((safeCost * 0.4) / 500) * 500;
  const rawRounded = Math.round((safeCost * pct) / 500) * 500;
  if (maxAllowedRounded >= 500) {
    return Math.min(maxAllowedRounded, Math.max(500, rawRounded));
  }
  return Math.min(Math.round(safeCost * 0.4), Math.max(0, Math.round(safeCost * pct)));
}

const SINGLE_TRADE_SWAP_CATALOG: Record<string, SingleTradeSwapSpec[]> = {
  form01: [
    {
      id: 'form01-save-28g-box',
      title: 'Use Standard 28-Gauge Box Profile Mabati (Save on Tiles)',
      description:
        'Use quality colored box-profile iron sheets on treated timber roof frames to cut material and fundi labor costs while lasting 25+ years.',
      kind: 'savings',
      pct: 0.24,
    },
    {
      id: 'form01-save-roof-pitch',
      title: 'Simple Roof Slope & Standard Overhangs',
      description:
        'Avoid complex roof designs to cut timber wastage and save money on roofing labor.',
      kind: 'savings',
      pct: 0.11,
    },
    {
      id: 'form01-risk-tanalith-flashing',
      title: 'Treat Roof Timber Against Termites & Stop Leaks',
      description:
        'Apply anti-termite treatment on timber trusses and fit proper flashing to stop roof leaks during heavy rains.',
      kind: 'risk',
      pct: 0.08,
      riskVerb: 'Protect Roof',
    },
  ],
  form02: [
    {
      id: 'form02-save-machine-cut',
      title: 'Use Standard Machine-Cut Building Stones (6x9)',
      description:
        'Use evenly sized machine-cut stones to save on mortar and make wall plastering much cheaper later.',
      kind: 'savings',
      pct: 0.14,
    },
    {
      id: 'form02-risk-black-cotton',
      title: 'Extra Foundation Support for Black Cotton Soil',
      description:
        'Dig deeper to firm ground, add hardcore fill and strong steel reinforcement to prevent future wall cracks.',
      kind: 'risk',
      pct: 0.25,
      riskVerb: 'Prevent Cracks',
    },
    {
      id: 'form02-risk-dpm-dpc',
      title: 'Add Heavy Damp-Proof Plastic & DPC Layer',
      description:
        'Stops ground moisture from rising up into your walls and peeling off paint.',
      kind: 'risk',
      pct: 0.05,
      riskVerb: 'Moisture Shield',
    },
  ],
  form03: [
    {
      id: 'form03-save-60mm-blocks',
      title: 'Use 60mm Paving Blocks for Parking & Driveway',
      description:
        'Strong 60mm blocks laid on compacted quarry dust easily handle cars and SUVs at a lower cost.',
      kind: 'savings',
      pct: 0.16,
    },
    {
      id: 'form03-save-phase-backyard',
      title: 'Pave Driveway First; Do Backyard Walkways Later',
      description:
        'Pave the main parking area now and pave side walkways after you move in.',
      kind: 'savings',
      pct: 0.28,
    },
    {
      id: 'form03-risk-kerbs-drainage',
      title: 'Add Concrete Edge Kerbs & Drainage Channels',
      description:
        'Locks paving blocks firmly in place so edges do not loosen or sink when it rains.',
      kind: 'risk',
      pct: 0.1,
      riskVerb: 'Prevent Shifting',
    },
  ],
  form04: [
    {
      id: 'form04-save-precast-biodigester',
      title: 'Install Modern Bio-Digester (vs. Big Masonry Tank)',
      description:
        'Fast 2-day installation that takes up less space and saves you from paying exhauster trucks later.',
      kind: 'savings',
      pct: 0.22,
    },
    {
      id: 'form04-save-baffle-walls',
      title: 'Use Standard Concrete Block Dividing Walls',
      description:
        'Saves construction time while keeping the tank strong and watertight.',
      kind: 'savings',
      pct: 0.12,
    },
    {
      id: 'form04-risk-vehicle-slab',
      title: 'Reinforce Top Slab for Car Parking Weight',
      description:
        'Essential if your tank is near the driveway so cars driving over it will not crack it.',
      kind: 'risk',
      pct: 0.14,
      riskVerb: 'Driveway Safe',
    },
  ],
  form05: [
    {
      id: 'form05-save-vinyl-matt',
      title: 'Use Washable Matt Paint Inside & Weatherguard Outside',
      description:
        'Keep costs down with durable, easy-to-clean paint that handles everyday family life well.',
      kind: 'savings',
      pct: 0.15,
    },
    {
      id: 'form05-save-feature-gypsum-skim',
      title: 'Smooth Plaster in Bedrooms; Gypsum Skim in Living Room',
      description:
        'Use smooth sand-cement plaster in bedrooms and corridors while giving your sitting room a neat gypsum finish.',
      kind: 'savings',
      pct: 0.18,
    },
    {
      id: 'form05-risk-alkali-primer',
      title: 'Apply Primer Undercoat Before Painting',
      description:
        'Stops fresh wall plaster from peeling or bubbling off later.',
      kind: 'risk',
      pct: 0.09,
      riskVerb: 'Stop Peeling',
    },
  ],
  form06: [
    {
      id: 'form06-save-alu-flush',
      title: 'Standard Aluminum Windows & Flush Timber Doors',
      description:
        'Keep secure steel or mahogany doors at the main entrance while using affordable timber flush doors inside.',
      kind: 'savings',
      pct: 0.24,
    },
    {
      id: 'form06-save-standard-sizes',
      title: 'Use Standard Window Sizes',
      description:
        'Avoid custom-made window sizes to eliminate extra fabrication costs and glass wastage.',
      kind: 'savings',
      pct: 0.12,
    },
    {
      id: 'form06-risk-security-glazing',
      title: 'Add Strong Burglar Grilles & Secure Window Locks',
      description:
        'Improves ground-floor security and keeps your family safe.',
      kind: 'risk',
      pct: 0.15,
      riskVerb: 'Security Upgrade',
    },
  ],
  form08: [
    {
      id: 'form08-save-local-ceramic',
      title: 'Use Quality Local Ceramic Tiles (vs. Expensive Imported)',
      description:
        'Use beautiful local ceramic tiles for bedrooms and living areas to save money without sacrificing looks.',
      kind: 'savings',
      pct: 0.26,
    },
    {
      id: 'form08-save-screed-utility',
      title: 'Plain Cement Floor Finish in Stores & Utility Areas',
      description:
        'Saves money on tiles and fundi labor in back-of-house rooms.',
      kind: 'savings',
      pct: 0.14,
    },
    {
      id: 'form08-risk-waterproof-tanking',
      title: 'Waterproof Shower Areas & Balconies',
      description:
        'Stops bathroom water from leaking through walls or downstairs ceilings.',
      kind: 'risk',
      pct: 0.08,
      riskVerb: 'Stop Leaks',
    },
  ],
  form09: [
    {
      id: 'form09-save-flat-gypsum',
      title: 'Clean Flat Gypsum Ceiling (vs. Complex Multi-Level Designs)',
      description:
        'Simple flat ceilings are faster to install, use less metal framework, and look neat and modern.',
      kind: 'savings',
      pct: 0.28,
    },
    {
      id: 'form09-save-pvc-wet-zones',
      title: 'Use PVC Ceiling Panels in Bathrooms & Verandah',
      description:
        'Waterproof panels that never stain or get damaged by steam and moisture.',
      kind: 'savings',
      pct: 0.12,
    },
    {
      id: 'form09-risk-green-gypsum',
      title: 'Use Moisture-Resistant Ceiling Boards in Wet Areas',
      description:
        'Stops bathroom ceilings from sagging or developing mold spots.',
      kind: 'risk',
      pct: 0.1,
      riskVerb: 'Prevent Sagging',
    },
  ],
  form10: [
    {
      id: 'form10-save-melamine-granite',
      title: 'Modern MDF Cabinets with Granite Worktop',
      description:
        'Gives you a gorgeous, easy-to-clean kitchen at a much lower cost than solid mahogany wood.',
      kind: 'savings',
      pct: 0.27,
    },
    {
      id: 'form10-save-base-first',
      title: 'Install Lower Kitchen Cabinets First; Add Upper Cabinets Later',
      description:
        'Get a working kitchen ready when you move in, and add top cabinets later when cashflow allows.',
      kind: 'savings',
      pct: 0.22,
    },
    {
      id: 'form10-risk-marine-sink-hinges',
      title: 'Use Waterproof Sink Base Board & Soft-Close Hinges',
      description:
        'Stops water leaks from swelling your sink cabinet wood.',
      kind: 'risk',
      pct: 0.09,
      riskVerb: 'Waterproof Sink',
    },
  ],
  form11: [
    {
      id: 'form11-save-kebs-ppr',
      title: 'Use Certified PPR Water Pipes',
      description:
        'Reliable heat-welded pipes for hot and cold water that never leak or burst.',
      kind: 'savings',
      pct: 0.24,
    },
    {
      id: 'form11-save-back-to-back-wet',
      title: 'Place Kitchen & Bathrooms Close Together',
      description:
        'Saves money on drainage pipes and reduces water heating wait times.',
      kind: 'savings',
      pct: 0.13,
    },
    {
      id: 'form11-risk-elevated-tank-pump',
      title: 'Add Roof Water Tank & Booster Pump',
      description:
        'Ensures constant water flow in your taps even when municipal water is rationed.',
      kind: 'risk',
      pct: 0.16,
      riskVerb: 'Water Security',
    },
  ],
  form12: [
    {
      id: 'form12-save-led-battens',
      title: 'Install Quality LED Bulbs & Panel Lights',
      description:
        'Wire all rooms properly now with bright energy-saving LED lights while saving luxury chandeliers for later.',
      kind: 'savings',
      pct: 0.21,
    },
    {
      id: 'form12-save-optimize-sockets',
      title: 'Smart Placement of Sockets & Switches',
      description:
        'Puts power points exactly where you need them without wasting money on excess wiring.',
      kind: 'savings',
      pct: 0.11,
    },
  ],
};

export function calculate4PhaseCashflow(
  input: EstimateInput,
  estimate: EstimateOutput
): PhaseCashflowItem[] {
  const grandTotal = Math.max(1, estimate.grandTotalKsh);

  if (!isFullBuildMode(input.mode)) {
    return [
      {
        phaseNumber: 1,
        label: 'Phase 1: Site Prep & Materials Deposit',
        scopeHint: 'Initial material procurement & delivery to site',
        sharePct: 60,
        amountKsh: Math.round(estimate.materialsKsh * 0.85),
      },
      {
        phaseNumber: 2,
        label: 'Phase 2: Execution & Installation',
        scopeHint: 'Remaining materials & core fundi installation',
        sharePct: 25,
        amountKsh: Math.round(
          estimate.materialsKsh * 0.15 + estimate.labourKsh * 0.65
        ),
      },
      {
        phaseNumber: 3,
        label: 'Phase 3: Testing & Snag Fix',
        scopeHint: 'Quality checks, alignment & touch-ups',
        sharePct: 10,
        amountKsh: Math.round(estimate.labourKsh * 0.25),
      },
      {
        phaseNumber: 4,
        label: 'Phase 4: Practical Handover',
        scopeHint: 'Final retention release upon clean sign-off',
        sharePct: 5,
        amountKsh:
          grandTotal -
          Math.round(estimate.materialsKsh * 0.85) -
          Math.round(estimate.materialsKsh * 0.15 + estimate.labourKsh * 0.65) -
          Math.round(estimate.labourKsh * 0.25),
      },
    ];
  }

  const effective = getEffectiveFullBuildParams(input);
  const roofConfig =
    ROOF_STYLE_CONFIGS[effective.roofType] || ROOF_STYLE_CONFIGS['pitched-mabati'];
  const soilConfig = SOIL_CONFIGS[effective.soilCode] || SOIL_CONFIGS['red-firm'];

  let phase1Ksh: number;
  let phase2Ksh: number;
  let phase3Ksh: number;
  let phase4Ksh: number;

  if (estimate.isSpaceBuilder) {
    if (estimate.phaseBreakdown) {
      phase1Ksh = Math.max(0, estimate.phaseBreakdown.phase1Ksh);
      phase2Ksh = Math.max(0, estimate.phaseBreakdown.phase2Ksh);
      phase3Ksh = Math.max(0, estimate.phaseBreakdown.phase3Ksh);
      phase4Ksh = Math.max(0, grandTotal - phase1Ksh - phase2Ksh - phase3Ksh);
    } else {
      const regionalRate =
        FINISH_TIER_MAP[input.finishTier].ratePerSqm * estimate.county.multiplier;
      const baselineTotal = Math.round(
        estimate.sqm * regionalRate * roofConfig.totalMultiplier
      );
      phase1Ksh = Math.max(0, estimate.substructureKsh);
      phase2Ksh = Math.round(baselineTotal * roofConfig.weights.phase2);
      phase3Ksh = Math.round(baselineTotal * roofConfig.weights.phase3);
      phase4Ksh = Math.max(0, grandTotal - phase1Ksh - phase2Ksh - phase3Ksh);
    }
  } else {
    // 07. Full House Construction uses the unified 4-phase roof & soil weighting
    phase1Ksh = Math.round(grandTotal * roofConfig.weights.phase1);
    phase2Ksh = Math.round(grandTotal * roofConfig.weights.phase2);
    phase3Ksh = Math.round(grandTotal * roofConfig.weights.phase3);
    phase4Ksh = Math.max(0, grandTotal - phase1Ksh - phase2Ksh - phase3Ksh);
  }

  const phase2Scope =
    roofConfig.phase2Subtitle ||
    (effective.isMaisonette
      ? 'Ground & upper walling, columns, suspended slab & lintels'
      : 'Machine-cut stone walling, hoop iron & ring beam');

  const phase3Scope =
    roofConfig.phase3Subtitle ||
    'Roof trusses, sheets/tiles, windows, external doors & grilles';

  const rawItems = [
    {
      phaseNumber: 1 as const,
      label: 'Phase 1: Substructure & Foundation',
      scopeHint: soilConfig.description,
      amountKsh: phase1Ksh,
    },
    {
      phaseNumber: 2 as const,
      label: 'Phase 2: Walling, Ring Beam & Superstructure',
      scopeHint: phase2Scope,
      amountKsh: phase2Ksh,
    },
    {
      phaseNumber: 3 as const,
      label: 'Phase 3: Roofing & Openings',
      scopeHint: phase3Scope,
      amountKsh: phase3Ksh,
    },
    {
      phaseNumber: 4 as const,
      label: effective.includeMep
        ? 'Phase 4: Finishes & MEP'
        : 'Phase 4: Interior Finishes (No MEP)',
      scopeHint: effective.includeMep
        ? 'Plaster, tiling, paint, cabinetry & 13% plumbing/electrical'
        : 'Plaster, screeding, tiling, painting & cabinetry',
      amountKsh: phase4Ksh,
    },
  ];

  const p1Pct = Math.round((phase1Ksh / grandTotal) * 100);
  const p2Pct = Math.round((phase2Ksh / grandTotal) * 100);
  const p3Pct = Math.round((phase3Ksh / grandTotal) * 100);
  const p4Pct = Math.max(0, 100 - p1Pct - p2Pct - p3Pct);
  const rawPcts = [p1Pct, p2Pct, p3Pct, p4Pct];

  return rawItems.map((it, idx) => ({
    ...it,
    sharePct: rawPcts[idx],
  }));
}

function getMabatiBaselineInput(input: EstimateInput): EstimateInput {
  if (input.mode === 'form07') {
    return {
      ...input,
      tradeSpecs: {
        ...(input.tradeSpecs || {}),
        form07: {
          ...(input.tradeSpecs?.form07 || {}),
          roofChoice: 'mabati-g28',
        },
      },
    };
  }
  return {
    ...input,
    roofType: 'pitched-mabati',
  };
}

export function getSmartValueEngineeringSwaps(
  input: EstimateInput,
  estimate: EstimateOutput,
  basePhases?: PhaseCashflowItem[],
  liveRates?: LiveRatesMap | null
): SmartSwapSuggestion[] {
  // Trades 01-06 and 08-12: Trade-scoped savings & risk swaps strictly capped at <= 40% of trade cost
  if (!isFullBuildMode(input.mode)) {
    const specs = SINGLE_TRADE_SWAP_CATALOG[input.mode];
    if (!specs || specs.length === 0) return [];
    const tradeTotal = Math.max(0, estimate.grandTotalKsh);
    return specs.map((spec) => {
      const amount = computeBoundedDelta(tradeTotal, spec.pct);
      const isRisk = spec.kind === 'risk';
      return {
        id: spec.id,
        title: spec.title,
        description: spec.description,
        deltaKsh: isRisk ? amount : -amount,
        impactLabel: isRisk
          ? `${spec.riskVerb || 'Protect Build'} (+${fmtKsh(amount)})`
          : `Save ${fmtKsh(amount)}`,
        kind: spec.kind,
      };
    });
  }

  // Unified 07. Full House Construction & Space Builder / AI Floor Plan swaps
  const effective = getEffectiveFullBuildParams(input);
  const phases = basePhases || calculate4PhaseCashflow(input, estimate);
  const phase1Cost = phases[0]?.amountKsh || estimate.substructureKsh;
  const phase1To3Cost =
    (phases[0]?.amountKsh || 0) +
    (phases[1]?.amountKsh || 0) +
    (phases[2]?.amountKsh || 0);
  const phase4Cost = phases[3]?.amountKsh || estimate.mepKsh;

  const suggestions: SmartSwapSuggestion[] = [];

  // Save Swap 1 — Economy Spec: 32% of Phase 4 ONLY (when non-economy tier)
  if (!effective.isEconomyFinish) {
    const savings = computeBoundedDelta(phase4Cost, 0.32);
    if (savings > 0) {
      suggestions.push({
        id: 'swap-a-economy-finishes',
        title: 'Value-Engineer Finishes to Economy Spec (Same Shell)',
        description: effective.includeMep
          ? 'Swap imported tiles, luxury sanitaryware & custom wardrobes for durable Kenyan ceramic tiles, flush doors & standard MEP without shrinking built area.'
          : 'Swap imported tiles, luxury doors & custom wardrobes for durable Kenyan ceramic tiles & flush doors without shrinking built area.',
        deltaKsh: -savings,
        impactLabel: `Save ${fmtKsh(savings)}`,
        kind: 'savings',
      });
    }
  }

  // Save Swap 2 — Switch Roof to 28G Pitched Mabati (when Flat Slab or Stone-Coated Tiles/non-pitched selected)
  if (effective.roofType !== 'pitched-mabati') {
    const mabatiInput = getMabatiBaselineInput(input);
    const mabatiEst = calculateEstimate(mabatiInput, liveRates);
    const mabatiPhases = calculate4PhaseCashflow(mabatiInput, mabatiEst);
    const mabatiP13 =
      (mabatiPhases[0]?.amountKsh || 0) +
      (mabatiPhases[1]?.amountKsh || 0) +
      (mabatiPhases[2]?.amountKsh || 0);
    const rawP13Diff = Math.max(0, phase1To3Cost - mabatiP13);
    const maxCapP13 = Math.floor((phase1To3Cost * 0.4) / 500) * 500;
    const roundedDiff = Math.round(rawP13Diff / 500) * 500;
    const savings = Math.min(maxCapP13, roundedDiff);

    if (savings > 0) {
      suggestions.push({
        id: 'swap-b-roof-mabati',
        title: 'Switch Roof to 28G Pitched Mabati (1.00×)',
        description:
          'Pitched Gauge 28 Box Profile mabati eliminates heavy concrete slab dead-loads and specialized tile battens, drastically reducing timber and structural steel costs.',
        deltaKsh: -savings,
        impactLabel: `Save ${fmtKsh(savings)}`,
        kind: 'savings',
      });
    }
  }

  // Risk Swap 3 — Reinforced Strip/Pad Foundation Upgrade (+18% of Phase 1 when Black Cotton soil)
  if (isBlackCottonSoil(effective.soilCode)) {
    const addedCost = computeBoundedDelta(phase1Cost, 0.18);
    if (addedCost > 0) {
      suggestions.push({
        id: 'risk-d-raft-foundation',
        title: 'Add Reinforced Strip/Pad Foundation Upgrade',
        description:
          'Expansive black cotton soils heave during rains. Adding high-tensile Y12/Y16 rebar reinforcement and a rigid strip/pad ground beam stops foundation settlement cracks.',
        deltaKsh: addedCost,
        impactLabel: `Protect Shell (+${fmtKsh(addedCost)})`,
        kind: 'risk',
      });
    }
  }

  return suggestions;
}

export function calculateRebalancedCashflow(params: {
  input: EstimateInput;
  estimate: EstimateOutput;
  appliedSwaps: string[];
  liveRates?: LiveRatesMap | null;
}): RebalancedEstimateResult {
  const { input, estimate, appliedSwaps, liveRates } = params;
  const basePhases = calculate4PhaseCashflow(input, estimate);

  if (appliedSwaps.length === 0) {
    return {
      phases: basePhases,
      rebalancedGrandTotalKsh: estimate.grandTotalKsh,
      rebalancedSubstructureKsh: estimate.substructureKsh,
      rebalancedSuperstructureKsh: estimate.superstructureKsh,
      rebalancedMepKsh: estimate.mepKsh,
      rebalancedMaterialsKsh: estimate.materialsKsh,
      rebalancedLabourKsh: estimate.labourKsh,
      totalSavingsKsh: 0,
      appliedSwapNotes: [],
    };
  }

  // Single-trade modes (01-06, 08-12)
  if (!isFullBuildMode(input.mode)) {
    const tradeSwaps = getSmartValueEngineeringSwaps(input, estimate, basePhases, liveRates);
    const activeSwaps = tradeSwaps.filter((s) => appliedSwaps.includes(s.id));
    if (activeSwaps.length === 0) {
      return {
        phases: basePhases,
        rebalancedGrandTotalKsh: estimate.grandTotalKsh,
        rebalancedSubstructureKsh: estimate.substructureKsh,
        rebalancedSuperstructureKsh: estimate.superstructureKsh,
        rebalancedMepKsh: estimate.mepKsh,
        rebalancedMaterialsKsh: estimate.materialsKsh,
        rebalancedLabourKsh: estimate.labourKsh,
        totalSavingsKsh: 0,
        appliedSwapNotes: [],
      };
    }

    const totalDelta = activeSwaps.reduce((sum, s) => sum + s.deltaKsh, 0);
    const rebalancedGrandTotalKsh = Math.max(
      0,
      Math.round((estimate.grandTotalKsh + totalDelta) / 500) * 500
    );
    const baseTotalSafe = Math.max(1, estimate.grandTotalKsh);
    const matRatio = estimate.materialsKsh / baseTotalSafe;
    const rebalancedMaterialsKsh = Math.round(rebalancedGrandTotalKsh * matRatio);
    const rebalancedLabourKsh = Math.max(0, rebalancedGrandTotalKsh - rebalancedMaterialsKsh);
    const totalSavingsKsh = estimate.grandTotalKsh - rebalancedGrandTotalKsh;
    const appliedSwapNotes = activeSwaps.map(
      (s) => `${s.title} (${s.deltaKsh < 0 ? `-${fmtKsh(Math.abs(s.deltaKsh))}` : `+${fmtKsh(s.deltaKsh)}`})`
    );

    const singleAdjustedEst: EstimateOutput = {
      ...estimate,
      materialsKsh: rebalancedMaterialsKsh,
      labourKsh: rebalancedLabourKsh,
      grandTotalKsh: rebalancedGrandTotalKsh,
    };

    return {
      phases: calculate4PhaseCashflow(input, singleAdjustedEst),
      rebalancedGrandTotalKsh,
      rebalancedSubstructureKsh: rebalancedMaterialsKsh,
      rebalancedSuperstructureKsh: rebalancedLabourKsh,
      rebalancedMepKsh: 0,
      rebalancedMaterialsKsh,
      rebalancedLabourKsh,
      totalSavingsKsh,
      appliedSwapNotes,
    };
  }

  // Full build modes (Space Builder, AI Floor Plan Scan, and 07. Full House Construction)
  const effective = getEffectiveFullBuildParams(input);
  let p1 = basePhases[0].amountKsh;
  let p2 = basePhases[1].amountKsh;
  let p3 = basePhases[2].amountKsh;
  let p4 = basePhases[3].amountKsh;

  let p1Scope = basePhases[0].scopeHint;
  let p2Scope = basePhases[1].scopeHint;
  let p3Scope = basePhases[2].scopeHint;
  let p4Scope = basePhases[3].scopeHint;

  const appliedSwapNotes: string[] = [];

  // 1. Save Swap 2: Switch Roof to 28G Pitched Mabati (Phases 1-3 cash diff)
  if (appliedSwaps.includes('swap-b-roof-mabati') && effective.roofType !== 'pitched-mabati') {
    const mabatiInput = getMabatiBaselineInput(input);
    const mabatiEst = calculateEstimate(mabatiInput, liveRates);
    const mabatiPhases = calculate4PhaseCashflow(mabatiInput, mabatiEst);
    const baseP13 =
      basePhases[0].amountKsh + basePhases[1].amountKsh + basePhases[2].amountKsh;
    const mabatiP13 =
      mabatiPhases[0].amountKsh + mabatiPhases[1].amountKsh + mabatiPhases[2].amountKsh;
    const rawP13Diff = Math.max(0, baseP13 - mabatiP13);
    const maxCapP13 = Math.floor((baseP13 * 0.4) / 500) * 500;
    const savingsB = Math.min(maxCapP13, Math.round(rawP13Diff / 500) * 500);

    if (savingsB > 0) {
      const targetP13 = Math.max(0, baseP13 - savingsB);
      p1 = mabatiPhases[0].amountKsh;
      p2 = mabatiPhases[1].amountKsh;
      p3 = Math.max(0, targetP13 - p1 - p2);
      p2Scope = mabatiPhases[1].scopeHint;
      p3Scope = 'Roof trusses, G28 box-profile sheets, windows, external doors & grilles';
      appliedSwapNotes.push(`Pitched 28G Mabati (-${fmtKsh(savingsB)})`);
    }
  }

  // 2. Save Swap 1: Value-Engineer Finishes to Economy Spec (-32% Phase 4 ONLY)
  if (appliedSwaps.includes('swap-a-economy-finishes') && !effective.isEconomyFinish) {
    const savingsA = computeBoundedDelta(basePhases[3].amountKsh, 0.32);
    if (savingsA > 0) {
      p4 = Math.max(0, p4 - savingsA);
      p4Scope = effective.includeMep
        ? 'Economy Kenyan ceramic tiles, flush doors & standard MEP (same built area)'
        : 'Economy Kenyan ceramic tiles & flush doors (same built area, MEP excluded)';
      appliedSwapNotes.push(`Economy Finishes Spec (-${fmtKsh(savingsA)})`);
    }
  }

  // 3. Risk Swap 3: Add Reinforced Strip/Pad Foundation Upgrade (+18% Phase 1 ONLY)
  if (
    appliedSwaps.includes('risk-d-raft-foundation') &&
    isBlackCottonSoil(effective.soilCode)
  ) {
    const addedD = computeBoundedDelta(basePhases[0].amountKsh, 0.18);
    if (addedD > 0) {
      p1 = p1 + addedD;
      p1Scope = 'Reinforced strip/pad foundation upgrade (anti-crack settlement barrier)';
      appliedSwapNotes.push(`Strip/Pad Foundation Upgrade (+${fmtKsh(addedD)})`);
    }
  }

  p1 = Math.round(p1 / 500) * 500;
  p2 = Math.round(p2 / 500) * 500;
  p3 = Math.round(p3 / 500) * 500;
  p4 = Math.round(p4 / 500) * 500;

  const rebalancedGrandTotalKsh = Math.max(1, Math.round((p1 + p2 + p3 + p4) / 500) * 500);
  p4 = Math.max(0, rebalancedGrandTotalKsh - p1 - p2 - p3);

  const p1Pct = Math.round((p1 / rebalancedGrandTotalKsh) * 100);
  const p2Pct = Math.round((p2 / rebalancedGrandTotalKsh) * 100);
  const p3Pct = Math.round((p3 / rebalancedGrandTotalKsh) * 100);
  const p4Pct = Math.max(0, 100 - p1Pct - p2Pct - p3Pct);

  const rebalancedPhases: PhaseCashflowItem[] = [
    {
      phaseNumber: 1,
      label: 'Phase 1: Substructure & Foundation',
      scopeHint: p1Scope,
      sharePct: p1Pct,
      amountKsh: p1,
    },
    {
      phaseNumber: 2,
      label: 'Phase 2: Walling, Ring Beam & Superstructure',
      scopeHint: p2Scope,
      sharePct: p2Pct,
      amountKsh: p2,
    },
    {
      phaseNumber: 3,
      label: 'Phase 3: Roofing & Openings',
      scopeHint: p3Scope,
      sharePct: p3Pct,
      amountKsh: p3,
    },
    {
      phaseNumber: 4,
      label: effective.includeMep
        ? 'Phase 4: Finishes & MEP'
        : 'Phase 4: Interior Finishes (No MEP)',
      scopeHint: p4Scope,
      sharePct: p4Pct,
      amountKsh: p4,
    },
  ];

  const baseP4Amount = Math.max(1, basePhases[3].amountKsh);
  const rebalancedSubstructureKsh = p1;
  const rebalancedMepKsh = !effective.includeMep
    ? 0
    : estimate.isSpaceBuilder
    ? Math.round(p4 * Math.min(0.85, Math.max(0, estimate.mepKsh / baseP4Amount)))
    : Math.round(rebalancedGrandTotalKsh * (0.13 / 1.13));
  const rebalancedSuperstructureKsh = Math.max(
    0,
    rebalancedGrandTotalKsh - rebalancedSubstructureKsh - rebalancedMepKsh
  );

  const baseMatRatio =
    estimate.grandTotalKsh > 0 ? estimate.materialsKsh / estimate.grandTotalKsh : 0.66;
  const rebalancedMaterialsKsh = Math.round(rebalancedGrandTotalKsh * baseMatRatio);
  const rebalancedLabourKsh = Math.max(0, rebalancedGrandTotalKsh - rebalancedMaterialsKsh);
  const totalSavingsKsh = estimate.grandTotalKsh - rebalancedGrandTotalKsh;

  return {
    phases: rebalancedPhases,
    rebalancedGrandTotalKsh,
    rebalancedSubstructureKsh,
    rebalancedSuperstructureKsh,
    rebalancedMepKsh,
    rebalancedMaterialsKsh,
    rebalancedLabourKsh,
    totalSavingsKsh,
    appliedSwapNotes,
  };
}
