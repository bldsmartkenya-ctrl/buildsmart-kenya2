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
    title: 'Single Quote / AI PDF Download',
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
    amountKsh: 1950,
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

const pendingPaystackSessions = new Map<string, PendingPaystackSession>();
const verifiedPaystackReceipts = new Map<string, PendingPaystackSession>();
const aiScanRateLimits = new Map<string, { count: number; resetAt: number }>();
const aiChatRateLimits = new Map<string, { count: number; resetAt: number }>();
const ownerVerifyRateLimits = new Map<string, { count: number; resetAt: number }>();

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

  function inferKenyanFloorPlan(fileName: string = '') {
    const lower = fileName.toLowerCase();
    const isMaisonette =
      lower.includes('maisonette') ||
      lower.includes('storey') ||
      lower.includes('story') ||
      lower.includes('2-floor') ||
      lower.includes('double');
    const isBedsitter =
      lower.includes('bedsitter') ||
      lower.includes('rental') ||
      lower.includes('block') ||
      lower.includes('apartment');

    let bedrooms = 3;
    if (/4[-_\s]?bed/i.test(lower)) bedrooms = 4;
    else if (/2[-_\s]?bed/i.test(lower)) bedrooms = 2;
    else if (/5[-_\s]?bed/i.test(lower)) bedrooms = 5;
    else if (/1[-_\s]?bed/i.test(lower)) bedrooms = 1;
    else if (isMaisonette) bedrooms = 4;
    else if (isBedsitter) bedrooms = 1;

    const houseType = isBedsitter ? 'bedsitter' : isMaisonette ? 'maisonette' : 'bungalow';
    const bathrooms = bedrooms >= 4 ? 3 : bedrooms >= 2 ? 2 : 1;
    const livingSize = bedrooms >= 4 ? 'spacious' : 'standard';
    const roofType = isMaisonette ? 'stone-coated' : 'pitched-mabati';
    const finishTier = 'standard';
    const estimatedAreaSqm =
      houseType === 'maisonette'
        ? (bedrooms >= 4 ? 158 : 136)
        : bedrooms >= 4
        ? 142
        : bedrooms === 3
        ? 124
        : bedrooms === 2
        ? 86
        : 42;

    return {
      houseType,
      bedrooms,
      bathrooms,
      livingSize,
      roofType,
      finishTier,
      estimatedAreaSqm,
      confidence: 'Medium' as const,
      structuralNotes: `Estimated from floor plan (${fileName || 'drawing'}): ${bedrooms}-Bed ${
        houseType === 'maisonette' ? 'Maisonette' : houseType === 'bedsitter' ? 'Bedsitter' : 'Bungalow'
      } (~${estimatedAreaSqm} m²). All specifications remain editable in Quote Studio.`,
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

      const { fileDataBase64, mimeType, fileName } = req.body as {
        fileDataBase64?: string;
        mimeType?: string;
        fileName?: string;
      };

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
        return res.json(inferKenyanFloorPlan(fileName));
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
Extract house typology (bungalow, maisonette, or bedsitter), number of bedrooms, number of bathrooms, living & kitchen size class (compact, standard, or spacious), roof type (pitched-mabati, stone-coated, or flat-slab), finish tier (economy, standard, or premium), estimated area in sqm, extraction confidence (High if room labels and dimensions are clearly readable, Medium if partially blurry or inferred, Low if very rough or unclear), and concise structural notes.`,
              },
            ],
          },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                houseType: {
                  type: Type.STRING,
                  description: 'One of: bungalow, maisonette, bedsitter',
                },
                bedrooms: { type: Type.INTEGER },
                bathrooms: { type: Type.INTEGER },
                livingSize: {
                  type: Type.STRING,
                  description: 'One of: compact, standard, spacious',
                },
                roofType: {
                  type: Type.STRING,
                  description: 'One of: pitched-mabati, stone-coated, flat-slab',
                },
                finishTier: {
                  type: Type.STRING,
                  description: 'One of: economy, standard, premium',
                },
                estimatedAreaSqm: { type: Type.NUMBER },
                confidence: {
                  type: Type.STRING,
                  description: 'One of: High, Medium, Low',
                },
                structuralNotes: { type: Type.STRING },
              },
              required: [
                'houseType',
                'bedrooms',
                'bathrooms',
                'livingSize',
                'roofType',
                'finishTier',
                'estimatedAreaSqm',
                'confidence',
                'structuralNotes',
              ],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim());
        const validHouse = ['bungalow', 'maisonette', 'bedsitter'];
        const validLiving = ['compact', 'standard', 'spacious'];
        const validRoof = ['pitched-mabati', 'stone-coated', 'flat-slab'];
        const validFinish = ['economy', 'standard', 'premium'];
        const validConfidence = ['High', 'Medium', 'Low'];

        return res.json({
          houseType: validHouse.includes(parsed.houseType) ? parsed.houseType : 'bungalow',
          bedrooms: Math.max(1, Math.min(8, Math.round(Number(parsed.bedrooms) || 3))),
          bathrooms: Math.max(1, Math.min(6, Math.round(Number(parsed.bathrooms) || 2))),
          livingSize: validLiving.includes(parsed.livingSize) ? parsed.livingSize : 'standard',
          roofType: validRoof.includes(parsed.roofType) ? parsed.roofType : 'pitched-mabati',
          finishTier: validFinish.includes(parsed.finishTier) ? parsed.finishTier : 'standard',
          estimatedAreaSqm: Math.max(30, Math.min(1200, Math.round(Number(parsed.estimatedAreaSqm) || 124))),
          confidence: validConfidence.includes(parsed.confidence) ? parsed.confidence : 'Medium',
          structuralNotes: String(
            parsed.structuralNotes || 'Extracted room layout ready for Space Builder.'
          ).slice(0, 320),
        });
      } catch (geminiErr) {
        console.warn('Gemini floor plan scan error, using Kenyan heuristic fallback:', geminiErr);
        return res.json(inferKenyanFloorPlan(fileName));
      }
    } catch {
      return res.json(inferKenyanFloorPlan(req.body?.fileName));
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
        text: `You are an expert Kenyan Quantity Surveyor auditing an informal Kenyan hardware or fundi quotation (${fileName || 'WhatsApp text'}). Target county: ${countyName || 'Kenya'}.
Extract every quoted material or labour line item cleanly into JSON. Expand Kenyan shorthand such as "180k" -> 180000, "1.2m" -> 1200000, "D12" -> "Rebar D12 (12m)", "G28" -> "Mabati Gauge 28", "cut stone" -> "Machine-Cut Stone 6x9".
If only a line total is given (e.g. "labour 480k"), set quantity=1, unit="lump sum", quotedUnitPriceKsh=480000, quotedTotalKsh=480000.
If quantity and unit price are given (e.g. "180 bags cement @ 920"), compute quotedTotalKsh = quantity * quotedUnitPriceKsh.
Also list important Missing Essentials commonly omitted in informal Kenyan quotes that do NOT appear in this quote (examples: Damp Proof Membrane / DPC, BRC Slab Mesh A142, Binding Wire & Hoop Iron, Timber Treatment, Transport / Offloading, 10% Contingency).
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
              detectedContext: { type: Type.STRING },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemName: { type: Type.STRING },
                    category: {
                      type: Type.STRING,
                      description: 'One of: material, labour, transport, other',
                    },
                    quantity: { type: Type.NUMBER },
                    unit: { type: Type.STRING },
                    quotedUnitPriceKsh: { type: Type.NUMBER },
                    quotedTotalKsh: { type: Type.NUMBER },
                  },
                  required: [
                    'itemName',
                    'category',
                    'quantity',
                    'unit',
                    'quotedUnitPriceKsh',
                    'quotedTotalKsh',
                  ],
                },
              },
              missingEssentials: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              notes: { type: Type.STRING },
            },
            required: ['detectedContext', 'items', 'missingEssentials', 'notes'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        detectedContext?: string;
        items?: Array<{
          itemName?: string;
          category?: string;
          quantity?: number;
          unit?: string;
          quotedUnitPriceKsh?: number;
          quotedTotalKsh?: number;
        }>;
        missingEssentials?: string[];
        notes?: string;
      };

      const rawItems = Array.isArray(parsed.items) ? parsed.items.slice(0, 40) : [];
      const sanitizedItems = rawItems
        .map((item) => {
          const qty = Math.max(0.1, Number(item.quantity) || 1);
          const unitPrice = Math.max(0, Math.round(Number(item.quotedUnitPriceKsh) || 0));
          const total = Math.max(
            0,
            Math.round(Number(item.quotedTotalKsh) || qty * unitPrice)
          );
          const derivedUnitPrice = unitPrice > 0 ? unitPrice : Math.round(total / qty);
          const validCat = ['material', 'labour', 'transport', 'other'].includes(
            String(item.category || '')
          )
            ? String(item.category)
            : 'material';
          return {
            itemName: String(item.itemName || 'Unspecified item').slice(0, 120),
            category: validCat as 'material' | 'labour' | 'transport' | 'other',
            quantity: Number(qty.toFixed(2)),
            unit: String(item.unit || 'unit').slice(0, 32),
            quotedUnitPriceKsh: derivedUnitPrice,
            quotedTotalKsh: total > 0 ? total : Math.round(qty * derivedUnitPrice),
          };
        })
        .filter((it) => it.itemName && (it.quotedUnitPriceKsh > 0 || it.quotedTotalKsh > 0));

      return res.json({
        detectedContext: String(
          parsed.detectedContext || 'Extracted Kenyan Hardware / Fundi Quote'
        ).slice(0, 180),
        items: sanitizedItems,
        missingEssentials: (Array.isArray(parsed.missingEssentials)
          ? parsed.missingEssentials
          : []
        )
          .map((s) => String(s).slice(0, 120))
          .slice(0, 10),
        notes: String(parsed.notes || '').slice(0, 320),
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

  app.post('/api/paystack/initialize', async (req, res) => {
    try {
      const { productId, email, phone, channel, partnerRef, flow } = req.body as {
        productId?: string;
        email?: string;
        phone?: string;
        channel?: 'all' | 'card' | 'mobile_money' | 'mpesa';
        partnerRef?: string;
        flow?: 'inline' | 'redirect';
      };

      const product = PRODUCT_CATALOG[String(productId || '')];
      if (!product) {
        return res.status(400).json({ error: 'Invalid toolkit or quote product selected.' });
      }

      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({
          error: 'Enter a valid email address for your Paystack receipt.',
        });
      }

      const requestedChannel = channel || 'all';
      const normalizedPhone = phone ? normalizeKenyanPhone(String(phone)) : null;
      if (phone && phone.trim() && !normalizedPhone) {
        return res.status(400).json({
          error: 'Enter a valid Kenyan mobile number (e.g. 0712 345 678) or leave blank.',
        });
      }

      const storedMethod: 'mpesa' | 'card' =
        requestedChannel === 'mobile_money' || requestedChannel === 'mpesa' ? 'mpesa' : 'card';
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
      const wantsInline = flow === 'inline';

      if (wantsInline && publicKey) {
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
          channels: paystackChannels,
          amountKsh: product.amountKsh,
          productId: product.id,
          productTitle: product.title,
          paymentMethod: storedMethod,
          message: `Paystack popup ready for ${cleanEmail} (KSh ${product.amountKsh.toLocaleString('en-KE')}).`,
        });
      }

      if (paystackSecret && !wantsInline) {
        const callbackBase = process.env.APP_URL || 'https://buildsmart-kenya.pages.dev';
        const payload: Record<string, unknown> = {
          email: cleanEmail,
          amount: product.amountKsh * 100,
          currency: 'KES',
          reference,
          callback_url: `${callbackBase}/?paystack_ref=${encodeURIComponent(reference)}`,
          channels: paystackChannels,
          metadata: {
            productId: product.id,
            productTitle: product.title,
            partnerRef: partnerRef ? String(partnerRef).slice(0, 64) : undefined,
            channel: requestedChannel,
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
          amountKsh: product.amountKsh,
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
          channels: paystackChannels,
          amountKsh: product.amountKsh,
          productId: product.id,
          productTitle: product.title,
          paymentMethod: storedMethod,
          message: `Paystack checkout ready for ${cleanEmail} (KSh ${product.amountKsh.toLocaleString('en-KE')}).`,
        });
      }

      pendingPaystackSessions.set(reference, {
        reference,
        productId: product.id,
        productTitle: product.title,
        amountKsh: product.amountKsh,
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
        channels: paystackChannels,
        amountKsh: product.amountKsh,
        productId: product.id,
        productTitle: product.title,
        paymentMethod: storedMethod,
        message: `Paystack preview ready for ${cleanEmail} (KSh ${product.amountKsh.toLocaleString('en-KE')}).`,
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
        const expectedSubunit = product.amountKsh * 100;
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
          amountKsh: product.amountKsh,
          email: (session?.email || psJson.data.customer?.email || 'builder@buildsmart.co.ke').toLowerCase(),
          paymentMethod: method,
          mode: 'paystack',
          verified: true,
          createdAt: session?.createdAt || Date.now(),
        };
        verifiedPaystackReceipts.set(cleanRef, verifiedRecord);
        pendingPaystackSessions.delete(cleanRef);

        return res.json({
          verified: true,
          autoVerifyAvailable: true,
          receiptRef: verifiedRecord.reference,
          email: verifiedRecord.email,
          productId: verifiedRecord.productId,
          productTitle: verifiedRecord.productTitle,
          amountKsh: verifiedRecord.amountKsh,
          paymentMethod: verifiedRecord.paymentMethod,
        });
      }

      if (!session) {
        return res.status(404).json({
          error: 'Checkout session expired or not found. Start a new payment.',
        });
      }

      pendingPaystackSessions.delete(cleanRef);
      verifiedPaystackReceipts.set(cleanRef, { ...session, verified: true });

      return res.json({
        verified: true,
        autoVerifyAvailable: false,
        receiptRef: session.reference,
        email: session.email,
        productId: session.productId,
        productTitle: session.productTitle,
        amountKsh: session.amountKsh,
        paymentMethod: session.paymentMethod,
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
