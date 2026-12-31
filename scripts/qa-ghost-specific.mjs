// Offline-only page-context QA. No submissions, no live API or contact links.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.NF_PLAYWRIGHT_MODULE || 'playwright');
const base=new URL(process.env.NF_QA_BASE_URL || 'http://127.0.0.1:3110');
assert(['127.0.0.1','localhost'].includes(base.hostname));
const output=process.env.NF_QA_GHOST_OUTPUT || 'test-results/ghost-specific';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.NF_CHROMIUM_PATH?{executablePath:process.env.NF_CHROMIUM_PATH}:{})});
try {
 for(const width of [390,1440]) for(const locale of ['es','en']){
  const ctx=await browser.newContext({viewport:{width,height:width<500?812:900},hasTouch:width<500,isMobile:width<500,reducedMotion:'reduce',colorScheme:width<500?'dark':'light'});
  try{
   await ctx.route('**/*',r=>new URL(r.request().url()).origin===base.origin && ['GET','HEAD'].includes(r.request().method()) ? r.continue():r.abort());
   const page=await ctx.newPage();
   const open=async()=>{await page.locator('[data-ghost-guide-trigger]').click();const p=page.locator('#quick-contact-panel');await p.waitFor();return p;};
   const assertBounds=async p=>{const b=await p.boundingBox();assert(b.width<=340 && b.height<=480 && b.x>=10 && b.y>=64 && b.x+b.width<=width-10);};
   const lanquin=`/${locale}/shuttles/san-pedro-la-laguna-to-lanquin-semuc-champey`;
   const flores=`/${locale}/shuttles/panajachel-atitlan-to-flores`;
   const town=`/${locale}/rutas-magicas/lago-atitlan/san-pedro`;
   await page.goto(new URL(lanquin,base).href,{waitUntil:'domcontentloaded'});
   let panel=await open();
   await panel.getByText('San Pedro La Laguna → Lanquín (Semuc Champey)',{exact:true}).waitFor();
   const published=locale==='es'?'20:00 → 06:30 (día siguiente)':'20:00 → 06:30 (next day)';
   assert((await panel.innerText()).includes(published));assert.match(await panel.locator('[data-ghost-fact="pickup"]').innerText(),/Talanquera/);
   assert((await page.locator('[data-shuttle-card]').innerText()).includes(published));
   assert((await panel.locator('a[href^="https://wa.me"]').getAttribute('href')).includes(encodeURIComponent('San Pedro La Laguna → Lanquín (Semuc Champey)')));
   await assertBounds(panel);await page.screenshot({path:`${output}/${width}-${locale}-lanquin.png`});
   await panel.locator('button[data-ghost-action-kind="booking"]').click();
   await panel.waitFor({state:'hidden'});
   const booking=page.getByRole('dialog');
   await booking.waitFor();
   assert.match(await booking.innerText(),/Talanquera/);
   await page.keyboard.press('Escape');await booking.waitFor({state:'hidden'});
   assert(await page.locator('[data-ghost-guide-trigger]').evaluate(el=>document.activeElement===el));
   await page.goto(new URL(flores,base).href,{waitUntil:'domcontentloaded'});
   panel=await open();await panel.getByText('Panajachel (Atitlán) → Flores',{exact:true}).waitFor();
   assert.equal(await page.locator('[data-shuttle-card]').count(),2);
   assert.match(await panel.innerText(),locale==='es'?/opciones de horario publicadas/:/published schedule options/);assert.match(await panel.innerText(),locale==='es'?/¿Qué salida te conviene\?/:/Which departure suits you\?/);
   assert(!/06:00|07:00/.test(await panel.innerText()));
   await assertBounds(panel);await page.screenshot({path:`${output}/${width}-${locale}-flores.png`});
   await page.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
   // Client-side navigation to listing must never reuse prior route facts.
   await page.getByRole("link",{name:locale === "es" ? "Todos los shuttles" : "All shuttles",exact:true}).click();
   await page.waitForURL(`**/${locale}/shuttles`);panel=await open();
   assert.equal(await panel.locator('a[href$="#route-options"]').count(),0);assert(!/06:00|07:00/.test(await panel.innerText()));
   await page.goto(new URL(town,base).href,{waitUntil:'domcontentloaded'});
   panel=await open();
   await panel.getByText(locale==='es'?'¿Cómo te movés por San Pedro La Laguna?':'Getting around San Pedro La Laguna?',{exact:true}).waitFor();
   const townText=await panel.innerText();
   assert.match(townText,locale==='es'?/Lanchas a Panajachel/:/Boats to Panajachel/);
   assert.equal(await panel.locator(`a[href="/${locale}/mapa?town=san-pedro"]`).count(),1);
   await assertBounds(panel);await page.screenshot({path:`${output}/${width}-${locale}-town.png`});
   await panel.locator(`a[href="/${locale}/mapa?town=san-pedro"]`).click();
   await page.waitForURL('**/mapa?town=san-pedro');await panel.waitFor({state:'hidden'});
   console.log('PASS',width,locale,'route, variants, town, safe context and navigation');
  }finally{await ctx.close();}
 }
}finally{await browser.close();}
