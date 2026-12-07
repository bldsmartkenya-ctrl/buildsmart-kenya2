import type { LiveRatesMap } from '../lib/appsScriptSync';
import {
  calculateEstimate,
  fmtKsh,
  FINISH_TIER_MAP,
  ROOF_STYLE_CONFIGS,
  SOIL_CONFIGS,
  type EstimateInput,
  type EstimateOutput,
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

export function calculate4PhaseCashflow(
  input: EstimateInput,
  estimate: EstimateOutput
): PhaseCashflowItem[] {
  const grandTotal = Math.max(1, estimate.grandTotalKsh);

  if (!estimate.isSpaceBuilder) {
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

  const roofConfig = ROOF_STYLE_CONFIGS[input.roofType] || ROOF_STYLE_CONFIGS['pitched-mabati'];
  const soilConfig = SOIL_CONFIGS[input.soilCode] || SOIL_CONFIGS['red-firm'];

  // Baseline from estimate.sqm, regional rate, and roof style weights
  const regionalRate = FINISH_TIER_MAP[input.finishTier].ratePerSqm * estimate.county.multiplier;
  const baselineTotal = Math.round(estimate.sqm * regionalRate * roofConfig.totalMultiplier);

  const phase1Ksh = Math.max(0, estimate.substructureKsh);
  const phase2Ksh = Math.round(baselineTotal * roofConfig.weights.phase2);
  const phase3Ksh = Math.round(baselineTotal * roofConfig.weights.phase3);
  // Ensure Phase 4 absorbs any minor rounding remainder so Phases 1-4 sum identically to grandTotal
  const phase4Ksh = Math.max(0, grandTotal - phase1Ksh - phase2Ksh - phase3Ksh);

  const phase2Scope =
    roofConfig.phase2Subtitle ||
    (input.houseType === 'maisonette'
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
      label: 'Phase 4: Finishes & MEP',
      scopeHint: input.includeMep
        ? 'Plaster, tiling, paint, cabinetry & 13% plumbing/electrical'
        : 'Plaster, screeding, tiling, painting & cabinetry',
      amountKsh: phase4Ksh,
    },
  ];

  // Dynamic percentage badges: Math.round((phaseCost / grandTotal) * 100), adjust Phase 4 by remainder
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

export function getSmartValueEngineeringSwaps(
  input: EstimateInput,
  estimate: EstimateOutput,
  basePhases?: PhaseCashflowItem[],
  liveRates?: LiveRatesMap | null
): SmartSwapSuggestion[] {
  if (!estimate.isSpaceBuilder) {
    return [];
  }

  const phases = basePhases || calculate4PhaseCashflow(input, estimate);
  const phase1Cost = phases[0]?.amountKsh || estimate.substructureKsh;
  const phase4Cost = phases[3]?.amountKsh || estimate.mepKsh;

  const suggestions: SmartSwapSuggestion[] = [];

  // Swap A — "Value-Engineer Finishes to Economy Spec (Same Shell)" (Show when Standard or Premium)
  if (input.finishTier === 'standard' || input.finishTier === 'premium') {
    const rawSavings = Math.round((phase4Cost * 0.35) / 500) * 500;
    const savings = Math.max(10000, Math.min(Math.round(phase4Cost * 0.45), rawSavings));
    suggestions.push({
      id: 'swap-a-economy-finishes',
      title: 'Value-Engineer Finishes to Economy Spec (Same Shell)',
      description:
        'Swap imported tiles, luxury sanitaryware & custom wardrobes for durable Kenyan ceramic tiles, flush doors & standard MEP without shrinking built area.',
      deltaKsh: -savings,
      impactLabel: `Save ${fmtKsh(savings)}`,
      kind: 'savings',
    });
  }

  // Swap B — "Switch Roof to Pitched 28G Mabati (1.00×)" (Show when non-pitched roof)
  if (input.roofType !== 'pitched-mabati') {
    const mabatiEst = calculateEstimate({ ...input, roofType: 'pitched-mabati' }, liveRates);
    const savings = Math.max(0, estimate.grandTotalKsh - mabatiEst.grandTotalKsh);
    if (savings > 0) {
      const fromRoof =
        input.roofType === 'flat-slab'
          ? 'Flat Concrete Slab'
          : input.roofType === 'stone-coated'
          ? 'Stone-Coated Tiles'
          : 'Hidden / Parapet Roof';
      suggestions.push({
        id: 'swap-b-roof-mabati',
        title: `Switch Roof from ${fromRoof} to Pitched 28G Mabati (1.00×)`,
        description:
          'Pitched Gauge 28 Box Profile mabati eliminates heavy concrete slab dead-loads and specialized tile battens, drastically reducing timber and structural steel costs.',
        deltaKsh: -savings,
        impactLabel: `Save ${fmtKsh(savings)}`,
        kind: 'savings',
      });
    }
  }

  // Swap C — "Defer Non-Essential External & Joinery Works" (Always available cashflow option)
  const deferSavings = Math.max(10000, Math.round((phase4Cost * 0.20) / 500) * 500);
  suggestions.push({
    id: 'swap-c-defer-joinery',
    title: 'Defer Non-Essential External & Joinery Works',
    description:
      'Move in sooner by postponing bedroom wardrobes, decorative pergolas, paving blocks, and perimeter gate until after practical handover.',
    deltaKsh: -deferSavings,
    impactLabel: `Save ${fmtKsh(deferSavings)}`,
    kind: 'savings',
  });

  // Risk Swap D — "Reinforced Raft / Pad Foundation Upgrade" (Show on black cotton soil)
  const isBlackCotton =
    input.soilCode === 'black-cotton' ||
    input.soilCode === 'shallow-black-cotton' ||
    input.soilCode === 'deep-black-cotton';
  if (isBlackCotton) {
    const addedCost = Math.max(15000, Math.round((phase1Cost * 0.18) / 500) * 500);
    suggestions.push({
      id: 'risk-d-raft-foundation',
      title: 'Reinforced Raft / Pad Foundation Upgrade',
      description:
        'Expansive black cotton soils heave during rains. Adding high-tensile Y12/Y16 rebar reinforcement and a rigid ground beam raft eliminates foundation settlement cracks.',
      deltaKsh: addedCost,
      impactLabel: `Protect Shell (+${fmtKsh(addedCost)})`,
      kind: 'risk',
    });
  }

  return suggestions.slice(0, 4);
}

export function calculateRebalancedCashflow(params: {
  input: EstimateInput;
  estimate: EstimateOutput;
  appliedSwaps: string[];
  liveRates?: LiveRatesMap | null;
}): {
  phases: PhaseCashflowItem[];
  rebalancedGrandTotalKsh: number;
  totalSavingsKsh: number;
  appliedSwapNotes: string[];
} {
  const basePhases = calculate4PhaseCashflow(params.input, params.estimate);
  if (!params.estimate.isSpaceBuilder || params.appliedSwaps.length === 0) {
    return {
      phases: basePhases,
      rebalancedGrandTotalKsh: params.estimate.grandTotalKsh,
      totalSavingsKsh: 0,
      appliedSwapNotes: [],
    };
  }

  let p1 = basePhases[0].amountKsh;
  let p2 = basePhases[1].amountKsh;
  let p3 = basePhases[2].amountKsh;
  let p4 = basePhases[3].amountKsh;

  let p1Scope = basePhases[0].scopeHint;
  let p2Scope = basePhases[1].scopeHint;
  let p3Scope = basePhases[2].scopeHint;
  let p4Scope = basePhases[3].scopeHint;

  const appliedSwapNotes: string[] = [];

  // 1. Swap B: Roof to Pitched 28G Mabati (rebalances shell & roofing baseline)
  if (params.appliedSwaps.includes('swap-b-roof-mabati') && params.input.roofType !== 'pitched-mabati') {
    const mabatiEst = calculateEstimate({ ...params.input, roofType: 'pitched-mabati' }, params.liveRates);
    const mabatiPhases = calculate4PhaseCashflow({ ...params.input, roofType: 'pitched-mabati' }, mabatiEst);
    const savingsB = Math.max(0, params.estimate.grandTotalKsh - mabatiEst.grandTotalKsh);
    if (savingsB > 0) {
      p1 = mabatiPhases[0].amountKsh;
      p2 = mabatiPhases[1].amountKsh;
      p3 = mabatiPhases[2].amountKsh;
      p4 = mabatiPhases[3].amountKsh;
      p2Scope = mabatiPhases[1].scopeHint;
      p3Scope = 'Roof trusses, G28 box-profile sheets, windows, external doors & grilles';
      p4Scope = mabatiPhases[3].scopeHint;
      appliedSwapNotes.push(`Pitched 28G Mabati (-${fmtKsh(savingsB)})`);
    }
  }

  // 2. Swap A: Value-Engineer Finishes to Economy Spec (-35% Phase 4)
  if (
    params.appliedSwaps.includes('swap-a-economy-finishes') &&
    (params.input.finishTier === 'standard' || params.input.finishTier === 'premium')
  ) {
    const rawSavingsA = Math.round((basePhases[3].amountKsh * 0.35) / 500) * 500;
    const savingsA = Math.max(10000, Math.min(Math.round(basePhases[3].amountKsh * 0.45), rawSavingsA));
    p4 = Math.max(0, p4 - savingsA);
    p4Scope = 'Economy ceramic tiles, flush doors, standard MEP & deferred wardrobes';
    appliedSwapNotes.push(`Economy Finishes Spec (-${fmtKsh(savingsA)})`);
  }

  // 3. Swap C: Defer Non-Essential External & Joinery Works (-20% Phase 4)
  if (params.appliedSwaps.includes('swap-c-defer-joinery')) {
    const savingsC = Math.max(10000, Math.round((basePhases[3].amountKsh * 0.20) / 500) * 500);
    p4 = Math.max(0, p4 - savingsC);
    if (!params.appliedSwaps.includes('swap-a-economy-finishes')) {
      p4Scope = `${p4Scope} (deferred built-in wardrobes & exterior joinery)`;
    }
    appliedSwapNotes.push(`Deferred Joinery (-${fmtKsh(savingsC)})`);
  }

  // 4. Risk Swap D: Reinforced Raft / Pad Foundation Upgrade (+18% Phase 1)
  const isBlackCotton =
    params.input.soilCode === 'black-cotton' ||
    params.input.soilCode === 'shallow-black-cotton' ||
    params.input.soilCode === 'deep-black-cotton';
  if (params.appliedSwaps.includes('risk-d-raft-foundation') && isBlackCotton) {
    const addedD = Math.max(15000, Math.round((basePhases[0].amountKsh * 0.18) / 500) * 500);
    p1 = p1 + addedD;
    p1Scope = 'Reinforced raft / pad foundation upgrade (anti-crack settlement barrier)';
    appliedSwapNotes.push(`Raft Foundation Upgrade (+${fmtKsh(addedD)})`);
  }

  // Round and cleanly rebalance totals so Phases 1-4 sum 100% cleanly
  p1 = Math.round(p1 / 500) * 500;
  p2 = Math.round(p2 / 500) * 500;
  p3 = Math.round(p3 / 500) * 500;
  p4 = Math.round(p4 / 500) * 500;

  const rebalancedGrandTotalKsh = Math.max(1, Math.round((p1 + p2 + p3 + p4) / 500) * 500);
  // Ensure Phase 4 absorbs any minor rounding difference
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
      label: 'Phase 4: Finishes & MEP',
      scopeHint: p4Scope,
      sharePct: p4Pct,
      amountKsh: p4,
    },
  ];

  const totalSavingsKsh = params.estimate.grandTotalKsh - rebalancedGrandTotalKsh;

  return {
    phases: rebalancedPhases,
    rebalancedGrandTotalKsh,
    totalSavingsKsh,
    appliedSwapNotes,
  };
}
