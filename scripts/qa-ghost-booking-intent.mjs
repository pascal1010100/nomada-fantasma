// Loopback-only: every non-GET or external request is blocked. No bookings,
// payments, analytics or customer communications. Synthetic fixtures only.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)(process.env.NF_PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.NF_QA_BASE_URL||'http://127.0.0.1:3110');
assert(['127.0.0.1','localhost'].includes(base.hostname));
const output=process.env.NF_QA_OUTPUT||'test-results/ghost-booking-intent';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.NF_CHROMIUM_PATH?{executablePath:process.env.NF_CHROMIUM_PATH}:{})});
try {
 for(const width of [320,390,768,1440]) for(const locale of ['es','en']){
  const height=width===768?1024:width<500?812:900;
  const ctx=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500,colorScheme:width===320||width===1440?'dark':'light',reducedMotion:width===1440?'no-preference':'reduce'});
  try {
   let writes=0,analytics=0;
   await ctx.addInitScript(()=>{localStorage.setItem('nf_analytics_consent_v1','denied');sessionStorage.setItem('nf-ghost-greeting-seen-v1','1');});
   await ctx.route('**/*',r=>{
    const request=r.request(),url=new URL(request.url());
    if(!['GET','HEAD'].includes(request.method()))writes++;
    if(/google-analytics|googletagmanager|vercel-insights/.test(url.href))analytics++;
    return url.origin===base.origin&&['GET','HEAD'].includes(request.method())?r.continue():r.abort();
   });
   const page=await ctx.newPage();page.setDefaultTimeout(15000);
   const trigger=page.locator('[data-ghost-guide-trigger]'),panel=page.locator('#quick-contact-panel');
   const primary=panel.locator('[data-ghost-primary-action]'),dialog=page.getByRole('dialog');
   const wizard=panel.locator('[data-ghost-shuttle-guide]'),choice=key=>wizard.locator('[data-ghost-shuttle-place="'+key+'"]');
   const lanquin='/'+locale+'/shuttles/san-pedro-la-laguna-to-lanquin-semuc-champey',flores='/'+locale+'/shuttles/panajachel-atitlan-to-flores';
   const visit=path=>page.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});
   const open=async()=>{await trigger.click();await panel.waitFor();};
   const contact=async()=>({
     wa:new URL(await panel.locator('[data-ghost-contact-action]').getAttribute('href')).searchParams.get('text'),
     email:new URL(await panel.locator('a[href^="mailto:"]').getAttribute('href')).searchParams.get('body'),
     subject:new URL(await panel.locator('a[href^="mailto:"]').getAttribute('href')).searchParams.get('subject')
   });
   const assertGeneric=async()=>{await primary.waitFor({state:'hidden'});const c=await contact();for(const value of Object.values(c))assert(!/Lanquín|Flores|example\.invalid/.test(value??''));};
   const assertOriginal=async()=>{await panel.locator('button[data-ghost-action-kind="booking"]').waitFor();const c=await contact();assert.match(c.wa,/San Pedro La Laguna → Lanquín/);assert.match(c.email,/Lanquín/);assert.match(c.subject,/Lanquín/);};
   const checkBounds=async()=>{const b=await panel.boundingBox(),f=await panel.locator('[data-ghost-action-footer]').boundingBox();assert(b&&f&&b.x>=10&&b.x+b.width<=width-10&&b.y>=64&&b.y+b.height<=height-10);assert(f.y+f.height<=b.y+b.height+.5);};
   await visit(lanquin);await open();await assertOriginal();
   assert.match(await primary.innerText(),locale==='es'?/Solicitar disponibilidad/:/Request availability/);
   await panel.locator('[data-ghost-interest="shuttles"]').click();await wizard.waitFor();await assertGeneric();
   await choice('panajachel-atitlan').click();await assertGeneric();
   await choice('flores').click();await wizard.locator('[data-ghost-search-result="shuttle"]').waitFor();
   assert.equal(await primary.getAttribute('href'),flores);
   let c=await contact();for(const value of Object.values(c)){assert.match(value,/Panajachel \(Atitlán\) → Flores/);assert(!value.includes('Lanquín'));}
   await checkBounds();
   await page.screenshot({path:output+'/'+width+'-'+locale+'-selected.png'});
   await wizard.locator('[data-ghost-shuttle-back]').click();await assertGeneric();
   await wizard.locator('[data-ghost-shuttle-back]').click();await assertGeneric();
   await wizard.locator('[data-ghost-shuttle-back]').click();await wizard.waitFor({state:'hidden'});await assertOriginal();
   const search=panel.locator('[data-ghost-search]');
   await search.fill('example.invalid');await assertGeneric();
   await panel.locator('[data-ghost-search-clear]').click();await assertOriginal();
   await panel.locator('[data-ghost-interest="horseback"]').click();await assertGeneric();
   await panel.locator('[data-ghost-search-clear]').click();await assertOriginal();
   if(width>=768){await primary.focus();await page.keyboard.press('Enter');}else await primary.click();
   await panel.waitFor({state:'hidden'});await dialog.waitFor();assert.equal(await panel.count(),0);
   await page.waitForFunction(()=>document.querySelector('[role="dialog"]')?.contains(document.activeElement));
   assert.match(await dialog.innerText(),/Lanquín/);assert.match(await dialog.innerText(),/Talanquera/);
   assert.match(await dialog.locator('select').first().inputValue(),/20:00/);
   await page.screenshot({path:output+'/'+width+'-'+locale+'-booking.png'});
   await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
   assert(await trigger.evaluate(el=>document.activeElement===el));assert.equal(await panel.count(),0);
   await open();await assertOriginal();await panel.locator('[data-ghost-interest="shuttles"]').click();await choice('panajachel-atitlan').click();await choice('flores').click();await primary.waitFor();
   await primary.click();await page.waitForURL('**/panajachel-atitlan-to-flores');await panel.waitFor({state:'hidden'});await page.locator('[data-shuttle-card]').first().waitFor();assert.equal(await dialog.count(),0,'Browsing must not open booking automatically');
   assert.equal(await page.locator('[data-shuttle-card]').count(),2);
   await open();await primary.waitFor();assert.match(await primary.innerText(),locale==='es'?/Comparar opciones/:/Compare options/);assert.equal(await primary.getAttribute('href'),flores+'#route-options');
   c=await contact();assert.match(c.wa,/Flores/);assert(!c.wa.includes('Lanquín'));
   await primary.click();await page.waitForURL('**#route-options');await panel.waitFor({state:'hidden'});assert.equal(await dialog.count(),0);
   await page.waitForFunction(()=>document.activeElement===document.getElementById('route-options'));
   await page.locator('[data-shuttle-card]').first().getByRole('button').click();await dialog.waitFor();await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
   assert.equal(writes,0,'No write requests');assert.equal(analytics,0,'No analytics requests');
   console.log('PASS',width,locale,'intent sync, back/reset, no stale contact, direct modal, focus, compare only, no submissions');
  } finally {await ctx.close();}
 }
} finally {await browser.close();}

