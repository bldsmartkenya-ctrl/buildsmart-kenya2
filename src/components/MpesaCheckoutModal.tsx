import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { fmtKsh, PRODUCTS, type ProductId } from '../data/kenyaCatalog';
import { ensurePaystackPopLoaded, fetchRuntimeConfig } from '../lib/paystackInline';
import type { QuoteWhatsAppSummary } from '../lib/whatsappShare';
import { WhatsAppQuoteActions } from './WhatsAppQuoteActions';

function getPaystackShopFallbackUrl(productId: ProductId, email: string): string {
  const base =
    productId === 'single-quote'
      ? BRAND_CONFIG.paystackLinks.tier350
      : BRAND_CONFIG.paystackLinks.tier1000;
  const cleanEmail = email.trim();
  if (!cleanEmail) return base;
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}email=${encodeURIComponent(cleanEmail)}`;
}

export interface VerifiedPurchaseResult {
  receiptRef: string;
  email: string;
  phone?: string;
  customerName?: string;
  productId: ProductId;
  productTitle: string;
  amountKsh: number;
  paymentMethod: 'mpesa' | 'card';
}

interface MpesaCheckoutModalProps {
  isOpen: boolean;
  productId: ProductId;
  emailDefault: string;
  phoneDefault?: string;
  customerNameDefault?: string;
  partnerRef?: string;
  quoteSummary?: QuoteWhatsAppSummary;
  onClose: () => void;
  onPurchaseComplete: (receipt: VerifiedPurchaseResult) => Promise<void> | void;
  onRedownload?: (receipt: VerifiedPurchaseResult) => void;
}

export const MpesaCheckoutModal: React.FC<MpesaCheckoutModalProps> = ({
  isOpen,
  productId,
  emailDefault,
  phoneDefault = '',
  customerNameDefault = '',
  partnerRef,
  quoteSummary,
  onClose,
  onPurchaseComplete,
  onRedownload,
}) => {
  const [channel, setChannel] = useState<'mpesa' | 'card'>('mpesa');
  const [customerName, setCustomerName] = useState(customerNameDefault);
  const [email, setEmail] = useState(emailDefault);
  const [phone, setPhone] = useState(phoneDefault);

  const [runtimePublicKey, setRuntimePublicKey] = useState('');
  const [previewSession, setPreviewSession] = useState<{
    reference: string;
    message: string;
  } | null>(null);
  const [confirmedReceipt, setConfirmedReceipt] = useState<VerifiedPurchaseResult | null>(null);

  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const product = PRODUCTS[productId];

  useEffect(() => {
    if (!isOpen) return;
    setEmail(emailDefault || '');
    setPhone(phoneDefault || '');
    setCustomerName(customerNameDefault || '');
    setError(null);
    setPreviewSession(null);
    setConfirmedReceipt(null);
    setLoading(false);
    setVerifying(false);

    let active = true;
    void fetchRuntimeConfig().then((cfg) => {
      if (!active) return;
      if (cfg.publicKey) setRuntimePublicKey(cfg.publicKey);
    });
    return () => {
      active = false;
    };
  }, [isOpen, emailDefault, phoneDefault, customerNameDefault, productId]);

  if (!isOpen) return null;

  const verifyReferenceAndUnlock = async (reference: string) => {
    setError(null);
    setVerifying(true);
    setLoading(true);
    try {
      const resp = await fetch('/api/paystack/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reference,
          email: email.trim(),
          productId,
          paymentMethod: channel,
        }),
      });
      const data = (await resp.json()) as {
        verified?: boolean;
        receiptRef?: string;
        email?: string;
        productId?: string;
        productTitle?: string;
        amountKsh?: number;
        paymentMethod?: 'mpesa' | 'card';
        error?: string;
      };
      if (!resp.ok || !data.verified) {
        throw new Error(data.error || 'Payment verification failed.');
      }

      const result: VerifiedPurchaseResult = {
        receiptRef: data.receiptRef || reference,
        email: data.email || email.trim(),
        phone: phone.trim() || undefined,
        customerName: customerName.trim() || undefined,
        productId: (data.productId || productId) as ProductId,
        productTitle: data.productTitle || product.title,
        amountKsh: Number(data.amountKsh) || product.priceKsh,
        paymentMethod: data.paymentMethod || channel,
      };

      await onPurchaseComplete(result);
      setPreviewSession(null);
      setConfirmedReceipt(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify payment.');
    } finally {
      setVerifying(false);
      setLoading(false);
    }
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid email address for your Paystack receipt.');
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch('/api/paystack/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId,
          email: cleanEmail,
          phone: channel === 'mpesa' && phone.trim() ? phone.trim() : undefined,
          channel,
          partnerRef: partnerRef || undefined,
          flow: 'inline',
        }),
      });
      const data = (await resp.json()) as {
        mode?: 'inline' | 'paystack' | 'preview';
        reference?: string;
        publicKey?: string;
        channels?: string[];
        message?: string;
        error?: string;
      };
      if (!resp.ok || !data.reference) {
        throw new Error(data.error || 'Could not initialize Paystack checkout.');
      }

      const activeKey = (data.publicKey || runtimePublicKey || '').trim();

      if (activeKey && (data.mode === 'inline' || data.mode === 'paystack')) {
        const PaystackPop = await ensurePaystackPopLoaded();
        const popup = new PaystackPop();
        popup.newTransaction({
          key: activeKey,
          email: cleanEmail,
          amount: Math.round(product.priceKsh * 100),
          currency: 'KES',
          ref: data.reference,
          channels:
            data.channels && data.channels.length > 0
              ? data.channels
              : channel === 'mpesa'
              ? ['mobile_money']
              : ['card'],
          metadata: {
            productId,
            productTitle: product.title,
            partnerRef: partnerRef || undefined,
            quoteNumber: quoteSummary?.quoteReference,
            county: quoteSummary?.countyName,
            customerName: customerName.trim() || undefined,
            phone: phone.trim() || undefined,
          },
          onSuccess: (transaction) => {
            const refToVerify = transaction?.reference || transaction?.trxref || data.reference!;
            void verifyReferenceAndUnlock(refToVerify);
          },
          onCancel: () => {
            setLoading(false);
          },
        });
        return;
      }

      // Preview mode fallback when live Paystack public key is not configured in preview runtime
      setPreviewSession({
        reference: data.reference,
        message:
          data.message ||
          `Preview checkout ready for ${cleanEmail} (${fmtKsh(product.priceKsh)}).`,
      });
      setLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout initialization failed.');
      setLoading(false);
    }
  };

  const paidWhatsAppSummary: QuoteWhatsAppSummary | null = confirmedReceipt
    ? {
        quoteReference: confirmedReceipt.receiptRef,
        projectOrTrade: quoteSummary?.projectOrTrade || confirmedReceipt.productTitle,
        countyName: quoteSummary?.countyName || 'Kenya',
        finishTierLabel: quoteSummary?.finishTierLabel,
        materialsTotalKsh: quoteSummary?.materialsTotalKsh ?? 0,
        labourTotalKsh: quoteSummary?.labourTotalKsh ?? 0,
        grandTotalKsh: quoteSummary?.grandTotalKsh || confirmedReceipt.amountKsh,
        paymentStatus: `Paid (${confirmedReceipt.paymentMethod === 'mpesa' ? 'M-Pesa' : 'Card'} · ${confirmedReceipt.receiptRef})`,
      }
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6] p-6 text-[#1C1917] shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-[#D6CEC0] pb-3">
          <div>
            <h3 id="checkout-modal-title" className="text-base font-bold text-[#1C1917]">
              {confirmedReceipt
                ? 'Payment Verified & Unlocked'
                : 'Paystack On-Site Checkout (M-Pesa / Card · KES)'}
            </h3>
            <p className="text-xs text-[#57534E]">
              {confirmedReceipt
                ? 'Your file is unlocked on screen and your receipt is saved.'
                : 'Complete payment right inside this window without leaving your quote.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#78716C] hover:bg-[#EAE2D3] hover:text-[#1C1917]"
            aria-label="Close checkout"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {confirmedReceipt ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-700/25 bg-emerald-600/12 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>Payment Confirmed — {fmtKsh(confirmedReceipt.amountKsh)}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                <div>
                  <span className="block text-[11px] text-[#57534E]">Receipt Reference</span>
                  <strong className="font-mono-nums text-[#1C1917]">
                    {confirmedReceipt.receiptRef}
                  </strong>
                </div>
                <div>
                  <span className="block text-[11px] text-[#57534E]">Payment Method</span>
                  <strong className="text-[#1C1917]">
                    {confirmedReceipt.paymentMethod === 'mpesa' ? 'M-Pesa Mobile Money' : 'Card'}
                  </strong>
                </div>
                <div className="col-span-2">
                  <span className="block text-[11px] text-[#57534E]">Unlocked Item</span>
                  <strong className="text-[#1C1917]">{confirmedReceipt.productTitle}</strong>
                </div>
              </div>
            </div>

            {onRedownload && (
              <button
                type="button"
                onClick={() => onRedownload(confirmedReceipt)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-[#1C1917] hover:bg-[#D97706] transition"
              >
                <Download className="h-4 w-4" />
                Download {confirmedReceipt.productId === 'single-quote' ? 'PDF' : 'Toolkit'} Again ↓
              </button>
            )}

            {paidWhatsAppSummary && (
              <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-3.5 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
                  Send Paid Quote to Your WhatsApp
                </div>
                <WhatsAppQuoteActions
                  summary={paidWhatsAppSummary}
                  isPaid={true}
                  clientPhone={confirmedReceipt.phone || phone}
                />
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-4 py-2.5 text-xs font-semibold text-[#1C1917] hover:bg-[#DFD5C3] transition"
            >
              Done — Return to Quote
            </button>
          </div>
        ) : (
          <>
            {/* Item Summary */}
            <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-3.5 space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                Selected Item
              </div>
              <div className="text-sm font-bold text-[#1C1917]">{product.title}</div>
              <div className="text-base font-extrabold text-amber-800 font-mono-nums tabular-nums">
                {fmtKsh(product.priceKsh)}
              </div>
            </div>

            {/* Channel Tabs */}
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#E3DAC9] p-1 border border-[#D6CEC0]">
              <button
                type="button"
                disabled={loading || verifying}
                onClick={() => {
                  setChannel('mpesa');
                  setPreviewSession(null);
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
                  channel === 'mpesa'
                    ? 'bg-[#F4EFE6] text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5 text-emerald-700" />
                M-Pesa Mobile Money
              </button>
              <button
                type="button"
                disabled={loading || verifying}
                onClick={() => {
                  setChannel('card');
                  setPreviewSession(null);
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
                  channel === 'card'
                    ? 'bg-[#F4EFE6] text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <CreditCard className="h-3.5 w-3.5 text-amber-800" />
                Card Checkout
              </button>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-700/25 bg-rose-600/10 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                {error}
              </div>
            )}

            {verifying && (
              <div className="flex items-center gap-2.5 rounded-xl border border-emerald-700/25 bg-emerald-600/12 px-4 py-3 text-xs font-semibold text-emerald-900">
                <Loader2 className="h-4 w-4 animate-spin shrink-0 text-emerald-700" />
                <span>Verifying your Paystack transaction &amp; unlocking your file...</span>
              </div>
            )}

            {!previewSession ? (
              <form onSubmit={handlePaySubmit} className="space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#57534E] mb-1">
                      Full Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Jane Wanjiku"
                      className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#57534E] mb-1">
                      {channel === 'mpesa' ? 'Safaricom M-Pesa Phone' : 'Phone Number (Optional)'}
                    </label>
                    <input
                      type="tel"
                      required={channel === 'mpesa'}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0712 345 678"
                      className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-2 text-sm font-mono-nums text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    Receipt Email (for Paystack &amp; Workspace recovery)
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || verifying}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-[#1C1917] hover:bg-[#D97706] disabled:opacity-60 transition"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {runtimePublicKey
                    ? `Pay ${fmtKsh(product.priceKsh)} with Paystack Popup →`
                    : `Continue (${fmtKsh(product.priceKsh)}) →`}
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-amber-700/25 bg-amber-500/10 p-3.5 space-y-1.5 text-xs text-[#1C1917]">
                  <div className="font-bold text-amber-900">
                    Preview Checkout Ready (No Live Key Configured)
                  </div>
                  <p className="text-[#57534E]">{previewSession.message}</p>
                  <div className="font-mono-nums text-[11px] font-semibold text-[#1C1917]">
                    Ref: {previewSession.reference}
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setPreviewSession(null)}
                    className="rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-2.5 text-xs font-semibold text-[#1C1917] hover:bg-[#DFD5C3] transition"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void verifyReferenceAndUnlock(previewSession.reference)}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-[#FAF7F2] hover:bg-emerald-800 disabled:opacity-60 transition"
                  >
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    Verify Preview &amp; Unlock Download →
                  </button>
                </div>

                <a
                  href={getPaystackShopFallbackUrl(productId, email)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-2 text-[11px] font-semibold text-[#1C1917] hover:bg-[#DFD5C3] transition"
                >
                  Open Direct Paystack Shop Link
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </>
        )}

        <div className="flex items-center gap-2 border-t border-[#D6CEC0] pt-3 text-[11px] text-[#78716C]">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
          <span>
            Verified on-site via Paystack Inline &amp; `/api/paystack/verify`.
          </span>
        </div>
      </div>
    </div>
  );
};
