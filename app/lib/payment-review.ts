import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { getRecurrenteQuote, normalizeRecurrentePaymentUrl, validateStoredRecurrenteQuote } from './recurrente-payment';

const META = /^\[\[meta:payment_review=([A-Za-z0-9_-]+)\]\]$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TTL_MS = 72 * 60 * 60 * 1000;
const BASE = 'https://nomadafantasma.com';
type Quote = NonNullable<ReturnType<typeof getRecurrenteQuote>>;
type ShuttleSnapshot = {
  route_origin: string;
  route_destination: string;
  travel_date: string;
  travel_time: string;
  passengers: number;
  pickup_location: string;
  type: string | null;
  price: number | null;
};

export type ReviewRecord = {
  v: 1;
  nonce: string;
  expiresAt: number;
  checkoutUrl: string;
  quote: Quote;
  snapshot: string;
  pickupTime?: string;
  connection?: string;
  dropoff?: string;
};

type TokenPayload = { v: 1; id: string; exp: number; record: string };

function secret(): Buffer | null {
  const raw = process.env.PAYMENT_REVIEW_SECRET;
  return raw && /^[a-f0-9]{64}$/i.test(raw) ? Buffer.from(raw, 'hex') : null;
}

export function paymentReviewConfigured(): boolean {
  return Boolean(secret());
}

function digest(value: string): string {
  return createHash('sha256').update(value).digest('base64url');
}

export function shuttleSnapshot(row: ShuttleSnapshot): string {
  return digest(JSON.stringify([row.route_origin, row.route_destination, row.travel_date, row.travel_time, row.passengers, row.pickup_location, row.type, row.price]));
}

function cleanText(value: unknown, max = 160): string | undefined {
  if (typeof value !== 'string') return undefined;
  const clean = value.trim().replace(/\s+/g, ' ');
  return clean && clean.length <= max ? clean : undefined;
}

export function makeReviewRecord(
  row: ShuttleSnapshot,
  checkoutUrl: string,
  quote: Quote,
  details: { pickupTime?: unknown; connection?: unknown; dropoff?: unknown } = {},
  now = Date.now(),
): ReviewRecord | null {
  const normalized = normalizeRecurrentePaymentUrl(checkoutUrl);
  const validQuote = validateStoredRecurrenteQuote(quote);
  const serviceEnd = Date.parse(row.travel_date + 'T23:59:59-06:00');
  if (!normalized || !validQuote || validQuote.total !== quote.total || validQuote.fee !== quote.fee || !Number.isFinite(serviceEnd) || serviceEnd <= now) return null;
  const pickupTime = typeof details.pickupTime === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(details.pickupTime) ? details.pickupTime : undefined;
  return {
    v: 1,
    nonce: randomBytes(24).toString('base64url'),
    expiresAt: Math.min(now + TTL_MS, serviceEnd),
    checkoutUrl: normalized,
    quote: validQuote,
    snapshot: shuttleSnapshot(row),
    ...(pickupTime ? { pickupTime } : {}),
    ...(cleanText(details.connection) ? { connection: cleanText(details.connection) } : {}),
    ...(cleanText(details.dropoff) ? { dropoff: cleanText(details.dropoff) } : {}),
  };
}

export function writeReviewNotes(notes: string | null | undefined, record: ReviewRecord): string {
  const lines = (notes ?? '').split('\n').filter(line => line.trim() && !META.test(line.trim()));
  lines.push('[[meta:payment_review=' + Buffer.from(JSON.stringify(record)).toString('base64url') + ']]');
  return lines.join('\n');
}

export function readReviewNotes(notes: string | null | undefined): ReviewRecord | null {
  const lines = (notes ?? '').split('\n').filter(line => META.test(line.trim()));
  const match = lines.at(-1)?.trim().match(META);
  if (!match || match[1].length > 4000) return null;
  try {
    const rec = JSON.parse(Buffer.from(match[1], 'base64url').toString()) as ReviewRecord;
    if (!rec || rec.v !== 1 || typeof rec.nonce !== 'string' || !/^[A-Za-z0-9_-]{32}$/.test(rec.nonce)
      || !Number.isSafeInteger(rec.expiresAt) || typeof rec.snapshot !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(rec.snapshot)
      || !normalizeRecurrentePaymentUrl(rec.checkoutUrl)) return null;
    const quote = validateStoredRecurrenteQuote(rec.quote);
    if (!quote || rec.quote.fee !== quote.fee || rec.quote.total !== quote.total) return null;
    if (rec.pickupTime !== undefined && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(rec.pickupTime)) return null;
    if (rec.connection !== undefined && cleanText(rec.connection) !== rec.connection) return null;
    if (rec.dropoff !== undefined && cleanText(rec.dropoff) !== rec.dropoff) return null;
    return rec;
  } catch {
    return null;
  }
}

function sign(encoded: string, key: Buffer): string {
  return createHmac('sha256', key).update('nf-payment-review-v1:' + encoded).digest('base64url');
}

export function makeReviewToken(id: string, record: ReviewRecord): string | null {
  const key = secret();
  if (!key || !UUID.test(id)) return null;
  const payload: TokenPayload = { v: 1, id, exp: record.expiresAt, record: digest(JSON.stringify(record)) };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return encoded + '.' + sign(encoded, key);
}

export function readReviewToken(token: unknown, now = Date.now()): TokenPayload | null {
  const key = secret();
  if (!key || typeof token !== 'string' || token.length > 540 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const [encoded, signature] = token.split('.');
  const expected = Buffer.from(sign(encoded, key), 'base64url');
  const actual = Buffer.from(signature, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString()) as TokenPayload;
    if (payload.v !== 1 || !UUID.test(payload.id) || !Number.isSafeInteger(payload.exp)
      || payload.exp <= now || !/^[A-Za-z0-9_-]{43}$/.test(payload.record)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function matchesReviewRecord(payload: TokenPayload, record: ReviewRecord, row: ShuttleSnapshot, amount: number | null, now = Date.now()): boolean {
  return payload.exp === record.expiresAt && record.expiresAt > now
    && payload.record === digest(JSON.stringify(record))
    && record.snapshot === shuttleSnapshot(row)
    && amount === record.quote.total;
}

export function makeReviewUrl(id: string, record: ReviewRecord, locale: string): string | null {
  // A preview must not issue a production URL signed with its separate key.
  if (process.env.VERCEL_ENV === 'preview') return null;
  const token = makeReviewToken(id, record);
  return token ? BASE + '/payment/' + (locale.startsWith('en') ? 'en' : 'es') + '#' + token : null;
}
