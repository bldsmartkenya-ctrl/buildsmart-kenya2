import React from 'react';
import { BRAND_CONFIG } from '../config/brand';
import { PDF_BOQ_DISCLAIMER } from '../config/disclaimers';

interface PrivacyTermsPageProps {
  onOpenWorkspace: () => void;
  onOpenQuoteStudio: () => void;
}

export const PrivacyTermsPage: React.FC<PrivacyTermsPageProps> = ({
  onOpenWorkspace,
  onOpenQuoteStudio,
}) => {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 space-y-6 text-[#57534E]">
      <header className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/94 backdrop-blur-md p-6 shadow-sm space-y-1.5">
        <h1 className="text-2xl font-bold text-[#1C1917]">
          Privacy Policy &amp; Terms of Use
        </h1>
        <p className="text-xs text-[#57534E]">
          Effective December 2026 · {BRAND_CONFIG.appName}
        </p>
      </header>

      <section className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/94 backdrop-blur-md p-6 space-y-2 shadow-sm">
        <h2 className="text-base font-bold text-[#1C1917]">
          1. Privacy (Kenya Data Protection Act, 2019)
        </h2>
        <p className="text-sm leading-relaxed text-[#57534E]">
          We collect only the email address you enter at checkout to send Paystack payment
          receipts and enable self-serve file recovery in <strong className="text-[#1C1917]">Workspace</strong>. Uploaded
          floor plans and hardware quotes are processed ephemerally via the Gemini API solely to
          extract dimensions or prices and are not permanently stored, sold, or shared.
        </p>
      </section>

      <section className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/94 backdrop-blur-md p-6 space-y-2 shadow-sm">
        <h2 className="text-base font-bold text-[#1C1917]">
          2. Digital Goods &amp; Refund Policy
        </h2>
        <p className="text-sm leading-relaxed text-[#57534E]">
          Quote PDFs and Excel (<code className="text-[#1C1917]">.xlsx</code>) toolkits are generated immediately upon M-Pesa
          or Card confirmation. All digital sales are final once accessed. You can re-download
          unlocked files anytime in{' '}
          <button
            type="button"
            onClick={onOpenWorkspace}
            className="font-semibold text-amber-800 underline hover:text-amber-900"
          >
            Workspace
          </button>{' '}
          or contact{' '}
          <a
            href={`mailto:${BRAND_CONFIG.supportEmail}`}
            className="font-semibold text-amber-800 underline hover:text-amber-900"
          >
            {BRAND_CONFIG.supportEmail}
          </a>{' '}
          with your Paystack receipt if a download fails.
        </p>
      </section>

      <section className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/94 backdrop-blur-md p-6 space-y-3 shadow-sm">
        <h2 className="text-base font-bold text-[#1C1917]">
          3. Professional Scope (Cap 525 / BORAQS)
        </h2>
        <p className="text-sm leading-relaxed text-[#57534E]">
          {PDF_BOQ_DISCLAIMER}
        </p>
        <div className="pt-1">
          <button
            type="button"
            onClick={onOpenQuoteStudio}
            className="rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#1C1917] hover:bg-[#D97706] transition"
          >
            Open Quote Studio →
          </button>
        </div>
      </section>
    </main>
  );
};
