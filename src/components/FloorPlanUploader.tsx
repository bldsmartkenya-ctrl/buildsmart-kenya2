import React, { useState } from 'react';
import { FileUp, Loader2, Sparkles, X } from 'lucide-react';
import type { FinishTierId, HouseTypeId, LivingSizeId, RoofTypeId } from '../data/kenyaCatalog';

export interface FloorPlanExtraction {
  houseType: HouseTypeId;
  bedrooms: number;
  bathrooms: number;
  livingSize: LivingSizeId;
  roofType: RoofTypeId;
  finishTier: FinishTierId;
  estimatedAreaSqm: number;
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FloorPlanExtraction | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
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
        setResult(data as FloorPlanExtraction);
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
      structuralNotes:
        '4-Bed Maisonette sample (~158 m²): Double-storey suspended slab with spacious lounge/dining and stone-coated pitched roof.',
    };
    onApplySpecs(sample);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-floorplan-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-600" />
            <h3 id="ai-floorplan-title" className="text-base font-bold text-slate-900">
              AI Floor Plan Auto-Fill
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close AI Floor Plan modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Upload an architectural floor plan (PNG, JPG, WEBP, or PDF) to extract bedrooms, bathrooms,
          living area, roof style, and finish specs directly into Space Builder.
        </p>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-amber-300 bg-amber-50/40 p-6 text-center transition hover:bg-amber-50">
          {loading ? (
            <>
              <Loader2 className="h-7 w-7 animate-spin text-amber-600 mb-2" />
              <span className="text-xs font-bold text-slate-800">
                Scanning {fileName || 'floor plan'}...
              </span>
            </>
          ) : (
            <>
              <FileUp className="h-7 w-7 text-amber-600 mb-2" />
              <span className="text-xs font-bold text-slate-800">
                Click to Upload Floor Plan (PNG, JPG, PDF)
              </span>
              <span className="text-[11px] text-slate-500 mt-1">
                {fileName ? `Last selected: ${fileName}` : 'Up to 5 MB drawing (10 scans/hr)'}
              </span>
            </>
          )}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            className="hidden"
            onChange={handleFileChange}
            disabled={loading}
          />
        </label>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        )}

        {result && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5 text-xs">
            <div className="font-bold text-emerald-900">
              Extracted Plan Specs (~{result.estimatedAreaSqm} m²)
            </div>
            <div className="grid grid-cols-2 gap-2 text-slate-700">
              <div>
                Type: <strong className="capitalize">{result.houseType}</strong>
              </div>
              <div>
                Rooms: <strong>{result.bedrooms} Bed / {result.bathrooms} Bath</strong>
              </div>
              <div>
                Living: <strong className="capitalize">{result.livingSize}</strong>
              </div>
              <div>
                Roof: <strong>{result.roofType}</strong>
              </div>
            </div>
            <p className="text-slate-600">{result.structuralNotes}</p>
            <button
              type="button"
              onClick={() => {
                onApplySpecs(result);
                onClose();
              }}
              className="w-full rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              Apply Extracted Specs to Space Builder →
            </button>
          </div>
        )}

        <div className="border-t border-slate-100 pt-3 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Or test with a Kenyan drawing preset
          </div>
          <button
            type="button"
            onClick={handleLoadSamplePreset}
            className="w-full rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-700"
          >
            Load 4-Bed Maisonette Sample (158 m²) →
          </button>
        </div>
      </div>
    </div>
  );
};
