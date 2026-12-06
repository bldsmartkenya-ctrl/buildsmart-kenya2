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

export const BRAND_CONFIG: BrandConfig = {
  appName: SITE_CONFIG.appName,
  tagline: 'Construction Cost Estimator & Builder Toolkits',
  supportEmail: SITE_CONFIG.supportEmail,
  whatsappNumber: '254740692214',
  whatsappDisplay: 'WhatsApp Support',
  whatsappBaseUrl: 'https://wa.me/254740692214',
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
