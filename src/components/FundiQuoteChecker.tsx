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

interface FundiQuoteCheckerProps {
  county: CountyInfo;
  onCountyChange: (countyCode: string) => void;
  auditSummary: FundiQuoteAuditSummary | null;
  onAuditComplete: (raw: FundiQuoteApiResponse | null) => void;
  rawAuditResponse: FundiQuoteApiResponse | null;
  onExportAuditPdf: () => void;
  onExportAuditSheets: () => void;
  sheetExporting: boolean;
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
      return 'text-rose-300 bg-rose-500/15';
    case 'Below Market / Check Quality':
      return 'text-[#F59E0B] bg-[#F59E0B]/[0.14]';
    case 'Fair':
      return 'text-[#10B981] bg-[#10B981]/[0.12]';
    default:
      return 'text-[#A1A1AA] bg-[#1F222A]';
  }
}

export const FundiQuoteChecker: React.FC<FundiQuoteCheckerProps> = ({
  county,
  onCountyChange,
  onAuditComplete,
  rawAuditResponse,
  onExportAuditPdf,
  onExportAuditSheets,
  sheetExporting,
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

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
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
      setError('Online connection required for AI scan/quote check.');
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
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not analyze quotation.');
      }
      onAuditComplete(data as FundiQuoteApiResponse);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to audit this quote right now. Try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleRunCheck}
        className="rounded-2xl border border-white/[0.08] bg-[#16181D] p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI Anti-Overcharge Audit · Free Unlimited Checks</span>
            </div>
            <h2 className="text-lg font-bold text-[#F4F4F5]">
              Check a Fundi or Hardware Quote Against 2026 {county.name} Benchmarks
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              Paste a WhatsApp material list or upload a photo/PDF quote to catch overpricing,
              suspicious lowball rates, and missing Kenyan essentials.
            </p>
          </div>
          <div className="w-full sm:w-56">
            <label className="block text-[11px] font-semibold text-[#A1A1AA] mb-1">
              Target County ({county.multiplier.toFixed(2)}×)
            </label>
            <select
              value={county.code}
              onChange={(e) => onCountyChange(e.target.value)}
              className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-xs font-semibold text-[#F4F4F5] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
            >
              {COUNTIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.multiplier.toFixed(2)}×)
                </option>
              ))}
            </select>
          </div>
        </div>

        {!isOnline && (
          <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0B0C0F] px-3.5 py-2.5 text-xs font-semibold text-[#F59E0B]">
            <WifiOff className="h-4 w-4 shrink-0 text-[#F59E0B]" />
            <span>Online connection required for AI scan/quote check</span>
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#F4F4F5]">
                Paste WhatsApp Quote or Material List
              </label>
              <button
                type="button"
                onClick={() => setQuoteText(SAMPLE_WHATSAPP_QUOTE)}
                className="text-[11px] font-semibold text-[#F59E0B] hover:text-[#D97706] underline"
              >
                Load Sample WhatsApp Quote
              </button>
            </div>
            <textarea
              rows={5}
              value={quoteText}
              onChange={(e) => setQuoteText(e.target.value)}
              placeholder='e.g. "180 bags cement @ 920, 40 bars D12 @ 1550, 12t river sand @ 2450, labour 480k"'
              className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3.5 py-2.5 text-xs sm:text-sm text-[#F4F4F5] placeholder:text-[#A1A1AA]/60 focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between space-y-2">
            <span className="text-xs font-semibold text-[#F4F4F5]">
              Or Upload Handwritten / Hardware Quote (Photo or PDF)
            </span>
            <label className="flex flex-1 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.16] bg-[#0B0C0F] p-4 text-center hover:border-[#F59E0B]/60 hover:bg-[#1C1F26] transition">
              <FileUp className="h-6 w-6 text-[#F59E0B] mb-1.5" />
              <span className="text-xs font-bold text-[#F4F4F5]">
                {selectedFile ? selectedFile.name : 'Choose Photo or PDF (Max 5 MB)'}
              </span>
              <span className="text-[11px] text-[#A1A1AA] mt-0.5">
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
                className="self-end text-[11px] text-[#A1A1AA] hover:text-[#F4F4F5] underline"
              >
                Remove attachment
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-[#A1A1AA]">
            Free to run AI checks · Pay only if you export a PDF or Google Sheet (1st PDF free).
          </p>
          <button
            type="submit"
            disabled={loading || !isOnline}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#0E0F12] hover:bg-[#D97706] disabled:opacity-50 transition"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? 'Auditing Quote...' : 'Audit Quote Against 2026 Rates →'}
          </button>
        </div>
      </form>

      {summary && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#16181D] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
                {summary.detectedContext} · {summary.countyName} ({summary.countyMultiplier.toFixed(2)}×)
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#F4F4F5] mt-0.5">
                Quote Audit Findings ({summary.checkedItems.length} Line Items)
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onExportAuditSheets}
                disabled={sheetExporting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#10B981]/[0.12] px-3 py-1.5 text-xs font-bold text-[#10B981] hover:bg-[#10B981]/[0.2] disabled:opacity-50 transition"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                {sheetExporting ? 'Exporting...' : 'Export to Sheets'}
              </button>
              <button
                type="button"
                onClick={onExportAuditPdf}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-3.5 py-1.5 text-xs font-bold text-[#0E0F12] hover:bg-[#D97706] transition"
              >
                <FileText className="h-3.5 w-3.5" />
                Export Audit PDF →
              </button>
            </div>
          </div>

          {/* Audit Metrics Strip */}
          <div className="grid gap-3 sm:grid-cols-3 font-mono-nums tabular-nums">
            <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0F] p-3.5">
              <div className="text-[11px] font-sans text-[#A1A1AA]">Total Quoted Value</div>
              <div className="text-lg font-extrabold text-[#F4F4F5] mt-0.5">
                {fmtKsh(summary.totalQuotedKsh)}
              </div>
            </div>
            <div
              className={`rounded-xl border border-white/[0.08] p-3.5 ${
                summary.totalOverchargeKsh > 0
                  ? 'bg-rose-500/10'
                  : 'bg-[#10B981]/[0.1]'
              }`}
            >
              <div className="text-[11px] font-sans text-[#A1A1AA]">
                Potential Overcharge Flagged
              </div>
              <div
                className={`text-lg font-extrabold mt-0.5 ${
                  summary.totalOverchargeKsh > 0 ? 'text-rose-300' : 'text-[#10B981]'
                }`}
              >
                {summary.totalOverchargeKsh > 0
                  ? `+${fmtKsh(summary.totalOverchargeKsh)}`
                  : 'KSh 0'}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0F] p-3.5">
              <div className="text-[11px] font-sans text-[#A1A1AA]">Item Health Summary</div>
              <div className="text-xs font-sans font-semibold text-[#F4F4F5] mt-1.5">
                {summary.overpricedCount} High · {summary.belowMarketCount} Below Market ·{' '}
                {summary.fairCount} Fair
              </div>
            </div>
          </div>

          {/* Comparison Table */}
          <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0B0C0F] text-[#A1A1AA] border-b border-white/[0.08]">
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
              <tbody className="divide-y divide-white/[0.08] bg-[#16181D]">
                {summary.checkedItems.map((row, idx) => (
                  <tr key={`${row.itemName}-${idx}`} className="align-top">
                    <td className="px-3.5 py-3">
                      <div className="font-bold text-[#F4F4F5]">{row.itemName}</div>
                      <div className="text-[11px] text-[#A1A1AA] mt-0.5">{row.guidanceNote}</div>
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono-nums tabular-nums whitespace-nowrap">
                      <div className="font-bold text-[#F4F4F5]">
                        {row.quantity} × {fmtKsh(row.quotedUnitPriceKsh)}
                      </div>
                      <div className="text-[11px] text-[#A1A1AA]">
                        {row.unit} · Total {fmtKsh(row.quotedTotalKsh)}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono-nums tabular-nums whitespace-nowrap">
                      {row.benchmarkUnitPriceKsh !== null ? (
                        <>
                          <div className="font-bold text-[#F59E0B]">
                            {fmtKsh(row.benchmarkUnitPriceKsh)}
                          </div>
                          <div className="text-[11px] text-[#A1A1AA]">
                            {row.benchmarkUnit}
                            {row.potentialOverchargeKsh > 0 && (
                              <span className="text-rose-300 font-semibold">
                                {' '}
                                (+{fmtKsh(row.potentialOverchargeKsh)})
                              </span>
                            )}
                          </div>
                        </>
                      ) : (
                        <span className="text-[#A1A1AA]/60">Custom / N/A</span>
                      )}
                    </td>
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${statusBadgeTextClass(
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
            <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0F] p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#F59E0B]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Missing Essentials Frequently Omitted in Kenyan Quotes</span>
              </div>
              <ul className="grid gap-1.5 sm:grid-cols-2 text-xs text-[#A1A1AA]">
                {summary.missingEssentials.map((item) => (
                  <li key={item} className="flex items-start gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#F59E0B] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Preliminary Cap 525 / BORAQS Guidance Disclaimer */}
          <div className="flex items-start gap-2 rounded-xl border border-white/[0.08] bg-[#0B0C0F] px-3.5 py-2.5 text-[11px] text-[#A1A1AA]">
            <ShieldAlert className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
            <span>
              <strong className="text-[#F4F4F5]">Preliminary Guidance Only (Cap 525 / BORAQS):</strong> Benchmark comparisons
              use 2026 Kenya regional material &amp; artisan rates and do not constitute a formal
              Quantity Surveyor audit, legal contract verification, or statutory tender appraisal.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
