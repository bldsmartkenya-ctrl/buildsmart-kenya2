import {
  getKvNamespace,
  jsonResponse,
  PRODUCT_CATALOG,
  storeVerifiedReceiptEdge,
  type CfPagesContext,
  type VerifiedEdgeReceipt,
} from './_shared';

export async function onRequestGet(context: CfPagesContext): Promise<Response> {
  try {
    const url = new URL(context.request.url);
    const query = (url.searchParams.get('query') || '').trim();
    if (!query) {
      return jsonResponse({ error: 'Enter your checkout email or Paystack reference.' }, 400);
    }

    const kv = getKvNamespace(context.env);

    // 1. Lookup by checkout email
    if (query.includes('@')) {
      const cleanEmail = query.toLowerCase();
      const records: VerifiedEdgeReceipt[] = [];

      if (kv) {
        const raw = await kv.get(`email:${cleanEmail}`);
        if (raw) {
          const parsed = JSON.parse(raw) as VerifiedEdgeReceipt[];
          records.push(...parsed);
        }
      }

      if (records.length === 0 && context.env.BSK_DB) {
        try {
          const stmt = context.env.BSK_DB.prepare(
            `SELECT receipt_ref, email, product_id, product_title, amount_ksh, payment_method, created_at FROM purchases WHERE LOWER(email) = ? ORDER BY created_at DESC LIMIT 25`
          ).bind(cleanEmail);
          if (stmt.all) {
            const rows = await stmt.all<{
              receipt_ref: string;
              email: string;
              product_id: string;
              product_title: string;
              amount_ksh: number;
              payment_method: 'mpesa' | 'card';
              created_at: string;
            }>();
            for (const row of rows.results || []) {
              records.push({
                receiptRef: row.receipt_ref,
                email: row.email,
                productId: row.product_id,
                productTitle: row.product_title,
                amountKsh: row.amount_ksh,
                paymentMethod: row.payment_method,
                paidAt: row.created_at,
              });
            }
          }
        } catch {
          // ignore D1 query errors if unbound
        }
      }

      return jsonResponse({ records });
    }

    // 2. Lookup by Paystack transaction reference
    if (!/^[A-Za-z0-9_.-]{6,64}$/.test(query)) {
      return jsonResponse({ records: [] });
    }

    if (kv) {
      const rawRef = (await kv.get(`receipt:${query}`)) || (await kv.get(`ref:${query}`));
      if (rawRef) {
        return jsonResponse({ records: [JSON.parse(rawRef) as VerifiedEdgeReceipt] });
      }
    }

    if (context.env.BSK_DB) {
      try {
        const row = await context.env.BSK_DB.prepare(
          `SELECT receipt_ref, email, product_id, product_title, amount_ksh, payment_method, created_at FROM purchases WHERE receipt_ref = ? LIMIT 1`
        )
          .bind(query)
          .first<{
            receipt_ref: string;
            email: string;
            product_id: string;
            product_title: string;
            amount_ksh: number;
            payment_method: 'mpesa' | 'card';
            created_at: string;
          }>();
        if (row) {
          return jsonResponse({
            records: [
              {
                receiptRef: row.receipt_ref,
                email: row.email,
                productId: row.product_id,
                productTitle: row.product_title,
                amountKsh: row.amount_ksh,
                paymentMethod: row.payment_method,
                paidAt: row.created_at,
              },
            ],
          });
        }
      } catch {
        // ignore D1 errors
      }
    }

    // 3. Fallback directly to Paystack Verify API if PAYSTACK_SECRET_KEY is configured
    const secretKey = context.env.PAYSTACK_SECRET_KEY;
    if (secretKey) {
      const psResp = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(query)}`,
        {
          headers: { Authorization: `Bearer ${secretKey}` },
        }
      );
      const psJson = (await psResp.json()) as {
        status?: boolean;
        data?: {
          reference?: string;
          status?: string;
          amount?: number;
          currency?: string;
          channel?: string;
          paid_at?: string;
          customer?: { email?: string };
          metadata?: { productId?: string };
        };
      };

      if (psResp.ok && psJson.status && psJson.data?.status === 'success' && psJson.data.currency === 'KES') {
        const productId = psJson.data.metadata?.productId || 'single-quote';
        const product = PRODUCT_CATALOG[productId] || PRODUCT_CATALOG['single-quote'];
        const receipt: VerifiedEdgeReceipt = {
          receiptRef: psJson.data.reference || query,
          email: (psJson.data.customer?.email || 'builder@buildsmart.co.ke').trim().toLowerCase(),
          productId: product.id,
          productTitle: product.title,
          amountKsh: Math.round((psJson.data.amount || product.amountKsh * 100) / 100),
          paymentMethod: psJson.data.channel === 'mobile_money' ? 'mpesa' : 'card',
          paidAt: psJson.data.paid_at || new Date().toISOString(),
        };
        await storeVerifiedReceiptEdge(context.env, receipt);
        return jsonResponse({ records: [receipt] });
      }
    }

    return jsonResponse({ records: [] });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unable to recover purchase.' },
      500
    );
  }
}
