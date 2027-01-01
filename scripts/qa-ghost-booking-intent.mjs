// Isolated loopback-only guided booking QA. Never submit a live request.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.NF_PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.NF_QA_BASE_URL||'http://127.0.0.1:3110');
assert(['127.0.0.1','localhost'].includes(base.hostname));
const browser=await chromium.launch({headless:true,...(process.env.NF_CHROMIUM_PATH?{executablePath:process.env.NF_CHROMIUM_PATH}:{})});
const nextDay=(date,weekday)=>{const d=new Date(date+'T12:00:00Z');while(d.getUTCDay()!==weekday)d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10);};
try{
 for(const width of [320,390,768,1440])for(const locale of ['es','en']){
  const c=await browser.newContext({viewport:{width,height:width<500?812:900},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce'});
  try{
   let writes=0,analytics=0;
   await c.addInitScript(()=>{localStorage.setItem('nf_analytics_consent_v1','denied');sessionStorage.setItem('nf-ghost-greeting-seen-v1','1');});
   await c.route('**/*',route=>{const req=route.request(),url=new URL(req.url());if(!['GET','HEAD'].includes(req.method()))writes++;if(/google-analytics|googletagmanager|vercel-insights/.test(url.href))analytics++;return url.origin===base.origin&&['GET','HEAD'].includes(req.method())?route.continue():route.abort();});
   const p=await c.newPage();p.setDefaultTimeout(15000);
   const trigger=p.locator('[data-ghost-guide-trigger]'),panel=p.locator('#quick-contact-panel'),wizard=panel.locator('[data-ghost-shuttle-guide]'),primary=panel.locator('[data-ghost-primary-action]'),date=wizard.locator('[data-ghost-trip-date]'),pax=wizard.locator('[data-ghost-trip-passengers]'),request=panel.locator('[data-ghost-trip-request]'),dialog=p.getByRole('dialog');
   const choose=k=>wizard.locator('[data-ghost-shuttle-place="'+k+'"]').click();
   const back=()=>wizard.locator('[data-ghost-shuttle-back]').click();
   const visit=(route)=>p.goto(new URL('/'+locale+route,base).href,{waitUntil:'domcontentloaded'});
   const open=async()=>{await trigger.click();await panel.waitFor();};
   const contact=async()=>decodeURIComponent(await panel.locator('[data-ghost-contact-action]').getAttribute('href'));
   const start=async()=>{await panel.locator('[data-ghost-interest="shuttles"]').click();await wizard.waitFor();};
   const enterTrip=async(d,n)=>{await date.fill(d);await pax.selectOption(String(n));assert(await request.isEnabled());};
   const readModal=async(d,n,route,schedule)=>{await panel.waitFor({state:'hidden'});await dialog.waitFor();await p.waitForFunction(()=>document.querySelector('[role="dialog"]')?.contains(document.activeElement));assert.match(await dialog.innerText(),route);assert.equal(await dialog.locator('input[type="date"]').inputValue(),d);assert.equal(await dialog.locator('select').last().inputValue(),String(n));assert.match(await dialog.locator('select').first().inputValue(),schedule);await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert(await trigger.evaluate(el=>document.activeElement===el));};
   // Home → published direction → single actual service defaults → trip details.
   await visit('');await open();await start();await choose('san-pedro-la-laguna');await choose('lanquin-semuc-champey');await date.waitFor();assert.match(await contact(),/Lanquín/);assert(await request.isDisabled());
   assert.equal(await panel.locator('[data-ghost-action-footer] [data-ghost-trip-request]').count(),1);assert.equal(await wizard.locator('[data-ghost-trip-request]').count(),0);
   const visibleBox=await request.boundingBox(),panelBox=await panel.boundingBox();assert(visibleBox&&panelBox&&visibleBox.y>=panelBox.y&&visibleBox.y+visibleBox.height<=panelBox.y+panelBox.height+.5,'Sticky request must be visible without scrolling');
   assert(await request.evaluate(el=>{const r=el.getBoundingClientRect(),target=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return target===el||el.contains(target);}), 'Request is covered');
   const future=await date.getAttribute('min');await enterTrip(future,3);
   await request.focus();await p.keyboard.press('Enter');await readModal(future,3,/Lanquín/,/20:00/);
   // Current detail defaults to current true service, change journey clears selections.
   await visit('/shuttles/san-pedro-la-laguna-to-lanquin-semuc-champey');await open();await date.waitFor();assert.equal(await date.inputValue(),'');await enterTrip(future,2);
   await back();await wizard.locator('[data-ghost-service="san-pedro-lanquin-night"]').waitFor();await back();assert(!/Lanquín/.test(await contact()));await back();await choose('panajachel-atitlan');await choose('flores');
   assert.equal(await wizard.locator('[data-ghost-service]').count(),2);assert(!/Lanquín/.test(await contact()));assert.match(await contact(),/Flores/);
   await wizard.locator('[data-ghost-service="catalog-pana-flores-luxury"]').click();await date.waitFor();assert.equal(await date.inputValue(),'');assert.equal(await pax.inputValue(),'1');assert.match(await wizard.innerText(),locale==='es'?/Lujo/:/Luxury/);await enterTrip(future,2);await request.click();await readModal(future,2,/Flores/,/16:00/);
   // Restricted published operating dates: Friday invalid, Thursday/Sunday valid.
   await visit('/shuttles');await open();await start();await choose('san-pedro-la-laguna');await choose('chichicastenango-market');await date.waitFor();
   await date.fill(nextDay(future,5));assert(await request.isDisabled());await wizard.getByRole('alert').waitFor();
   await date.fill(nextDay(future,4));assert(await request.isEnabled());
   await date.fill(nextDay(future,0));assert(await request.isEnabled());await wizard.locator('[data-ghost-shuttle-cancel]').click();assert.equal(await wizard.count(),0);
   // No matching search doesn't invent any reservation; ordinary card modal unchanged.
   await panel.locator('[data-ghost-search]').fill('nonexistent-travel-destination');assert.equal(await primary.count(),0);assert.equal(await dialog.count(),0);
   await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
   await visit('/shuttles/san-pedro-la-laguna-to-lanquin-semuc-champey');await p.locator('[data-shuttle-card]').first().getByRole('button').click();await dialog.waitFor();assert.equal(await dialog.locator('input[type="date"]').inputValue(),'');assert.equal(await dialog.locator('select').last().inputValue(),'1');await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
   assert.equal(writes,0);assert.equal(analytics,0);console.log('PASS',width,locale,'guided single, existing modal, variant, departure/date/passengers, Thursday/Sunday, reset, no match, zero writes');
  }finally{await c.close();}
 }
}finally{await browser.close();}
