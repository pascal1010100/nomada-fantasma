import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { emailIdempotencyOptions, getEmailDeliveryMode, getEmailProvider, getPlunkFrom, getUnavailableEmailResult } from './email-delivery';

const mocks = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock('resend', () => ({ Resend: class { emails = { send: mocks.send }; } }));

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
    vi.clearAllMocks();
});

describe('email delivery safety', () => {
    it('simulates only missing-key local development; disables missing-key production and all previews', () => {
        expect(getEmailDeliveryMode({ NODE_ENV: 'development' })).toBe('simulated');
        expect(getEmailDeliveryMode({ NODE_ENV: 'production' })).toBe('disabled');
        expect(getEmailDeliveryMode({ VERCEL_ENV: 'production' })).toBe('disabled');
        expect(getEmailDeliveryMode({ VERCEL_ENV: 'preview', RESEND_API_KEY: 'fake-key' })).toBe('disabled');
        expect(getEmailDeliveryMode({ NODE_ENV: 'production', RESEND_API_KEY: 'disabled-preview-not-a-real-key' })).toBe('disabled');
        expect(getEmailDeliveryMode({ VERCEL_ENV: 'production', RESEND_API_KEY: 'fake-key' })).toBe('live');
        expect(getUnavailableEmailResult('disabled').success).toBe(false);
        expect(getUnavailableEmailResult('simulated').id).toMatch(/^simulated_/);
    });

    it('requires explicit Plunk production config and never silently falls back to Resend', () => {
        const valid = { EMAIL_PROVIDER: 'plunk', PLUNK_SECRET_KEY: 'sk_test', PLUNK_FROM: 'reservas@nomadafantasma.com', RESEND_API_KEY: 'fake-key' };
        expect(getEmailDeliveryMode({ ...valid, VERCEL_ENV: 'production' })).toBe('live');
        expect(getEmailDeliveryMode({ ...valid, VERCEL_ENV: 'preview' })).toBe('disabled');
        expect(getEmailDeliveryMode({ ...valid, NODE_ENV: 'development' })).toBe('disabled');
        expect(getEmailDeliveryMode({ ...valid, VERCEL_ENV: 'production', PLUNK_SECRET_KEY: 'pk_test' })).toBe('disabled');
        expect(getEmailDeliveryMode({ ...valid, VERCEL_ENV: 'production', PLUNK_FROM: '' })).toBe('disabled');
        expect(getEmailDeliveryMode({ ...valid, VERCEL_ENV: 'production', PLUNK_FROM: 'Invalid address' })).toBe('disabled');
        expect(getEmailDeliveryMode({ ...valid, VERCEL_ENV: 'production', EMAIL_PROVIDER: 'unknown' })).toBe('disabled');
    });

    it('preserves deployed production Plunk configuration without sending from preview', () => {
        const legacy = { VERCEL_ENV: 'production', PLUNK_SECRET_KEY: 'sk_test', RESEND_API_KEY: 'fake-key' };
        expect(getEmailProvider(legacy)).toBe('plunk');
        expect(getPlunkFrom(legacy)).toBe('reservas@nomadafantasma.com');
        expect(getEmailDeliveryMode(legacy)).toBe('live');
        expect(getPlunkFrom({ ...legacy, PLUNK_FROM_EMAIL: 'hola@nomadafantasma.com' })).toBe('hola@nomadafantasma.com');
        expect(getPlunkFrom({ ...legacy, PLUNK_FROM: 'new@example.com', PLUNK_FROM_EMAIL: 'old@example.com' })).toBe('new@example.com');
        expect(getEmailDeliveryMode({ ...legacy, VERCEL_ENV: 'preview' })).toBe('disabled');
        expect(getEmailDeliveryMode({ ...legacy, PLUNK_SECRET_KEY: 'pk_test' })).toBe('disabled');
        expect(getEmailProvider({ ...legacy, EMAIL_PROVIDER: 'resend' })).toBe('resend');
    });

    it('has a stable key for the same event, booking and normalized recipient, but separates distinct events', () => {
        const key = emailIdempotencyOptions('manual_booking_confirmed', 'booking-1', ' User@EXAMPLE.COM ');
        expect(key).toEqual(emailIdempotencyOptions('manual_booking_confirmed', 'booking-1', 'user@example.com'));
        expect(key).not.toEqual(emailIdempotencyOptions('manual_payment_instructions', 'booking-1', 'user@example.com'));
        expect(key).not.toEqual(emailIdempotencyOptions('manual_booking_confirmed', 'booking-2', 'user@example.com'));
        expect(key?.idempotencyKey).not.toContain('user@example.com');
    });

    const sample = { requestId: 'booking-1', to: 'e2e@example.com', subject: 'Test', label: 'manual_booking_confirmed', react: createElement('p', null, 'Test') };

    it('does not call the provider or fake a sent result on a remote preview', async () => {
        vi.stubEnv('VERCEL_ENV', 'preview');
        vi.stubEnv('RESEND_API_KEY', 'fake-key');
        const { sendManualCustomerEmail } = await import('./email');
        expect((await sendManualCustomerEmail(sample)).success).toBe(false);
        expect(mocks.send).not.toHaveBeenCalled();
    });

    it('does not fake sent success when production has no API key', async () => {
        vi.stubEnv('VERCEL_ENV', 'production');
        vi.stubEnv('RESEND_API_KEY', '');
        const { sendManualCustomerEmail } = await import('./email');
        expect((await sendManualCustomerEmail(sample)).success).toBe(false);
        expect(mocks.send).not.toHaveBeenCalled();
    });

    it('passes the stable key to Resend and requires an actual provider message ID', async () => {
        vi.stubEnv('VERCEL_ENV', 'production');
        vi.stubEnv('RESEND_API_KEY', 'fake-key');
        mocks.send.mockResolvedValueOnce({ data: { id: 'provider-1' }, error: null })
            .mockResolvedValueOnce({ data: null, error: null });
        const { sendManualCustomerEmail } = await import('./email');
        expect(await sendManualCustomerEmail(sample)).toEqual({ success: true, id: 'provider-1' });
        expect(mocks.send).toHaveBeenCalledWith(expect.objectContaining({ to: [sample.to] }), emailIdempotencyOptions(sample.label, sample.requestId, sample.to));
        expect((await sendManualCustomerEmail(sample)).success).toBe(false);
    });
    it('marks only an explicit provider rate-limit response as eligible for a later retry', async () => {
        vi.stubEnv('VERCEL_ENV', 'production');
        vi.stubEnv('RESEND_API_KEY', 'fake-key');
        const { sendManualCustomerEmail } = await import('./email');
        vi.useFakeTimers();
        mocks.send.mockReset().mockResolvedValue({ data: null, error: { statusCode: 429, name: 'rate_limit_exceeded' } });
        const sending = sendManualCustomerEmail(sample);
        await vi.runAllTimersAsync();
        const result = await sending;
        expect(result).toMatchObject({ success: false, retryable: true });
        expect(mocks.send).toHaveBeenCalledTimes(3);
        mocks.send.mockReset().mockRejectedValue({ statusCode: 429, name: 'rate_limit_exceeded' });
        const ambiguous = await sendManualCustomerEmail(sample);
        expect(ambiguous.success).toBe(false);
        expect(ambiguous.retryable).toBeUndefined();
        expect(mocks.send).toHaveBeenCalledTimes(1);
    });

    it('does not send Plunk email from a preview even with a valid-looking key', async () => {
        vi.stubEnv('VERCEL_ENV', 'preview');
        vi.stubEnv('EMAIL_PROVIDER', 'plunk');
        vi.stubEnv('PLUNK_SECRET_KEY', 'sk_test');
        vi.stubEnv('PLUNK_FROM', 'reservas@nomadafantasma.com');
        const fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);
        const { sendManualCustomerEmail } = await import('./email');
        expect((await sendManualCustomerEmail(sample)).success).toBe(false);
        expect(fetchMock).not.toHaveBeenCalled();
        expect(mocks.send).not.toHaveBeenCalled();
    });

    it('selects Plunk in production, preserves the existing React Email content and does not fall back to Resend', async () => {
        vi.stubEnv('VERCEL_ENV', 'production');
        vi.stubEnv('EMAIL_PROVIDER', 'plunk');
        vi.stubEnv('PLUNK_SECRET_KEY', 'sk_test');
        vi.stubEnv('PLUNK_FROM', 'reservas@nomadafantasma.com');
        vi.stubEnv('RESEND_API_KEY', 'fake-key');
        const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({
            success: true,
            data: { emails: [{ contact: { email: sample.to }, email: 'plunk-id', status: 'queued' }] },
        }))).mockResolvedValueOnce(new Response('{}', { status: 409 }));
        vi.stubGlobal('fetch', fetchMock);
        const { sendManualCustomerEmail } = await import('./email');
        expect(await sendManualCustomerEmail(sample)).toEqual({ success: true, id: 'plunk-id' });
        const [url, request] = fetchMock.mock.calls[0];
        expect(url).toBe('https://next-api.useplunk.com/v1/send');
        expect(request.headers).toMatchObject({
            Authorization: 'Bearer sk_test',
            'Idempotency-Key': emailIdempotencyOptions(sample.label, sample.requestId, sample.to)?.idempotencyKey,
        });
        const payload = JSON.parse(request.body);
        expect(payload).toMatchObject({ to: sample.to, from: 'reservas@nomadafantasma.com', subject: sample.subject });
        expect(payload.body).toContain('Test');
        expect(payload.subscribed).toBeUndefined();
        expect((await sendManualCustomerEmail(sample)).success).toBe(false);
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(mocks.send).not.toHaveBeenCalled();
    });

});
