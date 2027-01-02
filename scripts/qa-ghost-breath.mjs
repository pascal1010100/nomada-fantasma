// Browser checks for decorative Ghost motion only. No external requests/writes.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.NF_PLAYWRIGHT_MODULE || 'playwright');
const base=new URL(process.env.NF_QA_BASE_URL || 'http://127.0.0.1:3110');
assert(['127.0.0.1','localhost'].includes(base.hostname));
const output=process.env.NF_QA_GHOST_OUTPUT || 'test-results/ghost-breath';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.NF_CHROMIUM_PATH?{executablePath:process.env.NF_CHROMIUM_PATH}:{})});
try{
 for(const [width,height,touch] of [[390,812,true],[430,812,true],[768,1024,true],[844,390,true],[1440,900,false]]){
  for(const theme of ['dark','light']){
   const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'no-preference',colorScheme:theme});
   try{
    await context.addInitScript(t=>{localStorage.setItem('nf-theme',t);sessionStorage.setItem('nf-ghost-greeting-seen-v1','1');},theme);
    await context.route('**/*',r=>new URL(r.request().url()).origin===base.origin&&['GET','HEAD'].includes(r.request().method())?r.continue():r.abort());
    const page=await context.newPage();await page.goto(new URL('/es/shuttles',base).href,{waitUntil:'domcontentloaded'});
    const trigger=page.locator('[data-ghost-guide-trigger]');await trigger.waitFor();
    await page.waitForFunction(()=>document.querySelector('[data-ghost-guide-trigger] svg').getAnimations().length===1);
    const pose=async ms=>trigger.evaluate((el,ms)=>{
      for(const a of el.getAnimations({subtree:true})){if(!a.animationName?.includes('ghost-'))continue;a.pause();a.currentTime=ms;}
      const s=el.querySelector('svg'),h=el.querySelector('[data-ghost-haze]');
      const b=el.getBoundingClientRect(),sb=s.getBoundingClientRect();
      return {x:b.x,y:b.y,w:b.width,h:b.height,svgW:sb.width,svgH:sb.height,svgTransform:getComputedStyle(s).transform,hazeOpacity:Number(getComputedStyle(h).opacity),mistOpacity:Number(getComputedStyle(el.querySelector('[data-ghost-mist]')).opacity)};
    },ms);
    const rest=await pose(0);await page.screenshot({path:`${output}/${width}-${theme}-rest.png`});
    const peak=await pose(3120);await page.screenshot({path:`${output}/${width}-${theme}-peak.png`});
    assert.equal(rest.w,56);assert.equal(rest.h,56);assert.equal(rest.svgW,24);assert.equal(rest.svgH,24);assert.equal(rest.hazeOpacity,0);assert.equal(rest.mistOpacity,0);
    assert.equal(peak.w,rest.w);assert.equal(peak.h,rest.h);assert.equal(peak.x,rest.x);assert.equal(peak.y,rest.y);
    assert(peak.svgW>24.5&&peak.svgW<26,'Breath must be subtle');assert(peak.hazeOpacity>0&&peak.hazeOpacity<.8);assert(peak.mistOpacity>0&&peak.mistOpacity<.8);
    if (width === 390 && theme === 'dark') {
      await trigger.evaluate(el=>el.getAnimations({subtree:true}).forEach(a=>a.play()));
      const cdp=await context.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rest.x+28,y:rest.y+28}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:110,y:320}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await page.waitForFunction(()=>document.querySelector('[data-ghost-guide-trigger]').getBoundingClientRect().x<150);
      assert.equal(await page.locator('#quick-contact-panel').count(),0);
      const moved=await trigger.boundingBox();assert(Math.abs(moved.x+28-110)<5 && Math.abs(moved.y+28-320)<5);
      await trigger.focus();await page.keyboard.press('Home');
      await page.waitForFunction(x=>Math.abs(document.querySelector('[data-ghost-guide-trigger]').getBoundingClientRect().x-x)<2,rest.x);
      await trigger.evaluate(el=>el.blur());
    }
    // Reset animation playback; scrolling must stop decorative motion.
    await trigger.evaluate(el=>el.getAnimations({subtree:true}).forEach(a=>a.play()));
    await page.evaluate(()=>window.scrollBy(0,200));
    await page.waitForFunction(()=>document.querySelector('[data-ghost-guide-trigger]').dataset.ghostPaused==='true');
    assert.equal(await trigger.locator('svg').evaluate(el=>getComputedStyle(el).animationName),'none');
    await page.waitForFunction(()=>document.querySelector('[data-ghost-guide-trigger]').dataset.ghostPaused==='false');
    await trigger.click();await page.locator('#quick-contact-panel').waitFor();
    assert.equal(await trigger.locator('svg').evaluate(el=>getComputedStyle(el).animationName),'none');
    await page.keyboard.press('Escape');await page.locator('#quick-contact-panel').waitFor({state:'hidden'});
    // Map never adds decorative haze or breathing.
    await page.goto(new URL('/es/mapa',base).href,{waitUntil:'domcontentloaded'});await trigger.waitFor();
    assert.equal(await trigger.locator('svg').evaluate(el=>getComputedStyle(el).animationName),'none');
    console.log('PASS',width,theme,JSON.stringify({rest,peak}));
   }finally{await context.close();}
  }
 }
 const reduced=await browser.newContext({viewport:{width:390,height:812},reducedMotion:'reduce'});
 try{await reduced.route('**/*',r=>new URL(r.request().url()).origin===base.origin&&['GET','HEAD'].includes(r.request().method())?r.continue():r.abort());const page=await reduced.newPage();await page.goto(new URL('/es',base).href,{waitUntil:'domcontentloaded'});const trigger=page.locator('[data-ghost-guide-trigger]');await trigger.waitFor();assert.equal(await trigger.locator('svg').evaluate(el=>getComputedStyle(el).animationName),'none');assert.equal(await trigger.locator('[data-ghost-haze]').evaluate(el=>getComputedStyle(el).opacity),'0');assert.equal(await trigger.locator('[data-ghost-mist]').evaluate(el=>getComputedStyle(el).opacity),'0');await page.waitForTimeout(2500);assert.equal(await page.locator('[data-ghost-guide-greeting]').count(),0);console.log('PASS reduced motion');}finally{await reduced.close();}
}finally{await browser.close();}
