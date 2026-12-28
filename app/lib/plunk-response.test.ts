import { describe, expect, it } from 'vitest';
import { parsePlunkSendResponse } from './plunk-response';

describe('Plunk send response', () => {
  it('returns the provider message ID for a queued email', async () => {
    const result = await parsePlunkSendResponse(Response.json({ success: true, data: { emails: [{ email: 'message-id', status: 'queued' }] } }), 1);
    expect(result).toEqual({ id: 'message-id' });
  });

  it('preserves HTTP status and safe provider identifiers without exposing the raw message', async () => {
    const result = parsePlunkSendResponse(Response.json({ code: 'UNVERIFIED_DOMAIN', requestId: 'req-123', message: 'private@example.com' }, { status: 403 }), 1);
    await expect(result).rejects.toMatchObject({ statusCode: 403, message: expect.stringContaining('UNVERIFIED_DOMAIN') });
    await expect(result).rejects.toMatchObject({ message: expect.not.stringContaining('private@example.com') });
  });

  it('preserves rate limit status for retry handling', async () => {
    await expect(parsePlunkSendResponse(new Response('rate limited', { status: 429 }), 1)).rejects.toMatchObject({ statusCode: 429 });
  });

  it('does not treat a throttled or invalid acknowledgement as sent', async () => {
    await expect(parsePlunkSendResponse(Response.json({ success: true, data: { emails: [{ status: 'throttled' }] } }), 1)).rejects.toThrow('no confirmó');
    await expect(parsePlunkSendResponse(new Response('bad JSON', { status: 200 }), 1)).rejects.toThrow('no confirmó');
  });
});
