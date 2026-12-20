import { createHash, randomUUID } from 'node:crypto';

export type EmailDeliveryMode = 'live' | 'simulated' | 'disabled';

export type EmailProvider = 'resend' | 'plunk';

type EmailEnvironment = {
    VERCEL_ENV?: string;
    NODE_ENV?: string;
    EMAIL_PROVIDER?: string;
    RESEND_API_KEY?: string;
    PLUNK_SECRET_KEY?: string;
    PLUNK_FROM?: string;
    PLUNK_FROM_EMAIL?: string;
};

export function getEmailProvider(env: EmailEnvironment): EmailProvider | null {
    const configuredProvider = env.EMAIL_PROVIDER?.trim().toLowerCase();
    // Preserve the deployed legacy configuration (Plunk key in production only).
    // An explicit provider always wins. Never fail over between providers.
    const provider = configuredProvider || (env.VERCEL_ENV === 'production' && env.PLUNK_SECRET_KEY?.trim() ? 'plunk' : 'resend');
    return provider === 'resend' || provider === 'plunk' ? provider : null;
}

export function getPlunkFrom(env: EmailEnvironment): string {
    const configuredFrom = env.PLUNK_FROM?.trim() || env.PLUNK_FROM_EMAIL?.trim();
    if (configuredFrom) return configuredFrom;
    // Only the legacy production configuration used this already-deployed default.
    return !env.EMAIL_PROVIDER?.trim() && env.VERCEL_ENV === 'production' && env.PLUNK_SECRET_KEY?.trim()
        ? 'reservas@nomadafantasma.com'
        : '';
}

export function getEmailDeliveryMode(env: EmailEnvironment): EmailDeliveryMode {
    // Remote previews must never deliver real booking mail, even if they inherit production credentials.
    if (env.VERCEL_ENV && env.VERCEL_ENV !== 'production') return 'disabled';
    const provider = getEmailProvider(env);
    if (!provider) return 'disabled';
    if (provider === 'plunk') {
        // Production-only, including backwards-compatible legacy configuration.
        if (env.VERCEL_ENV !== 'production') return 'disabled';
        const key = env.PLUNK_SECRET_KEY?.trim();
        const from = getPlunkFrom(env);
        return key?.startsWith('sk_') && key.length > 3 &&
            from && /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(from) ? 'live' : 'disabled';
    }
    if (env.RESEND_API_KEY?.trim() === 'disabled-preview-not-a-real-key') return 'disabled';
    if (env.RESEND_API_KEY?.trim()) return 'live';
    if (env.VERCEL_ENV === 'production' || env.NODE_ENV === 'production') return 'disabled';
    return 'simulated';
}

export function getUnavailableEmailResult(mode: EmailDeliveryMode): { success: boolean; id?: string; error?: Error } {
    if (mode === 'simulated') return { success: true, id: `simulated_${randomUUID()}` };
    return { success: false, error: new Error('Email delivery is disabled or the selected provider is not configured.') };
}

// Both providers deduplicate identical logical requests for 24 hours. Never include recipient PII in the key.
export function emailIdempotencyOptions(event: string, bookingId: string | undefined, recipient: string): { idempotencyKey: string } | undefined {
    if (!bookingId) return undefined;
    const key = createHash('sha256').update(JSON.stringify([event, bookingId, recipient.trim().toLowerCase()])).digest('hex');
    return { idempotencyKey: `nf-${key}` };
}
