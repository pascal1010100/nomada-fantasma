// Browser regression for shared URL-backed map filters. Local, no writes; tiles stubbed.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.NF_PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.NF_QA_BASE_URL||'http://127.0.0.1:3110');assert(['127.0.0.1','localhost'].includes(base.hostname));
const output=process.env.NF_QA_OUTPUT||'test-results/ghost-map-filters';await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.NF_CHROMIUM_PATH?{executablePath:process.env.NF_CHROMIUM_PATH}:{})});
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGO4/fgZAAVBAqW3sas2AAAAAElFTkSuQmCC','base64');
try{
 for(const [width,locale,theme] of [[320,'es','dark'],[390,'es','dark'],[430,'en','light'],[844,'en','dark'],[1440,'es','light'],[1440,'en','dark']]){
  const height=width===844?390:width<500?812:900;
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:width<900,isMobile:width<900,reducedMotion:'reduce',colorScheme:theme});
  try{
   await ctx.addInitScript(t=>localStorage.setItem('nf-theme',t),theme);
   await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===base.origin&&['GET','HEAD'].includes(r.request().method())?r.continue():u.hostname==='tile.openstreetmap.org'&&r.request().method()==='GET'?r.fulfill({status:200,contentType:'image/png',body:png}):r.abort()});
   const p=await ctx.newPage();p.setDefaultTimeout(12000);await p.goto(new URL(`/${locale}/mapa?town=panajachel&campaign=qa#map-viewport`,base).href,{waitUntil:'domcontentloaded'});
   const map=p.locator('#map-viewport .leaflet-container'), native=p.locator('[data-map-quick-filters="map"]'), ghost=p.locator('[data-map-quick-filters="ghost"]'), trigger=p.locator('[data-ghost-guide-trigger]'), panel=p.locator('#quick-contact-panel');
   const select=p.locator('#map-town');await map.waitFor();await native.waitFor();await p.waitForFunction(()=>document.querySelectorAll('.leaflet-marker-icon').length>0);
   const urlState=()=>p.evaluate(()=>({cats:new URLSearchParams(location.search).get('cats'),town:new URLSearchParams(location.search).get('town'),campaign:new URLSearchParams(location.search).get('campaign'),hash:location.hash,sentinel:window.qaDocument}));
   await p.evaluate(()=>window.qaDocument='same-document');
   const assertState=async(cats,bank,dock,all)=>{await p.waitForFunction(expected=>new URLSearchParams(location.search).get('cats')===expected,cats);await p.waitForFunction(({bank,dock,all})=>[...document.querySelectorAll('[data-map-quick-filters]')].every(el=>el.querySelector('[data-quick-cat="banco"]')?.getAttribute('aria-pressed')===bank&&el.querySelector('[data-quick-cat="puerto"]')?.getAttribute('aria-pressed')===dock&&el.querySelector('[data-quick-cat="all"]')?.getAttribute('aria-pressed')===all),{bank:String(bank),dock:String(dock),all:String(all)});assert.deepEqual(await urlState(),{cats,town:'panajachel',campaign:'qa',hash:'#map-viewport',sentinel:'same-document'});};
   const relativeMarker=async()=>map.locator('.leaflet-marker-icon').evaluateAll(els=>{const marker=els.find(el=>el.title.includes('Santander'));if(!marker)return null;const m=marker.getBoundingClientRect(),r=document.querySelector('#map-viewport .leaflet-container').getBoundingClientRect();return {x:m.x-r.x,y:m.y-r.y};});
   await assertState(null,false,false,true);const before=await relativeMarker();assert(before);
   await trigger.click();await panel.waitFor();await ghost.waitFor();await ghost.locator('[data-quick-cat="banco"]').click();await assertState('banco',true,false,false);
   const after=await relativeMarker();assert(after&&Math.hypot(after.x-before.x,after.y-before.y)<2,'Category filter moved camera');
   assert(await panel.isVisible(),'Quick focus must leave Ghost guide open');
   await ghost.locator('[data-quick-cat="puerto"]').click();await assertState('banco,puerto',true,true,false);
   await ghost.locator('[data-quick-cat="banco"]').click();await assertState('puerto',false,true,false);
   await ghost.locator('[data-quick-cat="puerto"]').click();await assertState(null,false,false,true);
   await p.screenshot({path:`${output}/${width}-${locale}-all.png`});
   await ghost.locator('[data-quick-cat="banco"]').click();await assertState('banco',true,false,false);
   // Escape only closes the guide; the selected quick filter remains active.
   await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
   await native.locator('[data-quick-cat="puerto"]').click();await assertState('banco,puerto',true,true,false);
   // Full native filter checklist updates the quick chips and both surfaces.
   const filterToggle=p.getByRole('button',{name:locale==='es'?/^Filtros/:/^Filters/}).filter({visible:true});await filterToggle.click();await p.locator('[data-map-category="banco"]').click();await assertState('puerto',false,true,false);await filterToggle.click();
   await trigger.click();await ghost.waitFor();await assertState('puerto',false,true,false);await ghost.locator('[data-quick-cat="all"]').click();await assertState(null,false,false,true);await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
   // Keep search and selected town when changing practical categories.
   const search=p.locator('input[type="search"]');await search.fill('Santander');await native.locator('[data-quick-cat="banco"]').click();await assertState('banco',true,false,false);assert.equal(await search.inputValue(),'Santander');assert.equal(await select.inputValue(),'panajachel');
   if(width<1024)assert.equal(await p.locator('[data-map-view="places"]').getAttribute('aria-pressed'),'true');
   await native.locator('[data-quick-cat="all"]').click();await assertState(null,false,false,true);await search.fill('');
   // Browser history navigation into a prior filter URL updates both clients.
   await p.evaluate(()=>{const u=new URL(location.href);u.searchParams.set('cats','puerto');history.pushState(null,'',u.pathname+u.search+u.hash);});await assertState('puerto',false,true,false);
   await p.evaluate(()=>history.back());await assertState(null,false,false,true);
   // Micro-route scope remains intact; filters may show zero points without losing the route.
   await p.goto(new URL(`/${locale}/mapa?town=panajachel&microRoute=ruta-santander&campaign=qa`,base).href,{waitUntil:'domcontentloaded'});await native.waitFor();await map.waitFor();await p.waitForFunction(()=>document.querySelectorAll(".leaflet-marker-icon").length>0);await native.locator('[data-quick-cat="banco"]').click();await p.waitForFunction(()=>new URLSearchParams(location.search).get('cats')==='banco');assert.equal(new URL(p.url()).searchParams.get('microRoute'),'ruta-santander');await native.locator('[data-quick-cat="all"]').click();assert.equal(new URL(p.url()).searchParams.get('microRoute'),'ruta-santander');
   console.log('PASS',width,locale,theme,'quick toggles, synchronization, native filters, camera, URL, search, town, back, route');
  }finally{await ctx.close();}
 }
}finally{await browser.close();}
