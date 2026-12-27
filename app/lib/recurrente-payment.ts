export const RECURRENTE_CARD_FEE_PERCENT = 12;

export function getRecurrenteQuote(basePrice: number | null | undefined) {
  if (typeof basePrice !== 'number' || !Number.isFinite(basePrice) || basePrice <= 0) return null;
  const baseCents = Math.round(basePrice * 100);
  if (baseCents <= 0 || !Number.isSafeInteger(baseCents)) return null;
  const feeCents = Math.round(baseCents * RECURRENTE_CARD_FEE_PERCENT / 100);
  const totalCents = baseCents + feeCents;
  if (!Number.isSafeInteger(totalCents)) return null;
  return { base: baseCents / 100, fee: feeCents / 100, total: totalCents / 100 };
}

// Accept only the two explicitly approved merchant storefronts and real payment paths.
// This validates the destination, not the checkout amount or payment status.
export function normalizeRecurrentePaymentUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value.trim());
    if (url.origin !== 'https://app.recurrente.com' || url.username || url.password || url.search || url.hash) return null;
    const match = /^\/s\/(nomada-fantasma|guateraw-travel)\/(?:o\/)?([A-Za-z0-9_-]+)\/?$/.exec(url.pathname);
    if (!match || /(?:^|[-_])(?:test|prueba|no-pagar)(?:[-_]|$)/i.test(match[2])) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function canRequestRecurrentePayment(status: string | null | undefined): boolean {
  return status == null || status === 'unpaid' || status === 'failed';
}
