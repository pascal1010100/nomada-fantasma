import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeReviewRecord, makeReviewToken, writeReviewNotes } from '@/app/lib/payment-review';

const mocks = vi.hoisted(() => ({ from: vi.fn(), select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn() }));
vi.mock('@/app/lib/supabase/server', () => ({ supabaseAdmin: { from: mocks.from } }));
const { POST } = await import('./route');

const checkout = 'https://app.recurrente.com/s/nomada-fantasma/shuttle-booking';
const row = { id: '12345678-1234-4321-9876-123456789abc', route_origin: 'San Pedro La Laguna', route_destination: 'Guatemala City', travel_date: '2099-01-01', travel_time: '09:30', passengers: 1, pickup_location: 'School', type: 'shared', price: 300, status: 'processing', payment_status: 'payment_requested', payment_amount: 336, customer_email: 'private@example.com' };
let token: string;
let notes: string;
function request(action = 'review', capability = token) {
  return new Request('http://localhost/api/payment-review', { method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({action, token: capability}) });
}
describe('public payment review API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('PAYMENT_REVIEW_SECRET', 'ab'.repeat(32));
    const record = makeReviewRecord(row, checkout, {base: 300, fee: 36, total: 336})!;
    token = makeReviewToken(row.id, record)!;
    notes = writeReviewNotes(null, record);
    mocks.from.mockReturnValue({select: mocks.select});
    mocks.select.mockReturnValue({eq: mocks.eq});
    mocks.eq.mockReturnValue({maybeSingle: mocks.maybeSingle});
    mocks.maybeSingle.mockResolvedValue({data: {...row, admin_notes: notes}, error: null});
  });
  afterEach(() => vi.unstubAllEnvs());
  it('does not query privileged data with invalid signatures', async () => {
    expect((await POST(request('review', 'invalid'))).status).toBe(404);
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it('returns only the travel summary until checkout is requested', async () => {
    const response = await POST(request());
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.booking.quote.total).toBe(336);
    expect(JSON.stringify(body)).not.toContain('private@example.com');
    expect(JSON.stringify(body)).not.toContain(checkout);
    expect((await (await POST(request('checkout'))).json()).checkoutUrl).toBe(checkout);
  });
  it('blocks completed, cancelled or changed bookings', async () => {
    for (const change of [{payment_status: 'paid'}, {status: 'cancelled'}, {payment_amount: 330}, {travel_time: '10:00'}]) {
      mocks.maybeSingle.mockResolvedValue({data: {...row, ...change, admin_notes: notes}, error: null});
      expect((await POST(request('checkout'))).status).toBe(404);
    }
  });
});
