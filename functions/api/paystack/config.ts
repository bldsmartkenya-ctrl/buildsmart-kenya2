import { jsonResponse, type CfPagesContext } from '../_shared';

export async function onRequestGet(context: CfPagesContext): Promise<Response> {
  const hasSecret = Boolean(context.env.PAYSTACK_SECRET_KEY?.trim());
  return jsonResponse({
    autoVerifyAvailable: hasSecret,
  });
}
