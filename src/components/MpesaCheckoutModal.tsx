import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { fmtKsh, PRODUCTS, type ProductId } from '../data/kenyaCatalog';
import { ensurePaystackPopLoaded, fetchRuntimeConfig } from '../lib/paystackInline';
import type { AiScanQuotaInfo, PricingPlanSelection } from '../types/pricing';
import type { QuoteWhatsAppSummary } from '../lib/whatsappShare';
import { WhatsAppQuoteActions } from './WhatsAppQuoteActions';
import { trackCheckoutCompleted, trackCheckoutInitiated } from '../lib/analytics';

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
  quota?: AiScanQuotaInfo;
}

interface MpesaCheckoutModalProps {
  isOpen: boolean;
  productId: ProductId;
  planSelection?: PricingPlanSelection | null;
  emailDefault: string;
  phoneDefault?: string;
  customerNameDefault?: string;
  partnerRef?: string;
  hasSingleQuoteAccess?: boolean;
  priorSingleQuoteRef?: string;
  bundleActive?: boolean;
  quoteSummary?: QuoteWhatsAppSummary;
  promoCodeDefault?: string;
  onClose: () => void;
  onSwitchProduct?: (nextProductId: ProductId) => void;
  onPurchaseComplete: (receipt: VerifiedPurchaseResult) => Promise<void> | void;
  onRedownload?: (receipt: VerifiedPurchaseResult) => void;
}

export const MpesaCheckoutModal: React.FC<MpesaCheckoutModalProps> = ({
  isOpen,
  productId,
  planSelection,
  emailDefault,
  phoneDefault = '',
  customerNameDefault = '',
  partnerRef,
  promoCodeDefault = '',
  hasSingleQuoteAccess = false,
  priorSingleQuoteRef = '',
  bundleActive = false,
  quoteSummary,
  onClose,
  onSwitchProduct,
  onPurchaseComplete,
  onRedownload,
}) => {
  const [email, setEmail] = useState(emailDefault);
  const [phone, setPhone] = useState(phoneDefault);
  const [manualPriorRef, setManualPriorRef] = useState(priorSingleQuoteRef);

  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [showPromoField, setShowPromoField] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  const product = PRODUCTS[productId];
  const isEligibleForKdPromo =
    productId === 'builder-pass-30d' ||
    (planSelection && planSelection.productId === 'builder-pass-30d') ||
    (planSelection && planSelection.amount === 1550);

  const isPromoActive = Boolean(isEligibleForKdPromo && appliedPromo === 'KDHC20');
  const currentAmountKsh = isPromoActive
    ? 999
    : planSelection && planSelection.currency === 'KES'
    ? planSelection.amount
    : product.priceKsh;
  const displayPriceText = isPromoActive
    ? 'KSh 999'
    : planSelection
    ? planSelection.displayAmount
    : fmtKsh(product.priceKsh);

  const [runtimePublicKey, setRuntimePublicKey] = useState('');
  const [stkPushSession, setStkPushSession] = useState<{
    reference: string;
    phone: string;
    displayText: string;
  } | null>(null);
  const [hostedSession, setHostedSession] = useState<{
    reference: string;
    authorizationUrl: string;
    message: string;
  } | null>(null);
  const [previewSession, setPreviewSession] = useState<{
    reference: string;
    message: string;
  } | null>(null);
  const [confirmedReceipt, setConfirmedReceipt] = useState<VerifiedPurchaseResult | null>(null);

  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inferredMethod: 'mpesa' | 'card' = phone.trim() ? 'mpesa' : 'card';

  useEffect(() => {
    if (!isOpen) return;
    setEmail(emailDefault || '');
    setPhone(phoneDefault || '');
    setManualPriorRef(priorSingleQuoteRef || '');
    setError(null);
    setStkPushSession(null);
    setHostedSession(null);
    setPreviewSession(null);
    setConfirmedReceipt(null);
    setLoading(false);
    setVerifying(false);

    // Auto-apply KDHC20 promo from prop or URL (?promo=KDHC20 or ?utm_source=kdhc2026)
    let autoApplied = false;
    try {
      const sp = new URLSearchParams(window.location.search);
      const urlPromo = sp.get('promo')?.trim() || '';
      const utmSource = sp.get('utm_source')?.trim() || '';
      const targetPromo = (promoCodeDefault || urlPromo).trim().toUpperCase();
      if (
        (targetPromo === 'KDHC20' || utmSource.toLowerCase() === 'kdhc2026') &&
        isEligibleForKdPromo
      ) {
        autoApplied = true;
        setAppliedPromo('KDHC20');
        setPromoInput('KDHC20');
        setShowPromoField(true);
        setPromoError(null);
        window.gtag?.('event', 'apply_promo', { promo_code: 'KDHC20', value: 999 });
      } else {
        setAppliedPromo(null);
        setPromoInput('');
        setShowPromoField(false);
        setPromoError(null);
      }
    } catch {
      // ignore URL parsing errors
    }

    trackCheckoutInitiated({
      productId,
      amount: autoApplied ? 999 : (planSelection?.amount || product.priceKsh),
      currency: planSelection?.currency || 'KES',
      planLabel: autoApplied
        ? `${planSelection?.label || product.title} (KDHC20 Promo)`
        : planSelection?.label || product.title,
      partnerRef,
    });

    let active = true;
    void fetchRuntimeConfig().then((cfg) => {
      if (!active) return;
      if (cfg.publicKey) setRuntimePublicKey(cfg.publicKey);
    });
    return () => {
      active = false;
    };
  }, [
    isOpen,
    emailDefault,
    phoneDefault,
    priorSingleQuoteRef,
    productId,
    planSelection,
    product.priceKsh,
    product.title,
    partnerRef,
    promoCodeDefault,
    isEligibleForKdPromo,
  ]);

  const handleApplyPromo = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = promoInput.trim().toUpperCase();
    if (clean === 'KDHC20') {
      if (isEligibleForKdPromo) {
        setAppliedPromo('KDHC20');
        setPromoError(null);
        window.gtag?.('event', 'apply_promo', { promo_code: 'KDHC20', value: 999 });
      } else {
        setPromoError('KDHC20 applies to the KSh 1,550 All-Access Pass only.');
      }
    } else {
      setPromoError('Invalid promo code');
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput('');
    setPromoError(null);
  };

  const verifyReferenceAndUnlock = async (reference: string, silent = false) => {
    if (!silent) {
      setError(null);
      setVerifying(true);
      setLoading(true);
    }
    try {
      const resp = await fetch('/api/paystack/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reference,
          email: email.trim(),
          productId,
          paymentMethod: inferredMethod,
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
        quota?: AiScanQuotaInfo;
        error?: string;
      };
      if (!resp.ok || !data.verified) {
        if (!silent) {
          throw new Error(data.error || 'Payment not confirmed yet. Complete the M-Pesa prompt and try again.');
        }
        return false;
      }

      const result: VerifiedPurchaseResult = {
        receiptRef: data.receiptRef || reference,
        email: data.email || email.trim(),
        phone: phone.trim() || undefined,
        customerName: customerNameDefault.trim() || undefined,
        productId: (data.productId || productId) as ProductId,
        productTitle: data.productTitle || product.title,
        amountKsh: Number(data.amountKsh) || product.priceKsh,
        paymentMethod: data.paymentMethod || inferredMethod,
        quota: data.quota,
      };

      await onPurchaseComplete(result);
      trackCheckoutCompleted({
        productId: result.productId,
        reference: result.receiptRef,
        amountKsh: result.amountKsh,
        channel: result.paymentMethod,
        partnerRef,
      });
      setStkPushSession(null);
      setHostedSession(null);
      setPreviewSession(null);
      setConfirmedReceipt(result);
      return true;
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Unable to verify payment.');
      }
      return false;
    } finally {
      if (!silent) {
        setVerifying(false);
        setLoading(false);
      }
    }
  };

  // Auto-poll when an M-Pesa STK push prompt is active
  useEffect(() => {
    if (!isOpen || !stkPushSession?.reference || confirmedReceipt) return;
    let cancelled = false;
    let attempts = 0;

    const timer = window.setInterval(async () => {
      if (cancelled || attempts >= 15) return;
      attempts += 1;
      await verifyReferenceAndUnlock(stkPushSession.reference, true);
    }, 4000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isOpen, stkPushSession?.reference, confirmedReceipt]);

  if (!isOpen) return null;

  const isValidKenyanPhone = (raw: string): boolean => {
    const digits = raw.replace(/\D/g, '');
    return (
      /^254[17]\d{8}$/.test(digits) ||
      /^0[17]\d{8}$/.test(digits) ||
      /^[17]\d{8}$/.test(digits)
    );
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid email address for your Paystack receipt.');
      return;
    }

    const cleanPhone = phone.trim();
    if (cleanPhone && !isValidKenyanPhone(cleanPhone)) {
      setError('Enter a valid Safaricom/Kenyan M-Pesa number (e.g. 0712 345 678), or leave blank for Card.');
      return;
    }

    const effectivePriorRef = (manualPriorRef || priorSingleQuoteRef || '').trim();

    setLoading(true);
    try {
      const resp = await fetch('/api/paystack/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId,
          email: cleanEmail,
          phone: cleanPhone || undefined,
          channel: cleanPhone ? 'mobile_money' : 'all',
          partnerRef: partnerRef || undefined,
          priorReceiptRef: productId === 'builder-pass-upgrade' ? effectivePriorRef || undefined : undefined,
          promoCode: isPromoActive ? 'KDHC20' : undefined,
          flow: cleanPhone ? 'stk_push' : 'inline',
        }),
      });
      const data = (await resp.json()) as {
        mode?: 'stk_push' | 'inline' | 'paystack' | 'preview';
        reference?: string;
        publicKey?: string;
        phone?: string;
        displayText?: string;
        authorizationUrl?: string;
        channels?: string[];
        amountKsh?: number;
        message?: string;
        error?: string;
      };
      if (!resp.ok || !data.reference) {
        throw new Error(data.error || 'Could not initialize Paystack checkout.');
      }

      const settledKsh = Number(data.amountKsh) || currentAmountKsh;

      if (data.mode === 'stk_push') {
        setStkPushSession({
          reference: data.reference,
          phone: data.phone || cleanPhone,
          displayText:
            data.displayText ||
            `M-Pesa STK push sent to ${data.phone || cleanPhone} for ${fmtKsh(settledKsh)}. Enter your M-Pesa PIN on your phone.`,
        });
        setLoading(false);
        return;
      }

      const activeKey = (data.publicKey || runtimePublicKey || '').trim();

      if (activeKey && (data.mode === 'inline' || data.mode === 'paystack')) {
        const PaystackPop = await ensurePaystackPopLoaded();
        const popup = new PaystackPop();
        popup.newTransaction({
          key: activeKey,
          email: cleanEmail,
          amount: Math.round(settledKsh * 100),
          currency: 'KES',
          ref: data.reference,
          channels: cleanPhone ? ['mobile_money', 'card'] : ['card', 'mobile_money'],
          metadata: {
            productId,
            productTitle: product.title,
            planId: planSelection?.planId,
            planCurrency: planSelection?.currency,
            billingCycle: planSelection?.billingCycle,
            partnerRef: partnerRef || undefined,
            promoCode: isPromoActive ? 'KDHC20' : undefined,
            amountKsh: settledKsh,
            quoteNumber: quoteSummary?.quoteReference,
            county: quoteSummary?.countyName,
            customerName: customerNameDefault.trim() || undefined,
            phone: data.phone || cleanPhone || undefined,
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

      if (data.mode === 'paystack' && data.authorizationUrl) {
        setHostedSession({
          reference: data.reference,
          authorizationUrl: data.authorizationUrl,
          message:
            data.message ||
            `Paystack checkout ready for ${cleanEmail} (${fmtKsh(settledKsh)}).`,
        });
        setLoading(false);
        return;
      }

      // Preview mode fallback when live Paystack keys are not configured in preview runtime
      setPreviewSession({
        reference: data.reference,
        message:
          data.message ||
          `Preview checkout ready for ${cleanPhone ? `${cleanPhone} · ` : ''}${cleanEmail} (${fmtKsh(settledKsh)}).`,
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
            <h3 id="checkout-modal-title" className="text-lg font-bold text-[#1C1917]">
              {confirmedReceipt
                ? 'Payment Verified & Unlocked'
                : 'Pay with Paystack'}
            </h3>
            <p className="text-sm text-[#57534E]">
              {confirmedReceipt
                ? 'Your file is unlocked on screen and your receipt is saved.'
                : isPromoActive
                ? `${planSelection?.label || product.title} — KSh 999 (was KSh 1,550)`
                : planSelection
                ? `${planSelection.label} — ${planSelection.displayAmount}`
                : `${product.title} — ${fmtKsh(product.priceKsh)} (M-Pesa or Card)`}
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

        {!confirmedReceipt && (planSelection || isPromoActive) && (
          <div className="rounded-xl border border-[#E7E0D5] bg-[#FAF7F2] px-4 py-3 text-sm space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[#1E1E1E]">
                {planSelection?.label || product.title}
              </span>
              <div className="flex items-center gap-2 font-mono-nums">
                {isPromoActive && (
                  <span className="text-xs font-semibold text-[#78716C] line-through">
                    KSh 1,550
                  </span>
                )}
                <span className="font-extrabold text-[#B45309]">{displayPriceText}</span>
              </div>
            </div>
            <div className="text-xs text-[#57534E] flex flex-wrap items-center justify-between gap-2">
              <span>
                {planSelection?.currency === 'USD' ? 'USD (Diaspora)' : 'KES'} ·{' '}
                {planSelection?.billingCycle === 'monthly'
                  ? 'Monthly'
                  : planSelection?.billingCycle === 'annual'
                  ? 'Annual (Save 20%)'
                  : 'One-Time Payment'}
              </span>
              <span>{planSelection?.subLabel || 'Unlimited PDFs, 12 Trades & Excel'}</span>
            </div>
            {isPromoActive && (
              <div className="pt-0.5 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-700/25 bg-emerald-600/12 px-2 py-0.5 text-xs font-bold text-emerald-800">
                  ✓ KDHC20 applied — KSh 999
                </span>
                <button
                  type="button"
                  onClick={handleRemovePromo}
                  className="text-[11px] font-semibold text-[#57534E] underline hover:text-[#1C1917]"
                >
                  Remove
                </button>
              </div>
            )}
            {planSelection?.currency === 'USD' && (
              <p className="text-xs font-medium text-[#57534E] pt-0.5">
                Paystack M-Pesa &amp; Card checkout settles in KES ({fmtKsh(currentAmountKsh)}).
              </p>
            )}
          </div>
        )}

        {confirmedReceipt ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-700/25 bg-emerald-600/12 p-4 space-y-2">
              <div className="flex items-center gap-2 text-base font-bold text-emerald-800">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>Payment Confirmed — {fmtKsh(confirmedReceipt.amountKsh)}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm pt-1">
                <div>
                  <span className="block text-xs text-[#57534E]">Receipt Reference</span>
                  <strong className="font-mono-nums text-[#1C1917]">
                    {confirmedReceipt.receiptRef}
                  </strong>
                </div>
                <div>
                  <span className="block text-xs text-[#57534E]">Payment Method</span>
                  <strong className="text-[#1C1917]">
                    {confirmedReceipt.paymentMethod === 'mpesa' ? 'M-Pesa Mobile Money' : 'Card'}
                  </strong>
                </div>
                <div className="col-span-2">
                  <span className="block text-xs text-[#57534E]">Unlocked Item</span>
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
                <div className="text-xs font-bold uppercase tracking-wider text-[#57534E]">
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
              className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-4 py-2.5 text-sm font-semibold text-[#1C1917] hover:bg-[#DFD5C3] transition"
            >
              Done — Return to Quote
            </button>
          </div>
        ) : (
          <>
            {error && (
              <div className="rounded-xl border border-rose-700/25 bg-rose-600/10 px-3.5 py-2.5 text-sm font-medium text-rose-800">
                {error}
              </div>
            )}

            {verifying && (
              <div className="flex items-center gap-2.5 rounded-xl border border-emerald-700/25 bg-emerald-600/12 px-4 py-3 text-sm font-semibold text-emerald-900">
                <Loader2 className="h-4 w-4 animate-spin shrink-0 text-emerald-700" />
                <span>Verifying your Paystack transaction &amp; unlocking your file...</span>
              </div>
            )}

            {stkPushSession ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-emerald-700/25 bg-emerald-600/10 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-base font-bold text-emerald-900">
                    <Loader2 className="h-4 w-4 animate-spin shrink-0 text-emerald-700" />
                    <span>M-Pesa STK Push Sent to {stkPushSession.phone}</span>
                  </div>
                  <p className="text-sm text-[#44403C]">{stkPushSession.displayText}</p>
                  <div className="font-mono-nums text-xs font-semibold text-[#57534E]">
                    Ref: {stkPushSession.reference}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setStkPushSession(null)}
                    className="rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-sm font-semibold text-[#1C1917] hover:bg-[#DFD5C3] transition"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void verifyReferenceAndUnlock(stkPushSession.reference)}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-[#FAF7F2] hover:bg-emerald-800 disabled:opacity-60 transition"
                  >
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    I Entered PIN — Verify &amp; Unlock →
                  </button>
                </div>
              </div>
            ) : hostedSession ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-amber-700/25 bg-amber-500/10 p-4 space-y-2 text-sm text-[#1C1917]">
                  <div className="font-bold text-amber-900">Paystack Checkout Ready</div>
                  <p className="text-[#44403C]">{hostedSession.message}</p>
                  <div className="font-mono-nums text-xs font-semibold text-[#57534E]">
                    Ref: {hostedSession.reference}
                  </div>
                </div>
                <a
                  href={hostedSession.authorizationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-3 text-base font-bold text-[#1C1917] hover:bg-[#D97706] transition shadow-md"
                >
                  Open Paystack M-Pesa / Card Checkout
                  <ExternalLink className="h-4 w-4" />
                </a>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setHostedSession(null)}
                    className="rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-sm font-semibold text-[#1C1917] hover:bg-[#DFD5C3] transition"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void verifyReferenceAndUnlock(hostedSession.reference)}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-[#FAF7F2] hover:bg-emerald-800 disabled:opacity-60 transition"
                  >
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    Verify Payment &amp; Unlock →
                  </button>
                </div>
              </div>
            ) : !previewSession ? (
              <form onSubmit={handlePaySubmit} className="space-y-4">
                {productId === 'single-quote' &&
                  hasSingleQuoteAccess &&
                  !bundleActive &&
                  onSwitchProduct && (
                    <div className="rounded-xl border border-amber-700/30 bg-amber-500/12 p-3.5 space-y-2">
                      <div className="text-xs font-bold text-amber-950">
                        Already paid KSh 350? Upgrade to All-Access for KSh 1,200
                      </div>
                      <p className="text-xs text-[#44403C] leading-snug">
                        Get unlimited manual Quote Studio PDFs, both offline Excel trackers, and 20
                        AI floor-plan scans instead of paying KSh 350 again.
                      </p>
                      <button
                        type="button"
                        onClick={() => onSwitchProduct('builder-pass-upgrade')}
                        className="w-full rounded-lg bg-[#1C1917] px-3 py-2 text-xs font-bold text-[#FAF7F2] hover:bg-[#33302E] transition"
                      >
                        Switch to All-Access Upgrade (KSh 1,200) →
                      </button>
                    </div>
                  )}

                {productId === 'builder-pass-upgrade' && (
                  <div>
                    <label className="block text-sm font-bold text-[#1C1917] mb-1.5">
                      Prior Single Quote Receipt Ref (Optional if same email)
                    </label>
                    <input
                      type="text"
                      value={manualPriorRef}
                      onChange={(e) => setManualPriorRef(e.target.value)}
                      placeholder="Auto-checked by your email or enter e.g. BSK-PS-..."
                      className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2 text-sm font-mono-nums text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                    />
                  </div>
                )}

                {isEligibleForKdPromo && !isPromoActive && (
                  <div className="rounded-xl border border-[#E7E0D5] bg-[#FAF7F2] px-3.5 py-2.5">
                    {!showPromoField ? (
                      <button
                        type="button"
                        onClick={() => {
                          setShowPromoField(true);
                          setPromoError(null);
                        }}
                        className="text-xs font-bold text-[#B45309] underline hover:text-[#78350F]"
                      >
                        Have a promo code?
                      </button>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-[#1C1917]">Promo Code</label>
                          <button
                            type="button"
                            onClick={() => {
                              setShowPromoField(false);
                              setPromoError(null);
                            }}
                            className="text-[11px] font-medium text-[#57534E] hover:text-[#1C1917]"
                          >
                            Hide
                          </button>
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={promoInput}
                            onChange={(e) => {
                              setPromoInput(e.target.value);
                              if (promoError) setPromoError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleApplyPromo();
                              }
                            }}
                            placeholder="Enter code (e.g. KDHC20)"
                            className="flex-1 rounded-lg border border-[#C8BFAF] bg-[#FFFFFF] px-3 py-1.5 text-xs font-mono-nums uppercase text-[#1C1917] placeholder:normal-case placeholder:text-[#78716C] focus:border-[#D97706] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleApplyPromo()}
                            className="rounded-lg bg-[#1C1917] px-3.5 py-1.5 text-xs font-bold text-[#FAF7F2] hover:bg-[#33302E] transition"
                          >
                            Apply
                          </button>
                        </div>
                        {promoError && (
                          <p className="text-xs font-semibold text-rose-700">{promoError}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-sm font-bold text-[#1C1917] mb-1.5">
                    M-Pesa Phone Number (for STK Push prompt)
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0712 345 678"
                    className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-base font-mono-nums text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                  />
                  <p className="mt-1 text-xs text-[#57534E]">
                    Enter your Safaricom M-Pesa number for a{' '}
                    <strong className="text-[#1C1917]">{fmtKsh(currentAmountKsh)}</strong> push
                    prompt on your phone (or leave blank to pay by Card).
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#1C1917] mb-1.5">
                    Receipt Email (for your download link &amp; receipt)
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-base text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || verifying}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-3 text-base font-bold text-[#1C1917] hover:bg-[#D97706] disabled:opacity-60 transition shadow-md"
                >
                  {loading && <Loader2 className="h-5 w-5 animate-spin" />}
                  <span>Pay {fmtKsh(currentAmountKsh)} with Paystack</span>
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-amber-700/25 bg-amber-500/10 p-4 space-y-1.5 text-sm text-[#1C1917]">
                  <div className="font-bold text-amber-900">
                    Preview Checkout Ready (No Live Key Configured)
                  </div>
                  <p className="text-[#44403C]">{previewSession.message}</p>
                  <div className="font-mono-nums text-xs font-semibold text-[#1C1917]">
                    Ref: {previewSession.reference}
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setPreviewSession(null)}
                    className="rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-sm font-semibold text-[#1C1917] hover:bg-[#DFD5C3] transition"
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
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#DFD5C3] transition"
                >
                  Open Direct Paystack Shop Link
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </>
        )}

        <div className="flex items-center justify-center gap-1.5 border-t border-[#D6CEC0] pt-3 text-sm font-medium text-[#57534E]">
          <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>Secured by Paystack · Accepts M-Pesa &amp; Card</span>
        </div>
      </div>
    </div>
  );
};
