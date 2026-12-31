// Read-only local fixture with actual published route IDs and synthetic QA schedule data.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)(process.env.NF_PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.NF_QA_BASE_URL||'http://127.0.0.1:3110');assert(['127.0.0.1','localhost'].includes(base.hostname));
const output=process.env.NF_QA_OUTPUT||'test-results/ghost-relations';await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.NF_CHROMIUM_PATH?{executablePath:process.env.NF_CHROMIUM_PATH}:{})});
try{
 for(const [width,locale] of [[390,'es'],[1440,'en']]){
  const ctx=await browser.newContext({viewport:{width,height:844},hasTouch:width<500,isMobile:width<500,reducedMotion:'reduce'});
  try{
   await ctx.route('**/*',r=>new URL(r.request().url()).origin===base.origin&&['GET','HEAD'].includes(r.request().method())?r.continue():r.abort());
   const p=await ctx.newPage(),panel=p.locator('#quick-contact-panel'),relative=panel.locator('[data-ghost-related]'),reason=panel.locator('[data-ghost-relation]'),next=panel.locator('[data-ghost-feature-next]');
   const visit=async path=>{const r=await p.goto(new URL('/'+locale+path,base).href,{waitUntil:'domcontentloaded'});assert.equal(r.status(),200);};
   const open=async()=>{await p.locator('[data-ghost-guide-trigger]').click();await panel.waitFor();};
   await visit('/shuttles/san-pedro-la-laguna-to-antigua-guatemala');await open();
   await relative.waitFor();assert.equal(await reason.getAttribute('data-ghost-relation'),'onward');assert.match(await relative.getAttribute('href'),/antigua-guatemala-to-ciudad-de-guatemala-aeropuerto$/);
   assert.notEqual(await relative.getAttribute('href'),'/'+locale+'/shuttles/san-pedro-la-laguna-to-lanquin-semuc-champey');await p.screenshot({path:output+'/'+width+'-'+locale+'-onward.png'});
   const nextHref=await relative.getAttribute('href');await relative.click();await p.waitForURL(new URL(nextHref,base).href);
   await visit('/shuttles/ciudad-de-guatemala-aeropuerto-to-san-pedro-la-laguna');await open();await relative.waitFor();
   assert.equal(await reason.getAttribute('data-ghost-relation'),'arrivalGuide');assert.match(await relative.getAttribute('href'),/rutas-magicas\/lago-atitlan\/san-pedro$/);
   await next.click();assert.equal(await reason.getAttribute('data-ghost-relation'),'arrivalActivity');assert.match(await relative.getAttribute('href'),/san-pedro\/tours\//);
   await next.click();assert.equal(await reason.getAttribute('data-ghost-relation'),'onward');assert.match(await relative.getAttribute('href'),/san-pedro-la-laguna-to-/);assert(!/to-ciudad-de-guatemala/.test(await relative.getAttribute('href')));
   await visit('/shuttles/san-pedro-la-laguna-to-lanquin-semuc-champey');await open();await panel.locator('[data-ghost-no-related]').waitFor();assert.equal(await relative.count(),0);
   await visit('/rutas-magicas/lago-atitlan/san-marcos');await open();await panel.locator('[data-ghost-no-related]').waitFor();assert.equal(await relative.count(),0);
   await visit('/rutas-magicas/lago-atitlan/san-pedro/tours/altitude-diver');await open();await relative.waitFor();assert.equal(await reason.getAttribute('data-ghost-relation'),'sameInterest');assert.match(await relative.getAttribute('href'),/learn-to-dive$/);await p.screenshot({path:output+'/'+width+'-'+locale+'-same-interest.png'});
   console.log('PASS',width,locale,'actual directional onward, arrival guide/activity, no false return, sparse town and diving');
  }finally{await ctx.close();}
 }
}finally{await browser.close();}
