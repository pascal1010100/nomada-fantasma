// Isolated, read-only mobile navigation regression. Uses an existing local app.
// No analytics, Supabase mutations, external navigation or emails.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.NF_PLAYWRIGHT_MODULE || "playwright");
const base = new URL(process.env.NF_QA_BASE_URL || "http://127.0.0.1:3100");
assert(["localhost", "127.0.0.1"].includes(base.hostname), "QA requires a local server");
const output = process.env.NF_QA_OUTPUT || "test-results/mobile-menu";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true, ...(process.env.NF_CHROMIUM_PATH ? { executablePath: process.env.NF_CHROMIUM_PATH } : {}),
});

try {
  for (const width of [320, 390, 430]) {
    for (const locale of ["es", "en"]) {
      for (const theme of ["dark", "light"]) {
        const context = await browser.newContext({
          viewport: { width, height: width === 320 ? 568 : 844 },
          colorScheme: theme, reducedMotion: "reduce",
        });
        try {
          await context.route("**/*", route => {
            const req = route.request();
            return new URL(req.url()).origin === base.origin && ["GET", "HEAD"].includes(req.method())
              ? route.continue() : route.abort();
          });
          const page = await context.newPage();
          await page.addInitScript(theme => localStorage.setItem("nf-theme", theme), theme);
          const response = await page.goto(new URL("/" + locale, base).href, { waitUntil: "domcontentloaded" });
          assert(response?.ok());
          await page.waitForFunction(theme => document.documentElement.classList.contains("dark") === (theme === "dark"), theme);
          const trigger = page.getByRole("button", { name: locale === "es" ? "Abrir menú" : "Open menu", exact: true });
          const closeName = locale === "es" ? "Cerrar menú" : "Close menu";
          const drawer = page.getByRole("dialog", { name: "Nómada Fantasma" });
          await trigger.focus();
          await trigger.click();
          await drawer.waitFor();
          const close = drawer.getByRole("button", { name: closeName });
          await page.waitForFunction(() => document.querySelector("#mobile-drawer")?.contains(document.activeElement));
          assert(await close.evaluate(el => document.activeElement === el));
          assert(await drawer.getByText(locale === "es" ? "Explora más allá" : "Explore Beyond", { exact: true }).isVisible());
          await drawer.locator("img[src='/brand/favicon-source.png']").waitFor({ state: "visible" });
          await page.waitForFunction(() => { const image = document.querySelector("#mobile-drawer img"); return image?.complete && image.naturalWidth > 0; });
          assert.equal(await drawer.getByRole("navigation").getByRole("link").count(), 6);
          assert.equal(await drawer.locator('a[aria-current="page"]').getAttribute("href"), "/" + locale);
          assert.equal(await drawer.locator('a[href^="/' + (locale === "es" ? "en" : "es") + '/"]').count(), 0);
          assert.equal(await drawer.getByRole("button", { name: /tema claro|tema oscuro|light theme|dark theme/i }).count(), 0);
          assert.equal(await drawer.getByRole("link", { name: /cambiar a inglés|switch to spanish/i }).count(), 0);
          assert.equal(await page.evaluate(() => document.body.style.overflow), "hidden");
          assert(await drawer.evaluate(el => {
            const b = el.getBoundingClientRect();
            return b.right <= document.documentElement.clientWidth + 1 && b.left >= 0
              && el.scrollWidth <= el.clientWidth + 1;
          }), "Drawer has horizontal overflow");
          if (width === 390) await page.screenshot({ path: join(output, locale + "-" + width + "-" + theme + ".png"), animations: "disabled" });

          // Backwards from the first control must cycle to the Instagram link,
          // also scrolling it into view at the smallest viewport height.
          await page.keyboard.press("Shift+Tab");
          const instagram = drawer.locator('[data-mobile-menu-footer] a[href="https://www.instagram.com/nomadafantasma.gt/"]');
          assert(await instagram.evaluate(el => document.activeElement === el));
          await instagram.scrollIntoViewIfNeeded();
          assert(await instagram.evaluate(el => {
            const b = el.getBoundingClientRect();
            const x = b.left + b.width / 2;
            const y = b.top + b.height / 2;
            return b.height >= 44 && el.contains(document.elementFromPoint(x, y));
          }), "Instagram is occluded by a floating widget");
          const ghost = page.getByRole("button", { name: locale === "es" ? "Abrir opciones de ayuda" : "Open help options" });
          assert(await ghost.evaluate(el => {
            const b = el.getBoundingClientRect();
            return document.getElementById("mobile-drawer").contains(document.elementFromPoint(b.left + b.width/2, b.top + b.height/2));
          }), "Contact widget overlays the dialog");
          await page.keyboard.press("Tab");
          assert(await close.evaluate(el => document.activeElement === el));
          await page.keyboard.press("Escape");
          await drawer.waitFor({ state: "detached" });
          assert(await trigger.evaluate(el => document.activeElement === el));
          assert.notEqual(await page.evaluate(() => document.body.style.overflow), "hidden");

          await trigger.click();
          await drawer.waitFor();
          await page.mouse.click(4, 50);
          await drawer.waitFor({ state: "detached" });
          await trigger.click();
          await drawer.waitFor();
          await drawer.locator('a[href="/' + locale + '/contacto"]').click();
          await page.waitForURL(url => url.pathname === "/" + locale + "/contacto");
          await drawer.waitFor({ state: "detached" });
          await trigger.click();
          await drawer.waitFor();
          assert.equal(await drawer.locator('a[aria-current="page"]').getAttribute("href"), "/" + locale + "/contacto");
          await close.click();
          await drawer.waitFor({ state: "detached" });
          console.log("PASS", locale, width, theme);
        } finally {
          await context.close();
        }
      }
    }
  }
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  try {
    await context.route("**/*", route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    const page = await context.newPage();
    await page.goto(new URL("/es", base).href);
    assert.equal(await page.getByRole("button", { name: "Abrir menú" }).isVisible(), false);
    assert.equal(await page.locator("header nav ul a").filter({ hasText: "Inicio" }).isVisible(), true);
    assert.equal(await page.locator("#mobile-drawer").count(), 0);
    console.log("PASS desktop unchanged");
  } finally { await context.close(); }
} finally {
  await browser.close();
}
