export type SeoRouteKey =
  | 'home'
  | 'quote'
  | 'trades'
  | 'toolkits'
  | 'guides'
  | 'partners'
  | 'workspace'
  | 'privacy';

export interface RouteSeoMeta {
  path: string;
  title: string;
  description: string;
}

export const SITE_CONFIG = {
  appName: 'BuildSmart Kenya',
  siteUrl: 'https://buildsmart-kenya.pages.dev',
  supportEmail: 'bldsmartkenya@gmail.com',
  ogImagePath: '/og-preview.png',
  defaultLocale: 'en_KE',
  geoRegion: 'KE',
} as const;

export const ROUTE_SEO_META: Record<SeoRouteKey, RouteSeoMeta> = {
  home: {
    path: '/',
    title: 'BuildSmart Kenya — 2026 Construction Cost Estimator & Toolkits',
    description:
      'Price your Kenyan build in 60 seconds by rooms, 47 counties, and soil type. Unlock preliminary PDF quotes and offline Excel toolkits via M-Pesa or Card.',
  },
  quote: {
    path: '/portal',
    title: 'Quote Studio — 47-County BOQ & Trade Estimator | BuildSmart Kenya',
    description:
      'Estimate full Kenyan residential builds or 12 individual construction trades across all 47 counties with soil adjustments, AI floor plan scans, and instant M-Pesa PDFs.',
  },
  trades: {
    path: '/trades',
    title: 'All 12 Construction Trades & 2026 Kenya Rates | BuildSmart Kenya',
    description:
      'Compare 2026 Kenya material and fundi labour rates across 12 building trades—roofing, walling, cabro, biodigester, painting, tiling, gypsum, plumbing, and electrical.',
  },
  toolkits: {
    path: '/toolkits',
    title: 'Offline Excel Site Trackers & Builder Bundle | BuildSmart Kenya',
    description:
      'Download formula-driven offline Excel (.xlsx) trackers for Kenyan construction budgets, M-Pesa site spend ledgers, and 6-in-1 trade material quantities.',
  },
  workspace: {
    path: '/workspace',
    title: 'Cloud Workspace & Purchase Recovery | BuildSmart Kenya',
    description:
      'Save Kenyan construction quotes to Cloud Firestore, export directly to Google Sheets, and recover M-Pesa or Card PDF and Excel purchases anytime.',
  },
  guides: {
    path: '/guides',
    title: '2026 Kenyan Builder Cost Guides & Specs | BuildSmart Kenya',
    description:
      'Explore practical 2026 Kenyan construction guides for Kiambu bungalows, black cotton soil foundations, biodigesters, and mabati vs. stone-coated roofing.',
  },
  partners: {
    path: '/partners',
    title: 'Partner Referral Links for Hardware, SACCOs & Studios | BuildSmart Kenya',
    description:
      'Create co-branded 47-county construction estimator links for Kenyan land companies, SACCOs, chamas, hardware yards, and architectural studios.',
  },
  privacy: {
    path: '/privacy',
    title: 'Privacy Policy (DPA 2019) & Terms | BuildSmart Kenya',
    description:
      'Read BuildSmart Kenya privacy protections under the Kenya Data Protection Act (2019), digital download terms, and Cap 525 / BORAQS preliminary estimate scope.',
  },
};

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function applyRouteSeoMeta(route: SeoRouteKey): void {
  if (typeof document === 'undefined') return;
  const meta = ROUTE_SEO_META[route] || ROUTE_SEO_META.home;
  const baseUrl = SITE_CONFIG.siteUrl.replace(/\/+$/, '');
  const canonicalUrl = `${baseUrl}${meta.path === '/' ? '/' : meta.path}`;
  const ogImageUrl = `${baseUrl}${SITE_CONFIG.ogImagePath}`;

  document.title = meta.title;
  upsertCanonicalLink(canonicalUrl);
  upsertMetaTag('name', 'description', meta.description);

  upsertMetaTag('property', 'og:type', 'website');
  upsertMetaTag('property', 'og:site_name', SITE_CONFIG.appName);
  upsertMetaTag('property', 'og:title', meta.title);
  upsertMetaTag('property', 'og:description', meta.description);
  upsertMetaTag('property', 'og:url', canonicalUrl);
  upsertMetaTag('property', 'og:image', ogImageUrl);

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', meta.title);
  upsertMetaTag('name', 'twitter:description', meta.description);
  upsertMetaTag('name', 'twitter:image', ogImageUrl);
}
