import { describe, expect, it } from 'vitest';
import { canRequestRecurrentePayment, getRecurrenteQuote, normalizeRecurrentePaymentUrl } from './recurrente-payment';

describe('Recurrente manual payment safeguards', () => {
  it('calculates the agreed fee in cents', () => {
    expect(getRecurrenteQuote(300)).toEqual({ base: 300, fee: 36, total: 336 });
    expect(getRecurrenteQuote(99.99)).toEqual({ base: 99.99, fee: 12, total: 111.99 });
    expect(getRecurrenteQuote(null)).toBeNull();
    expect(getRecurrenteQuote(0)).toBeNull();
    expect(getRecurrenteQuote(Infinity)).toBeNull();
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
