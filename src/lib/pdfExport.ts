import { jsPDF } from 'jspdf';
import { PDF_BOQ_DISCLAIMER } from '../config/disclaimers';
import { SITE_CONFIG } from '../config/site';
import { calculate4PhaseCashflow, isFullBuildMode, type PhaseCashflowItem } from '../data/buildUpgrades';
import {
  FINISH_TIER_MAP,
  fmtKsh,
  ROOF_MAP,
  SOIL_MAP,
  type EstimateInput,
  type EstimateOutput,
} from '../data/kenyaCatalog';
import type { FundiQuoteAuditSummary } from '../data/quoteCheckerCatalog';

export interface ContractorBranding {
  companyName?: string;
  companySubtitle?: string;
  logoDataUrl?: string;
}

const QS_FOOTER_CTA =
  'Need a Stamped BOQ for Bank/County Approval or a Site Visit? Request a BORAQS-Registered QS Review in Workspace.';

function renderPdfHeader(params: {
  doc: jsPDF;
  pageWidth: number;
  headerHeight: number;
  defaultTitle: string;
  defaultSubtitle: string;
  rightTop: string;
  rightBottom: string;
  branding?: ContractorBranding;
}): void {
  const {
    doc,
    pageWidth,
    headerHeight,
    defaultTitle,
    defaultSubtitle,
    rightTop,
    rightBottom,
    branding,
  } = params;

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, headerHeight, 'F');
  doc.setFillColor(217, 119, 6);
  doc.rect(0, headerHeight - 4, pageWidth, 4, 'F');

  const customCompany = branding?.companyName?.trim();
  const customSubtitle = branding?.companySubtitle?.trim();
  const logo = branding?.logoDataUrl?.trim();

  let titleX = 40;
  if (customCompany && logo && /^data:image\/(png|jpeg);base64,/i.test(logo)) {
    try {
      const format = /^data:image\/png;base64,/i.test(logo) ? 'PNG' : 'JPEG';
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(40, 18, 46, 46, 4, 4, 'F');
      doc.addImage(logo, format, 43, 21, 40, 40, undefined, 'FAST');
      titleX = 98;
    } catch {
      titleX = 40;
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(customCompany && titleX > 40 ? 16 : 18);
  doc.text(customCompany || defaultTitle, titleX, 38, { maxWidth: pageWidth - titleX - 160 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(252, 211, 77);
  doc.text(
    customCompany ? customSubtitle || defaultSubtitle : defaultSubtitle,
    titleX,
    56,
    { maxWidth: pageWidth - titleX - 160 }
  );

  doc.setTextColor(226, 232, 240);
  doc.text(rightTop, pageWidth - 40, 38, { align: 'right' });
  doc.text(rightBottom, pageWidth - 40, 56, { align: 'right' });
}

export const downloadPreliminaryPdf = downloadTotalEstimatePdf;

export function downloadTotalEstimatePdf(params: {
  input: EstimateInput;
  estimate: EstimateOutput;
  receiptRef?: string;
  isFreeTrial?: boolean;
  customPhases?: PhaseCashflowItem[];
  appliedSwapsSummary?: string[];
  rebalancedGrandTotalKsh?: number;
  rebalancedSubstructureKsh?: number;
  rebalancedSuperstructureKsh?: number;
  rebalancedMepKsh?: number;
  rebalancedMaterialsKsh?: number;
  rebalancedLabourKsh?: number;
  branding?: ContractorBranding;
}): void {
  const {
    input,
    estimate,
    receiptRef,
    isFreeTrial,
    customPhases,
    appliedSwapsSummary,
    rebalancedGrandTotalKsh,
    rebalancedSubstructureKsh,
    rebalancedSuperstructureKsh,
    rebalancedMepKsh,
    rebalancedMaterialsKsh,
    rebalancedLabourKsh,
    branding,
  } = params;
  const fullBuild = isFullBuildMode(input.mode);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  renderPdfHeader({
    doc,
    pageWidth,
    headerHeight: 92,
    defaultTitle: SITE_CONFIG.appName,
    defaultSubtitle: 'Total Estimate Summary',
    rightTop: `Date: ${new Date().toISOString().slice(0, 10)}`,
    rightBottom: receiptRef
      ? `Receipt: ${receiptRef}`
      : isFreeTrial
      ? 'Free Trial Summary Copy'
      : 'Total Estimate Summary',
    branding,
  });

  // Cap 525 / BORAQS Watermark Notice Box
  let y = 112;
  doc.setFillColor(255, 251, 235);
  doc.setDrawColor(253, 230, 138);
  doc.roundedRect(40, y, pageWidth - 80, 34, 4, 4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(146, 64, 14);
  doc.text(PDF_BOQ_DISCLAIMER, 50, y + 20, { maxWidth: pageWidth - 100 });

  y += 52;

  // Specifications
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Project Parameters', 40, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);

  const soilLabel = SOIL_MAP[input.soilCode].label;
  const roofLabel = ROOF_MAP[input.roofType].label;
  const finishLabel = FINISH_TIER_MAP[input.finishTier].label;

  const swapParamLines =
    appliedSwapsSummary && appliedSwapsSummary.length > 0
      ? [`Applied Save/Risk Swaps: ${appliedSwapsSummary.join(' · ')}`]
      : [];

  const lines: string[] = [
    `Mode / Scope: ${estimate.tradeName}`,
    `County & Multiplier: ${estimate.county.name} (${estimate.county.multiplier.toFixed(2)}x) — ${estimate.county.note}`,
    `${estimate.isSpaceBuilder ? 'Estimated Size' : 'Estimated Quantity'}: ${estimate.areaLabel}`,
    ...(estimate.isSpaceBuilder
      ? [
          `Layout: ${input.bedrooms} Bedroom(s), ${input.bathrooms} Bathroom(s), ${input.livingSize} living/kitchen`,
          `Ground / Soil Condition: ${soilLabel}`,
          `Roof Specification: ${roofLabel}`,
          `Finish Tier: ${finishLabel}`,
          `MEP Allowance: ${input.includeMep ? 'Included (13% Plumbing & Electrical)' : 'Excluded'}`,
          ...swapParamLines,
        ]
      : [
          ...(estimate.appliedSpecLabels.length > 0
            ? [`Refined Specs: ${estimate.appliedSpecLabels.join(' · ')}`]
            : ['Refined Specs: Standard 2026 Kenya Trade Benchmarks']),
          ...swapParamLines,
        ]),
  ];

  lines.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, pageWidth - 80) as string[];
    wrapped.forEach((segment) => {
      doc.text(segment, 40, y);
      y += 14;
    });
  });

  y += 10;

  // Cost Summary Table (mode-aware)
  const boxHeight = estimate.isSpaceBuilder ? 132 : 110;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(40, y, pageWidth - 80, boxHeight, 6, 6, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('2026 Kenya Total Estimate Summary', 56, y + 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);

  const finalGrandTotal = rebalancedGrandTotalKsh ?? estimate.grandTotalKsh;
  const finalMaterials = rebalancedMaterialsKsh ?? estimate.materialsKsh;
  const finalLabour = rebalancedLabourKsh ?? estimate.labourKsh;
  const activePhases = customPhases ?? calculate4PhaseCashflow(input, estimate);
  const hasSwaps = Boolean(appliedSwapsSummary && appliedSwapsSummary.length > 0);

  if (estimate.isSpaceBuilder) {
    const basePhases = calculate4PhaseCashflow(input, estimate);
    const baseP4 = Math.max(1, basePhases[3]?.amountKsh ?? 1);
    const subDisplay =
      rebalancedSubstructureKsh ??
      (hasSwaps ? activePhases[0]?.amountKsh ?? estimate.substructureKsh : estimate.substructureKsh);
    const mepDisplay = !input.includeMep
      ? 0
      : rebalancedMepKsh ??
        (hasSwaps
          ? Math.round(
              (activePhases[3]?.amountKsh ?? 0) *
                Math.min(0.85, Math.max(0, estimate.mepKsh / baseP4))
            )
          : estimate.mepKsh);
    const superDisplay =
      rebalancedSuperstructureKsh ??
      (hasSwaps
        ? Math.max(0, finalGrandTotal - subDisplay - mepDisplay)
        : estimate.superstructureKsh);

    doc.text('Substructure (Soil & County Adjusted)', 56, y + 46);
    doc.text(fmtKsh(subDisplay), pageWidth - 56, y + 46, { align: 'right' });

    doc.text('Superstructure & Finishes', 56, y + 66);
    doc.text(fmtKsh(superDisplay), pageWidth - 56, y + 66, { align: 'right' });

    doc.text(
      input.includeMep
        ? 'Plumbing & Electrical (13% MEP)'
        : 'Plumbing & Electrical (Excluded)',
      56,
      y + 86
    );
    doc.text(
      input.includeMep ? fmtKsh(mepDisplay) : 'KSh 0 (Excluded)',
      pageWidth - 56,
      y + 86,
      { align: 'right' }
    );

    doc.setDrawColor(203, 213, 225);
    doc.line(56, y + 98, pageWidth - 56, y + 98);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(180, 83, 9);
    doc.text('ESTIMATED GRAND TOTAL', 56, y + 118);
    doc.text(fmtKsh(finalGrandTotal), pageWidth - 56, y + 118, { align: 'right' });
  } else {
    doc.text('Estimated Materials (County & Spec Adjusted)', 56, y + 46);
    doc.text(fmtKsh(finalMaterials), pageWidth - 56, y + 46, { align: 'right' });

    doc.text('Estimated Fundi Labour', 56, y + 66);
    doc.text(fmtKsh(finalLabour), pageWidth - 56, y + 66, { align: 'right' });

    doc.setDrawColor(203, 213, 225);
    doc.line(56, y + 78, pageWidth - 56, y + 78);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(180, 83, 9);
    doc.text('ESTIMATED GRAND TOTAL', 56, y + 98);
    doc.text(fmtKsh(finalGrandTotal), pageWidth - 56, y + 98, { align: 'right' });
  }

  y += boxHeight + 18;

  // 4-Phase Kenyan Build Cashflow Split (Space Builder & 07. Full House Construction)
  if (fullBuild) {
    const phaseBoxHeight = 148;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(40, y, pageWidth - 80, phaseBoxHeight, 6, 6, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('4-Phase Kenyan Build Cashflow Split', 56, y + 22);

    let py = y + 42;
    activePhases.forEach((p) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      doc.text(`${p.label} (${p.sharePct}%)`, 56, py);
      doc.text(fmtKsh(p.amountKsh), pageWidth - 56, py, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(p.scopeHint, 56, py + 11, { maxWidth: pageWidth - 190 });
      py += 26;
    });

    y += phaseBoxHeight + 18;
  }

  // Footer + Registered QS handoff CTA
  doc.setFillColor(255, 251, 235);
  doc.setDrawColor(253, 230, 138);
  doc.roundedRect(40, y, pageWidth - 80, 32, 4, 4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(146, 64, 14);
  doc.text(QS_FOOTER_CTA, 50, y + 19, { maxWidth: pageWidth - 100 });

  y += 46;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const customBrandName = branding?.companyName?.trim();
  const customBrandSub = branding?.companySubtitle?.trim();
  doc.text(
    customBrandName
      ? `${customBrandName}${customBrandSub ? ` · ${customBrandSub}` : ' · Total Estimate Summary'}`
      : `${SITE_CONFIG.appName} · ${SITE_CONFIG.supportEmail} · ${SITE_CONFIG.siteUrl}`,
    40,
    y
  );

  const filePrefix = customBrandName
    ? customBrandName.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 28) || 'Estimate'
    : 'BuildSmart';
  doc.save(`${filePrefix}-Total-Summary-${estimate.county.name}-${estimate.areaLabel.replace(/\s+/g, '')}.pdf`);
}

export function downloadDetailedExpensesPdf(params: {
  input: EstimateInput;
  estimate: EstimateOutput;
  receiptRef?: string;
  isFreeTrial?: boolean;
  appliedSwapsSummary?: string[];
  rebalancedGrandTotalKsh?: number;
  rebalancedSubstructureKsh?: number;
  rebalancedSuperstructureKsh?: number;
  rebalancedMepKsh?: number;
  rebalancedMaterialsKsh?: number;
  rebalancedLabourKsh?: number;
  branding?: ContractorBranding;
}): void {
  const {
    input,
    estimate,
    receiptRef,
    isFreeTrial,
    appliedSwapsSummary,
    rebalancedGrandTotalKsh,
    rebalancedSubstructureKsh,
    rebalancedSuperstructureKsh,
    rebalancedMepKsh,
    rebalancedMaterialsKsh,
    rebalancedLabourKsh,
    branding,
  } = params;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  renderPdfHeader({
    doc,
    pageWidth,
    headerHeight: 92,
    defaultTitle: SITE_CONFIG.appName,
    defaultSubtitle: 'Detailed Expenses BOQ & Material Ledger',
    rightTop: `Date: ${new Date().toISOString().slice(0, 10)}`,
    rightBottom: receiptRef
      ? `Receipt: ${receiptRef}`
      : isFreeTrial
      ? 'Free Trial BOQ Copy'
      : 'Detailed Expenses Ledger',
    branding,
  });

  let y = 112;
  doc.setFillColor(255, 251, 235);
  doc.setDrawColor(253, 230, 138);
  doc.roundedRect(40, y, pageWidth - 80, 34, 4, 4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(146, 64, 14);
  doc.text(PDF_BOQ_DISCLAIMER, 50, y + 20, { maxWidth: pageWidth - 100 });

  y += 52;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(`Detailed Expenses BOQ — ${estimate.tradeName}`, 40, y);
  y += 18;

  const finalGrandTotal = rebalancedGrandTotalKsh ?? estimate.grandTotalKsh;
  const finalMaterials = rebalancedMaterialsKsh ?? estimate.materialsKsh;
  const finalLabour = rebalancedLabourKsh ?? estimate.labourKsh;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Scope / Area: ${estimate.areaLabel}   |   County: ${estimate.county.name} (${estimate.county.multiplier.toFixed(2)}x)`,
    40,
    y
  );
  y += 15;
  doc.text(
    `Total Materials Allocation: ${fmtKsh(finalMaterials)}   |   Total Labour Allocation: ${fmtKsh(finalLabour)}`,
    40,
    y
  );
  if (estimate.isSpaceBuilder) {
    y += 15;
    doc.text(
      `MEP Allowance: ${
        input.includeMep
          ? 'Included (13% — 7% Plumbing · 6% Electrical)'
          : 'Excluded (KSh 0)'
      }`,
      40,
      y
    );
  }
  if (appliedSwapsSummary && appliedSwapsSummary.length > 0) {
    y += 15;
    doc.text(`Applied Swaps: ${appliedSwapsSummary.join(' · ')}`, 40, y, {
      maxWidth: pageWidth - 80,
    });
  }
  y += 22;

  // Table header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text('Expense Item / Description', 40, y);
  doc.text('Category', 280, y);
  doc.text('Estimated Cost (KES)', pageWidth - 40, y, { align: 'right' });
  y += 6;
  doc.setDrawColor(203, 213, 225);
  doc.line(40, y, pageWidth - 40, y);
  y += 14;

  const finalSub = rebalancedSubstructureKsh ?? estimate.substructureKsh;
  const finalMep = !input.includeMep
    ? 0
    : rebalancedMepKsh ?? estimate.mepKsh;
  const finalSuper =
    rebalancedSuperstructureKsh ??
    Math.max(0, finalGrandTotal - finalSub - finalMep);

  const buildSpaceBuilderRows = () => {
    const subExcav = Math.round(finalSub * 0.42);
    const subFooting = Math.max(0, finalSub - subExcav);
    const wallingAmt = Math.round(finalSuper * 0.34);
    const concreteAmt = Math.round(finalSuper * 0.25);
    const roofAmt = Math.round(finalSuper * 0.19);
    const finishesAmt = Math.max(0, finalSuper - wallingAmt - concreteAmt - roofAmt);

    const rows = [
      { name: 'Substructure Excavation & Murram Blinding', cat: 'Substructure', amt: subExcav },
      { name: 'Foundation Wall Stone & Strip Concrete', cat: 'Substructure', amt: subFooting },
      { name: 'Superstructure Walling (Machine-Cut Stones & Mortar)', cat: 'Superstructure', amt: wallingAmt },
      { name: 'Reinforced Concrete Columns, Beams & Slab', cat: 'Superstructure', amt: concreteAmt },
      { name: 'Roof Structure, Timber Trusses & Mabati / Tiles', cat: 'Roofing', amt: roofAmt },
      { name: 'Interior Finishes (Plaster, Tiling, Paint & Joinery)', cat: 'Finishes', amt: finishesAmt },
    ];

    if (input.includeMep && finalMep > 0) {
      const plumbingAmt = Math.round(finalMep * (7 / 13));
      const electricalAmt = Math.max(0, finalMep - plumbingAmt);
      rows.push(
        { name: 'Plumbing Rough-In & Sanitaryware (7% MEP)', cat: 'MEP / Plumbing', amt: plumbingAmt },
        { name: 'Electrical Conduit, DB & Wiring (6% MEP)', cat: 'MEP / Electrical', amt: electricalAmt }
      );
    }

    return rows;
  };

  const sampleRows = estimate.isSpaceBuilder
    ? buildSpaceBuilderRows()
    : [
        { name: `Primary Materials for ${estimate.tradeName}`, cat: 'Materials', amt: finalMaterials },
        { name: 'Skilled Trade Labour & Installation', cat: 'Labour', amt: finalLabour },
      ];

  sampleRows.forEach((row) => {
    if (y > pageHeight - 110) {
      doc.addPage();
      y = 50;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(row.name.slice(0, 48), 40, y, { maxWidth: 220 });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(row.cat, 280, y);
    doc.text(fmtKsh(row.amt), pageWidth - 40, y, { align: 'right' });
    y += 18;
  });

  y += 10;
  doc.setDrawColor(203, 213, 225);
  doc.line(40, y, pageWidth - 40, y);
  y += 18;

  if (y > pageHeight - 80) {
    doc.addPage();
    y = 50;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(180, 83, 9);
  doc.text('TOTAL DETAILED EXPENSES GRAND TOTAL', 40, y);
  doc.text(fmtKsh(finalGrandTotal), pageWidth - 40, y, { align: 'right' });

  y += 32;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(146, 64, 14);
  doc.text(QS_FOOTER_CTA, 40, y, { maxWidth: pageWidth - 80 });

  doc.save(`BuildSmart-Detailed-Expenses-${estimate.county.name}-${estimate.areaLabel.replace(/\s+/g, '')}.pdf`);
}

export function downloadFundiAuditPdf(params: {
  audit: FundiQuoteAuditSummary;
  receiptRef?: string;
  isFreeTrial?: boolean;
  branding?: ContractorBranding;
}): void {
  const { audit, receiptRef, isFreeTrial, branding } = params;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  renderPdfHeader({
    doc,
    pageWidth,
    headerHeight: 88,
    defaultTitle: `${SITE_CONFIG.appName} — Fundi Quote Audit`,
    defaultSubtitle: `${audit.countyName} (${audit.countyMultiplier.toFixed(2)}x) · ${audit.detectedContext}`,
    rightTop: receiptRef
      ? `Receipt: ${receiptRef}`
      : isFreeTrial
      ? 'Free Trial Audit Copy'
      : new Date().toISOString().slice(0, 10),
    rightBottom: `${audit.countyName} (${audit.countyMultiplier.toFixed(2)}x)`,
    branding,
  });

  let y = 108;
  doc.setFillColor(255, 251, 235);
  doc.setDrawColor(253, 230, 138);
  doc.roundedRect(40, y, pageWidth - 80, 34, 4, 4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(146, 64, 14);
  doc.text(
    'Preliminary Cap 525 / BORAQS benchmark comparison — not a formal Quantity Surveyor audit.',
    50,
    y + 20,
    { maxWidth: pageWidth - 100 }
  );

  y += 50;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Total Quoted: ${fmtKsh(audit.totalQuotedKsh)}   |   Potential Overcharge Flagged: ${fmtKsh(
      audit.totalOverchargeKsh
    )}`,
    40,
    y
  );

  y += 22;
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Item', 40, y);
  doc.text('Quoted Unit', 280, y, { align: 'right' });
  doc.text('2026 Benchmark', 395, y, { align: 'right' });
  doc.text('Status', 420, y);
  y += 6;
  doc.setDrawColor(203, 213, 225);
  doc.line(40, y, pageWidth - 40, y);
  y += 14;

  audit.checkedItems.forEach((item) => {
    if (y > pageHeight - 130) {
      doc.addPage();
      y = 50;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(item.itemName.slice(0, 36), 40, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`${item.quantity} x ${fmtKsh(item.quotedUnitPriceKsh)}`, 280, y, {
      align: 'right',
    });
    doc.text(
      item.benchmarkUnitPriceKsh !== null
        ? fmtKsh(item.benchmarkUnitPriceKsh)
        : 'N/A',
      395,
      y,
      { align: 'right' }
    );
    doc.text(item.status, 420, y);
    y += 16;
  });

  if (audit.missingEssentials.length > 0) {
    y += 10;
    if (y > pageHeight - 120) {
      doc.addPage();
      y = 50;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(146, 64, 14);
    doc.text('Missing Essentials Checklist', 40, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    audit.missingEssentials.forEach((m) => {
      doc.text(`• ${m}`, 48, y, { maxWidth: pageWidth - 96 });
      y += 13;
    });
  }

  y += 16;
  if (y > pageHeight - 60) {
    doc.addPage();
    y = 50;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(146, 64, 14);
  doc.text(QS_FOOTER_CTA, 40, y, { maxWidth: pageWidth - 80 });

  doc.save(`BuildSmart-Quote-Audit-${audit.countyName}.pdf`);
}
