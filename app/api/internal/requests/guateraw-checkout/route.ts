import { NextResponse } from 'next/server';
import { getAuthorizedAdminContext } from '@/app/lib/admin-auth';
import { supabaseAdmin } from '@/app/lib/supabase/server';
import { liveConfig, verifyMerchant, createLiveCheckout, isUuid, RecurrenteLiveError } from '@/app/lib/recurrente-live';
import { dispatchGuaterawPaymentEmail } from '@/app/lib/guateraw-payment-email';
export const runtime='nodejs';
type Attempt={id:string; request_id:string; base_cents:number; total_cents:number; checkout_id:string|null; checkout_url:string|null; status:string; created_at:string};
export async function POST(request:Request) {
 try {
   const config=liveConfig();
   if (request.headers.get('origin')!==new URL(request.url).origin) return NextResponse.json({error:'Forbidden origin'}, {status:403});
   const admin=await getAuthorizedAdminContext(request);
   if (!admin) return NextResponse.json({error:'Unauthorized'},{status:401});
   if (request.headers.get('content-type')?.split(';')[0]!=='application/json') return NextResponse.json({error:'JSON required'},{status:415});
   const body=await request.json().catch(()=>null);
   if (!isUuid(body?.id) || body?.availabilityReviewed!==true || !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(body?.confirmedDepartureTime??''))
     return NextResponse.json({error:'Confirma primero la disponibilidad y el horario.'},{status:422});
   await verifyMerchant(config);
   const started=await supabaseAdmin.rpc('guateraw_begin' as never,{p_request_id:body.id,p_account_id:config.accountId,p_departure_time:body.confirmedDepartureTime,p_actor:admin.actor} as never);
   if (started.error || !started.data) throw new RecurrenteLiveError('Reserva no elegible o pendiente de conciliación.',409);
   const a=started.data as unknown as Attempt;
   if (!Number.isSafeInteger(a.total_cents) || a.total_cents<500 || a.total_cents!==a.base_cents+Math.round(a.base_cents*0.12)) throw new RecurrenteLiveError('Importe de cotización inconsistente.',409);
   if (a.checkout_id && a.checkout_url) return NextResponse.json({checkoutUrl:a.checkout_url,totalCents:a.total_cents,emailStatus:await dispatchGuaterawPaymentEmail(a.id)});
   if (Date.now()-Date.parse(a.created_at)>23*60*60*1000) throw new RecurrenteLiveError('Revisa el intento pendiente en Recurrente antes de reintentar.',409);
   const checkout=await createLiveCheckout(config,{id:a.id,requestKind:'shuttle',requestId:a.request_id,totalCents:a.total_cents});
   const saved=await supabaseAdmin.rpc('guateraw_attach' as never,{p_attempt_id:a.id,p_checkout_id:checkout.id,p_checkout_url:checkout.checkoutUrl} as never);
   if(saved.error) throw new RecurrenteLiveError('Checkout pendiente de registrar; reintenta la misma reserva.');
   return NextResponse.json({checkoutUrl:checkout.checkoutUrl,totalCents:checkout.totalCents,emailStatus:await dispatchGuaterawPaymentEmail(a.id)}, {status:201});
 } catch(error) {
   return NextResponse.json({error:error instanceof RecurrenteLiveError?error.message:'Error preparando pago GuateRaw.'},{status:error instanceof RecurrenteLiveError?error.status:500});
 }
}
