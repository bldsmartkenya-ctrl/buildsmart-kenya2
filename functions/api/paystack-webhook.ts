import {
  jsonResponse,
  PRODUCT_CATALOG,
  storeVerifiedReceiptEdge,
  verifyPaystackHmacSha512,
  type CfPagesContext,
} from './_shared';

export async function onRequestPost(context: CfPagesContext): Promise<Response> {
  try {
    const secretKey = context.env.PAYSTACK_SECRET_KEY;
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
        channel?: string;
        customer?: { email?: string };
        metadata?: { productId?: string };
      };
    };

    if (event.event === 'charge.success' && event.data?.reference) {
      const productId = event.data.metadata?.productId || 'single-quote';
      const product = PRODUCT_CATALOG[productId] || PRODUCT_CATALOG['single-quote'];
      const amountKsh = Math.round((Number(event.data.amount) || product.amountKsh * 100) / 100);
      const method = event.data.channel === 'mobile_money' ? 'mpesa' : 'card';

      await storeVerifiedReceiptEdge(context.env, {
        receiptRef: event.data.reference,
        email: (event.data.customer?.email || 'builder@buildsmart.co.ke').toLowerCase(),
        productId: product.id,
        productTitle: product.title,
        amountKsh,
        paymentMethod: method,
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
