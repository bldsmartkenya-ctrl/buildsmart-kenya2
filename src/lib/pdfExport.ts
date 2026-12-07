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

const QS_FOOTER_CTA =
  'Need a Stamped BOQ for Bank/County Approval or a Site Visit? Request a BORAQS-Registered QS Review in Workspace.';

export function downloadPreliminaryPdf(params: {
  input: EstimateInput;
  estimate: EstimateOutput;
  receiptRef?: string;
  isFreeTrial?: boolean;
  customPhases?: PhaseCashflowItem[];
  appliedSwapsSummary?: string[];
  rebalancedGrandTotalKsh?: number;
  rebalancedMaterialsKsh?: number;
  rebalancedLabourKsh?: number;
}): void {
  const {
    input,
    estimate,
    receiptRef,
    isFreeTrial,
    customPhases,
    appliedSwapsSummary,
    rebalancedGrandTotalKsh,
    rebalancedMaterialsKsh,
    rebalancedLabourKsh,
  } = params;
  const fullBuild = isFullBuildMode(input.mode);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Top Amber + Slate header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 92, 'F');
  doc.setFillColor(217, 119, 6);
  doc.rect(0, 88, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(SITE_CONFIG.appName, 40, 38);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(252, 211, 77);
  doc.text('2026 Preliminary Construction Cost Estimate', 40, 56);

  doc.setTextColor(226, 232, 240);
  doc.text(`Date: ${new Date().toISOString().slice(0, 10)}`, pageWidth - 40, 38, {
    align: 'right',
  });
  doc.text(
    receiptRef
      ? `Receipt: ${receiptRef}`
      : isFreeTrial
      ? 'Free Trial Preliminary Copy'
      : 'Preliminary Estimate',
    pageWidth - 40,
    56,
    { align: 'right' }
  );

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
  doc.text('2026 Kenya Cost Summary', 56, y + 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);

  const finalGrandTotal = rebalancedGrandTotalKsh ?? estimate.grandTotalKsh;
  const finalMaterials = rebalancedMaterialsKsh ?? estimate.materialsKsh;
  const finalLabour = rebalancedLabourKsh ?? estimate.labourKsh;
  const activePhases = customPhases ?? calculate4PhaseCashflow(input, estimate);
  const hasSwaps = Boolean(appliedSwapsSummary && appliedSwapsSummary.length > 0);

  if (estimate.isSpaceBuilder) {
    const subDisplay = hasSwaps ? activePhases[0]?.amountKsh ?? estimate.substructureKsh : estimate.substructureKsh;
    const superDisplay = hasSwaps
      ? (activePhases[1]?.amountKsh ?? 0) +
        (activePhases[2]?.amountKsh ?? 0) +
        Math.round((activePhases[3]?.amountKsh ?? 0) * 0.72)
      : estimate.superstructureKsh;
    const mepDisplay = hasSwaps
      ? Math.round((activePhases[3]?.amountKsh ?? 0) * 0.28)
      : estimate.mepKsh;

    doc.text('Substructure (Soil & County Adjusted)', 56, y + 46);
    doc.text(fmtKsh(subDisplay), pageWidth - 56, y + 46, { align: 'right' });

    doc.text('Superstructure & Finishes', 56, y + 66);
    doc.text(fmtKsh(superDisplay), pageWidth - 56, y + 66, { align: 'right' });

    doc.text('Plumbing & Electrical (13% MEP)', 56, y + 86);
    doc.text(fmtKsh(mepDisplay), pageWidth - 56, y + 86, { align: 'right' });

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
  doc.text(
    `${SITE_CONFIG.appName} · ${SITE_CONFIG.supportEmail} · ${SITE_CONFIG.siteUrl}`,
    40,
    y
  );

  doc.save(`BuildSmart-${estimate.county.name}-${estimate.areaLabel.replace(/\s+/g, '')}.pdf`);
}

export function downloadFundiAuditPdf(params: {
  audit: FundiQuoteAuditSummary;
  receiptRef?: string;
  isFreeTrial?: boolean;
}): void {
  const { audit, receiptRef, isFreeTrial } = params;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setFillColor(217, 119, 6);
  doc.rect(0, 84, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(`${SITE_CONFIG.appName} — Fundi Quote Audit`, 40, 36);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(252, 211, 77);
  doc.text(
    `${audit.countyName} (${audit.countyMultiplier.toFixed(2)}x) · ${audit.detectedContext}`,
    40,
    54
  );

  doc.setTextColor(226, 232, 240);
  doc.text(
    receiptRef
      ? `Receipt: ${receiptRef}`
      : isFreeTrial
      ? 'Free Trial Audit Copy'
      : new Date().toISOString().slice(0, 10),
    pageWidth - 40,
    36,
    { align: 'right' }
  );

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
