import { NextResponse } from 'next/server';
import { render } from '@react-email/render';
import { getAuthorizedAdminContext } from '@/app/lib/admin-auth';
import { buildCustomerActionEmail } from '@/app/lib/email';
import { getQaStore } from '@/app/lib/recurrente-qa-store';
import { isUuid, sandboxConfig, SandboxError } from '@/app/lib/recurrente-sandbox';
import { POST as createCheckout } from '../recurrente-checkout/route';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    sandboxConfig();
    if (process.env.RECURRENTE_QA_SUPABASE_URL !== 'https://crvuouojfbhhmjamhdax.supabase.co' ||
        process.env.NEXT_PUBLIC_SUPABASE_URL !== process.env.RECURRENTE_QA_SUPABASE_URL)
      throw new SandboxError('QA database isolation required.');
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) return NextResponse.json({error:'Forbidden origin'}, { status: 403 });
    const admin = await getAuthorizedAdminContext(request);
    if (!admin) return NextResponse.json({error:'Unauthorized'}, {status:401});
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return NextResponse.json({error:'JSON required'}, {status:415});
    const body = await request.json().catch(() => null);
    if (body?.confirmAvailability !== true || !isUuid(body?.id))
      return NextResponse.json({error:'Confirm availability with the agency first.'}, {status:422});
    const db = getQaStore();
    const {data: booking, error: confirmError} = await db.rpc('recurrente_qa_confirm_shuttle_availability', {p_request_id:body.id,p_actor:admin.actor});
    if (confirmError || !booking) throw new SandboxError('QA booking not eligible or already paid.',409);
    // Delegate to the already tested checkout route. No price from the client.
    const headers = new Headers(request.headers);
    headers.delete('content-length');
    const response = await createCheckout(new Request(request.url,{method:'POST',headers,body:JSON.stringify({kind:'shuttle',id:body.id})}));
    const checkout = await response.json();
    if (!response.ok) return NextResponse.json(checkout,{status:response.status});
    if (checkout.status !== 'ready' || checkout.mode !== 'sandbox' || !isUuid(checkout.attemptId) || !Number.isSafeInteger(checkout.totalCents))
      throw new SandboxError('Checkout needs reconciliation.',409);
    const total = checkout.totalCents / 100;
    const locale = booking.customer_locale === 'en' ? 'en' : 'es';
    const {subject,react} = buildCustomerActionEmail({
      template:'payment_instructions',locale,customerName:booking.customer_name,kind:'shuttle',
      serviceName:booking.route_origin+' → '+booking.route_destination,date:booking.travel_date,
      travelers:booking.passengers,price:total,priceLabelOverride:locale==='en'?'Final total':'Total final',
      requestId:booking.id,travelTime:booking.travel_time,pickupLocation:booking.pickup_location,
      paymentOptions:[{title:'Recurrente',details:[locale==='en'?'Secure payment · fixed total':'Pago seguro · precio final fijo'],
        ctaLabel:locale==='en'?'Pay securely':'Pagar de forma segura',ctaHref:checkout.checkoutUrl,isPrimary:true}],
    });
    const html = await render(react);
    // This outbox is intentionally a preview, never an email delivery attempt.
    const prepared = await db.from('recurrente_qa_payment_email_previews').upsert({
      attempt_id:checkout.attemptId,request_id:booking.id,subject,html,total_amount_cents:checkout.totalCents,
      checkout_url:checkout.checkoutUrl,delivery_status:'preview_only'
    },{onConflict:'attempt_id',ignoreDuplicates:true});
    if (prepared.error) throw new SandboxError('Checkout ready; email preview not saved. Retry the same booking.',503);
    const saved=await db.from('recurrente_qa_payment_email_previews').select('subject,html,delivery_status').eq('attempt_id',checkout.attemptId).single();
    if (saved.error || !saved.data) throw new SandboxError('Email preview unavailable.',503);
    return NextResponse.json({...checkout,subject:saved.data.subject,emailHtml:saved.data.html,emailStatus:saved.data.delivery_status});
  } catch(error) {
    return NextResponse.json({error:error instanceof SandboxError?error.message:'QA availability workflow failed.'},{status:error instanceof SandboxError?error.status:500});
  }
}
