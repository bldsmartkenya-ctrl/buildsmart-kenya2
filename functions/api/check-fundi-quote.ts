import { getKvNamespace, jsonResponse, type CfPagesContext } from './_shared';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_CHECKS_PER_HOUR = 10;

// Worth trying another model: retired (404), rate limit (429), overload/server errors
const RETRY_STATUS = new Set([404, 429, 500, 503, 504]);

type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  error?: { message?: string };
};

type GeminiResult =
  | { ok: true; json: GeminiResponse; model: string }
  | { ok: false; status: number; message: string };

async function callGeminiWithFallback(
  apiKey: string,
  models: string[],
  payload: unknown
): Promise<GeminiResult> {
  let status = 503;
  let message = 'The AI is busy right now. Please try again in a moment.';
  for (let i = 0; i < models.length; i++) {
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          models[i]
        )}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify(payload),
        }
      );
      const json = (await resp.json().catch(() => ({}))) as GeminiResponse;
      if (resp.ok) return { ok: true, json, model: models[i] };
      status = resp.status;
      message = json.error?.message || 'Gemini quote audit failed.';
      if (!RETRY_STATUS.has(resp.status)) break; // bad request or bad key: retrying won't help
    } catch {
      status = 503;
      message = 'Could not reach the AI service. Please try again.';
    }
    if (i < models.length - 1) await new Promise((r) => setTimeout(r, 1000));
  }
  return { ok: false, status, message };
}

export async function onRequestPost(context: CfPagesContext): Promise<Response> {
  try {
    const apiKey = context.env.GEMINI_API_KEY;
    if (!apiKey) {
      return jsonResponse(
        { error: 'GEMINI_API_KEY is not configured in Cloudflare environment secrets.' },
        503
      );
    }

    const kv = getKvNamespace(context.env);
    if (kv) {
      const clientIp = context.request.headers.get('CF-Connecting-IP') || 'unknown';
      const rlKey = `ai_quote_rl:${clientIp}`;
      const currentCount = Number((await kv.get(rlKey)) || 0);
      if (currentCount >= MAX_CHECKS_PER_HOUR) {
        return jsonResponse(
          { error: 'Hourly AI check limit reached (10/hr). Try again shortly.' },
          429
        );
      }
      await kv.put(rlKey, String(currentCount + 1), { expirationTtl: 3600 });
    }

    const body = (await context.request.json()) as {
      quoteText?: string;
      fileDataBase64?: string;
      mimeType?: string;
      fileName?: string;
      countyName?: string;
    };

    const cleanText =
      typeof body.quoteText === 'string' ? body.quoteText.trim().slice(0, 12000) : '';
    const hasFile = Boolean(body.fileDataBase64 && typeof body.fileDataBase64 === 'string');

    if (!cleanText && !hasFile) {
      return jsonResponse(
        { error: 'Paste a WhatsApp quote/material list or upload a photo/PDF quotation.' },
        400
      );
    }

    const parts: Array<
      { inlineData: { mimeType: string; data: string } } | { text: string }
    > = [];

    if (hasFile && body.fileDataBase64) {
      const allowedMimeTypes = new Set([
        'image/png',
        'image/jpeg',
        'image/webp',
        'application/pdf',
      ]);
      if (!body.mimeType || !allowedMimeTypes.has(body.mimeType)) {
        return jsonResponse(
          { error: 'Unsupported format. Upload PNG, JPG, WEBP, or PDF.' },
          415
        );
      }
      const cleanBase64 = body.fileDataBase64.includes(',')
        ? body.fileDataBase64.split(',')[1]
        : body.fileDataBase64;
      const approxBytes = Math.floor((cleanBase64.length * 3) / 4);
      if (approxBytes > MAX_FILE_BYTES) {
        return jsonResponse({ error: 'Quotation file must be under 5 MB.' }, 413);
      }
      parts.push({
        inlineData: {
          mimeType: body.mimeType,
          data: cleanBase64,
        },
      });
    }

    parts.push({
      text: `You are an expert Kenyan Quantity Surveyor auditing an informal Kenyan hardware or fundi quotation (${
        body.fileName || 'WhatsApp text'
      }). Target county: ${body.countyName || 'Kenya'}.
Extract every quoted material or labour line item cleanly into JSON. Expand Kenyan shorthand such as "180k" -> 180000, "1.2m" -> 1200000, "D12" -> "Rebar D12 (12m)", "G28" -> "Mabati Gauge 28", "cut stone" -> "Machine-Cut Stone 6x9".
If only a line total is given (e.g. "labour 480k"), set quantity=1, unit="lump sum", quotedUnitPriceKsh=480000, quotedTotalKsh=480000.
If quantity and unit price are given (e.g. "180 bags cement @ 920"), compute quotedTotalKsh = quantity * quotedUnitPriceKsh.
Also list important Missing Essentials commonly omitted in informal Kenyan quotes that do NOT appear in this quote (examples: Damp Proof Membrane / DPC, BRC Slab Mesh A142, Binding Wire & Hoop Iron, Timber Treatment, Transport / Offloading, 10% Contingency).
${cleanText ? `\nQuoted text:\n${cleanText}` : ''}`,
    });

    const payload = {
      contents: [{ parts }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            detectedContext: { type: 'STRING' },
            items: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  itemName: { type: 'STRING' },
                  category: { type: 'STRING' },
                  quantity: { type: 'NUMBER' },
                  unit: { type: 'STRING' },
                  quotedUnitPriceKsh: { type: 'NUMBER' },
                  quotedTotalKsh: { type: 'NUMBER' },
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
              type: 'ARRAY',
              items: { type: 'STRING' },
            },
            notes: { type: 'STRING' },
          },
          required: ['detectedContext', 'items', 'missingEssentials', 'notes'],
        },
      },
    };

    const models = Array.from(
      new Set([
        context.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
        'gemini-3.8-flash',
        'gemini-3.5-flash-lite',
      ])
    );
    const result = await callGeminiWithFallback(apiKey, models, payload);
    if (!result.ok) {
      return jsonResponse(
        { error: result.message },
        RETRY_STATUS.has(result.status) ? 503 : 502
      );
    }
    const geminiJson = result.json;

    const rawText = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = JSON.parse(rawText.trim()) as {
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
        const total = Math.max(0, Math.round(Number(item.quotedTotalKsh) || qty * unitPrice));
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

    return jsonResponse({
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
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Failed to audit quotation.' },
      500
    );
  }
}
