import { parseRequestMetadata } from './request-metadata';

// Historical quote convention for orders issued before the final-price policy.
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

// Pilot: only the three products with approved final prices in GuateRaw.
const APPROVED_SHUTTLE_FINAL_PRICES: Readonly<Record<string, number>> = {
  'san-pedro-chichi-market': 245,
  'san-pedro-guatemala': 350,
  'san-pedro-flores': 700,
};

export function isApprovedShuttleFinalPrice(routeId: string | null | undefined, unitPrice: number | null | undefined) {
  return typeof routeId === 'string' && typeof unitPrice === 'number'
    && Object.hasOwn(APPROVED_SHUTTLE_FINAL_PRICES, routeId)
    && APPROVED_SHUTTLE_FINAL_PRICES[routeId] === unitPrice;
}

// New shuttle prices already include the cost of accepting payments.
export function getFinalRecurrenteQuote(price: number | null | undefined) {
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) return null;
  const cents = Math.round(price * 100);
  if (cents <= 0 || !Number.isSafeInteger(cents)) return null;
  return { base: cents / 100, fee: 0, total: cents / 100 };
}

export function getShuttlePaymentQuote(price: number | null | undefined, notes: string | null | undefined) {
  return parseRequestMetadata(notes).shuttlePricePolicy === 'final_v1'
    ? getFinalRecurrenteQuote(price)
    : getRecurrenteQuote(price);
}

// A previously issued review must remain valid at exactly its originally stored amount.
export function validateStoredRecurrenteQuote(quote: { base?: number; fee?: number; total?: number } | null | undefined) {
  if (!quote) return null;
  const expected = quote.fee === 0 ? getFinalRecurrenteQuote(quote.base) : getRecurrenteQuote(quote.base);
  return expected && expected.base === quote.base && expected.fee === quote.fee && expected.total === quote.total ? expected : null;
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
