import {
  getKvNamespace,
  jsonResponse,
  PRODUCT_CATALOG,
  storeVerifiedReceiptEdge,
  verifyPaystackHmacSha512,
  type CfPagesContext,
} from './_shared';

export async function onRequestPost(context: CfPagesContext): Promise<Response> {
  try {
    const secretKey = context.env.PAYSTACK_SECRET_KEY?.trim();
    if (!secretKey) {
      return jsonResponse({ error: 'PAYSTACK_SECRET_KEY is not configured.' }, 503);
    }

    const signature =
      context.request.headers.get('x-paystack-signature') ||
      context.request.headers.get('paystack-signature') ||
      '';
    const rawBody = await context.request.text();

    const valid = await verifyPaystackHmacSha512(rawBody, signature, secretKey);
    if (!valid) {
      return jsonResponse({ error: 'Invalid Paystack signature.' }, 401);
    }

    const event = JSON.parse(rawBody) as {
      event?: string;
      data?: {
        reference?: string;
        amount?: number;
        currency?: string;
        channel?: string;
        customer?: { email?: string };
        metadata?: { productId?: string };
      };
    };

    if (event.event === 'charge.success' && event.data?.reference) {
      const data = event.data;
      const ref = String(data.reference);

      // Server-side checkout session created by /api/paystack/initialize (trusted).
      let pending: {
        productId?: string;
        email?: string;
        paymentMethod?: 'mpesa' | 'card';
      } | null = null;
      const kv = getKvNamespace(context.env);
      if (kv) {
        try {
          const rawPending = await kv.get(`pending:${ref}`);
          if (rawPending) pending = JSON.parse(rawPending);
        } catch {
          pending = null;
        }
      }

      const productId = pending?.productId || data.metadata?.productId || 'single-quote';
      const product = PRODUCT_CATALOG[productId] || PRODUCT_CATALOG['single-quote'];
      const paidKobo = Number(data.amount) || 0;

      // Anyone can open Paystack's popup with our public key and choose their own amount and
      // metadata, so a signed event alone is not proof the product was paid for in full.
      if (data.currency !== 'KES' || paidKobo < product.amountKsh * 100) {
        return jsonResponse({ received: true, ignored: 'amount_or_currency_mismatch' }, 200);
      }

      await storeVerifiedReceiptEdge(context.env, {
        receiptRef: ref,
        email: (
          pending?.email ||
          data.customer?.email ||
          'builder@buildsmart.co.ke'
        ).toLowerCase(),
        productId: product.id,
        productTitle: product.title,
        amountKsh: Math.round(paidKobo / 100),
        paymentMethod: pending?.paymentMethod || (data.channel === 'mobile_money' ? 'mpesa' : 'card'),
      });
    }

    return jsonResponse({ received: true }, 200);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Webhook handling failed.' },
      400
    );
  }
}
