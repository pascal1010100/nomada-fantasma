// Local-only guided choices smoke. Never submit a booking or open a contact link.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.NF_PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.NF_QA_BASE_URL||'http://127.0.0.1:3110');assert(['127.0.0.1','localhost'].includes(base.hostname));
const output=process.env.NF_QA_GHOST_OUTPUT||'test-results/ghost-explore';await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.NF_CHROMIUM_PATH?{executablePath:process.env.NF_CHROMIUM_PATH}:{})});
try{
 for(const [width,height,locale,theme] of [[320,812,'es','dark'],[390,812,'es','dark'],[430,812,'en','light'],[844,390,'en','dark'],[1440,900,'es','light']]){
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:width<900,isMobile:width<900,reducedMotion:'reduce',colorScheme:theme});
  try{
   await ctx.addInitScript(t=>localStorage.setItem('nf-theme',t),theme);
   await ctx.route('**/*',r=>new URL(r.request().url()).origin===base.origin&&['GET','HEAD'].includes(r.request().method())?r.continue():r.abort());
   const p=await ctx.newPage();const trigger=p.locator('[data-ghost-guide-trigger]');const panel=p.locator('#quick-contact-panel');
   const go=async path=>{const r=await p.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});assert(r.ok());await trigger.waitFor();await trigger.click();await panel.waitFor();};
   const start=async()=>{await panel.locator('[data-ghost-explore-start]').click();await panel.locator('[data-ghost-interest]').first().waitFor();assert.equal(await panel.locator('[data-ghost-interest]').count(),4);};
   const back=async()=>{await panel.getByRole('button',{name:locale==='es'?'Volver':'Go back',exact:true}).click();};
   const choice=async interest=>{await panel.locator('[data-ghost-interest="'+interest+'"]').click();await panel.locator('[data-ghost-recommendation]').first().waitFor();const b=await panel.boundingBox();assert(b.width<=300&&b.height<=330&&b.x>=10&&b.y>=64&&b.x+b.width<=width-10);const contact=await panel.locator('a[href^="https://wa.me"]').boundingBox();assert(contact.y+contact.height<=b.y+b.height+1,'Contact action clipped below guide');};
   await go('/'+locale);await start();await p.screenshot({path:output+'/'+width+'-chooser.png'});
   await choice('water');assert.equal(await panel.locator('[data-ghost-recommendation]').count(),2);assert.equal(await panel.locator('[data-ghost-recommendation] img').count(),2);
   await panel.locator('[data-ghost-recommendation] img').first().evaluate(img=>img.decode());
   assert.equal(await panel.locator('a[href="/'+locale+'/rutas-magicas/lago-atitlan/san-pedro/tours/learn-to-dive"]').count(),1);
   await p.screenshot({path:output+'/'+width+'-water.png'});await back();await choice('culture');assert.equal(await panel.locator('a[href="/'+locale+'/rutas-magicas/lago-atitlan/santiago/tours/santiago-adventure"]').count(),1);
   assert.match(await panel.innerText(),locale==='es'?/Imagen ilustrativa/:/Illustrative image/);await back();await choice('villages');assert.equal(await panel.locator('a[href="/'+locale+'/rutas-magicas/lago-atitlan"]').count(),1);
   await back();await choice('shuttles');assert.equal(await panel.locator('a[href="/'+locale+'/shuttles"]').count(),1);
   await panel.locator('a[href="/'+locale+'/shuttles"]').click();await p.waitForURL('**/'+locale+'/shuttles');await panel.waitFor({state:'hidden'});
   await trigger.click();await panel.waitFor();await start();await choice('shuttles');await panel.locator('a[href="/'+locale+'/shuttles/san-pedro-la-laguna-to-lanquin-semuc-champey"]').waitFor();assert.equal(await panel.locator('[data-ghost-recommendation]').count(),2);
   assert.equal(await panel.locator('a[href="/'+locale+'/shuttles/san-pedro-la-laguna-to-lanquin-semuc-champey"]').count(),1);assert.equal(await panel.locator('a[href="/'+locale+'/shuttles/panajachel-atitlan-to-flores"]').count(),1);
   await p.screenshot({path:output+'/'+width+'-shuttles.png'});await panel.locator('a[href="/'+locale+'/shuttles/san-pedro-la-laguna-to-lanquin-semuc-champey"]').click();await p.waitForURL('**/shuttles/san-pedro-la-laguna-to-lanquin-semuc-champey');await panel.waitFor({state:'hidden'});
   await trigger.click();await panel.waitFor();await panel.getByText('San Pedro La Laguna → Lanquín (Semuc Champey)',{exact:true}).waitFor();await start();await choice('shuttles');assert.equal(await panel.locator('a[data-ghost-recommendation][href$="#route-options"]').count(),1);
   await go('/'+locale+'/rutas-magicas/lago-atitlan/san-pedro');await start();await choice('water');assert.equal(await panel.locator('a[data-ghost-recommendation][href*="/san-pedro/tours/"]').count(),2);
   if(width===390){const box=await trigger.boundingBox();const cdp=await ctx.newCDPSession(p);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+28,y:box.y+28}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:110,y:310}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await panel.waitFor({state:'hidden'});const moved=await trigger.boundingBox();assert(Math.abs(moved.x+28-110)<4&&Math.abs(moved.y+28-310)<4);}
   console.log('PASS',width,height,locale,theme,'choices, photos, actual catalog groups, real route links, town context');
  }finally{await ctx.close();}
 }
}finally{await browser.close();}
