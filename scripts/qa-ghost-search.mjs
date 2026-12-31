// Local-only browser QA: public reads, no customer writes, blocked external traffic.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)(process.env.NF_PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.NF_QA_BASE_URL||'http://127.0.0.1:3110'); assert(['127.0.0.1','localhost'].includes(base.hostname));
const output=process.env.NF_QA_OUTPUT||'test-results/ghost-search';await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.NF_CHROMIUM_PATH?{executablePath:process.env.NF_CHROMIUM_PATH}:{})});
try{
 for(const [width,height,locale,theme] of [[320,812,'es','dark'],[390,844,'en','light'],[430,900,'es','light'],[768,1024,'en','dark'],[844,390,'es','dark'],[1440,900,'en','light']]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:width<1000,isMobile:width<1000,reducedMotion:'reduce',colorScheme:theme});
  try{
   await context.addInitScript(theme=>localStorage.setItem('nf-theme',theme),theme);
   await context.route('**/*',r=>new URL(r.request().url()).origin===base.origin&&['GET','HEAD'].includes(r.request().method())?r.continue():r.abort());
   const p=await context.newPage();p.setDefaultTimeout(15000);
   const route=(path)=>new URL('/'+locale+path,base).href;
   const trigger=p.locator('[data-ghost-guide-trigger]'), panel=p.locator('#quick-contact-panel'), explore=p.locator('[data-ghost-explore-start]'), input=p.locator('[data-ghost-search]'), items=p.locator('[data-ghost-search-result]');
   const openSearch=async()=>{await trigger.waitFor();await trigger.click();await panel.waitFor();await explore.click();await input.waitFor();};
   const checkPanel=async()=>{const box=await panel.boundingBox();assert(box&&box.x>=10&&box.y>=64&&box.x+box.width<=width-10&&box.y+box.height<=height-10,JSON.stringify(box));assert(box.width<=300);};
   await p.goto(route(''),{waitUntil:'domcontentloaded'});
   await openSearch(); await checkPanel();
   await input.fill(locale==='es'?'San Pedro a Lanquin':'San Pedro to Lanquin');
   await p.waitForFunction(()=>document.querySelector('[data-ghost-search-result="shuttle"]'));
   assert.equal(await items.count(),1);
   const shuttle=items.first(); assert.match(await shuttle.getAttribute('href'),/\/shuttles\/san-pedro-la-laguna-to-lanquin-semuc-champey$/);
   if(width===390){await input.focus();await p.setViewportSize({width,height:450});await p.waitForTimeout(150);const compact=await panel.boundingBox();assert(compact&&compact.y>=64&&compact.y+compact.height<=440,'Keyboard-like viewport overflow');assert.equal(await input.evaluate(el=>document.activeElement===el),true);await p.setViewportSize({width,height});await p.waitForTimeout(150);}
   await p.screenshot({path:`${output}/${width}-${locale}-route.png`});
   await shuttle.click();await p.waitForURL('**/shuttles/san-pedro-la-laguna-to-lanquin-semuc-champey');await panel.waitFor({state:'hidden'});
   await trigger.click();await panel.waitFor();await p.waitForFunction(()=>document.querySelector('#quick-contact-panel a[href$="#route-options"]'));assert.match(await panel.innerText(),/Lanquín/);await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
   await openSearch();await input.fill('Flores');await p.waitForFunction(()=>document.querySelector('[data-ghost-search-result]')?.textContent.includes('Flores'));
   assert.equal(await items.count(),1,'Variants must share one route link');
   await input.fill('xxxyyyzzz');await p.waitForFunction(()=>document.querySelector('[data-ghost-search-results]')?.textContent?.match(/Sin coincidencias|No matches/));
   assert.equal(await items.count(),0);
   await p.locator('[data-ghost-search-clear]').click();assert.equal(await input.inputValue(),'');assert.equal(await p.locator('[data-ghost-interest]').count(),4);
   assert.equal(await input.evaluate(el=>document.activeElement===el),true);
   await input.fill('scuba');await p.waitForFunction(()=>document.querySelectorAll('[data-ghost-search-result="experience"]').length===2);await checkPanel();
   const dive=items.filter({hasText:/Altitude Diver/});await dive.click();await p.waitForURL('**/tours/altitude-diver');await panel.waitFor({state:'hidden'});
   await trigger.click();await panel.waitFor();await p.waitForFunction(()=>document.querySelector('#quick-contact-panel a[href$="#tour-reservation"]'));
   assert.match(await panel.innerText(),/Altitude Diver/);await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});assert.equal(await trigger.evaluate(el=>document.activeElement===el),true);
   // Navigation from a detail searches the same current public index and never leaks the previous context.
   await openSearch();await input.fill('San Pedro La Laguna');await p.waitForFunction(()=>document.querySelector('[data-ghost-search-result="town"]'));
   await p.locator('[data-ghost-search-result="town"]').first().click();await p.waitForURL('**/lago-atitlan/san-pedro');await panel.waitFor({state:'hidden'});
   await trigger.click();await panel.waitFor();await p.waitForFunction(()=>document.querySelector('#quick-contact-panel a[href*="/mapa?town=san-pedro"]'));await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
   await p.goto(route('/mapa?town=panajachel&campaign=qa'),{waitUntil:'domcontentloaded'});await trigger.click();await panel.waitFor();const quick=panel.locator('[data-map-quick-filters="ghost"]');
   await quick.locator('[data-quick-cat="banco"]').click();await p.waitForFunction(()=>new URLSearchParams(location.search).get('cats')==='banco');
   await explore.click();await input.fill('Flores');await p.waitForFunction(()=>document.querySelector('[data-ghost-search-result="shuttle"]'));
   await panel.getByRole('button',{name:locale==='es'?'Volver':'Go back',exact:true}).click();await quick.waitFor();assert.equal(await quick.locator('[data-quick-cat="banco"]').getAttribute('aria-pressed'),'true');
   await quick.locator('[data-quick-cat="banco"]').click();await p.waitForFunction(()=>!new URLSearchParams(location.search).has('cats'));
   assert.equal(new URL(p.url()).searchParams.get('town'),'panajachel');await checkPanel();
   await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),true);
   console.log('PASS',width,locale,theme,'global search, reset, dedup, route/tour/town links, map filters, back, focus and bounds');
  }finally{await context.close();}
 }
}finally{await browser.close();}
