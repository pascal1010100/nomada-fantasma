import { describe, expect, it } from 'vitest';
import { getReservationExpectedTotal, getShuttleExpectedTotal, hasVerifiedPayment } from './booking-payment';

describe('hasVerifiedPayment', () => {
  const paid = { payment_status: 'paid', payment_amount: 400, payment_method: 'cash', payment_location: 'mandalas_pueblo', payment_confirmed_at: '2099-05-01T00:00:00Z' };
  it('accepts verified full payment at either reception or by transfer', () => {
    expect(hasVerifiedPayment(paid, 400)).toBe(true);
    expect(hasVerifiedPayment({ ...paid, payment_location: 'mandalas_hideout' }, 400)).toBe(true);
    expect(hasVerifiedPayment({ ...paid, payment_method: 'bank_transfer', payment_location: null }, 400)).toBe(true);
  });
  it('rejects unknown totals, missing evidence, partial and zero payment', () => {
    expect(hasVerifiedPayment({ ...paid, payment_status: 'payment_requested' }, 400)).toBe(false);
    expect(hasVerifiedPayment({ ...paid, payment_confirmed_at: null }, 400)).toBe(false);
    expect(hasVerifiedPayment({ ...paid, payment_confirmed_at: 'invalid' }, 400)).toBe(false);
    expect(hasVerifiedPayment(paid, 401)).toBe(false);
    expect(hasVerifiedPayment(paid, null)).toBe(false);
    expect(hasVerifiedPayment({ ...paid, payment_amount: 0 }, 400)).toBe(false);
    expect(hasVerifiedPayment({ ...paid, payment_method: null }, 400)).toBe(false);
    expect(hasVerifiedPayment({ ...paid, payment_location: null }, 400)).toBe(false);
  });
});

describe('expected total', () => {
  it('prefers the authoritative catalog total over a manual quote', () => {
    expect(getReservationExpectedTotal({ total_price: 700, quoted_total: 1 })).toBe(700);
    expect(getShuttleExpectedTotal({ price: 425, passengers: 2, type: 'shared', quoted_total: 1 })).toBe(850);
  });
  it('uses a manual quote as the total for unpriced requests, never per passenger', () => {
    expect(getReservationExpectedTotal({ total_price: null, quoted_total: 450 })).toBe(450);
    expect(getShuttleExpectedTotal({ price: null, passengers: 4, type: 'shared', quoted_total: 450 })).toBe(450);
    expect(getShuttleExpectedTotal({ price: null, passengers: 4, type: 'private' })).toBe(null);
  });
});
