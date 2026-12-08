import React, { useState } from 'react';
import { Building2, Check, CheckCircle2, Sparkles } from 'lucide-react';
import type {
  AiScanQuotaInfo,
  PricingCurrency,
  PricingPlanSelection,
} from '../types/pricing';

interface PricingSectionProps {
  onSelectPlan: (selection: PricingPlanSelection) => void;
  freeUsed?: boolean;
  hasSingleQuoteAccess?: boolean;
  bundleActive?: boolean;
  contractorProActive?: boolean;
  aiQuota?: AiScanQuotaInfo | null;
  onTryFreeQuote?: () => void;
  onTriggerTopUp?: () => void;
}

export const PricingSection: React.FC<PricingSectionProps> = ({
  onSelectPlan,
  freeUsed = false,
  hasSingleQuoteAccess = false,
  bundleActive = false,
  contractorProActive = false,
  aiQuota = null,
  onTryFreeQuote,
  onTriggerTopUp,
}) => {
  const [currency, setCurrency] = useState<PricingCurrency>('KES');

  const singlePrice = currency === 'KES' ? 'KSh 350' : '$3';
  const homeownerPrice = currency === 'KES' ? 'KSh 1,550' : '$12';
  const upgradePrice = currency === 'KES' ? 'KSh 1,200' : '$9';
  const proPrice = currency === 'KES' ? 'KSh 3,500' : '$27';
  const topUpPrice = currency === 'KES' ? 'KSh 500' : '$4';

  const scansExhausted = Boolean(
    aiQuota && aiQuota.totalGranted > 0 && aiQuota.remaining <= 0
  );

  return (
    <section
      id="pricing"
      aria-labelledby="pricing-heading"
      className="scroll-mt-[152px] sm:scroll-mt-[128px] rounded-2xl border border-[#D6CEC0] bg-[#FAF7F2]/96 backdrop-blur-md px-4 py-5 sm:px-6 sm:py-6 shadow-md"
    >
      <div className="mx-auto max-w-5xl space-y-4 sm:space-y-5">
        {/* Header & Currency Switch */}
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between border-b border-[#E7E0D5] pb-4">
          <div className="space-y-0.5 text-center md:text-left">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#B45309]">
              Homeowners, Diaspora Builders &amp; Contractors
            </p>
            <h2
              id="pricing-heading"
              className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1E1E1E]"
            >
              Simple, Transparent Pricing
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E]">
              Pay cleanly with M-Pesa STK Push or Card via Paystack. Manual calculators and Excel
              sheets stay unlimited.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center md:justify-end gap-2">
            {aiQuota && aiQuota.totalGranted > 0 && (
              <div className="rounded-xl border border-[#E7E0D5] bg-[#FFFFFF] px-2.5 py-1 text-xs font-bold text-[#1E1E1E] font-mono-nums tabular-nums whitespace-nowrap">
                {aiQuota.remaining}/{aiQuota.totalGranted} AI Scans Left
              </div>
            )}

            <div
              role="group"
              aria-label="Select pricing currency"
              className="inline-flex items-center rounded-xl border border-[#E7E0D5] bg-[#FFFFFF] p-1"
            >
              <button
                type="button"
                aria-pressed={currency === 'KES'}
                onClick={() => setCurrency('KES')}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1 text-xs font-bold transition ${
                  currency === 'KES'
                    ? 'bg-[#F59E0B] text-[#1E1E1E]'
                    : 'text-[#57534E] hover:text-[#1E1E1E]'
                }`}
              >
                KES
              </button>
              <button
                type="button"
                aria-pressed={currency === 'USD'}
                onClick={() => setCurrency('USD')}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1 text-xs font-bold transition ${
                  currency === 'USD'
                    ? 'bg-[#F59E0B] text-[#1E1E1E]'
                    : 'text-[#57534E] hover:text-[#1E1E1E]'
                }`}
              >
                USD (Diaspora)
              </button>
            </div>
          </div>
        </div>

        {/* Unified 3-Column Pricing Grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:items-stretch">
          {/* Card 1: Single Quote PDF — KSh 350 */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#E7E0D5] bg-[#FFFFFF] p-4 shadow-xs">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#57534E]">
                    No Subscription
                  </span>
                  {freeUsed ? (
                    <span className="rounded-md border border-emerald-700/25 bg-emerald-600/12 px-2 py-0.5 text-[11px] font-bold text-emerald-800 whitespace-nowrap">
                      Free Quote Used ✓
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (onTryFreeQuote) {
                          onTryFreeQuote();
                        } else {
                          onSelectPlan({
                            planId: 'single-quote',
                            productId: 'single-quote',
                            currency,
                            billingCycle: 'one-time',
                            amount: currency === 'KES' ? 350 : 3,
                            displayAmount: singlePrice,
                            kshSettlementAmount: 350,
                            label: 'Single Quote PDF Download',
                            subLabel: '1-Time · No Subscription',
                          });
                        }
                      }}
                      className="text-xs font-bold text-[#B45309] underline hover:text-[#78350F] whitespace-nowrap"
                    >
                      Try 1 Free Quote →
                    </button>
                  )}
                </div>

                <h3 className="text-base font-bold text-[#1E1E1E]">Single Quote PDF</h3>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-xl sm:text-2xl font-extrabold text-[#1E1E1E] font-mono-nums tabular-nums">
                    {singlePrice}
                  </span>
                  <span className="text-xs font-semibold text-[#57534E]">1-Time</span>
                </div>
                <p className="text-xs sm:text-[13px] text-[#57534E]">
                  Pay only when exporting 1 preliminary PDF or audit
                </p>
              </div>

              <ul className="border-t border-[#E7E0D5] pt-3.5 space-y-1.5 text-xs sm:text-[13px] text-[#1E1E1E]">
                {[
                  '1 County & Soil-Adjusted Quote or Fundi Audit PDF',
                  'Covers Full-House Builder or Any Single Trade (01–12)',
                  '4-Phase Build Cashflow Split & Instant M-Pesa Unlock',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-5 space-y-2">
              {hasSingleQuoteAccess && !bundleActive ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectPlan({
                        planId: 'homeowner-pass',
                        productId: 'builder-pass-upgrade',
                        currency,
                        billingCycle: 'one-time',
                        amount: currency === 'KES' ? 1200 : 9,
                        displayAmount: upgradePrice,
                        kshSettlementAmount: 1200,
                        label: 'All-Access Homeowner Pass Upgrade',
                        subLabel: 'KSh 350 Single Quote Credit Applied',
                      })
                    }
                    className="w-full rounded-xl bg-[#F59E0B] px-3.5 py-2.5 text-xs sm:text-sm font-bold text-[#1E1E1E] transition hover:bg-[#D97706]"
                  >
                    Already paid KSh 350? Upgrade for {upgradePrice} →
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectPlan({
                        planId: 'single-quote',
                        productId: 'single-quote',
                        currency,
                        billingCycle: 'one-time',
                        amount: currency === 'KES' ? 350 : 3,
                        displayAmount: singlePrice,
                        kshSettlementAmount: 350,
                        label: 'Single Quote PDF Download',
                        subLabel: '1-Time · No Subscription',
                      })
                    }
                    className="w-full rounded-xl border border-[#1E1E1E] bg-transparent px-4 py-2 text-xs font-bold text-[#1E1E1E] transition hover:bg-[#1E1E1E] hover:text-[#FAF7F2] whitespace-nowrap"
                  >
                    Buy Another Single Quote ({singlePrice})
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    onSelectPlan({
                      planId: 'single-quote',
                      productId: 'single-quote',
                      currency,
                      billingCycle: 'one-time',
                      amount: currency === 'KES' ? 350 : 3,
                      displayAmount: singlePrice,
                      kshSettlementAmount: 350,
                      label: 'Single Quote PDF Download',
                      subLabel: '1-Time · No Subscription',
                    })
                  }
                  className="w-full rounded-xl border border-[#1E1E1E] bg-transparent px-4 py-2.5 text-sm font-bold text-[#1E1E1E] transition hover:bg-[#1E1E1E] hover:text-[#FAF7F2] whitespace-nowrap"
                >
                  Pay {singlePrice} (1 PDF) →
                </button>
              )}
            </div>
          </article>

          {/* Card 2: All-Access Homeowner Pass — KSh 1,550 (1-Time) */}
          <article className="flex flex-col justify-between rounded-2xl border-2 border-amber-500 bg-[#FFFDF9] p-4 shadow-sm">
            <div className="space-y-3.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
                    <Sparkles className="h-3.5 w-3.5" />
                    No Subscription
                  </span>
                  <span className="rounded-md bg-[#F59E0B] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#1E1E1E] whitespace-nowrap">
                    BEST VALUE
                  </span>
                </div>

                <h3 className="text-base font-bold text-[#1E1E1E]">All-Access Homeowner Pass</h3>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-xl sm:text-2xl font-extrabold text-[#1E1E1E] font-mono-nums tabular-nums">
                    {homeownerPrice}
                  </span>
                  <span className="text-xs font-semibold text-[#57534E]">1-Time</span>
                </div>
                <p className="text-xs sm:text-[13px] text-[#57534E]">
                  Pay once — manual PDFs, 12 trades &amp; Excel stay unlimited
                </p>
              </div>

              <ul className="border-t border-[#E7E0D5] pt-3.5 space-y-1.5 text-xs sm:text-[13px] text-[#1E1E1E]">
                {[
                  'Unlimited Manual Quote Studio PDFs & All 12 Trade Tools',
                  'Includes Both Offline Excel (.xlsx) Trackers (Budget + 6-in-1)',
                  '20 AI Floor-Plan Scans Included + Workspace Cloud Sync',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="h-4 w-4 text-[#D97706] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-5 space-y-2">
              {bundleActive && !contractorProActive ? (
                <>
                  <div className="rounded-xl border border-emerald-700/25 bg-emerald-600/12 px-3 py-2.5 text-xs font-bold text-emerald-800 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      Homeowner Pass Active
                    </span>
                    {aiQuota && aiQuota.totalGranted > 0 && (
                      <span className="font-mono-nums tabular-nums">
                        {aiQuota.remaining}/{aiQuota.totalGranted} Scans
                      </span>
                    )}
                  </div>
                  {scansExhausted && onTriggerTopUp && (
                    <button
                      type="button"
                      onClick={onTriggerTopUp}
                      className="w-full rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#1E1E1E] transition hover:bg-[#D97706] shadow-sm whitespace-nowrap"
                    >
                      +20 AI Floor-Plan Scans Top-Up — {topUpPrice}
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    onSelectPlan({
                      planId: 'homeowner-pass',
                      productId: hasSingleQuoteAccess ? 'builder-pass-upgrade' : 'builder-pass-30d',
                      currency,
                      billingCycle: 'one-time',
                      amount: hasSingleQuoteAccess
                        ? currency === 'KES'
                          ? 1200
                          : 9
                        : currency === 'KES'
                        ? 1550
                        : 12,
                      displayAmount: hasSingleQuoteAccess ? upgradePrice : homeownerPrice,
                      kshSettlementAmount: hasSingleQuoteAccess ? 1200 : 1550,
                      label: hasSingleQuoteAccess
                        ? 'All-Access Homeowner Pass Upgrade'
                        : 'All-Access Homeowner Pass',
                      subLabel: hasSingleQuoteAccess
                        ? 'KSh 350 Single Quote Credit Applied'
                        : '1-Time · Includes 20 AI Scans',
                    })
                  }
                  className="w-full rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-[#1E1E1E] transition hover:bg-[#D97706] shadow-sm whitespace-nowrap"
                >
                  {hasSingleQuoteAccess
                    ? `Upgrade to All-Access — ${upgradePrice} →`
                    : `Unlock All-Access — ${homeownerPrice} →`}
                </button>
              )}
            </div>
          </article>

          {/* Card 3: Contractor / QS Pro — KSh 3,500/mo (30-Day Pass) */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#1E1E1E]/25 bg-[#1E1E1E] p-4 text-[#FAF7F2] shadow-sm">
            <div className="space-y-3.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                    <Building2 className="h-3.5 w-3.5" />
                    Contractors, Foremen &amp; QSs
                  </span>
                  <span className="rounded-md border border-amber-400/35 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-300 whitespace-nowrap">
                    30-DAY PASS
                  </span>
                </div>

                <h3 className="text-base font-bold text-[#FAF7F2]">Contractor / QS Pro</h3>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-xl sm:text-2xl font-extrabold text-amber-400 font-mono-nums tabular-nums">
                    {proPrice}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-[#D6CEC0]">/ month</span>
                </div>
                <p className="text-xs sm:text-[13px] text-[#D6CEC0]">
                  30-day M-Pesa &amp; Card pass · No automatic card charges
                </p>
              </div>

              <ul className="border-t border-white/15 pt-3.5 space-y-1.5 text-xs sm:text-[13px] text-[#F4EFE6]">
                {[
                  'Custom Company Name & Logo Upload on Client PDF Exports',
                  'Multi-Client Project Folders in Workspace (By Client/Site)',
                  '100 AI Floor-Plan Scans / Month + Unlimited PDFs & Excel',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-5 space-y-2">
              {contractorProActive && aiQuota && aiQuota.remaining <= 0 && onTriggerTopUp && (
                <button
                  type="button"
                  onClick={onTriggerTopUp}
                  className="w-full rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-[#1E1E1E] transition hover:bg-amber-300 whitespace-nowrap"
                >
                  +20 AI Floor-Plan Scans Top-Up — {topUpPrice}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onSelectPlan({
                    planId: 'contractor-pro',
                    productId: 'contractor-pro-30d',
                    currency,
                    billingCycle: 'monthly',
                    amount: currency === 'KES' ? 3500 : 27,
                    displayAmount: `${proPrice} / 30 days`,
                    kshSettlementAmount: 3500,
                    label: 'Contractor / QS Pro (30-Day Pass)',
                    subLabel: 'Custom PDF Logo · Client Folders · 100 AI Scans',
                  })
                }
                className="w-full rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-[#1E1E1E] transition hover:bg-[#D97706] whitespace-nowrap"
              >
                {contractorProActive
                  ? `Renew Contractor Pro (${proPrice}) →`
                  : `Get Contractor / QS Pro — ${proPrice} →`}
              </button>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
};
