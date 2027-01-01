// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createE2EPlunkFetch, E2E_PLUNK_KEY } from './e2e-plunk-mock.mjs';

const plunkUrl = 'https://next-api.useplunk.com/v1/send';
function requestInit(key = E2E_PLUNK_KEY): RequestInit {
  return {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ to: ['e2e-customer@example.com', 'e2e-ops@example.com'] }),
  };
}

describe('booking E2E isolated Plunk transport', () => {
  it('acknowledges recipients locally without calling the network', async () => {
    const upstream = vi.fn<typeof fetch>();
    const isolated = createE2EPlunkFetch(upstream);
    const response = await isolated(plunkUrl, requestInit());
    expect(await response.json()).toEqual({
      success: true,
      data: { emails: [
        { email: 'e2e-customer@example.com', status: 'queued' },
        { email: 'e2e-ops@example.com', status: 'queued' },
      ] },
    });
    expect(upstream).not.toHaveBeenCalled();
  });

  it('rejects a non-synthetic credential and other remote endpoints', async () => {
    const upstream = vi.fn<typeof fetch>();
    const isolated = createE2EPlunkFetch(upstream);
    await expect(isolated(plunkUrl, requestInit('not-synthetic'))).rejects.toThrow();
    await expect(isolated('https://next-api.useplunk.com/v1/other', requestInit())).rejects.toThrow();
    await expect(isolated('https://remote.example.com/rest/v1/reservations')).rejects.toThrow();
    expect(upstream).not.toHaveBeenCalled();
  });

  it('permits loopback fetch but never follows redirects', async () => {
    const upstream = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }));
    const isolated = createE2EPlunkFetch(upstream);
    await isolated('http://127.0.0.1:54321/rest/v1/tours');
    expect(upstream).toHaveBeenCalledWith('http://127.0.0.1:54321/rest/v1/tours', { redirect: 'error' });
  });
});
