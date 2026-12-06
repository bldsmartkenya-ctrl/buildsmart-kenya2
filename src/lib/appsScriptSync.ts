import { useEffect, useState } from 'react';
import { BRAND_CONFIG } from '../config/brand';

export interface AppsScriptLeadPayload {
  quoteNumber: string;
  trade: string;
  email: string;
  county: string;
  project?: string;
  partner?: string;
  materialsTotal?: number;
  labourTotal?: number;
  grandTotal?: number;
  status?: string;
}

export async function postAppsScriptLead(payload: AppsScriptLeadPayload): Promise<void> {
  if (!BRAND_CONFIG.appsScriptWebhookUrl) return;
  try {
    await fetch(BRAND_CONFIG.appsScriptWebhookUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        ...payload,
        secret: BRAND_CONFIG.appsScriptWebhookSecret,
      }),
    });
  } catch {
    // Opaque no-cors request or offline; UI continues smoothly
  }
}

export const LIVE_RATES_CACHE_KEY = 'buildsmart_live_rates_v1';
export type LiveRatesMap = Record<string, Record<string, number>>;

interface StoredRatesEnvelope {
  rates: LiveRatesMap;
  syncedAt: number;
}

function normalizeRatesPayload(raw: unknown): LiveRatesMap | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const candidate =
    obj.rates && typeof obj.rates === 'object'
      ? (obj.rates as Record<string, unknown>)
      : obj.data && typeof obj.data === 'object'
      ? (obj.data as Record<string, unknown>)
      : obj;

  const normalized: LiveRatesMap = {};
  const flat: Record<string, number> = {};
  let validCount = 0;

  for (const [key, val] of Object.entries(candidate)) {
    if (typeof val === 'number' || typeof val === 'string') {
      const parsed = Number(val);
      if (Number.isFinite(parsed) && parsed > 0) {
        flat[key] = parsed;
        validCount++;
      }
      continue;
    }
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      const bucket: Record<string, number> = {};
      for (const [subKey, subVal] of Object.entries(val as Record<string, unknown>)) {
        const parsed = Number(subVal);
        if (Number.isFinite(parsed) && parsed > 0) {
          bucket[subKey] = parsed;
          flat[subKey] = parsed;
          validCount++;
        }
      }
      if (Object.keys(bucket).length > 0) {
        normalized[key] = bucket;
      }
    }
  }

  if (Object.keys(flat).length > 0) {
    normalized._flat = flat;
  }

  return validCount > 0 ? normalized : null;
}

function loadCachedLiveRates(): { rates: LiveRatesMap | null; fromCache: boolean } {
  if (typeof window === 'undefined') return { rates: null, fromCache: false };
  try {
    const raw = window.localStorage.getItem(LIVE_RATES_CACHE_KEY);
    if (!raw) return { rates: null, fromCache: false };
    const parsed = JSON.parse(raw) as StoredRatesEnvelope;
    if (parsed?.rates && typeof parsed.rates === 'object') {
      return { rates: parsed.rates, fromCache: true };
    }
  } catch {
    // ignore cache errors
  }
  return { rates: null, fromCache: false };
}

export async function fetchLiveRatesFromAppsScript(
  timeoutMs = 5000
): Promise<LiveRatesMap | null> {
  if (
    typeof window === 'undefined' ||
    typeof fetch === 'undefined' ||
    !BRAND_CONFIG.appsScriptWebhookUrl
  ) {
    return null;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const sep = BRAND_CONFIG.appsScriptWebhookUrl.includes('?') ? '&' : '?';
    const res = await fetch(`${BRAND_CONFIG.appsScriptWebhookUrl}${sep}action=rates`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as unknown;
    const valid = normalizeRatesPayload(json);
    if (!valid) return null;

    try {
      const envelope: StoredRatesEnvelope = {
        rates: valid,
        syncedAt: Date.now(),
      };
      window.localStorage.setItem(LIVE_RATES_CACHE_KEY, JSON.stringify(envelope));
    } catch {
      // ignore storage quota errors
    }

    return valid;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export function useLiveSheetRates(): {
  liveRates: LiveRatesMap | null;
  isRatesSynced: boolean;
} {
  const [state, setState] = useState<{ rates: LiveRatesMap | null; synced: boolean }>(() => {
    const cached = loadCachedLiveRates();
    return { rates: cached.rates, synced: cached.fromCache };
  });

  useEffect(() => {
    let active = true;
    void fetchLiveRatesFromAppsScript(5000).then((fresh) => {
      if (active && fresh) {
        setState({ rates: fresh, synced: true });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return {
    liveRates: state.rates,
    isRatesSynced: state.synced,
  };
}

export function getLiveBenchmarkBase(
  benchmarkName: string,
  defaultBase: number,
  liveRates: LiveRatesMap | null
): number {
  if (!liveRates?._flat) return defaultBase;
  const flat = liveRates._flat;
  const lower = benchmarkName.toLowerCase();

  if (lower.includes('cement')) {
    return flat.cementBag ?? flat.cement ?? flat.cement_bag ?? defaultBase;
  }
  if (lower.includes('rebar')) {
    return flat.rebarD12 ?? flat.rebar ?? flat.steelRebarBar ?? defaultBase;
  }
  if (lower.includes('sand')) {
    return flat.sandTonne ?? flat.sand ?? defaultBase;
  }
  if (lower.includes('ballast')) {
    return flat.ballastTonne ?? flat.ballast ?? defaultBase;
  }
  if (lower.includes('mabati')) {
    return flat.mabatiM ?? flat.mabatiSqm ?? flat.mabati ?? defaultBase;
  }
  return defaultBase;
}

export function getLiveFinishTierRate(
  tierId: 'economy' | 'standard' | 'premium',
  defaultRate: number,
  liveRates: LiveRatesMap | null
): number {
  if (!liveRates) return defaultRate;
  const fromBucket =
    liveRates.tiers?.[tierId] ??
    liveRates.spaceBuilder?.[tierId] ??
    liveRates.space_builder?.[tierId];
  if (typeof fromBucket === 'number' && Number.isFinite(fromBucket) && fromBucket > 0) {
    return Math.round(fromBucket);
  }
  const flat = liveRates._flat;
  if (flat) {
    const aliasKey =
      tierId === 'economy'
        ? flat.economy ?? flat.economyRatePerSqm ?? flat.tierEconomy
        : tierId === 'standard'
        ? flat.standard ?? flat.standardRatePerSqm ?? flat.tierStandard
        : flat.premium ?? flat.premiumRatePerSqm ?? flat.tierPremium;
    if (typeof aliasKey === 'number' && Number.isFinite(aliasKey) && aliasKey > 0) {
      return Math.round(aliasKey);
    }
  }
  return defaultRate;
}

export function getLiveTradeBaseRate(
  tradeId: string,
  defaultBaseRate: number,
  liveRates: LiveRatesMap | null
): number {
  if (!liveRates) return defaultBaseRate;
  const fromTrades = liveRates.trades?.[tradeId] ?? liveRates[tradeId]?.baseRate;
  if (typeof fromTrades === 'number' && Number.isFinite(fromTrades) && fromTrades > 0) {
    return Math.round(fromTrades);
  }
  const fromFlat = liveRates._flat?.[tradeId];
  if (typeof fromFlat === 'number' && Number.isFinite(fromFlat) && fromFlat > 0) {
    return Math.round(fromFlat);
  }
  return defaultBaseRate;
}

export function getLiveCatalogItemAverage(
  tradeId: string,
  itemId: string,
  defaultAvg: number,
  liveRates: LiveRatesMap | null
): number {
  if (!liveRates) return defaultAvg;
  const fromTradeBucket = liveRates[tradeId]?.[itemId];
  if (
    typeof fromTradeBucket === 'number' &&
    Number.isFinite(fromTradeBucket) &&
    fromTradeBucket > 0
  ) {
    return Math.round(fromTradeBucket);
  }
  const fromFlat = liveRates._flat?.[itemId];
  if (typeof fromFlat === 'number' && Number.isFinite(fromFlat) && fromFlat > 0) {
    return Math.round(fromFlat);
  }
  return defaultAvg;
}
