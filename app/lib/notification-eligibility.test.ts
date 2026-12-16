import { describe, expect, it } from 'vitest';
import { notificationBlockReason } from './notification-eligibility';

describe('booking notification eligibility', () => {
    const now = new Date('2026-12-17T04:00:00Z'); // 16 Dec, 10 PM in Guatemala
    const eligible = { status: 'pending', serviceDate: '2026-12-16', recipientType: 'customer', recipientEmail: 'e2e@example.com', customerEmail: 'E2E@example.com' };
    it('accepts current and future bookings in Guatemala time', () => {
        expect(notificationBlockReason(eligible, now)).toBeNull();
        expect(notificationBlockReason({ ...eligible, status: 'processing', serviceDate: '2026-12-17' }, now)).toBeNull();
    });
    it('blocks old, undated, cancelled and already confirmed bookings', () => {
        expect(notificationBlockReason({ ...eligible, serviceDate: '2026-12-15' }, now)).toBeTruthy();
        expect(notificationBlockReason({ ...eligible, serviceDate: null }, now)).toBeTruthy();
        for (const status of ['cancelled', 'confirmed', 'completed']) {
            expect(notificationBlockReason({ ...eligible, status }, now)).toBeTruthy();
        }
    });
    it('blocks stale customer addresses but allows operations recipients', () => {
        expect(notificationBlockReason({ ...eligible, recipientEmail: 'old@example.com' }, now)).toBeTruthy();
        expect(notificationBlockReason({ ...eligible, recipientType: 'admin', recipientEmail: 'ops@example.com' }, now)).toBeNull();
    });
});
