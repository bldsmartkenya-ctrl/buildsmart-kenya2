import {
  hasVerifiedSingleQuoteEdge,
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
      flow?: 'inline' | 'redirect' | 'stk_push';
      priorReceiptRef?: string;
      promoCode?: string;
    };

    const product = PRODUCT_CATALOG[String(body.productId || '')];
    if (!product) {
      return jsonResponse({ error: 'Invalid toolkit or quote product selected.' }, 400);
    }

    const isKdPromo =
      String(body.promoCode || '').trim().toUpperCase() === 'KDHC20' &&
      product.id === 'builder-pass-30d';
    const finalAmountKsh = isKdPromo ? 999 : product.amountKsh;

    const cleanEmail = String(body.email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return jsonResponse({ error: 'Enter a valid email address for your Paystack receipt.' }, 400);
    }

    if (product.id === 'builder-pass-upgrade') {
      const eligible = await hasVerifiedSingleQuoteEdge(
        context.env,
        cleanEmail,
        body.priorReceiptRef
      );
      if (!eligible) {
        return jsonResponse(
          {
            error:
              'We could not verify a prior KSh 350 receipt on that email or browser. Enter the email you used for your KSh 350 quote, or choose the KSh 1,550 All-Access Pass.',
          },
          403
        );
      }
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
      normalizedPhone || requestedChannel === 'mobile_money' || requestedChannel === 'mpesa'
        ? 'mpesa'
        : 'card';
    const paystackChannels =
      requestedChannel === 'card'
        ? ['card']
        : requestedChannel === 'mobile_money' || requestedChannel === 'mpesa'
        ? ['mobile_money']
        : ['card', 'mobile_money'];

    const reference = `BSK-PS-${randomHex(4)}`;
    const secretKey = context.env.PAYSTACK_SECRET_KEY?.trim();
    const publicKey = (
      context.env.VITE_PAYSTACK_PUBLIC_KEY ||
      context.env.PAYSTACK_PUBLIC_KEY ||
      ''
    ).trim();

    if (secretKey && normalizedPhone && body.flow === 'stk_push') {
      try {
        const chargeResp = await fetch('https://api.paystack.co/charge', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${secretKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: cleanEmail,
            amount: finalAmountKsh * 100,
            currency: 'KES',
            reference,
            mobile_money: {
              phone: `+${normalizedPhone}`,
              provider: 'mpesa',
            },
            metadata: {
              productId: product.id,
              productTitle: product.title,
              partnerRef: body.partnerRef ? String(body.partnerRef).slice(0, 64) : undefined,
              phone: `+${normalizedPhone}`,
              channel: 'mobile_money',
              promoCode: isKdPromo ? 'KDHC20' : undefined,
              amountKsh: finalAmountKsh,
            },
          }),
        });
        const chargeJson = (await chargeResp.json()) as {
          status?: boolean;
          message?: string;
          data?: { reference?: string; display_text?: string };
        };
        if (chargeResp.ok && chargeJson.status && chargeJson.data?.reference) {
          const finalRef = chargeJson.data.reference;
          if (context.env.BSK_KV) {
            await context.env.BSK_KV.put(
              `pending:${finalRef}`,
              JSON.stringify({
                reference: finalRef,
                productId: product.id,
                productTitle: product.title,
                amountKsh: finalAmountKsh,
                email: cleanEmail,
                paymentMethod: 'mpesa',
              }),
              { expirationTtl: 3600 }
            );
          }
          return jsonResponse({
            mode: 'stk_push',
            reference: finalRef,
            phone: `+${normalizedPhone}`,
            displayText:
              chargeJson.data.display_text ||
              `M-Pesa STK push sent to +${normalizedPhone}. Enter your M-Pesa PIN on your phone to complete payment.`,
            publicKey,
            channels: ['mobile_money'],
            amountKsh: finalAmountKsh,
            productId: product.id,
            productTitle: product.title,
            paymentMethod: 'mpesa',
            message: `M-Pesa prompt sent to +${normalizedPhone} (KSh ${finalAmountKsh.toLocaleString(
              'en-KE'
            )}).`,
          });
        }
      } catch {
        // fallback cleanly below
      }
    }

    if (context.env.BSK_KV) {
      await context.env.BSK_KV.put(
        `pending:${reference}`,
        JSON.stringify({
          reference,
          productId: product.id,
          productTitle: product.title,
          amountKsh: finalAmountKsh,
          email: cleanEmail,
          paymentMethod: storedMethod,
        }),
        { expirationTtl: 3600 }
      );
    }

    if (body.flow === 'inline' && publicKey) {
      return jsonResponse({
        mode: 'inline',
        reference,
        publicKey,
        phone: normalizedPhone ? `+${normalizedPhone}` : undefined,
        channels: paystackChannels,
        amountKsh: finalAmountKsh,
        productId: product.id,
        productTitle: product.title,
        paymentMethod: storedMethod,
        message: `Paystack popup ready for ${cleanEmail} (KSh ${finalAmountKsh.toLocaleString(
          'en-KE'
        )}).`,
      });
    }

    if (secretKey) {
      const origin = new URL(context.request.url).origin;
      const callbackBase = context.env.APP_URL || origin;

      const payload: Record<string, unknown> = {
        email: cleanEmail,
        amount: finalAmountKsh * 100,
        currency: 'KES',
        reference,
        callback_url: `${callbackBase}/?paystack_ref=${encodeURIComponent(reference)}`,
        channels: paystackChannels,
        metadata: {
          productId: product.id,
          productTitle: product.title,
          partnerRef: body.partnerRef ? String(body.partnerRef).slice(0, 64) : undefined,
          phone: normalizedPhone ? `+${normalizedPhone}` : undefined,
          channel: requestedChannel,
          promoCode: isKdPromo ? 'KDHC20' : undefined,
          amountKsh: finalAmountKsh,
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
            amountKsh: finalAmountKsh,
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
        phone: normalizedPhone ? `+${normalizedPhone}` : undefined,
        channels: paystackChannels,
        amountKsh: finalAmountKsh,
        productId: product.id,
        productTitle: product.title,
        paymentMethod: storedMethod,
        message: `Paystack checkout ready for ${cleanEmail} (KSh ${finalAmountKsh.toLocaleString(
          'en-KE'
        )}).`,
      });
    }

    return jsonResponse({
      mode: 'preview',
      reference,
      publicKey: '',
      phone: normalizedPhone ? `+${normalizedPhone}` : undefined,
      channels: paystackChannels,
      amountKsh: finalAmountKsh,
      productId: product.id,
      productTitle: product.title,
      paymentMethod: storedMethod,
      message: normalizedPhone
        ? `Preview M-Pesa STK push ready for +${normalizedPhone} · ${cleanEmail} (KSh ${finalAmountKsh.toLocaleString(
            'en-KE'
          )}).`
        : `Paystack preview ready for ${cleanEmail} (KSh ${finalAmountKsh.toLocaleString(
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
