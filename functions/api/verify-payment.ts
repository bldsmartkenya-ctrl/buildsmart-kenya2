import {
  getAiQuotaEdge,
  jsonResponse,
  PRODUCT_CATALOG,
  storeVerifiedReceiptEdge,
  type CfPagesContext,
} from './_shared';

async function verifyPaystackParams(
  context: CfPagesContext,
  params: {
    reference?: string;
    email?: string;
    productId?: string;
    paymentMethod?: 'mpesa' | 'card';
  }
): Promise<Response> {
  const cleanRef = String(params.reference || '').trim();
  if (!cleanRef || !/^[A-Za-z0-9_.-]{6,64}$/.test(cleanRef)) {
    return jsonResponse({ error: 'Invalid Paystack transaction reference.' }, 400);
  }

  if (context.env.BSK_KV) {
    const cached = await context.env.BSK_KV.get(`receipt:${cleanRef}`);
    if (cached) {
      const parsed = JSON.parse(cached) as {
        receiptRef: string;
        email: string;
        productId: string;
        productTitle: string;
        amountKsh: number;
        paymentMethod: 'mpesa' | 'card';
      };
      const quota = await getAiQuotaEdge(context.env, parsed.email || parsed.receiptRef, [parsed.receiptRef]);
      return jsonResponse({ verified: true, autoVerifyAvailable: true, ...parsed, quota });
    }
  }

  const secretKey = context.env.PAYSTACK_SECRET_KEY?.trim();

  let pendingSession: {
    productId: string;
    email: string;
    paymentMethod: 'mpesa' | 'card';
  } | null = null;

  if (context.env.BSK_KV) {
    const rawPending = await context.env.BSK_KV.get(`pending:${cleanRef}`);
    if (rawPending) {
      pendingSession = JSON.parse(rawPending);
    }
  }

  if (secretKey) {
    const psResp = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(cleanRef)}`,
      {
        headers: { Authorization: `Bearer ${secretKey}` },
      }
    );
    const psJson = (await psResp.json()) as {
      status?: boolean;
      message?: string;
      data?: {
        status?: string;
        amount?: number;
        currency?: string;
        channel?: string;
        customer?: { email?: string };
        metadata?: { productId?: string };
      };
    };

    if (!psResp.ok || !psJson.status || psJson.data?.status !== 'success') {
      return jsonResponse(
        {
          verified: false,
          autoVerifyAvailable: true,
          error:
            psJson.message ||
            'Payment not yet confirmed on Paystack. Complete the prompt and retry.',
        },
        402
      );
    }

    const productId =
      pendingSession?.productId || psJson.data.metadata?.productId || 'single-quote';
    const product = PRODUCT_CATALOG[productId] || PRODUCT_CATALOG['single-quote'];
    if (psJson.data.currency !== 'KES' || (psJson.data.amount || 0) < product.amountKsh * 100) {
      return jsonResponse(
        { error: 'Paystack transaction amount or currency does not match selected product.' },
        402
      );
    }

    const method =
      pendingSession?.paymentMethod ||
      (psJson.data.channel === 'mobile_money' ? 'mpesa' : 'card');

    const receipt = {
      receiptRef: cleanRef,
      email: (
        pendingSession?.email ||
        psJson.data.customer?.email ||
        'builder@buildsmart.co.ke'
      ).toLowerCase(),
      productId: product.id,
      productTitle: product.title,
      amountKsh: product.amountKsh,
      paymentMethod: method,
    };

    await storeVerifiedReceiptEdge(context.env, receipt);
    const quota = await getAiQuotaEdge(context.env, receipt.email || receipt.receiptRef, [receipt.receiptRef]);
    return jsonResponse({ verified: true, autoVerifyAvailable: true, ...receipt, quota });
  }

  // Fail closed: never issue a receipt unless Paystack itself confirmed the payment.
  return jsonResponse(
    { error: 'Payment verification is not configured. Please contact support.' },
    503
  );
}

export async function onRequestPost(context: CfPagesContext): Promise<Response> {
  try {
    const body = (await context.request.json()) as {
      reference?: string;
      email?: string;
      productId?: string;
      paymentMethod?: 'mpesa' | 'card';
    };
    return await verifyPaystackParams(context, body);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unable to verify Paystack transaction.' },
      500
    );
  }
}

export async function onRequestGet(context: CfPagesContext): Promise<Response> {
  try {
    const url = new URL(context.request.url);
    return await verifyPaystackParams(context, {
      reference: url.searchParams.get('reference') || undefined,
      productId: url.searchParams.get('productId') || undefined,
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unable to verify Paystack transaction.' },
      500
    );
  }
}
