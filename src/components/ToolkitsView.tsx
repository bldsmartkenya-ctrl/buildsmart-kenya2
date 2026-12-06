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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F4F4F5] headline-balance">
            Toolkits &amp; 1-Time Builder Bundle
          </h1>
          <p className="text-sm text-[#A1A1AA]">
            Unlock preliminary PDF quotes, AI floor-plan scans, and offline Excel trackers via
            M-Pesa or Card—no subscriptions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenWorkspace}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#1F222A] px-3.5 py-2 text-xs font-semibold text-[#F4F4F5] hover:bg-[#262A33] hover:border-white/[0.2] transition whitespace-nowrap"
          >
            <FolderKanban className="h-3.5 w-3.5 text-[#F59E0B]" />
            Recover Purchase
          </button>
          <button
            type="button"
            disabled={sheetExporting}
            onClick={onExportGoogleSheet}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#10B981]/[0.12] px-3.5 py-2 text-xs font-bold text-[#10B981] hover:bg-[#10B981]/[0.2] disabled:opacity-50 transition whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {sheetExporting ? 'Exporting...' : 'Export Quote to Google Sheets →'}
          </button>
        </div>
      </div>

      {/* Top Row: 2 Side-by-Side Hero Cards Above the Fold */}
      <div className="grid gap-5 md:grid-cols-2 items-stretch">
        {/* Left Card: Single Quote / AI PDF Download — KSh 350 */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#16181D] hover:bg-[#1C1F26] hover:border-white/[0.16] transition p-6 shadow-sm space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#A1A1AA]">
                1st Quote Free · No Subscription
              </span>
              <button
                type="button"
                onClick={() => onOpenQuoteStudio({ trial: true })}
                className="font-semibold text-[#F59E0B] underline hover:text-[#D97706] whitespace-nowrap"
              >
                Try 1 Free Quote →
              </button>
            </div>
            <h2 className="text-xl font-bold text-[#F4F4F5] headline-balance">
              Single Quote / AI PDF Download —{' '}
              <span className="text-[#F59E0B] font-mono-nums">KSh 350</span>
            </h2>
            <ul className="space-y-2 text-sm text-[#A1A1AA] list-disc pl-5">
              <li>1 clean preliminary estimate PDF adjusted for your county &amp; soil</li>
              <li>Covers Full-House Space Builder or any single trade (01–12)</li>
              <li>Includes 4-phase cashflow split &amp; instant M-Pesa/Card unlock</li>
            </ul>
          </div>

          {hasSingleQuoteAccess ? (
            <button
              type="button"
              onClick={onDownloadQuotePdf}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#10B981]/[0.15] px-4 py-3 text-sm font-bold text-[#10B981] hover:bg-[#10B981]/[0.24] transition min-h-[44px]"
            >
              <Download className="h-4 w-4" />
              Download Current Quote PDF ↓
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleTriggerPay('single-quote')}
              className="w-full rounded-xl border border-white/[0.12] bg-[#1F222A] px-4 py-3 text-sm font-bold text-[#F4F4F5] hover:bg-[#F59E0B] hover:text-[#0E0F12] hover:border-[#F59E0B] transition min-h-[44px]"
            >
              Pay KSh 350
            </button>
          )}
        </div>

        {/* Right Card: Highlighted Best Value All-Access Builder Bundle — KSh 1,950 (1-Time) */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.14] bg-[#16181D] hover:bg-[#1C1F26] hover:border-white/[0.2] transition p-6 text-[#F4F4F5] shadow-xl space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#F59E0B]">
                <Sparkles className="h-3.5 w-3.5" />
                Best Value · No Subscription
              </span>
              <span className="text-[#A1A1AA]">Everything Included</span>
            </div>
            <h2 className="text-xl font-bold text-[#F4F4F5] headline-balance">
              All-Access Builder Bundle —{' '}
              <span className="text-[#F59E0B] font-mono-nums">KSh 1,950</span>{' '}
              <span className="text-sm font-semibold text-[#A1A1AA]">(1-Time)</span>
            </h2>
            <ul className="space-y-2 text-sm text-[#A1A1AA] list-disc pl-5">
              <li>Unlimited Quote Studio PDFs, AI floor-plan scans &amp; all 12 trades</li>
              <li>
                Includes <strong className="text-[#F4F4F5]">both offline Excel (.xlsx)</strong>{' '}
                trackers (Budget Tracker + 6-in-1 Calculator)
              </li>
              <li>Keeps your saved builds, custom KSh rates &amp; receipts in Workspace</li>
            </ul>
          </div>

          {bundleActive ? (
            <div className="rounded-xl bg-[#10B981]/[0.12] px-4 py-3 text-xs font-bold text-[#10B981] flex items-center justify-center gap-2 min-h-[44px]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              All-Access Bundle Active — Download Any PDF or .xlsx Anytime
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleTriggerPay('builder-pass-30d')}
              className="w-full rounded-xl bg-[#F59E0B] px-4 py-3 text-sm font-bold text-[#0E0F12] hover:bg-[#D97706] transition shadow-sm min-h-[44px]"
            >
              Unlock All-Access — KSh 1,950
            </button>
          )}
        </div>
      </div>

      {/* Bottom Row: Compact Secondary Strip for Standalone Offline Excel Sheets */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#16181D] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#F4F4F5]">Just need an offline Excel sheet?</h3>
          <span className="text-xs text-[#A1A1AA]">
            Works offline in Excel, Google Sheets &amp; WPS Office
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {/* Excel Item 1: Budget & M-Pesa Tracker */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0B0C0F] px-4 py-3">
            <div className="min-w-0 space-y-1">
              <div className="text-sm font-bold text-[#F4F4F5] leading-snug">
                2026 Home Builder Budget &amp; M-Pesa Tracker (.xlsx) —{' '}
                <span className="text-[#F59E0B] font-mono-nums whitespace-nowrap">KSh 1,500</span>
              </div>
              <button
                type="button"
                onClick={() => onSeeTabs('tracker')}
                className="text-xs font-semibold text-[#F59E0B] underline hover:text-[#D97706]"
              >
                See Tabs Inside →
              </button>
            </div>

            {hasTrackerAccess ? (
              <button
                type="button"
                disabled={excelDownloading === 'home-builder-tracker'}
                onClick={() => onDownloadXlsx('home-builder-tracker')}
                className="shrink-0 rounded-xl bg-[#10B981]/[0.15] px-4 py-2 text-xs font-bold text-[#10B981] hover:bg-[#10B981]/[0.24] disabled:opacity-60 whitespace-nowrap min-h-[40px]"
              >
                {excelDownloading === 'home-builder-tracker' ? 'Building...' : 'Download .xlsx ↓'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleTriggerPay('home-builder-tracker')}
                className="shrink-0 rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#0E0F12] hover:bg-[#D97706] whitespace-nowrap min-h-[40px] transition"
              >
                Buy .xlsx
              </button>
            )}
          </div>

          {/* Excel Item 2: 6-in-1 Trade Material Calculator */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0B0C0F] px-4 py-3">
            <div className="min-w-0 space-y-1">
              <div className="text-sm font-bold text-[#F4F4F5] leading-snug">
                6-in-1 Trade Material Calculator (.xlsx) —{' '}
                <span className="text-[#F59E0B] font-mono-nums whitespace-nowrap">KSh 950</span>
              </div>
              <button
                type="button"
                onClick={() => onSeeTabs('calculator')}
                className="text-xs font-semibold text-[#F59E0B] underline hover:text-[#D97706]"
              >
                See Tabs Inside →
              </button>
            </div>

            {hasCalculatorAccess ? (
              <button
                type="button"
                disabled={excelDownloading === 'trade-material-calc'}
                onClick={() => onDownloadXlsx('trade-material-calc')}
                className="shrink-0 rounded-xl bg-[#10B981]/[0.15] px-4 py-2 text-xs font-bold text-[#10B981] hover:bg-[#10B981]/[0.24] disabled:opacity-60 whitespace-nowrap min-h-[40px]"
              >
                {excelDownloading === 'trade-material-calc' ? 'Building...' : 'Download .xlsx ↓'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleTriggerPay('trade-material-calc')}
                className="shrink-0 rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#0E0F12] hover:bg-[#D97706] whitespace-nowrap min-h-[40px] transition"
              >
                Buy .xlsx
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Quote Studio Link Strip */}
      <div className="rounded-xl border border-white/[0.08] bg-[#16181D] p-4 text-sm text-[#A1A1AA] flex flex-wrap items-center justify-between gap-3">
        <span>Want to configure rooms or inspect all 12 trades before buying?</span>
        <button
          type="button"
          onClick={() => onOpenQuoteStudio()}
          className="font-semibold text-[#F59E0B] hover:underline whitespace-nowrap"
        >
          Open Online Quote Studio →
        </button>
      </div>

      {/* Lightweight Guest Email Capture Modal */}
      {guestPromptProduct && promptProductMeta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E0F12]/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guest-email-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#16181D] p-6 text-[#F4F4F5] shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#F59E0B] shrink-0" />
                <h3 id="guest-email-modal-title" className="text-base font-bold text-[#F4F4F5]">
                  Where should we send your receipt &amp; download?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setGuestPromptProduct(null)}
                className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#1F222A] hover:text-[#F4F4F5] shrink-0"
                aria-label="Close email prompt"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0F] px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
              <span className="font-semibold text-[#F4F4F5] truncate">
                {promptProductMeta.title}
              </span>
              <span className="font-bold text-[#F59E0B] font-mono-nums whitespace-nowrap">
                {fmtKsh(promptProductMeta.priceKsh)}
              </span>
            </div>

            <form onSubmit={handleGuestEmailSubmit} className="space-y-3">
              <label className="block">
                <span className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                  Receipt Email (used for M-Pesa / Card receipt &amp; recovery)
                </span>
                <input
                  type="email"
                  required
                  autoFocus
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2.5 text-sm text-[#F4F4F5] placeholder-[#A1A1AA]/60 focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                />
              </label>

              {guestEmailError && (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                  {guestEmailError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setGuestPromptProduct(null)}
                  className="rounded-xl border border-white/[0.12] bg-[#1F222A] px-3.5 py-2.5 text-xs font-semibold text-[#F4F4F5] hover:bg-[#262A33] transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 sm:flex-none rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-bold text-[#0E0F12] hover:bg-[#D97706] transition min-h-[42px]"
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
