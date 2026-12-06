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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E0F12]/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qs-review-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#16181D] p-6 text-[#F4F4F5] shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#F59E0B]" />
            <h3 id="qs-review-modal-title" className="text-base font-bold text-[#F4F4F5]">
              Request a BORAQS-Registered QS Review
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#1F222A] hover:text-[#F4F4F5]"
            aria-label="Close QS review modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-[#A1A1AA] leading-relaxed">
          Need a <strong className="text-[#F4F4F5]">Stamped BOQ</strong> for bank mortgage appraisal, county building
          approvals, or an on-site structural valuation? Share your project details below.
        </p>

        {submittedRef ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#10B981]/[0.12] p-4 space-y-1.5 text-xs">
              <div className="flex items-center gap-2 font-bold text-[#10B981]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>QS Review Request Saved ({submittedRef})</span>
              </div>
              <p className="text-[#A1A1AA]">
                We received your details for <strong className="text-[#F4F4F5]">{selectedCounty.name}</strong> ({projectType}
                ). Optionally open WhatsApp below to share drawings immediately.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#10B981]/[0.15] px-4 py-2.5 text-xs font-bold text-[#10B981] hover:bg-[#10B981]/[0.24] transition"
              >
                {BRAND_CONFIG.whatsappDisplay} — Send Project Brief
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/[0.12] bg-[#1F222A] px-4 py-2.5 text-xs font-semibold text-[#F4F4F5] hover:bg-[#262A33] transition"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="block text-xs font-semibold text-[#A1A1AA] mb-1">Full Name</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Jane Wanjiku"
                  className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] placeholder:text-[#A1A1AA]/60 focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                  WhatsApp / Phone
                </span>
                <input
                  type="tel"
                  required
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  placeholder="+254 712 345 678"
                  className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm font-mono-nums text-[#F4F4F5] placeholder:text-[#A1A1AA]/60 focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="block text-xs font-semibold text-[#A1A1AA] mb-1">County</span>
                <select
                  value={countyCode}
                  onChange={(e) => setCountyCode(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                >
                  {COUNTIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                  Project Type
                </span>
                <input
                  type="text"
                  required
                  value={projectType}
                  onChange={(e) => setProjectType(e.target.value)}
                  placeholder="e.g. 3-Bed Bungalow / Bank BOQ"
                  className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] placeholder:text-[#A1A1AA]/60 focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                />
              </label>
            </div>

            {savedProjects.length > 0 && (
              <label className="block">
                <span className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                  Saved Quote ID (Optional)
                </span>
                <select
                  value={savedQuoteId}
                  onChange={(e) => setSavedQuoteId(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-xs text-[#F4F4F5] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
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
              <span className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                Scope Needed (Optional)
              </span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Stamped bank loan BOQ for Kiambu plot, or site valuation visit"
                className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-xs text-[#F4F4F5] placeholder:text-[#A1A1AA]/60 focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
              />
            </label>

            {error && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0E0F12] hover:bg-[#D97706] disabled:opacity-60 transition"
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
