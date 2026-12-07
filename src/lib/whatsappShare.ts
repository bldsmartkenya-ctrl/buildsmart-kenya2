import { SITE_CONFIG } from '../config/site';
import { fmtKsh } from '../data/kenyaCatalog';

export interface QuoteWhatsAppSummary {
  quoteReference: string;
  projectOrTrade: string;
  countyName: string;
  finishTierLabel?: string;
  materialsTotalKsh: number;
  labourTotalKsh: number;
  grandTotalKsh: number;
  paymentStatus: 'Paid' | 'Estimate' | string;
  appliedSwapsNotes?: string[];
}

export function formatKenyanPhone254(raw?: string | null): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (/^254[17]\d{8}$/.test(digits)) return digits;
  if (/^0[17]\d{8}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^[17]\d{8}$/.test(digits)) return `254${digits}`;
  return '';
}

export function buildQuoteWhatsAppText(summary: QuoteWhatsAppSummary): string {
  const lines: string[] = [
    'BuildSmart Kenya — Construction Quote Summary:',
    '',
    `Quote Ref: ${summary.quoteReference}`,
    `Project / Trade: ${summary.projectOrTrade}`,
    `County: ${summary.countyName}`,
  ];

  if (summary.finishTierLabel && summary.finishTierLabel.trim()) {
    lines.push(`Finish Tier: ${summary.finishTierLabel.trim()}`);
  }

  lines.push(
    `Materials Total: ${fmtKsh(summary.materialsTotalKsh)}`,
    `Labour Total: ${fmtKsh(summary.labourTotalKsh)}`,
    `Grand Total: ${fmtKsh(summary.grandTotalKsh)}`,
    `Payment Status: ${summary.paymentStatus}`
  );

  if (summary.appliedSwapsNotes && summary.appliedSwapsNotes.length > 0) {
    lines.push(`Value Engineering: ${summary.appliedSwapsNotes.join(', ')}`);
  }

  lines.push('', SITE_CONFIG.siteUrl);

  return lines.join('\n');
}

export function getWhatsAppShareLinks(
  summary: QuoteWhatsAppSummary,
  clientPhone?: string | null
): {
  clientPhone254: string;
  messageText: string;
  sendToMyWhatsAppUrl: string;
  shareViaWhatsAppUrl: string;
} {
  const clientPhone254 = formatKenyanPhone254(clientPhone);
  const messageText = buildQuoteWhatsAppText(summary);
  const encoded = encodeURIComponent(messageText);

  return {
    clientPhone254,
    messageText,
    sendToMyWhatsAppUrl: clientPhone254
      ? `https://wa.me/${clientPhone254}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`,
    shareViaWhatsAppUrl: `https://wa.me/?text=${encoded}`,
  };
}
