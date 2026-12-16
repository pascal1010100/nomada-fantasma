/** Payment evidence is separate from the operational booking status. */
export const PAYMENT_REQUIRED_MESSAGE = 'Verifica y registra el pago completo antes de confirmar la reserva.';

type PaymentEvidence = {
  payment_status?: string | null;
  payment_amount?: number | null;
  payment_confirmed_at?: string | null;
};

export function hasVerifiedPayment(row: PaymentEvidence, expectedAmount: number | null | undefined): boolean {
  if (row.payment_status !== 'paid' || !row.payment_confirmed_at || !Number.isFinite(Date.parse(row.payment_confirmed_at))) return false;
  const amount = row.payment_amount;
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) return false;
  if (typeof expectedAmount === 'number' && expectedAmount > 0 && amount < expectedAmount) return false;
  return true;
}
