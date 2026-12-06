import { getKvNamespace, type CfEnv } from '../_shared';

export const OWNER_KV_HASH_KEY = 'owner:passcode_hash_v1';

function toHex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function hashPasscodeEdge(passcode: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passcode),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2$100000$${toHex(salt)}$${toHex(derived)}`;
}

export async function verifyPasscodeHashEdge(
  passcode: string,
  encoded: string
): Promise<boolean> {
  const parts = encoded.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations < 10000) return false;
  const salt = fromHex(parts[2]);
  const expected = fromHex(parts[3]);
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passcode),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derived = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: salt.buffer as ArrayBuffer, iterations, hash: 'SHA-256' },
      keyMaterial,
      expected.length * 8
    )
  );
  return timingSafeEqualBytes(derived, expected);
}

export async function signOwnerSessionTokenEdge(env: CfEnv): Promise<string> {
  const secret = env.ADMIN_SESSION_SECRET || env.ADMIN_PASSWORD || crypto.randomUUID();
  const payload = btoa(
    JSON.stringify({ role: 'owner', iat: Date.now(), exp: Date.now() + 12 * 3600 * 1000 })
  );
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return `${payload}.${toHex(sig)}`;
}

export async function getEdgeOwnerSource(
  env: CfEnv
): Promise<{ configured: boolean; source: 'env' | 'claimed' | 'unclaimed'; kvAvailable: boolean }> {
  if (env.ADMIN_PASSWORD && env.ADMIN_PASSWORD.trim().length > 0) {
    return { configured: true, source: 'env', kvAvailable: Boolean(getKvNamespace(env)) };
  }
  const kv = getKvNamespace(env);
  if (kv) {
    const existing = await kv.get(OWNER_KV_HASH_KEY);
    if (existing) {
      return { configured: true, source: 'claimed', kvAvailable: true };
    }
    return { configured: false, source: 'unclaimed', kvAvailable: true };
  }
  return { configured: false, source: 'unclaimed', kvAvailable: false };
}
