import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/app/lib/supabase/server';
import { matchesReviewRecord, readReviewNotes, readReviewToken } from '@/app/lib/payment-review';
import { normalizeRecurrentePaymentUrl } from '@/app/lib/recurrente-payment';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store, max-age=0', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow' };

function unavailable() {
  return NextResponse.json({ error: 'review_unavailable' }, { status: 404, headers });
}

export async function POST(request: Request) {
    if (process.env.SHUTTLE_CATALOG_QA_READ_ONLY === 'true') {
        return NextResponse.json({ error: 'Catalog preview is read-only.' }, { status: 403 });
    }
  try {
    const body = await request.json();
    const payload = readReviewToken(body?.token);
    // Validate the signature before making any privileged database query.
    if (!payload) return unavailable();
    const result = await supabaseAdmin.from('shuttle_bookings')
      .select('id,status,payment_status,payment_amount,admin_notes,route_origin,route_destination,travel_date,travel_time,passengers,pickup_location,type,price')
      .eq('id', payload.id).maybeSingle();
    const row = result.data;
    if (result.error || !row || row.status !== 'processing' || row.payment_status !== 'payment_requested') return unavailable();
    const record = readReviewNotes(row.admin_notes);
    if (!record || !matchesReviewRecord(payload, record, row, row.payment_amount)) return unavailable();
    const checkoutUrl = normalizeRecurrentePaymentUrl(record.checkoutUrl);
    if (!checkoutUrl) return unavailable();
    // Checkout URL is only returned after a fresh verification on explicit continuation.
    if (body.action === 'checkout') return NextResponse.json({ checkoutUrl }, { headers });
    return NextResponse.json({
      booking: {
        origin: row.route_origin, destination: row.route_destination, date: row.travel_date,
        time: row.travel_time, passengers: row.passengers, pickup: row.pickup_location, type: row.type,
        pickupTime: record.pickupTime ?? null, connection: record.connection ?? null, dropoff: record.dropoff ?? null,
        provider: new URL(checkoutUrl).pathname.startsWith('/s/guateraw-travel/') ? 'GuateRaw Travel' : 'Nómada Fantasma',
        quote: record.quote, expiresAt: record.expiresAt, reference: row.id.slice(0, 8).toUpperCase(),
      },
    }, { headers });
  } catch {
    return unavailable();
  }
}
