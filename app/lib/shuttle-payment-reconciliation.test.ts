import { describe, expect, it } from 'vitest';
import { getExpectedShuttleReceiptAmount, normalizeGuateRawReceiptReference } from './shuttle-payment-reconciliation';

const frozen = { status: 'processing', paymentStatus: 'unpaid', paymentMethod: null, paymentAmount: null, totalPrice: 850, adminNotes: null };
describe('manual shuttle reconciliation', () => {
    it('preserves historical quote and applies no extra fee to final-price snapshots', () => {
        expect(getExpectedShuttleReceiptAmount(frozen)).toBe(952);
        expect(getExpectedShuttleReceiptAmount({ ...frozen, totalPrice: 1090, adminNotes: '[[meta:shuttle_price_policy=final_v1]]' })).toBe(1090);
    });
    it('honors the stored card request and rejects missing or inactive payment states', () => {
        expect(getExpectedShuttleReceiptAmount({ ...frozen, paymentStatus: 'payment_requested', paymentAmount: 952, paymentMethod: 'card', totalPrice: 1090 })).toBe(952);
        expect(getExpectedShuttleReceiptAmount({ ...frozen, paymentStatus: 'payment_requested', paymentAmount: 952, paymentMethod: null })).toBeNull();
        expect(getExpectedShuttleReceiptAmount({ ...frozen, totalPrice: null })).toBeNull();
        for (const status of ['confirmed', 'cancelled', 'completed']) expect(getExpectedShuttleReceiptAmount({ ...frozen, status })).toBeNull();
        for (const paymentStatus of ['paid', 'refunded']) expect(getExpectedShuttleReceiptAmount({ ...frozen, paymentStatus })).toBeNull();
    });
    it('normalizes receipt references without allowing control characters or arbitrary notes', () => {
        expect(normalizeGuateRawReceiptReference(' #QA-RCPT-01 ')).toBe('QA-RCPT-01');
        expect(normalizeGuateRawReceiptReference('a-b_2')).toBe('A-B_2');
        expect(normalizeGuateRawReceiptReference('QA\nRCPT')).toBeNull();
        expect(normalizeGuateRawReceiptReference('https://example.com/pago')).toBeNull();
    });
});
