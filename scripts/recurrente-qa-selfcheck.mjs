import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {
  fixedTotalCents, sandboxConfig, createSandboxCheckout, verifySandbox,
  parseSandboxPayment, verifyWebhook, retrieveSandboxCheckout
} from '../app/lib/recurrente-sandbox.ts';

const config = { secret: 'sk_test_fixture_do_not_use', sandboxId: 'sbx_fixture' };
const attemptId = 'c5a8dbec-b89d-4ad5-a3cb-baa4bdca075b';
const requestId = 'd2c33fb3-4916-4bf3-8bea-d38a54cfc358';
const base = { RECURRENTE_QA_ENABLED:'true', RECURRENTE_SECRET_KEY:config.secret, RECURRENTE_SANDBOX_ID:config.sandboxId };
assert.deepEqual(sandboxConfig(base), config);
assert.throws(() => sandboxConfig({...base, VERCEL_ENV:'production'}));
assert.throws(() => sandboxConfig({...base, RECURRENTE_SECRET_KEY:'sk_live_fixture'}));
assert.throws(() => sandboxConfig({...base, RECURRENTE_QA_ENABLED:'false'}));
assert.equal(fixedTotalCents(78400), 78400);
assert.equal(fixedTotalCents(500), 500);
assert.throws(() => fixedTotalCents(0));
assert.throws(() => fixedTotalCents(300));
assert.throws(() => fixedTotalCents(12.3));

const checkout = { id:'ch_fixture', total_in_cents:78400, currency:'GTQ', live_mode:false,
  status:'unpaid', checkout_url:'https://app.recurrente.com/checkout-session/ch_fixture',
  metadata:{nf_qa_attempt_id:attemptId} };
const calls=[];
const fakeFetch = async (url, init) => {
  calls.push([url,init]);
  if(url.endsWith('/test')) return Response.json({environment:'sandbox',sandbox_id:config.sandboxId});
  if(url.endsWith('/checkouts')) return Response.json(checkout,{status:201});
  if(url.endsWith('/checkouts/ch_fixture')) return Response.json({...checkout,status:'paid'});
  return new Response(null,{status:404});
};
const result = await createSandboxCheckout(config,{id:attemptId,requestKind:'shuttle',requestId,totalCents:78400},fakeFetch);
assert.equal(result.id,'ch_fixture');
assert.equal(calls[1][1].headers['Idempotency-Key'],'nf-qa-'+attemptId);
const body=JSON.parse(calls[1][1].body);
assert.equal(body.items[0].amount_in_cents,78400);
assert.deepEqual(body.items[0].payment_method_types,['card']);
assert.equal(body.items[0].has_dynamic_pricing,false);
assert.equal(body.items[0].quantity,1);
assert.equal(body.metadata.nf_request_id,requestId);
assert.equal((await retrieveSandboxCheckout(config,'ch_fixture',78400,attemptId,fakeFetch)).status,'paid');
await assert.rejects(verifySandbox(config, async()=>Response.json({environment:'live',sandbox_id:config.sandboxId})));
await assert.rejects(createSandboxCheckout(config,{id:attemptId,requestKind:'shuttle',requestId,totalCents:78400},
  async url=>url.endsWith('/test') ? Response.json({environment:'sandbox',sandbox_id:config.sandboxId}) :
  Response.json({...checkout,live_mode:true})));
await assert.rejects(createSandboxCheckout(config,{id:attemptId,requestKind:'shuttle',requestId,totalCents:78400},
  async url=>url.endsWith('/test') ? Response.json({environment:'sandbox',sandbox_id:config.sandboxId}) :
  Response.json({...checkout,total_in_cents:1})));

const raw=JSON.stringify({type:'payment',event_type:'intent.succeeded',status:'succeeded',id:'in_fixture',
  sandbox_id:config.sandboxId,amount_in_cents:78400,currency:'GTQ',checkout:{id:'ch_fixture',live_mode:false}});
const bytes=Buffer.alloc(32,7);
const secret='whsec_'+bytes.toString('base64');
const now=1700000000000, timestamp=String(now/1000), messageId='msg_fixture';
const sig=createHmac('sha256',bytes).update(messageId+'.'+timestamp+'.'+raw).digest('base64');
const headers=new Headers({'svix-id':messageId,'svix-timestamp':timestamp,'svix-signature':'v1,'+sig});
assert.equal(verifyWebhook(raw,headers,secret,now),messageId);
assert.throws(()=>verifyWebhook(raw+' ',headers,secret,now));
assert.throws(()=>verifyWebhook(raw,headers,secret,now+301000));
assert.equal(parseSandboxPayment(raw,config.sandboxId).checkoutId,'ch_fixture');
assert.throws(()=>parseSandboxPayment(raw,'sbx_wrong'));
assert.throws(()=>parseSandboxPayment(raw.replace('78400','10'),config.sandboxId));
assert.equal(parseSandboxPayment(JSON.stringify({event_type:'payment_intent.succeeded'}),config.sandboxId),null);
console.log('PASS: environment gating, pricing, checkout idempotency, provider verification, webhook signature, replay window and payload validation.');
