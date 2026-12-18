import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { createPlunkTransport } from './email-transport';
import { isExplicitRateLimitRejection } from './notification-retry';

vi.mock('@react-email/render', () => ({ render: vi.fn(async () => '<p>Booking</p>') }));

const message = {
    from: 'reservas@nomadafantasma.com',
    to: ['ops@example.com'],
    replyTo: 'customer@example.com',
    subject: 'Booking request',
    react: createElement('p', null, 'Booking'),
};
const options = { idempotencyKey: 'nf-test' };
const accepted = { success: true, data: { emails: [{ contact: { email: 'ops@example.com' }, email: 'message-1', status: 'queued' }] } };

afterEach(() => { vi.unstubAllGlobals(); });

describe('Plunk HTTP transport', () => {
    it('sends HTML with reply address, idempotency key and timeout', async () => {
        const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(accepted)));
        vi.stubGlobal('fetch', fetchMock);
        const result = await createPlunkTransport('sk_test').emails.send(message, options);
        expect(result).toEqual({ data: { id: 'message-1' }, error: null });
        expect(fetchMock).toHaveBeenCalledTimes(1);
        const [, request] = fetchMock.mock.calls[0];
        expect(request.method).toBe('POST');
        expect(request.signal).toBeDefined();
        expect(request.redirect).toBe('error');
        expect(request.headers['Idempotency-Key']).toBe(options.idempotencyKey);
        expect(JSON.parse(request.body)).toEqual({
            from: message.from, to: message.to[0], reply: message.replyTo, subject: message.subject, body: '<p>Booking</p>',
        });
    });

    it.each([401, 403, 409, 429, 500])('does not claim success or classify status %i as eligible for automatic retry', async (status) => {
        const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status }));
        vi.stubGlobal('fetch', fetchMock);
        const result = await createPlunkTransport('sk_test').emails.send(message, options);
        expect(result.data).toBeNull();
        expect(result.error).toMatchObject({ name: 'plunk_http_rejection', statusCode: status });
        expect(isExplicitRateLimitRejection(result.error)).toBe(false);
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it.each([
        {},
        { ...accepted, success: false },
        { success: true, data: { emails: [] } },
        { success: true, data: { emails: [{ ...accepted.data.emails[0], email: '' }] } },
        { success: true, data: { emails: [{ ...accepted.data.emails[0], status: 'throttled' }] } },
        { success: true, data: { emails: [{ ...accepted.data.emails[0], contact: { email: 'wrong@example.com' } }] } },
    ])('rejects a response that does not prove the expected message was queued', async (payload) => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(payload))));
        expect((await createPlunkTransport('sk_test').emails.send(message, options)).data).toBeNull();
    });

    it('does not expose sensitive raw errors or retry an ambiguous network failure', async () => {
        const fetchMock = vi.fn().mockRejectedValue(new Error('raw secret or recipient'));
        vi.stubGlobal('fetch', fetchMock);
        const result = await createPlunkTransport('sk_test').emails.send(message, options);
        expect(result.error).toMatchObject({ name: 'plunk_ambiguous_failure' });
        expect(JSON.stringify(result)).not.toContain('raw secret');
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('rejects more than one recipient before performing a request', async () => {
        const fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);
        const result = await createPlunkTransport('sk_test').emails.send({ ...message, to: ['a@example.com', 'b@example.com'] }, options);
        expect(result.data).toBeNull();
        expect(fetchMock).not.toHaveBeenCalled();
    });
});
