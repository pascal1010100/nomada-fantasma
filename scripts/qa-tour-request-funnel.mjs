// Loopback-only QA. POST /api/reservations is intercepted and fulfilled locally;
// no POST ever reaches Next, Supabase, Plunk, Recurrente or Google.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.NF_PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.NF_QA_BASE_URL||'http://127.0.0.1:3110');
assert(['127.0.0.1','localhost'].includes(base.hostname));
const tours=[['san-pedro','altitude-diver'],['san-pedro','learn-to-dive'],['santiago','santiago-adventure'],['san-pedro','amanecer-indian-nose-rostro-maya'],['san-pedro','cabalgata-panoramica-san-pedro']];
const browser=await chromium.launch({headless:true,...(process.env.NF_CHROMIUM_PATH?{executablePath:process.env.NF_CHROMIUM_PATH}:{})});
const consentModes=process.env.NF_QA_TOUR_MODE==='denied'?['denied']:process.env.NF_QA_TOUR_MODE==='granted'?['granted']:['granted','denied'];
try{
 for(const consent of consentModes)for(const width of [320,390,1440])for(const lang of ['es','en']){
  const c=await browser.newContext({viewport:{width,height:width<500?812:900},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce',serviceWorkers:'block'});
  try{
   let escapedWrites=0,tracking=0,requests=[],failNext=false;
   await c.addInitScript(value=>{localStorage.setItem('nf_analytics_consent_v1',value);sessionStorage.setItem('nf-ghost-greeting-seen-v1','1')},consent);
   await c.route('**/*',r=>{
    const req=r.request(),u=new URL(req.url()),isTrack=/analytics|googletagmanager|\/insights\/|\/collect\b/i.test(u.href);
    if(isTrack){tracking++;return r.abort();}
    if(u.origin===base.origin&&u.pathname==='/api/reservations'&&req.method()==='POST'){
      requests.push(req.postDataJSON());
      if(failNext){failNext=false;return r.fulfill({status:429,contentType:'application/json',body:JSON.stringify({error:'QA raw private marker test@example.invalid'})});}
      return r.fulfill({status:201,contentType:'application/json',body:JSON.stringify({success:true,reservation:{id:'QA_PRIVATE_ID',status:'pending'},email:{sent:false,status:'not_requested'}})});
    }
    if(!['GET','HEAD'].includes(req.method())){escapedWrites++;return r.abort();}
    return u.origin===base.origin?r.continue():r.abort();
   });
   const p=await c.newPage();p.setDefaultTimeout(15000);
   const events=()=>p.evaluate(()=>Array.from(window.dataLayer??[],item=>Array.from(item)).filter(x=>x[0]==='event'));
   const funnel=async()=>(await events()).filter(x=>['tour_form_open','tour_form_start','tour_submit_attempt','tour_request_error','generate_lead'].includes(x[1]));
   for(const [town,slug]of tours){
    const path='/'+lang+'/rutas-magicas/lago-atitlan/'+town+'/tours/'+slug;
    const r=await p.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});assert.equal(r.status(),200);
    const form=p.locator('#tour-reservation form');await form.waitFor();assert.equal(await funnel().then(x=>x.length),0);
    if(consent==='granted')await p.waitForFunction(()=>Array.from(window.dataLayer??[],item=>Array.from(item)).some(x=>x[0]==='event'&&x[1]==='page_view'));
    const hero=p.locator('a[href="#tour-reservation"]').first();assert.match(await hero.innerText(),lang==='es'?/Consultar disponibilidad/:/Request availability/);
    // Repeat explicit open; it must be counted only once.
    await hero.click();await hero.click();await form.waitFor();
    const startEvents=await funnel();assert.deepEqual(startEvents.map(x=>x[1]),consent==='granted'?['tour_form_open']:[]);
    assert(await form.locator('button[type="submit"]').isDisabled());
    assert.match(await form.innerText(),lang==='es'?/Las condiciones de cambios y cancelación se confirman antes de pagar/:/Change and cancellation terms will be confirmed before payment/);
    assert(!/Cancelación gratuita|Free cancellation/.test(await form.innerText()));
    assert(await form.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    let expected={};
    if(slug==='cabalgata-panoramica-san-pedro'){
      const basic=form.locator('select[id$="-date"] option');const dates=await basic.evaluateAll(rows=>rows.map(x=>x.value));
      assert(dates.length>0&&dates.every(d=>[2,4].includes(new Date(d+'T12:00:00Z').getUTCDay())));
      assert.equal(await form.locator('select[id$="-time"]').inputValue(),'10:00');
      const options=form.locator('button[aria-pressed]');await options.nth(2).click();
      await form.locator('select[id$="-guests"]').selectOption('3');assert.match(await form.innerText(),/Q1,000/);
      assert.equal(await form.locator('select[id$="-time"]').count(),0);
      await options.nth(1).click();await form.locator('select[id$="-guests"]').selectOption('2');
      assert.match(await form.innerText(),lang==='es'?/Horario por confirmar/:/Time to be confirmed/);
      assert.equal(await form.locator('select[id$="-time"]').count(),0);
      expected={tourId:'00000000-0000-4000-8000-000000000001',totalPrice:1000,guests:2,bookingOptionId:'extended-split-private',time:undefined};
    }else if(slug==='amanecer-indian-nose-rostro-maya'){
      await form.locator('select[id$="-guests"]').selectOption('2');assert.match(await form.innerText(),/Q300/);
      expected={tourId:'00000000-0000-4000-8000-000000000002',totalPrice:300,guests:2,time:'04:00'};
    }else{
      assert.match(await form.innerText(),lang==='es'?/Precio por confirmar/:/Price to be confirmed/);
      const pax=form.locator('select[id$="-guests"]');
      if(slug==='santiago-adventure')assert.deepEqual(await pax.locator('option').evaluateAll(x=>x.map(o=>o.value)),['2']);
      else await pax.selectOption('2');
      expected={tourSlug:slug,totalPrice:null,guests:2,time:undefined};
    }
    const calendar=form.locator('input[id$="-date"]');
    if(await calendar.count()){
      const min=await calendar.getAttribute('min'),max=await calendar.getAttribute('max');
      assert(Math.round((Date.parse(max)-Date.parse(min))/86400000)>=89);
      await calendar.fill(max);assert.equal(await calendar.inputValue(),max);
      expected.date=max;
    }
    await form.locator('input[name="name"]').fill('Synthetic QA only');await form.locator('input[name="email"]').fill('test@example.invalid');await form.locator('input[name="phone"]').fill('+502 00000000');
    const submit=form.locator('button[type="submit"]');assert(await submit.isEnabled());assert.match(await submit.innerText(),lang==='es'?/Enviar solicitud de disponibilidad/:/Send availability request/);
    const prior=requests.length;
    if(slug==='altitude-diver'&&consent==='granted'){
      failNext=true;await submit.click();await form.getByRole('alert').waitFor();assert.equal(requests.length,prior+1);assert.deepEqual((await funnel()).map(x=>x[1]),['tour_form_open','tour_form_start','tour_submit_attempt','tour_request_error']);
      assert.equal((await funnel()).at(-1)[2].error_category,'rate_limited');
    }
    await submit.click();await p.waitForFunction(()=>document.querySelector('#tour-reservation [role="status"]')?.textContent?.match(/Solicitud recibida|Request received/i));
    assert(requests.length===prior+(slug==='altitude-diver'&&consent==='granted'?2:1));
    const payload=requests.at(-1);for(const [k,v]of Object.entries(expected))assert.equal(payload[k],v,k);
    assert.equal(payload.type,'tour');
    if(expected.tourSlug)assert.equal(payload.tourId,undefined);
    const got=await funnel();
    const expectedEvents=consent==='denied'?[]:slug==='altitude-diver'?['tour_form_open','tour_form_start','tour_submit_attempt','tour_request_error','tour_submit_attempt','generate_lead']:['tour_form_open','tour_form_start','tour_submit_attempt','generate_lead'];
    assert.deepEqual(got.map(x=>x[1]),expectedEvents);
    for(const ev of got){const safe={page_location:'https://nomadafantasma.com'+path,language:lang,service:'tour'};assert.deepEqual(ev[2],ev[1]==='tour_request_error'?{...safe,error_category:'rate_limited'}:safe);}
    assert(!JSON.stringify(await events()).includes('test@example.invalid'));assert(!JSON.stringify(await events()).includes('QA_PRIVATE_ID'));assert(!JSON.stringify(await events()).includes('Synthetic QA'));
    await p.waitForURL('**/reservas/confirmacion?*');
    assert(!(await events()).some(x=>String(x[2]?.page_location??'').includes('/reservas/confirmacion')));
   }
   assert.equal(escapedWrites,0);assert.equal(tracking,0);
   console.log('PASS',consent,width,lang,'5 tours, exact private-safe funnel, correct prices, timing, dates, mock-only requests',requests.length);
  }finally{await c.close()}
 }
}finally{await browser.close()}
