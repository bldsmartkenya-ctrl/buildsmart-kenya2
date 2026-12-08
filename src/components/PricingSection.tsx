import React, { useState } from 'react';
import { Check } from 'lucide-react';
import type {
  PricingBillingCycle,
  PricingCurrency,
  PricingPlanSelection,
} from '../types/pricing';

interface PricingSectionProps {
  onSelectPlan: (selection: PricingPlanSelection) => void;
}

export const PricingSection: React.FC<PricingSectionProps> = ({ onSelectPlan }) => {
  const [currency, setCurrency] = useState<PricingCurrency>('KES');
  const [billing, setBilling] = useState<PricingBillingCycle>('monthly');

  const starterPrice = currency === 'KES' ? 'KES 0' : '$0';
  const homeownerPrice = currency === 'KES' ? 'KES 350' : '$3';
  const homeownerSubCaption =
    currency === 'KES'
      ? 'Per quote / KES 999 5-quote bundle'
      : 'Per quote / $8 5-quote bundle';

  const proPricing =
    currency === 'KES'
      ? billing === 'monthly'
        ? {
            main: 'KES 1,950',
            unit: '/ month',
            subCaption: 'Billed Monthly • KES 15,600 / yr',
            amount: 1950,
            displayAmount: 'KES 1,950 / month',
          }
        : {
            main: 'KES 1,300',
            unit: '/ month',
            subCaption: 'Billed Annually (KES 15,600 / yr • Save 20%)',
            amount: 1300,
            displayAmount: 'KES 1,300 / month (KES 15,600 / yr)',
          }
      : billing === 'monthly'
      ? {
          main: '$15',
          unit: '/ month',
          subCaption: 'Billed Monthly • $120 / yr',
          amount: 15,
          displayAmount: '$15 / month',
        }
      : {
          main: '$10',
          unit: '/ month',
          subCaption: 'Billed Annually ($120 / yr • Save 20%)',
          amount: 10,
          displayAmount: '$10 / month ($120 / yr)',
        };

  return (
    <section
      id="pricing"
      aria-labelledby="pricing-heading"
      className="scroll-mt-[132px] sm:scroll-mt-[120px] rounded-2xl border border-[#E7E0D5] bg-[#FAF7F2]/96 backdrop-blur-md px-5 py-12 sm:px-8 sm:py-16 shadow-lg"
    >
      <div className="mx-auto max-w-5xl space-y-10">
        {/* Header & Interactive Toggles */}
        <div className="text-center space-y-4">
          <p className="text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-[#D97706]">
            PLANS FOR HOMEOWNERS, BUILDERS &amp; CONTRACTORS
          </p>
          <h2
            id="pricing-heading"
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1E1E1E] headline-balance"
          >
            Simple, Transparent Pricing
          </h2>

          {/* Interactive Controls Row */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {/* Currency Toggle */}
            <div
              role="group"
              aria-label="Select pricing currency"
              className="inline-flex items-center rounded-xl border border-[#E7E0D5] bg-[#FFFDF9] p-1 shadow-xs"
            >
              <button
                type="button"
                aria-pressed={currency === 'KES'}
                onClick={() => setCurrency('KES')}
                className={`whitespace-nowrap shrink-0 rounded-lg px-4 py-2 text-sm font-bold transition ${
                  currency === 'KES'
                    ? 'bg-[#F59E0B] text-[#1E1E1E] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1E1E1E] hover:bg-[#F3ECE1]'
                }`}
              >
                KES
              </button>
              <button
                type="button"
                aria-pressed={currency === 'USD'}
                onClick={() => setCurrency('USD')}
                className={`whitespace-nowrap shrink-0 rounded-lg px-4 py-2 text-sm font-bold transition ${
                  currency === 'USD'
                    ? 'bg-[#F59E0B] text-[#1E1E1E] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1E1E1E] hover:bg-[#F3ECE1]'
                }`}
              >
                USD (Diaspora)
              </button>
            </div>

            {/* Billing Cycle Toggle */}
            <div
              role="group"
              aria-label="Select billing cycle"
              className="inline-flex items-center rounded-xl border border-[#E7E0D5] bg-[#FFFDF9] p-1 shadow-xs"
            >
              <button
                type="button"
                aria-pressed={billing === 'monthly'}
                onClick={() => setBilling('monthly')}
                className={`whitespace-nowrap shrink-0 rounded-lg px-4 py-2 text-sm font-bold transition ${
                  billing === 'monthly'
                    ? 'bg-[#1E1E1E] text-[#FAF7F2] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1E1E1E] hover:bg-[#F3ECE1]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                aria-pressed={billing === 'annual'}
                onClick={() => setBilling('annual')}
                className={`whitespace-nowrap shrink-0 rounded-lg px-4 py-2 text-sm font-bold transition ${
                  billing === 'annual'
                    ? 'bg-[#1E1E1E] text-[#FAF7F2] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1E1E1E] hover:bg-[#F3ECE1]'
                }`}
              >
                Annual (Save 20%)
              </button>
            </div>
          </div>
        </div>

        {/* 3-Column Pricing Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:items-stretch">
          {/* Card 1: Starter Free */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#E7E0D5] bg-[#FFFFFF] p-6 sm:p-7 shadow-sm transition hover:border-[#D6CEC0]">
            <div className="space-y-5">
              <div className="space-y-2">
                <h3 className="text-xl font-bold text-[#1E1E1E]">Starter Free</h3>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl sm:text-4xl font-extrabold text-[#1E1E1E] font-mono-nums tabular-nums">
                    {starterPrice}
                  </span>
                </div>
                <p className="text-sm font-medium text-[#57534E]">First Quote Free</p>
              </div>

              <div className="border-t border-[#E7E0D5] pt-5 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-[#57534E]">
                  Features
                </div>
                <ul className="space-y-2.5 text-sm sm:text-base text-[#1E1E1E]">
                  {[
                    '1st 120 m² Quote PDF Free',
                    '2026 County Rates',
                    'Basic BoQ Summary',
                    '1 Active Project',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="h-4 w-4 text-emerald-700 shrink-0 mt-1" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-7">
              <button
                type="button"
                onClick={() =>
                  onSelectPlan({
                    planId: 'starter-free',
                    currency,
                    billingCycle: 'one-time',
                    amount: 0,
                    displayAmount: starterPrice,
                    kshSettlementAmount: 0,
                    label: 'Starter Free',
                    subLabel: 'First Quote Free',
                  })
                }
                className="w-full rounded-xl border-2 border-[#1E1E1E] bg-transparent px-4 py-3 text-sm sm:text-base font-bold text-[#1E1E1E] transition hover:bg-[#1E1E1E] hover:text-[#FAF7F2] whitespace-nowrap"
              >
                Get Started Free →
              </button>
            </div>
          </article>

          {/* Card 2: Homeowner Project Pass */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#E7E0D5] bg-[#FFFDF9] p-6 sm:p-7 shadow-sm transition hover:border-[#D6CEC0]">
            <div className="space-y-5">
              <div className="space-y-2">
                <h3 className="text-xl font-bold text-[#1E1E1E]">Homeowner Project Pass</h3>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl sm:text-4xl font-extrabold text-[#1E1E1E] font-mono-nums tabular-nums">
                    {homeownerPrice}
                  </span>
                </div>
                <p className="text-sm font-medium text-[#57534E] font-mono-nums tabular-nums">
                  {homeownerSubCaption}
                </p>
              </div>

              <div className="border-t border-[#E7E0D5] pt-5 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-[#57534E]">
                  One-Time Payment
                </div>
                <ul className="space-y-2.5 text-sm sm:text-base text-[#1E1E1E]">
                  {[
                    'Floor-Plan Scan & Upload',
                    'Fundi Quote Audit Tool',
                    'Full 12-Trade Detailed PDF',
                    'County Soil Adjustment',
                    '2026 Material Price Check',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="h-4 w-4 text-emerald-700 shrink-0 mt-1" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-7">
              <button
                type="button"
                onClick={() =>
                  onSelectPlan({
                    planId: 'homeowner-pass',
                    productId: 'single-quote',
                    currency,
                    billingCycle: 'one-time',
                    amount: currency === 'KES' ? 350 : 3,
                    displayAmount: homeownerPrice,
                    kshSettlementAmount: 350,
                    label: 'Homeowner Project Pass',
                    subLabel: homeownerSubCaption,
                  })
                }
                className="w-full rounded-xl bg-[#1E1E1E] px-4 py-3 text-sm sm:text-base font-bold text-[#FAF7F2] transition hover:bg-[#33302E] shadow-sm whitespace-nowrap"
              >
                Buy Quote Pass →
              </button>
            </div>
          </article>

          {/* Card 3: Pro Builder & Vendor (Featured / Highlighted) */}
          <article className="flex flex-col justify-between rounded-2xl border-2 border-amber-500 bg-[#FFFDF9] p-6 sm:p-7 shadow-lg ring-4 ring-amber-500/12">
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xl font-bold text-[#1E1E1E]">Pro Builder &amp; Vendor</h3>
                  <span className="rounded-md bg-[#F59E0B] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#1E1E1E] whitespace-nowrap">
                    MOST POPULAR
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl sm:text-4xl font-extrabold text-[#1E1E1E] font-mono-nums tabular-nums">
                    {proPricing.main}
                  </span>
                  <span className="text-sm font-semibold text-[#57534E]">{proPricing.unit}</span>
                </div>
                <p className="text-sm font-medium text-[#57534E] font-mono-nums tabular-nums">
                  {proPricing.subCaption}
                </p>
              </div>

              <div className="border-t border-[#E7E0D5] pt-5 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-[#D97706]">
                  For Fundis, Contractors &amp; Suppliers
                </div>
                <ul className="space-y-2.5 text-sm sm:text-base text-[#1E1E1E]">
                  {[
                    'Unlimited Quotations & BoQs',
                    'Custom Company Logo on PDFs',
                    'All 12 Trade Toolkits',
                    'Offline 6-in-1 Excel Toolkit',
                    'Client Management Workspace',
                    'Priority Support & BORAQS Rates',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="h-4 w-4 text-[#D97706] shrink-0 mt-1" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-7">
              <button
                type="button"
                onClick={() =>
                  onSelectPlan({
                    planId: 'pro-builder',
                    productId: 'builder-pass-30d',
                    currency,
                    billingCycle: billing,
                    amount: proPricing.amount,
                    displayAmount: proPricing.displayAmount,
                    kshSettlementAmount: 1950,
                    label: 'Pro Builder & Vendor',
                    subLabel: proPricing.subCaption,
                  })
                }
                className="w-full rounded-xl bg-[#F59E0B] px-4 py-3 text-sm sm:text-base font-bold text-[#1E1E1E] transition hover:bg-[#D97706] shadow-md whitespace-nowrap"
              >
                Subscribe to Pro →
              </button>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
};
