declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown> | unknown[]>;
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Dispatches a custom event to Google Tag Manager dataLayer with safe fallbacks.
 */
export function trackGtmEvent(event: string, params: Record<string, unknown> = {}): void {
  if (typeof window === 'undefined') return;
  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event,
      event_timestamp: new Date().toISOString(),
      ...params,
    });
    if (typeof window.gtag === 'function') {
      window.gtag('event', event, params);
    }
  } catch {
    // Safe suppression: tracking must never interrupt application execution
  }
}

/**
 * Dispatches a SPA virtual page view to GA4 (G-PGS7J1FB4C) and GTM dataLayer.
 */
export function trackPageView(pagePath: string, pageTitle?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const resolvedTitle = pageTitle || document.title || 'BuildSmart Kenya';
    if (typeof window.gtag === 'function') {
      window.gtag('config', 'G-PGS7J1FB4C', {
        page_path: pagePath,
        page_title: resolvedTitle,
        page_location: window.location.href,
      });
    }
    trackGtmEvent('virtual_page_view', {
      page_path: pagePath,
      page_title: resolvedTitle,
    });
  } catch {
    // ignore tracking failures
  }
}

/**
 * Track when a user calculates or recalculates a construction estimate.
 */
export function trackQuoteCalculated(params: {
  county: string;
  mode: string;
  grandTotalKsh: number;
  floorAreaSqm?: number;
  substructureKsh?: number;
}): void {
  trackGtmEvent('quote_calculated', {
    county: params.county,
    quote_mode: params.mode,
    grand_total_ksh: Math.round(params.grandTotalKsh),
    floor_area_sqm: params.floorAreaSqm ? Math.round(params.floorAreaSqm) : undefined,
    substructure_ksh: params.substructureKsh ? Math.round(params.substructureKsh) : undefined,
  });
}

/**
 * Track when a user downloads or exports either of the two PDF variants.
 */
export function trackPdfDownloaded(params: {
  variant: 'total_estimate_summary' | 'detailed_expenses_boq';
  mode: string;
  county: string;
  partnerRef?: string;
}): void {
  trackGtmEvent('pdf_downloaded', {
    pdf_variant: params.variant,
    quote_mode: params.mode,
    county: params.county,
    partner_ref: params.partnerRef || 'direct',
  });
}

/**
 * Track when a user opens the checkout modal for a plan, pass, or PDF download.
 */
export function trackCheckoutInitiated(params: {
  productId: string;
  amount: number;
  currency: string;
  planLabel?: string;
  partnerRef?: string;
}): void {
  trackGtmEvent('checkout_initiated', {
    product_id: params.productId,
    amount: params.amount,
    currency: params.currency,
    plan_label: params.planLabel,
    partner_ref: params.partnerRef || 'direct',
  });
}

/**
 * Track when a payment completes successfully via M-Pesa STK push or Card.
 */
export function trackCheckoutCompleted(params: {
  productId: string;
  reference: string;
  amountKsh: number;
  channel?: 'mpesa' | 'card' | 'paystack';
  partnerRef?: string;
}): void {
  trackGtmEvent('checkout_completed', {
    product_id: params.productId,
    transaction_ref: params.reference,
    amount_ksh: params.amountKsh,
    payment_channel: params.channel || 'mpesa',
    partner_ref: params.partnerRef || 'direct',
  });
}
