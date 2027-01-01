// Loopback-only. Preview queues analytics locally. Reservation response is
// intercepted in the browser, never delivered to Supabase or a real API.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.NF_PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.NF_QA_BASE_URL||'http://127.0.0.1:3110');
assert(['127.0.0.1','localhost'].includes(base.hostname));
const browser=await chromium.launch({headless:true,...(process.env.NF_CHROMIUM_PATH?{executablePath:process.env.NF_CHROMIUM_PATH}:{})});
const route='/shuttles/san-pedro-la-laguna-to-lanquin-semuc-champey';
const relevant=new Set(['ghost_open','ghost_result_selected','ghost_availability_open','generate_lead']);
try {
 for(const locale of ['es','en'])for(const consent of ['denied','granted']){
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  try {
   await c.addInitScript(value=>{
    localStorage.setItem('nf_analytics_consent_v1',value);sessionStorage.setItem('nf-ghost-greeting-seen-v1','1');
   },consent);
   let mocked=0,unexpectedWrites=0,providerRequests=0;
   await c.route('**/*',async r=>{
    const req=r.request(),url=new URL(req.url());
    if(/google-analytics|googletagmanager|vercel-insights/.test(url.href))providerRequests++;
    if(url.origin===base.origin&&req.method()==='POST'&&url.pathname==='/api/shuttles/reserve'){
     mocked++;
     // Verify existing guest request shape without persisting or forwarding it.
     const body=req.postDataJSON();assert.equal(body.routeId,'san-pedro-lanquin-night');assert.equal(body.customerEmail,'ghost-qa@example.invalid');
     return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({email:{status:'not_requested'}})});
    }
    if(!['GET','HEAD'].includes(req.method()))unexpectedWrites++;
    return url.origin===base.origin&&['GET','HEAD'].includes(req.method())?r.continue():r.abort();
   });
   const p=await c.newPage();p.setDefaultTimeout(15000);
   const trigger=p.locator('[data-ghost-guide-trigger]'),panel=p.locator('#quick-contact-panel'),wizard=panel.locator('[data-ghost-shuttle-guide]'),dialog=p.getByRole('dialog');
   const open=async()=>{await trigger.click();await panel.waitFor()};
   const events=async()=> (await p.evaluate(()=>Array.from(window.dataLayer??[]).map(item=>Array.from(item)).filter(item=>item[0]==='event'))).filter(item=>relevant.has(item[1]));
   const waitEvent=async(name)=>{if(consent==='granted')await p.waitForFunction(name=>(window.dataLayer??[]).some(row=>row[0]==='event'&&row[1]===name),name)};
   const initial=base.origin+'/'+locale;
   await p.goto(initial,{waitUntil:'domcontentloaded'});
   if(consent==='granted')await p.waitForFunction(()=>(window.dataLayer??[]).some(row=>row[0]==='event'&&row[1]==='page_view'));
   assert.equal(await p.locator('#nf-google-analytics').count(),0);
   await open();await waitEvent('ghost_open');
   await panel.locator('[data-ghost-search]').fill('PRIVATE-QUERY-ghost-qa@example.invalid');
   await panel.locator('[data-ghost-search-clear]').click();
   await panel.locator('[data-ghost-interest="shuttles"]').click();
   await wizard.locator('[data-ghost-shuttle-place="san-pedro-la-laguna"]').click();
   await wizard.locator('[data-ghost-shuttle-place="lanquin-semuc-champey"]').click();
   await waitEvent('ghost_result_selected');
   const date=wizard.locator('[data-ghost-trip-date]');
   await date.waitFor();const selectedDate=await date.getAttribute('min');await date.fill(selectedDate);
   await wizard.locator('[data-ghost-trip-passengers]').selectOption('2');
   await panel.locator('[data-ghost-trip-request]').click();
   await dialog.waitFor();await waitEvent('ghost_availability_open');
   assert.equal(await dialog.locator('input[type="date"]').inputValue(),selectedDate);
   assert.equal(await dialog.locator('select').last().inputValue(),'2');
   assert(!((await events()).some(item=>item[1]==='generate_lead')));
   await dialog.getByLabel(locale==='es'?'Nombre Completo':'Full Name').fill('PRIVATE QA NAME');
   await dialog.getByLabel(locale==='es'?'Email de Contacto':'Contact Email').fill('ghost-qa@example.invalid');
   await dialog.getByLabel('WhatsApp').fill('50200000000');
   await dialog.getByRole('button',{name:locale==='es'?'Solicitar Reserva':'Request Booking'}).click();
   await p.waitForFunction(()=>!document.querySelector('[role="dialog"] form'));
   await waitEvent('generate_lead');
   assert.equal(mocked,1);assert.equal(unexpectedWrites,0);assert.equal(providerRequests,0);
   const out=await events();
   if(consent==='denied')assert.deepEqual(out,[]);
   else {
    const context={page_location:'https://nomadafantasma.com/'+locale,language:locale};
    assert.deepEqual(out,[
     ['event','ghost_open',{...context,ghost_context:'home'}],
     ['event','ghost_result_selected',{...context,service:'shuttle',selection_source:'guided'}],
     ['event','ghost_availability_open',{...context,service:'shuttle'}],
     ['event','generate_lead',{...context,service:'shuttle',route_id:'san-pedro-lanquin-night',request_origin:'ghost'}],
    ]);
    assert(!JSON.stringify(out).includes('PRIVATE'));assert(!JSON.stringify(out).includes('ghost-qa@example.invalid'));
    assert(!JSON.stringify(out).includes('50200000000'));assert(!JSON.stringify(out).includes(selectedDate));
   }
   // Fresh view: a regular result click is a selection, not a booking.
   await p.goto(initial,{waitUntil:'domcontentloaded'});await open();
   await panel.locator('[data-ghost-search]').fill('Lanquín');
   const result=panel.locator('[data-ghost-search-result="shuttle"]');
   await result.first().waitFor();await result.first().click();await p.waitForURL(base.origin+'/'+locale+route);
   const selected=await events();
   if(consent==='granted'){
    assert.equal(selected.filter(e=>e[1]==='ghost_result_selected').length,1);
    assert.equal(selected.find(e=>e[1]==='ghost_result_selected')[2].selection_source,'search');
   }else assert.deepEqual(selected,[]);
   assert.equal(mocked,1);assert.equal(providerRequests,0);
   console.log('PASS',locale,consent,'exact local funnel, guest form, search selection, no PII and no external analytics/booking traffic');
  } finally {await c.close()}
 }
}finally{await browser.close()}
