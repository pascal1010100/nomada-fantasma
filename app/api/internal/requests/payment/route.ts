import { findLocalExperienceByName } from '@/app/lib/local-experiences';
import { getRecurrenteQuote } from '@/app/lib/recurrente-payment';
import { NextResponse } from 'next/server';
import { getAuthorizedAdminContext } from '@/app/lib/admin-auth';
import logger from '@/app/lib/logger';
import { parseRequestMetadata } from '@/app/lib/request-metadata';
import { getExpectedShuttleReceiptAmount, normalizeGuateRawReceiptReference } from '@/app/lib/shuttle-payment-reconciliation';
import { calculateShuttleTotal } from '@/app/lib/shuttle-pricing';
import { supabaseAdmin } from '@/app/lib/supabase/server';
import type { Database } from '@/types/database.types';

type RequestKind = 'tour' | 'guide' | 'shuttle';
type PaymentStatus = 'unpaid' | 'payment_requested' | 'proof_received' | 'paid' | 'failed' | 'refunded';
type PaymentMethod = 'bank_transfer' | 'cash' | 'card' | 'other';
type ReservationRow = Database['public']['Tables']['reservations']['Row'];
type ShuttleBookingRow = Database['public']['Tables']['shuttle_bookings']['Row'];

const PAYMENT_STATUSES = new Set<PaymentStatus>(['unpaid', 'payment_requested', 'proof_received', 'paid', 'failed', 'refunded']);
const PAYMENT_METHODS = new Set<PaymentMethod>(['bank_transfer', 'cash', 'card', 'other']);

function normalizeActor(raw: string | null): string {
  const value = (raw ?? '').trim();
  return value ? value.slice(0, 80) : 'recepcion';
}

function appendAdminLine(previous: string | null | undefined, line: string): string {
  const trimmed = previous?.trim();
  return trimmed ? `${trimmed}\n${line}` : line;
}

function normalizePaymentStatus(value: unknown): PaymentStatus | null {
  return typeof value === 'string' && PAYMENT_STATUSES.has(value as PaymentStatus)
    ? (value as PaymentStatus)
    : null;
}

function normalizePaymentMethod(value: unknown): PaymentMethod | null {
  if (value === null || value === undefined || value === '') return null;
  return typeof value === 'string' && PAYMENT_METHODS.has(value as PaymentMethod)
    ? (value as PaymentMethod)
    : null;
}

function normalizePaymentAmount(value: unknown): number | null | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const amount = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return Number(amount.toFixed(2));
}

function resolveReservationAmount(row: ReservationRow, requestedAmount: number | undefined): number | null {
  if (typeof requestedAmount === 'number') return requestedAmount;
  if (typeof row.payment_amount === 'number') return row.payment_amount;
  return typeof row.total_price === 'number' ? row.total_price : null;
}

function resolveShuttleAmount(row: ShuttleBookingRow, requestedAmount: number | undefined): number | null {
  if (typeof requestedAmount === 'number') return requestedAmount;
  if (typeof row.payment_amount === 'number') return row.payment_amount;
  return calculateShuttleTotal(row.price, row.passengers, row.type);
}

export async function PATCH(request: Request) {
    if (process.env.SHUTTLE_CATALOG_QA_READ_ONLY === 'true' || process.env.VERCEL_ENV === 'preview') {
        return NextResponse.json({ error: 'Catalog preview is read-only.' }, { status: 403 });
    }
  try {
    const adminContext = await getAuthorizedAdminContext(request);
    if (!adminContext) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const kind = body?.kind as RequestKind | undefined;
    const id = typeof body?.id === 'string' ? body.id.trim() : '';
    const paymentStatus = normalizePaymentStatus(body?.paymentStatus);
    const paymentMethod = normalizePaymentMethod(body?.paymentMethod);
    const normalizedAmount = normalizePaymentAmount(body?.paymentAmount);
    const actor = normalizeActor(adminContext.actor);

    if (!kind || !['tour', 'guide', 'shuttle'].includes(kind)) {
      return NextResponse.json({ error: 'kind es requerido (tour, guide o shuttle).' }, { status: 400 });
    }
    if (!id) {
      return NextResponse.json({ error: 'id es requerido.' }, { status: 400 });
    }
    if (!paymentStatus) {
      return NextResponse.json({ error: 'paymentStatus inválido.' }, { status: 400 });
    }
    if (normalizedAmount === null) {
      return NextResponse.json({ error: 'paymentAmount debe ser un número positivo.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const table = kind === 'shuttle' ? 'shuttle_bookings' : 'reservations';
    const rowResult = await supabaseAdmin
      .from(table)
      .select('*')
      .eq('id', id)
      .single<ReservationRow | ShuttleBookingRow>();

    if (rowResult.error || !rowResult.data) {
      return NextResponse.json({ error: 'Reserva no encontrada.' }, { status: 404 });
    }

    const existing = rowResult.data;
    let receiptReference: string | null = null;
    if (kind === 'tour' && findLocalExperienceByName((existing as ReservationRow).tour_name) && ['paid','proof_received'].includes(paymentStatus)) {
      const row = existing as ReservationRow;
      const quote = getRecurrenteQuote(row.total_price);
      if (!quote || !['payment_requested','proof_received'].includes(row.payment_status ?? '') || row.payment_method !== 'card' || row.payment_amount !== quote.total || (typeof normalizedAmount === 'number' && normalizedAmount !== quote.total) || paymentMethod !== 'card') {
        return NextResponse.json({ error: 'Primero prepara el enlace de Recurrente y verifica el importe exacto.' }, { status: 409 });
      }
    }
    if (kind === 'shuttle') {
      const row = existing as ShuttleBookingRow;
      if (row.payment_status === 'paid' || row.payment_status === 'refunded' || row.payment_receipt_reference) {
        return NextResponse.json({ error: 'Este pago ya fue registrado. No se puede sobrescribir su comprobante.' }, { status: 409 });
      }
      if (paymentStatus === 'paid') {
        const metadata = parseRequestMetadata(row.admin_notes);
        const expected = getExpectedShuttleReceiptAmount({
          status: row.status, paymentStatus: row.payment_status, paymentMethod: row.payment_method,
          paymentAmount: row.payment_amount, totalPrice: calculateShuttleTotal(row.price ?? metadata.price, row.passengers, row.type),
          adminNotes: row.admin_notes,
        });
        receiptReference = normalizeGuateRawReceiptReference(body?.receiptReference);
        if (!receiptReference || !expected || normalizedAmount !== expected || typeof body?.paymentAmount !== 'number' || body.paymentAmount !== normalizedAmount || paymentMethod !== 'card' || body?.verifiedGuateRaw !== true) {
          return NextResponse.json({ error: 'Verifica el recibo real de GuateRaw y registra su referencia e importe exacto según la solicitud original.' }, { status: 409 });
        }
      }
    }
    const paymentAmount = kind === 'shuttle'
      ? resolveShuttleAmount(existing as ShuttleBookingRow, normalizedAmount)
      : resolveReservationAmount(existing as ReservationRow, normalizedAmount);
    const confirmedAt = paymentStatus === 'paid'
      ? ('payment_confirmed_at' in existing && existing.payment_confirmed_at ? existing.payment_confirmed_at : now)
      : paymentStatus === 'refunded' || paymentStatus === 'failed' || paymentStatus === 'unpaid'
        ? null
        : 'payment_confirmed_at' in existing
          ? existing.payment_confirmed_at
          : null;

    const updatePayload = {
      payment_status: paymentStatus,
      payment_method: paymentMethod,
      payment_amount: paymentAmount,
      payment_confirmed_at: confirmedAt,
      payment_updated_at: now,
      admin_notes: appendAdminLine(
        existing.admin_notes,
        `[${now}] (${actor}) payment:${paymentStatus}${paymentMethod ? ` method:${paymentMethod}` : ''}${paymentAmount ? ` amount:${paymentAmount}` : ''}${kind === 'shuttle' && paymentStatus === 'paid' ? ' verified:GuateRaw' : ''}`
      ),
    };

    // Compare-and-set the loaded snapshot so a concurrent operator or review issuance
    // cannot overwrite a payment, a changed itinerary, or newer operational notes.
    const selectedFields = 'id,payment_status,payment_method,payment_amount,payment_confirmed_at,payment_updated_at';
    const updateResult = kind === 'shuttle' ? await (async () => {
      const row = existing as ShuttleBookingRow;
      let updateQuery = supabaseAdmin.from('shuttle_bookings')
        .update({ ...updatePayload, ...(receiptReference ? { payment_receipt_reference: receiptReference } : {}) })
        .eq('id', id).eq('payment_status', row.payment_status);
      updateQuery = row.status === null ? updateQuery.is('status', null) : updateQuery.eq('status', row.status);
      updateQuery = row.payment_updated_at === null ? updateQuery.is('payment_updated_at', null) : updateQuery.eq('payment_updated_at', row.payment_updated_at);
      updateQuery = row.admin_notes === null ? updateQuery.is('admin_notes', null) : updateQuery.eq('admin_notes', row.admin_notes);
      updateQuery = row.payment_amount === null ? updateQuery.is('payment_amount', null) : updateQuery.eq('payment_amount', row.payment_amount);
      updateQuery = row.payment_method === null ? updateQuery.is('payment_method', null) : updateQuery.eq('payment_method', row.payment_method);
      return updateQuery.is('payment_receipt_reference', null).select(selectedFields).maybeSingle();
    })() : await supabaseAdmin.from('reservations').update(updatePayload).eq('id', id).select(selectedFields).maybeSingle();
    if (updateResult.error?.code === '23505' && receiptReference) {
      return NextResponse.json({ error: 'Este número de recibo ya está registrado en otra reserva.' }, { status: 409 });
    }
    if (!updateResult.error && !updateResult.data) {
      return NextResponse.json({ error: 'La reserva cambió. Actualiza la lista y comprueba el pago antes de reintentar.' }, { status: 409 });
    }

    if (updateResult.error) {
      logger.error('Error updating payment status:', updateResult.error);
      return NextResponse.json({ error: 'No se pudo actualizar el estado de pago.' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      data: updateResult.data,
    });
  } catch (error) {
    logger.error('Unexpected error updating payment status:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
