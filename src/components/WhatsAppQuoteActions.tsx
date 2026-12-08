import React from 'react';
import { Lock, MessageCircle, Share2 } from 'lucide-react';
import { getWhatsAppShareLinks, type QuoteWhatsAppSummary } from '../lib/whatsappShare';

interface WhatsAppQuoteActionsProps {
  summary: QuoteWhatsAppSummary;
  isPaid: boolean;
  clientPhone?: string | null;
  onRequirePayment?: () => void;
  compact?: boolean;
  className?: string;
}

export const WhatsAppQuoteActions: React.FC<WhatsAppQuoteActionsProps> = ({
  summary,
  isPaid,
  clientPhone,
  onRequirePayment,
  compact = false,
  className = '',
}) => {
  const { sendToMyWhatsAppUrl, shareViaWhatsAppUrl } = getWhatsAppShareLinks(
    summary,
    clientPhone
  );

  const btnPadding = compact ? 'px-3 py-2 text-xs sm:text-sm' : 'px-4 py-2.5 text-sm';

  if (!isPaid) {
    return (
      <div className={`space-y-1.5 ${className}`}>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-disabled="true"
            onClick={() => onRequirePayment?.()}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#C8BFAF] bg-[#E3DAC9] ${btnPadding} font-semibold text-[#78716C] hover:border-[#D97706] hover:text-[#1C1917] transition whitespace-nowrap`}
          >
            <Lock className="h-3.5 w-3.5 shrink-0 text-amber-800" />
            Send to My WhatsApp
          </button>
          <button
            type="button"
            aria-disabled="true"
            onClick={() => onRequirePayment?.()}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#C8BFAF] bg-[#E3DAC9] ${btnPadding} font-semibold text-[#78716C] hover:border-[#D97706] hover:text-[#1C1917] transition whitespace-nowrap`}
          >
            <Lock className="h-3.5 w-3.5 shrink-0 text-amber-800" />
            Share via WhatsApp
          </button>
        </div>
        <p className="text-xs sm:text-sm text-[#57534E]">
          Complete Paystack checkout first to unlock WhatsApp quote sharing.
        </p>
      </div>
    );
  }

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <a
        href={sendToMyWhatsAppUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 ${btnPadding} font-bold text-[#FAF7F2] hover:bg-emerald-800 transition whitespace-nowrap`}
      >
        <MessageCircle className="h-4 w-4 shrink-0" />
        Send to My WhatsApp
      </a>
      <a
        href={shareViaWhatsAppUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#C8BFAF] bg-[#F4EFE6] ${btnPadding} font-semibold text-[#1C1917] hover:bg-[#DFD5C3] transition whitespace-nowrap`}
      >
        <Share2 className="h-4 w-4 shrink-0 text-emerald-700" />
        Share via WhatsApp
      </a>
    </div>
  );
};
