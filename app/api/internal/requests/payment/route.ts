import { NextResponse } from 'next/server';
import { getAuthorizedAdminContext } from '@/app/lib/admin-auth';
import logger from '@/app/lib/logger';
import { calculateShuttleTotal } from '@/app/lib/shuttle-pricing';
import { getReservationExpectedTotal, getShuttleExpectedTotal, isPaymentMethod, isPaymentLocation, positiveTotal, QUOTE_REQUIRED_MESSAGE } from '@/app/lib/booking-payment';
import { supabaseAdmin } from '@/app/lib/supabase/server';
import type { Database } from '@/types/database.types';

type RequestKind = 'tour' | 'guide' | 'shuttle';
type PaymentStatus = 'unpaid' | 'payment_requested' | 'proof_received' | 'paid' | 'failed' | 'refunded';
type ReservationRow = Database['public']['Tables']['reservations']['Row'];
type ShuttleBookingRow = Database['public']['Tables']['shuttle_bookings']['Row'];
const PAYMENT_STATUSES = new Set<PaymentStatus>(['unpaid', 'payment_requested', 'proof_received', 'paid', 'failed', 'refunded']);

function appendAdminLine(previous: string | null | undefined, line: string): string {
  const trimmed = previous?.trim();
  return trimmed ? `${trimmed}\n${line}` : line;
}

function normalizeMoney(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const amount = Number(Number(value).toFixed(2));
  return Number.isFinite(amount) && amount > 0 && amount <= 99999999.99 ? amount : null;
}

export async function PATCH(request: Request) {
  try {
    const adminContext = await getAuthorizedAdminContext(request);
    if (!adminContext) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const kind = body?.kind as RequestKind | undefined;
    const id = typeof body?.id === 'string' ? body.id.trim() : '';
    const quoteAction = body?.action === 'quote';
    const paymentStatus = body?.paymentStatus as PaymentStatus;
    const actor = adminContext.email.trim().slice(0, 160); // authenticated identity, not a client-supplied actor
    if (!kind || !['tour', 'guide', 'shuttle'].includes(kind)) return NextResponse.json({ error: 'kind inválido.' }, { status: 400 });
    if (!id) return NextResponse.json({ error: 'id es requerido.' }, { status: 400 });
    if (!quoteAction && !PAYMENT_STATUSES.has(paymentStatus)) return NextResponse.json({ error: 'paymentStatus inválido.' }, { status: 400 });

    const table = kind === 'shuttle' ? 'shuttle_bookings' : 'reservations';
    const rowResult = await supabaseAdmin.from(table).select('*').eq('id', id).single<ReservationRow | ShuttleBookingRow>();
    if (rowResult.error || !rowResult.data) return NextResponse.json({ error: 'Reserva no encontrada.' }, { status: 404 });
    const existing = rowResult.data;
    const now = new Date().toISOString();
    const expectedAmount = kind === 'shuttle'
      ? getShuttleExpectedTotal(existing as ShuttleBookingRow)
      : getReservationExpectedTotal(existing as ReservationRow);
    const catalogAmount = kind === 'shuttle'
      ? calculateShuttleTotal((existing as ShuttleBookingRow).price, (existing as ShuttleBookingRow).passengers, (existing as ShuttleBookingRow).type)
      : positiveTotal((existing as ReservationRow).total_price);

    let updatePayload: Pick<Database['public']['Tables']['reservations']['Update'],
      'quoted_total' | 'payment_status' | 'payment_method' | 'payment_location' | 'payment_amount' | 'payment_confirmed_at' | 'payment_updated_at' | 'admin_notes'>;

    if (quoteAction) {
      const quotedTotal = normalizeMoney(body?.quotedTotal);
      if (quotedTotal === null) return NextResponse.json({ error: 'La cotización debe ser un importe positivo.' }, { status: 400 });
      if (catalogAmount !== null) return NextResponse.json({ error: 'La reserva ya tiene un precio de catálogo. No se puede sustituir por una cotización.' }, { status: 409 });
      if (positiveTotal(existing.quoted_total) !== null || !['pending', 'processing'].includes(existing.status ?? '') ||
          ['paid', 'proof_received', 'refunded'].includes(existing.payment_status ?? '')) {
        return NextResponse.json({ error: 'No se puede cambiar la cotización de esta reserva. Revisa su estado primero.' }, { status: 409 });
      }
      updatePayload = {
        quoted_total: quotedTotal,
        payment_updated_at: now,
        admin_notes: appendAdminLine(existing.admin_notes, `[${now}] (${actor}) quote:${quotedTotal.toFixed(2)} GTQ`),
      };
    } else {
      if (body?.paymentMethod !== undefined && !isPaymentMethod(body.paymentMethod)) return NextResponse.json({ error: 'Método de pago inválido.' }, { status: 400 });
      if (body?.paymentLocation !== undefined && !isPaymentLocation(body.paymentLocation)) return NextResponse.json({ error: 'Sede de pago inválida.' }, { status: 400 });
      if (['confirmed', 'completed'].includes(existing.status ?? '') && existing.payment_status === 'paid' && paymentStatus !== 'paid') {
        return NextResponse.json({ error: 'Cancela la reserva confirmada antes de revertir su pago.' }, { status: 409 });
      }
      if (existing.status === 'cancelled' && paymentStatus === 'paid') return NextResponse.json({ error: 'No se puede marcar pagada una reserva cancelada.' }, { status: 409 });
      if (paymentStatus === 'paid' || paymentStatus === 'payment_requested' || paymentStatus === 'proof_received') {
        if (expectedAmount === null) return NextResponse.json({ error: QUOTE_REQUIRED_MESSAGE }, { status: 409 });
      }

      const explicitAmount = body?.paymentAmount !== undefined ? normalizeMoney(body.paymentAmount) : null;
      if (body?.paymentAmount !== undefined && explicitAmount === null) return NextResponse.json({ error: 'Importe inválido.' }, { status: 400 });
      const method = isPaymentMethod(body?.paymentMethod) ? body.paymentMethod : null;
      const location = isPaymentLocation(body?.paymentLocation) ? body.paymentLocation : null;
      if (paymentStatus === 'paid' && (explicitAmount === null || expectedAmount === null || explicitAmount < expectedAmount || !method)) {
        return NextResponse.json({ error: 'Registra el importe recibido completo y el método de pago.' }, { status: 400 });
      }
      if (paymentStatus === 'paid' && method === 'cash' && !location) {
        return NextResponse.json({ error: 'Selecciona Mandalas Pueblo o Mandalas Hideout para un pago en efectivo.' }, { status: 400 });
      }
      // Preserve payment evidence on duplicate attempts; never overwrite recorded financial details silently.
      if (existing.payment_status === 'paid' && paymentStatus === 'paid') {
        if (existing.payment_amount !== explicitAmount || existing.payment_method !== method || (existing.payment_location ?? null) !== location)
          return NextResponse.json({ error: 'Este pago ya está registrado. Revisa el registro antes de corregirlo.' }, { status: 409 });
        return NextResponse.json({ success: true, data: { id, payment_status: 'paid' } });
      }
      const amount = paymentStatus === 'paid' ? explicitAmount : existing.payment_amount ?? expectedAmount;
      const confirmedAt = paymentStatus === 'paid' ? now : ['refunded', 'failed', 'unpaid'].includes(paymentStatus) ? null : existing.payment_confirmed_at;
      updatePayload = {
        payment_status: paymentStatus,
        payment_method: paymentStatus === 'paid' ? method : existing.payment_method ?? null,
        payment_location: paymentStatus === 'paid' ? location : existing.payment_location ?? null,
        payment_amount: amount,
        payment_confirmed_at: confirmedAt,
        payment_updated_at: now,
        admin_notes: appendAdminLine(existing.admin_notes, `[${now}] (${actor}) payment:${paymentStatus}${method ? ` method:${method}` : ''}${amount ? ` amount:${amount}` : ''}${location ? ` location:${location}` : ''}`),
      };
    }

    // Compare-and-set against both operational and payment revisions.
    let updateQuery = supabaseAdmin.from(table).update(updatePayload).eq('id', id);
    updateQuery = existing.status == null ? updateQuery.is('status', null) : updateQuery.eq('status', existing.status);
    updateQuery = existing.payment_updated_at == null ? updateQuery.is('payment_updated_at', null) : updateQuery.eq('payment_updated_at', existing.payment_updated_at);
    const updateResult = await updateQuery.select('id,quoted_total,payment_status,payment_method,payment_location,payment_amount,payment_confirmed_at,payment_updated_at').single();
    if (updateResult.error) {
      if (updateResult.error.code === 'PGRST116') return NextResponse.json({ error: 'La reserva cambió. Actualiza el panel e inténtalo de nuevo.' }, { status: 409 });
      logger.error('Error updating payment status:', updateResult.error);
      return NextResponse.json({ error: 'No se pudo actualizar el registro de pago.' }, { status: 500 });
    }
    return NextResponse.json({ success: true, data: updateResult.data });
  } catch (error) {
    logger.error('Unexpected error updating payment status:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
