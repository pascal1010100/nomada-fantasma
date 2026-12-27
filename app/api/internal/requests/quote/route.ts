import { findLocalExperienceByName } from '@/app/lib/local-experiences';
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/app/lib/supabase/server';
import { getAuthorizedAdminContext } from '@/app/lib/admin-auth';
import { canRequestRecurrentePayment, getRecurrenteQuote } from '@/app/lib/recurrente-payment';
import logger from '@/app/lib/logger';

export async function PATCH(request: Request) {
  try {
    const admin = await getAuthorizedAdminContext(request);
    if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const id = typeof body?.id === 'string' ? body.id : '';
    const quote = typeof body?.baseAmount === 'number' ? getRecurrenteQuote(body.baseAmount) : null;
    if (!/^[0-9a-f-]{36}$/i.test(id) || !quote || quote.base < 5 || body?.availabilityConfirmed !== true) {
      return NextResponse.json({ error: 'Confirma disponibilidad y un precio total válido (GTQ).' }, { status: 400 });
    }
    const result = await supabaseAdmin.from('reservations').select('id,reservation_type,status,total_price,payment_status,admin_notes,tour_name').eq('id', id).maybeSingle();
    const row = result.data;
    if (result.error || !row) return NextResponse.json({ error: 'Reserva no encontrada.' }, { status: 404 });
    if (findLocalExperienceByName(row.tour_name)) return NextResponse.json({error:'Esta experiencia usa el precio publicado de Recurrente, sin recargo.'},{status:409});
    if (row.reservation_type !== 'tour' || row.status !== 'processing' || !canRequestRecurrentePayment(row.payment_status) || (row.total_price ?? 0) > 0) {
      return NextResponse.json({ error: 'La reserva debe estar en seguimiento, sin precio fijado y sin cobro activo.' }, { status: 409 });
    }
    const now = new Date().toISOString();
    const note = '[' + now + '] (' + admin.actor + ') Cotización de servicio confirmada: Q' + quote.base.toFixed(2) + '; disponibilidad verificada.';
    let query = supabaseAdmin.from('reservations').update({ total_price: quote.base, admin_notes: [row.admin_notes, note].filter(Boolean).join('\n') }).eq('id', id).eq('status', 'processing');
    query = row.payment_status === null ? query.is('payment_status', null) : query.eq('payment_status', row.payment_status);
    query = row.total_price === null ? query.is('total_price', null) : query.eq('total_price', row.total_price);
    const updated = await query.select('id').maybeSingle();
    if (updated.error || !updated.data) return NextResponse.json({ error: 'No se pudo guardar la cotización. Actualiza la reserva.' }, { status: 409 });
    return NextResponse.json({ success: true, quote });
  } catch (error) {
    logger.error('Error saving tour quote:', error);
    return NextResponse.json({ error: 'No se pudo guardar la cotización.' }, { status: 500 });
  }
}
