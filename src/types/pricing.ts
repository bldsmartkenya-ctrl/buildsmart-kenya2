import type { ProductId } from '../data/kenyaCatalog';

export type PricingCurrency = 'KES' | 'USD';
export type PricingBillingCycle = 'monthly' | 'annual';
export type PricingPlanId = 'single-quote' | 'homeowner-pass' | 'contractor-pro';

export interface AiScanQuotaInfo {
  accountKey: string;
  totalGranted: number;
  used: number;
  remaining: number;
  planTier: 'free-trial' | 'homeowner' | 'contractor-pro';
  proExpiresAt: string | null;
  creditedRefs?: string[];
  updatedAt?: string;
}

export interface PricingPlanSelection {
  planId: PricingPlanId;
  productId?: ProductId;
  currency: PricingCurrency;
  billingCycle: 'one-time' | PricingBillingCycle;
  amount: number;
  displayAmount: string;
  kshSettlementAmount: number;
  label: string;
  subLabel: string;
}
