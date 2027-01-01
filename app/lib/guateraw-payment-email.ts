import { supabaseAdmin } from '@/app/lib/supabase/server';
import { buildCustomerActionEmail,sendManualCustomerEmail } from '@/app/lib/email';
import { liveConfig,RecurrenteLiveError } from '@/app/lib/recurrente-live';
import type { Database } from '@/types/database.types';
type Booking=Database['public']['Tables']['shuttle_bookings']['Row'] & { customer_locale?:string|null };
type Attempt={id:string;request_id:string;checkout_url:string;total_cents:number;departure_time:string;trip_date:string;pickup:string|null;recipient:string;status:string};
export async function dispatchGuaterawPaymentEmail(attemptId:string) {
 liveConfig();
 if (!process.env.PLUNK_SECRET_KEY || process.env.RECURRENTE_GUATERAW_EMAIL_ENABLED!=='true') return 'pending';
 const attemptResult=await supabaseAdmin.from('guateraw_checkout_attempts' as never).select('*').eq('id',attemptId).single();
 const a=attemptResult.data as unknown as Attempt;
 if(attemptResult.error || !a || a.status!=='ready') return 'needs_review';
 const bookingResult=await supabaseAdmin.from('shuttle_bookings').select('*').eq('id',a.request_id).single();
 const b=bookingResult.data as Booking|null;
 const recipient=b?.customer_email?.trim().toLowerCase();
 if(bookingResult.error || !b || b.status!=='processing' || b.payment_status!=='payment_requested' || b.payment_amount!==a.total_cents/100 || recipient!==a.recipient || b.travel_date!==a.trip_date || b.pickup_location!==a.pickup || !recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient) || /@example\.(?:com|org|net)$/.test(recipient)) return 'needs_review';
 const locale=b.customer_locale==='en'?'en':'es';
 const {subject,react}=buildCustomerActionEmail({template:'payment_instructions',locale,customerName:b.customer_name,kind:'shuttle',serviceName:b.route_origin+' → '+b.route_destination,date:a.trip_date,travelers:b.passengers,price:a.total_cents/100,priceLabelOverride:locale==='en'?'Final total':'Total final',requestId:b.id,travelTime:a.departure_time,pickupLocation:a.pickup??undefined,paymentOptions:[{title:'Recurrente',details:[locale==='en'?'Secure payment · fixed total':'Pago seguro · precio final fijo'],ctaLabel:locale==='en'?'Pay securely':'Pagar de forma segura',ctaHref:a.checkout_url,isPrimary:true}]});
 // A durable compare-and-set permits only one sender. Never reset dispatching automatically:
 // a crash after provider acceptance could otherwise resend the same customer email.
 const claim=await supabaseAdmin.from('guateraw_payment_outbox' as never).update({subject,delivery_status:'dispatching'} as never).eq('attempt_id',attemptId).eq('recipient',recipient).eq('delivery_status','pending').select('attempt_id').maybeSingle();
 if(claim.error) throw new RecurrenteLiveError('No se pudo reclamar correo pendiente.');
 if(!claim.data) {
   const existing=await supabaseAdmin.from('guateraw_payment_outbox' as never).select('delivery_status').eq('attempt_id',attemptId).maybeSingle();
   return (existing.data as unknown as {delivery_status?:string}|null)?.delivery_status??'needs_review';
 }
 let status='needs_review', providerId:string|null=null;
 try {
   const result=await sendManualCustomerEmail({to:recipient,subject,react,label:'guateraw_payment_instructions'});
   if(result.success && result.id && !result.id.startsWith('simulated_')) {status='queued';providerId=result.id;}
 } catch { /* ambiguous outcomes require reconciliation, not resend */ }
 const recorded=await supabaseAdmin.from('guateraw_payment_outbox' as never).update({delivery_status:status,provider_message_id:providerId} as never).eq('attempt_id',attemptId).eq('delivery_status','dispatching');
 if(recorded.error) throw new RecurrenteLiveError('Correo pendiente de conciliación; no reenviar automáticamente.');
 return status;
}
