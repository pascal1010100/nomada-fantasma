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
   const trigger=p.locator('[data-ghost-guide-trigger]'), panel=p.locator('#quick-contact-panel'), input=p.locator('[data-ghost-search]'), items=p.locator('[data-ghost-search-result]');
   const openSearch=async()=>{await trigger.waitFor();await trigger.click();await panel.waitFor();await input.waitFor();assert.equal(await input.evaluate(el=>document.activeElement===el),false,"Opening must not activate the mobile keyboard");};
   const checkPanel=async()=>{await p.waitForFunction(()=>{const panel=document.querySelector("#quick-contact-panel"),footer=panel?.querySelector("[data-ghost-contact-action]");if(!panel||!footer)return false;const b=panel.getBoundingClientRect(),f=footer.getBoundingClientRect();return f.top>=b.top-.5&&f.bottom<=b.bottom+.5;});const box=await panel.boundingBox();assert(box&&box.x>=10&&box.y>=64&&box.x+box.width<=width-10&&box.y+box.height<=height-10,JSON.stringify(box));assert(box.width<=360&&box.height<=480);
    const ghost=await trigger.boundingBox(),field=await input.boundingBox(),footer=await panel.locator('a[href^="https://wa.me"]').boundingBox();
    assert(ghost&&(!((ghost.x<box.x+box.width&&ghost.x+ghost.width>box.x)&&(ghost.y<box.y+box.height&&ghost.y+ghost.height>box.y))),"Panel overlaps launcher");
    assert(field&&field.y>=box.y&&field.y+field.height<=box.y+box.height,"Search hidden");
    assert(footer&&footer.y>=box.y&&footer.y+footer.height<=box.y+box.height,"Contact footer clipped");};
   await p.goto(route(''),{waitUntil:'domcontentloaded'});
   await openSearch(); await checkPanel();
   await p.waitForFunction(()=>document.querySelector('[data-ghost-catalog-prompt]')?.textContent?.match(/curiosidad hoy|curiosity take you today/));
   assert.match(await panel.locator('[data-ghost-catalog-prompt]').innerText(),locale==='es'?/curiosidad hoy/:/curiosity take you today/);
   assert.equal(await panel.locator('summary').count(),0);

   await p.locator('[data-ghost-interest="horseback"]').waitFor();
   await p.locator('[data-ghost-interest="sunrise"]').waitFor();
   assert.equal(await p.locator('[data-ghost-interest]').count(),7);
   if(height>=800)assert(await p.evaluate(()=>{const body=document.querySelector('[data-ghost-panel-body]').getBoundingClientRect();return [...document.querySelectorAll('[data-ghost-interest]')].every(el=>{const r=el.getBoundingClientRect();return r.top>=body.top&&r.bottom<=body.bottom+1;})}),"Opening hides a discovery choice on portrait");
   const initialWidth=(await panel.boundingBox()).width;await p.screenshot({path:`${output}/${width}-${locale}-initial.png`});
   await p.locator('[data-ghost-interest="horseback"]').click();await p.locator('[data-ghost-selected-interest]').waitFor();assert.match(await panel.locator('[data-ghost-selected-interest]').innerText(),locale==='es'?/descubrir a caballo/:/explore on horseback/);
   assert.equal(await items.count(),1);assert.match(await items.first().getAttribute('href'),/cabalgata-panoramica-san-pedro$/);await checkPanel();
   assert.equal(await items.locator('img').count(),1);
   await items.locator('img').first().evaluate(img=>img.decode());
   assert.equal(await input.evaluate(el=>document.activeElement===el),false);
   if(width>=390)assert((await panel.boundingBox()).width>=initialWidth);
   await p.screenshot({path:`${output}/${width}-${locale}-horse.png`});
   await p.locator('[data-ghost-search-clear]').click();await p.locator('[data-ghost-interest="sunrise"]').click();
   assert.equal(await items.count(),1);assert.match(await items.first().getAttribute('href'),/amanecer-indian-nose-rostro-maya$/);await checkPanel();
   await p.locator('[data-ghost-search-clear]').click();await p.locator('[data-ghost-interest="horseback"]').waitFor();
   await input.fill(locale==='es'?'San Pedro a Lanquin':'San Pedro to Lanquin');
   await p.waitForFunction(()=>document.querySelector('[data-ghost-search-result="shuttle"]'));
   assert.equal(await items.count(),1);
   const shuttle=items.first(); assert.match(await shuttle.getAttribute('href'),/\/shuttles\/san-pedro-la-laguna-to-lanquin-semuc-champey$/);assert.match(await shuttle.locator('[data-ghost-fact="schedule"]').innerText(),/20:00/);
   if(width===390){await input.focus();await p.setViewportSize({width,height:450});await p.waitForTimeout(150);const compact=await panel.boundingBox();assert(compact&&compact.y>=64&&compact.y+compact.height<=440,'Keyboard-like viewport overflow');assert.equal(await input.evaluate(el=>document.activeElement===el),true);await p.setViewportSize({width,height});await p.waitForTimeout(150);}
   await p.screenshot({path:`${output}/${width}-${locale}-route.png`});
   await shuttle.click();await p.waitForURL('**/shuttles/san-pedro-la-laguna-to-lanquin-semuc-champey');await panel.waitFor({state:'hidden'});
   await trigger.click();await panel.waitFor();await p.waitForFunction(()=>document.querySelector('#quick-contact-panel a[href$="#route-options"]'));assert.match(await panel.innerText(),/Lanquín/);assert.match(await panel.locator("[data-ghost-context-tip]").innerText(),locale==="es"?/¿Te encaja esta salida\?/:/Does this departure suit you\?/);assert.match(await panel.locator('[data-ghost-context-tip] [data-ghost-fact="pickup"]').innerText(),/Talanquera/);
   assert.equal(await panel.locator('[data-ghost-primary-action]').getAttribute('href'),'/'+locale+'/shuttles/san-pedro-la-laguna-to-lanquin-semuc-champey#route-options');
   await panel.locator('[data-ghost-no-related]').waitFor();assert.equal(await panel.locator('[data-ghost-related]').count(),0,'No false continuation from departure town');assert.match(await panel.locator('[data-ghost-no-related]').innerText(),locale==='es'?/Encontrar shuttle/:/Find a shuttle/);
   await input.fill('Flores');await p.waitForFunction(()=>document.querySelector('[data-ghost-search-result]')?.textContent.includes('Flores'));
   assert.equal(await items.count(),1,'Variants must share one route link');
   await input.fill('xxxyyyzzz');await p.waitForFunction(()=>document.querySelector('[data-ghost-search-results]')?.textContent?.match(/Sin coincidencias|No matches/));
   assert.equal(await items.count(),0);
   await panel.locator('[data-ghost-browse-again]').click();assert.equal(await input.inputValue(),'');assert.equal(await input.evaluate(el=>document.activeElement===el),false);await input.fill('xxxyyyzzz');
   await p.locator('[data-ghost-search-clear]').click();assert.equal(await input.inputValue(),'');assert.equal(await p.locator('[data-ghost-interest]').count(),7);
   assert.equal(await input.evaluate(el=>document.activeElement===el),true);
   await input.fill('scuba');await p.waitForFunction(()=>document.querySelectorAll('[data-ghost-search-result="experience"]').length===2);await checkPanel();
   const dive=items.filter({hasText:/Altitude Diver/});await dive.click();await p.waitForURL('**/tours/altitude-diver');await panel.waitFor({state:'hidden'});
   await trigger.click();await panel.waitFor();await p.waitForFunction(()=>document.querySelector('#quick-contact-panel a[href$="#tour-reservation"]'));
   assert.match(await panel.innerText(),/Altitude Diver/);assert.match(await panel.locator("[data-ghost-context-tip]").innerText(),locale==="es"?/¿Cumplís este requisito\?/:/Do you meet this requirement\?/);assert.match(await panel.locator('[data-ghost-context-tip] [data-ghost-fact="requirement"]').innerText(),/PADI/);
   const currentTour='/'+locale+'/rutas-magicas/lago-atitlan/san-pedro/tours/altitude-diver';
   assert.equal(await panel.locator('[data-ghost-primary-action]').getAttribute('href'),currentTour+'#tour-reservation');
   await p.locator('[data-ghost-related="experience"]').first().waitFor();assert.equal(await panel.locator('[data-ghost-feature-reaction]').getAttribute('data-ghost-relation'),'sameInterest');assert.match(await p.locator('[data-ghost-featured-card] [data-ghost-fact="duration"]').innerText(),locale==='es'?/2 días/:/2 days/);assert.equal(await p.locator('[data-ghost-related="experience"]').first().getAttribute('href'),'/'+locale+'/rutas-magicas/lago-atitlan/san-pedro/tours/learn-to-dive');
   assert.equal(await p.locator('[data-ghost-related]').count(),1);await p.locator('[data-ghost-featured-card] img').evaluate(img=>img.decode());
   const stableWidth=(await panel.boundingBox()).width;const travelNext=p.locator('[data-ghost-feature-next]');await travelNext.click();
   await p.locator('[data-ghost-related="experience"]').waitFor();assert.equal(await panel.locator('[data-ghost-feature-reaction]').getAttribute('data-ghost-relation'),'sameTownActivity');assert.equal(await p.locator('[data-ghost-related="shuttle"]').count(),0);assert.match(await p.locator('[data-ghost-related="experience"]').first().getAttribute('href'),/san-pedro\/tours\//);await p.locator('[data-ghost-featured-card] img').evaluate(img=>img.decode());
   const alternateHref=await p.locator('[data-ghost-related="experience"]').first().getAttribute('href');assert.equal((await panel.boundingBox()).width,stableWidth);await p.screenshot({path:output+'/'+width+'-'+locale+'-featured-local.png'});
   await input.fill('Altitude Diver');await p.waitForFunction(()=>document.querySelector('[data-ghost-search-results]')?.textContent?.match(/Ya estás aquí|already here/));assert.equal(await items.count(),0);
   assert.equal(await panel.locator('[data-ghost-primary-action]').getAttribute('href'),currentTour+'#tour-reservation');assert.equal((await panel.boundingBox()).width,stableWidth);
   await p.locator('[data-ghost-search-clear]').click();await p.locator('[data-ghost-related="experience"]').waitFor();assert.equal(await p.locator('[data-ghost-related="experience"]').first().getAttribute('href'),alternateHref);
   await p.locator('[data-ghost-feature-next]').click();await p.locator('[data-ghost-related="experience"]').waitFor();
   await p.locator('[data-ghost-interest="experiences"]').click();await p.waitForFunction(()=>document.querySelectorAll('[data-ghost-search-result="experience"]').length>=3);assert.equal(await items.filter({hasText:'Altitude Diver'}).count(),0);assert.equal(await p.locator('[data-ghost-search-result="town"],[data-ghost-search-result="shuttle"]').count(),0);
   await p.locator('[data-ghost-search-clear]').click();
   await checkPanel();
   if(height>=800)assert(await p.evaluate(()=>{const body=document.querySelector('[data-ghost-panel-body]').getBoundingClientRect();return [...document.querySelectorAll('[data-ghost-related]')].every(el=>{const r=el.getBoundingClientRect();return r.top>=body.top&&r.bottom<=body.bottom+1;})}),"Related actions should fit in the detail opening on portrait");
   await p.screenshot({path:output+'/'+width+'-'+locale+'-tour.png'});
   const otherTour=p.locator('[data-ghost-related="experience"]').first(),otherTourHref=await otherTour.getAttribute('href');
   await otherTour.click();await p.waitForURL(new URL(otherTourHref,base).href);await panel.waitFor({state:'hidden'});
   await trigger.click();await panel.waitFor();await p.waitForFunction(href=>document.querySelector('[data-ghost-primary-action]')?.getAttribute('href')===href+'#tour-reservation',otherTourHref);
   await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});assert.equal(await trigger.evaluate(el=>document.activeElement===el),true);
   // Navigation from a detail searches the same current public index and never leaks the previous context.
   await openSearch();await input.fill('San Pedro La Laguna');await p.waitForFunction(()=>document.querySelector('[data-ghost-search-result="town"]'));
   await p.locator('[data-ghost-search-result="town"]').first().click();await p.waitForURL('**/lago-atitlan/san-pedro');await panel.waitFor({state:'hidden'});
   await trigger.click();await panel.waitFor();await p.waitForFunction(()=>document.querySelector('#quick-contact-panel a[href*="/mapa?town=san-pedro"]'));
   assert.equal(await panel.locator('[data-ghost-primary-action]').getAttribute('href'),'/'+locale+'/mapa?town=san-pedro');assert.match(await panel.locator("[data-ghost-context-tip]").innerText(),locale==="es"?/¿Cómo te movés por San Pedro La Laguna\?/:/Getting around San Pedro La Laguna\?/);assert.match(await panel.locator('[data-ghost-context-tip] [data-ghost-fact="connection"]').innerText(),/Panajachel/);
   await p.locator('[data-ghost-related="experience"]').waitFor();assert.match(await p.locator('[data-ghost-related="experience"]').first().getAttribute('href'),/\/tours\//);
   await p.locator('[data-ghost-feature-next]').click();await p.locator('[data-ghost-related="experience"]').waitFor();assert.equal(await panel.locator('[data-ghost-feature-reaction]').getAttribute('data-ghost-relation'),'sameTownActivity');
   assert.equal(await p.locator('[data-ghost-related="town"],[data-ghost-related="shuttle"]').count(),0);
   const nextLocal=p.locator('[data-ghost-related="experience"]').first(),nextHref=await nextLocal.getAttribute('href');assert.match(nextHref,/san-pedro\/tours\//);await nextLocal.click();await p.waitForURL(new URL(nextHref,base).href);await panel.waitFor({state:'hidden'});
   await p.goto(route('/mapa?town=panajachel&campaign=qa'),{waitUntil:'domcontentloaded'});await trigger.click();await panel.waitFor();const quick=panel.locator('[data-map-quick-filters="ghost"]');
   await quick.locator('[data-quick-cat="banco"]').click();await p.waitForFunction(()=>new URLSearchParams(location.search).get('cats')==='banco');await p.waitForFunction(()=>document.querySelector('[data-ghost-map-context]')?.textContent?.match(/cajero esté operativo|ATM is in service/));assert.match(await panel.locator('[data-ghost-map-context]').innerText(),/Panajachel/);
   await input.fill('Flores');await p.waitForFunction(()=>document.querySelector('[data-ghost-search-result="shuttle"]'));
   await p.locator('[data-ghost-search-clear]').click();await quick.waitFor();assert.equal(await quick.locator('[data-quick-cat="banco"]').getAttribute('aria-pressed'),'true');
   await quick.locator('[data-quick-cat="banco"]').click();await p.waitForFunction(()=>!new URLSearchParams(location.search).has('cats'));
   assert.equal(new URL(p.url()).searchParams.get('town'),'panajachel');await checkPanel();
   await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),true);
   console.log('PASS',width,locale,theme,'global search, reset, dedup, route/tour/town links, map filters, back, focus and bounds');
  }finally{await context.close();}
 }
}finally{await browser.close();}
