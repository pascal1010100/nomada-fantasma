// Retry only an explicit provider rejection, not ambiguous network or delivery failures.
export function isExplicitRateLimitRejection(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const value = error as { name?: string; statusCode?: number };
  return value.name === 'rate_limit_exceeded' ||
    (value.statusCode === 429 && !value.name);
}

export const ADMIN_NOTIFICATION_RETRY_LIMIT = 3;
const RETRY_DELAY_MS = 5 * 60 * 1000;

export function shouldRetryAdminNotification(input: {
  recipientType: string;
  template: string;
  success: boolean;
  retryable?: boolean;
  attempts: number;
  maxAttempts: number;
}): boolean {
  return input.recipientType === 'admin' &&
    input.template === 'booking_received_ops' &&
    input.success === false &&
    input.retryable === true &&
    input.attempts < Math.min(input.maxAttempts, ADMIN_NOTIFICATION_RETRY_LIMIT);
}

export function nextNotificationRetryAt(now = new Date()): string {
  return new Date(now.getTime() + RETRY_DELAY_MS).toISOString();
}
