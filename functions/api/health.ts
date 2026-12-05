import { jsonResponse, type CfPagesContext } from './_shared';

export async function onRequestGet(context: CfPagesContext): Promise<Response> {
  return jsonResponse({
    ok: true,
    service: 'buildsmart-kenya',
    runtime: 'cloudflare-pages',
    paystackConfigured: Boolean(context.env.PAYSTACK_SECRET_KEY),
    kvBound: Boolean(context.env.BSK_KV),
    d1Bound: Boolean(context.env.BSK_DB),
  });
}
