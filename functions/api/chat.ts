import {
  buildBuilderAssistantSystemPrompt,
  sanitizeChatPayload,
} from './_chatPrompt';
import {
  callGeminiWithFallback,
  getKvNamespace,
  jsonResponse,
  type CfPagesContext,
} from './_shared';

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
    const result = await callGeminiWithFallback(apiKey, {
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: messages.map((msg) => ({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.text }],
      })),
    });

    if (!result.ok) {
      return jsonResponse(
        { error: result.message },
        result.status >= 400 && result.status < 600 ? result.status : 502
      );
    }

    const geminiJson = result.json;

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
