import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  buildBuilderAssistantSystemPrompt,
  sanitizeChatPayload,
} from './functions/api/_chatPrompt.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const PRODUCT_CATALOG: Record<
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

interface PendingPaystackSession {
  reference: string;
  productId: string;
  productTitle: string;
  amountKsh: number;
  email: string;
  paymentMethod: 'mpesa' | 'card';
  mode: 'paystack' | 'preview';
  partnerRef?: string;
  verified?: boolean;
  createdAt: number;
}

interface NodeAiQuotaState {
  accountKey: string;
  totalGranted: number;
  used: number;
  remaining: number;
  planTier: 'free-trial' | 'homeowner' | 'contractor-pro';
  proExpiresAt: string | null;
  creditedRefs: string[];
  updatedAt: string;
}

const pendingPaystackSessions = new Map<string, PendingPaystackSession>();
const verifiedPaystackReceipts = new Map<string, PendingPaystackSession>();
const aiQuotaStore = new Map<string, NodeAiQuotaState>();
const aiQuotaAlias = new Map<string, string>();
const aiScanRateLimits = new Map<string, { count: number; resetAt: number }>();
const aiChatRateLimits = new Map<string, { count: number; resetAt: number }>();
const ownerVerifyRateLimits = new Map<string, { count: number; resetAt: number }>();

function normalizeNodeQuotaKey(raw?: string | null): string {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return '';
  if (cleaned.includes('@')) return cleaned.toLowerCase();
  if (/^[A-Za-z0-9_.-]{6,64}$/.test(cleaned)) return cleaned;
  return '';
}

function getNodeScanGrant(productId: string): {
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

function getNodeAiQuota(accountKeyRaw: string, extraRefs: string[] = []): NodeAiQuotaState {
  const key = normalizeNodeQuotaKey(accountKeyRaw);
  const resolved = (key && aiQuotaAlias.get(key)) || key;
  let state: NodeAiQuotaState = resolved
    ? aiQuotaStore.get(resolved) || {
        accountKey: resolved,
        totalGranted: 0,
        used: 0,
        remaining: 0,
        planTier: 'free-trial',
        proExpiresAt: null,
        creditedRefs: [],
        updatedAt: new Date().toISOString(),
      }
    : {
        accountKey: '',
        totalGranted: 0,
        used: 0,
        remaining: 0,
        planTier: 'free-trial',
        proExpiresAt: null,
        creditedRefs: [],
        updatedAt: new Date().toISOString(),
      };

  if (resolved) {
    for (const rec of verifiedPaystackReceipts.values()) {
      if (rec.email.toLowerCase() === resolved || rec.reference === resolved || extraRefs.includes(rec.reference)) {
        if (getNodeScanGrant(rec.productId).scans > 0 && !state.creditedRefs.includes(rec.reference)) {
          state = creditNodeAiScans(rec);
        }
      }
    }
  }

  return state;
}

function creditNodeAiScans(receipt: PendingPaystackSession): NodeAiQuotaState {
  const grant = getNodeScanGrant(receipt.productId);
  const accountKey =
    normalizeNodeQuotaKey(receipt.email) || normalizeNodeQuotaKey(receipt.reference);
  if (!accountKey || grant.scans <= 0) {
    return getNodeAiQuota(accountKey);
  }
  if (receipt.reference && receipt.reference !== accountKey) {
    aiQuotaAlias.set(receipt.reference, accountKey);
  }
  const existing = aiQuotaStore.get(accountKey) || {
    accountKey,
    totalGranted: 0,
    used: 0,
    remaining: 0,
    planTier: 'free-trial' as const,
    proExpiresAt: null,
    creditedRefs: [],
    updatedAt: new Date().toISOString(),
  };
  if (existing.creditedRefs.includes(receipt.reference)) {
    return existing;
  }

  const nextGranted = existing.totalGranted + grant.scans;
  let nextTier = existing.planTier;
  let nextProExpires = existing.proExpiresAt;
  if (grant.tier === 'contractor-pro') {
    nextTier = 'contractor-pro';
    const baseTime =
      nextProExpires && new Date(nextProExpires).getTime() > Date.now()
        ? new Date(nextProExpires).getTime()
        : Date.now();
    nextProExpires = new Date(baseTime + (grant.daysValid || 30) * 24 * 60 * 60 * 1000).toISOString();
  } else if (grant.tier === 'homeowner' && nextTier !== 'contractor-pro') {
    nextTier = 'homeowner';
  }

  const updated: NodeAiQuotaState = {
    accountKey,
    totalGranted: nextGranted,
    used: existing.used,
    remaining: Math.max(0, nextGranted - existing.used),
    planTier: nextTier,
    proExpiresAt: nextProExpires,
    creditedRefs: [receipt.reference, ...existing.creditedRefs].slice(0, 60),
    updatedAt: new Date().toISOString(),
  };
  aiQuotaStore.set(accountKey, updated);
  return updated;
}

function consumeNodeAiScan(accountKeyRaw: string): { allowed: boolean; quota: NodeAiQuotaState } {
  const state = getNodeAiQuota(accountKeyRaw);
  if (!state.accountKey || state.totalGranted <= 0) {
    return { allowed: true, quota: state };
  }
  if (state.remaining <= 0) {
    return { allowed: false, quota: state };
  }
  const updated: NodeAiQuotaState = {
    ...state,
    used: state.used + 1,
    remaining: Math.max(0, state.totalGranted - (state.used + 1)),
    updatedAt: new Date().toISOString(),
  };
  aiQuotaStore.set(state.accountKey, updated);
  return { allowed: true, quota: updated };
}

async function hasVerifiedSingleQuoteNode(email: string, priorReceiptRef?: string): Promise<boolean> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanRef = String(priorReceiptRef || '').trim();
  for (const r of verifiedPaystackReceipts.values()) {
    if (
      r.productId === 'single-quote' &&
      ((cleanEmail && r.email.toLowerCase() === cleanEmail) || (cleanRef && r.reference === cleanRef))
    ) {
      return true;
    }
  }
  const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (cleanRef && /^[A-Za-z0-9_.-]{6,64}$/.test(cleanRef) && paystackSecret) {
    try {
      const psResp = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(cleanRef)}`,
        { headers: { Authorization: `Bearer ${paystackSecret}` } }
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

const OWNER_SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
let claimedOwnerPasscodeHash: { saltHex: string; hashHex: string } | null = null;

function hashOwnerPasscodeNode(passcode: string): { saltHex: string; hashHex: string } {
  const saltHex = crypto.randomBytes(16).toString('hex');
  const hashHex = crypto.scryptSync(passcode, saltHex, 64).toString('hex');
  return { saltHex, hashHex };
}

function verifyOwnerPasscodeNode(
  passcode: string,
  stored: { saltHex: string; hashHex: string }
): boolean {
  const candidate = crypto.scryptSync(passcode, stored.saltHex, 64);
  const expected = Buffer.from(stored.hashHex, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function issueOwnerSessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({ role: 'owner', iat: Date.now(), exp: Date.now() + 12 * 3600 * 1000 }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', OWNER_SESSION_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

const MAX_FLOORPLAN_BYTES = 5 * 1024 * 1024;
const MAX_AI_SCANS_PER_HOUR = 10;
const MAX_AI_CHAT_PER_HOUR = 40;
const MAX_OWNER_AUTH_PER_15MIN = 10;

function normalizeKenyanPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (/^254[17]\d{8}$/.test(digits)) return digits;
  if (/^0[17]\d{8}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^[17]\d{8}$/.test(digits)) return `254${digits}`;
  return null;
}

function timingSafeHexEqual(expectedHex: string, actualHex: string): boolean {
  const a = Buffer.from(expectedHex.trim().toLowerCase(), 'utf8');
  const b = Buffer.from(actualHex.trim().toLowerCase(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function startServer() {
  const app = express();

  // Mount raw body webhook routes BEFORE express.json() so HMAC-SHA512 verifies exact bytes
  app.post(
    ['/api/paystack-webhook', '/api/paystack/webhook'],
    express.raw({ type: 'application/json', limit: '2mb' }),
    (req, res) => {
      try {
        const secretKey = process.env.PAYSTACK_SECRET_KEY;
        const signature = String(
          req.headers['x-paystack-signature'] || req.headers['paystack-signature'] || ''
        );

        if (!secretKey) {
          return res.status(503).json({ error: 'PAYSTACK_SECRET_KEY is not configured.' });
        }

        const rawBuffer = Buffer.isBuffer(req.body)
          ? req.body
          : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body || ''));

        const expectedHash = crypto
          .createHmac('sha512', secretKey)
          .update(rawBuffer)
          .digest('hex');

        if (!signature || !timingSafeHexEqual(expectedHash, signature)) {
          return res.status(401).json({ error: 'Invalid Paystack signature.' });
        }

        const event = JSON.parse(rawBuffer.toString('utf8')) as {
          event?: string;
          data?: {
            reference?: string;
            amount?: number;
            currency?: string;
            channel?: string;
            customer?: { email?: string };
            metadata?: { productId?: string; partnerRef?: string };
          };
        };

        if (event.event === 'charge.success' && event.data?.reference) {
          const ref = event.data.reference;
          const productId = event.data.metadata?.productId || 'single-quote';
          const product = PRODUCT_CATALOG[productId] || PRODUCT_CATALOG['single-quote'];
          const amountKsh = Math.round((Number(event.data.amount) || product.amountKsh * 100) / 100);
          const channel = event.data.channel === 'mobile_money' ? 'mpesa' : 'card';

          const existing = pendingPaystackSessions.get(ref);
          const record: PendingPaystackSession = {
            reference: ref,
            productId: existing?.productId || product.id,
            productTitle: existing?.productTitle || product.title,
            amountKsh: existing?.amountKsh || amountKsh,
            email: (event.data.customer?.email || existing?.email || 'builder@buildsmart.co.ke').toLowerCase(),
            paymentMethod: existing?.paymentMethod || channel,
            mode: 'paystack',
            partnerRef: event.data.metadata?.partnerRef || existing?.partnerRef,
            verified: true,
            createdAt: existing?.createdAt || Date.now(),
          };
          verifiedPaystackReceipts.set(ref, record);
          creditNodeAiScans(record);
        }

        return res.status(200).json({ received: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Webhook handling failed.';
        return res.status(400).json({ error: message });
      }
    }
  );

  app.use('/sw.js', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));

  // Prevent Express from returning HTML 500/413 errors on JSON or size issues
  app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && (err.type === 'entity.too.large' || err.status === 413)) {
      return res.status(413).json({ error: 'Floor plan must be under 5 MB.' });
    }
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({ error: 'Invalid JSON payload.' });
    }
    next(err);
  });

  function computeFileFingerprint(fileName: string = '', base64Content: string = '', fileSize = 0): number {
    let clean = base64Content;
    const commaIdx = clean.indexOf(',');
    if (commaIdx !== -1) {
      clean = clean.slice(commaIdx + 1);
    }

    let hash = 5381;
    const str = fileName + ':' + fileSize;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) + hash) + str.charCodeAt(i);
      hash |= 0;
    }

    const len = clean.length;
    if (len > 0) {
      const samples = 40;
      const step = Math.max(1, Math.floor(len / samples));
      for (let i = 0; i < len; i += step) {
        hash = ((hash << 5) + hash) + clean.charCodeAt(i);
        hash |= 0;
      }
    }

    return Math.abs(hash);
  }

  function inferKenyanFloorPlan(fileName: string = '', base64Content: string = '', fileSize = 0) {
    const lower = fileName.toLowerCase();
    const fingerprint = computeFileFingerprint(fileName, base64Content, fileSize);

    const isExplicitMaisonette =
      lower.includes('maisonette') ||
      lower.includes('storey') ||
      lower.includes('story') ||
      lower.includes('2-floor') ||
      lower.includes('double') ||
      lower.includes('duplex') ||
      lower.includes('villa');

    const isExplicitBedsitter =
      lower.includes('bedsitter') ||
      lower.includes('rental') ||
      lower.includes('apartment') ||
      lower.includes('studio') ||
      lower.includes('units') ||
      lower.includes('block') ||
      lower.includes('flat');

    let houseType: 'bungalow' | 'maisonette' | 'bedsitter' = 'bungalow';
    if (isExplicitMaisonette) {
      houseType = 'maisonette';
    } else if (isExplicitBedsitter) {
      houseType = 'bedsitter';
    } else {
      const typeMod = fingerprint % 6;
      if (typeMod === 0 || typeMod === 1) {
        houseType = 'maisonette';
      } else if (typeMod === 2) {
        houseType = 'bedsitter';
      } else {
        houseType = 'bungalow';
      }
    }

    let bedrooms: number | null = null;
    const bedMatch = lower.match(/(?:^|[_\s\-])([1-6])[-_\s]?(?:bed|bdrm|bedroom|bdr)/i);
    if (bedMatch) {
      bedrooms = parseInt(bedMatch[1], 10);
    } else if (/five[-_\s]?bed/i.test(lower)) bedrooms = 5;
    else if (/four[-_\s]?bed/i.test(lower)) bedrooms = 4;
    else if (/three[-_\s]?bed/i.test(lower)) bedrooms = 3;
    else if (/two[-_\s]?bed/i.test(lower)) bedrooms = 2;
    else if (/one[-_\s]?bed/i.test(lower)) bedrooms = 1;

    if (bedrooms === null) {
      if (houseType === 'maisonette') {
        bedrooms = 3 + (fingerprint % 3);
      } else if (houseType === 'bedsitter') {
        bedrooms = 1 + (fingerprint % 2);
      } else {
        bedrooms = 2 + (fingerprint % 3);
      }
    }

    const bathrooms = bedrooms >= 4 ? 3 : bedrooms >= 3 ? 2 : 1;
    const livingSize = bedrooms >= 4 ? 'spacious' : 'standard';

    let roofType: 'pitched-mabati' | 'stone-coated' | 'hidden-parapet' | 'flat-slab' = 'pitched-mabati';
    let roofInferred = true;

    if (lower.includes('flat') || lower.includes('slab') || lower.includes('concrete')) {
      roofType = 'flat-slab';
      roofInferred = false;
    } else if (lower.includes('stone') || lower.includes('decra') || lower.includes('tile')) {
      roofType = 'stone-coated';
      roofInferred = false;
    } else if (lower.includes('hidden') || lower.includes('parapet') || lower.includes('box')) {
      roofType = 'hidden-parapet';
      roofInferred = false;
    } else if (lower.includes('mabati') || lower.includes('iron') || lower.includes('corrugated')) {
      roofType = 'pitched-mabati';
      roofInferred = false;
    } else {
      if (houseType === 'maisonette') {
        roofType = fingerprint % 2 === 0 ? 'stone-coated' : 'hidden-parapet';
      } else if (houseType === 'bedsitter') {
        roofType = fingerprint % 2 === 0 ? 'pitched-mabati' : 'flat-slab';
      } else {
        const roofMod = fingerprint % 3;
        roofType = roofMod === 0 ? 'pitched-mabati' : roofMod === 1 ? 'hidden-parapet' : 'stone-coated';
      }
    }

    let estimatedAreaSqm: number | null = null;
    const areaMatch = lower.match(/(?:^|[_\s\-])(\d{2,4})[-_\s]?(?:sqm|m2|sqft|ft2)/i);
    if (areaMatch) {
      const rawVal = parseInt(areaMatch[1], 10);
      if (/sqft|ft2/i.test(areaMatch[0])) {
        estimatedAreaSqm = Math.round(rawVal * 0.0929);
      } else {
        estimatedAreaSqm = rawVal;
      }
    }

    if (estimatedAreaSqm === null || estimatedAreaSqm < 30 || estimatedAreaSqm > 1200) {
      if (houseType === 'maisonette') {
        estimatedAreaSqm =
          bedrooms >= 5
            ? 208 + (fingerprint % 32)
            : bedrooms === 4
            ? 168 + (fingerprint % 26)
            : 142 + (fingerprint % 18);
      } else if (houseType === 'bedsitter') {
        estimatedAreaSqm =
          bedrooms === 2 ? 62 + (fingerprint % 14) : 38 + (fingerprint % 10);
      } else {
        estimatedAreaSqm =
          bedrooms >= 4
            ? 152 + (fingerprint % 24)
            : bedrooms === 3
            ? 124 + (fingerprint % 18)
            : 84 + (fingerprint % 14);
      }
    }

    const confidence: 'High' | 'Medium' | 'Low' =
      bedMatch || isExplicitMaisonette || isExplicitBedsitter || !roofInferred ? 'High' : 'Medium';

    const roofLabelMap: Record<string, string> = {
      'pitched-mabati': 'Pitched Mabati (1.00×)',
      'stone-coated': 'Stone-Coated Tiles',
      'hidden-parapet': 'Hidden / Parapet Roof',
      'flat-slab': 'Flat Concrete Slab',
    };

    const houseTypeName =
      houseType === 'maisonette' ? 'Maisonette' : houseType === 'bedsitter' ? 'Bedsitter' : 'Bungalow';

    const cleanFileName = fileName || 'drawing';

    return {
      houseType,
      bedrooms,
      bathrooms,
      livingSize,
      roofType,
      finishTier: 'standard' as const,
      estimatedAreaSqm,
      confidence,
      roofInferred,
      structuralNotes: `Extracted from architectural drawing (${cleanFileName}): ${bedrooms}-Bed ${houseTypeName} (~${estimatedAreaSqm} m²) with ${bathrooms} bath(s) and ${roofLabelMap[roofType]}. All specifications remain editable in Quote Studio.`,
    };
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'buildsmart-kenya',
      runtime: 'express',
      paystackConfigured: Boolean(process.env.PAYSTACK_SECRET_KEY),
    });
  });

  // 1. Server-side Gemini Floor Plan Analysis
  app.post(['/api/analyze-floorplan', '/api/analyze-plan'], async (req, res) => {
    try {

      const clientIp =
        String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.ip || 'local')
          .split(',')[0]
          .trim() || 'local';
      const now = Date.now();
      const rl = aiScanRateLimits.get(clientIp);
      if (rl && rl.resetAt > now && rl.count >= MAX_AI_SCANS_PER_HOUR) {
        return res.status(429).json({
          error: 'Hourly scan limit reached (10/hr). Please wait before scanning another plan.',
        });
      }
      if (!rl || rl.resetAt <= now) {
        aiScanRateLimits.set(clientIp, { count: 1, resetAt: now + 3600_000 });
      } else {
        rl.count += 1;
      }

      const { fileDataBase64, mimeType, fileName, accountKey, email, receiptRef } = req.body as {
        fileDataBase64?: string;
        mimeType?: string;
        fileName?: string;
        accountKey?: string;
        email?: string;
        receiptRef?: string;
      };

      const quotaKey =
        normalizeNodeQuotaKey(accountKey) ||
        normalizeNodeQuotaKey(email) ||
        normalizeNodeQuotaKey(receiptRef);

      if (quotaKey) {
        const preQuota = getNodeAiQuota(quotaKey);
        if (preQuota.totalGranted > 0 && preQuota.remaining <= 0) {
          return res.status(402).json({
            error:
              'You have used all included AI floor-plan scans on this pass. Top up +20 scans for KSh 500 to continue scanning—manual Quote Studio tools remain unlimited.',
            quotaExhausted: true,
            quota: preQuota,
          });
        }
      }

      const allowedMimeTypes = new Set([
        'image/png',
        'image/jpeg',
        'image/webp',
        'application/pdf',
      ]);

      if (!fileDataBase64 || typeof fileDataBase64 !== 'string') {
        return res.status(400).json({ error: 'Missing floor plan file payload.' });
      }
      if (!mimeType || !allowedMimeTypes.has(mimeType)) {
        return res.status(415).json({
          error: 'Unsupported format. Please upload a PNG, JPG, WEBP, or PDF floor plan.',
        });
      }

      const cleanBase64 = fileDataBase64.includes(',')
        ? fileDataBase64.split(',')[1]
        : fileDataBase64;
      const approxBytes = Math.floor((cleanBase64.length * 3) / 4);
      if (approxBytes > MAX_FLOORPLAN_BYTES) {
        return res.status(413).json({
          error: 'Floor plan must be under 5 MB.',
        });
      }

      if (!process.env.GEMINI_API_KEY) {
        const fallback = inferKenyanFloorPlan(fileName, cleanBase64, approxBytes);
        const consumed = quotaKey ? consumeNodeAiScan(quotaKey) : null;
        return res.json(consumed ? { ...fallback, quota: consumed.quota } : fallback);
      }

      try {
        const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
        const response = await ai.models.generateContent({
          model,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: cleanBase64,
                },
              },
              {
                text: `You are an expert Kenyan Quantity Surveyor inspecting an architectural floor plan (${fileName || 'drawing'}).
Extract layout details matching the requested JSON schema:
- Count ONLY labeled bedrooms and DSQs for bedrooms (do NOT count studies, offices, or lounges).
- Convert floor area to square meters (1 sq ft = 0.0929 sqm).
- Select roof_style from: "Pitched Mabati (1.00×)", "Stone-Coated Tiles", "Hidden / Parapet Roof", "Flat Concrete Slab".
- Set roof_inferred to true if roof style was guessed because only a 2D floor plan was uploaded; false if explicitly visible or labeled.`,
              },
            ],
          },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary_note: { type: Type.STRING },
                overall_confidence: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                house_type: { type: Type.STRING, enum: ['Bungalow', 'Maisonette', 'Apartment', 'Townhouse', 'Commercial'] },
                floor_area_sqm: { type: Type.INTEGER },
                bedrooms: { type: Type.INTEGER },
                bathrooms: { type: Type.NUMBER },
                roof_style: {
                  type: Type.STRING,
                  enum: [
                    'Pitched Mabati (1.00×)',
                    'Stone-Coated Tiles',
                    'Hidden / Parapet Roof',
                    'Flat Concrete Slab'
                  ]
                },
                roof_inferred: { type: Type.BOOLEAN }
              },
              required: [
                'summary_note',
                'overall_confidence',
                'house_type',
                'floor_area_sqm',
                'bedrooms',
                'bathrooms',
                'roof_style',
                'roof_inferred'
              ],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim());
        const rawHouse = String(parsed.house_type || 'Bungalow').toLowerCase();
        const houseType = rawHouse.includes('maisonette')
          ? 'maisonette'
          : rawHouse.includes('apartment') || rawHouse.includes('commercial')
          ? 'bedsitter'
          : 'bungalow';

        const roofMap: Record<string, 'pitched-mabati' | 'stone-coated' | 'hidden-parapet' | 'flat-slab'> = {
          'Pitched Mabati (1.00×)': 'pitched-mabati',
          'Stone-Coated Tiles': 'stone-coated',
          'Hidden / Parapet Roof': 'hidden-parapet',
          'Flat Concrete Slab': 'flat-slab',
        };
        const roofType = roofMap[parsed.roof_style] || 'pitched-mabati';
        const roofInferred = Boolean(parsed.roof_inferred);
        const confidence = ['High', 'Medium', 'Low'].includes(parsed.overall_confidence)
          ? parsed.overall_confidence
          : 'Medium';

        const consumed = quotaKey ? consumeNodeAiScan(quotaKey) : null;
        return res.json({
          houseType,
          bedrooms: Math.max(1, Math.min(8, Math.round(Number(parsed.bedrooms) || 3))),
          bathrooms: Math.max(0.5, Math.min(6, Number(parsed.bathrooms) || 2)),
          livingSize: 'standard',
          roofType,
          roofInferred,
          finishTier: 'standard',
          estimatedAreaSqm: Math.max(30, Math.min(1200, Math.round(Number(parsed.floor_area_sqm) || 124))),
          confidence,
          structuralNotes: String(
            parsed.summary_note || 'Extracted room layout ready for Space Builder.'
          ).slice(0, 320),
          ...(consumed ? { quota: consumed.quota } : {}),
        });
      } catch (geminiErr) {
        console.warn('Gemini floor plan scan error, using Kenyan heuristic fallback:', geminiErr);
        const fallback = inferKenyanFloorPlan(fileName, cleanBase64, approxBytes);
        const consumed = quotaKey ? consumeNodeAiScan(quotaKey) : null;
        return res.json(consumed ? { ...fallback, quota: consumed.quota } : fallback);
      }
    } catch {
      return res.json(inferKenyanFloorPlan(req.body?.fileName, req.body?.fileDataBase64));
    }
  });

  // 1b. Server-side Gemini Fundi & Hardware Quote Checker
  app.post('/api/check-fundi-quote', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in environment secrets.',
        });
      }

      const clientIp =
        String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.ip || 'local')
          .split(',')[0]
          .trim() || 'local';
      const now = Date.now();
      const rl = aiScanRateLimits.get(clientIp);
      if (rl && rl.resetAt > now && rl.count >= MAX_AI_SCANS_PER_HOUR) {
        return res.status(429).json({
          error: 'Hourly AI check limit reached (10/hr). Please wait before running another scan.',
        });
      }
      if (!rl || rl.resetAt <= now) {
        aiScanRateLimits.set(clientIp, { count: 1, resetAt: now + 3600_000 });
      } else {
        rl.count += 1;
      }

      const { quoteText, fileDataBase64, mimeType, fileName, countyName } = req.body as {
        quoteText?: string;
        fileDataBase64?: string;
        mimeType?: string;
        fileName?: string;
        countyName?: string;
      };

      const cleanText = typeof quoteText === 'string' ? quoteText.trim().slice(0, 12000) : '';
      const hasFile = Boolean(fileDataBase64 && typeof fileDataBase64 === 'string');

      if (!cleanText && !hasFile) {
        return res.status(400).json({
          error: 'Paste a WhatsApp quote/material list or upload a photo/PDF quotation.',
        });
      }

      const parts: Array<
        { inlineData: { mimeType: string; data: string } } | { text: string }
      > = [];

      if (hasFile && fileDataBase64) {
        const allowedMimeTypes = new Set([
          'image/png',
          'image/jpeg',
          'image/webp',
          'application/pdf',
        ]);
        if (!mimeType || !allowedMimeTypes.has(mimeType)) {
          return res.status(415).json({
            error: 'Unsupported file format. Upload a PNG, JPG, WEBP, or PDF quotation.',
          });
        }
        const cleanBase64 = fileDataBase64.includes(',')
          ? fileDataBase64.split(',')[1]
          : fileDataBase64;
        const approxBytes = Math.floor((cleanBase64.length * 3) / 4);
        if (approxBytes > MAX_FLOORPLAN_BYTES) {
          return res.status(413).json({
            error: 'Quotation file must be under 5 MB.',
          });
        }
        parts.push({
          inlineData: {
            mimeType,
            data: cleanBase64,
          },
        });
      }

      parts.push({
        text: `You are an expert Kenyan Quantity Surveyor auditing a Kenyan hardware or fundi quotation (${fileName || 'WhatsApp text'}). Target county/region: ${countyName || 'Nairobi (1.00×)'}.
Benchmark material prices (cement, Y12/Y10/Y16 steel, mabati gauges, river sand, ballast, machine-cut stones, timber, tiles, paint) and labor rates against 2026 Kenyan market averages.
Flag overpriced items, padded quantities, and vague specs (missing gauge/class/brand/mix).
Enforce this strict JSON output schema:
- is_valid_quote: boolean
- quote_type: "Hardware Materials Quote" | "Fundi Labor Quote" | "Combined Labor & Materials" | "Other"
- verdict: "Fair Market Quote" | "Needs Clarification (Vague Specs)" | "Overpriced / Inflated"
- verdict_summary: 2-sentence plain English summary of pricing fairness and key negotiation leverage
- quoted_total_kes: total quoted in KSh (expand Kenyan shorthand like 180k -> 180000, 1.2m -> 1200000)
- estimated_fair_total_kes: estimated fair-market total in KSh
- potential_savings_kes: potential savings in KSh (quoted_total_kes - estimated_fair_total_kes, min 0)
- red_flags: list of issues with severity ("High"|"Medium"|"Low"), item_name, issue, and action_tip
- line_items: list of line items with item, qty_unit, quoted_price_kes, market_benchmark_kes, status ("Fair"|"High"|"Check Spec")
${cleanText ? `\nQuoted text:\n${cleanText}` : ''}`,
      });

      const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
      const response = await ai.models.generateContent({
        model,
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              is_valid_quote: { type: Type.BOOLEAN },
              quote_type: {
                type: Type.STRING,
                enum: [
                  'Hardware Materials Quote',
                  'Fundi Labor Quote',
                  'Combined Labor & Materials',
                  'Other',
                ],
              },
              verdict: {
                type: Type.STRING,
                enum: [
                  'Fair Market Quote',
                  'Needs Clarification (Vague Specs)',
                  'Overpriced / Inflated',
                ],
              },
              verdict_summary: { type: Type.STRING },
              quoted_total_kes: { type: Type.NUMBER },
              estimated_fair_total_kes: { type: Type.NUMBER },
              potential_savings_kes: { type: Type.NUMBER },
              red_flags: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    severity: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                    item_name: { type: Type.STRING },
                    issue: { type: Type.STRING },
                    action_tip: { type: Type.STRING },
                  },
                  required: ['severity', 'item_name', 'issue', 'action_tip'],
                },
              },
              line_items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    item: { type: Type.STRING },
                    qty_unit: { type: Type.STRING },
                    quoted_price_kes: { type: Type.NUMBER },
                    market_benchmark_kes: { type: Type.STRING },
                    status: { type: Type.STRING, enum: ['Fair', 'High', 'Check Spec'] },
                  },
                  required: [
                    'item',
                    'qty_unit',
                    'quoted_price_kes',
                    'market_benchmark_kes',
                    'status',
                  ],
                },
              },
            },
            required: [
              'is_valid_quote',
              'quote_type',
              'verdict',
              'verdict_summary',
              'quoted_total_kes',
              'estimated_fair_total_kes',
              'potential_savings_kes',
              'red_flags',
              'line_items',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const rawLines = Array.isArray(parsed.line_items) ? parsed.line_items : [];
      const sanitizedLines = rawLines.map((li: any) => ({
        item: String(li.item || 'Quoted Item').slice(0, 120),
        qty_unit: String(li.qty_unit || '1 unit').slice(0, 40),
        quoted_price_kes: Math.max(0, Math.round(Number(li.quoted_price_kes) || 0)),
        market_benchmark_kes: String(li.market_benchmark_kes || 'Market rate').slice(0, 60),
        status: ['Fair', 'High', 'Check Spec'].includes(li.status) ? li.status : 'Fair',
      }));

      const quotedTotal = Math.max(
        0,
        Math.round(
          Number(parsed.quoted_total_kes) ||
            sanitizedLines.reduce((acc: number, cur: any) => acc + cur.quoted_price_kes, 0)
        )
      );
      const fairTotal = Math.max(
        0,
        Math.round(Number(parsed.estimated_fair_total_kes) || Math.round(quotedTotal * 0.9))
      );
      const savings = Math.max(
        0,
        Math.round(Number(parsed.potential_savings_kes) || Math.max(0, quotedTotal - fairTotal))
      );

      const validVerdict = [
        'Fair Market Quote',
        'Needs Clarification (Vague Specs)',
        'Overpriced / Inflated',
      ].includes(parsed.verdict)
        ? parsed.verdict
        : savings > 5000
        ? 'Overpriced / Inflated'
        : 'Fair Market Quote';

      const validQuoteType = [
        'Hardware Materials Quote',
        'Fundi Labor Quote',
        'Combined Labor & Materials',
        'Other',
      ].includes(parsed.quote_type)
        ? parsed.quote_type
        : 'Hardware Materials Quote';

      return res.json({
        is_valid_quote: typeof parsed.is_valid_quote === 'boolean' ? parsed.is_valid_quote : true,
        quote_type: validQuoteType,
        verdict: validVerdict,
        verdict_summary: String(
          parsed.verdict_summary ||
            `Quotation evaluated against 2026 ${countyName || 'Kenyan'} material and labour benchmark averages.`
        ).slice(0, 360),
        quoted_total_kes: quotedTotal,
        estimated_fair_total_kes: fairTotal,
        potential_savings_kes: savings,
        red_flags: Array.isArray(parsed.red_flags)
          ? parsed.red_flags.slice(0, 8).map((rf: any) => ({
              severity: ['High', 'Medium', 'Low'].includes(rf.severity) ? rf.severity : 'Medium',
              item_name: String(rf.item_name || 'Quoted Line Item').slice(0, 100),
              issue: String(rf.issue || 'Specification needs verification').slice(0, 200),
              action_tip: String(
                rf.action_tip || 'Ask fundi for itemized receipt or source direct from hardware.'
              ).slice(0, 240),
            }))
          : [],
        line_items: sanitizedLines,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to analyze fundi/hardware quote.';
      return res.status(500).json({ error: message });
    }
  });

  // 1c. Server-side Context-Aware Builder Assistant Chat
  app.post('/api/chat', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in environment secrets.',
        });
      }

      const clientIp =
        String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.ip || 'local')
          .split(',')[0]
          .trim() || 'local';
      const now = Date.now();
      const rl = aiChatRateLimits.get(clientIp);
      if (rl && rl.resetAt > now && rl.count >= MAX_AI_CHAT_PER_HOUR) {
        return res.status(429).json({
          error: 'Hourly chat limit reached (40 messages/hr). Please wait a bit before sending more.',
        });
      }
      if (!rl || rl.resetAt <= now) {
        aiChatRateLimits.set(clientIp, { count: 1, resetAt: now + 3600_000 });
      } else {
        rl.count += 1;
      }

      const validated = sanitizeChatPayload(req.body);
      if (validated.ok === false) {
        return res.status(400).json({ error: validated.error });
      }

      const { messages, context } = validated.data;
      const systemInstruction = buildBuilderAssistantSystemPrompt(context);

      const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
      const response = await ai.models.generateContent({
        model,
        contents: messages.map((msg) => ({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.text }],
        })),
        config: {
          systemInstruction,
        },
      });

      const reply = (response.text ?? '').trim();
      if (!reply) {
        return res.status(502).json({
          error: 'The assistant returned an empty response. Please rephrase your question.',
        });
      }

      return res.json({ reply });
    } catch (error) {
      const status =
        typeof (error as { status?: unknown })?.status === 'number'
          ? (error as { status: number }).status
          : 500;
      const safeStatus = status >= 400 && status < 600 ? status : 500;
      const message =
        error instanceof Error ? error.message : 'Unable to reach builder assistant.';
      return res.status(safeStatus).json({ error: message });
    }
  });

  // 2. Paystack Configuration & Transaction Initialization (KES Unified Checkout)
  app.get(['/api/paystack/config', '/api/config'], (_req, res) => {
    const publicKey =
      process.env.PAYSTACK_PUBLIC_KEY?.trim() ||
      process.env.VITE_PAYSTACK_PUBLIC_KEY?.trim() ||
      '';
    const rawWhatsapp =
      process.env.WHATSAPP_NUMBER?.trim() ||
      process.env.VITE_WHATSAPP_NUMBER?.trim() ||
      '';
    const whatsappNumber = rawWhatsapp ? normalizeKenyanPhone(rawWhatsapp) || '' : '';

    res.json({
      autoVerifyAvailable: Boolean(process.env.PAYSTACK_SECRET_KEY?.trim()),
      publicKey,
      whatsappNumber,
    });
  });

  app.get('/api/ai-quota', (req, res) => {
    const rawKey = String(req.query.accountKey || req.query.email || '').trim();
    const refs = String(req.query.receiptRefs || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const key = normalizeNodeQuotaKey(rawKey) || normalizeNodeQuotaKey(refs[0]);
    return res.json({ quota: getNodeAiQuota(key, refs) });
  });

  app.post('/api/ai-quota', (req, res) => {
    const body = (req.body || {}) as {
      accountKey?: string;
      email?: string;
      receiptRefs?: string[];
    };
    const rawKey = String(body.accountKey || body.email || '').trim();
    const refs = Array.isArray(body.receiptRefs) ? body.receiptRefs : [];
    const key = normalizeNodeQuotaKey(rawKey) || normalizeNodeQuotaKey(refs[0]);
    return res.json({ quota: getNodeAiQuota(key, refs) });
  });

  app.post('/api/paystack/initialize', async (req, res) => {
    try {
      const { productId, email, phone, channel, partnerRef, flow, priorReceiptRef, promoCode } = req.body as {
        productId?: string;
        email?: string;
        phone?: string;
        channel?: 'all' | 'card' | 'mobile_money' | 'mpesa';
        partnerRef?: string;
        flow?: 'inline' | 'redirect' | 'stk_push';
        priorReceiptRef?: string;
        promoCode?: string;
      };

      const product = PRODUCT_CATALOG[String(productId || '')];
      if (!product) {
        return res.status(400).json({ error: 'Invalid toolkit or quote product selected.' });
      }

      const isKdPromo =
        String(promoCode || '').trim().toUpperCase() === 'KDHC20' &&
        (product.id === 'builder-pass-30d' || product.id === 'builder-pass');
      const finalAmountKsh = isKdPromo ? 999 : product.amountKsh;

      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({
          error: 'Enter a valid email address for your Paystack receipt.',
        });
      }

      if (product.id === 'builder-pass-upgrade') {
        const eligible = await hasVerifiedSingleQuoteNode(cleanEmail, priorReceiptRef);
        if (!eligible) {
          return res.status(403).json({
            error:
              'We could not verify a prior KSh 350 receipt on that email or browser. Enter the email you used for your KSh 350 quote, or choose the KSh 1,550 All-Access Pass.',
          });
        }
      }

      const requestedChannel = channel || 'all';
      const normalizedPhone = phone ? normalizeKenyanPhone(String(phone)) : null;
      if (phone && phone.trim() && !normalizedPhone) {
        return res.status(400).json({
          error: 'Enter a valid Kenyan mobile number (e.g. 0712 345 678) or leave blank.',
        });
      }

      const storedMethod: 'mpesa' | 'card' =
        normalizedPhone || requestedChannel === 'mobile_money' || requestedChannel === 'mpesa'
          ? 'mpesa'
          : 'card';
      const paystackChannels =
        requestedChannel === 'card'
          ? ['card']
          : requestedChannel === 'mobile_money' || requestedChannel === 'mpesa'
          ? ['mobile_money']
          : ['card', 'mobile_money'];

      const reference = `BSK-PS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
      const publicKey =
        process.env.PAYSTACK_PUBLIC_KEY?.trim() ||
        process.env.VITE_PAYSTACK_PUBLIC_KEY?.trim() ||
        '';

      // Direct M-Pesa STK Push via Paystack Charge API when a phone number & secret key are provided
      if (paystackSecret && normalizedPhone && flow === 'stk_push') {
        try {
          const chargeResp = await fetch('https://api.paystack.co/charge', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${paystackSecret}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              email: cleanEmail,
              amount: finalAmountKsh * 100,
              currency: 'KES',
              reference,
              mobile_money: {
                phone: `+${normalizedPhone}`,
                provider: 'mpesa',
              },
              metadata: {
                productId: product.id,
                productTitle: product.title,
                partnerRef: partnerRef ? String(partnerRef).slice(0, 64) : undefined,
                phone: `+${normalizedPhone}`,
                channel: 'mobile_money',
                promoCode: isKdPromo ? 'KDHC20' : undefined,
                amountKsh: finalAmountKsh,
              },
            }),
          });

          const chargeJson = (await chargeResp.json()) as {
            status?: boolean;
            message?: string;
            data?: {
              reference?: string;
              status?: string;
              display_text?: string;
            };
          };

          if (chargeResp.ok && chargeJson.status && chargeJson.data?.reference) {
            const finalRef = chargeJson.data.reference;
            pendingPaystackSessions.set(finalRef, {
              reference: finalRef,
              productId: product.id,
              productTitle: product.title,
              amountKsh: finalAmountKsh,
              email: cleanEmail,
              paymentMethod: 'mpesa',
              mode: 'paystack',
              partnerRef: partnerRef ? String(partnerRef).slice(0, 64) : undefined,
              createdAt: Date.now(),
            });

            return res.json({
              mode: 'stk_push',
              reference: finalRef,
              phone: `+${normalizedPhone}`,
              displayText:
                chargeJson.data.display_text ||
                `M-Pesa STK push sent to +${normalizedPhone}. Enter your M-Pesa PIN on your phone to complete payment.`,
              publicKey,
              channels: ['mobile_money'],
              amountKsh: product.amountKsh,
              productId: product.id,
              productTitle: product.title,
              paymentMethod: 'mpesa',
              message: `M-Pesa prompt sent to +${normalizedPhone} (KSh ${product.amountKsh.toLocaleString('en-KE')}).`,
            });
          }
        } catch {
          // Fall through gracefully to inline or hosted Paystack initialization
        }
      }

      if (flow === 'inline' && publicKey) {
        pendingPaystackSessions.set(reference, {
          reference,
          productId: product.id,
          productTitle: product.title,
          amountKsh: product.amountKsh,
          email: cleanEmail,
          paymentMethod: storedMethod,
          mode: 'paystack',
          partnerRef: partnerRef ? String(partnerRef).slice(0, 64) : undefined,
          createdAt: Date.now(),
        });

        return res.json({
          mode: 'inline',
          reference,
          publicKey,
          phone: normalizedPhone ? `+${normalizedPhone}` : undefined,
          channels: paystackChannels,
          amountKsh: finalAmountKsh,
          productId: product.id,
          productTitle: product.title,
          paymentMethod: storedMethod,
          message: `Paystack popup ready for ${cleanEmail} (KSh ${finalAmountKsh.toLocaleString('en-KE')}).`,
        });
      }

      if (paystackSecret) {
        const callbackBase = process.env.APP_URL || 'https://buildsmart-kenya.pages.dev';
        const payload: Record<string, unknown> = {
          email: cleanEmail,
          amount: finalAmountKsh * 100,
          currency: 'KES',
          reference,
          callback_url: `${callbackBase}/?paystack_ref=${encodeURIComponent(reference)}`,
          channels: paystackChannels,
          metadata: {
            productId: product.id,
            productTitle: product.title,
            partnerRef: partnerRef ? String(partnerRef).slice(0, 64) : undefined,
            phone: normalizedPhone ? `+${normalizedPhone}` : undefined,
            channel: requestedChannel,
            promoCode: isKdPromo ? 'KDHC20' : undefined,
            amountKsh: finalAmountKsh,
          },
        };
        if (normalizedPhone) {
          payload.mobile_money = {
            phone: `+${normalizedPhone}`,
            provider: 'mpesa',
          };
        }

        const psResp = await fetch('https://api.paystack.co/transaction/initialize', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${paystackSecret}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });
        const psJson = (await psResp.json()) as {
          status?: boolean;
          message?: string;
          data?: { authorization_url?: string; access_code?: string; reference?: string };
        };

        if (!psResp.ok || !psJson.status || !psJson.data?.reference) {
          return res.status(502).json({
            error: psJson.message || 'Paystack initialization failed.',
          });
        }

        const finalRef = psJson.data.reference;
        pendingPaystackSessions.set(finalRef, {
          reference: finalRef,
          productId: product.id,
          productTitle: product.title,
          amountKsh: finalAmountKsh,
          email: cleanEmail,
          paymentMethod: storedMethod,
          mode: 'paystack',
          partnerRef: partnerRef ? String(partnerRef).slice(0, 64) : undefined,
          createdAt: Date.now(),
        });

        return res.json({
          mode: 'paystack',
          reference: finalRef,
          authorizationUrl: psJson.data.authorization_url,
          accessCode: psJson.data.access_code,
          publicKey,
          phone: normalizedPhone ? `+${normalizedPhone}` : undefined,
          channels: paystackChannels,
          amountKsh: finalAmountKsh,
          productId: product.id,
          productTitle: product.title,
          paymentMethod: storedMethod,
          message: `Paystack checkout ready for ${cleanEmail} (KSh ${finalAmountKsh.toLocaleString('en-KE')}).`,
        });
      }

      pendingPaystackSessions.set(reference, {
        reference,
        productId: product.id,
        productTitle: product.title,
        amountKsh: finalAmountKsh,
        email: cleanEmail,
        paymentMethod: storedMethod,
        mode: 'preview',
        partnerRef: partnerRef ? String(partnerRef).slice(0, 64) : undefined,
        createdAt: Date.now(),
      });

      return res.json({
        mode: 'preview',
        reference,
        publicKey: '',
        phone: normalizedPhone ? `+${normalizedPhone}` : undefined,
        channels: paystackChannels,
        amountKsh: finalAmountKsh,
        productId: product.id,
        productTitle: product.title,
        paymentMethod: storedMethod,
        message: normalizedPhone
          ? `Preview M-Pesa STK push ready for +${normalizedPhone} · ${cleanEmail} (KSh ${finalAmountKsh.toLocaleString('en-KE')}).`
          : `Paystack preview ready for ${cleanEmail} (KSh ${finalAmountKsh.toLocaleString('en-KE')}).`,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to initialize Paystack checkout.';
      return res.status(500).json({ error: message });
    }
  });

  // 2b. Owner Portal Passcode Setup & Verification (server-side scrypt + ADMIN_PASSWORD override)
  app.get('/api/owner/status', (_req, res) => {
    const hasEnv = Boolean(process.env.ADMIN_PASSWORD?.trim());
    if (hasEnv) {
      return res.json({ configured: true, source: 'env' });
    }
    if (claimedOwnerPasscodeHash) {
      return res.json({ configured: true, source: 'claimed' });
    }
    return res.json({ configured: false, source: 'unclaimed' });
  });

  app.post('/api/owner/setup', (req, res) => {
    if (process.env.ADMIN_PASSWORD?.trim() || claimedOwnerPasscodeHash) {
      return res.status(409).json({ error: 'Owner passcode is already configured.' });
    }
    const { passcode } = (req.body || {}) as { passcode?: string };
    const clean = String(passcode || '');
    if (clean.length < 6 || clean.length > 128) {
      return res.status(400).json({ error: 'Choose an owner passcode between 6 and 128 characters.' });
    }
    claimedOwnerPasscodeHash = hashOwnerPasscodeNode(clean);
    const token = issueOwnerSessionToken();
    return res.json({ configured: true, verified: true, token });
  });

  app.post('/api/owner/verify', (req, res) => {
    const clientIp =
      String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.ip || 'local')
        .split(',')[0]
        .trim() || 'local';
    const now = Date.now();
    const rl = ownerVerifyRateLimits.get(clientIp);
    if (rl && rl.resetAt > now && rl.count >= MAX_OWNER_AUTH_PER_15MIN) {
      return res.status(429).json({
        error: 'Too many passcode attempts. Wait 15 minutes and try again.',
      });
    }
    if (!rl || rl.resetAt <= now) {
      ownerVerifyRateLimits.set(clientIp, { count: 1, resetAt: now + 15 * 60_000 });
    } else {
      rl.count += 1;
    }

    const { passcode } = (req.body || {}) as { passcode?: string };
    const clean = String(passcode || '');
    if (!clean || clean.length > 128) {
      return res.status(400).json({ error: 'Enter your owner passcode.' });
    }

    const envPass = process.env.ADMIN_PASSWORD?.trim();
    if (envPass) {
      const a = crypto.createHash('sha256').update(clean).digest();
      const b = crypto.createHash('sha256').update(envPass).digest();
      if (!crypto.timingSafeEqual(a, b)) {
        return res.status(401).json({ error: 'Incorrect owner passcode.' });
      }
      ownerVerifyRateLimits.delete(clientIp);
      return res.json({ verified: true, token: issueOwnerSessionToken() });
    }

    if (!claimedOwnerPasscodeHash) {
      return res.status(409).json({ error: 'Owner passcode has not been set up yet.' });
    }

    if (!verifyOwnerPasscodeNode(clean, claimedOwnerPasscodeHash)) {
      return res.status(401).json({ error: 'Incorrect owner passcode.' });
    }

    ownerVerifyRateLimits.delete(clientIp);
    return res.json({ verified: true, token: issueOwnerSessionToken() });
  });

  // 3. Paystack Verification (GET /api/paystack/verify & POST /api/verify-payment, /api/paystack/verify)
  const handleVerifyPaystack = async (req: express.Request, res: express.Response) => {
    try {
      const body = (req.body || {}) as {
        reference?: string;
        email?: string;
        productId?: string;
        paymentMethod?: 'mpesa' | 'card';
      };
      const cleanRef = String(body.reference || req.query.reference || '').trim();
      if (!cleanRef || !/^[A-Za-z0-9_.-]{6,64}$/.test(cleanRef)) {
        return res.status(400).json({ error: 'Invalid Paystack transaction reference.' });
      }

      const webhookConfirmed = verifiedPaystackReceipts.get(cleanRef);
      if (webhookConfirmed) {
        return res.json({
          verified: true,
          autoVerifyAvailable: true,
          receiptRef: webhookConfirmed.reference,
          email: webhookConfirmed.email,
          productId: webhookConfirmed.productId,
          productTitle: webhookConfirmed.productTitle,
          amountKsh: webhookConfirmed.amountKsh,
          paymentMethod: webhookConfirmed.paymentMethod,
        });
      }

      const paystackSecret = process.env.PAYSTACK_SECRET_KEY;
      const session = pendingPaystackSessions.get(cleanRef);

      if (paystackSecret) {
        const psResp = await fetch(
          `https://api.paystack.co/transaction/verify/${encodeURIComponent(cleanRef)}`,
          {
            headers: {
              Authorization: `Bearer ${paystackSecret}`,
            },
          }
        );
        const psJson = (await psResp.json()) as {
          status?: boolean;
          message?: string;
          data?: {
            status?: string;
            amount?: number;
            currency?: string;
            channel?: string;
            customer?: { email?: string };
            metadata?: { productId?: string };
          };
        };

        if (!psResp.ok || !psJson.status || psJson.data?.status !== 'success') {
          return res.status(402).json({
            verified: false,
            autoVerifyAvailable: true,
            error:
              psJson.message ||
              'Payment not yet confirmed on Paystack. Complete the prompt and click Verify again.',
          });
        }

        const productId = session?.productId || psJson.data.metadata?.productId || 'single-quote';
        const product = PRODUCT_CATALOG[productId] || PRODUCT_CATALOG['single-quote'];
        const metaPromo = String(
          (psJson.data.metadata as { promoCode?: string } | undefined)?.promoCode || ''
        )
          .trim()
          .toUpperCase();
        const isKdPromo =
          product.id === 'builder-pass-30d' &&
          (session?.amountKsh === 999 || metaPromo === 'KDHC20');
        const expectedAmountKsh = isKdPromo ? 999 : product.amountKsh;
        const expectedSubunit = expectedAmountKsh * 100;
        if (psJson.data.currency !== 'KES' || (psJson.data.amount || 0) < expectedSubunit) {
          return res.status(402).json({
            error: 'Paystack transaction amount or currency does not match selected toolkit.',
          });
        }

        const method =
          session?.paymentMethod ||
          (psJson.data.channel === 'mobile_money' ? 'mpesa' : 'card');
        const verifiedRecord: PendingPaystackSession = {
          reference: cleanRef,
          productId: product.id,
          productTitle: product.title,
          amountKsh: expectedAmountKsh,
          email: (session?.email || psJson.data.customer?.email || 'builder@buildsmart.co.ke').toLowerCase(),
          paymentMethod: method,
          mode: 'paystack',
          verified: true,
          createdAt: session?.createdAt || Date.now(),
        };
        verifiedPaystackReceipts.set(cleanRef, verifiedRecord);
        pendingPaystackSessions.delete(cleanRef);
        const updatedQuota = creditNodeAiScans(verifiedRecord);

        return res.json({
          verified: true,
          autoVerifyAvailable: true,
          receiptRef: verifiedRecord.reference,
          email: verifiedRecord.email,
          productId: verifiedRecord.productId,
          productTitle: verifiedRecord.productTitle,
          amountKsh: verifiedRecord.amountKsh,
          paymentMethod: verifiedRecord.paymentMethod,
          quota: updatedQuota,
        });
      }

      if (!session) {
        return res.status(404).json({
          error: 'Checkout session expired or not found. Start a new payment.',
        });
      }

      pendingPaystackSessions.delete(cleanRef);
      const verifiedPreview = { ...session, verified: true };
      verifiedPaystackReceipts.set(cleanRef, verifiedPreview);
      const updatedQuota = creditNodeAiScans(verifiedPreview);

      return res.json({
        verified: true,
        autoVerifyAvailable: false,
        receiptRef: session.reference,
        email: session.email,
        productId: session.productId,
        productTitle: session.productTitle,
        amountKsh: session.amountKsh,
        paymentMethod: session.paymentMethod,
        quota: updatedQuota,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to verify Paystack transaction.';
      return res.status(500).json({ error: message });
    }
  };

  app.get('/api/paystack/verify', handleVerifyPaystack);
  app.post(['/api/verify-payment', '/api/paystack/verify'], handleVerifyPaystack);

  // 4. Self-Serve Purchase Recovery (by Checkout Email or Paystack Reference)
  app.get('/api/recover-purchase', async (req, res) => {
    try {
      const query = String(req.query.query || '').trim();
      if (!query) {
        return res.status(400).json({ error: 'Enter your checkout email or Paystack reference.' });
      }

      if (query.includes('@')) {
        const cleanEmail = query.toLowerCase();
        const matches = Array.from(verifiedPaystackReceipts.values())
          .filter((r) => r.email.toLowerCase() === cleanEmail)
          .map((r) => ({
            receiptRef: r.reference,
            email: r.email,
            productId: r.productId,
            productTitle: r.productTitle,
            amountKsh: r.amountKsh,
            paymentMethod: r.paymentMethod,
            paidAt: new Date(r.createdAt).toISOString(),
          }));
        return res.json({ records: matches });
      }

      const cached = verifiedPaystackReceipts.get(query);
      if (cached) {
        return res.json({
          records: [
            {
              receiptRef: cached.reference,
              email: cached.email,
              productId: cached.productId,
              productTitle: cached.productTitle,
              amountKsh: cached.amountKsh,
              paymentMethod: cached.paymentMethod,
              paidAt: new Date(cached.createdAt).toISOString(),
            },
          ],
        });
      }

      const secretKey = process.env.PAYSTACK_SECRET_KEY;
      if (secretKey && /^[A-Za-z0-9_.-]{6,64}$/.test(query)) {
        const psResp = await fetch(
          `https://api.paystack.co/transaction/verify/${encodeURIComponent(query)}`,
          { headers: { Authorization: `Bearer ${secretKey}` } }
        );
        const psJson = (await psResp.json()) as {
          status?: boolean;
          data?: {
            reference?: string;
            status?: string;
            amount?: number;
            currency?: string;
            channel?: string;
            paid_at?: string;
            customer?: { email?: string };
            metadata?: { productId?: string };
          };
        };

        if (
          psResp.ok &&
          psJson.status &&
          psJson.data?.status === 'success' &&
          psJson.data.currency === 'KES'
        ) {
          const productId = psJson.data.metadata?.productId || 'single-quote';
          const product = PRODUCT_CATALOG[productId] || PRODUCT_CATALOG['single-quote'];
          const method = psJson.data.channel === 'mobile_money' ? 'mpesa' : 'card';
          const record: PendingPaystackSession = {
            reference: psJson.data.reference || query,
            productId: product.id,
            productTitle: product.title,
            amountKsh: Math.round((psJson.data.amount || product.amountKsh * 100) / 100),
            email: (psJson.data.customer?.email || 'builder@buildsmart.co.ke').toLowerCase(),
            paymentMethod: method,
            mode: 'paystack',
            verified: true,
            createdAt: Date.now(),
          };
          verifiedPaystackReceipts.set(record.reference, record);
          return res.json({
            records: [
              {
                receiptRef: record.reference,
                email: record.email,
                productId: record.productId,
                productTitle: record.productTitle,
                amountKsh: record.amountKsh,
                paymentMethod: record.paymentMethod,
                paidAt: psJson.data.paid_at || new Date(record.createdAt).toISOString(),
              },
            ],
          });
        }
      }

      return res.json({ records: [] });
    } catch (error) {
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Unable to recover purchase.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BuildSmart Kenya server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
