export interface CfKVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

export interface CfD1Statement {
  bind(...values: unknown[]): CfD1Statement;
  run(): Promise<{ success: boolean }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all?<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
}

export interface CfD1Database {
  prepare(query: string): CfD1Statement;
}

export interface CfEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  VITE_PAYSTACK_PUBLIC_KEY?: string;
  PAYSTACK_PUBLIC_KEY?: string;
  PAYSTACK_SECRET_KEY?: string;
  VITE_WHATSAPP_NUMBER?: string;
  WHATSAPP_NUMBER?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_SESSION_SECRET?: string;
  APP_URL?: string;
  BSK_KV?: CfKVNamespace;
  TOOLKITS_KV?: CfKVNamespace;
  BSK_DB?: CfD1Database;
}

export interface CfPagesContext {
  request: Request;
  env: CfEnv;
}

export interface VerifiedEdgeReceipt {
  receiptRef: string;
  email: string;
  productId: string;
  productTitle: string;
  amountKsh: number;
  paymentMethod: 'mpesa' | 'card';
  paidAt?: string;
}

export const PRODUCT_CATALOG: Record<
  string,
  { id: string; title: string; amountKsh: number }
> = {
  'single-quote': {
    id: 'single-quote',
    title: 'Single Quote / Floor Plan PDF Download',
    amountKsh: 350,
  },
  'trade-material-calc': {
    id: 'trade-material-calc',
    title: '6-in-1 Trade Material Calculator Spreadsheet (.xlsx)',
    amountKsh: 950,
  },
  'home-builder-tracker': {
    id: 'home-builder-tracker',
    title: '2026 Kenyan Home Builder Budget & M-Pesa Tracker (.xlsx)',
    amountKsh: 1500,
  },
  'builder-pass-30d': {
    id: 'builder-pass-30d',
    title: 'All-Access Homeowner Pass (1-Time · 20 AI Scans)',
    amountKsh: 1550,
  },
  'builder-pass-upgrade': {
    id: 'builder-pass-upgrade',
    title: 'All-Access Homeowner Pass Upgrade (KSh 350 Credit)',
    amountKsh: 1200,
  },
  'ai-scan-topup-20': {
    id: 'ai-scan-topup-20',
    title: '+20 AI Floor-Plan Scans Top-Up',
    amountKsh: 500,
  },
  'contractor-pro-30d': {
    id: 'contractor-pro-30d',
    title: 'Contractor / QS Pro (30-Day Pass · 100 AI Scans)',
    amountKsh: 3500,
  },
};

export interface AiScanQuotaState {
  accountKey: string;
  totalGranted: number;
  used: number;
  remaining: number;
  planTier: 'free-trial' | 'homeowner' | 'contractor-pro';
  proExpiresAt: string | null;
  creditedRefs: string[];
  updatedAt: string;
}

export function getAiScanGrantForProduct(productId: string): {
  scans: number;
  tier?: 'homeowner' | 'contractor-pro';
  daysValid?: number;
} {
  if (productId === 'contractor-pro-30d') {
    return { scans: 100, tier: 'contractor-pro', daysValid: 30 };
  }
  if (productId === 'builder-pass-30d' || productId === 'builder-pass-upgrade') {
    return { scans: 20, tier: 'homeowner' };
  }
  if (productId === 'ai-scan-topup-20') {
    return { scans: 20 };
  }
  return { scans: 0 };
}

export function normalizeQuotaAccountKey(raw?: string | null): string {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return '';
  if (cleaned.includes('@')) return cleaned.toLowerCase();
  if (/^[A-Za-z0-9_.-]{6,64}$/.test(cleaned)) return cleaned;
  return '';
}

async function ensureAiQuotaTable(env: CfEnv): Promise<void> {
  if (!env.BSK_DB) return;
  try {
    await env.BSK_DB.prepare(
      `CREATE TABLE IF NOT EXISTS ai_quotas (
        account_key TEXT PRIMARY KEY,
        total_granted INTEGER NOT NULL DEFAULT 0,
        used INTEGER NOT NULL DEFAULT 0,
        plan_tier TEXT NOT NULL DEFAULT 'free-trial',
        pro_expires_at TEXT,
        credited_refs TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL
      )`
    ).run();
  } catch {
    // ignore if D1 migrations are strict or unbound
  }
}

async function readQuotaRecordEdge(env: CfEnv, accountKey: string): Promise<AiScanQuotaState> {
  const nowIso = new Date().toISOString();
  const base: AiScanQuotaState = {
    accountKey,
    totalGranted: 0,
    used: 0,
    remaining: 0,
    planTier: 'free-trial',
    proExpiresAt: null,
    creditedRefs: [],
    updatedAt: nowIso,
  };
  if (!accountKey) return base;

  const kv = getKvNamespace(env);
  if (kv) {
    try {
      const resolvedAlias = await kv.get(`aiquota_alias:${accountKey}`);
      const lookupKey = resolvedAlias || accountKey;
      const raw = await kv.get(`aiquota:${lookupKey}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AiScanQuotaState>;
        const totalGranted = Math.max(0, Number(parsed.totalGranted) || 0);
        const used = Math.max(0, Number(parsed.used) || 0);
        return {
          accountKey: lookupKey,
          totalGranted,
          used,
          remaining: Math.max(0, totalGranted - used),
          planTier:
            parsed.planTier === 'contractor-pro' || parsed.planTier === 'homeowner'
              ? parsed.planTier
              : 'free-trial',
          proExpiresAt: typeof parsed.proExpiresAt === 'string' ? parsed.proExpiresAt : null,
          creditedRefs: Array.isArray(parsed.creditedRefs) ? parsed.creditedRefs : [],
          updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : nowIso,
        };
      }
    } catch {
      // ignore KV error
    }
  }

  if (env.BSK_DB) {
    try {
      await ensureAiQuotaTable(env);
      const row = await env.BSK_DB.prepare(
        `SELECT account_key, total_granted, used, plan_tier, pro_expires_at, credited_refs, updated_at FROM ai_quotas WHERE account_key = ? LIMIT 1`
      )
        .bind(accountKey)
        .first<{
          account_key: string;
          total_granted: number;
          used: number;
          plan_tier: string;
          pro_expires_at: string | null;
          credited_refs: string;
          updated_at: string;
        }>();
      if (row) {
        const totalGranted = Math.max(0, Number(row.total_granted) || 0);
        const used = Math.max(0, Number(row.used) || 0);
        return {
          accountKey: row.account_key,
          totalGranted,
          used,
          remaining: Math.max(0, totalGranted - used),
          planTier:
            row.plan_tier === 'contractor-pro' || row.plan_tier === 'homeowner'
              ? row.plan_tier
              : 'free-trial',
          proExpiresAt: row.pro_expires_at || null,
          creditedRefs: (() => {
            try {
              const parsed = JSON.parse(row.credited_refs || '[]');
              return Array.isArray(parsed) ? parsed : [];
            } catch {
              return [];
            }
          })(),
          updatedAt: row.updated_at || nowIso,
        };
      }
    } catch {
      // ignore D1 error
    }
  }

  return base;
}

async function writeQuotaRecordEdge(env: CfEnv, state: AiScanQuotaState): Promise<void> {
  const normalized: AiScanQuotaState = {
    ...state,
    remaining: Math.max(0, state.totalGranted - state.used),
    updatedAt: new Date().toISOString(),
  };

  const kv = getKvNamespace(env);
  if (kv && normalized.accountKey) {
    try {
      await kv.put(`aiquota:${normalized.accountKey}`, JSON.stringify(normalized), {
        expirationTtl: 60 * 60 * 24 * 365,
      });
    } catch {
      // ignore
    }
  }

  if (env.BSK_DB && normalized.accountKey) {
    try {
      await ensureAiQuotaTable(env);
      await env.BSK_DB.prepare(
        `INSERT INTO ai_quotas (account_key, total_granted, used, plan_tier, pro_expires_at, credited_refs, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(account_key) DO UPDATE SET
           total_granted = excluded.total_granted,
           used = excluded.used,
           plan_tier = excluded.plan_tier,
           pro_expires_at = excluded.pro_expires_at,
           credited_refs = excluded.credited_refs,
           updated_at = excluded.updated_at`
      )
        .bind(
          normalized.accountKey,
          normalized.totalGranted,
          normalized.used,
          normalized.planTier,
          normalized.proExpiresAt,
          JSON.stringify(normalized.creditedRefs.slice(0, 60)),
          normalized.updatedAt
        )
        .run();
    } catch {
      // ignore D1 error
    }
  }
}

export async function creditAiScansForReceiptEdge(
  env: CfEnv,
  receipt: VerifiedEdgeReceipt
): Promise<AiScanQuotaState | null> {
  const grant = getAiScanGrantForProduct(receipt.productId);
  if (grant.scans <= 0) return null;

  const accountKey =
    normalizeQuotaAccountKey(receipt.email) || normalizeQuotaAccountKey(receipt.receiptRef);
  if (!accountKey) return null;

  const kv = getKvNamespace(env);
  if (kv && receipt.receiptRef && receipt.receiptRef !== accountKey) {
    try {
      await kv.put(`aiquota_alias:${receipt.receiptRef}`, accountKey, {
        expirationTtl: 60 * 60 * 24 * 365,
      });
    } catch {
      // ignore
    }
  }

  const current = await readQuotaRecordEdge(env, accountKey);
  if (current.creditedRefs.includes(receipt.receiptRef)) {
    return current;
  }

  const nextGranted = current.totalGranted + grant.scans;
  let nextTier = current.planTier;
  let nextProExpires = current.proExpiresAt;

  if (grant.tier === 'contractor-pro') {
    nextTier = 'contractor-pro';
    const baseTime =
      nextProExpires && new Date(nextProExpires).getTime() > Date.now()
        ? new Date(nextProExpires).getTime()
        : Date.now();
    nextProExpires = new Date(
      baseTime + (grant.daysValid || 30) * 24 * 60 * 60 * 1000
    ).toISOString();
  } else if (grant.tier === 'homeowner' && nextTier !== 'contractor-pro') {
    nextTier = 'homeowner';
  }

  const updated: AiScanQuotaState = {
    accountKey,
    totalGranted: nextGranted,
    used: current.used,
    remaining: Math.max(0, nextGranted - current.used),
    planTier: nextTier,
    proExpiresAt: nextProExpires,
    creditedRefs: [receipt.receiptRef, ...current.creditedRefs].slice(0, 60),
    updatedAt: new Date().toISOString(),
  };

  await writeQuotaRecordEdge(env, updated);
  return updated;
}

export async function getAiQuotaEdge(
  env: CfEnv,
  rawAccountKey: string,
  extraReceiptRefs: string[] = []
): Promise<AiScanQuotaState> {
  const accountKey = normalizeQuotaAccountKey(rawAccountKey);
  let state = await readQuotaRecordEdge(env, accountKey);

  const kv = getKvNamespace(env);
  if (kv && accountKey.includes('@')) {
    try {
      const rawEmailList = await kv.get(`email:${accountKey}`);
      if (rawEmailList) {
        const receipts = JSON.parse(rawEmailList) as VerifiedEdgeReceipt[];
        for (const r of receipts) {
          if (getAiScanGrantForProduct(r.productId).scans > 0 && !state.creditedRefs.includes(r.receiptRef)) {
            const updated = await creditAiScansForReceiptEdge(env, r);
            if (updated) state = updated;
          }
        }
      }
    } catch {
      // ignore
    }
  }

  if (kv && extraReceiptRefs.length > 0) {
    for (const ref of extraReceiptRefs.slice(0, 15)) {
      const cleanRef = String(ref || '').trim();
      if (!cleanRef || state.creditedRefs.includes(cleanRef)) continue;
      try {
        const rawRec = await kv.get(`receipt:${cleanRef}`);
        if (rawRec) {
          const r = JSON.parse(rawRec) as VerifiedEdgeReceipt;
          if (getAiScanGrantForProduct(r.productId).scans > 0) {
            const targetReceipt = accountKey ? { ...r, email: accountKey } : r;
            const updated = await creditAiScansForReceiptEdge(env, targetReceipt);
            if (updated) state = updated;
          }
        }
      } catch {
        // ignore
      }
    }
  }

  return state;
}

export async function consumeAiScanEdge(
  env: CfEnv,
  rawAccountKey: string
): Promise<{ allowed: boolean; quota: AiScanQuotaState }> {
  const accountKey = normalizeQuotaAccountKey(rawAccountKey);
  if (!accountKey) {
    return {
      allowed: true,
      quota: await readQuotaRecordEdge(env, ''),
    };
  }
  const current = await getAiQuotaEdge(env, accountKey);
  if (current.totalGranted <= 0) {
    return { allowed: true, quota: current };
  }
  if (current.remaining <= 0) {
    return { allowed: false, quota: current };
  }
  const next: AiScanQuotaState = {
    ...current,
    used: current.used + 1,
    remaining: Math.max(0, current.totalGranted - (current.used + 1)),
    updatedAt: new Date().toISOString(),
  };
  await writeQuotaRecordEdge(env, next);
  return { allowed: true, quota: next };
}

export async function hasVerifiedSingleQuoteEdge(
  env: CfEnv,
  email: string,
  priorReceiptRef?: string
): Promise<boolean> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanRef = String(priorReceiptRef || '').trim();
  const kv = getKvNamespace(env);

  if (kv) {
    if (cleanEmail) {
      try {
        const rawList = await kv.get(`email:${cleanEmail}`);
        if (rawList) {
          const parsed = JSON.parse(rawList) as VerifiedEdgeReceipt[];
          if (parsed.some((r) => r.productId === 'single-quote')) return true;
        }
      } catch {
        // ignore
      }
    }
    if (cleanRef && /^[A-Za-z0-9_.-]{6,64}$/.test(cleanRef)) {
      try {
        const rawRec = await kv.get(`receipt:${cleanRef}`);
        if (rawRec) {
          const rec = JSON.parse(rawRec) as VerifiedEdgeReceipt;
          if (rec.productId === 'single-quote') return true;
        }
      } catch {
        // ignore
      }
    }
  }

  if (env.BSK_DB) {
    try {
      const row = await env.BSK_DB.prepare(
        `SELECT receipt_ref FROM purchases WHERE product_id = 'single-quote' AND (LOWER(email) = ? OR receipt_ref = ?) LIMIT 1`
      )
        .bind(cleanEmail, cleanRef)
        .first<{ receipt_ref: string }>();
      if (row?.receipt_ref) return true;
    } catch {
      // ignore
    }
  }

  if (cleanRef && /^[A-Za-z0-9_.-]{6,64}$/.test(cleanRef) && env.PAYSTACK_SECRET_KEY) {
    try {
      const psResp = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(cleanRef)}`,
        { headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}` } }
      );
      const psJson = (await psResp.json()) as {
        status?: boolean;
        data?: { status?: string; currency?: string; amount?: number; metadata?: { productId?: string } };
      };
      if (
        psResp.ok &&
        psJson.status &&
        psJson.data?.status === 'success' &&
        psJson.data.currency === 'KES' &&
        (psJson.data.metadata?.productId === 'single-quote' || (psJson.data.amount || 0) >= 35000)
      ) {
        return true;
      }
    } catch {
      // ignore
    }
  }

  return false;
}

export function getKvNamespace(env: CfEnv): CfKVNamespace | undefined {
  return env.BSK_KV || env.TOOLKITS_KV;
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function normalizeKenyanPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (/^254[17]\d{8}$/.test(digits)) return digits;
  if (/^0[17]\d{8}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^[17]\d{8}$/.test(digits)) return `254${digits}`;
  return null;
}

export function randomHex(byteLength = 4): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export async function verifyPaystackHmacSha512(
  rawBody: string,
  signatureHeader: string,
  secretKey: string
): Promise<boolean> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secretKey),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign']
  );
  const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody));
  const expectedHex = Array.from(new Uint8Array(signatureBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const actualHex = signatureHeader.trim().toLowerCase();
  if (expectedHex.length !== actualHex.length) return false;

  let diff = 0;
  for (let i = 0; i < expectedHex.length; i++) {
    diff |= expectedHex.charCodeAt(i) ^ actualHex.charCodeAt(i);
  }
  return diff === 0;
}

export async function storeVerifiedReceiptEdge(
  env: CfEnv,
  receipt: VerifiedEdgeReceipt
): Promise<void> {
  const enriched: VerifiedEdgeReceipt = {
    ...receipt,
    paidAt: receipt.paidAt || new Date().toISOString(),
  };

  const kv = getKvNamespace(env);
  if (kv) {
    try {
      await kv.put(`receipt:${enriched.receiptRef}`, JSON.stringify(enriched), {
        expirationTtl: 60 * 60 * 24 * 365,
      });

      const cleanEmail = enriched.email.trim().toLowerCase();
      if (cleanEmail) {
        const emailKey = `email:${cleanEmail}`;
        const rawList = await kv.get(emailKey);
        const existingList: VerifiedEdgeReceipt[] = rawList ? JSON.parse(rawList) : [];
        if (!existingList.some((item) => item.receiptRef === enriched.receiptRef)) {
          existingList.unshift(enriched);
          await kv.put(emailKey, JSON.stringify(existingList.slice(0, 50)), {
            expirationTtl: 60 * 60 * 24 * 365,
          });
        }
      }
    } catch {
      // ignore if KV namespace not bound
    }
  }

  if (env.BSK_DB) {
    try {
      await env.BSK_DB.prepare(
        `INSERT OR IGNORE INTO purchases (receipt_ref, email, product_id, product_title, amount_ksh, payment_method, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          enriched.receiptRef,
          enriched.email,
          enriched.productId,
          enriched.productTitle,
          enriched.amountKsh,
          enriched.paymentMethod,
          enriched.paidAt
        )
        .run();
    } catch {
      // ignore if D1 schema differs or is unbound
    }
  }

  await creditAiScansForReceiptEdge(env, enriched);
}

export const GEMINI_FALLBACK_MODELS: readonly string[] = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
];

const GEMINI_RETRY_STATUSES = new Set([404, 429, 500, 503, 504]);

export interface GeminiApiResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  error?: { message?: string; status?: string };
}

export type GeminiFallbackResult =
  | { ok: true; json: GeminiApiResponse; model: string; status: number }
  | { ok: false; status: number; message: string };

export async function callGeminiWithFallback(
  apiKey: string,
  payload: unknown,
  models: readonly string[] = GEMINI_FALLBACK_MODELS
): Promise<GeminiFallbackResult> {
  let status = 503;
  let message = 'The AI service is busy right now. Please try again in a moment.';

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify(payload),
        }
      );
      const json = (await resp.json().catch(() => ({}))) as GeminiApiResponse;
      if (resp.ok) {
        return { ok: true, json, model, status: resp.status };
      }
      status = resp.status;
      message = json.error?.message || `Gemini request failed with status ${resp.status}.`;
      if (!GEMINI_RETRY_STATUSES.has(resp.status)) {
        break;
      }
    } catch {
      status = 503;
      message = 'Could not reach the Gemini AI service. Please try again.';
    }
    if (i < models.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }

  return { ok: false, status, message };
}

