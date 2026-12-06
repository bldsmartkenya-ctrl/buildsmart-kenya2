import React, { useState } from 'react';
import { FileUp, Loader2, Sparkles, WifiOff, X } from 'lucide-react';
import type { FinishTierId, HouseTypeId, LivingSizeId, RoofTypeId } from '../data/kenyaCatalog';
import { useOnlineStatus } from '../lib/pwa';

export type ExtractionConfidence = 'High' | 'Medium' | 'Low';

export interface FloorPlanExtraction {
  houseType: HouseTypeId;
  bedrooms: number;
  bathrooms: number;
  livingSize: LivingSizeId;
  roofType: RoofTypeId;
  finishTier: FinishTierId;
  estimatedAreaSqm: number;
  confidence: ExtractionConfidence;
  structuralNotes: string;
}

interface FloorPlanUploaderProps {
  isOpen: boolean;
  onClose: () => void;
  onApplySpecs: (specs: FloorPlanExtraction) => void;
}

export const FloorPlanUploader: React.FC<FloorPlanUploaderProps> = ({
  isOpen,
  onClose,
  onApplySpecs,
}) => {
  const isOnline = useOnlineStatus();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FloorPlanExtraction | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isOnline) {
      setError('Online connection required for AI scan/quote check.');
      return;
    }
    setError(null);
    setResult(null);
    setFileName(file.name);

    if (file.size > 5 * 1024 * 1024) {
      setError('File exceeds 5 MB limit. Choose a smaller PNG, JPG, WEBP, or PDF.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = String(reader.result || '');
      setLoading(true);
      try {
        const resp = await fetch('/api/analyze-floorplan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileDataBase64: base64,
            mimeType: file.type || 'image/png',
            fileName: file.name,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || 'Could not analyze floor plan.');
        }
        const normalized: FloorPlanExtraction = {
          ...(data as FloorPlanExtraction),
          confidence:
            data.confidence === 'High' || data.confidence === 'Medium' || data.confidence === 'Low'
              ? data.confidence
              : 'Medium',
        };
        setResult(normalized);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Floor plan scan failed. You can also load the sample preset below.'
        );
      } finally {
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLoadSamplePreset = () => {
    const sample: FloorPlanExtraction = {
      houseType: 'maisonette',
      bedrooms: 4,
      bathrooms: 3,
      livingSize: 'spacious',
      roofType: 'stone-coated',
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E0F12]/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-floorplan-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#16181D] p-6 text-[#F4F4F5] shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#F59E0B]" />
            <h3 id="ai-floorplan-title" className="text-base font-bold text-[#F4F4F5]">
              Upload Floor Plan (PDF or WhatsApp Photo)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#1F222A] hover:text-[#F4F4F5]"
            aria-label="Close AI Floor Plan modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-[#A1A1AA] leading-relaxed">
          Upload an architectural floor plan (PNG, JPG, WEBP, or PDF) to extract house type,
          estimated area (m²), bedrooms, bathrooms, roof style, and confidence level into Quote
          Studio—every field remains editable.
        </p>

        {!isOnline && (
          <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0B0C0F] px-3.5 py-2.5 text-xs font-semibold text-[#F59E0B]">
            <WifiOff className="h-4 w-4 shrink-0 text-[#F59E0B]" />
            <span>Online connection required for AI scan/quote check</span>
          </div>
        )}

        <label
          className={`flex flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center transition ${
            !isOnline || loading
              ? 'cursor-not-allowed border-white/[0.08] bg-[#0B0C0F] opacity-60'
              : 'cursor-pointer border-white/[0.16] bg-[#0B0C0F] hover:border-[#F59E0B]/60 hover:bg-[#1C1F26]'
          }`}
        >
          {loading ? (
            <>
              <Loader2 className="h-7 w-7 animate-spin text-[#F59E0B] mb-2" />
              <span className="text-xs font-bold text-[#F4F4F5]">
                Scanning {fileName || 'floor plan'}...
              </span>
            </>
          ) : (
            <>
              <FileUp className="h-7 w-7 text-[#F59E0B] mb-2" />
              <span className="text-xs font-bold text-[#F4F4F5]">
                Click to Upload Floor Plan (PNG, JPG, PDF)
              </span>
              <span className="text-[11px] text-[#A1A1AA] mt-1">
                {fileName ? `Last selected: ${fileName}` : 'Up to 5 MB drawing (10 scans/hr)'}
              </span>
            </>
          )}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            className="hidden"
            onChange={handleFileChange}
            disabled={loading || !isOnline}
          />
        </label>

        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        {result && (
          <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0F] p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-[#10B981] font-mono-nums">
                AI Detected Specs (~{result.estimatedAreaSqm} m²)
              </div>
              <span
                className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                  result.confidence === 'High'
                    ? 'bg-[#10B981]/[0.12] text-[#10B981]'
                    : result.confidence === 'Medium'
                    ? 'bg-[#F59E0B]/[0.14] text-[#F59E0B]'
                    : 'bg-rose-500/15 text-rose-300'
                }`}
              >
                Confidence: {result.confidence}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[#A1A1AA]">
              <div>
                Type: <strong className="capitalize text-[#F4F4F5]">{result.houseType}</strong>
              </div>
              <div>
                Rooms:{' '}
                <strong className="text-[#F4F4F5]">
                  {result.bedrooms} Bed / {result.bathrooms} Bath
                </strong>
              </div>
              <div>
                Living: <strong className="capitalize text-[#F4F4F5]">{result.livingSize}</strong>
              </div>
              <div>
                Roof: <strong className="text-[#F4F4F5]">{result.roofType}</strong>
              </div>
            </div>
            <p className="text-[#A1A1AA]">{result.structuralNotes}</p>
            <button
              type="button"
              onClick={() => {
                onApplySpecs(result);
                onClose();
              }}
              className="w-full rounded-xl bg-[#10B981]/[0.15] px-4 py-2 text-xs font-bold text-[#10B981] hover:bg-[#10B981]/[0.24] transition"
            >
              Apply Extracted Specs &amp; Confirm Site Details →
            </button>
          </div>
        )}

        <div className="border-t border-white/[0.08] pt-3 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
            Or test offline with a Kenyan drawing preset
          </div>
          <button
            type="button"
            onClick={handleLoadSamplePreset}
            className="w-full rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-bold text-[#0E0F12] hover:bg-[#D97706] transition"
          >
            Load 4-Bed Maisonette Sample (158 m²) →
          </button>
        </div>
      </div>
    </div>
  );
};
