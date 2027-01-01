// Loaded only by the isolated booking E2E child with Node --import.
export const E2E_PLUNK_KEY = 'nomada-e2e-no-provider-key';
const PLUNK_SEND_URL = 'https://next-api.useplunk.com/v1/send';
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** @param {typeof fetch} upstream */
export function createE2EPlunkFetch(upstream) {
  /** @type {typeof fetch} */
  const isolatedFetch = async (input, init) => {
    const request = input instanceof Request ? input : null;
    const url = new URL(request?.url ?? String(input));
    if (url.href === PLUNK_SEND_URL) {
      const headers = new Headers(init?.headers ?? request?.headers);
      if ((init?.method ?? request?.method) !== 'POST' ||
          headers.get('authorization') !== `Bearer ${E2E_PLUNK_KEY}` ||
          typeof init?.body !== 'string') {
        throw new Error('Booking E2E rejected unexpected Plunk request.');
      }
      const message = JSON.parse(init.body);
      if (!Array.isArray(message.to) || message.to.length === 0 ||
          !message.to.every(email => typeof email === 'string' && email.includes('@'))) {
        throw new Error('Booking E2E rejected unexpected mock recipients.');
      }
      // Mirror the acknowledgement app/lib/email.ts expects, without transport or logging.
      return Response.json({
        success: true,
        data: { emails: message.to.map(email => ({ email, status: 'queued' })) },
      });
    }
    // This child may access local Supabase, but must not silently contact any real provider.
    if (url.protocol !== 'http:' || url.username || url.password || !LOOPBACK_HOSTS.has(url.hostname)) {
      throw new Error('Booking E2E blocked non-loopback fetch.');
    }
    return upstream(input, { ...init, redirect: 'error' });
  };
  return isolatedFetch;
}

if (process.env.NOMADA_E2E_PLUNK_MOCK === '1') {
  if (process.env.PLUNK_SECRET_KEY !== E2E_PLUNK_KEY) {
    throw new Error('Booking E2E refuses to start with a non-synthetic Plunk key.');
  }
  globalThis.fetch = createE2EPlunkFetch(globalThis.fetch.bind(globalThis));
}
