import { getShuttlePaymentQuote } from './recurrente-payment';

type PaymentSnapshot = {
  status: string | null;
  paymentStatus: string | null;
  paymentMethod: string | null;
  paymentAmount: number | null;
  totalPrice: number | null;
  adminNotes: string | null;
};

/** Use the previously requested total, or the original frozen booking quote. */
export function getExpectedShuttleReceiptAmount(snapshot: PaymentSnapshot): number | null {
  if (!['pending', 'processing'].includes(snapshot.status ?? 'pending')) return null;
  if (['payment_requested', 'proof_received'].includes(snapshot.paymentStatus ?? '')) {
    return snapshot.paymentMethod === 'card' && typeof snapshot.paymentAmount === 'number' &&
      Number.isFinite(snapshot.paymentAmount) && snapshot.paymentAmount > 0 ? snapshot.paymentAmount : null;
  }
  if (snapshot.paymentStatus === 'unpaid' || snapshot.paymentStatus === 'failed' || snapshot.paymentStatus == null) {
    return getShuttlePaymentQuote(snapshot.totalPrice, snapshot.adminNotes)?.total ?? null;
  }
  return null;
}

export function normalizeGuateRawReceiptReference(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const reference = value.trim().replace(/^#/, '').toUpperCase();
  return /^[A-Z0-9][A-Z0-9_-]{2,79}$/.test(reference) ? reference : null;
}
