import { jsonResponse, normalizeKenyanPhone, type CfPagesContext } from '../_shared';

export async function onRequestGet(context: CfPagesContext): Promise<Response> {
  const hasSecret = Boolean(context.env.PAYSTACK_SECRET_KEY?.trim());
  const publicKey = (context.env.PAYSTACK_PUBLIC_KEY || '').trim();
  const rawWhatsapp = (context.env.WHATSAPP_NUMBER || '').trim();
  const whatsappNumber = rawWhatsapp ? normalizeKenyanPhone(rawWhatsapp) || '' : '';

  return jsonResponse({
    autoVerifyAvailable: hasSecret,
    publicKey,
    whatsappNumber,
  });
}
