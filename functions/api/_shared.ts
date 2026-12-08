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
    title: 'All-Access Builder Bundle (1-Time)',
    amountKsh: 1550,
  },
};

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
}
