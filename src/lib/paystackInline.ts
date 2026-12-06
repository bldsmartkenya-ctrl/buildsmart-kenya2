export interface PaystackTransactionResponse {
  reference?: string;
  trans?: string;
  status?: string;
  message?: string;
  trxref?: string;
}

export interface PaystackNewTransactionOptions {
  key: string;
  email: string;
  amount: number;
  currency?: 'KES' | 'NGN' | 'GHS' | 'ZAR' | 'USD';
  ref?: string;
  channels?: string[];
  metadata?: Record<string, unknown>;
  onSuccess?: (transaction: PaystackTransactionResponse) => void;
  onCancel?: () => void;
  onError?: (error: { message?: string }) => void;
}

export interface PaystackPopInstance {
  newTransaction: (options: PaystackNewTransactionOptions) => void;
}

export interface PaystackPopConstructor {
  new (): PaystackPopInstance;
}

declare global {
  interface Window {
    PaystackPop?: PaystackPopConstructor;
  }
}

export interface RuntimePublicConfig {
  autoVerifyAvailable: boolean;
  publicKey: string;
  whatsappNumber: string;
}

const PAYSTACK_INLINE_SRC = 'https://js.paystack.co/v2/inline.js';

let cachedRuntimeConfig: RuntimePublicConfig | null = null;
let runtimeConfigPromise: Promise<RuntimePublicConfig> | null = null;
let inlineScriptLoadPromise: Promise<PaystackPopConstructor> | null = null;

function getBuildTimeEnv(): Record<string, string | undefined> {
  return (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};
}

export async function fetchRuntimeConfig(force = false): Promise<RuntimePublicConfig> {
  if (!force && cachedRuntimeConfig) {
    return cachedRuntimeConfig;
  }
  if (!force && runtimeConfigPromise) {
    return runtimeConfigPromise;
  }

  const env = getBuildTimeEnv();
  const buildPublicKey = env.VITE_PAYSTACK_PUBLIC_KEY?.trim() || '';
  const buildWhatsapp = env.VITE_WHATSAPP_NUMBER?.trim() || '';

  runtimeConfigPromise = (async () => {
    const endpoints = ['/api/config', '/api/paystack/config'];
    for (const url of endpoints) {
      try {
        const resp = await fetch(url, { cache: 'no-store' });
        if (!resp.ok) continue;
        const data = (await resp.json()) as Partial<RuntimePublicConfig>;
        const resolved: RuntimePublicConfig = {
          autoVerifyAvailable: Boolean(data.autoVerifyAvailable),
          publicKey: (data.publicKey || buildPublicKey || '').trim(),
          whatsappNumber: (data.whatsappNumber || buildWhatsapp || '').trim(),
        };
        cachedRuntimeConfig = resolved;
        return resolved;
      } catch {
        // try fallback endpoint
      }
    }

    const fallback: RuntimePublicConfig = {
      autoVerifyAvailable: false,
      publicKey: buildPublicKey,
      whatsappNumber: buildWhatsapp,
    };
    cachedRuntimeConfig = fallback;
    return fallback;
  })();

  try {
    return await runtimeConfigPromise;
  } finally {
    runtimeConfigPromise = null;
  }
}

export async function ensurePaystackPopLoaded(): Promise<PaystackPopConstructor> {
  if (typeof window === 'undefined') {
    throw new Error('Paystack Inline checkout requires a browser environment.');
  }
  if (typeof window.PaystackPop === 'function') {
    return window.PaystackPop;
  }
  if (inlineScriptLoadPromise) {
    return inlineScriptLoadPromise;
  }

  inlineScriptLoadPromise = new Promise<PaystackPopConstructor>((resolve, reject) => {
    const finishIfReady = () => {
      if (typeof window.PaystackPop === 'function') {
        resolve(window.PaystackPop);
        return true;
      }
      return false;
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${PAYSTACK_INLINE_SRC}"]`
    );

    if (existingScript) {
      if (finishIfReady()) return;

      const onLoad = () => {
        if (!finishIfReady()) {
          reject(new Error('Paystack Inline loaded without PaystackPop constructor.'));
        }
      };
      const onError = () => {
        reject(new Error('Could not load Paystack Inline checkout script.'));
      };
      existingScript.addEventListener('load', onLoad, { once: true });
      existingScript.addEventListener('error', onError, { once: true });

      window.setTimeout(() => {
        if (typeof window.PaystackPop === 'function') {
          resolve(window.PaystackPop);
        }
      }, 1500);
      return;
    }

    const script = document.createElement('script');
    script.src = PAYSTACK_INLINE_SRC;
    script.async = true;
    script.onload = () => {
      if (!finishIfReady()) {
        reject(new Error('Paystack Inline loaded without PaystackPop constructor.'));
      }
    };
    script.onerror = () => {
      reject(new Error('Unable to reach Paystack checkout script. Check your connection.'));
    };
    document.head.appendChild(script);
  }).finally(() => {
    inlineScriptLoadPromise = null;
  });

  return inlineScriptLoadPromise;
}
