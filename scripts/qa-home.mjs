// Read-only browser smoke tests. Run against a locally built Next.js server.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { mapPlaces, inactiveMapPlace } from "./fixtures/map-places.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.NF_PLAYWRIGHT_MODULE || "playwright");
const base = new URL(process.env.NF_QA_BASE_URL || "http://127.0.0.1:3100");
assert(["127.0.0.1", "localhost"].includes(base.hostname), "QA is local-only");
const output = process.env.NF_QA_OUTPUT || "test-results/home";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const failures = [];
const check = async (name, fn) => {
  try { await fn(); console.log("PASS " + name); }
  catch (error) { failures.push(name + ": " + error.message); console.error("FAIL " + name + ": " + error.message); }
};

try {
  for (const width of [320, 375, 768, 1024, 1440, 1920]) {
    for (const locale of ["es", "en"]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "dark", reducedMotion: "reduce" });
      // Never call external services, submit bookings, or send messages.
      await context.route("**/*", route => {
        const request = route.request();
        const url = new URL(request.url());
        return url.origin === base.origin && ["GET", "HEAD"].includes(request.method())
          ? route.continue() : route.abort();
      });
      const page = await context.newPage();
      const label = locale + " " + width;
      await check(label + " loads without horizontal overflow", async () => {
        const response = await page.goto(new URL("/" + locale, base).href, { waitUntil: "domcontentloaded" });
        assert(response?.ok(), "Expected HTTP success");
        const html = await response.text();
        for (const namespace of ["ShuttleEmail", "GuideEmail", "ReservationEmail", "ReservationApi"]) {
          assert(!html.includes(namespace), "Server-only namespace serialized to home: " + namespace);
        }
        await page.locator("#nf-home-title").waitFor();
        assert.equal(await page.locator('link[href*="unpkg.com/leaflet"], link[rel="preconnect"][href*="unpkg.com"]').count(), 0, "Home should not load remote Leaflet CSS");
        assert.equal(await page.locator("html").getAttribute("lang"), locale);
        assert.equal(await page.locator("h1").count(), 1);
        assert.equal(await page.locator("#nf-home-title").isVisible(), true);
        const homeHero = page.locator('section[aria-labelledby="nf-home-title"]');
        assert.equal((await homeHero.locator("[data-hero-country]").innerText()).toLowerCase(), "guatemala");
        assert.match(await homeHero.locator("[data-hero-invitation]").innerText(), locale === "es" ? /Guatemala te espera\..*Descubre lugares extraordinarios/s : /Guatemala awaits\..*Discover extraordinary places/s);
        assert(await homeHero.locator('a[href="/' + locale + '/shuttles"]').isVisible());
        assert(await homeHero.locator('a[href="/' + locale + '/rutas-magicas"]').isVisible());
        const sizes = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
        const brand = page.locator("header nav > a").first();
        assert(await brand.isVisible());
        assert(await brand.evaluate(el => { const text = el.lastElementChild; return !!text && text.scrollWidth <= text.clientWidth + 1 && el.getBoundingClientRect().right <= document.documentElement.clientWidth; }), "Brand text is clipped");
        assert(sizes.content <= sizes.viewport + 1, "Horizontal overflow: " + JSON.stringify(sizes));
      });
      await check(label + " localized discovery links", async () => {
        const discovery = page.locator('section[aria-labelledby="nf-discovery-title"]');
        for (const href of ["/rutas-magicas", "/shuttles", "/mapa?town=san-pedro"]) {
          const link = discovery.locator('a[href="/' + locale + href + '"]');
          assert.equal(await link.count(), 1, "Missing locale-specific discovery link " + href);
          assert(await link.isVisible(), "Missing visible link " + href);
        }
        const opposite = locale === "es" ? "en" : "es";
        assert.equal(await discovery.locator('a[href^="/' + opposite + '/"]').count(), 0, "Discovery links must not cross locales");
        const footerNav = page.locator("footer nav");
        for (const href of ["/rutas-magicas", "/shuttles", "/mapa", "/contacto"]) {
          assert.equal(await footerNav.locator('a[href="/' + locale + href + '"]').count(), 1, "Footer missing localized link " + href);
        }
        assert.equal(await footerNav.locator('a[href^="/' + opposite + '/"]').count(), 0, "Footer links must not cross locales");
        assert.equal(await page.getByRole("button", { name: /pausar animación|pause sonar animation/i }).count(), 0);
      });
      await check(label + " navbar preferences visible and usable", async () => {
        const nav = page.locator("header nav").first();
        const languageLabel = locale === "es" ? "Cambiar a Inglés" : "Switch to Spanish";
        const lightLabel = locale === "es" ? "Tema claro" : "Light theme";
        const darkLabel = locale === "es" ? "Tema oscuro" : "Dark theme";
        const language = nav.getByRole("link", { name: languageLabel, exact: true });
        const light = nav.getByRole("button", { name: lightLabel, exact: true });
        const dark = nav.getByRole("button", { name: darkLabel, exact: true });
        const mobile = width < 1280;
        await page.waitForFunction(() => document.documentElement.classList.contains("dark"));
        assert.equal(await language.count(), 1, "Language control must be in navbar, not in drawer");
        assert(await language.isVisible());
        assert(await light.isVisible(), "Light theme control hidden");
        if (mobile) {
          const menu = nav.getByRole("button", { name: locale === "es" ? "Abrir menú" : "Open menu" });
          for (const control of [language, light, menu]) {
            const bounds = await control.boundingBox();
            assert(bounds && bounds.width >= 44 && bounds.height >= 44, "Touch target must be at least 44px");
          }
          const layout = await nav.evaluate(el => {
            const brand = el.querySelector("a");
            const controls = el.lastElementChild;
            return { brandRight: brand.getBoundingClientRect().right, controlsLeft: controls.getBoundingClientRect().left, controlsRight: controls.getBoundingClientRect().right, viewport: document.documentElement.clientWidth };
          });
          assert(layout.brandRight <= layout.controlsLeft + 1 && layout.controlsRight <= layout.viewport, "Brand and controls overlap or overflow");
        }
        if (width === 375 || width === 1440) {
          await page.screenshot({ path: join(output, locale + "-" + width + "-dark.png"), fullPage: true, animations: "disabled" });
        }
        await light.click();
        await page.waitForFunction(() => !document.documentElement.classList.contains("dark") && localStorage.getItem("nf-theme") === "light");
        if (width === 375 || width === 1440) {
          await page.screenshot({ path: join(output, locale + "-" + width + "-light.png"), fullPage: true, animations: "disabled" });
        }
        assert(await dark.isVisible(), "Dark theme control hidden");
        await dark.click();
        await page.waitForFunction(() => document.documentElement.classList.contains("dark") && localStorage.getItem("nf-theme") === "dark");
        if (width === 320 || width === 375 || width === 1440) {
          // Keep the current path and query when changing languages; preserve explicit theme.
          await light.click();
          await page.waitForFunction(() => localStorage.getItem("nf-theme") === "light");
          await page.goto(new URL("/" + locale + "/rutas-magicas?region=america&q=Atitlan", base).href);
          await language.click();
          const opposite = locale === "es" ? "en" : "es";
          await page.waitForURL(url => url.pathname === "/" + opposite + "/rutas-magicas" && url.searchParams.get("region") === "america" && url.searchParams.get("q") === "Atitlan");
          await page.waitForFunction(expected => document.documentElement.lang === expected, opposite);
          await page.waitForFunction(() => !document.documentElement.classList.contains("dark") && localStorage.getItem("nf-theme") === "light");
          await page.goto(new URL("/" + locale, base).href);
        }
      });
      if (width === 375) {
        await check(label + " mobile menu and focus restoration", async () => {
          const trigger = page.getByRole("button", { name: locale === "es" ? "Abrir menú" : "Open menu" });
          await trigger.click();
          const drawer = page.getByRole("dialog");
          await drawer.waitFor({ state: "visible" });
          assert.equal(await drawer.getByRole("button", { name: /tema claro|tema oscuro|light theme|dark theme/i }).count(), 0);
          assert.equal(await drawer.getByRole("link", { name: /cambiar a inglés|switch to spanish/i }).count(), 0);
          await page.waitForFunction(() => document.querySelector("#mobile-drawer")?.contains(document.activeElement));
          await page.keyboard.press("Escape");
          await drawer.waitFor({ state: "hidden" });
          assert(await trigger.evaluate(el => document.activeElement === el));
        });
      }
      await context.close();
    }
  }
  // Real curated reference data must render for the new towns without browser DB calls.
  for (const locale of ["es", "en"]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    await context.route("**/*", route => new URL(route.request().url()).origin === base.origin && ["GET", "HEAD"].includes(route.request().method()) ? route.continue() : route.abort());
    const page = await context.newPage();
    await check(locale + " new town map references", async () => {
      const full = await page.goto(new URL("/" + locale + "/mapa", base).href, { waitUntil: "domcontentloaded" });
      assert(full?.ok());
      const directory = page.locator("#map-directory");
      await directory.waitFor({ state: "attached" });
      const seo = await page.locator('script[type="application/ld+json"]').evaluateAll(scripts => scripts.map(s => JSON.parse(s.textContent)).find(s => s["@type"] === "CollectionPage"));
      assert(seo, "Map directory structured data missing");
      assert.equal(seo.mainEntity.numberOfItems, await directory.locator("li").count());
      assert.equal(seo.mainEntity.itemListElement.filter(entry => entry.item.subjectOf).length, 15);
      assert.equal(await directory.locator('a[href^="https://www.google.com/maps/search/?api=1&query="]').count() >= 12, true);
      const ghost = page.locator("[data-explore-mode=ghost]");
      await ghost.waitFor();
      assert.equal(await directory.locator('[data-ghost-point]').count(), 0);
      await ghost.click();
      await page.waitForFunction(() => document.querySelectorAll('#map-directory [data-ghost-point="true"]').length === 3);
      assert.equal(await directory.locator('[data-ghost-point] a[href^="https://www.google.com/maps"]').count(), 0, "Restricted references must not offer directions");
      assert.equal(await directory.locator('[data-ghost-point] a').count(), 3, "Each reference needs its source");
      assert.equal(await directory.locator('[data-ghost-point]').filter({ hasText: /Rey Tepepul/ }).count(), 1);
      assert.equal(await directory.locator('[data-ghost-point]').filter({ hasText: /Isla de los Gatos|Playa La Finca/ }).count(), 0);
      await ghost.click();
      await page.waitForFunction(() => document.querySelectorAll('#map-directory [data-ghost-point]').length === 0);
      for (const [slug, expected] of [["panajachel",4],["san-juan",2],["san-marcos",2],["santiago",2],["santa-cruz",2],["tzununa",1],["jaibalito",2]]) {
        const response = await page.goto(new URL("/" + locale + "/mapa?town=" + slug, base).href, { waitUntil: "domcontentloaded" });
        assert(response?.ok(), "Map page failed for " + slug);
        const directory = page.locator("#map-directory");
        await directory.waitFor({ state: "attached" });
        assert.equal(await directory.locator("li").count(), expected, slug + " missing reference points");
        assert.equal(await page.locator("#map-town").inputValue(), slug);
        assert.equal(await directory.locator("h4").count(), slug === "tzununa" ? 1 : 2, slug + " category count");
        assert.equal(await directory.locator(`a[href="/${locale}/rutas-magicas/lago-atitlan/${slug}"]`).count(), ["tzununa","jaibalito"].includes(slug) ? 0 : 1);
        assert.equal(await page.locator('script[type="application/ld+json"]').count(), 0, "Filtered map must not list hidden places in schema");
        assert.equal(await page.locator('link[rel=canonical]').getAttribute("href"), "https://nomadafantasma.com/" + locale + "/mapa");
        if (slug === "jaibalito") assert((await directory.textContent()).includes("La Casa del Mundo"));
        if (slug === "tzununa") {
          await page.locator("[data-explore-mode=ghost]").click();
          await page.waitForFunction(() => document.querySelectorAll('#map-directory [data-ghost-point]').length === 1);
          assert((await directory.textContent()).includes("Tzununá"));
        }
      }
    });
    await context.close();
  }
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
  await context.route("**/*", route => new URL(route.request().url()).origin === base.origin && ["GET", "HEAD"].includes(route.request().method()) ? route.continue() : route.abort());
  const page = await context.newPage();
  await check("sonar pause and resume", async () => {
    await page.goto(new URL("/es", base).href);
    await page.getByRole("button", { name: "Pausar animación del sonar" }).click();
    await page.getByRole("button", { name: "Reanudar animación del sonar" }).click();
    assert(await page.getByRole("button", { name: "Pausar animación del sonar" }).isVisible());
  });
  await check("concierge opens and closes without sending messages", async () => {
    const trigger = page.getByRole("button", { name: "Abrir opciones de ayuda" });
    await trigger.click();
    const panel = page.locator("#quick-contact-panel");
    await panel.waitFor({ state: "visible" });
    assert.equal(await panel.locator('a[href^="mailto:"]').count(), 1);
    assert.equal(await panel.locator("a").count(), 2);
    await panel.locator("summary").click();
    assert.equal(await panel.locator("details[open]").count(), 1);
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
    assert(await trigger.evaluate(el => document.activeElement === el));
  });
  for (const locale of ["es", "en"]) {
    await check(locale + " routes search preserves URL and region", async () => {
      const url = new URL("/" + locale + "/rutas-magicas?region=america&q=Atitlan", base);
      const response = await page.goto(url.href, { waitUntil: "domcontentloaded" });
      assert(response?.ok(), "Routes page failed");
      const search = page.getByRole("searchbox");
      await search.waitFor();
      assert.equal(await search.inputValue(), "Atitlan");
      await search.fill("");
      await search.pressSequentially("nf-no-match-2026", { delay: 35 });
      await page.waitForFunction(() => new URLSearchParams(location.search).get("q") === "nf-no-match-2026");
      assert.equal(await search.inputValue(), "nf-no-match-2026");
      assert.equal(new URL(page.url()).searchParams.get("region"), "america");
      const clear = page.locator("#destinos button").filter({ hasText: /limpiar|clear/i });
      await clear.waitFor({ state: "visible" });
      await clear.click();
      await page.waitForFunction(() => !new URLSearchParams(location.search).has("q"));
      assert.equal(await search.inputValue(), "");
      assert.equal(new URL(page.url()).searchParams.get("region"), "america");
      const interest = page.getByRole("button", { name: locale === "es" ? "Café" : "Coffee", exact: true });
      await interest.click();
      await page.waitForFunction(value => new URLSearchParams(location.search).get("q") === value, locale === "es" ? "Café" : "Coffee");
      assert.equal(await interest.getAttribute("aria-pressed"), "true");
      await page.getByRole("button", { name: locale === "es" ? "Todos" : "All", exact: true }).click();
      await page.waitForFunction(() => !new URLSearchParams(location.search).has("q"));
    });
  }
  await context.close();

  // Capture the real Routes hero in both themes and languages.
  // Use separate contexts to avoid stored theme state crossing configurations.
  for (const width of [320, 375, 768, 1440]) {
    for (const locale of ["es", "en"]) {
      for (const theme of ["dark", "light"]) {
        await check(`routes ${locale} ${width} ${theme} layout`, async () => {
          const ctx = await browser.newContext({ viewport: { width, height: width <= 375 ? 812 : 900 }, colorScheme: theme, reducedMotion: "reduce" });
          try {
            await ctx.addInitScript(value => localStorage.setItem("nf-theme", value), theme);
            await ctx.route("**/*", route => new URL(route.request().url()).origin === base.origin && ["GET", "HEAD"].includes(route.request().method()) ? route.continue() : route.abort());
            const p = await ctx.newPage();
            const response = await p.goto(new URL("/" + locale + "/rutas-magicas", base).href, { waitUntil: "domcontentloaded" });
            assert(response?.ok(), "Routes page failed");
            const hero = p.locator('section[aria-labelledby="nf-routes-title"]');
            await hero.waitFor();
            await p.waitForFunction(dark => document.documentElement.classList.contains("dark") === dark, theme === "dark", { timeout: 10000 }).catch(error => { throw new Error("Routes theme did not initialize: " + theme, { cause: error }); });
            await p.evaluate(() => document.fonts.ready);
            assert.equal(await p.locator("h1").count(), 1);
            const layout = await hero.evaluate(el => {
              const title = el.querySelector("h1");
              const search = el.querySelector('input[type="search"]');
              const rect = element => {
                const r = element.getBoundingClientRect();
                return { left: r.left, right: r.right, width: r.width };
              };
              return { viewport: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth, title: rect(title), search: rect(search) };
            });
            assert(layout.scrollWidth <= layout.viewport + 1, "Page overflow");
            for (const item of [layout.title, layout.search]) {
              assert(item.left >= -1 && item.right <= layout.viewport + 1, "Hero content clipped");
              assert(Math.abs((item.left + item.right) / 2 - layout.viewport / 2) < 3, "Hero is not centered");
            }
            assert(await hero.locator('a[href="#destinos"]').isVisible());
            assert(await hero.locator('a[href="/' + locale + '/shuttles"]').isVisible());
            if (width === 375 || width === 1440) {
              await p.screenshot({ path: join(output, `routes-${locale}-${width}-${theme}.png`), animations: "disabled" });
              const cards = p.locator("#destinos [data-route-card]");
              await cards.first().waitFor();
              assert.equal(await cards.count(), 3);
              const atitlan = cards.filter({ has: p.locator('a[href="/' + locale + '/rutas-magicas/lago-atitlan"]') });
              assert.equal(await atitlan.count(), 1);
              assert.equal(await cards.locator("a").count(), 1, "Coming-soon destinations must not navigate");
              for (const card of await cards.all()) {
                const photo = card.locator("img");
                await photo.waitFor();
                // A tall mobile card can be visible while its lazy image is outside the viewport.
                await photo.evaluate(img => img.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" }));
                try {
                  await p.waitForFunction(el => el.complete && el.naturalWidth > 0, await photo.elementHandle(), { timeout: 15000 });
                } catch (error) {
                  const diagnostic = await photo.evaluate(img => ({
                    slug: img.closest("[data-route-card]")?.getAttribute("data-route-card"),
                    src: img.currentSrc || img.src,
                    complete: img.complete,
                    naturalWidth: img.naturalWidth,
                    loading: img.loading,
                    top: Math.round(img.getBoundingClientRect().top),
                    bottom: Math.round(img.getBoundingClientRect().bottom),
                    viewportHeight: innerHeight,
                  }));
                  console.error("ROUTE_IMAGE_FAILURE " + JSON.stringify(diagnostic));
                  await p.screenshot({ path: join(output, `routes-image-failure-${locale}-${width}-${theme}.png`), animations: "disabled" });
                  throw error;
                }
                assert(await card.evaluate(el => el.scrollWidth <= el.clientWidth + 1), "Card overflow");
              }
              await p.locator("#destinos").screenshot({ path: join(output, `destinations-${locale}-${width}-${theme}.png`), animations: "disabled" });
              const activeLink = atitlan.locator("a");
              const activePhoto = atitlan.locator("img");
              await activePhoto.scrollIntoViewIfNeeded();
              assert(await activePhoto.evaluate(img => {
                const r = img.getBoundingClientRect();
                const target = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                return target?.closest("a")?.getAttribute("href") === img.closest("article")?.querySelector("a")?.getAttribute("href");
              }), "Photo should activate the native destination link");
              await activeLink.focus();
              assert(await activeLink.evaluate(el => document.activeElement === el), "Destination link should receive keyboard focus");
              assert(await activeLink.evaluate(el => el.getBoundingClientRect().height >= 44), "Destination link must be a 44px touch target");
              if (width === 1440 && theme === "dark") {
                await activeLink.press("Enter");
                await p.waitForURL(url => url.pathname === "/" + locale + "/rutas-magicas/lago-atitlan");
                const detail = p.locator('section[aria-labelledby="nf-route-detail-title"]');
                await detail.waitFor();
                assert.equal(await p.locator("h1").count(), 1);
                assert(await detail.locator('a[href="/' + locale + '/rutas-magicas"]').isVisible(), "Return link missing");
                const cover = detail.locator("img");
                await p.waitForFunction(img => img.complete && img.naturalWidth > 0, await cover.elementHandle());
                assert(await p.locator('main a[href="/' + locale + '/mapa"]').first().isVisible(), "Map link missing");
                assert(await p.locator('main a[href="/' + locale + '/contacto"]').first().isVisible(), "Support link missing");
                const townAnchors = p.locator('main a[href="#pueblos-section"]');
                if (await townAnchors.count()) assert.equal(await p.locator("#pueblos-section").count(), 1);
                await p.screenshot({ path: join(output, `atitlan-${locale}-1440-dark.png`), animations: "disabled" });
                await p.setViewportSize({ width: 375, height: 812 });
                assert(await detail.evaluate(el => {
                  const title = el.querySelector("h1");
                  const r = title.getBoundingClientRect();
                  return r.left >= 0 && r.right <= document.documentElement.clientWidth + 1 && document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1;
                }), "Detail hero overflows mobile");
                await p.screenshot({ path: join(output, `atitlan-${locale}-375-dark.png`), animations: "disabled" });
              }

            }
          } finally {
            await ctx.close();
          }
        });
      }
    }
  }

  // Map interaction checks use the loopback-only server-side QA fixture, never live Supabase.
  for (const width of [375, 1440]) {
    for (const locale of ["es", "en"]) {
      await check(`map ${locale} ${width} controls, search, filters and themes`, async () => {
        const touch = width === 375;
        const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "dark", reducedMotion: "reduce", isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 });
        ctx.setDefaultTimeout(15000);
        try {
          let browserPlaceRequests = 0;
          await ctx.addInitScript(() => localStorage.setItem("nf-theme", "dark"));
          await ctx.route("**/*", async route => {
            const request = route.request();
            const url = new URL(request.url());
            if (url.origin === base.origin && ["GET", "HEAD"].includes(request.method())) return route.continue();
            // The catalog is SSR; a request from the browser is a regression.
            if (url.pathname === "/rest/v1/places") {
              browserPlaceRequests++;
              return route.abort();
            }
            // Use a local PNG fixture for standard fallback tiles, never hit a public tile service in CI.
            if (url.hostname === "tile.openstreetmap.org" && request.method() === "GET" && /^\/\d+\/\d+\/\d+\.png$/.test(url.pathname)) {
              return route.fulfill({
                status: 200,
                contentType: "image/png",
                body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGO4/fgZAAVBAqW3sas2AAAAAElFTkSuQmCC", "base64"),
              });
            }
            // OpenFreeMap, MapTiler and other external requests are deliberately blocked.
            return route.abort();
          });
          const p = await ctx.newPage();
          const response = await p.goto(new URL("/" + locale + "/mapa?town=san-pedro", base).href, { waitUntil: "domcontentloaded" });
          assert(response?.ok(), "Map page failed");
          const initialHtml = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
          const directoryHtml = initialHtml.match(/<section id="map-directory"[\s\S]*?<\/section>/i)?.[0];
          assert(directoryHtml, "SSR map directory missing from initial HTML");
          for (const place of mapPlaces) assert(directoryHtml.includes(place.name), "Missing SSR place: " + place.name);
          assert(!directoryHtml.includes(inactiveMapPlace.name), "Inactive place leaked into SSR directory");
          const directory = p.locator("#map-directory");
          await directory.waitFor({ state: "attached" });
          assert.equal(await directory.locator("li").count(), mapPlaces.length);
          const controls = p.locator("[data-map-controls]");
          await controls.waitFor();
          const waitMarkers = count => p.waitForFunction(n => document.querySelectorAll(".leaflet-marker-icon.nf-map-point").length === n, count, { timeout: 10000 });
          await waitMarkers(3);
          assert.equal(browserPlaceRequests, 0, "Browser should not fetch the public catalog");
          await p.waitForFunction(() => {
            const pane = document.querySelector(".leaflet-map-pane");
            return pane && getComputedStyle(pane).position === "absolute";
          }, undefined, { timeout: 10000 });
          assert.equal(await p.locator("h1").count(), 1);
          const panorama = p.getByRole("button", { name: locale === "es" ? "Mapa panorámico" : "Panoramic map", exact: true });
          const viewport = p.locator("#map-viewport");
          const normalHeight = await viewport.evaluate(el => el.getBoundingClientRect().height);
          await panorama.click();
          assert.equal(await panorama.getAttribute("aria-pressed"), "true");
          await p.waitForFunction(height => document.getElementById("map-viewport").getBoundingClientRect().height > height + 30, normalHeight, { timeout: 10000 });
          if (touch) assert(await p.locator('[data-map-view="places"]').isVisible(), "Panoramic mode must preserve the places tab");
          else assert(await directory.isVisible(), "Panoramic mode must preserve the directory");
          assert(await viewport.locator(".leaflet-control-scale-line").isVisible(), "Map scale missing");
          await panorama.click();
          assert.equal(await panorama.getAttribute("aria-pressed"), "false");
          await p.waitForFunction(height => Math.abs(document.getElementById("map-viewport").getBoundingClientRect().height - height) < 2, normalHeight, { timeout: 10000 });
          assert(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), "Map page overflows");
          if (touch) {
            const showPlaces = p.locator('[data-map-view="places"]');
            const showMap = p.locator('[data-map-view="map"]');
            assert(await showPlaces.isVisible(), "Missing mobile places tab");
            assert(await showMap.isVisible(), "Missing mobile map tab");
            await showPlaces.click();
            await directory.waitFor({ state: "visible" });
            assert.equal(await p.locator('#map-panel').isVisible(), false, "Mobile places tab must focus the list");
            await showMap.click();
            await viewport.waitFor({ state: "visible" });
            assert.equal(await directory.isVisible(), false, "Mobile map tab must focus the map");
            assert(await p.evaluate(() => document.getElementById("map-viewport").getBoundingClientRect().height >= 350), "Mobile map too short");
          }
          for (const button of await controls.locator("button").all()) {
            assert(await button.evaluate(el => { const r = el.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }), "Control below 44px");
          }
          const filter = p.getByRole("button", { name: locale === "es" ? /^Filtros/ : /^Filters/ });
          const panel = p.getByRole("group", { name: locale === "es" ? "Leyenda del Mapa" : "Map Legend" });
          const nomad = p.locator("[data-explore-mode=nomad]");
          const ghost = p.locator("[data-explore-mode=ghost]");
          await filter.click();
          await panel.waitFor();
          const wifi = panel.locator("button").filter({ hasText: /wi[\s\-\u2010-\u2015]*fi/i });
          assert.equal(await wifi.count(), 1, "Expected one Wi-Fi category; actual buttons: " + JSON.stringify(await panel.locator("button").allTextContents()));
          assert.equal(await wifi.getAttribute("aria-pressed"), "true");
          await wifi.click();
          await p.waitForFunction(() => !new URLSearchParams(location.search).get("cats")?.split(",").includes("wifi") && new URLSearchParams(location.search).has("cats"));
          assert.equal(new URL(p.url()).searchParams.get("town"), "san-pedro");
          await waitMarkers(2);
          assert.equal(await wifi.getAttribute("aria-pressed"), "false");
          await wifi.focus();
          await p.keyboard.press("Escape");
          await panel.waitFor({ state: "hidden" });
          assert(await filter.evaluate(el => document.activeElement === el), "Filter focus not restored");
          await nomad.click();
          assert.equal(await nomad.getAttribute("aria-pressed"), "true");
          await waitMarkers(1);
          await nomad.click();
          await waitMarkers(2);
          await ghost.click();
          assert.equal(await ghost.getAttribute("aria-pressed"), "true");
          await waitMarkers(3);
          assert.equal(await directory.locator('[data-ghost-point]').count(), 1);
          assert.equal(await directory.locator('[data-ghost-point] a[href^="https://www.google.com/maps"]').count(), 0);
          await ghost.click();
          await waitMarkers(2);
          const search = p.getByRole("searchbox");
          if (touch) {
            assert(await search.evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 16), "Mobile search font below 16px");
          }
          await search.fill("QA Dock");
          if (touch) assert.equal(await p.locator('[data-map-view="places"]').getAttribute("aria-pressed"), "true", "Mobile search must show matching places directly");
          await waitMarkers(1);
          assert.equal(await directory.locator("li").count(), 1, "Directory must share the map search");
          assert.equal((await directory.locator("li button").textContent()).trim(), "QA Dock");
          const clear = p.getByRole("button", { name: locale === "es" ? "Limpiar búsqueda" : "Clear search", exact: true });
          await clear.click();
          assert.equal(await search.inputValue(), "");
          await waitMarkers(2);
          assert.equal(await directory.locator("li").count(), 2, "Directory should preserve the active category filters");
          assert.equal(browserPlaceRequests, 0, "Browser should not fetch places during filtering");
          assert(await search.evaluate(el => document.activeElement === el), "Search focus not restored");
          if (touch) await p.locator('[data-map-view="places"]').click();
          await directory.getByRole("button", { name: "QA Dock", exact: true }).click();
          const selection = p.locator("#map-selection");
          await selection.waitFor({ state: "visible" });
          assert.equal(await selection.getAttribute("data-selected-place"), "qa-dock");
          assert.equal(await selection.locator("h2").textContent(), "QA Dock");
          assert.equal(await p.locator(".nf-place-popup").count(), 0, "Explorer selection must be outside Leaflet");
          assert.equal(await directory.locator("button[aria-pressed=true]").textContent(), "QA Dock");
          if (touch) assert.equal(await p.locator('[data-map-view="map"]').getAttribute("aria-pressed"), "true", "Selecting a place must return to the map");
          await p.getByRole("button", { name: locale === "es" ? "Acercar" : "Zoom in", exact: true }).click();
          await p.getByRole("button", { name: locale === "es" ? "Volver al inicio" : "Back to start", exact: true }).click();
          await selection.waitFor({ state: "detached" });
          assert.equal(await directory.locator("button[aria-pressed=true]").count(), 0, "Recenter must clear selection");
          const map = p.locator(".leaflet-container").first();
          await map.scrollIntoViewIfNeeded();
          const waitFallbackTile = () => p.waitForFunction(() =>
            Array.from(document.querySelectorAll(".leaflet-tile")).some(el =>
              new URL(el.src).hostname === "tile.openstreetmap.org" && el.complete && el.naturalWidth > 0
            ), undefined, { timeout: 15000 });
          await p.waitForFunction(() => document.documentElement.classList.contains("dark"));
          await waitFallbackTile();
          assert(await map.getByRole("link", { name: "OpenStreetMap contributors", exact: true }).isVisible(), "Missing fallback attribution");
          await p.waitForFunction(() => Array.from(document.querySelectorAll(".nf-map-osm .leaflet-tile-loaded")).some(el => getComputedStyle(el).filter.includes("invert(1)")));

          const gesture = p.locator("[data-map-gesture-toggle]");
          if (touch) {
            // Use real touch events, not a mouse drag/idealized click.
            await gesture.waitFor({ state: "visible" });
            assert(await gesture.evaluate(el => el.getBoundingClientRect().height >= 44));
            await p.waitForFunction(() => {
              const el = document.querySelector(".leaflet-container");
              return el?.classList.contains("nf-map-page-scroll") && !el.classList.contains("leaflet-touch-drag") && !el.classList.contains("leaflet-touch-zoom");
            });
            const swipe = async () => {
              const bounds = await map.boundingBox();
              assert(bounds, "Map has no layout");
              const x = Math.round(bounds.x + bounds.width * 0.56);
              const start = Math.round(Math.min(bounds.y + bounds.height * 0.66, 800));
              const cdp = await ctx.newCDPSession(p);
              try {
                await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: start }] });
                for (let i = 1; i <= 10; i++) {
                  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: start - i * 14 }] });
                }
                await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
              } finally { await cdp.detach(); }
            };
            const mapPane = map.locator(".leaflet-map-pane");
            await map.scrollIntoViewIfNeeded();
            const startScroll = await p.evaluate(() => window.scrollY);
            const lockedTransform = await mapPane.evaluate(el => el.style.transform);
            await swipe();
            await p.waitForFunction(y => window.scrollY > y + 25, startScroll, { timeout: 5000 });
            assert.equal(await mapPane.evaluate(el => el.style.transform), lockedTransform, "Page swipe moved locked map");
            await gesture.tap();
            await p.waitForFunction(() => {
              const el = document.querySelector(".leaflet-container");
              return !el?.classList.contains("nf-map-page-scroll") && el?.classList.contains("leaflet-touch-drag") && el?.classList.contains("leaflet-touch-zoom");
            });
            await map.scrollIntoViewIfNeeded();
            const activeScroll = await p.evaluate(() => window.scrollY);
            const activeTransform = await mapPane.evaluate(el => el.style.transform);
            await swipe();
            await p.waitForFunction(transform => document.querySelector(".leaflet-map-pane")?.style.transform !== transform, activeTransform, { timeout: 5000 });
            assert(Math.abs(await p.evaluate(() => window.scrollY) - activeScroll) < 8, "Active map swipe scrolled page");
            await gesture.tap();
            await p.waitForFunction(() => document.querySelector(".leaflet-container")?.classList.contains("nf-map-page-scroll"));
            await p.getByRole("button", { name: locale === "es" ? "Volver al inicio" : "Back to start", exact: true }).tap();
            const marker = map.locator('.leaflet-marker-icon.nf-map-point[title="QA Dock"]');
            await marker.waitFor({ state: "visible" });
            assert(await marker.evaluate(el => el.getBoundingClientRect().width >= 44 && el.getBoundingClientRect().height >= 44), "Marker touch target below 44px");
            await marker.scrollIntoViewIfNeeded();
            const bounds = await marker.boundingBox();
            assert(bounds, "Dock marker has no layout");
            await p.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
            const nearby = p.locator("#map-nearby-places");
            await selection.or(nearby).waitFor({ state: "visible" });
            if (await nearby.isVisible()) {
              await nearby.getByRole("button", { name: /QA Dock/ }).tap();
            }
            await selection.waitFor({ state: "visible" });
            assert.equal(await selection.getAttribute("data-selected-place"), "qa-dock");
            assert.equal(await selection.locator("h2").textContent(), "QA Dock");
            assert.equal(await p.locator(".nf-place-popup").count(), 0, "Explorer must not open a Leaflet popup");
            const close = selection.getByRole("button", { name: locale === "es" ? "Quitar selección" : "Clear selected place", exact: true });
            await close.scrollIntoViewIfNeeded();
            assert(await close.evaluate(el => {
              const r = el.getBoundingClientRect();
              return r.width >= 44 && r.height >= 44 && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
            }), "Selection dismiss control is obstructed or below 44px");
            await close.tap();
            await selection.waitFor({ state: "detached" });
            assert.equal(await directory.locator("button[aria-pressed=true]").count(), 0);
            // The fixed assistance button must not cover any of the map move control.
            const help = p.getByRole("button", { name: locale === "es" ? "Abrir opciones de ayuda" : "Open help options" });
            const g = await gesture.boundingBox(), h = await help.boundingBox();
            assert(g && h && (g.x + g.width <= h.x || h.x + h.width <= g.x || g.y + g.height <= h.y || h.y + h.height <= g.y), "Map gesture control overlaps floating help");
            console.log("PASS " + locale + " touch map: native page swipe, deliberate map pan, release and marker");
          } else {
            assert.equal(await gesture.count(), 0, "Desktop map should not require activation");
            assert(await map.evaluate(el => el.classList.contains("leaflet-touch-drag") && !el.classList.contains("nf-map-page-scroll")));
          }
          await p.screenshot({ path: join(output, `map-fixture-${locale}-${width}-dark.png`), animations: "disabled" });
          await p.evaluate(() => {
            localStorage.setItem("nf-theme", "light");
            document.documentElement.classList.remove("dark");
          });
          await p.waitForFunction(() => !document.documentElement.classList.contains("dark"));
          await waitFallbackTile();
          await waitMarkers(2);
          await p.waitForFunction(() => Array.from(document.querySelectorAll(".nf-map-osm .leaflet-tile-loaded")).some(el => !getComputedStyle(el).filter.includes("invert(")));
          await p.screenshot({ path: join(output, `map-fixture-${locale}-${width}-light.png`), animations: "disabled" });
        } finally {
          await ctx.close();
        }
      });
    }
  }


  // Exercise the WebGL basemap with a local deterministic style. Do not fetch
  // real tiles, glyphs, or sprites in CI. Fallback is already checked above.
  await check("vector map renders both theme styles when WebGL2 is available", async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark", reducedMotion: "reduce" });
    try {
      await ctx.addInitScript(() => localStorage.setItem("nf-theme", "dark"));
      await ctx.route("**/*", async route => {
        const req = route.request();
        const url = new URL(req.url());
        if (url.origin === base.origin && ["GET", "HEAD"].includes(req.method())) return route.continue();
        if (url.hostname === "tiles.openfreemap.org" && ["/styles/dark", "/styles/liberty"].includes(url.pathname)) {
          const dark = url.pathname.endsWith("/dark");
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            headers: { "access-control-allow-origin": "*" },
            body: JSON.stringify({
              version: 8,
              sources: {},
              layers: [{ id: "background", type: "background", paint: { "background-color": dark ? "#0f172a" : "#e2e8f0" } }],
            }),
          });
        }
        return route.abort();
      });
      const p = await ctx.newPage();
      const supported = await p.evaluate(() => {
        const context = document.createElement("canvas").getContext("webgl2");
        context?.getExtension("WEBGL_lose_context")?.loseContext();
        return Boolean(context);
      });
      if (!supported) {
        console.log("SKIP vector rendering: test browser has no WebGL2; raster fallback checked separately");
        return;
      }
      await p.goto(new URL("/es/mapa?town=san-pedro", base).href, { waitUntil: "domcontentloaded" });
      const map = p.locator(".leaflet-container").first();
      const ready = style => map.locator(`[data-nf-basemap-style="https://tiles.openfreemap.org/styles/${style}"][data-nf-basemap-ready="true"]`);
      await ready("dark").waitFor({ timeout: 15000 });
      assert(await ready("dark").locator("canvas.maplibregl-canvas").isVisible());
      assert(await map.getByRole("link", { name: "OpenFreeMap", exact: true }).isVisible());
      await p.evaluate(() => {
        localStorage.setItem("nf-theme", "light");
        document.documentElement.classList.remove("dark");
      });
      await ready("liberty").waitFor({ timeout: 15000 });
      assert(await ready("liberty").locator("canvas.maplibregl-canvas").isVisible());
      assert.equal(await map.locator("[data-nf-basemap-ready]").count(), 1);
      assert(await map.getByRole("link", { name: "OpenStreetMap contributors", exact: true }).isVisible());
    } finally {
      await ctx.close();
    }
  });

  // Shuttles shell and private inquiry: no production inventory or writes.
  for (const width of [375, 1440]) {
    for (const locale of ["es", "en"]) {
      for (const theme of ["dark", "light"]) {
        await check(`shuttles ${locale} ${width} ${theme} private inquiry`, async () => {
          const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: "reduce" });
          let writeAttempts = 0;
          try {
            await ctx.addInitScript(value => localStorage.setItem("nf-theme", value), theme);
            await ctx.route("**/*", route => {
              const request = route.request();
              const url = new URL(request.url());
              if (url.pathname === "/api/shuttles/reserve") { writeAttempts++; return route.abort(); }
              return url.origin === base.origin && ["GET", "HEAD"].includes(request.method()) ? route.continue() : route.abort();
            });
            const p = await ctx.newPage();
            const response = await p.goto(new URL("/" + locale + "/shuttles", base).href, { waitUntil: "domcontentloaded" });
            assert(response?.ok(), "Shuttles page failed");
            await p.locator("#nf-shuttles-title").waitFor();
            assert.equal(await p.locator("h1").count(), 1);
            await p.waitForFunction(dark => document.documentElement.classList.contains("dark") === dark, theme === "dark");
            assert(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), "Shuttles page overflows");
            if (width < 640) {
              const filters = p.getByRole("button", {name: locale === "es" ? "Filtros" : "Filters", exact: true});
              assert.equal(await filters.getAttribute("aria-expanded"), "false");
              await filters.click();
              assert.equal(await filters.getAttribute("aria-expanded"), "true");
            }
            for (const id of ["nf-shuttle-origin", "nf-shuttle-destination", "nf-shuttle-search"]) {
              const field = p.locator("#" + id);
              assert(await field.evaluate(el => el.labels?.length === 1 && el.getBoundingClientRect().height >= 44), "Unlabeled or undersized filter");
            }
            const search = p.getByRole("searchbox");
            await search.fill("nf-unmatched-route");
            await p.getByRole("button", { name: locale === "es" ? "Limpiar búsqueda" : "Clear search", exact: true }).click();
            assert.equal(await search.inputValue(), "");
            assert(await search.evaluate(el => document.activeElement === el), "Search focus not restored");
            if (width < 640) {
              const filters = p.getByRole("button", { name: locale === "es" ? "Filtros" : "Filters", exact: true });
              await filters.click();
              assert.equal(await filters.getAttribute("aria-expanded"), "false");
            }
            const firstCard = p.locator("[data-shuttle-card]").first();
            await firstCard.waitFor();
            assert.doesNotMatch(await firstCard.innerText(), /comisiones|commissions|fees included|recargo|surcharge/i);
            assert.match(await firstCard.innerText(), /disponibilidad.*antes del pago|availability.*before payment/i);
            const detail = firstCard.locator('a[href*="/shuttles/"]');
            const detailHref = await detail.getAttribute("href");
            const photo = firstCard.locator("img").first();
            await photo.scrollIntoViewIfNeeded();
            const photoBox = await photo.boundingBox();
            await p.mouse.click(photoBox.x + photoBox.width / 2, photoBox.y + photoBox.height / 2);
            await p.waitForURL(url => url.pathname === detailHref);
            await p.goBack({ waitUntil: "domcontentloaded" });
            const booking = p.locator("[data-shuttle-card]").first().getByRole("button", { name: locale === "es" ? "Solicitar reserva" : "Request booking", exact: true });
            await booking.click();
            const shuttleDialog = p.getByRole("dialog", { name: locale === "es" ? "Solicitud de reserva" : "Booking Request" });
            await shuttleDialog.waitFor();
            assert.doesNotMatch(await shuttleDialog.innerText(), /comisiones|commissions|fees included|recargo|surcharge/i);
            assert.equal(await shuttleDialog.getByLabel(locale === "es" ? "Hora" : "Time", { exact: true }).inputValue(), "20:00 → 06:30 (día siguiente)");
            await shuttleDialog.getByLabel(locale === "es" ? "Pasajeros" : "Passengers", { exact: true }).selectOption("2");
            assert(await shuttleDialog.getByText("Q1,090", { exact: true }).isVisible(), "Incorrect price for two passengers");
            const confidence = shuttleDialog.locator('[data-booking-confidence="shuttle"]');
            await confidence.scrollIntoViewIfNeeded();
            assert.match(await confidence.innerText(), locale === "es" ? /Sin pago ahora.*Confirmación oficial por correo/s : /No payment now.*Official confirmation by email/s);
            assert.match(await confidence.getByRole("link", {name:"WhatsApp",exact:true}).getAttribute("href"), /^https:\/\/wa\.me\/\d+$/);
            assert.match(await confidence.getByRole("link", {name:locale === "es" ? "Correo" : "Email",exact:true}).getAttribute("href"), /^mailto:[^?]+$/);
            for (const link of await confidence.getByRole("link").all()) {
              assert(await link.evaluate(el => el.getBoundingClientRect().height >= 44), "Confidence contact link below 44px");
            }
            if (width < 640) {
              const originalViewport = p.viewportSize();
              for (const sampleWidth of [320, 390]) {
                await p.setViewportSize({width:sampleWidth,height:844});
                await confidence.scrollIntoViewIfNeeded();
                const size = await confidence.evaluate(el => {
                  const box = el.getBoundingClientRect();
                  const links = [...el.querySelectorAll("a")].map(link => link.getBoundingClientRect());
                  return {height:box.height,sameRow:Math.abs(links[0].top-links[1].top)<1,targets:links.every(link=>link.height>=44&&link.left>=box.left&&link.right<=box.right)};
                });
                console.log("BOOKING_CONFIDENCE_COMPACT", JSON.stringify({service:"shuttle",locale,theme,width:sampleWidth,...size}));
                assert(size.sameRow && size.targets && size.height <= 150, "Confidence note too tall or contact row wrapped");
              }
              await p.setViewportSize(originalViewport);
              await confidence.scrollIntoViewIfNeeded();
            }
            assert(await shuttleDialog.getByText("Q1,090", { exact: true }).isVisible(), "Total disappears while reviewing next steps");
            await shuttleDialog.getByRole("button", { name: locale === "es" ? "Cerrar" : "Close", exact: true }).click();
            await shuttleDialog.waitFor({ state: "hidden" });
            const trigger = p.getByRole("button", { name: locale === "es" ? "Solicitar Cotización Privada" : "Request Private Quote", exact: true });
            await p.screenshot({ path: join(output, `shuttles-${locale}-${width}-${theme}.png`), fullPage: true, animations: "disabled" });
            await trigger.click();
            const dialog = p.getByRole("dialog", { name: locale === "es" ? "Consulta Traslado Privado" : "Private Transfer Inquiry" });
            await dialog.waitFor();
            await p.waitForFunction(() => document.querySelector('[aria-modal="true"]')?.contains(document.activeElement));
            assert(await dialog.evaluate(el => {
              const overlay = el.closest('.fixed');
              if (overlay?.parentElement !== document.body) return false;
              const r = el.getBoundingClientRect();
              return [r.top + 12, r.bottom - 12].every(y => el.contains(document.elementFromPoint(r.left + r.width / 2, y)));
            }), "Dialog is not topmost at its visible edges");
            assert(await dialog.evaluate(el => {
              const r = el.getBoundingClientRect();
              return r.left >= -1 && r.right <= document.documentElement.clientWidth + 1 && r.height <= window.innerHeight;
            }), "Dialog overflows");
            const fields = dialog.locator("form input, form select");
            assert((await fields.count()) >= 8);
            for (const field of await fields.all()) {
              assert(await field.evaluate(el => el.labels?.length === 1), "Dialog field lacks a label");
            }
            await dialog.getByLabel(locale === "es" ? "Origen" : "Origin", { exact: true }).fill("QA origin");
            await dialog.getByLabel(locale === "es" ? "Destino" : "Destination", { exact: true }).fill("QA destination");
            const submit = dialog.locator('button[type="submit"]');
            await submit.focus();
            await p.keyboard.press("Tab");
            const close = dialog.getByRole("button", { name: locale === "es" ? "Cerrar" : "Close", exact: true });
            assert(await close.evaluate(el => document.activeElement === el), "Dialog did not wrap keyboard focus");
            await p.screenshot({ path: join(output, `shuttles-modal-${locale}-${width}-${theme}.png`), animations: "disabled" });
            await p.keyboard.press("Escape");
            await dialog.waitFor({ state: "hidden" });
            assert(await trigger.evaluate(el => document.activeElement === el), "Private inquiry did not restore focus");
            assert.equal(writeAttempts, 0, "Unexpected booking request");
          } finally {
            await ctx.close();
          }
        });
      }
    }
  }

  // How it works: the landing page describes the real booking sequence without
  // submitting any reservation, payment or external communication.
  for (const width of [320, 375, 1440]) {
    for (const locale of ["es", "en"]) {
      for (const theme of ["dark", "light"]) {
        await check(`how it works ${locale} ${width} ${theme}`, async () => {
          const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: "reduce" });
          try {
            await ctx.addInitScript(value => localStorage.setItem("nf-theme", value), theme);
            await ctx.route("**/*", route => {
              const request = route.request();
              return new URL(request.url()).origin === base.origin && ["GET", "HEAD"].includes(request.method()) ? route.continue() : route.abort();
            });
            const p = await ctx.newPage();
            const response = await p.goto(new URL("/" + locale + "/sobre-nosotros", base).href, { waitUntil: "domcontentloaded" });
            assert(response?.ok(), "How it works page failed");
            const hero = p.locator('section[aria-labelledby="nf-how-title"]');
            await hero.waitFor();
            await p.waitForFunction(dark => document.documentElement.classList.contains("dark") === dark, theme === "dark", { timeout: 10000 });
            await p.evaluate(() => document.fonts.ready);
            assert.equal(await p.locator("h1").count(), 1);
            assert.equal(await p.locator("html").getAttribute("lang"), locale);
            assert.deepEqual(await p.locator("[data-booking-step]").evaluateAll(nodes => nodes.map(node => node.getAttribute("data-booking-step"))), ["explore", "request", "coordinate", "pay", "travel"]);
            assert(await hero.locator('a[href="#como-reservar"]').isVisible());
            assert(await hero.locator('a[href="/' + locale + '/shuttles"]').isVisible());
            assert(await p.locator('main a[href="/' + locale + '/rutas-magicas"]').first().isVisible());
            assert(await p.locator('main a[href="/' + locale + '/contacto"]').isVisible());
            assert(await p.locator('main a[href^="https://wa.me/"]').isVisible());
            const example = p.locator("[data-payment-example]");
            assert.equal(await example.locator("a, button, input, form").count(), 0, "Illustrative receipt must never accept payment");
            assert.match(await example.innerText(), locale === "es" ? /Ejemplo ilustrativo/ : /Illustrative example/);
            const exampleText = await example.innerText();
            assert.equal((exampleText.match(/250[.,]00/g) || []).length, 2, "Service and total must be the same");
            assert.doesNotMatch(exampleText, /280[.,]00|12%/, "Illustrative final price must not add a surcharge");
            assert.doesNotMatch(await p.locator("main").innerText(), /comisiones|commission|recargo|card fee|fees included|administrative fee|operational confirmation|\b(?:operator|operador|operadores|proveedor)\b/i);
            assert.equal(await p.locator('main a[href*="recurrente.com"]').count(), 0);
            const faq = p.locator('section[aria-labelledby="nf-how-faq-title"]');
            assert.equal(await faq.locator("details").count(), 5);
            const question = faq.locator("summary").first();
            await question.focus();
            await question.press("Enter");
            assert.equal(await faq.locator("details").first().getAttribute("open"), "");
            assert.match(await faq.locator("details").first().innerText(), locale === "es" ? /No\. Primero comprobamos disponibilidad/ : /No\. We check availability first/);
            await question.press("Enter");
            assert.equal(await faq.locator("details").first().getAttribute("open"), null);
            const layout = await p.evaluate(() => ({
              viewport: document.documentElement.clientWidth,
              scrollWidth: document.documentElement.scrollWidth,
              clipped: [...document.querySelectorAll("#nf-how-title, [data-booking-step], [data-payment-example], summary")].some(el => {
                const r = el.getBoundingClientRect();
                return r.left < -1 || r.right > document.documentElement.clientWidth + 1 || el.scrollWidth > el.clientWidth + 1;
              }),
            }));
            if (layout.scrollWidth > layout.viewport + 1 || layout.clipped) {
              const overflowing = await p.evaluate(() => [...document.querySelectorAll("main *")].filter(el => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1).slice(0, 12).map(el => ({ tag: el.tagName, classes: el.getAttribute("class"), right: Math.round(el.getBoundingClientRect().right) })));
              console.error("HOW_LAYOUT_FAILURE " + JSON.stringify(overflowing));
              await p.screenshot({ path: join(output, `how-overflow-${locale}-${width}-${theme}.png`), fullPage: true, animations: "disabled" });
            }
            assert(layout.scrollWidth <= layout.viewport + 1 && !layout.clipped, "Page or content overflows: " + JSON.stringify(layout));
            const heroImage = hero.locator("img");
            await p.waitForFunction(img => img.complete && img.naturalWidth > 0, await heroImage.elementHandle(), { timeout: 15000 });
            if (width === 375 || width === 1440) {
              await p.screenshot({ path: join(output, `how-${locale}-${width}-${theme}.png`), fullPage: true, animations: "disabled" });
            }
          } finally {
            await ctx.close();
          }
        });
      }
    }
  }


  // Editorial guides: all six fixture-backed towns, both languages and viewport extremes.
  for (const width of [320, 1440]) {
    for (const locale of ["es", "en"]) {
      await check(`Atitlan editorial guides ${locale} ${width}`, async () => {
        const ctx = await browser.newContext({ viewport: {width, height: 900}, reducedMotion: "reduce" });
        try {
          await ctx.route("**/*", route => new URL(route.request().url()).origin === base.origin && ["GET","HEAD"].includes(route.request().method()) ? route.continue() : route.abort());
          const p = await ctx.newPage();
          const prefix = "/" + locale + "/rutas-magicas/lago-atitlan";
          const checkDestinationSeo = async (path, slug) => {
            const canonical = "https://nomadafantasma.com" + path;
            await p.waitForFunction(({canonical}) => document.querySelector('link[rel=canonical]')?.href === canonical && !!document.querySelector('script[data-atitlan-destination]'), {canonical});
            assert.equal(await p.locator('link[rel=canonical]').getAttribute("href"), canonical);
            for (const lang of ["es", "en"]) assert.equal(await p.locator('link[rel=alternate][hreflang="'+lang+'"]').getAttribute("href"), "https://nomadafantasma.com/" + lang + path.slice(3));
            const metadata = await p.locator('meta[name=description]').getAttribute("content");
            assert(metadata.length > 90);
            const graph = JSON.parse(await p.locator('script[data-atitlan-destination]').textContent())["@graph"];
            const web = graph.find(node => node["@type"] === "WebPage");
            const dest = graph.find(node => node["@type"] === "TouristDestination");
            const crumb = graph.find(node => node["@type"] === "BreadcrumbList");
            assert.equal(web.url, canonical);
            assert.equal(web.inLanguage, locale);
            assert.equal(web.description, metadata);
            assert.equal(web.mainEntity["@id"], dest["@id"]);
            assert.equal(dest.containedInPlace.name, "Guatemala");
            assert.equal(crumb.itemListElement.length, slug === "lago-atitlan" ? 2 : 3);
            assert.equal(crumb.itemListElement.at(-1).item, canonical);
            assert((await p.title()).includes("Nómada Fantasma"));
          };
          for (const town of ["san-pedro","san-juan","san-marcos","santa-cruz","panajachel","santiago"]) {
            assert((await p.goto(new URL(prefix + "/" + town, base).href, {waitUntil:"domcontentloaded"}))?.ok());
            await p.waitForFunction(() => {
              const titles = document.querySelectorAll("#nf-town-title");
              return titles.length === 1 && titles[0].getClientRects().length > 0;
            });
            await checkDestinationSeo(prefix + "/" + town, town);
            await p.getByRole("tab",{name:locale === "es" ? "Descubre" : "Discover",exact:true}).click();
            const plans = p.locator("[data-town-plan]");
            await plans.first().waitFor({state:"visible"});
            assert.equal(await plans.count(),3);
            assert(!/La Finca/i.test(await p.locator('[role="tabpanel"]:visible').innerText()));
            await p.getByRole("tab",{name:/info pr|practical info/i}).click();
            const practical = p.locator("[data-town-practical]");
            await practical.waitFor({state:"visible"});
            assert.match(await practical.innerText(),/1500/);
            assert(await practical.locator('a[href="/'+locale+'/mapa?town='+town+'"]').isVisible());
            await practical.locator("details summary").click();
            assert(await practical.locator('a[href="https://inguat.gob.gt/es/"]').isVisible());
            assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1), "Town horizontal overflow");
          }
          assert((await p.goto(new URL(prefix, base).href, {waitUntil:"domcontentloaded"}))?.ok());
          await p.locator("[data-lake-practical]").waitFor({state:"visible"});
          await checkDestinationSeo(prefix, "lago-atitlan");
          assert.match(await p.locator("[data-lake-practical]").innerText(),/1500/);
          assert.match(await p.locator("[data-lake-practical]").innerText(),/328 m/);
          assert.equal(await p.locator("[data-lake-town-choice]").count(),6);
          for (const town of ["san-pedro","san-juan","san-marcos","santa-cruz","panajachel","santiago"]) {
            assert.equal(await p.locator('[data-lake-town-choice][href="'+prefix+'/'+town+'"]').count(),1);
          }
          for (const id of ["lake-pueblos","lake-tiempo","lake-movilidad","lake-preparacion"]) {
            assert.equal(await p.locator('[data-lake-practical] a[href="#'+id+'"]').count(),1);
            assert.equal(await p.locator("#"+id).count(),1);
          }
          const actions=p.locator("[data-lake-practical-actions]");
          for(const target of ["/shuttles","/mapa?cats=puerto","/mapa?cats=banco"]) assert.equal(await actions.locator('a[href="/'+locale+target+'"]').count(),1);
          const townFilters=p.locator("[data-lake-town-filters]");
          await townFilters.getByRole("button",{name:locale==="es"?"Relax y bienestar":"Rest & wellness",exact:true}).click();
          assert.equal(await p.locator("[data-lake-town-choice]").count(),2);
          for(const town of ["san-marcos","santa-cruz"]) assert.equal(await p.locator('[data-lake-town-choice][href="'+prefix+'/'+town+'"]').count(),1);
          await townFilters.getByRole("button",{name:locale==="es"?"Todos":"All",exact:true}).click();
          assert.equal(await p.locator("[data-lake-town-choice]").count(),6);
          const timeFilters=p.locator("[data-lake-time-filters]");
          await timeFilters.getByRole("button",{name:locale==="es"?"1 día":"1 day",exact:true}).click();
          assert.equal(await p.locator("[data-lake-itinerary]").count(),1);
          await timeFilters.getByRole("button",{name:locale==="es"?"Todas las ideas":"All ideas",exact:true}).click();
          assert.equal(await p.locator("[data-lake-itinerary]").count(),3);
          assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1), "Lake horizontal overflow");
        } finally { await ctx.close(); }
      });
    }
  }

  // Only the selected GuateRaw experiences. No external calls or writes.
  for (const width of [320, 1440]) {
    for (const locale of ["es", "en"]) {
      await check(`native town experiences ${locale} ${width}`, async () => {
        const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: width === 320 ? "light" : "dark", reducedMotion: "reduce" });
        try {
          await ctx.route("**/*", route => new URL(route.request().url()).origin === base.origin && ["GET", "HEAD"].includes(route.request().method()) ? route.continue() : route.abort());
          const p = await ctx.newPage();
          const prefix = "/" + locale + "/rutas-magicas/lago-atitlan/";
          for (const [town, slugs] of [["san-pedro",["altitude-diver","learn-to-dive"]],["santiago",["santiago-adventure"]]]) {
            assert((await p.goto(new URL(prefix + town, base).href, {waitUntil:"domcontentloaded"}))?.ok());
            // Next.js can briefly render a hidden streaming subtree alongside the
            // final heading. Require exactly one visible heading after it settles.
            await p.waitForFunction(() => {
              const titles = document.querySelectorAll("#nf-town-title");
              if (titles.length !== 1) return false;
              const title = titles[0];
              return title.getClientRects().length > 0 && getComputedStyle(title).visibility === "visible";
            });
            assert.equal(await p.locator("#nf-town-title").count(), 1);
            const tab = p.getByRole("tab", {name: /experiencias|experiences/i});
            await tab.waitFor({state:"visible"});
            await tab.click();
            await p.waitForFunction(() => new URLSearchParams(location.search).get("tab") === "experiences");
            assert.equal(await tab.getAttribute("aria-selected"), "true");
            for (const slug of slugs) await p.locator('a[href="' + prefix + town + '/tours/' + slug + '"]').waitFor({state:"visible"});
            assert.equal(await p.locator('#experiencias-aliadas').count(),0);
            for (const slug of slugs) {
              assert((await p.goto(new URL(prefix + town + "/tours/" + slug,base).href,{waitUntil:"domcontentloaded"}))?.ok());
              await p.locator("#tour-reservation form").waitFor();
              assert.match(await p.locator("#tour-reservation").innerText(), /Recurrente/);
              assert(!/Q0(?:[.,]00)?\b/.test(await p.locator("#tour-reservation").innerText()));
              const confidence = p.locator('#tour-reservation [data-booking-confidence="tour"]');
              await confidence.scrollIntoViewIfNeeded();
              assert.match(await confidence.innerText(), /confirmación oficial por correo|official confirmation by email/i);
              assert.match(await confidence.getByRole("link", {name:"WhatsApp",exact:true}).getAttribute("href"), /^https:\/\/wa\.me\/\d+$/);
              assert.match(await confidence.getByRole("link", {name:locale === "es" ? "Correo" : "Email",exact:true}).getAttribute("href"), /^mailto:[^?]+$/);
              assert.match(await confidence.innerText(), /condiciones de cambios y cancelación|Change and cancellation terms/);
              for (const link of await confidence.getByRole("link").all()) {
                assert(await link.evaluate(el => el.getBoundingClientRect().height >= 44), "Confidence contact link below 44px");
              }
              if (width === 320) {
                const size = await confidence.evaluate(el => {
                  const box = el.getBoundingClientRect();
                  const links = [...el.querySelectorAll("a")].map(link => link.getBoundingClientRect());
                  return {height:box.height,sameRow:Math.abs(links[0].top-links[1].top)<1,targets:links.every(link=>link.height>=44&&link.left>=box.left&&link.right<=box.right)};
                });
                console.log("BOOKING_CONFIDENCE_COMPACT", JSON.stringify({service:"tour",locale,width,slug,...size}));
                assert(size.sameRow && size.targets && size.height <= 150, "Tour confidence note too tall or contact row wrapped");
              }
              assert(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth+1));
            }
          }
          await p.goto(new URL("/" + locale + "/rutas-magicas/experiencias-aliadas/altitude-diver",base).href);
          // Next can deliver the redirect as streamed metadata after the first
          // response; wait for real destination navigation and usable content.
          const canonical = prefix + "san-pedro/tours/altitude-diver";
          await p.waitForURL(url => url.pathname === canonical);
          await p.locator("#tour-reservation form").waitFor({state:"visible"});
          assert.equal(new URL(p.url()).pathname, canonical);
        } finally { await ctx.close(); }
      });
    }
  }

  // Ambient greeting repeats during idle time without growing or moving the launcher.
  for (const [locale, width, theme] of [["es", 390, "dark"], ["en", 320, "light"]]) {
    await check(`ghost ambient repeat ${locale} ${width} ${theme}`, async () => {
      const ctx = await browser.newContext({ viewport: { width, height: 812 }, colorScheme: theme, reducedMotion: "no-preference", hasTouch: true, isMobile: true });
      try {
        await ctx.route("**/*", route => new URL(route.request().url()).origin === base.origin && ["GET", "HEAD"].includes(route.request().method()) ? route.continue() : route.abort());
        await ctx.addInitScript(t => { localStorage.setItem("nf-theme", t); sessionStorage.setItem("nf-ghost-greeting-seen-v1", "1"); }, theme);
        const p = await ctx.newPage();
        await p.goto(new URL("/" + locale + "/shuttles", base).href, { waitUntil: "domcontentloaded" });
        const trigger = p.locator("[data-ghost-guide-trigger]");
        await trigger.waitFor();
        await p.waitForFunction(() => document.querySelector("[data-ghost-guide-trigger] svg")?.getAnimations().some(a => a.animationName?.includes("ghost-breath")));
        const consent = p.locator('aside[aria-label="Preferencias de medición"],aside[aria-label="Analytics preferences"]');
        if (await consent.isVisible()) {
          const deny = consent.getByRole("button", { name: /rechazar|reject|decline|no gracias|no thanks|necesarias|necessary|sin medir|without/i }).first();
          await deny.click();
          await consent.waitFor({ state: "hidden" });
        }
        const greeting = p.locator("[data-ghost-guide-greeting]");
        await greeting.waitFor({ state: "visible", timeout: 8000 });
        assert.equal(await greeting.textContent(), "Boo!");
        assert.equal(await greeting.evaluate(el => getComputedStyle(el).pointerEvents), "none");
        await greeting.waitFor({ state: "hidden", timeout: 5000 });
        await greeting.waitFor({ state: "visible", timeout: 45000 });
        assert.equal(await greeting.textContent(), "Boo!");
        await greeting.waitFor({ state: "hidden", timeout: 5000 });

        const poses = await trigger.evaluate(el => {
          const pose = time => {
            for (const animation of el.getAnimations({ subtree: true })) {
              if (!animation.animationName?.includes("ghost-")) continue;
              animation.pause();
              animation.currentTime = time;
            }
            const r = el.getBoundingClientRect(), svg = el.querySelector("svg").getBoundingClientRect(), mist = el.querySelector("[data-ghost-mist]");
            return { x:r.x, y:r.y, width:r.width, height:r.height, mark:svg.width, mist:Number(getComputedStyle(mist).opacity), mistWidth:mist.getBoundingClientRect().width };
          };
          return [pose(0), pose(2400)];
        });
        const [rest, peak] = poses;
        assert.equal(rest.width, 56); assert.equal(rest.height, 56);
        assert.equal(peak.width, rest.width); assert.equal(peak.height, rest.height);
        assert.equal(peak.x, rest.x); assert.equal(peak.y, rest.y);
        assert(peak.mark > 27 && peak.mark < 28 && rest.mark === 24, "Breath must be perceptible");
        assert(rest.mist >= 0.39 && peak.mist >= 0.9 && peak.mistWidth > 80, "Mist must be visible around the launcher");
        await p.screenshot({ path: join(output, `ghost-ambient-${locale}-${width}.png`) });
        await trigger.click();
        await p.locator("#quick-contact-panel").waitFor({ state: "visible" });
        // Verify silence through the full cooldown in the live browser.
        await p.waitForTimeout(41000);
        assert.equal(await greeting.count(), 0, "Do not greet over open guide");
        assert.equal(await trigger.locator("[data-ghost-mist]").evaluate(el => getComputedStyle(el).animationName), "none");
        await p.keyboard.press("Escape");
        await p.locator("#quick-contact-panel").waitFor({ state: "hidden", timeout: 5000 });
        await trigger.evaluate(el => el.blur());
        await greeting.waitFor({ state: "visible", timeout: 8000 });
      } finally { await ctx.close(); }
    });
  }

  // Diagnostic lab measurements, not real-user Core Web Vitals or Lighthouse scores.
  const measurements = [];
  for (const [device, width, cpuRate, latency, download, upload] of [
    ["mobile", 375, 4, 150, 200000, 100000],
    ["desktop", 1440, 1, 0, -1, -1],
  ]) {
    for (let run = 1; run <= 3; run++) {
      await check(`performance home ${device} sample ${run}`, async () => {
        const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "dark", reducedMotion: "reduce" });
        try {
          await ctx.route("**/*", route => {
            const req = route.request();
            return new URL(req.url()).origin === base.origin && ["GET", "HEAD"].includes(req.method()) ? route.continue() : route.abort();
          });
          await ctx.addInitScript(() => {
            const metrics = { lcp: null, cls: 0, longTasks: 0, blockingMs: 0 };
            window.__nfLabMetrics = metrics;
            const observe = (type, fn) => {
              if (PerformanceObserver.supportedEntryTypes.includes(type)) {
                new PerformanceObserver(list => list.getEntries().forEach(fn)).observe({ type, buffered: true });
              }
            };
            observe("largest-contentful-paint", e => { metrics.lcp = e.startTime; });
            observe("layout-shift", e => { if (!e.hadRecentInput) metrics.cls += e.value; });
            observe("longtask", e => { metrics.longTasks++; metrics.blockingMs += Math.max(0, e.duration - 50); });
          });
          const p = await ctx.newPage();
          const cdp = await ctx.newCDPSession(p);
          await cdp.send("Network.enable");
          await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
          await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpuRate });
          if (latency) await cdp.send("Network.emulateNetworkConditions", { offline: false, latency, downloadThroughput: download, uploadThroughput: upload });
          const res = await p.goto(new URL("/es", base).href, { waitUntil: "load", timeout: 30000 });
          assert(res?.ok());
          await p.locator("#nf-home-title").waitFor();
          await p.waitForTimeout(1500);
          const data = await p.evaluate(() => {
            const nav = performance.getEntriesByType("navigation")[0];
            const resources = performance.getEntriesByType("resource");
            const local = resources.filter(e => new URL(e.name).origin === location.origin);
            const js = local.filter(e => e.initiatorType === "script" || new URL(e.name).pathname.endsWith(".js"));
            const css = local.filter(e => new URL(e.name).pathname.endsWith(".css"));
            const sum = (entries, key) => entries.reduce((total, e) => total + e[key], 0);
            return {
              ttfbMs: Math.round(nav.responseStart),
              fcpMs: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0),
              lcpMs: window.__nfLabMetrics.lcp === null ? null : Math.round(window.__nfLabMetrics.lcp),
              layoutShiftSum: Number(window.__nfLabMetrics.cls.toFixed(4)),
              longTasks: window.__nfLabMetrics.longTasks,
              observedBlockingMs: Math.round(window.__nfLabMetrics.blockingMs),
              jsTransferBytes: sum(js, "transferSize"),
              jsDecodedBytes: sum(js, "decodedBodySize"),
              largestJsResources: js.map(e => ({ path: new URL(e.name).pathname, transferBytes: e.transferSize, decodedBytes: e.decodedBodySize, durationMs: Math.round(e.duration) })).sort((a, b) => b.decodedBytes - a.decodedBytes).slice(0, 8),
              cssTransferBytes: sum(css, "transferSize"),
              localTransferBytes: nav.transferSize + sum(local, "transferSize"),
              localResourceCount: local.length,
            };
          });
          measurements.push({ device, run, width, cpuRate, latency, download, upload, ...data });
          console.log("PERF " + JSON.stringify(measurements.at(-1)));
        } finally {
          await ctx.close();
        }
      });
    }
  }
  await writeFile(join(output, "performance-home.json"), JSON.stringify({ methodology: "Chromium local production build; three fresh contexts per device; external requests blocked; motion reduced; one snapshot after load + 1500ms; layout shift sum and observed blocking are diagnostic, not official CLS/TBT or field INP", measurements }, null, 2));
} finally {
  await browser.close();
}
if (failures.length) throw new Error(failures.join("\n"));
console.log("All Home browser smoke checks passed.");
