import React, { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Loader2, ShieldCheck, X } from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { COUNTIES } from '../data/kenyaCatalog';
import {
  getFriendlyFirestoreErrorMessage,
  submitQsReviewRequest,
  type SavedProjectDoc,
} from '../lib/firebase';

interface QsReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultCountyCode: string;
  defaultProjectType: string;
  savedProjects: SavedProjectDoc[];
  onSubmittedToast: (msg: string) => void;
}

export const QsReviewModal: React.FC<QsReviewModalProps> = ({
  isOpen,
  onClose,
  defaultCountyCode,
  defaultProjectType,
  savedProjects,
  onSubmittedToast,
}) => {
  const [name, setName] = useState('');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [countyCode, setCountyCode] = useState(defaultCountyCode || '047');
  const [projectType, setProjectType] = useState(defaultProjectType || '3-Bedroom Bungalow');
  const [savedQuoteId, setSavedQuoteId] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCountyCode(defaultCountyCode || '047');
      setProjectType(defaultProjectType || '3-Bedroom Bungalow');
      setError(null);
      setSubmittedRef(null);
    }
  }, [isOpen, defaultCountyCode, defaultProjectType]);

  if (!isOpen) return null;

  const selectedCounty = COUNTIES.find((c) => c.code === countyCode) || COUNTIES[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Enter your full name or contact person.');
      return;
    }
    if (whatsappPhone.trim().length < 7) {
      setError('Enter a valid WhatsApp or phone number (e.g. +254 712 345 678).');
      return;
    }

    setSubmitting(true);
    try {
      const refId = await submitQsReviewRequest({
        name: name.trim(),
        whatsappPhone: whatsappPhone.trim(),
        countyCode: selectedCounty.code,
        countyName: selectedCounty.name,
        projectType: projectType.trim(),
        savedQuoteId: savedQuoteId || undefined,
        notes: notes.trim() || undefined,
      });
      setSubmittedRef(refId);
      onSubmittedToast('BORAQS QS review request logged. A QS advisor will reach out shortly.');
    } catch (err) {
      setError(
        getFriendlyFirestoreErrorMessage(
          err,
          'Could not submit your QS request right now. Please check your connection or message us on WhatsApp.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappUrl = `${BRAND_CONFIG.whatsappBaseUrl}?text=${encodeURIComponent(
    `Hello BuildSmart Kenya, I requested a BORAQS-Registered QS Review (${submittedRef || 'New'}).\nName: ${name}\nCounty: ${selectedCounty.name}\nProject: ${projectType}${
      savedQuoteId ? `\nSaved Quote ID: ${savedQuoteId}` : ''
    }`
  )}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qs-review-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6] p-6 text-[#1C1917] shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-[#D6CEC0] pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-amber-800" />
            <h3 id="qs-review-modal-title" className="text-lg font-bold text-[#1C1917]">
              Request a BORAQS-Registered QS Review
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#78716C] hover:bg-[#EAE2D3] hover:text-[#1C1917]"
            aria-label="Close QS review modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-sm text-[#44403C] leading-relaxed">
          Need a <strong className="text-[#1C1917]">Stamped BOQ</strong> for bank mortgage appraisal, county building
          approvals, or an on-site structural valuation? Share your project details below.
        </p>

        {submittedRef ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-700/25 bg-emerald-600/12 p-4 space-y-1.5 text-sm">
              <div className="flex items-center gap-2 font-bold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>QS Review Request Saved ({submittedRef})</span>
              </div>
              <p className="text-[#44403C]">
                We received your details for <strong className="text-[#1C1917]">{selectedCounty.name}</strong> ({projectType}
                ). Optionally open WhatsApp below to share drawings immediately.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-[#FAF7F2] hover:bg-emerald-800 transition"
              >
                {BRAND_CONFIG.whatsappDisplay} — Send Project Brief
                <ExternalLink className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-4 py-2.5 text-sm font-semibold text-[#1C1917] hover:bg-[#DFD5C3] transition"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="block text-sm font-semibold text-[#57534E] mb-1">Full Name</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Jane Wanjiku"
                  className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-base text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="block text-sm font-semibold text-[#57534E] mb-1">
                  WhatsApp / Phone
                </span>
                <input
                  type="tel"
                  required
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  placeholder="+254 712 345 678"
                  className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-base font-mono-nums text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="block text-sm font-semibold text-[#57534E] mb-1">County</span>
                <select
                  value={countyCode}
                  onChange={(e) => setCountyCode(e.target.value)}
                  className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-base text-[#1C1917] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                >
                  {COUNTIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="block text-sm font-semibold text-[#57534E] mb-1">
                  Project Type
                </span>
                <input
                  type="text"
                  required
                  value={projectType}
                  onChange={(e) => setProjectType(e.target.value)}
                  placeholder="e.g. 3-Bed Bungalow / Bank BOQ"
                  className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-base text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                />
              </label>
            </div>

            {savedProjects.length > 0 && (
              <label className="block">
                <span className="block text-sm font-semibold text-[#57534E] mb-1">
                  Saved Quote ID (Optional)
                </span>
                <select
                  value={savedQuoteId}
                  onChange={(e) => setSavedQuoteId(e.target.value)}
                  className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                >
                  <option value="">None selected</option>
                  {savedProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.id})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="block">
              <span className="block text-sm font-semibold text-[#57534E] mb-1">
                Scope Needed (Optional)
              </span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Stamped bank loan BOQ for Kiambu plot, or site valuation visit"
                className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
              />
            </label>

            {error && (
              <div className="rounded-xl border border-rose-700/25 bg-rose-600/10 px-3.5 py-2 text-sm text-rose-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm sm:text-base font-bold text-[#1C1917] hover:bg-[#D97706] disabled:opacity-60 transition"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Submitting Request...' : 'Submit Registered QS Review Request →'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
