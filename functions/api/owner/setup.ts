import { getKvNamespace, jsonResponse, type CfPagesContext } from '../_shared';
import {
  getEdgeOwnerSource,
  hashPasscodeEdge,
  OWNER_KV_HASH_KEY,
  signOwnerSessionTokenEdge,
} from './_auth';

export async function onRequestPost(context: CfPagesContext): Promise<Response> {
  try {
    const status = await getEdgeOwnerSource(context.env);
    if (status.configured) {
      return jsonResponse({ error: 'Owner passcode is already configured.' }, 409);
    }

    const body = (await context.request.json()) as { passcode?: string };
    const passcode = String(body.passcode || '');
    if (passcode.length < 6 || passcode.length > 128) {
      return jsonResponse({ error: 'Choose an owner passcode between 6 and 128 characters.' }, 400);
    }

    const kv = getKvNamespace(context.env);
    if (!kv) {
      return jsonResponse(
        {
          error:
            'Configure ADMIN_PASSWORD in Cloudflare Pages Secrets (or bind BSK_KV) to store the owner passcode.',
        },
        503
      );
    }

    const encodedHash = await hashPasscodeEdge(passcode);
    await kv.put(OWNER_KV_HASH_KEY, encodedHash);
    const token = await signOwnerSessionTokenEdge(context.env);
    return jsonResponse({ configured: true, verified: true, token });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unable to save owner passcode.' },
      500
    );
  }
}
