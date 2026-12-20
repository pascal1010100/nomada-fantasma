import type { ReactElement } from 'react';
import { render } from '@react-email/render';
import { Resend } from 'resend';
import { getEmailDeliveryMode, getEmailProvider, getPlunkFrom } from './email-delivery';

type EmailMessage = {
    from: string;
    to: string[];
    replyTo?: string;
    subject: string;
    react: ReactElement;
};

type SendOptions = { idempotencyKey: string };

type TransportResult = {
    data: { id: string } | null;
    error: unknown | null;
};

type EmailTransport = {
    emails: {
        send(message: EmailMessage, options?: SendOptions): Promise<TransportResult>;
    };
};

const PLUNK_ENDPOINT = 'https://next-api.useplunk.com/v1/send';
const PLUNK_TIMEOUT_MS = 10000;

function plunkFailure(name: string, message: string, statusCode?: number): TransportResult {
    // Do not include API keys, reservation content or recipient information in logs.
    return { data: null, error: { name, message, ...(statusCode === undefined ? {} : { statusCode }) } };
}

export function createPlunkTransport(secretKey: string): EmailTransport {
    return {
        emails: {
            async send(message, options) {
                // Every existing booking notification has exactly one recipient.
                if (message.to.length !== 1 || !message.to[0]) {
                    return plunkFailure('plunk_invalid_recipient_count', 'Plunk booking notifications require exactly one recipient.');
                }

                try {
                    const body = await render(message.react);
                    const response = await fetch(PLUNK_ENDPOINT, {
                        method: 'POST',
                        headers: {
                            Authorization: `Bearer ${secretKey}`,
                            'Content-Type': 'application/json',
                            ...(options ? { 'Idempotency-Key': options.idempotencyKey } : {}),
                        },
                        body: JSON.stringify({
                            from: message.from,
                            to: message.to[0],
                            subject: message.subject,
                            body,
                            ...(message.replyTo ? { reply: message.replyTo } : {}),
                        }),
                        signal: AbortSignal.timeout(PLUNK_TIMEOUT_MS),
                        redirect: 'error',
                    });

                    // Until live verification, do not retry Plunk rejections automatically.
                    // In particular a 409 means the key was already used, not a confirmed new send.
                    if (!response.ok) {
                        return plunkFailure('plunk_http_rejection', 'Plunk did not accept the email request.', response.status);
                    }

                    const result: unknown = await response.json();
                    const payload = result as {
                        success?: unknown;
                        data?: { emails?: Array<{ email?: unknown; status?: unknown; contact?: { email?: unknown } }> };
                    } | null;
                    const entries = payload?.data?.emails;
                    const entry = Array.isArray(entries) && entries.length === 1 ? entries[0] : undefined;
                    if (payload?.success !== true || entry?.status !== 'queued' ||
                        typeof entry.email !== 'string' || !entry.email.trim() ||
                        typeof entry.contact?.email !== 'string' ||
                        entry.contact.email.trim().toLowerCase() !== message.to[0].trim().toLowerCase()) {
                        return plunkFailure('plunk_unverified_response', 'Plunk returned no verified queued message ID.');
                    }

                    return { data: { id: entry.email }, error: null };
                } catch {
                    // The provider may have accepted the message before the connection failed.
                    return plunkFailure('plunk_ambiguous_failure', 'Plunk delivery could not be verified.');
                }
            },
        },
    };
}

export function createEmailTransport(env: NodeJS.ProcessEnv): EmailTransport | null {
    if (getEmailDeliveryMode(env) !== 'live') return null;
    if (getEmailProvider(env) === 'plunk') {
        return createPlunkTransport(env.PLUNK_SECRET_KEY!.trim());
    }
    const resend = new Resend(env.RESEND_API_KEY!.trim());
    return { emails: { send: (message, options) => resend.emails.send(message, options) } };
}

export function getEmailFrom(env: NodeJS.ProcessEnv): string {
    return getEmailProvider(env) === 'plunk'
        ? getPlunkFrom(env)
        : (env.RESEND_FROM || env.FROM_EMAIL || 'onboarding@resend.dev').trim();
}
