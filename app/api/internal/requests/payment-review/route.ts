import { NextResponse } from 'next/server';
import { getAuthorizedAdminContext } from '@/app/lib/admin-auth';
import { supabaseAdmin } from '@/app/lib/supabase/server';
import { prepareShuttleReview, recoverShuttleReview } from '@/app/lib/shuttle-payment-review';
import { normalizeRecurrentePaymentUrl } from '@/app/lib/recurrente-payment';
import type { Database } from '@/types/database.types';

export const runtime = 'nodejs';
const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
type Shuttle = Database['public']['Tables']['shuttle_bookings']['Row'];

export async function POST(request: Request) {
    if (process.env.SHUTTLE_CATALOG_QA_READ_ONLY === 'true') {
        return NextResponse.json({ error: 'Catalog preview is read-only.' }, { status: 403 });
    }
  try {
    const admin = await getAuthorizedAdminContext(request);
    if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers });
    const body = await request.json();
    if (body?.kind !== 'shuttle' || typeof body.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.id) || !['issue', 'recover'].includes(body.mode)) {
      return NextResponse.json({ error: 'Solicitud inválida.' }, { status: 400, headers });
    }
    if (body.mode === 'issue') {
      const url = normalizeRecurrentePaymentUrl(body.paymentUrl);
      if (!url || !new URL(url).pathname.startsWith('/s/guateraw-travel/')) return NextResponse.json({ error: 'Usa un enlace verificado de GuateRaw Travel.' }, { status: 400, headers });
    }
    const result = await supabaseAdmin.from('shuttle_bookings').select('*').eq('id', body.id).single<Shuttle>();
    if (result.error || !result.data) return NextResponse.json({ error: 'Reserva no encontrada.' }, { status: 404, headers });
    const review = body.mode === 'recover'
      ? recoverShuttleReview(result.data)
      : await prepareShuttleReview(result.data, {
        paymentUrl: body.paymentUrl, expectedAmount: body.expectedAmount, reviewed: body.paymentReviewed,
        pickupTime: body.pickupTime, connection: body.connection, dropoff: body.dropoff,
      }, admin.actor);
    if (!review.ok) return NextResponse.json({ error: review.error }, { status: review.status, headers });
    // Do not return internal notes or customer contact data.
    return NextResponse.json({ success: true, reviewUrl: review.url, paymentAmount: review.total, emailSent: false }, { headers });
  } catch {
    return NextResponse.json({ error: 'No se pudo preparar el enlace.' }, { status: 500, headers });
  }
}
