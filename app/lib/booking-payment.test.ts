import { describe, expect, it } from 'vitest';
import { hasVerifiedPayment } from './booking-payment';

describe('hasVerifiedPayment', () => {
  const paid = { payment_status: 'paid', payment_amount: 400, payment_confirmed_at: '2099-05-01T00:00:00Z' };
  it('accepts a verified full payment', () => {
    expect(hasVerifiedPayment(paid, 400)).toBe(true);
    expect(hasVerifiedPayment(paid, null)).toBe(true);
  });
  it('rejects payment instructions, missing evidence, partial and zero payment', () => {
    expect(hasVerifiedPayment({ ...paid, payment_status: 'payment_requested' }, 400)).toBe(false);
    expect(hasVerifiedPayment({ ...paid, payment_confirmed_at: null }, 400)).toBe(false);
    expect(hasVerifiedPayment({ ...paid, payment_confirmed_at: 'invalid' }, 400)).toBe(false);
    expect(hasVerifiedPayment(paid, 401)).toBe(false);
    expect(hasVerifiedPayment({ ...paid, payment_amount: 0 }, null)).toBe(false);
  });
});
