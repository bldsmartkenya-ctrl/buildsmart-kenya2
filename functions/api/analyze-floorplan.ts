import { getKvNamespace, jsonResponse, type CfPagesContext } from './_shared';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_SCANS_PER_HOUR = 10;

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
      const rlKey = `ai_rl:${clientIp}`;
      const currentCount = Number((await kv.get(rlKey)) || 0);
      if (currentCount >= MAX_SCANS_PER_HOUR) {
        return jsonResponse({ error: 'Hourly scan limit reached (10/hr). Try again shortly.' }, 429);
      }
      await kv.put(rlKey, String(currentCount + 1), { expirationTtl: 3600 });
    }

    const body = (await context.request.json()) as {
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

    if (!body.fileDataBase64 || typeof body.fileDataBase64 !== 'string') {
      return jsonResponse({ error: 'Missing floor plan file payload.' }, 400);
    }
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
      return jsonResponse({ error: 'Floor plan must be under 5 MB.' }, 413);
    }

    const model = context.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const geminiResp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  inlineData: {
                    mimeType: body.mimeType,
                    data: cleanBase64,
                  },
                },
                {
                  text: `You are an expert Kenyan Quantity Surveyor inspecting an architectural floor plan (${
                    body.fileName || 'drawing'
                  }). Extract layout details matching the required JSON schema:
- summary_note: 1-sentence summary of the layout and area calculation.
- overall_confidence: "High", "Medium", or "Low".
- house_type: "Bungalow", "Maisonette", "Apartment", "Townhouse", or "Commercial".
- floor_area_sqm: Integer area converted to square meters (1 sq ft = 0.0929 sqm).
- bedrooms: Strict count of labeled bedrooms and DSQs ONLY (do NOT count studies, offices, or lounges).
- bathrooms: Number of bathrooms.
- roof_style: Exact option value: "Pitched Mabati (1.00×)", "Stone-Coated Tiles", "Hidden / Parapet Roof", or "Flat Concrete Slab".
- roof_inferred: true if roof style was guessed because only a 2D floor plan was uploaded; false if explicitly visible or labeled.`,
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: {
                summary_note: { type: 'STRING' },
                overall_confidence: { type: 'STRING', enum: ['High', 'Medium', 'Low'] },
                house_type: { type: 'STRING', enum: ['Bungalow', 'Maisonette', 'Apartment', 'Townhouse', 'Commercial'] },
                floor_area_sqm: { type: 'INTEGER' },
                bedrooms: { type: 'INTEGER' },
                bathrooms: { type: 'NUMBER' },
                roof_style: {
                  type: 'STRING',
                  enum: [
                    'Pitched Mabati (1.00×)',
                    'Stone-Coated Tiles',
                    'Hidden / Parapet Roof',
                    'Flat Concrete Slab'
                  ]
                },
                roof_inferred: { type: 'BOOLEAN' }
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
        }),
      }
    );

    const geminiJson = (await geminiResp.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      error?: { message?: string };
    };

    if (!geminiResp.ok) {
      return jsonResponse(
        { error: geminiJson.error?.message || 'Gemini floor plan scan failed.' },
        502
      );
    }

    const rawText = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = JSON.parse(rawText.trim());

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

    return jsonResponse({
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
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Failed to analyze floor plan.' },
      500
    );
  }
}
