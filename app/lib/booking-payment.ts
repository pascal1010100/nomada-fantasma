import { calculateShuttleTotal } from './shuttle-pricing';

/** Quote and payment evidence are separate from operational booking status. */
export const PAYMENT_REQUIRED_MESSAGE = 'Verifica y registra el pago completo antes de confirmar la reserva.';
export const QUOTE_REQUIRED_MESSAGE = 'Registra primero el precio total acordado de la reserva.';
export const PAYMENT_METHODS = ['bank_transfer', 'cash', 'card', 'other'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const PAYMENT_LOCATIONS = ['mandalas_pueblo', 'mandalas_hideout'] as const;
export type PaymentLocation = (typeof PAYMENT_LOCATIONS)[number];

export const PAYMENT_LOCATION_LABELS: Record<PaymentLocation, string> = {
  mandalas_pueblo: 'Mandalas Pueblo',
  mandalas_hideout: 'Mandalas Hideout',
};

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return typeof value === 'string' && PAYMENT_METHODS.some(method => method === value);
}

export function isPaymentLocation(value: unknown): value is PaymentLocation {
  return typeof value === 'string' && PAYMENT_LOCATIONS.some(location => location === value);
}

export function positiveTotal(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  const rounded = Number(value.toFixed(2));
  return rounded > 0 ? rounded : null;
}

export function getReservationExpectedTotal(row: { total_price?: number | null; quoted_total?: number | null }): number | null {
  return positiveTotal(row.total_price) ?? positiveTotal(row.quoted_total);
}

export function getShuttleExpectedTotal(row: { price?: number | null; passengers?: number | null; type?: string | null; quoted_total?: number | null }): number | null {
  return positiveTotal(calculateShuttleTotal(row.price, row.passengers, row.type)) ?? positiveTotal(row.quoted_total);
}

type PaymentEvidence = {
  payment_status?: string | null;
  payment_amount?: number | null;
  payment_confirmed_at?: string | null;
  payment_method?: string | null;
  payment_location?: string | null;
};

export function hasVerifiedPayment(row: PaymentEvidence, expectedAmount: number | null | undefined): boolean {
  if (row.payment_status !== 'paid' || !row.payment_confirmed_at || !Number.isFinite(Date.parse(row.payment_confirmed_at))) return false;
  if (!isPaymentMethod(row.payment_method)) return false;
  if (row.payment_method === 'cash' && !isPaymentLocation(row.payment_location)) return false;
  const amount = positiveTotal(row.payment_amount);
  const total = positiveTotal(expectedAmount);
  return amount !== null && total !== null && amount >= total;
}
