import { jsPDF } from 'jspdf';
import { PDF_BOQ_DISCLAIMER } from '../config/disclaimers';
import {
  FINISH_TIER_MAP,
  fmtKsh,
  ROOF_MAP,
  SOIL_MAP,
  type EstimateInput,
  type EstimateOutput,
} from '../data/kenyaCatalog';

export function downloadPreliminaryPdf(params: {
  input: EstimateInput;
  estimate: EstimateOutput;
  receiptRef?: string;
  isFreeTrial?: boolean;
}): void {
  const { input, estimate, receiptRef, isFreeTrial } = params;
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
  doc.text('BuildSmart Kenya', 40, 38);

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
  let y = 114;
  doc.setFillColor(255, 251, 235);
  doc.setDrawColor(253, 230, 138);
  doc.roundedRect(40, y, pageWidth - 80, 36, 4, 4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(146, 64, 14);
  doc.text(PDF_BOQ_DISCLAIMER, 50, y + 21, { maxWidth: pageWidth - 100 });

  y += 58;

  // Specifications
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Project Parameters', 40, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);

  const soilLabel = SOIL_MAP[input.soilCode].label;
  const roofLabel = ROOF_MAP[input.roofType].label;
  const finishLabel = FINISH_TIER_MAP[input.finishTier].label;

  const lines = [
    `Mode / Scope: ${estimate.tradeName}`,
    `County & Multiplier: ${estimate.county.name} (${estimate.county.multiplier.toFixed(2)}x) — ${estimate.county.note}`,
    `Estimated Size: ${estimate.areaLabel}`,
    ...(estimate.isSpaceBuilder
      ? [
          `Layout: ${input.bedrooms} Bedroom(s), ${input.bathrooms} Bathroom(s), ${input.livingSize} living/kitchen`,
          `Ground / Soil Condition: ${soilLabel}`,
          `Roof Specification: ${roofLabel}`,
          `Finish Tier: ${finishLabel}`,
          `MEP Allowance: ${input.includeMep ? 'Included (13% Plumbing & Electrical)' : 'Excluded'}`,
        ]
      : []),
  ];

  lines.forEach((line) => {
    doc.text(line, 40, y);
    y += 16;
  });

  y += 16;

  // Cost Summary Table
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(40, y, pageWidth - 80, 138, 6, 6, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('2026 Kenya Cost Summary', 56, y + 24);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Substructure (Soil & County Adjusted)', 56, y + 50);
  doc.text(fmtKsh(estimate.substructureKsh), pageWidth - 56, y + 50, { align: 'right' });

  doc.text('Superstructure & Finishes', 56, y + 72);
  doc.text(fmtKsh(estimate.superstructureKsh), pageWidth - 56, y + 72, { align: 'right' });

  doc.text('Plumbing & Electrical (13% MEP)', 56, y + 94);
  doc.text(fmtKsh(estimate.mepKsh), pageWidth - 56, y + 94, { align: 'right' });

  doc.setDrawColor(203, 213, 225);
  doc.line(56, y + 106, pageWidth - 56, y + 106);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(180, 83, 9);
  doc.text('ESTIMATED GRAND TOTAL', 56, y + 125);
  doc.text(fmtKsh(estimate.grandTotalKsh), pageWidth - 56, y + 125, { align: 'right' });

  y += 168;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'BuildSmart Kenya · bldsmartkenya@gmail.com · 47 Counties Benchmark Rates',
    40,
    y
  );

  doc.save(`BuildSmart-${estimate.county.name}-${estimate.areaLabel.replace(/\s+/g, '')}.pdf`);
}
