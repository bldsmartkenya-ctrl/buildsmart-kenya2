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
  estimate: EstimateOutput
): SmartSwapSuggestion[] {
  if (!estimate.isSpaceBuilder) {
    return [];
  }

  const suggestions: SmartSwapSuggestion[] = [];

  // 1. Roof Swap: Stone-Coated or Flat Slab -> Box Profile G28 Mabati
  if (input.roofType === 'stone-coated' || input.roofType === 'flat-slab') {
    const mabatiAlt = calculateEstimate({ ...input, roofType: 'pitched-mabati' });
    const savings = Math.max(0, estimate.grandTotalKsh - mabatiAlt.grandTotalKsh);
    if (savings > 0) {
      const fromLabel =
        input.roofType === 'stone-coated' ? 'Stone-Coated Tiles' : 'Flat Concrete Slab';
      suggestions.push({
        id: 'swap-roof-mabati',
        title: `Switch ${fromLabel} to Gauge 28 Box Profile Mabati`,
        description: `Pitched G28 Mabati preserves structural durability while trimming truss load & roofing cost across ${estimate.county.name}.`,
        deltaKsh: -savings,
        impactLabel: `Save ${fmtKsh(savings)}`,
        kind: 'savings',
        applyPatch: { roofType: 'pitched-mabati' },
      });
    }
  }

  // 2. Black Cotton Soil Impact + Biodigester Tip
  if (input.soilCode === 'black-cotton') {
    const redFirmAlt = calculateEstimate({ ...input, soilCode: 'red-firm' });
    const soilImpact = Math.max(0, estimate.grandTotalKsh - redFirmAlt.grandTotalKsh);
    suggestions.push({
      id: 'risk-black-cotton',
      title: 'Black Cotton Soil Substructure & Biodigester Strategy',
      description: `Black cotton adds ${fmtKsh(soilImpact)} to foundation excavation & rebar. Use a 1m³ prefabricated biodigester (KSh 85,000) instead of a deep stone-lined septic pit to avoid ~KSh 55,000+ extra wet-ground masonry.`,
      deltaKsh: soilImpact,
      impactLabel: `+${fmtKsh(soilImpact)} soil load`,
      kind: 'risk',
    });
  } else if (input.soilCode === 'sloped-rocky') {
    const redFirmAlt = calculateEstimate({ ...input, soilCode: 'red-firm' });
    const slopeImpact = Math.max(0, estimate.grandTotalKsh - redFirmAlt.grandTotalKsh);
    suggestions.push({
      id: 'risk-sloped-rocky',
      title: 'Sloped Site Cut-and-Fill Retainer Check',
      description: `Stepped footings and retaining walls add ${fmtKsh(slopeImpact)} vs. level red soil. Confirm boundary contour levels before cutting trenches.`,
      deltaKsh: slopeImpact,
      impactLabel: `+${fmtKsh(slopeImpact)} slope load`,
      kind: 'risk',
    });
  }

  // 3. Finish Tier Optimization (Premium -> Standard, or Standard -> Economy)
  if (input.finishTier === 'premium') {
    const stdAlt = calculateEstimate({ ...input, finishTier: 'standard' });
    const savings = Math.max(0, estimate.grandTotalKsh - stdAlt.grandTotalKsh);
    if (savings > 0) {
      suggestions.push({
        id: 'swap-finish-standard',
        title: 'Switch Premium Finishes to Standard Kenyan Spec',
        description:
          'Keep the same structural shell & size while swapping imported sanitaryware/quartz counters for durable Kenyan porcelain, Silk Vinyl, and granite.',
        deltaKsh: -savings,
        impactLabel: `Save ${fmtKsh(savings)}`,
        kind: 'savings',
        applyPatch: { finishTier: 'standard' },
      });
    }
  } else if (input.finishTier === 'standard') {
    const econAlt = calculateEstimate({ ...input, finishTier: 'economy' });
    const savings = Math.max(0, estimate.grandTotalKsh - econAlt.grandTotalKsh);
    if (savings > 0) {
      suggestions.push({
        id: 'swap-finish-economy',
        title: 'Value-Engineer Finishes to Economy Spec (Same Shell)',
        description:
          'Reduce upfront cash outlay by using standard ceramic tiles, flush mahogany interior doors, and phased wardrobe joinery.',
        deltaKsh: -savings,
        impactLabel: `Save ${fmtKsh(savings)}`,
        kind: 'savings',
        applyPatch: { finishTier: 'economy' },
      });
    }
  }

  // 4. Compact Living Circulation Optimization if spacious
  if (input.livingSize === 'spacious' && suggestions.length < 3) {
    const stdRoomAlt = calculateEstimate({ ...input, livingSize: 'standard' });
    const savings = Math.max(0, estimate.grandTotalKsh - stdRoomAlt.grandTotalKsh);
    if (savings > 0) {
      suggestions.push({
        id: 'swap-living-standard',
        title: 'Trim Living & Circulation Footprint (Spacious → Standard)',
        description: `Reduces gross built area from ${estimate.sqm} m² to ${stdRoomAlt.sqm} m² without dropping any bedrooms or bathrooms.`,
        deltaKsh: -savings,
        impactLabel: `Save ${fmtKsh(savings)}`,
        kind: 'savings',
        applyPatch: { livingSize: 'standard' },
      });
    }
  }

  // 5. Maisonette vs Bungalow structural efficiency tip if needed to fill 2 cards
  if (input.houseType === 'maisonette' && suggestions.length < 3) {
    const bungAlt = calculateEstimate({ ...input, houseType: 'bungalow' });
    const savings = Math.max(0, estimate.grandTotalKsh - bungAlt.grandTotalKsh);
    if (savings > 0) {
      suggestions.push({
        id: 'swap-bungalow-footprint',
        title: 'Compare Single-Storey Bungalow (Eliminate Suspended Slab)',
        description:
          'If your plot accommodates a wider footprint, building single-storey removes suspended slab formwork, staircase steel, and upper scaffolding.',
        deltaKsh: -savings,
        impactLabel: `Save ${fmtKsh(savings)}`,
        kind: 'savings',
        applyPatch: { houseType: 'bungalow' },
      });
    }
  }

  return suggestions.slice(0, 3);
}
