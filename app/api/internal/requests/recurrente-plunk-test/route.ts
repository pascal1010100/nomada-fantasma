import {NextResponse} from 'next/server';
import {getAuthorizedAdminContext} from '@/app/lib/admin-auth';
import {getQaStore} from '@/app/lib/recurrente-qa-store';
import {sandboxConfig} from '@/app/lib/recurrente-sandbox';

export const runtime='nodejs';
const FIXTURE='b7840000-0000-4000-8000-000000000002';
const RECIPIENT='josemanu0885@gmail.com';
export async function POST(request: Request) {
  try {
    sandboxConfig();
    if(process.env.RECURRENTE_QA_SUPABASE_URL!=='https://crvuouojfbhhmjamhdax.supabase.co' || process.env.NEXT_PUBLIC_SUPABASE_URL!==process.env.RECURRENTE_QA_SUPABASE_URL) return NextResponse.json({error:'QA isolation required'},{status:403});
    const origin=request.headers.get('origin');
    if(origin && origin!==new URL(request.url).origin) return NextResponse.json({error:'Forbidden origin'},{status:403});
    if(!await getAuthorizedAdminContext(request)) return NextResponse.json({error:'Unauthorized'},{status:401});
    const body=await request.json().catch(()=>null);
    if(body?.id!==FIXTURE || body?.sendTest!==true) return NextResponse.json({error:'Only the authorized fictional test is permitted'},{status:422});
    const key=process.env.PLUNK_QA_SECRET_KEY;
    if(!key?.startsWith('sk_')) return NextResponse.json({error:'Temporary Plunk key not configured'},{status:503});
    const db=getQaStore();
    const {data:preview,error}=await db.from('recurrente_qa_payment_email_previews').select('attempt_id,subject,html,total_amount_cents,checkout_url,delivery_status').eq('request_id',FIXTURE).single();
    if(error||!preview||preview.total_amount_cents!==156800||preview.delivery_status!=='preview_only'||preview.checkout_url!=='https://app.recurrente.com/checkout-session/ch_s9wsm8gpb0edsjsk'||!preview.html.includes('Talanquera')||!preview.html.includes('20:00')) return NextResponse.json({error:'QA preview validation failed'},{status:409});
    // Claim once before contacting provider. A timeout is not a reason to blindly resend.
    const claim=await db.from('recurrente_qa_plunk_tests').insert({attempt_id:preview.attempt_id,recipient:RECIPIENT,delivery_status:'sending'}).select('attempt_id').single();
    if(claim.error) {
      const existing=await db.from('recurrente_qa_plunk_tests').select('delivery_status,provider_message_id').eq('attempt_id',preview.attempt_id).maybeSingle();
      return NextResponse.json({status:existing.data?.delivery_status??'blocked',messageId:existing.data?.provider_message_id??null,duplicate:true},{status:existing.data?.delivery_status==='queued'?200:409});
    }
    const html=String(preview.html).replace(/<body[^>]*>/i,(match: string)=>match+'<div style="padding:14px;text-align:center;background:#fff3cd;color:#713f12;font-weight:bold">PRUEBA INTERNA · Reserva ficticia · No realizar pagos reales</div>');
    let response:Response;
    try{response=await fetch('https://next-api.useplunk.com/v1/send',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'nf-qa-plunk-'+preview.attempt_id},body:JSON.stringify({from:{name:'Nómada Fantasma',email:'reservas@nomadafantasma.com'},to:RECIPIENT,subject:'[PRUEBA] '+preview.subject,body:html}),signal:AbortSignal.timeout(15000)});}
    catch{await db.from('recurrente_qa_plunk_tests').update({delivery_status:'uncertain'}).eq('attempt_id',preview.attempt_id);return NextResponse.json({error:'Uncertain outcome — check Plunk Activity, do not resend'},{status:502});}
    const result=await response.json().catch(()=>null);
    const entry=result?.data?.emails?.[0];
    const accepted=response.ok&&result?.success===true&&entry?.status==='queued'&&typeof entry.email==='string';
    const status=accepted?'queued':response.status>=500?'uncertain':'failed';
    const saved=await db.from('recurrente_qa_plunk_tests').update({delivery_status:status,provider_message_id:accepted?entry.email:null,http_status:response.status}).eq('attempt_id',preview.attempt_id);
    if(saved.error) return NextResponse.json({error:'Check Plunk Activity before any retry'},{status:502});
    return NextResponse.json({status,messageId:accepted?entry.email:null},{status:accepted?200:502});
  }catch{return NextResponse.json({error:'QA test unavailable'},{status:503});}
}
