import React, { useEffect, useState } from 'react';
import {
  CreditCard,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { fmtKsh, PRODUCTS, type ProductId } from '../data/kenyaCatalog';

function getPaystackShopFallbackUrl(productId: ProductId, email: string): string {
  const base =
    productId === 'single-quote'
      ? BRAND_CONFIG.paystackLinks.tier350
      : productId === 'trade-material-calc'
      ? BRAND_CONFIG.paystackLinks.tier1000
      : BRAND_CONFIG.paystackLinks.tier1000;
  const cleanEmail = email.trim();
  if (!cleanEmail) return base;
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}email=${encodeURIComponent(cleanEmail)}`;
}

export interface VerifiedPurchaseResult {
  receiptRef: string;
  email: string;
  productId: ProductId;
  productTitle: string;
  amountKsh: number;
  paymentMethod: 'mpesa' | 'card';
}

interface MpesaCheckoutModalProps {
  isOpen: boolean;
  productId: ProductId;
  emailDefault: string;
  partnerRef?: string;
  onClose: () => void;
  onPurchaseComplete: (receipt: VerifiedPurchaseResult) => Promise<void> | void;
}

export const MpesaCheckoutModal: React.FC<MpesaCheckoutModalProps> = ({
  isOpen,
  productId,
  emailDefault,
  partnerRef,
  onClose,
  onPurchaseComplete,
}) => {
  const [channel, setChannel] = useState<'mpesa' | 'card'>('mpesa');
  const [email, setEmail] = useState(emailDefault);
  const [phone, setPhone] = useState('0712 345 678');

  const [pendingTx, setPendingTx] = useState<{
    reference: string;
    mode: 'paystack' | 'preview';
    authorizationUrl?: string;
    message: string;
  } | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const product = PRODUCTS[productId];

  useEffect(() => {
    if (isOpen) {
      setEmail(emailDefault || '');
      setError(null);
      setPendingTx(null);
      setLoading(false);
    }
  }, [isOpen, emailDefault, productId]);

  if (!isOpen) return null;

  const handleInitializePaystack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const resp = await fetch('/api/paystack/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId,
          email,
          phone: channel === 'mpesa' ? phone : undefined,
          channel,
          partnerRef: partnerRef || undefined,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not initialize Paystack checkout.');
      }
      setPendingTx({
        reference: data.reference,
        mode: data.mode,
        authorizationUrl: data.authorizationUrl,
        message: data.message,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout initialization failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPayment = async () => {
    if (!pendingTx) return;
    setError(null);
    setLoading(true);
    try {
      const resp = await fetch('/api/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reference: pendingTx.reference,
          email,
          productId,
          paymentMethod: channel,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Payment verification failed.');
      }
      await onPurchaseComplete({
        receiptRef: data.receiptRef,
        email: data.email,
        productId: data.productId as ProductId,
        productTitle: data.productTitle,
        amountKsh: data.amountKsh,
        paymentMethod: data.paymentMethod,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify payment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E0F12]/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#16181D] p-6 text-[#F4F4F5] shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <div>
            <h3 id="checkout-modal-title" className="text-base font-bold text-[#F4F4F5]">
              Paystack Checkout (M-Pesa / Card · KES)
            </h3>
            <p className="text-xs text-[#A1A1AA]">
              Verified via Paystack &amp; releases PDF / Excel (.xlsx) immediately
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#1F222A] hover:text-[#F4F4F5]"
            aria-label="Close checkout"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Item Summary */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0F] p-3.5 space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
            Selected Item
          </div>
          <div className="text-sm font-bold text-[#F4F4F5]">{product.title}</div>
          <div className="text-base font-extrabold text-[#F59E0B] font-mono-nums">
            {fmtKsh(product.priceKsh)}
          </div>
        </div>

        {/* Channel Tabs */}
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#0B0C0F] p-1 border border-white/[0.08]">
          <button
            type="button"
            onClick={() => {
              setChannel('mpesa');
              setPendingTx(null);
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
              channel === 'mpesa'
                ? 'bg-[#1F222A] text-[#F4F4F5] shadow-xs'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5 text-[#10B981]" />
            M-Pesa Mobile Money
          </button>
          <button
            type="button"
            onClick={() => {
              setChannel('card');
              setPendingTx(null);
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
              channel === 'card'
                ? 'bg-[#1F222A] text-[#F4F4F5] shadow-xs'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            <CreditCard className="h-3.5 w-3.5 text-[#F59E0B]" />
            Card Checkout
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-200">
            {error}
          </div>
        )}

        {!pendingTx ? (
          <form onSubmit={handleInitializePaystack} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                Receipt Email (for Paystack &amp; Workspace recovery)
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] placeholder:text-[#A1A1AA]/60 focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
              />
            </div>

            {channel === 'mpesa' && (
              <div>
                <label className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                  Safaricom M-Pesa Number
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0712 345 678"
                  className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm font-mono-nums text-[#F4F4F5] placeholder:text-[#A1A1AA]/60 focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-[#0E0F12] hover:bg-[#D97706] disabled:opacity-60 transition"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Continue to Paystack ({fmtKsh(product.priceKsh)}) →
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#10B981]/[0.12] p-3.5 space-y-1.5 text-xs text-[#F4F4F5]">
              <div className="font-bold text-[#10B981]">Paystack Reference Ready</div>
              <p className="text-[#A1A1AA]">{pendingTx.message}</p>
              <div className="font-mono-nums text-[11px] font-semibold text-[#F4F4F5]">
                Ref: {pendingTx.reference}
              </div>
              {pendingTx.mode === 'preview' && (
                <p className="text-[11px] text-[#10B981] pt-0.5">
                  Preview mode active (no live PAYSTACK_SECRET_KEY configured on this runtime).
                </p>
              )}
            </div>

            {pendingTx.authorizationUrl && (
              <a
                href={pendingTx.authorizationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-bold text-[#0E0F12] hover:bg-[#D97706] transition"
              >
                Open Paystack Payment Page
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}

            <a
              href={getPaystackShopFallbackUrl(productId, email)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#1F222A] px-3 py-2 text-[11px] font-semibold text-[#F4F4F5] hover:bg-[#262A33] transition"
            >
              Backup: Open Direct Paystack Shop Link
              <ExternalLink className="h-3 w-3" />
            </a>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPendingTx(null)}
                className="rounded-xl border border-white/[0.12] bg-[#1F222A] px-3 py-2.5 text-xs font-semibold text-[#F4F4F5] hover:bg-[#262A33] transition"
              >
                Back
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleVerifyPayment}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#10B981]/[0.15] px-4 py-2.5 text-sm font-bold text-[#10B981] hover:bg-[#10B981]/[0.24] disabled:opacity-60 transition"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Verify Payment &amp; Download →
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 border-t border-white/[0.08] pt-3 text-[11px] text-[#A1A1AA]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#10B981] shrink-0" />
          <span>
            Verified by `/api/verify-payment` &amp; Paystack HMAC-SHA512 webhooks.
          </span>
        </div>
      </div>
    </div>
  );
};
