import { describe,it,expect,vi } from 'vitest';
import { liveConfig,verifyMerchant,createLiveCheckout,parseLivePayment } from './recurrente-live';
const config={secret:'sk_live_fake',accountId:'ac_ugu8pnjj',webhookSecret:'whsec_'+Buffer.alloc(32).toString('base64')};
const env={VERCEL_ENV:'production',RECURRENTE_GUATERAW_ENABLED:'true',RECURRENTE_GUATERAW_ACCOUNT_ID:config.accountId,RECURRENTE_GUATERAW_LIVE_KEY:config.secret,RECURRENTE_GUATERAW_WEBHOOK_SECRET:config.webhookSecret};
const identity={environment:'live',account_id:config.accountId};
const attempt={id:'11111111-1111-1111-1111-111111111111',requestId:'22222222-2222-2222-2222-222222222222',requestKind:'shuttle' as const,totalCents:78400};
describe('GuateRaw live adapter (no network)',()=>{
 it('fails closed in all non-production or unconfigured contexts',()=>{
   expect(()=>liveConfig({})).toThrow(); expect(()=>liveConfig({...env,VERCEL_ENV:'preview'})).toThrow();
   expect(()=>liveConfig({...env,RECURRENTE_GUATERAW_ACCOUNT_ID:'ac_xjghspn4'})).toThrow();
   expect(()=>liveConfig({...env,RECURRENTE_GUATERAW_LIVE_KEY:'sk_test_fake'})).toThrow();
   expect(liveConfig(env)).toEqual(config);
 });
 it('rejects account mismatch before a checkout POST',async()=>{
   const fetcher=vi.fn(async()=>Response.json({...identity,account_id:'ac_other'}));
   await expect(createLiveCheckout(config,attempt,fetcher as typeof fetch)).rejects.toThrow('Merchant');
   expect(fetcher).toHaveBeenCalledTimes(1);
 });
 it('uses an exact amount and stable idempotency key',async()=>{
   const fetcher=vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json(identity)).mockResolvedValueOnce(Response.json({id:'ch_fixture',live_mode:true,currency:'GTQ',total_in_cents:78400,status:'open',metadata:{nf_attempt_id:attempt.id},checkout_url:'https://app.recurrente.com/checkout-session/ch_fixture'}));
   expect((await createLiveCheckout(config,attempt,fetcher)).totalCents).toBe(78400);
   const options=fetcher.mock.calls[1][1]!;
   expect((options.headers as Record<string,string>)['Idempotency-Key']).toBe('nf-live-'+attempt.id);
   const body=JSON.parse(options.body as string);
   expect(body.items[0]).toMatchObject({amount_in_cents:78400,has_dynamic_pricing:false,currency:'GTQ'});
 });
 it('denies sandbox identity and sandbox events',async()=>{
   const fetcher=vi.fn(async()=>Response.json({environment:'sandbox',account_id:config.accountId}));
   await expect(verifyMerchant(config,fetcher as typeof fetch)).rejects.toThrow();
   expect(()=>parseLivePayment(JSON.stringify({event_type:'intent.succeeded',sandbox_id:'sbx_fixture',live_mode:false}),config.accountId)).toThrow();
 });
});
