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
const key = 'nf-ghost-guide-position-v1';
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
  for (const width of [320, 390, 430, 1440]) {
    const height = width < 500 ? 812 : 900;
    for (const locale of ['es', 'en']) {
      for (const theme of ['dark', 'light']) {
        const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion: 'reduce', hasTouch: width < 500, isMobile: width < 500 });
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
          assert.equal(await panel.locator('a').count(), 5);
          assert.equal(await panel.locator('a[href="/' + locale + '/shuttles#nf-shuttle-search"]').count(), 1);
          assert.match(await panel.innerText(), locale === 'es' ? /Habla con nuestro equipo/ : /Talk to our team/);
          if ((width === 390 || width === 1440) && locale === 'es') await page.screenshot({path:output+'/' + width + '-' + theme + '.png'});
          await close(page, trigger);
          // Touch pointer sequence on phones; real mouse drag on desktop.
          const finishX = width < 500 ? 43 : 160;
          const finishY = 280;
          if (width < 500) {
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
          await page.waitForFunction(() => {
            const saved = JSON.parse(localStorage.getItem('nf-ghost-guide-position-v1') || '{}');
            return saved.x < 0.5 && saved.y < 0.5;
          });
          assert.equal(await panel.count(), 0, 'Dragging must not open the panel');
          const moved = await inBounds(trigger, width, height);
          assert(moved.x < initial.x - 20 && moved.y < initial.y - 20);
          await trigger.focus();
          await page.keyboard.press('ArrowDown');
          const keyboardMoved = await inBounds(trigger, width, height);
          assert(keyboardMoved.y > moved.y + 15, 'Keyboard move did not work');
          await page.keyboard.press('Enter');
          await panel.waitFor();
          await inBounds(panel,width,height);
          await close(page,trigger);
          const saved = await page.evaluate(k => localStorage.getItem(k), key);
          assert(saved);
          await page.reload({waitUntil:'domcontentloaded'});
          await trigger.waitFor();
          assert.equal(await page.evaluate(k => localStorage.getItem(k), key), saved);
          await trigger.focus();
          await page.keyboard.press('Home');
          await page.waitForFunction(k => JSON.parse(localStorage.getItem(k) || '{}').x === 1 && JSON.parse(localStorage.getItem(k) || '{}').y === 1, key);
          const reset = await inBounds(trigger,width,height);
          assert(reset.x > moved.x + 20 && reset.y > moved.y + 20);
          console.log('PASS', width, locale, theme);
        } finally { await context.close(); }
      }
    }
  }
  const context = await browser.newContext({ viewport: { width: 390, height: 812 }, reducedMotion:'reduce' });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === base.origin && ['GET','HEAD'].includes(route.request().method()) ? route.continue() : route.abort());
    const page = await context.newPage();
    await page.goto(new URL('/es/mapa',base).href,{waitUntil:'domcontentloaded'});
    const trigger = page.locator('[data-ghost-guide-trigger]');
    await trigger.click();
    await page.locator('#quick-contact-panel').waitFor();
    assert.equal(await page.locator('#quick-contact-panel a[href="/es/rutas-magicas"]').count(),1);
    await close(page,trigger);
    await page.goto(new URL('/es/internal/login',base).href,{waitUntil:'domcontentloaded'});
    assert.equal(await trigger.count(),0);
    console.log('PASS contextual map and admin exclusion');
  } finally { await context.close(); }
} finally { await browser.close(); }
