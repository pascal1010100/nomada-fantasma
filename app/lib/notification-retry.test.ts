import { describe, expect, it } from 'vitest';
import { isExplicitRateLimitRejection, shouldRetryAdminNotification, nextNotificationRetryAt } from './notification-retry';

describe('admin notification retry safety', () => {
  it('recognizes explicit provider throttling only, not ambiguous or permanent failures', () => {
    expect(isExplicitRateLimitRejection({ name: 'rate_limit_exceeded', statusCode: 429 })).toBe(true);
    expect(isExplicitRateLimitRejection({ statusCode: 429 })).toBe(true);
    expect(isExplicitRateLimitRejection({ statusCode: 429, name: 'daily_quota_exceeded' })).toBe(false);
    expect(isExplicitRateLimitRejection({ statusCode: 500 })).toBe(false);
    expect(isExplicitRateLimitRejection(new Error('rate limit timeout'))).toBe(false);
  });

  it('retries initial admin email only if explicitly rejected and within the retry budget', () => {
    const base = { recipientType: 'admin', template: 'booking_received_ops', success: false, retryable: true, attempts: 1, maxAttempts: 5 };
    expect(shouldRetryAdminNotification(base)).toBe(true);
    expect(shouldRetryAdminNotification({ ...base, attempts: 2 })).toBe(true);
    expect(shouldRetryAdminNotification({ ...base, attempts: 3 })).toBe(false);
    expect(shouldRetryAdminNotification({ ...base, maxAttempts: 1 })).toBe(false);
    expect(shouldRetryAdminNotification({ ...base, retryable: undefined })).toBe(false);
    expect(shouldRetryAdminNotification({ ...base, success: true })).toBe(false);
    expect(shouldRetryAdminNotification({ ...base, recipientType: 'customer' })).toBe(false);
    expect(shouldRetryAdminNotification({ ...base, recipientType: 'agency' })).toBe(false);
    expect(shouldRetryAdminNotification({ ...base, template: 'booking_confirmed' })).toBe(false);
    expect(nextNotificationRetryAt(new Date('2026-12-18T15:00:00Z'))).toBe('2026-12-18T15:05:00.000Z');
  });
});
