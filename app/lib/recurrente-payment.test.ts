import { describe, expect, it, vi } from 'vitest';
import { canRequestRecurrentePayment, getRecurrenteQuote, getFinalRecurrenteQuote, isApprovedShuttleFinalPrice, getShuttlePaymentQuote, validateStoredRecurrenteQuote, normalizeRecurrentePaymentUrl } from './recurrente-payment';

describe('Recurrente manual payment safeguards', () => {
  it('calculates the agreed fee in cents', () => {
    expect(getRecurrenteQuote(300)).toEqual({ base: 300, fee: 36, total: 336 });
    expect(getRecurrenteQuote(99.99)).toEqual({ base: 99.99, fee: 12, total: 111.99 });
    expect(getRecurrenteQuote(null)).toBeNull();
    expect(getRecurrenteQuote(0)).toBeNull();
    expect(getRecurrenteQuote(Infinity)).toBeNull();
  });
  it('charges a final-price shuttle exactly as displayed, while preserving older quotes', () => {
    const notes = '[[meta:shuttle_price_policy=final_v1]]';
    expect(getShuttlePaymentQuote(400, notes)).toEqual({base: 400, fee: 0, total: 400});
    expect(getShuttlePaymentQuote(99.99, notes)).toEqual({base: 99.99, fee: 0, total: 99.99});
    expect(getShuttlePaymentQuote(400, null)).toEqual({base: 400, fee: 48, total: 448});
    expect(getShuttlePaymentQuote(undefined, notes)).toBeNull();
    expect(getFinalRecurrenteQuote(Infinity)).toBeNull();
    expect(validateStoredRecurrenteQuote({base: 850, fee: 102, total: 952})).not.toBeNull();
    expect(validateStoredRecurrenteQuote({base: 400, fee: 0, total: 400})).not.toBeNull();
    expect(validateStoredRecurrenteQuote({base: 400, fee: 0, total: 448})).toBeNull();
  });
  it('activates only exact reconciled route prices configured by the server', () => {
    vi.stubEnv('SHUTTLE_FINAL_PRICE_CATALOG', '{"new-route":435}');
    try {
      expect(isApprovedShuttleFinalPrice('new-route', 435)).toBe(true);
      expect(isApprovedShuttleFinalPrice('new-route', 400)).toBe(false);
      expect(isApprovedShuttleFinalPrice('other-route', 435)).toBe(false);
      vi.stubEnv('SHUTTLE_FINAL_PRICE_CATALOG', 'invalid-json');
      expect(isApprovedShuttleFinalPrice('new-route', 435)).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });
  it('allows only approved merchant payment links', () => {
    expect(normalizeRecurrentePaymentUrl('https://app.recurrente.com/s/nomada-fantasma/shuttle-123')).toBe('https://app.recurrente.com/s/nomada-fantasma/shuttle-123');
    expect(normalizeRecurrentePaymentUrl('https://app.recurrente.com/s/guateraw-travel/o/shuttle-123')).not.toBeNull();
    for (const url of [
      'https://recurrente.com.evil.example/s/nomada-fantasma/shuttle',
      'https://app.recurrente.com/s/other-merchant/shuttle',
      'https://app.recurrente.com/s/nomada-fantasma/prueba-de-integracion-no-pagar',
      'http://app.recurrente.com/s/nomada-fantasma/shuttle',
      'https://app.recurrente.com/s/nomada-fantasma/shuttle?redirect=evil',
      'https://app.recurrente.com/s/nomada-fantasma',
    ]) expect(normalizeRecurrentePaymentUrl(url)).toBeNull();
  });
  it('does not offer a new payment request for an already requested or settled booking', () => {
    expect(canRequestRecurrentePayment('unpaid')).toBe(true);
    expect(canRequestRecurrentePayment('failed')).toBe(true);
    for (const status of ['payment_requested', 'proof_received', 'paid', 'refunded']) expect(canRequestRecurrentePayment(status)).toBe(false);
  });
});
