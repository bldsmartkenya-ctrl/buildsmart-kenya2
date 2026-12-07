import {
  buildBuilderAssistantSystemPrompt,
  sanitizeChatPayload,
} from './_chatPrompt';
import { getKvNamespace, jsonResponse, type CfPagesContext } from './_shared';

const MAX_CHAT_TURNS_PER_HOUR = 40;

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
      const rlKey = `ai_chat_rl:${clientIp}`;
      const currentCount = Number((await kv.get(rlKey)) || 0);
      if (currentCount >= MAX_CHAT_TURNS_PER_HOUR) {
        return jsonResponse(
          { error: 'Hourly chat limit reached (40 messages/hr). Please try again shortly.' },
          429
        );
      }
      await kv.put(rlKey, String(currentCount + 1), { expirationTtl: 3600 });
    }

    const rawBody = await context.request.json().catch(() => null);
    const validated = sanitizeChatPayload(rawBody);
    if (validated.ok === false) {
      return jsonResponse({ error: validated.error }, 400);
    }

    const { messages, context: builderContext } = validated.data;
    const systemInstruction = buildBuilderAssistantSystemPrompt(builderContext);
    const model = context.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

    const geminiResp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents: messages.map((msg) => ({
            role: msg.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: msg.text }],
          })),
        }),
      }
    );

    const geminiJson = (await geminiResp.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      error?: { message?: string; status?: string };
    };

    if (!geminiResp.ok) {
      return jsonResponse(
        {
          error:
            geminiJson.error?.message ||
            `Builder assistant failed with status ${geminiResp.status}.`,
        },
        geminiResp.status >= 400 && geminiResp.status < 600 ? geminiResp.status : 502
      );
    }

    const reply = (
      geminiJson.candidates?.[0]?.content?.parts
        ?.map((part) => part.text || '')
        .join('') || ''
    ).trim();

    if (!reply) {
      return jsonResponse(
        { error: 'The assistant returned an empty response. Please rephrase your question.' },
        502
      );
    }

    return jsonResponse({ reply });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unable to reach builder assistant.' },
      500
    );
  }
}
