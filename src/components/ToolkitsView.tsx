import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderKanban,
  Mail,
  Sparkles,
  X,
} from 'lucide-react';
import { fmtKsh, PRODUCTS, type ProductId } from '../data/kenyaCatalog';
import type { QuoteWhatsAppSummary } from '../lib/whatsappShare';
import { WhatsAppQuoteActions } from './WhatsAppQuoteActions';

interface ToolkitsViewProps {
  userEmail?: string | null;
  bundleActive: boolean;
  hasSingleQuoteAccess: boolean;
  hasTrackerAccess: boolean;
  hasCalculatorAccess: boolean;
  sheetExporting: boolean;
  excelDownloading: string | null;
  onExportGoogleSheet: () => void;
  onOpenQuoteStudio: (opts?: { trial?: boolean }) => void;
  onOpenWorkspace: () => void;
  onSeeTabs: (kit: 'tracker' | 'calculator') => void;
  onDownloadQuotePdf: () => void;
  onDownloadXlsx: (kit: 'home-builder-tracker' | 'trade-material-calc') => void;
  onLaunchPaystack: (productId: ProductId, email: string) => void;
  quoteSummary?: QuoteWhatsAppSummary;
  clientPhone?: string | null;
}

export const ToolkitsView: React.FC<ToolkitsViewProps> = ({
  userEmail,
  bundleActive,
  hasSingleQuoteAccess,
  hasTrackerAccess,
  hasCalculatorAccess,
  sheetExporting,
  excelDownloading,
  onExportGoogleSheet,
  onOpenQuoteStudio,
  onOpenWorkspace,
  onSeeTabs,
  onDownloadQuotePdf,
  onDownloadXlsx,
  onLaunchPaystack,
  quoteSummary,
  clientPhone,
}) => {
  const [guestPromptProduct, setGuestPromptProduct] = useState<ProductId | null>(null);
  const [guestEmail, setGuestEmail] = useState('');
  const [guestEmailError, setGuestEmailError] = useState<string | null>(null);

  const handleTriggerPay = (productId: ProductId) => {
    const signedInEmail = (userEmail || '').trim();
    if (signedInEmail.includes('@')) {
      onLaunchPaystack(productId, signedInEmail);
      return;
    }
    setGuestEmailError(null);
    setGuestPromptProduct(productId);
  };

  const handleGuestEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestPromptProduct) return;
    const cleaned = guestEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setGuestEmailError('Enter a valid email address so we can send your receipt and download link.');
      return;
    }
    const targetProduct = guestPromptProduct;
    setGuestPromptProduct(null);
    setGuestEmailError(null);
    onLaunchPaystack(targetProduct, cleaned);
  };

  const promptProductMeta = guestPromptProduct ? PRODUCTS[guestPromptProduct] : null;

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-5 shadow-md">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1C1917] headline-balance">
            Toolkits &amp; 1-Time Builder Bundle
          </h1>
          <p className="text-sm sm:text-base text-[#44403C]">
            Unlock preliminary PDF quotes, floor-plan scans, and offline Excel trackers via
            M-Pesa or Card—no subscriptions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenWorkspace}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2 text-sm font-semibold text-[#1C1917] hover:bg-[#DFD5C3] transition whitespace-nowrap"
          >
            <FolderKanban className="h-4 w-4 text-amber-800" />
            Recover Purchase
          </button>
          <button
            type="button"
            disabled={sheetExporting}
            onClick={onExportGoogleSheet}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/12 border border-emerald-700/25 px-3.5 py-2 text-sm font-bold text-emerald-800 hover:bg-emerald-600/20 disabled:opacity-50 transition whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4" />
            {sheetExporting ? 'Exporting...' : 'Export Quote to Google Sheets →'}
          </button>
        </div>
      </div>

      {/* Top Row: 2 Side-by-Side Hero Cards Above the Fold */}
      <div className="grid gap-5 md:grid-cols-2 items-stretch">
        {/* Left Card: Single Quote PDF Download — KSh 350 */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md hover:bg-[#F7F3EB] hover:border-[#C5BBA9] transition p-6 shadow-md space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-[#57534E]">
                1st Quote Free · No Subscription
              </span>
              <button
                type="button"
                onClick={() => onOpenQuoteStudio({ trial: true })}
                className="font-bold text-amber-900 underline hover:text-amber-950 whitespace-nowrap"
              >
                Try 1 Free Quote →
              </button>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#1C1917] headline-balance">
              Single Quote PDF Download —{' '}
              <span className="text-amber-800 font-mono-nums">KSh 350</span>
            </h2>
            <ul className="space-y-2 text-sm sm:text-base text-[#44403C] font-medium list-disc pl-5">
              <li>1 clean preliminary estimate PDF adjusted for your county &amp; soil</li>
              <li>Covers Full-House Space Builder or any single trade (01–12)</li>
              <li>Includes 4-phase cashflow split &amp; instant M-Pesa/Card unlock</li>
            </ul>
          </div>

          {hasSingleQuoteAccess ? (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={onDownloadQuotePdf}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-base font-bold text-[#FAF7F2] hover:bg-emerald-800 transition min-h-[44px]"
              >
                <Download className="h-4 w-4" />
                Download Current Quote PDF ↓
              </button>
              {quoteSummary && (
                <WhatsAppQuoteActions
                  summary={quoteSummary}
                  isPaid={true}
                  clientPhone={clientPhone}
                  compact
                />
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleTriggerPay('single-quote')}
              className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-4 py-3 text-base font-bold text-[#1C1917] hover:bg-[#F59E0B] hover:text-[#1C1917] hover:border-[#F59E0B] transition min-h-[44px]"
            >
              Pay KSh 350
            </button>
          )}
        </div>

        {/* Right Card: Highlighted Best Value All-Access Builder Bundle — KSh 1,950 (1-Time) */}
        <div className="flex flex-col justify-between rounded-2xl border border-amber-700/35 bg-[#F4EFE6]/96 backdrop-blur-md hover:bg-[#F7F3EB] transition p-6 text-[#1C1917] shadow-xl space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="inline-flex items-center gap-1.5 font-bold text-amber-800">
                <Sparkles className="h-4 w-4" />
                Best Value · No Subscription
              </span>
              <span className="text-[#57534E]">Everything Included</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#1C1917] headline-balance">
              All-Access Builder Bundle —{' '}
              <span className="text-amber-800 font-mono-nums">KSh 1,950</span>{' '}
              <span className="text-base font-semibold text-[#57534E]">(1-Time)</span>
            </h2>
            <ul className="space-y-2 text-sm sm:text-base text-[#44403C] font-medium list-disc pl-5">
              <li>Unlimited Quote Studio PDFs, floor-plan scans &amp; all 12 trades</li>
              <li>
                Includes <strong className="text-[#1C1917]">both offline Excel (.xlsx)</strong>{' '}
                trackers (Budget Tracker + 6-in-1 Calculator)
              </li>
              <li>Keeps your saved builds, custom KSh rates &amp; receipts in Workspace</li>
            </ul>
          </div>

          {bundleActive ? (
            <div className="space-y-2.5">
              <div className="rounded-xl bg-emerald-600/12 border border-emerald-700/25 px-4 py-3 text-sm font-bold text-emerald-800 flex items-center justify-center gap-2 min-h-[44px]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                All-Access Bundle Active — Download Any PDF or .xlsx Anytime
              </div>
              {quoteSummary && (
                <WhatsAppQuoteActions
                  summary={quoteSummary}
                  isPaid={true}
                  clientPhone={clientPhone}
                  compact
                />
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleTriggerPay('builder-pass-30d')}
              className="w-full rounded-xl bg-[#F59E0B] px-4 py-3 text-base font-bold text-[#1C1917] hover:bg-[#D97706] transition shadow-sm min-h-[44px]"
            >
              Unlock All-Access — KSh 1,950
            </button>
          )}
        </div>
      </div>

      {/* Bottom Row: Compact Secondary Strip for Standalone Offline Excel Sheets */}
      <div className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-4 sm:p-5 shadow-md space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#1C1917]">Just need an offline Excel sheet?</h3>
          <span className="text-sm text-[#57534E]">
            Works offline in Excel, Google Sheets &amp; WPS Office
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {/* Excel Item 1: Budget & M-Pesa Tracker */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] px-4 py-3">
            <div className="min-w-0 space-y-1">
              <div className="text-base font-bold text-[#1C1917] leading-snug">
                2026 Home Builder Budget &amp; M-Pesa Tracker (.xlsx) —{' '}
                <span className="text-amber-800 font-mono-nums whitespace-nowrap">KSh 1,500</span>
              </div>
              <button
                type="button"
                onClick={() => onSeeTabs('tracker')}
                className="text-sm font-semibold text-amber-800 underline hover:text-amber-900"
              >
                See Tabs Inside →
              </button>
            </div>

            {hasTrackerAccess ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={excelDownloading === 'home-builder-tracker'}
                  onClick={() => onDownloadXlsx('home-builder-tracker')}
                  className="shrink-0 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-[#FAF7F2] hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap min-h-[40px]"
                >
                  {excelDownloading === 'home-builder-tracker' ? 'Building...' : 'Download .xlsx ↓'}
                </button>
                {quoteSummary && (
                  <WhatsAppQuoteActions
                    summary={quoteSummary}
                    isPaid={true}
                    clientPhone={clientPhone}
                    compact
                  />
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleTriggerPay('home-builder-tracker')}
                className="shrink-0 rounded-xl bg-[#F59E0B] px-4 py-2 text-sm font-bold text-[#1C1917] hover:bg-[#D97706] whitespace-nowrap min-h-[40px] transition"
              >
                Buy .xlsx
              </button>
            )}
          </div>

          {/* Excel Item 2: 6-in-1 Trade Material Calculator */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] px-4 py-3">
            <div className="min-w-0 space-y-1">
              <div className="text-base font-bold text-[#1C1917] leading-snug">
                6-in-1 Trade Material Calculator (.xlsx) —{' '}
                <span className="text-amber-800 font-mono-nums whitespace-nowrap">KSh 950</span>
              </div>
              <button
                type="button"
                onClick={() => onSeeTabs('calculator')}
                className="text-sm font-semibold text-amber-800 underline hover:text-amber-900"
              >
                See Tabs Inside →
              </button>
            </div>

            {hasCalculatorAccess ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={excelDownloading === 'trade-material-calc'}
                  onClick={() => onDownloadXlsx('trade-material-calc')}
                  className="shrink-0 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-[#FAF7F2] hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap min-h-[40px]"
                >
                  {excelDownloading === 'trade-material-calc' ? 'Building...' : 'Download .xlsx ↓'}
                </button>
                {quoteSummary && (
                  <WhatsAppQuoteActions
                    summary={quoteSummary}
                    isPaid={true}
                    clientPhone={clientPhone}
                    compact
                  />
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleTriggerPay('trade-material-calc')}
                className="shrink-0 rounded-xl bg-[#F59E0B] px-4 py-2 text-sm font-bold text-[#1C1917] hover:bg-[#D97706] whitespace-nowrap min-h-[40px] transition"
              >
                Buy .xlsx
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Quote Studio Link Strip */}
      <div className="rounded-xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-4 shadow-md text-base text-[#57534E] flex flex-wrap items-center justify-between gap-3">
        <span>Want to configure rooms or inspect all 12 trades before buying?</span>
        <button
          type="button"
          onClick={() => onOpenQuoteStudio()}
          className="font-semibold text-amber-800 hover:underline whitespace-nowrap"
        >
          Open Online Quote Studio →
        </button>
      </div>

      {/* Lightweight Guest Email Capture Modal */}
      {guestPromptProduct && promptProductMeta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guest-email-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6] p-6 text-[#1C1917] shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#D6CEC0] pb-3">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-amber-800 shrink-0" />
                <h3 id="guest-email-modal-title" className="text-lg font-bold text-[#1C1917]">
                  Where should we send your receipt &amp; download?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setGuestPromptProduct(null)}
                className="rounded-lg p-1.5 text-[#78716C] hover:bg-[#EAE2D3] hover:text-[#1C1917] shrink-0"
                aria-label="Close email prompt"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] px-3.5 py-2.5 text-sm flex items-center justify-between gap-2">
              <span className="font-semibold text-[#1C1917] truncate">
                {promptProductMeta.title}
              </span>
              <span className="font-bold text-amber-800 font-mono-nums whitespace-nowrap">
                {fmtKsh(promptProductMeta.priceKsh)}
              </span>
            </div>

            <form onSubmit={handleGuestEmailSubmit} className="space-y-3">
              <label className="block">
                <span className="block text-sm font-semibold text-[#57534E] mb-1">
                  Receipt Email (used for M-Pesa / Card receipt &amp; recovery)
                </span>
                <input
                  type="email"
                  required
                  autoFocus
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-base text-[#1C1917] placeholder-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                />
              </label>

              {guestEmailError && (
                <div className="rounded-xl border border-rose-700/25 bg-rose-600/10 px-3 py-2 text-sm text-rose-800">
                  {guestEmailError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setGuestPromptProduct(null)}
                  className="rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-sm font-semibold text-[#1C1917] hover:bg-[#DFD5C3] transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 sm:flex-none rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-[#1C1917] hover:bg-[#D97706] transition min-h-[42px]"
                >
                  Continue to Paystack ({fmtKsh(promptProductMeta.priceKsh)}) →
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
