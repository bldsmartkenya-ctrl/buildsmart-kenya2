import type { ProductId } from '../data/kenyaCatalog';

export type PricingCurrency = 'KES' | 'USD';
export type PricingBillingCycle = 'monthly' | 'annual';
export type PricingPlanId = 'starter-free' | 'homeowner-pass' | 'pro-builder';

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
