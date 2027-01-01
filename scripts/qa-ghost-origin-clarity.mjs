// Loopback-only; no booking, communication, payment, or analytics requests.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.NF_PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.NF_QA_BASE_URL||'http://127.0.0.1:3110');assert(['127.0.0.1','localhost'].includes(base.hostname));
const browser=await chromium.launch({headless:true,...(process.env.NF_CHROMIUM_PATH?{executablePath:process.env.NF_CHROMIUM_PATH}:{})});
const single=process.env.NF_QA_SINGLE_ORIGIN==='1';
try{
 for(const width of [320,390,1440])for(const locale of ['es','en']){
  const c=await browser.newContext({viewport:{width,height:width<500?812:900},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce'});
  try{
   let writes=0,analytics=0;
   await c.addInitScript(()=>{localStorage.setItem('nf_analytics_consent_v1','denied');sessionStorage.setItem('nf-ghost-greeting-seen-v1','1')});
   await c.route('**/*',r=>{const req=r.request(),url=new URL(req.url());if(!['GET','HEAD'].includes(req.method()))writes++;if(/google-analytics|googletagmanager|vercel-insights/.test(url.href))analytics++;return url.origin===base.origin&&['GET','HEAD'].includes(req.method())?r.continue():r.abort()});
   const p=await c.newPage();p.setDefaultTimeout(15000);
   const trigger=p.locator('[data-ghost-guide-trigger]'),panel=p.locator('#quick-contact-panel'),wizard=panel.locator('[data-ghost-shuttle-guide]'),interest=panel.locator('[data-ghost-interest="shuttles"]'),question=wizard.locator('[data-ghost-shuttle-question]'),unselected=wizard.locator('[data-ghost-origin-unselected]'),context=wizard.locator('[data-ghost-origin-context]'),change=wizard.locator('[data-ghost-change-origin]'),date=wizard.locator('[data-ghost-trip-date]'),origin=k=>wizard.locator('[data-ghost-shuttle-place="'+k+'"]');
   const visit=path=>p.goto(new URL('/'+locale+path,base).href,{waitUntil:'domcontentloaded'});
   const open=async()=>{await trigger.click();await panel.waitFor()};
   const close=async()=>{await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});assert(await trigger.evaluate(el=>document.activeElement===el))};
   const checkGeneric=async()=>{await unselected.waitFor();assert.match(await question.innerText(),locale==='es'?/Desde dónde salís/:/Where are you leaving from/);assert.equal(await context.count(),0);assert.equal(await date.count(),0);assert(await origin('san-pedro-la-laguna').isVisible());if(single)assert.equal(await wizard.locator('[data-ghost-shuttle-place]').count(),1);else assert(await wizard.locator('[data-ghost-shuttle-place]').count()>1);assert(!decodeURIComponent(await panel.locator('[data-ghost-contact-action]').getAttribute('href')).includes('San Pedro La Laguna'));};
   for(const path of ['', '/shuttles', '/rutas-magicas']){
    await visit(path);await open();await interest.waitFor();await interest.focus();await p.keyboard.press('Enter');await wizard.waitFor();await checkGeneric();
    await origin('san-pedro-la-laguna').click();assert.equal(await context.getAttribute('data-ghost-origin-context'),'chosen');await change.click();await checkGeneric();
    await origin('san-pedro-la-laguna').click();await wizard.locator('[data-ghost-shuttle-back]').click();await checkGeneric();await close();
    await open();await interest.click();await checkGeneric();await close();
   }
   if(!single){
    // Town-specific entry inherits only clear current origin; distinct generic button does not.
    await visit('/rutas-magicas/lago-atitlan/san-pedro');await open();await interest.waitFor();assert.match(await interest.innerText(),/San Pedro/);await interest.click();
    await context.waitFor();assert.equal(await context.getAttribute('data-ghost-origin-context'),'inherited');assert.match(await wizard.innerText(),/San Pedro/);assert.equal(await unselected.count(),0);await change.click();await checkGeneric();await close();
    await open();await panel.locator('[data-ghost-other-origin]').click();await checkGeneric();await close();
    // Route detail inherits the actual current service and provides direct origin change.
    await visit('/shuttles/san-pedro-la-laguna-to-lanquin-semuc-champey');await open();await date.waitFor();assert.equal(await context.getAttribute('data-ghost-origin-context'),'inherited');assert.match(await wizard.innerText(),/Lanquín/);await change.click();await checkGeneric();await close();
   }
   assert.equal(writes,0);assert.equal(analytics,0);console.log('PASS',single?'single-published-origin':'multi-origin',width,locale,'no generic default, travel origin selected manually, reset/back/reopen, contextual inheritance explicit');
  }finally{await c.close()}
 }
}finally{await browser.close()}
