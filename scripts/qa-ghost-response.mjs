// Local-only tactile-physics checks: true pointer input, captured drag, no external calls.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.NF_PLAYWRIGHT_MODULE || 'playwright');
const base=new URL(process.env.NF_QA_BASE_URL || 'http://127.0.0.1:3110');
assert(['127.0.0.1','localhost'].includes(base.hostname));
const output=process.env.NF_QA_GHOST_OUTPUT || 'test-results/ghost-response';await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.NF_CHROMIUM_PATH?{executablePath:process.env.NF_CHROMIUM_PATH}:{})});
try{
 for(const [width,height,touch,theme,locale] of [[390,812,true,'dark','es'],[430,812,true,'light','en'],[768,1024,true,'dark','es'],[844,390,true,'light','en'],[1440,900,false,'dark','es']]){
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'no-preference',colorScheme:theme});
  try{
   await ctx.addInitScript(t=>{localStorage.setItem('nf-theme',t);sessionStorage.setItem('nf-ghost-greeting-seen-v1','1');},theme);
   await ctx.route('**/*',r=>new URL(r.request().url()).origin===base.origin&&['GET','HEAD'].includes(r.request().method())?r.continue():r.abort());
   const page=await ctx.newPage();await page.goto(new URL('/'+locale+'/shuttles',base).href,{waitUntil:'domcontentloaded'});const trigger=page.locator('[data-ghost-guide-trigger]');await trigger.waitFor();
   const cdp=touch?await ctx.newCDPSession(page):null;
   const start=async(x,y)=>{if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});else{await page.mouse.move(x,y);await page.mouse.down();}};
   const move=async(x,y)=>{if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]});else await page.mouse.move(x,y);};
   const end=async()=>{if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.mouse.up();};
   const frame=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await trigger.evaluate(el=>{window.qaCapture={got:0,lost:0};el.addEventListener('gotpointercapture',()=>window.qaCapture.got++);el.addEventListener('lostpointercapture',()=>window.qaCapture.lost++);});
   const mark=trigger.locator('[data-ghost-mark-feedback]');const panel=page.locator('#quick-contact-panel');const initial=await trigger.boundingBox();assert.equal(initial.width,56);assert.equal(initial.height,56);
   const restingColors={background:'rgb(41, 223, 255)',color:'rgb(18, 25, 43)'};
   const stateColors=(state,background,color)=>page.waitForFunction(({state,background,color})=>{const el=document.querySelector('[data-ghost-guide-trigger]');const s=getComputedStyle(el);return el.dataset.ghostSurface===state&&s.backgroundColor===background&&s.color===color},{state,background,color});
   await stateColors('closed',restingColors.background,restingColors.color);
   await start(initial.x+28,initial.y+28);await stateColors('closed',restingColors.background,restingColors.color);
   await page.waitForFunction(()=>document.querySelector('[data-ghost-mark-feedback]').getBoundingClientRect().width<23.4);
   let box=await trigger.boundingBox();assert.equal(box.width,56);assert.equal(box.height,56);assert.equal(box.x,initial.x);assert.equal(box.y,initial.y);
   await page.screenshot({path:output+'/'+width+'-'+theme+'-pressed.png'});
   await end();await panel.waitFor();await stateColors('open','rgb(18, 25, 43)','rgb(41, 223, 255)');
   await page.waitForFunction(()=>document.querySelector('[data-ghost-mark-feedback]').getBoundingClientRect().width>24.8);
   box=await trigger.boundingBox();assert.equal(box.width,56);assert.equal(box.height,56);assert.equal(box.x,initial.x);assert.equal(box.y,initial.y);
   const peak=await mark.boundingBox();assert(peak.width<27.2);await page.screenshot({path:output+'/'+width+'-'+theme+'-approach.png'});
   await page.waitForFunction(()=>Math.abs(document.querySelector('[data-ghost-mark-feedback]').getBoundingClientRect().width-24)<.1&&Number(getComputedStyle(document.querySelector('[data-ghost-response]')).opacity)===0);
   assert.equal(await trigger.locator('[data-ghost-response]').evaluate(el=>el.getAnimations().length),0);
   await page.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
   if(!touch)await page.mouse.move(20,100);
   await page.waitForFunction(rest=>{const el=document.querySelector('[data-ghost-guide-trigger]');const s=getComputedStyle(el);return el.dataset.ghostSurface==='closed'&&s.backgroundColor===rest.background&&s.color===rest.color},restingColors);
   await start(initial.x+28,initial.y+28);
   // Actual intermediate points after two animation frames. No easing applies to position.
   const target={x:Math.min(width-50,180),y:Math.min(height-70,220)};let maximumError=0;
   for(let i=1;i<=8;i++){
    const x=initial.x+28+((target.x-initial.x-28)*i/8), y=initial.y+28+((target.y-initial.y-28)*i/8);
    await move(x,y);await frame();box=await trigger.boundingBox();
    const error=Math.hypot(box.x+28-x,box.y+28-y);maximumError=Math.max(maximumError,error);
    assert(error<3,'Drag lag/error '+error+' at point '+i);assert.equal(box.width,56);assert.equal(box.height,56);
   }
   await move(1,1);await frame();box=await trigger.boundingBox();assert(box.x>=15&&box.y>=64);assert.equal(box.width,56);
   await move(width-1,height-1);await frame();box=await trigger.boundingBox();assert(box.x+56<=width-15&&box.y+56<=height-15);
   await move(target.x,target.y);await frame();await end();await frame();box=await trigger.boundingBox();const released={x:box.x,y:box.y};
   await page.waitForTimeout(650);box=await trigger.boundingBox();assert(Math.hypot(box.x-released.x,box.y-released.y)<1,'Position changed after release');assert.equal(await panel.count(),0);
   const capture=await page.evaluate(()=>window.qaCapture);assert(capture.got>=1&&capture.lost>=1,'Pointer capture lifecycle missing');
   await trigger.focus();await page.keyboard.press('Home');await frame();box=await trigger.boundingBox();assert(Math.hypot(box.x-initial.x,box.y-initial.y)<1);
   console.log('PASS',width,height,theme,locale,JSON.stringify({peak:peak.width,maximumError,capture}));
  }finally{await ctx.close();}
 }
 const ctx=await browser.newContext({viewport:{width:390,height:812},reducedMotion:'reduce',hasTouch:true,isMobile:true});try{await ctx.route('**/*',r=>new URL(r.request().url()).origin===base.origin&&['GET','HEAD'].includes(r.request().method())?r.continue():r.abort());const p=await ctx.newPage();await p.goto(new URL('/es/shuttles',base).href);const t=p.locator('[data-ghost-guide-trigger]');await t.waitFor();await t.click();await p.locator('#quick-contact-panel').waitFor();assert.equal((await t.locator('[data-ghost-mark-feedback]').boundingBox()).width,24);assert.equal(await t.locator('[data-ghost-response]').evaluate(e=>getComputedStyle(e).animationName),'none');console.log('PASS reduced motion: no opening approach or halo');}finally{await ctx.close();}
}finally{await browser.close();}
