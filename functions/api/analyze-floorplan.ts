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
                  }). Extract house typology (bungalow, maisonette, or bedsitter), number of bedrooms, number of bathrooms, living & kitchen size class (compact, standard, or spacious), roof type (pitched-mabati, stone-coated, or flat-slab), finish tier (economy, standard, or premium), estimated area in sqm, extraction confidence (High, Medium, or Low), and concise structural notes.`,
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: {
                houseType: { type: 'STRING' },
                bedrooms: { type: 'INTEGER' },
                bathrooms: { type: 'INTEGER' },
                livingSize: { type: 'STRING' },
                roofType: { type: 'STRING' },
                finishTier: { type: 'STRING' },
                estimatedAreaSqm: { type: 'NUMBER' },
                confidence: { type: 'STRING' },
                structuralNotes: { type: 'STRING' },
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

    const validHouse = ['bungalow', 'maisonette', 'bedsitter'];
    const validLiving = ['compact', 'standard', 'spacious'];
    const validRoof = ['pitched-mabati', 'stone-coated', 'flat-slab'];
    const validFinish = ['economy', 'standard', 'premium'];
    const validConfidence = ['High', 'Medium', 'Low'];

    return jsonResponse({
      houseType: validHouse.includes(parsed.houseType) ? parsed.houseType : 'bungalow',
      bedrooms: Math.max(1, Math.min(8, Math.round(Number(parsed.bedrooms) || 3))),
      bathrooms: Math.max(1, Math.min(6, Math.round(Number(parsed.bathrooms) || 2))),
      livingSize: validLiving.includes(parsed.livingSize) ? parsed.livingSize : 'standard',
      roofType: validRoof.includes(parsed.roofType) ? parsed.roofType : 'pitched-mabati',
      finishTier: validFinish.includes(parsed.finishTier) ? parsed.finishTier : 'standard',
      estimatedAreaSqm: Math.max(
        30,
        Math.min(1200, Math.round(Number(parsed.estimatedAreaSqm) || 124))
      ),
      confidence: validConfidence.includes(parsed.confidence) ? parsed.confidence : 'Medium',
      structuralNotes: String(
        parsed.structuralNotes || 'Extracted room layout ready for Space Builder.'
      ).slice(0, 320),
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Failed to analyze floor plan.' },
      500
    );
  }
}
