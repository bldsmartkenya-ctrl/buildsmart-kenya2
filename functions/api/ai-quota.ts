import {
  getAiQuotaEdge,
  jsonResponse,
  normalizeQuotaAccountKey,
  type CfPagesContext,
} from './_shared';

export async function onRequestGet(context: CfPagesContext): Promise<Response> {
  try {
    const url = new URL(context.request.url);
    const rawKey = url.searchParams.get('accountKey') || url.searchParams.get('email') || '';
    const refsParam = url.searchParams.get('receiptRefs') || '';
    const extraRefs = refsParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const key = normalizeQuotaAccountKey(rawKey) || normalizeQuotaAccountKey(extraRefs[0]);
    const quota = await getAiQuotaEdge(context.env, key, extraRefs);
    return jsonResponse({ quota });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unable to fetch AI scan quota.' },
      500
    );
  }
}

export async function onRequestPost(context: CfPagesContext): Promise<Response> {
  try {
    const body = (await context.request.json()) as {
      accountKey?: string;
      email?: string;
      receiptRefs?: string[];
    };
    const rawKey = body.accountKey || body.email || '';
    const extraRefs = Array.isArray(body.receiptRefs) ? body.receiptRefs : [];
    const key = normalizeQuotaAccountKey(rawKey) || normalizeQuotaAccountKey(extraRefs[0]);
    const quota = await getAiQuotaEdge(context.env, key, extraRefs);
    return jsonResponse({ quota });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unable to sync AI scan quota.' },
      500
    );
  }
}
