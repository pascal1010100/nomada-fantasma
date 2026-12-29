import { createHmac, timingSafeEqual } from 'node:crypto';

const API = 'https://app.recurrente.com/api';
export type RequestKind = 'tour' | 'guide' | 'shuttle';

export class RecurrenteLiveError extends Error {
  readonly status: number;
  constructor(message: string, status = 503) { super(message); this.status = status; }
}

export function liveConfig(env: NodeJS.ProcessEnv = process.env) {
  if (env.VERCEL_ENV !== 'production' || env.RECURRENTE_GUATERAW_ENABLED !== 'true')
    throw new RecurrenteLiveError('GuateRaw automation is disabled.', 404);
  const secret = env.RECURRENTE_GUATERAW_LIVE_KEY;
  const accountId = env.RECURRENTE_GUATERAW_ACCOUNT_ID;
  const webhookSecret = env.RECURRENTE_GUATERAW_WEBHOOK_SECRET;
  if (!secret?.startsWith('sk_live_') || !accountId || !/^ac_[a-z0-9_]+$/i.test(accountId) ||
      !webhookSecret?.startsWith('whsec_') || Buffer.from(webhookSecret.slice(6),'base64').length < 16)
    throw new RecurrenteLiveError('GuateRaw credentials incomplete.');
  return { secret, accountId, webhookSecret };
}
export type LiveConfig = ReturnType<typeof liveConfig>;

export function fixedTotalCents(base: number) {
  if (!Number.isSafeInteger(base) || base <= 0 || base > 100_000_000)
    throw new RecurrenteLiveError('Invalid base amount.', 422);
  const total = base;
  if (total < 500) throw new RecurrenteLiveError('Minimum checkout amount is Q5.', 422);
  return total;
}

type Json = Record<string, unknown>;
export function object(value: unknown): Json | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Json : null;
}
function identifier(value: unknown, prefix: string): value is string {
  return typeof value === 'string' && value.startsWith(prefix) && /^[a-zA-Z0-9_]{1,120}$/.test(value);
}
export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

async function request(config: LiveConfig, path: string, init?: { method: 'POST'; body: unknown; idempotencyKey: string }, fetcher: typeof fetch = fetch) {
  const response = await fetcher(API + path, {
    method: init?.method ?? 'GET',
    headers: { 'X-SECRET-KEY': config.secret, Accept: 'application/json', ...(init ? {
      'Content-Type': 'application/json', 'Idempotency-Key': init.idempotencyKey,
    } : {}) },
    ...(init ? { body: JSON.stringify(init.body) } : {}),
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000),
  }).catch(() => { throw new RecurrenteLiveError('Recurrente unavailable. Retry the same request.'); });
  if (!response.ok) throw new RecurrenteLiveError('Recurrente returned an error.', response.status === 409 ? 409 : 502);
  const data = object(await response.json().catch(() => null));
  if (!data) throw new RecurrenteLiveError('Invalid Recurrente response.', 502);
  return data;
}

export async function verifyMerchant(config: LiveConfig, fetcher: typeof fetch = fetch) {
  if (!config.secret.startsWith('sk_live_')) throw new RecurrenteLiveError('LIVE key required.');
  const data = await request(config, '/test', undefined, fetcher);
  if (data.environment !== 'live' || data.account_id !== config.accountId || data.sandbox_id)
    throw new RecurrenteLiveError('Merchant or environment mismatch.', 409);
  return data;
}

export type Checkout = {
  id: string; checkoutUrl: string; status: string; totalCents: number; currency: 'GTQ'; metadata: Json;
};

function validateCheckout(data: Json, total: number, expectedAttempt: string) {
  if (!identifier(data.id, 'ch_') || data.live_mode !== true || data.currency !== 'GTQ' ||
      data.total_in_cents !== total || typeof data.status !== 'string')
    throw new RecurrenteLiveError('Checkout amount, currency or environment mismatch.', 409);
  const metadata = object(data.metadata);
  if (!metadata || metadata.nf_attempt_id !== expectedAttempt)
    throw new RecurrenteLiveError('Checkout metadata mismatch.', 409);
  return { id: data.id, status: data.status, totalCents: total, currency: 'GTQ' as const, metadata };
}

function parseCheckout(data: Json, total: number, expectedAttempt: string): Checkout {
  const verified = validateCheckout(data, total, expectedAttempt);
  if (typeof data.checkout_url !== 'string') throw new RecurrenteLiveError('Checkout URL is missing.', 502);
  let url: URL;
  try { url = new URL(data.checkout_url); } catch { throw new RecurrenteLiveError('Invalid checkout URL.', 502); }
  if (url.origin !== 'https://app.recurrente.com' || !url.pathname.startsWith('/checkout-session/') || url.username || url.password)
    throw new RecurrenteLiveError('Unexpected checkout host.', 502);
  return { ...verified, checkoutUrl: url.href };
}

export async function createLiveCheckout(config: LiveConfig, attempt: {
  id: string; requestKind: RequestKind; requestId: string; totalCents: number;
}, fetcher: typeof fetch = fetch) {
  if (!isUuid(attempt.id) || !isUuid(attempt.requestId) || !Number.isSafeInteger(attempt.totalCents) || attempt.totalCents < 500)
    throw new RecurrenteLiveError('Invalid checkout attempt.', 422);
  await verifyMerchant(config, fetcher);
  const data = await request(config, '/checkouts', {
    method: 'POST', idempotencyKey: 'nf-live-' + attempt.id,
    body: {
      items: [{ name: 'Nómada Fantasma — ' + attempt.requestKind, amount_in_cents: attempt.totalCents,
        currency: 'GTQ', quantity: 1, charge_type: 'one_time', has_dynamic_pricing: false, payment_method_types: ['card'], available_installments: [] }],
      metadata: { nf_attempt_id: attempt.id, nf_request_id: attempt.requestId, nf_request_kind: attempt.requestKind },
    },
  }, fetcher);
  return parseCheckout(data, attempt.totalCents, attempt.id);
}

export async function retrieveLiveCheckout(config: LiveConfig, checkoutId: string, expectedCents: number, attemptId: string, fetcher: typeof fetch = fetch) {
  if (!identifier(checkoutId, 'ch_') || !isUuid(attemptId)) throw new RecurrenteLiveError('Invalid checkout reference.', 422);
  await verifyMerchant(config, fetcher);
  const data = await request(config, '/checkouts/' + encodeURIComponent(checkoutId), undefined, fetcher);
  const checkout = validateCheckout(data, expectedCents, attemptId);
  if (checkout.id !== checkoutId) throw new RecurrenteLiveError('Checkout ID mismatch.', 409);
  return checkout;
}

export function verifyWebhook(raw: string, headers: Headers, secret: string, now = Date.now()): string {
  const id = headers.get('svix-id');
  const timestamp = headers.get('svix-timestamp');
  const signatures = headers.get('svix-signature');
  if (!id || id.length > 160 || !timestamp || !/^\d{1,12}$/.test(timestamp) || !signatures ||
      !secret.startsWith('whsec_') || Math.abs(now / 1000 - Number(timestamp)) > 300)
    throw new RecurrenteLiveError('Invalid webhook credentials.', 401);
  const bytes = Buffer.from(secret.slice(6), 'base64');
  if (bytes.length < 16) throw new RecurrenteLiveError('Invalid signing secret.', 503);
  const expected = createHmac('sha256', bytes).update(id + '.' + timestamp + '.' + raw).digest();
  const valid = signatures.split(/\s+/).some(signature => {
    const [version, value] = signature.split(',');
    if (version !== 'v1' || !value) return false;
    const actual = Buffer.from(value, 'base64');
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  });
  if (!valid) throw new RecurrenteLiveError('Invalid webhook signature.', 401);
  return id;
}

export type PaymentEvent = { eventType: 'intent.succeeded' | 'intent.failed'; intentId: string; checkoutId: string; amountCents: number; currency: 'GTQ' };
export function parseLivePayment(raw: string, accountId: string): PaymentEvent | null {
  let root: Json | null;
  try { root = object(JSON.parse(raw)); } catch { throw new RecurrenteLiveError('Malformed webhook.', 400); }
  if (!root) throw new RecurrenteLiveError('Malformed webhook.', 400);
  const event = object(root.data) ?? root;
  const eventType = event.event_type;
  if (eventType !== 'intent.succeeded' && eventType !== 'intent.failed') return null;
  if (event.sandbox_id || event.live_mode === false || (event.account_id && event.account_id !== accountId))
    throw new RecurrenteLiveError('Webhook environment or merchant mismatch.', 403);
  const checkout = object(event.checkout);
  if (!checkout || checkout.live_mode === false || !identifier(checkout.id, 'ch_') ||
      !identifier(event.id, 'in_') || event.type !== 'payment' || event.currency !== 'GTQ' ||
      typeof event.amount_in_cents !== 'number' || !Number.isSafeInteger(event.amount_in_cents) || event.amount_in_cents < 500)
    throw new RecurrenteLiveError('Unexpected payment payload.', 422);
  if (eventType === 'intent.succeeded' && event.status !== 'succeeded')
    throw new RecurrenteLiveError('Payment is not successful.', 422);
  if (eventType === 'intent.failed' && event.status !== 'failed')
    throw new RecurrenteLiveError('Payment is not failed.', 422);
  return { eventType, intentId: event.id, checkoutId: checkout.id, amountCents: event.amount_in_cents, currency: 'GTQ' };
}
