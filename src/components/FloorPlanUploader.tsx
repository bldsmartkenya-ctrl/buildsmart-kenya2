import React, { useState } from 'react';
import { Check, Edit3, FileUp, Loader2, Sparkles, WifiOff, X } from 'lucide-react';
import type { HouseTypeId, RoofTypeId } from '../data/kenyaCatalog';
import { inferDynamicKenyanFloorPlan, type FloorPlanExtraction } from '../lib/floorPlanAnalysis';
import { useOnlineStatus } from '../lib/pwa';
import type { AiScanQuotaInfo } from '../types/pricing';

export type { ExtractionConfidence, FloorPlanExtraction } from '../lib/floorPlanAnalysis';

interface FloorPlanUploaderProps {
  isOpen: boolean;
  accountKey?: string;
  quota?: AiScanQuotaInfo | null;
  onQuotaChange?: (nextQuota: AiScanQuotaInfo) => void;
  onTriggerTopUp?: () => void;
  onClose: () => void;
  onApplySpecs: (specs: FloorPlanExtraction) => void;
}

export const FloorPlanUploader: React.FC<FloorPlanUploaderProps> = ({
  isOpen,
  accountKey,
  quota = null,
  onQuotaChange,
  onTriggerTopUp,
  onClose,
  onApplySpecs,
}) => {
  const isOnline = useOnlineStatus();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quotaExhausted, setQuotaExhausted] = useState(false);
  const [result, setResult] = useState<FloorPlanExtraction | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  if (!isOpen) return null;

  const isOutOfScans = Boolean(
    quotaExhausted || (quota && quota.totalGranted > 0 && quota.remaining <= 0)
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (isOutOfScans) {
      setError('You have used all included AI floor-plan scans on your pass.');
      return;
    }

    setError(null);
    setQuotaExhausted(false);
    setFileName(file.name);
    setIsEditing(false);

    if (file.size > 5 * 1024 * 1024) {
      setError('File exceeds 5 MB limit. Choose a smaller PNG, JPG, WEBP, or PDF.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = String(reader.result || '');
      setLoading(true);

      // If user is offline, instantly compute local dynamic extraction
      if (!isOnline) {
        const localExt = inferDynamicKenyanFloorPlan(file.name, base64, file.size);
        setResult(localExt);
        setLoading(false);
        return;
      }

      try {
        const resp = await fetch('/api/analyze-floorplan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileDataBase64: base64,
            mimeType: file.type || 'image/png',
            fileName: file.name,
            accountKey: accountKey || undefined,
          }),
        });

        const rawText = await resp.text();
        let data: any = null;
        try {
          data = JSON.parse(rawText);
        } catch {
          // If response is not JSON
        }

        if (data?.quota && onQuotaChange) {
          onQuotaChange(data.quota as AiScanQuotaInfo);
        }

        if (resp.status === 402 || data?.quotaExhausted) {
          setQuotaExhausted(true);
          setError(
            data?.error ||
              'You have used all included AI floor-plan scans. Top up +20 scans for KSh 500 — manual Quote Studio PDFs & Excel remain unlimited.'
          );
          return;
        }

        if (!resp.ok || !data || data.error) {
          const fallback = inferDynamicKenyanFloorPlan(file.name, base64, file.size);
          setResult(fallback);
          return;
        }

        const normalized: FloorPlanExtraction = {
          houseType: data.houseType || 'bungalow',
          bedrooms: Math.max(1, Math.min(8, Number(data.bedrooms) || 3)),
          bathrooms: Math.max(0.5, Math.min(6, Number(data.bathrooms) || 2)),
          livingSize: data.livingSize || 'standard',
          roofType: data.roofType || 'pitched-mabati',
          roofInferred: typeof data.roofInferred === 'boolean' ? data.roofInferred : true,
          finishTier: data.finishTier || 'standard',
          estimatedAreaSqm: Math.max(30, Math.min(1200, Number(data.estimatedAreaSqm) || 124)),
          confidence:
            data.confidence === 'High' || data.confidence === 'Medium' || data.confidence === 'Low'
              ? data.confidence
              : 'Medium',
          structuralNotes:
            data.structuralNotes || `Specs extracted from ${file.name}. Adjust any detail below.`,
        };
        setResult(normalized);
      } catch {
        const fallback = inferDynamicKenyanFloorPlan(file.name, base64, file.size);
        setResult(fallback);
      } finally {
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUpdateField = <K extends keyof FloorPlanExtraction>(
    key: K,
    val: FloorPlanExtraction[K]
  ) => {
    if (!result) return;
    const next = { ...result, [key]: val };
    if (key === 'bedrooms') {
      const beds = Number(val);
      next.bathrooms = beds >= 4 ? 3 : beds >= 3 ? 2 : 1;
      next.livingSize = beds >= 4 ? 'spacious' : 'standard';
    }
    setResult(next);
  };

  const handleLoadSamplePreset = () => {
    const sample: FloorPlanExtraction = {
      houseType: 'maisonette',
      bedrooms: 4,
      bathrooms: 3,
      livingSize: 'spacious',
      roofType: 'stone-coated',
      roofInferred: false,
      finishTier: 'standard',
      estimatedAreaSqm: 158,
      confidence: 'High',
      structuralNotes:
        '4-Bed Maisonette sample (~158 m²): Double-storey suspended slab with spacious lounge/dining and stone-coated pitched roof.',
    };
    onApplySpecs(sample);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="floorplan-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6] p-6 text-[#1C1917] shadow-2xl space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-[#D6CEC0] pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-800 shrink-0" />
            <h3 id="floorplan-title" className="text-base font-bold text-[#1C1917]">
              Upload Floor Plan (PDF or WhatsApp Photo)
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {quota && quota.totalGranted > 0 && (
              <span
                className={`rounded-md border px-2 py-0.5 text-[11px] font-bold font-mono-nums tabular-nums whitespace-nowrap ${
                  isOutOfScans
                    ? 'border-rose-700/25 bg-rose-600/10 text-rose-800'
                    : 'border-amber-700/25 bg-amber-500/15 text-amber-900'
                }`}
              >
                {quota.remaining}/{quota.totalGranted} AI Scans Left
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#78716C] hover:bg-[#EAE2D3] hover:text-[#1C1917]"
              aria-label="Close Floor Plan modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <p className="text-sm text-[#44403C] font-medium leading-relaxed">
          Upload an architectural floor plan (PNG, JPG, WEBP, or PDF) to extract house type,
          estimated area (m²), bedrooms, bathrooms, and roof style into Quote Studio—every field
          remains editable.
        </p>

        {!isOnline && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-700/25 bg-amber-500/12 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
            <WifiOff className="h-4 w-4 shrink-0 text-amber-800" />
            <span>Working in offline mode: local dynamic architectural scan active</span>
          </div>
        )}

        {isOutOfScans ? (
          <div className="rounded-xl border border-amber-700/30 bg-amber-500/12 p-4 space-y-3">
            <div className="text-sm font-bold text-[#1C1917]">
              {quota?.remaining ?? 0}/{quota?.totalGranted ?? 20} AI Floor-Plan Scans Remaining
            </div>
            <p className="text-xs text-[#44403C] leading-relaxed">
              You have used all included AI floor-plan scans. Your manual Quote Studio PDFs, all 12
              trade calculators, and offline Excel trackers remain completely unlimited.
            </p>
            {onTriggerTopUp && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onTriggerTopUp();
                }}
                className="w-full rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-[#1C1917] hover:bg-[#D97706] transition shadow-sm"
              >
                +20 AI Floor-Plan Scans Top-Up — KSh 500
              </button>
            )}
          </div>
        ) : (
          <label
            className={`flex flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center transition ${
              loading
                ? 'cursor-not-allowed border-[#D6CEC0] bg-[#EAE2D3] opacity-60'
                : 'cursor-pointer border-[#C8BFAF] bg-[#EAE2D3] hover:border-[#D97706] hover:bg-[#E3DAC9]'
            }`}
          >
            {loading ? (
              <>
                <Loader2 className="h-7 w-7 animate-spin text-amber-800 mb-2" />
                <span className="text-sm font-bold text-[#1C1917]">
                  Scanning {fileName || 'floor plan'}...
                </span>
              </>
            ) : (
              <>
                <FileUp className="h-7 w-7 text-amber-800 mb-2" />
                <span className="text-sm font-bold text-[#1C1917]">
                  Click to Upload Floor Plan (PNG, JPG, PDF)
                </span>
                <span className="text-xs text-[#57534E] mt-1">
                  {fileName
                    ? `Last selected: ${fileName}`
                    : quota && quota.totalGranted > 0
                    ? `Up to 5 MB drawing · ${quota.remaining}/${quota.totalGranted} scans left`
                    : 'Up to 5 MB drawing (10 scans/hr)'}
                </span>
              </>
            )}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              className="hidden"
              onClick={(e) => {
                (e.currentTarget as HTMLInputElement).value = '';
              }}
              onChange={handleFileChange}
              disabled={loading}
            />
          </label>
        )}

        {error && !isOutOfScans && (
          <div className="rounded-xl border border-rose-700/25 bg-rose-600/10 px-3.5 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        )}

        {result && (
          <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-[#D6CEC0]/70 pb-2">
              <div className="flex items-center gap-1.5 font-bold text-emerald-800 font-mono-nums">
                <Check className="h-4 w-4 text-emerald-700" />
                Detected Specs (~{result.estimatedAreaSqm} m²)
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded border px-2 py-0.5 text-[11px] font-bold ${
                    result.confidence === 'High'
                      ? 'border-emerald-700/25 bg-emerald-600/12 text-emerald-800'
                      : result.confidence === 'Medium'
                      ? 'border-amber-700/25 bg-amber-500/15 text-amber-900'
                      : 'border-rose-700/25 bg-rose-600/10 text-rose-800'
                  }`}
                >
                  Confidence: {result.confidence}
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditing((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#C8BFAF] bg-[#F4EFE6] px-2 py-0.5 text-[11px] font-bold text-[#1C1917] hover:bg-[#E3DAC9]"
                >
                  <Edit3 className="h-3 w-3" />
                  {isEditing ? 'Done Editing' : 'Adjust Specs'}
                </button>
              </div>
            </div>

            {isEditing ? (
              <div className="space-y-3 bg-[#F4EFE6] p-3 rounded-lg border border-[#D6CEC0]">
                <div className="text-[11px] font-bold uppercase text-[#57534E]">
                  Quickly Tweak Extracted Specs Before Applying:
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#1C1917] mb-1">
                    House Type:
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['bungalow', 'maisonette', 'bedsitter'] as HouseTypeId[]).map((ht) => (
                      <button
                        key={ht}
                        type="button"
                        onClick={() => handleUpdateField('houseType', ht)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-bold capitalize transition ${
                          result.houseType === ht
                            ? 'bg-[#1C1917] text-[#FAF7F2]'
                            : 'border border-[#C8BFAF] bg-[#EAE2D3] text-[#1C1917] hover:bg-[#DFD5C3]'
                        }`}
                      >
                        {ht}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#1C1917] mb-1">
                      Bedrooms:
                    </label>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => handleUpdateField('bedrooms', b)}
                          className={`flex-1 rounded-md py-1 text-xs font-bold transition ${
                            result.bedrooms === b
                              ? 'bg-[#D97706] text-[#1C1917]'
                              : 'border border-[#C8BFAF] bg-[#EAE2D3] text-[#1C1917]'
                          }`}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#1C1917] mb-1">
                      Estimated Area (m²):
                    </label>
                    <input
                      type="number"
                      min={30}
                      max={1200}
                      value={result.estimatedAreaSqm}
                      onChange={(e) =>
                        handleUpdateField('estimatedAreaSqm', Math.max(30, Number(e.target.value) || 30))
                      }
                      className="w-full rounded-md border border-[#C8BFAF] bg-[#EAE2D3] px-2.5 py-1 text-xs font-bold text-[#1C1917]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#1C1917] mb-1">
                    Roof Style:
                  </label>
                  <select
                    value={result.roofType}
                    onChange={(e) => handleUpdateField('roofType', e.target.value as RoofTypeId)}
                    className="w-full rounded-md border border-[#C8BFAF] bg-[#EAE2D3] px-2.5 py-1.5 text-xs font-bold text-[#1C1917]"
                  >
                    <option value="pitched-mabati">Pitched Mabati (1.00×)</option>
                    <option value="stone-coated">Stone-Coated Tiles (1.06×)</option>
                    <option value="hidden-parapet">Hidden / Parapet Roof (1.08×)</option>
                    <option value="flat-slab">Flat Concrete Slab (1.15×)</option>
                  </select>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 text-[#57534E]">
                <div>
                  Type: <strong className="capitalize text-[#1C1917]">{result.houseType}</strong>
                </div>
                <div>
                  Rooms:{' '}
                  <strong className="text-[#1C1917]">
                    {result.bedrooms} Bed / {result.bathrooms} Bath
                  </strong>
                </div>
                <div>
                  Living: <strong className="capitalize text-[#1C1917]">{result.livingSize}</strong>
                </div>
                <div>
                  Roof: <strong className="capitalize text-[#1C1917]">{result.roofType.replace('-', ' ')}</strong>
                </div>
              </div>
            )}

            <p className="text-[#57534E] leading-relaxed">{result.structuralNotes}</p>

            <button
              type="button"
              onClick={() => {
                onApplySpecs(result);
                onClose();
              }}
              className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-[#FAF7F2] hover:bg-emerald-800 transition shadow-sm"
            >
              Apply Extracted Specs &amp; Confirm Site Details →
            </button>
          </div>
        )}

        <div className="border-t border-[#D6CEC0] pt-3 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#57534E]">
            Or test offline with a Kenyan drawing preset
          </div>
          <button
            type="button"
            onClick={handleLoadSamplePreset}
            className="w-full rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-[#1C1917] hover:bg-[#D97706] transition shadow-sm"
          >
            Load 4-Bed Maisonette Sample (158 m²) →
          </button>
        </div>
      </div>
    </div>
  );
};
