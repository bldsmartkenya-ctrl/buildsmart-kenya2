import { SITE_CONFIG } from './site';

export interface BrandConfig {
  appName: string;
  tagline: string;
  supportEmail: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  whatsappBaseUrl: string;
  siteUrl: string;
  appsScriptWebhookUrl: string;
  appsScriptWebhookSecret: string;
  paystackLinks: {
    tier250: string;
    tier350: string;
    tier500: string;
    tier750: string;
    tier1000: string;
    interior350: string;
    interior500: string;
    interior750: string;
  };
}

function sanitizeKenyanWhatsAppDigits(raw: string | undefined): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (/^254[17]\d{8}$/.test(digits)) return digits;
  if (/^0[17]\d{8}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^[17]\d{8}$/.test(digits)) return `254${digits}`;
  return '';
}

const envMeta = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};
const DEFAULT_WHATSAPP_DIGITS =
  sanitizeKenyanWhatsAppDigits(envMeta.VITE_WHATSAPP_NUMBER) || '254740692214';

export const BRAND_CONFIG: BrandConfig = {
  appName: SITE_CONFIG.appName,
  tagline: 'Construction Cost Estimator & Builder Toolkits',
  supportEmail: SITE_CONFIG.supportEmail,
  whatsappNumber: DEFAULT_WHATSAPP_DIGITS,
  whatsappDisplay: 'Need Help? Chat with Support',
  whatsappBaseUrl: `https://wa.me/${DEFAULT_WHATSAPP_DIGITS}`,
  siteUrl: SITE_CONFIG.siteUrl,
  appsScriptWebhookUrl:
    'https://script.google.com/macros/s/AKfycbz9AjutPLF0k_ZQUSnymBmqa681TveAcaZeXlZbKQNo3DmaRiTJvG1UiLbR1fJo8cZMRw/exec',
  appsScriptWebhookSecret: 'bsk_live_2026_kenya_sec_9f4a2c8e',
  paystackLinks: {
    tier250: 'https://paystack.shop/pay/jf4o0u5qll',
    tier350: 'https://paystack.shop/pay/hqopc4i7va',
    tier500: 'https://paystack.shop/pay/15ybf25maj',
    tier750: 'https://paystack.shop/pay/6j4gat54-m',
    tier1000: 'https://paystack.shop/pay/1-a7radhbd',
    interior350: 'https://paystack.shop/pay/1suxw428h-',
    interior500: 'https://paystack.shop/pay/15ybf25maj',
    interior750: 'https://paystack.shop/pay/6j4gat54-m',
  },
};

export function resolveConfiguredWhatsAppNumber(runtimeOverride?: string | null): string {
  return sanitizeKenyanWhatsAppDigits(runtimeOverride || undefined) || BRAND_CONFIG.whatsappNumber;
}
