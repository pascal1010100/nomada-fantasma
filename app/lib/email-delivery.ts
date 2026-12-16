import { createHash, randomUUID } from 'node:crypto';

export type EmailDeliveryMode = 'live' | 'simulated' | 'disabled';

export function getEmailDeliveryMode(env: { VERCEL_ENV?: string; NODE_ENV?: string; RESEND_API_KEY?: string }): EmailDeliveryMode {
    // Remote previews must never deliver real booking mail, even if they inherit production credentials.
    if (env.VERCEL_ENV && env.VERCEL_ENV !== 'production') return 'disabled';
    if (env.RESEND_API_KEY?.trim() === 'disabled-preview-not-a-real-key') return 'disabled';
    if (env.RESEND_API_KEY?.trim()) return 'live';
    if (env.VERCEL_ENV === 'production' || env.NODE_ENV === 'production') return 'disabled';
    return 'simulated';
}

export function getUnavailableEmailResult(mode: EmailDeliveryMode): { success: boolean; id?: string; error?: Error } {
    if (mode === 'simulated') return { success: true, id: `simulated_${randomUUID()}` };
    return { success: false, error: new Error('Email delivery is disabled or RESEND_API_KEY is missing.') };
}

// Resend deduplicates identical logical requests for 24 hours. Never include recipient PII in the key.
export function emailIdempotencyOptions(event: string, bookingId: string | undefined, recipient: string): { idempotencyKey: string } | undefined {
    if (!bookingId) return undefined;
    const key = createHash('sha256').update(JSON.stringify([event, bookingId, recipient.trim().toLowerCase()])).digest('hex');
    return { idempotencyKey: `nf-${key}` };
}
