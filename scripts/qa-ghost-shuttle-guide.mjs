// Local-only UI test; no booking requests, network or analytics.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)(process.env.NF_PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.NF_QA_BASE_URL||'http://127.0.0.1:3110');assert(['127.0.0.1','localhost'].includes(base.hostname));
const output=process.env.NF_QA_OUTPUT||'test-results/ghost-shuttle-guide';await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.NF_CHROMIUM_PATH?{executablePath:process.env.NF_CHROMIUM_PATH}:{})});
try{
 for(const [width,height,locale,theme] of [[320,812,'es','dark'],[390,844,'en','light'],[768,1024,'es','light'],[1440,900,'en','dark']]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500,colorScheme:theme,reducedMotion:'reduce'});
  try{
   await ctx.route('**/*',r=>new URL(r.request().url()).origin===base.origin&&['GET','HEAD'].includes(r.request().method())?r.continue():r.abort());
   const page=await ctx.newPage();const trigger=page.locator('[data-ghost-guide-trigger]'),panel=page.locator('#quick-contact-panel'),wizard=panel.locator('[data-ghost-shuttle-guide]'),question=wizard.locator('[data-ghost-shuttle-question]');
   const open=async()=>{await trigger.click();await panel.waitFor();};
   const start=async()=>{await panel.locator('[data-ghost-interest="shuttles"]').click();await wizard.waitFor();await question.waitFor();};
   const visit=p=>page.goto(new URL('/'+locale+p,base).href,{waitUntil:'domcontentloaded'});
   const choice=key=>wizard.locator('[data-ghost-shuttle-place="'+key+'"]');
   const check=async()=>{const box=await panel.boundingBox(),footer=await panel.locator('[data-ghost-contact-action]').boundingBox();assert(box.x>=10&&box.y>=64&&box.x+box.width<=width-10&&box.y+box.height<=height-10);assert(footer.y>=box.y&&footer.y+footer.height<=box.y+box.height+.5);assert.equal(await panel.locator('[data-ghost-search]').count(),0);await page.waitForFunction(()=>document.activeElement?.matches('[data-ghost-shuttle-question]'));};
   await visit('');await open();await start();assert.match(await question.innerText(),locale==='es'?/Desde dónde salís/:/Where are you leaving from/);assert.equal(await choice('lanquin-semuc-champey').count(),0,'No invented reverse origin');assert.equal(await choice('panajachel-atitlan').count(),1);await check();await page.screenshot({path:output+'/'+width+'-'+locale+'-origin.png'});
   await choice('san-pedro-la-laguna').click();await page.waitForFunction(()=>document.querySelector('[data-ghost-shuttle-question]')?.textContent?.match(/Adónde querés llegar|Where are you heading/));assert.equal(await choice('flores').count(),0,'No unlisted San Pedro → Flores');assert.equal(await choice('lanquin-semuc-champey').count(),1);await check();await page.screenshot({path:output+'/'+width+'-'+locale+'-destination.png'});
   await choice('lanquin-semuc-champey').click();const answer=wizard.locator('[data-ghost-search-result="shuttle"]');await answer.waitFor();assert.equal(await answer.count(),1);assert.equal(await answer.getAttribute('href'),'/'+locale+'/shuttles/san-pedro-la-laguna-to-lanquin-semuc-champey');assert.match(await answer.innerText(),/20:00/);await check();await page.screenshot({path:output+'/'+width+'-'+locale+'-result.png'});
   await wizard.locator('[data-ghost-shuttle-back]').click();await choice('lanquin-semuc-champey').waitFor();await wizard.locator('[data-ghost-shuttle-back]').click();await choice('panajachel-atitlan').waitFor();await choice('panajachel-atitlan').click();await choice('flores').click();await answer.waitFor();assert.equal(await answer.count(),1,'Two actual variants share one link');assert.match(await answer.getAttribute('href'),/panajachel-atitlan-to-flores$/);
   await wizard.locator('[data-ghost-shuttle-cancel]').click();await wizard.waitFor({state:'hidden'});await panel.locator('[data-ghost-search]').waitFor();assert.equal(await panel.locator('[data-ghost-search]').evaluate(el=>document.activeElement===el),false);
   await visit('/shuttles');await open();await start();await choice('san-pedro-la-laguna').click();await choice('lanquin-semuc-champey').click();await answer.click();await page.waitForURL('**/shuttles/san-pedro-la-laguna-to-lanquin-semuc-champey');await panel.waitFor({state:'hidden'});await open();assert.match(await panel.locator('[data-ghost-primary-action]').getAttribute('href'),/#route-options$/);
   await visit('/mapa?town=panajachel');await open();const bank=panel.locator('[data-quick-cat="banco"]');await bank.click();await page.waitForFunction(()=>new URLSearchParams(location.search).get('cats')==='banco');await start();await choice('san-pedro-la-laguna').click();await wizard.locator('[data-ghost-shuttle-cancel]').click();await bank.waitFor();assert.equal(await bank.getAttribute('aria-pressed'),'true');assert.equal(new URL(page.url()).searchParams.get('town'),'panajachel');
   await bank.click();await page.waitForFunction(()=>!new URLSearchParams(location.search).has('cats'));
   console.log('PASS',width,locale,theme,'directional origin/destination, variants, back, cancel, detail and map');
  }finally{await ctx.close();}
 }
}finally{await browser.close();}
