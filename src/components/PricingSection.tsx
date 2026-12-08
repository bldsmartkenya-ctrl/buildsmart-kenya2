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
      ? 'Per quote · KES 999 for 5 quotes'
      : 'Per quote · $8 for 5 quotes';

  const proPricing =
    currency === 'KES'
      ? billing === 'monthly'
        ? {
            main: 'KES 1,550',
            unit: '/ month',
            subCaption: 'Billed monthly · KES 14,880 / yr',
            amount: 1550,
            displayAmount: 'KES 1,550 / month',
          }
        : {
            main: 'KES 1,240',
            unit: '/ month',
            subCaption: 'Billed yearly (KES 14,880 · Save 20%)',
            amount: 1240,
            displayAmount: 'KES 1,240 / month (KES 14,880 / yr)',
          }
      : billing === 'monthly'
      ? {
          main: '$12',
          unit: '/ month',
          subCaption: 'Billed monthly · $120 / yr',
          amount: 12,
          displayAmount: '$12 / month',
        }
      : {
          main: '$10',
          unit: '/ month',
          subCaption: 'Billed yearly ($120 · Save 20%)',
          amount: 10,
          displayAmount: '$10 / month ($120 / yr)',
        };

  return (
    <section
      id="pricing"
      aria-labelledby="pricing-heading"
      className="scroll-mt-[152px] sm:scroll-mt-[128px] rounded-2xl border border-[#D6CEC0] bg-[#FAF7F2]/96 backdrop-blur-md px-5 py-7 sm:px-7 sm:py-8 shadow-lg"
    >
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Compact Header & Interactive Toggles */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-[#E7E0D5] pb-5">
          <div className="space-y-1 text-center md:text-left">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#B45309]">
              Plans for Homeowners, Builders &amp; Hardware Shops
            </p>
            <h2
              id="pricing-heading"
              className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1E1E1E]"
            >
              Simple, Transparent Pricing
            </h2>
          </div>

          <div className="flex flex-wrap items-center justify-center md:justify-end gap-2.5">
            {/* Currency Toggle */}
            <div
              role="group"
              aria-label="Select pricing currency"
              className="inline-flex items-center rounded-xl border border-[#E7E0D5] bg-[#FFFFFF] p-1"
            >
              <button
                type="button"
                aria-pressed={currency === 'KES'}
                onClick={() => setCurrency('KES')}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-bold transition ${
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
                className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-bold transition ${
                  currency === 'USD'
                    ? 'bg-[#F59E0B] text-[#1E1E1E]'
                    : 'text-[#57534E] hover:text-[#1E1E1E]'
                }`}
              >
                USD (Diaspora)
              </button>
            </div>

            {/* Billing Cycle Toggle */}
            <div
              role="group"
              aria-label="Select billing cycle"
              className="inline-flex items-center rounded-xl border border-[#E7E0D5] bg-[#FFFFFF] p-1"
            >
              <button
                type="button"
                aria-pressed={billing === 'monthly'}
                onClick={() => setBilling('monthly')}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-bold transition ${
                  billing === 'monthly'
                    ? 'bg-[#1E1E1E] text-[#FAF7F2]'
                    : 'text-[#57534E] hover:text-[#1E1E1E]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                aria-pressed={billing === 'annual'}
                onClick={() => setBilling('annual')}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-bold transition ${
                  billing === 'annual'
                    ? 'bg-[#1E1E1E] text-[#FAF7F2]'
                    : 'text-[#57534E] hover:text-[#1E1E1E]'
                }`}
              >
                Annual (Save 20%)
              </button>
            </div>
          </div>
        </div>

        {/* Compact 3-Column Pricing Grid with 3 Concise Bullets Each */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 lg:items-stretch">
          {/* Card 1: Starter Free */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#E7E0D5] bg-[#FFFFFF] p-5 shadow-xs">
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-[#1E1E1E]">Starter Free</h3>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl sm:text-3xl font-extrabold text-[#1E1E1E] font-mono-nums tabular-nums">
                    {starterPrice}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#57534E]">First 120 sq m quote free</p>
              </div>

              <ul className="border-t border-[#E7E0D5] pt-4 space-y-2 text-sm text-[#1E1E1E]">
                {[
                  '1st 120 sq m Quote PDF Free',
                  '2026 Rates for All 47 Counties',
                  'Full Cost Summary & 1 Project',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="h-4 w-4 text-emerald-700 shrink-0 mt-1" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-5">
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
                className="w-full rounded-xl border border-[#1E1E1E] bg-transparent px-4 py-2.5 text-sm font-bold text-[#1E1E1E] transition hover:bg-[#1E1E1E] hover:text-[#FAF7F2] whitespace-nowrap"
              >
                Get Started Free →
              </button>
            </div>
          </article>

          {/* Card 2: Homeowner Project Pass */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#E7E0D5] bg-[#FFFDF9] p-5 shadow-xs">
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-[#1E1E1E]">Homeowner Project Pass</h3>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl sm:text-3xl font-extrabold text-[#1E1E1E] font-mono-nums tabular-nums">
                    {homeownerPrice}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#57534E] font-mono-nums tabular-nums">
                  {homeownerSubCaption}
                </p>
              </div>

              <ul className="border-t border-[#E7E0D5] pt-4 space-y-2 text-sm text-[#1E1E1E]">
                {[
                  'Floor Plan Scan & Fundi Quote Check',
                  'Full 12-Trade Material & Labour PDF',
                  'County Soil & 2026 Price Check',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="h-4 w-4 text-emerald-700 shrink-0 mt-1" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-5">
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
                className="w-full rounded-xl bg-[#1E1E1E] px-4 py-2.5 text-sm font-bold text-[#FAF7F2] transition hover:bg-[#33302E] whitespace-nowrap"
              >
                Buy Quote Pass →
              </button>
            </div>
          </article>

          {/* Card 3: Contractors and Suppliers Plan */}
          <article className="flex flex-col justify-between rounded-2xl border-2 border-amber-500 bg-[#FFFDF9] p-5 shadow-md">
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-[#1E1E1E]">Contractors and Suppliers Plan</h3>
                  <span className="rounded-md bg-[#F59E0B] px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#1E1E1E] whitespace-nowrap">
                    MOST POPULAR
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl sm:text-3xl font-extrabold text-[#1E1E1E] font-mono-nums tabular-nums">
                    {proPricing.main}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-[#57534E]">
                    {proPricing.unit}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#57534E] font-mono-nums tabular-nums">
                  {proPricing.subCaption}
                </p>
              </div>

              <ul className="border-t border-[#E7E0D5] pt-4 space-y-2 text-sm text-[#1E1E1E]">
                {[
                  'Unlimited Quotes & Your Own Logo',
                  'All 12 Trade Tools & Offline Excel',
                  'Client Projects & Priority Support',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="h-4 w-4 text-[#D97706] shrink-0 mt-1" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-5">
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
                    kshSettlementAmount: 1550,
                    label: 'Contractors and Suppliers Plan',
                    subLabel: proPricing.subCaption,
                  })
                }
                className="w-full rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-[#1E1E1E] transition hover:bg-[#D97706] shadow-sm whitespace-nowrap"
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
