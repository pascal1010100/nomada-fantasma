// Local loopback UI sample; records actual frame geometry, never production writes or analytics.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.NF_PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.NF_QA_BASE_URL||'http://127.0.0.1:3110');assert(['127.0.0.1','localhost'].includes(base.hostname));
const browser=await chromium.launch({headless:true,...(process.env.NF_CHROMIUM_PATH?{executablePath:process.env.NF_CHROMIUM_PATH}:{})});
try{
 for(const [width,height,locale,reduce] of [[320,812,'es',false],[390,844,'en',false],[430,900,'es',false],[768,1024,'en',false],[844,390,'es',false],[1440,900,'en',false],[390,844,'es',true]]){
  if(process.env.NF_QA_FLUIDITY_ONLY&&!process.env.NF_QA_FLUIDITY_ONLY.split(',').includes(width+':'+(reduce?'reduce':'motion')))continue;
  const touch=width<1000;
  const ctx=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:reduce?'reduce':'no-preference'});
  try{
   await ctx.route('**/*',r=>new URL(r.request().url()).origin===base.origin&&['GET','HEAD'].includes(r.request().method())?r.continue():r.abort());
   const p=await ctx.newPage();p.setDefaultTimeout(15000);
   const launcher=p.locator('[data-ghost-guide-trigger]'),panel=p.locator('#quick-contact-panel');
   const visit=path=>p.goto(new URL('/'+locale+path,base).href,{waitUntil:'domcontentloaded'});
   const settle=()=>p.waitForTimeout(reduce?50:260);
   const capture=async(name,action)=>{
    await p.evaluate(()=>{window.__ghostFrames=[];window.__ghostCapture=true;const frame=()=>{const a=document.querySelector('#quick-contact-panel')?.getBoundingClientRect(),b=document.querySelector('[data-ghost-guide-trigger]')?.getBoundingClientRect();if(a&&b)window.__ghostFrames.push([Math.round(performance.now()),a.y,a.height,b.x,b.y]);if(window.__ghostCapture)requestAnimationFrame(frame);};requestAnimationFrame(frame);});
    await p.waitForTimeout(40);await action();await settle();
    const samples=await p.evaluate(()=>{window.__ghostCapture=false;return window.__ghostFrames;});
    assert(samples.length>2,name+' insufficient frame samples');
    const first=samples[0],last=samples.at(-1),total=Math.abs(last[2]-first[2]);let peak=0,launcherJump=0;
    for(let i=1;i<samples.length;i++){peak=Math.max(peak,Math.abs(samples[i][2]-samples[i-1][2]));launcherJump=Math.max(launcherJump,Math.abs(samples[i][3]-samples[i-1][3]),Math.abs(samples[i][4]-samples[i-1][4]));}
    assert(launcherJump<=1,name+' launcher moved without gesture: '+launcherJump);
    // A single-frame snap was 76–102px before the fix. Large content changes
    // must now contain intermediate geometry, not just a late jump.
    if(!reduce&&total>40){assert(peak<total*.88,name+' panel snapped '+peak+' of '+total);assert(samples.some(f=>Math.abs(f[2]-first[2])>3&&Math.abs(f[2]-last[2])>3),name+' no intermediate height');}
    console.log('FRAME',width,locale,reduce,name,'total',total.toFixed(1),'peak',peak.toFixed(1),'launcher',launcherJump.toFixed(1));return {total,peak};
   };
   await visit('');await launcher.click();await panel.waitFor();await settle();
   await capture('guided entry',()=>panel.locator('[data-ghost-interest="shuttles"]').click());
   await capture('origin',()=>panel.locator('[data-ghost-shuttle-place="san-pedro-la-laguna"]').click());
   await capture('destination',()=>panel.locator('[data-ghost-shuttle-place="lanquin-semuc-champey"]').click());
   const request=panel.locator('[data-ghost-action-footer] [data-ghost-trip-request]');await request.waitFor();assert(await request.isDisabled());assert(await request.evaluate(el=>{const r=el.getBoundingClientRect(),p=document.querySelector('#quick-contact-panel').getBoundingClientRect();return r.top>=p.top&&r.bottom<=p.bottom+.5}),'Step 4 action is not visible');
   await capture('cancel',()=>panel.locator('[data-ghost-shuttle-cancel]').click());
   await capture('category',()=>panel.locator('[data-ghost-interest="experiences"]').click());
   await capture('clear',()=>panel.locator('[data-ghost-search-clear]').click());
   await capture('search',()=>panel.locator('[data-ghost-search]').fill('Flores'));
   await capture('search clear',()=>panel.locator('[data-ghost-search-clear]').click());
   await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
   const initial=await launcher.boundingBox();assert(Math.abs(initial.width-56)<.5&&Math.abs(initial.height-56)<.5);assert(Math.abs(initial.x-(width-72))<3&&Math.abs(initial.y-(height-72))<3,'default corner changed');
   // Native scrolling does not move the floating launcher.
   await p.evaluate(()=>window.scrollBy(0,220));await settle();const scrolled=await launcher.boundingBox();assert(Math.abs(scrolled.x-initial.x)<1&&Math.abs(scrolled.y-initial.y)<1);
   // Live, incremental drag instead of an artificial jump on release.
   const x=initial.x+28,y=initial.y+28,finishX=width<500?48:160,finishY=Math.min(height-95,250);
   const cdp=await ctx.newCDPSession(p);
   if(touch){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=5;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(finishX-x)*i/5,y:y+(finishY-y)*i/5}]});await p.waitForTimeout(25);}}
   else{await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(finishX,finishY,{steps:5});}
   await p.waitForTimeout(100);const held=await launcher.boundingBox();
   if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();
   await settle();const released=await launcher.boundingBox();assert(Math.abs(released.x-held.x)<2&&Math.abs(released.y-held.y)<2,'release snaps');assert(Math.abs(released.x+28-finishX)<4&&Math.abs(released.y+28-finishY)<4,'pointer target lost');assert.equal(await panel.count(),0);
   await launcher.focus();await p.keyboard.press('Home');await settle();const reset=await launcher.boundingBox();assert(Math.abs(reset.x-initial.x)<3&&Math.abs(reset.y-initial.y)<3);
   if(width===390&&!reduce){
    await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1.5});await settle();
    const zoom=await p.evaluate(()=>{const r=document.querySelector('[data-ghost-guide-trigger]').getBoundingClientRect(),v=window.visualViewport;return{right:r.right,bottom:r.bottom,width:r.width,height:r.height,rightLimit:v.offsetLeft+v.width,bottomLimit:v.offsetTop+v.height};});
    assert(zoom.right<=zoom.rightLimit-15&&zoom.bottom<=zoom.bottomLimit-15,'launcher outside real visual viewport '+JSON.stringify(zoom));
    await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});await settle();
    await launcher.click();await panel.waitFor();await panel.locator('[data-ghost-search]').focus();await p.setViewportSize({width,height:450});await settle();
    const keyboard=await launcher.boundingBox(),box=await panel.boundingBox();assert(keyboard.y+56<=434.5&&box.y+box.height<=440);await p.setViewportSize({width,height});await settle();await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
   }
   await visit('/rutas-magicas/lago-atitlan/san-pedro/tours/altitude-diver');await launcher.click();await panel.waitFor();await panel.locator('[data-ghost-feature-next]').waitFor();await settle();await capture('featured alternate',()=>panel.locator('[data-ghost-feature-next]').click());await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
   console.log('PASS',width,locale,reduce,'fluidity, scroll, drag, viewport, route context');
  }finally{await ctx.close();}
 }
}finally{await browser.close();}
