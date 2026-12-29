import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeReviewRecord, makeReviewToken, makeReviewUrl, matchesReviewRecord, readReviewNotes, readReviewToken, writeReviewNotes } from './payment-review';

const row = { route_origin: 'San Pedro La Laguna', route_destination: 'Guatemala City', travel_date: '2099-01-01', travel_time: '09:30', passengers: 1, pickup_location: 'School', type: 'shared', price: 300 };
const quote = { base: 300, fee: 36, total: 336 };
const id = '12345678-1234-4321-9876-123456789abc';
const checkout = 'https://app.recurrente.com/s/nomada-fantasma/shuttle-booking';

describe('private payment review', () => {
  beforeEach(() => vi.stubEnv('PAYMENT_REVIEW_SECRET', 'ab'.repeat(32)));
  afterEach(() => vi.unstubAllEnvs());
  it('stores and recovers a signed, time-limited capability', () => {
    const record = makeReviewRecord(row, checkout, quote, { pickupTime: '09:00', connection: 'Antigua 15:00' })!;
    expect(record).not.toBeNull();
    expect(readReviewNotes(writeReviewNotes('staff notes', record))).toEqual(record);
    const url = makeReviewUrl(id, record, 'en')!;
    expect(url).toMatch(/^https:\/\/nomadafantasma\.com\/payment\/en#/);
    expect(url).not.toContain('recurrente.com');
    const token = url.split('#')[1];
    const payload = readReviewToken(token)!;
    expect(payload.id).toBe(id);
    expect(matchesReviewRecord(payload, record, row, 336)).toBe(true);
    expect(makeReviewToken(id, record)).toBe(token);
    expect(readReviewToken(token, record.expiresAt)).toBeNull();
    const [body, sig] = token.split('.');
    expect(readReviewToken(body + '.' + (sig[0] === 'A' ? 'B' : 'A') + sig.slice(1))).toBeNull();
    expect(matchesReviewRecord(payload, record, { ...row, travel_time: '12:00' }, 336)).toBe(false);
    expect(matchesReviewRecord(payload, record, { ...row, price: 400 }, 336)).toBe(false);
    expect(matchesReviewRecord(payload, record, row, 330)).toBe(false);
    expect(matchesReviewRecord(payload, { ...record, connection: 'Changed' }, row, 336)).toBe(false);
  });
  it('stores and reads a signed final-price review without changing old links', () => {
    const final = {base: 400, fee: 0, total: 400};
    const record = makeReviewRecord(row, checkout, final)!;
    expect(readReviewNotes(writeReviewNotes('[[meta:shuttle_price_policy=final_v1]]',record))).toEqual(record);
    const payload = readReviewToken(makeReviewToken(id, record))!;
    expect(matchesReviewRecord(payload, record, row, 400)).toBe(true);
    expect(matchesReviewRecord(payload, record, row, 448)).toBe(false);
  });
  it('rejects external destinations and incorrect totals', () => {
    expect(makeReviewRecord(row, 'https://example.com/pay', quote)).toBeNull();
    expect(makeReviewRecord(row, checkout, { ...quote, total: 335 })).toBeNull();
  });
  it('never issues a production checkout capability from a Vercel preview', () => {
    const record = makeReviewRecord(row, checkout, quote)!;
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(makeReviewUrl(id, record, 'en')).toBeNull();
  });
  it('fails closed without a dedicated signing key', () => {
    const record = makeReviewRecord(row, checkout, quote)!;
    vi.stubEnv('PAYMENT_REVIEW_SECRET', '');
    expect(makeReviewToken(id, record)).toBeNull();
  });
});
