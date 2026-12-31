// Local-only browser regression: no third-party requests, booking submissions or messages.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.NF_PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.env.NF_QA_BASE_URL || 'http://127.0.0.1:3100');
assert(['127.0.0.1','localhost'].includes(base.hostname), 'QA must be loopback-only');
const output = process.env.NF_QA_GHOST_OUTPUT || 'test-results/ghost-guide';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.env.NF_CHROMIUM_PATH ? { executablePath: process.env.NF_CHROMIUM_PATH } : {}) });
const close = async (page, trigger) => {
  await page.keyboard.press('Escape');
  await page.locator('#quick-contact-panel').waitFor({ state: 'hidden' });
  assert(await trigger.evaluate(el => document.activeElement === el));
};
const inBounds = async (locator, width, height) => {
  const box = await locator.boundingBox();
  assert(box && box.x >= 10 && box.y >= 64 && box.x + box.width <= width - 10 && box.y + box.height <= height - 10, 'Element outside safe area: ' + JSON.stringify(box));
  return box;
};
try {
  for (const width of [320, 390, 430, 768, 844, 1440]) {
    const height = width === 844 ? 390 : width === 768 ? 1024 : width < 500 ? 812 : 900;
    const touch = width < 1000;
    for (const locale of ['es', 'en']) {
      for (const theme of ['dark', 'light']) {
        const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion: 'reduce', hasTouch: touch, isMobile: touch });
        try {
          await context.addInitScript(value => { localStorage.setItem('nf-theme', value); }, theme);
          await context.route('**/*', route => {
            const request = route.request();
            return new URL(request.url()).origin === base.origin && ['GET','HEAD'].includes(request.method()) ? route.continue() : route.abort();
          });
          const page = await context.newPage();
          await page.goto(new URL('/' + locale + '/shuttles', base).href, { waitUntil:'domcontentloaded' });
          const trigger = page.locator('[data-ghost-guide-trigger]');
          await trigger.waitFor();
          const initial = await inBounds(trigger, width, height);
          await trigger.click();
          const panel = page.locator('#quick-contact-panel');
          await panel.waitFor();
          await inBounds(panel, width, height);
          assert.equal(await panel.locator('a[href^="https://wa.me"],a[href^="mailto:"]').count(), 2);
          assert(await panel.locator('[data-ghost-search]').isVisible());
          assert((await panel.boundingBox()).width <= 320);
          assert.match(await panel.innerText(), locale === 'es' ? /Antes de pagar/ : /Before you pay/);
          await panel.locator('summary').click();
          assert.equal(await panel.locator('details[open]').count(),1);
          assert.match(await panel.locator('details').innerText(), locale === 'es' ? /equipaje especial/ : /special luggage/);
          await panel.locator('summary').click();
          if ((width === 390 || width === 430 || width === 768 || width === 844 || width === 1440) && locale === 'es') {
            await page.screenshot({path:output+'/' + width + '-' + theme + '.png'});
            await trigger.screenshot({path:output+'/launcher-' + width + '-' + theme + '.png'});
          }
          await close(page, trigger);
          // Touch pointer sequence on phones; real mouse drag on desktop.
          const finishX = touch ? 43 : 160;
          const finishY = 280;
          if (touch) {
            const cdp = await context.newCDPSession(page);
            await cdp.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x:initial.x+28,y:initial.y+28}]});
            await cdp.send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[{x:finishX,y:finishY}]});
            await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
          } else {
            await page.mouse.move(initial.x+28, initial.y+28);
            await page.mouse.down();
            await page.mouse.move(finishX,finishY,{steps:8});
            await page.mouse.up();
          }
          await page.waitForFunction(({ x, y }) => {
            const box = document.querySelector('[data-ghost-guide-trigger]').getBoundingClientRect();
            return box.x < x - 20 && box.y < y - 20;
          }, initial);
          assert.equal(await panel.count(), 0, 'Dragging must not open the panel');
          const moved = await inBounds(trigger, width, height);
          assert(moved.x < initial.x - 20 && moved.y < initial.y - 20);
          assert(Math.abs((moved.x+28)-finishX)<5 && Math.abs((moved.y+28)-finishY)<5, 'Launcher snapped away from the release point');
          await trigger.focus();
          await page.keyboard.press('ArrowDown');
          await page.waitForFunction(y => document.querySelector('[data-ghost-guide-trigger]').getBoundingClientRect().y > y + 15, moved.y);
          const keyboardMoved = await inBounds(trigger, width, height);
          assert(keyboardMoved.y > moved.y + 15, 'Keyboard move did not work');
          await page.keyboard.press('Enter');
          await panel.waitFor();
          await inBounds(panel,width,height);
          await close(page,trigger);
          await trigger.focus();
          await page.keyboard.press('Home');
          await page.waitForFunction(({ x,y }) => {
            const box = document.querySelector('[data-ghost-guide-trigger]').getBoundingClientRect();
            return Math.abs(box.x-x)<3 && Math.abs(box.y-y)<3;
          }, initial);
          await page.reload({waitUntil:'domcontentloaded'});
          await trigger.waitFor();
          const reset = await inBounds(trigger,width,height);
          assert(Math.abs(reset.x-(width-16-56))<3 && Math.abs(reset.y-(height-16-56))<3, 'Default position changed');
          console.log('PASS', width, locale, theme);
        } finally { await context.close(); }
      }
    }
  }
  for (const locale of ['es','en']) {
    const context = await browser.newContext({ viewport:{width:390,height:812}, reducedMotion:'no-preference', hasTouch:true,isMobile:true });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === base.origin && ['GET','HEAD'].includes(route.request().method()) ? route.continue() : route.abort());
      const page = await context.newPage();
      await page.goto(new URL('/' + locale,base).href,{waitUntil:'domcontentloaded'});
      const greeting = page.locator('[data-ghost-guide-greeting]');
      await greeting.waitFor({state:'visible',timeout:10000});
      assert.match(await greeting.innerText(), locale === 'es' ? /¡Boo!/ : /Boo!/);
      const vector = page.locator('[data-ghost-guide-trigger] svg');
      const mark = await vector.boundingBox();
      assert(mark && Math.abs(mark.width-24)<1 && Math.abs(mark.height-24)<1,'Original vector size changed');
      await inBounds(greeting,390,812);
      await page.screenshot({path:output+'/greeting-' + locale + '.png'});
      await page.evaluate(() => window.scrollBy(0,200));
      await greeting.waitFor({state:'hidden'});
      await page.reload({waitUntil:'domcontentloaded'});
      await page.waitForTimeout(2600);
      assert.equal(await greeting.count(),0,'Greeting should appear once per session');
      console.log('PASS greeting',locale);
    } finally {await context.close();}
  }
  const context = await browser.newContext({ viewport: { width: 390, height: 812 }, reducedMotion:'reduce' });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === base.origin && ['GET','HEAD'].includes(route.request().method()) ? route.continue() : route.abort());
    const page = await context.newPage();
    await page.goto(new URL('/es/mapa',base).href,{waitUntil:'domcontentloaded'});
    const trigger = page.locator('[data-ghost-guide-trigger]');
    await trigger.click();
    await page.locator('#quick-contact-panel').waitFor();
    const quick=page.locator('[data-map-quick-filters="ghost"]');
    await quick.locator('[data-quick-cat="banco"]').click();
    await page.waitForURL('**/mapa?cats=banco');
    await quick.locator('[data-quick-cat="puerto"]').click();
    await page.waitForURL(url=>url.searchParams.get('cats')==='banco,puerto');
    await quick.locator('[data-quick-cat="all"]').click();
    await page.waitForURL(url=>!url.searchParams.has('cats'));
    await close(page,trigger);
    await page.getByRole('button',{name:'Abrir menú',exact:true}).click();
    const drawer=page.getByRole('dialog');
    await drawer.waitFor();
    assert.equal(await trigger.evaluate(el=>{const r=el.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('[data-ghost-guide-trigger]')===el;}),false,'Launcher obstructs the navigation drawer');
    await page.keyboard.press('Escape');
    await drawer.waitFor({state:'hidden'});
    await page.goto(new URL('/es/shuttles',base).href,{waitUntil:'domcontentloaded'});
    const book=page.getByRole('button',{name:'Solicitar reserva',exact:true}).first();
    await book.click();
    const booking=page.getByRole('dialog');
    await booking.waitFor();
    assert.equal(await trigger.evaluate(el=>{const r=el.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('[data-ghost-guide-trigger]')===el;}),false,'Launcher obstructs the booking dialog');
    await page.keyboard.press('Escape');
    await booking.waitFor({state:'hidden'});
    await page.goto(new URL('/es/internal/login',base).href,{waitUntil:'domcontentloaded'});
    assert.equal(await trigger.count(),0);
    console.log('PASS contextual map and admin exclusion');
  } finally { await context.close(); }
} finally { await browser.close(); }
