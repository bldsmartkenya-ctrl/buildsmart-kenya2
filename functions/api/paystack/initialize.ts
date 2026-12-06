import {
  jsonResponse,
  normalizeKenyanPhone,
  PRODUCT_CATALOG,
  randomHex,
  type CfPagesContext,
} from '../_shared';

export async function onRequestPost(context: CfPagesContext): Promise<Response> {
  try {
    const body = (await context.request.json()) as {
      productId?: string;
      email?: string;
      phone?: string;
      channel?: 'all' | 'card' | 'mobile_money' | 'mpesa';
      partnerRef?: string;
      flow?: 'inline' | 'redirect';
    };

    const product = PRODUCT_CATALOG[String(body.productId || '')];
    if (!product) {
      return jsonResponse({ error: 'Invalid toolkit or quote product selected.' }, 400);
    }

    const cleanEmail = String(body.email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return jsonResponse({ error: 'Enter a valid email address for your Paystack receipt.' }, 400);
    }

    const requestedChannel = body.channel || 'all';
    const normalizedPhone = body.phone ? normalizeKenyanPhone(String(body.phone)) : null;
    if (body.phone && body.phone.trim() && !normalizedPhone) {
      return jsonResponse(
        { error: 'Enter a valid Kenyan mobile number (e.g. 0712 345 678) or leave blank.' },
        400
      );
    }

    const storedMethod: 'mpesa' | 'card' =
      requestedChannel === 'mobile_money' || requestedChannel === 'mpesa' ? 'mpesa' : 'card';
    const paystackChannels =
      requestedChannel === 'card'
        ? ['card']
        : requestedChannel === 'mobile_money' || requestedChannel === 'mpesa'
        ? ['mobile_money']
        : ['card', 'mobile_money'];

    const reference = `BSK-PS-${randomHex(4)}`;
    const secretKey = context.env.PAYSTACK_SECRET_KEY?.trim();
    const publicKey = context.env.PAYSTACK_PUBLIC_KEY?.trim() || '';
    const wantsInline = body.flow === 'inline';

    if (context.env.BSK_KV) {
      await context.env.BSK_KV.put(
        `pending:${reference}`,
        JSON.stringify({
          reference,
          productId: product.id,
          productTitle: product.title,
          amountKsh: product.amountKsh,
          email: cleanEmail,
          paymentMethod: storedMethod,
        }),
        { expirationTtl: 3600 }
      );
    }

    // For Paystack Inline v2 Popup, return the unused ref & publicKey directly so PaystackPop handles it on-site
    if (wantsInline && publicKey) {
      return jsonResponse({
        mode: 'inline',
        reference,
        publicKey,
        channels: paystackChannels,
        amountKsh: product.amountKsh,
        productId: product.id,
        productTitle: product.title,
        paymentMethod: storedMethod,
        message: `Paystack popup ready for ${cleanEmail} (KSh ${product.amountKsh.toLocaleString(
          'en-KE'
        )}).`,
      });
    }

    if (secretKey && !wantsInline) {
      const origin = new URL(context.request.url).origin;
      const callbackBase = context.env.APP_URL || origin;

      const payload: Record<string, unknown> = {
        email: cleanEmail,
        amount: product.amountKsh * 100,
        currency: 'KES',
        reference,
        callback_url: `${callbackBase}/?paystack_ref=${encodeURIComponent(reference)}`,
        channels: paystackChannels,
        metadata: {
          productId: product.id,
          productTitle: product.title,
          partnerRef: body.partnerRef ? String(body.partnerRef).slice(0, 64) : undefined,
          channel: requestedChannel,
        },
      };
      if (normalizedPhone) {
        payload.mobile_money = {
          phone: `+${normalizedPhone}`,
          provider: 'mpesa',
        };
      }

      const psResp = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const psJson = (await psResp.json()) as {
        status?: boolean;
        message?: string;
        data?: { authorization_url?: string; access_code?: string; reference?: string };
      };

      if (!psResp.ok || !psJson.status || !psJson.data?.reference) {
        return jsonResponse({ error: psJson.message || 'Paystack initialization failed.' }, 502);
      }

      const finalRef = psJson.data.reference;
      if (context.env.BSK_KV) {
        await context.env.BSK_KV.put(
          `pending:${finalRef}`,
          JSON.stringify({
            reference: finalRef,
            productId: product.id,
            productTitle: product.title,
            amountKsh: product.amountKsh,
            email: cleanEmail,
            paymentMethod: storedMethod,
          }),
          { expirationTtl: 3600 }
        );
      }

      return jsonResponse({
        mode: 'paystack',
        reference: finalRef,
        authorizationUrl: psJson.data.authorization_url,
        accessCode: psJson.data.access_code,
        publicKey,
        channels: paystackChannels,
        amountKsh: product.amountKsh,
        productId: product.id,
        productTitle: product.title,
        paymentMethod: storedMethod,
        message: `Paystack checkout ready for ${cleanEmail} (KSh ${product.amountKsh.toLocaleString(
          'en-KE'
        )}).`,
      });
    }

    return jsonResponse({
      mode: 'preview',
      reference,
      publicKey: '',
      channels: paystackChannels,
      amountKsh: product.amountKsh,
      productId: product.id,
      productTitle: product.title,
      paymentMethod: storedMethod,
      message: `Paystack preview ready for ${cleanEmail} (KSh ${product.amountKsh.toLocaleString(
        'en-KE'
      )}).`,
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unable to initialize Paystack checkout.' },
      500
    );
  }
}
