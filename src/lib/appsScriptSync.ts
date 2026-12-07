import { useEffect, useState } from 'react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from './firebase';
import { BRAND_CONFIG } from '../config/brand';
import { STRUCTURAL_LIVE_RATES } from '../data/liveRatesCatalog';

export interface LeadSnapshotPayload {
  mode: string;
  countyCode: string;
  houseType: 'bungalow' | 'maisonette' | 'bedsitter';
  bedrooms: number;
  bathrooms: number;
  livingSize: 'compact' | 'standard' | 'spacious';
  soilCode: 'red-firm' | 'black-cotton' | 'sloped-rocky';
  roofType: 'pitched-mabati' | 'stone-coated' | 'hidden-parapet' | 'flat-slab';
  finishTier: 'economy' | 'standard' | 'premium';
  includeMep: boolean;
  singleTradeQty: number;
  overrideSqm?: number;
  areaLabel?: string;
}

export interface AppsScriptLeadPayload {
  quoteNumber: string;
  receiptRef?: string;
  customerName?: string;
  trade: string;
  email: string;
  phone?: string;
  county: string;
  project?: string;
  finishTier?: string;
  areaLabel?: string;
  partner?: string;
  materialsTotal?: number;
  labourTotal?: number;
  grandTotal?: number;
  paidAmountKsh?: number;
  paymentMethod?: 'mpesa' | 'card' | 'none';
  productId?: string;
  status?: string;
  snapshot?: LeadSnapshotPayload;
}

function buildDefaultSeedRates(): Record<string, number> {
  const seed: Record<string, number> = {
    economy: 29500,
    standard: 39500,
    premium: 56000,
    cementBag: 680,
    rebarD12: 1100,
    sandTonne: 1750,
    ballastTonne: 1550,
    mabatiM: 490,
  };

  for (const items of Object.values(STRUCTURAL_LIVE_RATES)) {
    if (Array.isArray(items)) {
      for (const item of items) {
        if (item?.id && typeof item.price === 'number' && item.price > 0) {
          seed[item.id] = item.price;
        }
      }
    }
  }
  return seed;
}

export async function postAppsScriptLead(payload: AppsScriptLeadPayload): Promise<void> {
  const leadId = `lead_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const leadDoc: Record<string, unknown> = {
    id: leadId,
    userId: auth.currentUser?.uid ?? null,
    quoteNumber: String(payload.quoteNumber || `BSK-${Date.now()}`).slice(0, 64),
    email: String(payload.email || '').trim().slice(0, 160),
    county: String(payload.county || 'Nairobi').trim().slice(0, 60),
    trade: String(payload.trade || 'Construction Quote').trim().slice(0, 120),
    materialsTotal: Math.max(0, Math.round(Number(payload.materialsTotal) || 0)),
    labourTotal: Math.max(0, Math.round(Number(payload.labourTotal) || 0)),
    grandTotal: Math.max(0, Math.round(Number(payload.grandTotal) || 0)),
    status: String(payload.status || 'Estimate').trim().slice(0, 48),
    createdAt: serverTimestamp(),
  };

  if (payload.receiptRef?.trim()) {
    leadDoc.receiptRef = payload.receiptRef.trim().slice(0, 64);
  }
  if (payload.customerName?.trim()) {
    leadDoc.customerName = payload.customerName.trim().slice(0, 120);
  }
  if (payload.phone?.trim()) {
    leadDoc.phone = payload.phone.trim().slice(0, 24);
  }
  if (payload.project?.trim()) {
    leadDoc.project = payload.project.trim().slice(0, 160);
  }
  if (payload.finishTier?.trim()) {
    leadDoc.finishTier = payload.finishTier.trim().slice(0, 32);
  }
  if (payload.areaLabel?.trim()) {
    leadDoc.areaLabel = payload.areaLabel.trim().slice(0, 40);
  }
  if (typeof payload.paidAmountKsh === 'number' && Number.isFinite(payload.paidAmountKsh)) {
    leadDoc.paidAmountKsh = Math.max(0, Math.round(payload.paidAmountKsh));
  }
  if (payload.paymentMethod) {
    leadDoc.paymentMethod = payload.paymentMethod;
  }
  if (payload.productId?.trim()) {
    leadDoc.productId = payload.productId.trim().slice(0, 40);
  }
  if (payload.partner?.trim()) {
    leadDoc.partner = payload.partner.trim().slice(0, 64);
  }
  if (payload.snapshot) {
    const cleanSnapshot: Record<string, unknown> = {
      mode: String(payload.snapshot.mode).slice(0, 32),
      countyCode: String(payload.snapshot.countyCode).slice(0, 12),
      houseType: payload.snapshot.houseType,
      bedrooms: Math.max(1, Math.min(20, Math.round(payload.snapshot.bedrooms))),
      bathrooms: Math.max(1, Math.min(20, Math.round(payload.snapshot.bathrooms))),
      livingSize: payload.snapshot.livingSize,
      soilCode: payload.snapshot.soilCode,
      roofType: payload.snapshot.roofType,
      finishTier: payload.snapshot.finishTier,
      includeMep: Boolean(payload.snapshot.includeMep),
      singleTradeQty: Math.max(1, Math.min(100000, Math.round(payload.snapshot.singleTradeQty))),
    };
    if (
      typeof payload.snapshot.overrideSqm === 'number' &&
      Number.isFinite(payload.snapshot.overrideSqm) &&
      payload.snapshot.overrideSqm > 0
    ) {
      cleanSnapshot.overrideSqm = Math.round(payload.snapshot.overrideSqm);
    }
    if (payload.snapshot.areaLabel?.trim()) {
      cleanSnapshot.areaLabel = payload.snapshot.areaLabel.trim().slice(0, 40);
    }
    leadDoc.snapshot = cleanSnapshot;
  }

  try {
    await setDoc(doc(db, 'leads', leadId), leadDoc);
  } catch {
    // Fallback cleanly if rules are pending deployment or offline
  }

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
  _timeoutMs = 5000
): Promise<LiveRatesMap | null> {
  if (typeof window === 'undefined') return null;

  try {
    const rateRef = doc(db, 'rates', 'current');
    const snap = await getDoc(rateRef);

    let rawData: Record<string, unknown> | null = snap.exists()
      ? (snap.data() as Record<string, unknown>)
      : null;

    if (!rawData || Object.keys(rawData).length === 0) {
      const seed = buildDefaultSeedRates();
      if (auth.currentUser?.email === 'bldsmartkenya@gmail.com') {
        await setDoc(rateRef, seed, { merge: true }).catch(() => {});
      }
      rawData = seed;
    }

    const valid = normalizeRatesPayload(rawData);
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
