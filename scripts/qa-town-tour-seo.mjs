import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.NF_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.NF_QA_BASE_URL||'http://127.0.0.1:3100';
assert(new URL(base).hostname==='127.0.0.1','This QA must use the isolated loopback fixture');
const browser=await chromium.launch({executablePath:process.env.NF_CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
const tourSlugs=['altitude-diver','learn-to-dive','cabalgata-panoramica-san-pedro','amanecer-indian-nose-rostro-maya'];
try{
 const sitemap=await fetch(base+'/sitemap.xml');
 assert.equal(sitemap.status,200);
 const xml=await sitemap.text();
 const urls=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(match=>match[1]);
 assert.equal(urls.length,new Set(urls).size,'no duplicate canonical URLs');
 assert.equal(urls.length,28,'local fixture: seven base pages, one town, four experiences, two active shuttle detail pages per locale');
 for(const lang of ['es','en'])for(const slug of ['san-pedro-la-laguna-to-lanquin-semuc-champey','san-pedro-la-laguna-to-antigua-guatemala'])assert(urls.includes('https://nomadafantasma.com/'+lang+'/shuttles/'+slug));
 assert(!urls.some(url=>/[?#]|inactive-test|santiago-adventure/.test(url)));
 for(const locale of ['es','en']){
  const town='/'+locale+'/rutas-magicas/lago-atitlan/san-pedro';
  const content=await fetch(base+town);
  assert.equal(content.status,200);
  const source=await content.text();
  for(const slug of tourSlugs)assert(/<a\b[^>]*>/.test(source) && source.includes('href="'+town+'/tours/'+slug+'"'),'native server-rendered tour link: '+slug);
  for(const slug of tourSlugs){
   const path=town+'/tours/'+slug;
   assert(urls.includes('https://nomadafantasma.com'+path));
   const r=await fetch(base+path);
   assert.equal(r.status,200,path);
   const html=await r.text();
   assert(html.includes('rel="canonical" href="https://nomadafantasma.com'+path+'"'),path+' canonical');
  }
  for(const width of [320,390,1440]){
   const ctx=await browser.newContext({viewport:{width,height:844},javaScriptEnabled:false});
   await ctx.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
   const p=await ctx.newPage();await p.goto(base+town,{waitUntil:'networkidle'});
   // Next streaming can leave the entire page in hidden chunks when scripts
   // are blocked; the native anchors themselves must still be in the DOM.
   for(const slug of tourSlugs)assert(await p.locator('a[href="'+town+'/tours/'+slug+'"]').count(),'raw DOM anchor: '+slug);
   await ctx.close();
  }
  for(const width of [320,390,1440]){
  const ctx=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});
  await ctx.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  const p=await ctx.newPage();await p.goto(base+town,{waitUntil:'networkidle'});
  await p.locator('[data-town-experience-links]').waitFor({state:'visible'});
  assert.equal(await p.locator('[data-town-experience-links] a').count(),4);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'no horizontal overflow');
  await p.locator('[role="tablist"] [role="tab"]').nth(1).click();
  assert.equal(await p.locator('[data-town-experience-links]').count(),0,'no duplicate directory while cards visible');
  assert.equal(await p.locator('#experiencias-section a[href*="/tours/"]').count(),4);
  await p.locator('[role="tablist"] [role="tab"]').nth(2).click();
  assert.equal(await p.locator('[data-town-experience-links]').count(),0);
  await p.locator('[role="tablist"] [role="tab"]').nth(0).click();
  assert.equal(await p.locator('[data-town-experience-links] a').count(),4);
  await ctx.close();
  }
 }
 console.log('PASS: paired sitemap, exact public details, native SSR anchors without JS, and visible 320/390/1440 tab-switch regression ES/EN.');
}finally{await browser.close();}
