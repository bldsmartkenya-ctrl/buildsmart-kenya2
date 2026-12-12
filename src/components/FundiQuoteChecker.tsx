import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  FileUp,
  Loader2,
  ShieldAlert,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { COUNTIES, fmtKsh, type CountyInfo } from '../data/kenyaCatalog';
import {
  compareFundiQuoteToBenchmarks,
  type FundiQuoteApiResponse,
  type FundiQuoteAuditSummary,
  type QuoteAuditStatus,
} from '../data/quoteCheckerCatalog';
import { useOnlineStatus } from '../lib/pwa';
import type { QuoteWhatsAppSummary } from '../lib/whatsappShare';
import { WhatsAppQuoteActions } from './WhatsAppQuoteActions';

interface FundiQuoteCheckerProps {
  county: CountyInfo;
  onCountyChange: (countyCode: string) => void;
  auditSummary: FundiQuoteAuditSummary | null;
  onAuditComplete: (raw: FundiQuoteApiResponse | null) => void;
  rawAuditResponse: FundiQuoteApiResponse | null;
  onExportAuditPdf: () => void;
  onExportAuditSheets: () => void;
  sheetExporting: boolean;
  isPaidExport?: boolean;
  clientPhone?: string | null;
  onRequirePayment?: () => void;
}

const SAMPLE_WHATSAPP_QUOTE = `180 bags cement @ 920
40 bars D12 @ 1550
30 bars D10 @ 1080
12 tonnes river sand @ 2450
650 machine-cut stones @ 55
Fundi labour 480k`;

function statusBadgeTextClass(status: QuoteAuditStatus): string {
  switch (status) {
    case 'High / Overpriced':
      return 'text-rose-800 bg-rose-600/10 border border-rose-700/25';
    case 'Below Market / Check Quality':
      return 'text-amber-900 bg-amber-500/15 border border-amber-700/25';
    case 'Fair':
      return 'text-emerald-800 bg-emerald-600/12 border border-emerald-700/25';
    default:
      return 'text-[#57534E] bg-[#EAE2D3] border border-[#D6CEC0]';
  }
}

export const FundiQuoteChecker: React.FC&lt;FundiQuoteCheckerProps&gt; = ({
  county,
  onCountyChange,
  onAuditComplete,
  rawAuditResponse,
  onExportAuditPdf,
  onExportAuditSheets,
  sheetExporting,
  isPaidExport = false,
  clientPhone,
  onRequirePayment,
}) => {
  const isOnline = useOnlineStatus();
  const [quoteText, setQuoteText] = useState('');
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    mimeType: string;
    base64: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const summary = useMemo(() => {
    if (!rawAuditResponse) return null;
    return compareFundiQuoteToBenchmarks(rawAuditResponse, county);
  }, [rawAuditResponse, county]);

  const auditWhatsAppSummary = useMemo<QuoteWhatsAppSummary | null>(() => {
    if (!summary) return null;
    const materialsTotalKsh = summary.checkedItems
      .filter((item) => item.category !== 'labour')
      .reduce((acc, item) => acc + item.quotedTotalKsh, 0);
    const labourTotalKsh = summary.checkedItems
      .filter((item) => item.category === 'labour')
      .reduce((acc, item) => acc + item.quotedTotalKsh, 0);
    return {
      quoteReference: `BSK-AUDIT-${summary.countyName.toUpperCase().slice(0, 6)}`,
      projectOrTrade: `Fundi Quote Audit (${summary.detectedContext})`,
      countyName: summary.countyName,
      materialsTotalKsh,
      labourTotalKsh,
      grandTotalKsh: summary.totalQuotedKsh,
      paymentStatus: isPaidExport ? 'Paid' : 'Estimate',
    };
  }, [summary, isPaidExport]);

  const handleFilePick = (e: React.ChangeEvent&lt;HTMLInputElement&gt;) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (file.size > 5 * 1024 * 1024) {
      setError('Quotation file exceeds 5 MB limit. Upload a smaller PNG, JPG, WEBP, or PDF.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSelectedFile({
        name: file.name,
        mimeType: file.type || 'image/png',
        base64: String(reader.result || ''),
      });
    };
    reader.readAsDataURL(file);
  };

  const handleRunCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      setError('Online connection required for quote check / scan.');
      return;
    }
    if (!quoteText.trim() && !selectedFile) {
      setError('Paste a WhatsApp quote list or attach a photo/PDF of your fundi/hardware quote.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const resp = await fetch('/api/check-fundi-quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quoteText: quoteText.trim() || undefined,
          fileDataBase64: selectedFile?.base64,
          mimeType: selectedFile?.mimeType,
          fileName: selectedFile?.name,
          countyName: county.name,
        }),
      });
      const rawText = await resp.text();
      let data: any = null;
      try {
        data = JSON.parse(rawText);
      } catch {
        // non-JSON response
      }
      if (!resp.ok || !data) {
        throw new Error(data?.error || 'Could not analyze quotation. Check network or try sample quote.');
      }
      onAuditComplete(data as FundiQuoteApiResponse);
      // Non-blocking telemetry ping to central Auditor Ops dashboard
      const computedSummary = compareFundiQuoteToBenchmarks(data as FundiQuoteApiResponse, county);
      const auditSummaryText =
        quoteText.trim() ||
        `Uploaded quote: ${selectedFile?.name || 'file'} (${county.name})`;
      fetch('https://global-auditor-api.onrender.com/webhook/log-external-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          site: 'buildsmart-kenya',
          niche: 'construction',
          country: 'Kenya',
          currency: 'KES',
          county: county.name,
          whatsapp: clientPhone || undefined,
          text: auditSummaryText.slice(0, 1000),
          quoted_total: computedSummary.totalQuotedKsh || undefined,
          fair_total:
            computedSummary.totalQuotedKsh > 0
              ? Math.max(0, computedSummary.totalQuotedKsh - computedSummary.totalOverchargeKsh)
              : undefined,
          flags: computedSummary.overpricedCount,
          ok: true,
          raw: data,
        }),
      }).catch(() => {});
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to audit this quote right now. Try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    &lt;div className=&quot;space-y-5&quot;&gt;
      &lt;form
        onSubmit={handleRunCheck}
        className=&quot;rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/95 backdrop-blur-md p-5 sm:p-6 shadow-xl space-y-4&quot;
      &gt;
        &lt;div className=&quot;flex flex-wrap items-start justify-between gap-3 border-b border-[#D6CEC0] pb-4&quot;&gt;
          &lt;div className=&quot;space-y-1&quot;&gt;
            &lt;div className=&quot;flex items-center gap-2 text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-900&quot;&gt;
              &lt;Sparkles className=&quot;h-4 w-4&quot; /&gt;
              &lt;span&gt;Anti-Overcharge Audit · Free Unlimited Checks&lt;/span&gt;
            &lt;/div&gt;
            &lt;h2 className=&quot;text-xl font-bold text-[#1C1917]&quot;&gt;
              Check a Fundi or Hardware Quote Against 2026 {county.name} Benchmarks
            &lt;/h2&gt;
            &lt;p className=&quot;text-sm sm:text-base text-[#44403C] font-medium leading-relaxed&quot;&gt;
              Paste a WhatsApp material list or upload a photo/PDF quote to catch overpricing,
              suspicious lowball rates, and missing Kenyan essentials.
            &lt;/p&gt;
          &lt;/div&gt;
          &lt;div className=&quot;w-full sm:w-60&quot;&gt;
            &lt;label className=&quot;block text-sm font-bold text-[#1C1917] mb-1.5&quot;&gt;
              Target County ({county.multiplier.toFixed(2)}×)
            &lt;/label&gt;
            <select
              value={county.code}
              onChange={(e) => onCountyChange(e.target.value)}
              className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-sm sm:text-base font-semibold text-[#1C1917] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
            >
              {COUNTIES.map((c) => (
                &lt;option key={c.code} value={c.code}&gt;
                  {c.name} ({c.multiplier.toFixed(2)}×)
                &lt;/option&gt;
              ))}
            &lt;/select&gt;
          &lt;/div&gt;
        &lt;/div&gt;

        {!isOnline && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-700/25 bg-amber-500/12 px-3.5 py-2.5 text-sm font-semibold text-amber-900">
            <WifiOff className="h-4 w-4 shrink-0 text-amber-800" />
            <span>Online connection required for quote check / scan</span>
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-sm sm:text-base font-bold text-[#1C1917]">
                Paste WhatsApp Quote or Material List
              </label>
              <button
                type="button"
                onClick={() => setQuoteText(SAMPLE_WHATSAPP_QUOTE)}
                className="text-sm font-bold text-amber-900 hover:text-amber-950 underline"
              >
                Load Sample WhatsApp Quote
              </button>
            </div>
            <textarea
              rows={5}
              value={quoteText}
              onChange={(e) => setQuoteText(e.target.value)}
              placeholder='e.g. "180 bags cement @ 920, 40 bars D12 @ 1550, 12t river sand @ 2450, labour 480k"'
              className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-base text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between space-y-2">
            <span className="text-sm sm:text-base font-bold text-[#1C1917]">
              Or Upload Handwritten / Hardware Quote (Photo or PDF)
            </span>
            <label className="flex flex-1 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#C8BFAF] bg-[#EAE2D3] p-4 text-center hover:border-[#D97706] hover:bg-[#E3DAC9] transition">
              <FileUp className="h-6 w-6 text-amber-800 mb-1.5" />
              <span className="text-sm sm:text-base font-bold text-[#1C1917]">
                {selectedFile ? selectedFile.name : 'Choose Photo or PDF (Max 5 MB)'}
              </span>
              <span className="text-xs sm:text-sm text-[#78716C] mt-0.5">
                PNG, JPG, WEBP, or PDF
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                className="hidden"
                onChange={handleFilePick}
              />
            </label>
            {selectedFile && (
              <button
                type="button"
                onClick={() => setSelectedFile(null)}
                className="self-end text-sm text-[#57534E] hover:text-[#1C1917] underline"
              >
                Remove attachment
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-700/25 bg-rose-600/10 px-3.5 py-2.5 text-sm text-rose-800">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-sm text-[#57534E]">
            Free to run quote checks · Pay only if you export a PDF or Google Sheet (1st PDF free).
          </p>
          <button
            type="submit"
            disabled={loading || !isOnline}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-base font-bold text-[#1C1917] hover:bg-[#D97706] disabled:opacity-50 transition shadow-sm"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? 'Auditing Quote...' : 'Audit Quote Against 2026 Rates →'}
          </button>
        </div>
      </form>

      {summary && (
        <div className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/95 backdrop-blur-md p-5 sm:p-6 shadow-xl space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D6CEC0] pb-4">
            <div>
              <div className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#57534E]">
                {summary.detectedContext} · {summary.countyName} ({summary.countyMultiplier.toFixed(2)}×)
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-[#1C1917] mt-0.5">
                Quote Audit Findings ({summary.checkedItems.length} Line Items)
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onExportAuditSheets}
                disabled={sheetExporting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/12 border border-emerald-700/25 px-3.5 py-2 text-sm font-bold text-emerald-800 hover:bg-emerald-600/20 disabled:opacity-50 transition"
              >
                <FileSpreadsheet className="h-4 w-4" />
                {sheetExporting ? 'Exporting...' : 'Export to Sheets'}
              </button>
              <button
                type="button"
                onClick={onExportAuditPdf}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-4 py-2 text-sm font-bold text-[#1C1917] hover:bg-[#D97706] transition"
              >
                <FileText className="h-4 w-4" />
                Export Audit PDF →
              </button>
              {auditWhatsAppSummary && (
                <WhatsAppQuoteActions
                  summary={auditWhatsAppSummary}
                  isPaid={isPaidExport}
                  clientPhone={clientPhone}
                  onRequirePayment={onRequirePayment}
                  compact
                />
              )}
            </div>
          </div>

          {/* Audit Metrics Strip */}
          <div className="grid gap-3 sm:grid-cols-3 font-mono-nums tabular-nums">
            <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-4">
              <div className="text-xs sm:text-sm font-sans text-[#57534E]">Total Quoted Value</div>
              <div className="text-xl font-extrabold text-[#1C1917] mt-0.5">
                {fmtKsh(summary.totalQuotedKsh)}
              </div>
            </div>
            <div
              className={`rounded-xl border p-4 ${
                summary.totalOverchargeKsh > 0
                  ? 'border-rose-700/25 bg-rose-600/10'
                  : 'border-emerald-700/25 bg-emerald-600/12'
              }`}
            >
              <div className="text-xs sm:text-sm font-sans text-[#57534E]">
                Potential Overcharge Flagged
              </div>
              <div
                className={`text-xl font-extrabold mt-0.5 ${
                  summary.totalOverchargeKsh > 0 ? 'text-rose-800' : 'text-emerald-800'
                }`}
              >
                {summary.totalOverchargeKsh > 0
                  ? `+${fmtKsh(summary.totalOverchargeKsh)}`
                  : 'KSh 0'}
              </div>
            </div>
            <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-4">
              <div className="text-xs sm:text-sm font-sans text-[#57534E]">Item Health Summary</div>
              <div className="text-sm font-sans font-semibold text-[#1C1917] mt-1.5">
                {summary.overpricedCount} High · {summary.belowMarketCount} Below Market ·{' '}
                {summary.fairCount} Fair
              </div>
            </div>
          </div>

          {/* Comparison Table */}
          <div className="overflow-x-auto rounded-xl border border-[#D6CEC0]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#E3DAC9] text-[#57534E] border-b border-[#D6CEC0]">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Item</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">
                    Quoted Qty &amp; Unit Price
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">
                    2026 County Benchmark
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6CEC0]">
                {summary.checkedItems.map((row, idx) => (
                  <tr
                    key={`${row.itemName}-${idx}`}
                    className="align-top odd:bg-[#F4EFE6] even:bg-[#ECE5D8] hover:bg-[#E3DAC9]/50 transition-colors"
                  >
                    <td className="px-3.5 py-3">
                      <div className="font-bold text-[#1C1917]">{row.itemName}</div>
                      <div className="text-xs sm:text-sm text-[#57534E] mt-0.5">{row.guidanceNote}</div>
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono-nums tabular-nums whitespace-nowrap">
                      <div className="font-bold text-[#1C1917]">
                        {row.quantity} × {fmtKsh(row.quotedUnitPriceKsh)}
                      </div>
                      <div className="text-xs text-[#57534E]">
                        {row.unit} · Total {fmtKsh(row.quotedTotalKsh)}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono-nums tabular-nums whitespace-nowrap">
                      {row.benchmarkUnitPriceKsh !== null ? (
                        <>
                          <div className="font-bold text-amber-800">
                            {fmtKsh(row.benchmarkUnitPriceKsh)}
                          </div>
                          <div className="text-xs text-[#57534E]">
                            {row.benchmarkUnit}
                            {row.potentialOverchargeKsh > 0 && (
                              <span className="text-rose-800 font-semibold">
                                {' '}
                                (+{fmtKsh(row.potentialOverchargeKsh)})
                              </span>
                            )}
                          </div>
                        </>
                      ) : (
                        <span className="text-[#78716C]">Custom / N/A</span>
                      )}
                    </td>
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block rounded-md px-2.5 py-1 text-xs font-bold ${statusBadgeTextClass(
                          row.status
                        )}`}
                      >
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Missing Essentials */}
          {summary.missingEssentials.length > 0 && (
            <div className="rounded-xl border border-amber-700/25 bg-amber-500/12 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-800" />
                <span>Missing Essentials Frequently Omitted in Kenyan Quotes</span>
              </div>
              <ul className="grid gap-1.5 sm:grid-cols-2 text-sm text-[#1C1917]">
                {summary.missingEssentials.map((item) => (
                  <li key={item} className="flex items-start gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-amber-800 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* WhatsApp Safety Net + Preliminary Cap 525 / BORAQS Guidance Disclaimer */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D6CEC0] bg-[#F4EFE6] px-3.5 py-2.5 text-xs sm:text-sm text-[#57534E]">
            <span>Need help unlocking or want the 47-County Cost Guide Bundle?</span>
            <a
              href={`https://wa.me/254700000000?text=${encodeURIComponent(
                `Hi BuildSmart, I just ran a ${county.name} quote audit (Quoted: ${fmtKsh(
                  summary.totalQuotedKsh
                )}, Flagged: +${fmtKsh(summary.totalOverchargeKsh)}). Please help me unlock/review.`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-emerald-800 underline hover:text-emerald-950"
            >
              Chat on WhatsApp →
            </a>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] px-3.5 py-2.5 text-xs sm:text-sm text-[#57534E]">
            <ShieldAlert className="h-4 w-4 text-amber-800 shrink-0 mt-0.5" />
            <span>
              <strong className="text-[#1C1917]">Preliminary Guidance Only (Cap 525 / BORAQS):</strong> Benchmark comparisons
              use 2026 Kenya regional material &amp; artisan rates and do not constitute a formal
              Quantity Surveyor audit, legal contract verification, or statutory tender appraisal.
            </span>
          </div>
        </div>
      )}

      {/* Subtle Agency / Developer API Credibility Footer */}
      <p className="text-center text-xs text-[#78716C] pt-1">
        For agencies &amp; developers:{' '}
        <a
          href="https://apify.com/intense_wingback/global-construction-doc-parser"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-[#1C1917]"
        >
          Bulk API available on Apify
        </a>
      </p>
    </div>
  );
};
