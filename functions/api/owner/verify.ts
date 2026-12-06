import { getKvNamespace, jsonResponse, type CfPagesContext } from '../_shared';
import {
  OWNER_KV_HASH_KEY,
  signOwnerSessionTokenEdge,
  timingSafeEqualBytes,
  verifyPasscodeHashEdge,
} from './_auth';

export async function onRequestPost(context: CfPagesContext): Promise<Response> {
  try {
    const body = (await context.request.json()) as { passcode?: string };
    const passcode = String(body.passcode || '');
    if (!passcode || passcode.length > 128) {
      return jsonResponse({ error: 'Enter your owner passcode.' }, 400);
    }

    const envPassword = context.env.ADMIN_PASSWORD?.trim();
    if (envPassword) {
      const encoder = new TextEncoder();
      const a = await crypto.subtle.digest('SHA-256', encoder.encode(passcode));
      const b = await crypto.subtle.digest('SHA-256', encoder.encode(envPassword));
      if (!timingSafeEqualBytes(new Uint8Array(a), new Uint8Array(b))) {
        return jsonResponse({ error: 'Incorrect owner passcode.' }, 401);
      }
      const token = await signOwnerSessionTokenEdge(context.env);
      return jsonResponse({ verified: true, token });
    }

    const kv = getKvNamespace(context.env);
    const storedHash = kv ? await kv.get(OWNER_KV_HASH_KEY) : null;
    if (!storedHash) {
      return jsonResponse({ error: 'Owner passcode has not been set up yet.' }, 409);
    }

    const ok = await verifyPasscodeHashEdge(passcode, storedHash);
    if (!ok) {
      return jsonResponse({ error: 'Incorrect owner passcode.' }, 401);
    }

    const token = await signOwnerSessionTokenEdge(context.env);
    return jsonResponse({ verified: true, token });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unable to verify owner passcode.' },
      500
    );
  }
}
