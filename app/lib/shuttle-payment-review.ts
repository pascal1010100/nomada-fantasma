import { supabaseAdmin } from '@/app/lib/supabase/server';
import { getRecurrenteQuote, canRequestRecurrentePayment, normalizeRecurrentePaymentUrl } from './recurrente-payment';
import { getShuttleCustomerPriceDetails } from './shuttle-pricing';
import { parseRequestMetadata } from './request-metadata';
import { normalizeLocale } from './locale';
import {
  makeReviewRecord, makeReviewUrl, matchesReviewRecord, paymentReviewConfigured,
  readReviewNotes, readReviewToken, writeReviewNotes,
} from './payment-review';
import type { Database } from '@/types/database.types';

type Shuttle = Database['public']['Tables']['shuttle_bookings']['Row'];
type Result = { ok: true; url: string; notes: string; total: number } | { ok: false; status: number; error: string };

export async function getShuttleReviewQuote(shuttle: Shuttle) {
  const metadata = parseRequestMetadata(shuttle.admin_notes);
  let price = typeof shuttle.price === 'number' ? shuttle.price : metadata.price;
  if (price === undefined) {
    const result = await supabaseAdmin.from('shuttle_routes').select('price')
      .eq('origin', shuttle.route_origin).eq('destination', shuttle.route_destination)
      .eq('type', shuttle.type ?? 'shared').limit(1).maybeSingle<{ price: number | null }>();
    if (!result.error && typeof result.data?.price === 'number') price = result.data.price;
  }
  return getRecurrenteQuote(getShuttleCustomerPriceDetails(price, shuttle.passengers, shuttle.type, 'es').price);
}

function localeFor(shuttle: Shuttle) {
  return normalizeLocale(shuttle.customer_locale ?? parseRequestMetadata(shuttle.admin_notes).locale);
}

export async function prepareShuttleReview(
  shuttle: Shuttle,
  input: { paymentUrl: unknown; expectedAmount: unknown; reviewed: unknown; pickupTime?: unknown; connection?: unknown; dropoff?: unknown },
  actor: string,
): Promise<Result> {
  if (process.env.VERCEL_ENV === 'preview') return { ok: false, status: 403, error: 'La emisión de enlaces reales solo está disponible en producción.' };
  if (!paymentReviewConfigured()) return { ok: false, status: 503, error: 'La configuración del enlace privado todavía no está disponible.' };
  const url = normalizeRecurrentePaymentUrl(input.paymentUrl);
  if (!url || !new URL(url).pathname.startsWith('/s/guateraw-travel/') || input.reviewed !== true) return { ok: false, status: 400, error: 'Verifica el enlace real de Recurrente de GuateRaw Travel y confirma el importe.' };
  if (shuttle.status !== 'processing' || !canRequestRecurrentePayment(shuttle.payment_status)) {
    return { ok: false, status: 409, error: 'La reserva debe estar en seguimiento y sin una solicitud de pago activa.' };
  }
  if (input.pickupTime !== undefined && input.pickupTime !== '' && (typeof input.pickupTime !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(input.pickupTime))) {
    return { ok: false, status: 400, error: 'La hora confirmada de recogida debe ser válida.' };
  }
  if ([input.connection, input.dropoff].some(v => v !== undefined && (typeof v !== 'string' || v.length > 160))) {
    return { ok: false, status: 400, error: 'Los detalles operativos no pueden superar 160 caracteres.' };
  }
  const quote = await getShuttleReviewQuote(shuttle);
  if (!quote || quote.total !== input.expectedAmount) return { ok: false, status: 409, error: 'El monto cambió. Revisa el precio y el enlace antes de continuar.' };
  const record = makeReviewRecord(shuttle, url, quote, input);
  if (!record) return { ok: false, status: 409, error: 'La fecha o el importe no permiten emitir un enlace vigente.' };
  const reviewUrl = makeReviewUrl(shuttle.id, record, localeFor(shuttle));
  if (!reviewUrl) return { ok: false, status: 503, error: 'No se pudo generar el enlace privado.' };
  const timestamp = new Date().toISOString();
  const audit = '[' + timestamp + '] (' + actor.replace(/[\r\n]/g, ' ').slice(0, 80) + ') payment:review_issued';
  const notes = writeReviewNotes(shuttle.admin_notes, record) + '\n' + audit;
  // Compare-and-set: never override a concurrently paid, cancelled or changed reservation.
  let query = supabaseAdmin.from('shuttle_bookings').update({
    admin_notes: notes, payment_status: 'payment_requested', payment_amount: quote.total,
    payment_method: 'card', payment_updated_at: timestamp,
  }).eq('id', shuttle.id).eq('status', 'processing').eq('payment_status', shuttle.payment_status);
  query = shuttle.admin_notes === null ? query.is('admin_notes', null) : query.eq('admin_notes', shuttle.admin_notes);
  const result = await query.select('id').maybeSingle<{ id: string }>();
  if (result.error || !result.data) return { ok: false, status: 409, error: 'No pudimos guardar el enlace. Actualiza la reserva antes de reintentar.' };
  return { ok: true, url: reviewUrl, notes, total: quote.total };
}

export function recoverShuttleReview(shuttle: Shuttle): Result {
  if (process.env.VERCEL_ENV === 'preview') return { ok: false, status: 403, error: 'Recupera enlaces reales desde el panel de producción.' };
  if (shuttle.status !== 'processing' || shuttle.payment_status !== 'payment_requested') {
    return { ok: false, status: 409, error: 'No hay un pago activo para esta reserva.' };
  }
  const record = readReviewNotes(shuttle.admin_notes);
  if (!record) return { ok: false, status: 404, error: 'Esta reserva no tiene un enlace privado registrado.' };
  const url = makeReviewUrl(shuttle.id, record, localeFor(shuttle));
  const payload = url ? readReviewToken(url.split('#')[1]) : null;
  if (!url || !payload || !matchesReviewRecord(payload, record, shuttle, shuttle.payment_amount)) {
    return { ok: false, status: 409, error: 'El enlace venció o cambió la reserva. Revisa la disponibilidad antes de emitir otro cobro.' };
  }
  return { ok: true, url, notes: shuttle.admin_notes ?? '', total: record.quote.total };
}
