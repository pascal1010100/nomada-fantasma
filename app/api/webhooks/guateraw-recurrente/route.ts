import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/app/lib/supabase/server';
import { liveConfig, verifyWebhook, parseLivePayment, retrieveLiveCheckout, verifyMerchant, RecurrenteLiveError } from '@/app/lib/recurrente-live';
export const runtime='nodejs';
type Attempt={id:string;total_cents:number;account_id:string};
export async function POST(request:Request) {
 try {
   const config=liveConfig();
   if(Number(request.headers.get('content-length'))>262144) return NextResponse.json({error:'Payload too large'},{status:413});
   const raw=await request.text();
   if(Buffer.byteLength(raw)>262144) return NextResponse.json({error:'Payload too large'},{status:413});
   const messageId=verifyWebhook(raw,request.headers,config.webhookSecret);
   const event=parseLivePayment(raw,config.accountId);
   if(!event) return NextResponse.json({accepted:true,ignored:true});
   const found=await supabaseAdmin.from('guateraw_checkout_attempts' as never).select('*').eq('checkout_id',event.checkoutId).maybeSingle();
   if(found.error || !found.data) throw new RecurrenteLiveError('Checkout not associated.');
   const a=found.data as unknown as Attempt;
   if(a.account_id!==config.accountId || a.total_cents!==event.amountCents) throw new RecurrenteLiveError('Payment mismatch.',409);
   if(event.eventType==='intent.succeeded') {
     const checkout=await retrieveLiveCheckout(config,event.checkoutId,event.amountCents,a.id);
     if(checkout.status!=='paid') throw new RecurrenteLiveError('Provider has not confirmed payment.');
   } else { await verifyMerchant(config); }
   const applied=await supabaseAdmin.rpc('guateraw_apply' as never,{p_message_id:messageId,p_checkout_id:event.checkoutId,p_intent_id:event.intentId,p_event_type:event.eventType,p_amount:event.amountCents} as never);
   if(applied.error) throw new RecurrenteLiveError('Unable to durably apply event.');
   return NextResponse.json({accepted:true,result:applied.data});
 } catch(error) {
   return NextResponse.json({error:error instanceof RecurrenteLiveError?error.message:'Webhook processing failed.'},{status:error instanceof RecurrenteLiveError?error.status:500});
 }
}
