// Read-only regression against the local map fixture. External tiles are stubbed.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.NF_PLAYWRIGHT_MODULE || "playwright");
const base = new URL(process.env.NF_QA_BASE_URL || "http://127.0.0.1:3100");
assert(["localhost", "127.0.0.1"].includes(base.hostname));
const output = process.env.NF_QA_OUTPUT || "test-results/map-selection";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true, ...(process.env.NF_CHROMIUM_PATH ? { executablePath: process.env.NF_CHROMIUM_PATH } : {}),
});
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGO4/fgZAAVBAqW3sas2AAAAAElFTkSuQmCC","base64");

const widths = process.env.NF_QA_WIDTHS?.split(",").map(Number) || [320,390,1440];
assert(widths.every(width => [320,390,1440].includes(width)));
try {
  for (const width of widths) {
    for (const locale of ["es","en"]) {
      for (const theme of ["dark","light"]) {
        const touch = width < 1024;
        const ctx = await browser.newContext({ viewport: {width,height:width===320?660:900}, colorScheme:theme, reducedMotion:theme==="dark"?"reduce":"no-preference",isMobile:touch,hasTouch:touch,deviceScaleFactor:1 });
        try {
          await ctx.addInitScript(value => localStorage.setItem("nf-theme",value),theme);
          await ctx.route("**/*", async route => {
            const req=route.request(), url=new URL(req.url());
            if(url.origin===base.origin && ["GET","HEAD"].includes(req.method())) return route.continue();
            if(url.hostname==="tile.openstreetmap.org" && req.method()==="GET") return route.fulfill({status:200,contentType:"image/png",body:png});
            return route.abort();
          });
          const p=await ctx.newPage();
          p.setDefaultTimeout(12000);
          const url=new URL(`/${locale}/mapa`,base);
          const en=locale==="en", dock=en?"Jaibalito dock":"Muelle Jaibalito", hotel=en?"La Casa del Mundo hotel":"Hotel La Casa del Mundo";
          await p.goto(url.href,{waitUntil:"domcontentloaded"});
          const map=p.locator("#map-viewport .leaflet-container");
          const directory=p.locator("#map-directory");
          const selection=p.locator("#map-selection"), nearby=p.locator("#map-nearby-places");
          const filters=p.getByRole("button",{name:en?/^Filters/:/^Filtros/});
          const mapTab=p.locator('[data-map-view="map"]'), placesTab=p.locator('[data-map-view="places"]');
          const marker=name=>map.locator(".leaflet-marker-icon").filter({visible:true}).and(map.locator(`[title="${name}"]`));
          const choose=name=>directory.locator("button").filter({hasText:name});
          const clear=selection.getByRole("button",{name:en?"Clear selected place":"Quitar selección"});
          const confirm=async (name,id)=>{
            await selection.waitFor();
            assert.equal(await selection.getAttribute("data-selected-place"),id);
            assert.equal(await selection.locator("h2").textContent(),name);
            await p.waitForFunction(expected=>document.querySelector(".nf-map-point-selected")?.getAttribute("title")===expected,name);
            assert.equal(await choose(name).getAttribute("aria-pressed"),"true");
            assert.equal(await p.locator(".nf-place-popup").count(),0,"Explorer has no obscured Leaflet popup");
          };
          const verifyClear=async()=>{
            await selection.waitFor({state:"detached"});
            await nearby.waitFor({state:"detached"});
            assert.equal(await p.locator(".nf-map-point-selected").count(),0);
            assert.equal(await directory.locator("button[aria-pressed=true]").count(),0);
          };
          const tapMarker=async name=>{
            const el=marker(name);
            await el.scrollIntoViewIfNeeded();
            const b=await el.boundingBox();
            assert(b);
            if(touch) await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
            else await p.mouse.click(b.x+b.width/2,b.y+b.height/2);
          };

          await map.waitFor();
          await marker(dock).waitFor();
          // At full-lake zoom, overlapping pins resolve to actual nearby
          // places. The chooser must include the intended dock, not just the
          // higher-z-index hotel, and retain all coordinates as authored.
          await tapMarker(dock);
          await selection.or(nearby).waitFor();
          if (await nearby.isVisible()) {
            assert(await nearby.getByRole("button",{name:new RegExp(dock)}).isVisible());
            assert(await nearby.getByRole("button",{name:new RegExp(hotel)}).isVisible());
            await nearby.getByRole("button",{name:new RegExp(dock)}).click();
          } else {
            // At a large desktop viewport the fit may already resolve the
            // points sufficiently; direct click still must be the dock.
            await selection.waitFor();
          }
          await confirm(dock,"ref-jaibalito-muelle");
          await clear.scrollIntoViewIfNeeded();
          assert(await clear.evaluate(el=>{const r=el.getBoundingClientRect();return r.height>=44&&r.width>=44&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),"Clear overlaps another control");
          await p.screenshot({path:join(output,`map-${locale}-${width}-${theme}.png`),animations:"disabled"});
          await clear.click();
          await verifyClear();

          // Town selection and precise directory selection must work even
          // when the mobile Leaflet container was previously hidden.
          await p.locator("#map-town").selectOption("jaibalito");
          await p.waitForFunction(()=>new URLSearchParams(location.search).get("town")==="jaibalito");
          await p.waitForFunction(()=>document.querySelectorAll("#map-directory li").length===2);
          if(touch) { await placesTab.click(); assert(await directory.isVisible()); assert(await filters.isVisible()); }
          await choose(hotel).click();
          await confirm(hotel,"ref-jaibalito-casa-del-mundo");
          if(touch) assert.equal(await mapTab.getAttribute("aria-pressed"),"true");
          // Re-tapping a selected marker clears its selection, even if its hit
          // target now coincides with another place.
          await tapMarker(hotel);
          await verifyClear();
          if(touch) await placesTab.click();
          await choose(dock).click();
          await confirm(dock,"ref-jaibalito-muelle");
          await p.keyboard.press("Escape");
          await verifyClear();

          if(touch) await placesTab.click();
          await choose(dock).click();
          await confirm(dock,"ref-jaibalito-muelle");
          await map.scrollIntoViewIfNeeded();
          const r=await map.boundingBox();
          const x=r.x+r.width*.90,y=r.y+r.height*.18;
          assert(await p.evaluate(({x,y})=>!document.elementFromPoint(x,y)?.closest(".leaflet-marker-icon,button,a"),{x,y}),"Blank point obstructed");
          if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
          await verifyClear();

          // Rapid input events while the map is hidden must accumulate.
          if(touch) await placesTab.click();
          await filters.click();
          const docks=p.locator('[data-map-category="puerto"]');
          const stays=p.locator('[data-map-category="hospedaje"]');
          await p.evaluate(()=>{document.querySelector('[data-map-category="puerto"]').click();document.querySelector('[data-map-category="hospedaje"]').click();});
          await p.waitForFunction(()=>{const cats=new URLSearchParams(location.search).get("cats")?.split(","); return cats&&!cats.includes("puerto")&&!cats.includes("hospedaje") && document.querySelector('[data-map-category="puerto"]')?.getAttribute("aria-pressed")==="false" && document.querySelector('[data-map-category="hospedaje"]')?.getAttribute("aria-pressed")==="false" && document.querySelectorAll("#map-directory li").length===0;});
          assert.equal(await docks.getAttribute("aria-pressed"),"false");
          assert.equal(await stays.getAttribute("aria-pressed"),"false");
          assert.equal(await directory.locator("li").count(),0);
          await p.evaluate(()=>{document.querySelector('[data-map-category="puerto"]').click();document.querySelector('[data-map-category="hospedaje"]').click();});
          await p.waitForFunction(()=>!new URLSearchParams(location.search).has("cats"));
          await p.waitForFunction(()=>document.querySelectorAll("#map-directory li").length===2);
          await filters.click();
          if(touch) await mapTab.click();
          await map.waitFor();
          await marker(dock).waitFor();
          // Category invalidation must not restore stale selected state when
          // the category is turned back on.
          if(touch) await placesTab.click();
          await choose(dock).click();
          await confirm(dock,"ref-jaibalito-muelle");
          await filters.click();
          await docks.click();
          await verifyClear();
          await docks.click();
          await verifyClear();
          await filters.click();

          // Zoom and deliberate pan remain usable.
          if(touch) {
            const gesture=p.locator("[data-map-gesture-toggle]");
            await gesture.click();
            await p.waitForFunction(()=>document.querySelector(".leaflet-container")?.classList.contains("leaflet-touch-drag"));
            await gesture.click();
            await p.waitForFunction(()=>document.querySelector(".leaflet-container")?.classList.contains("nf-map-page-scroll"));
          } else {
            await map.scrollIntoViewIfNeeded();
            const mb=await map.boundingBox(), pane=map.locator(".leaflet-map-pane");
            const before=await pane.evaluate(el=>el.style.transform);
            const start=await p.evaluate(({x,y,width,height})=>{for(const fx of [.70,.85,.55,.40])for(const fy of [.25,.45,.60]){const px=x+width*fx,py=y+height*fy;const el=document.elementFromPoint(px,py);if(el?.closest(".leaflet-container")&&!el.closest(".leaflet-marker-icon,button,a,.leaflet-control"))return {x:px,y:py};}return null;},mb);
            assert(start,"No unobstructed map drag target");
            await p.mouse.move(start.x,start.y);
            await p.mouse.down();
            await p.mouse.move(start.x-75,start.y+30,{steps:8});
            await p.mouse.up();
            await p.waitForFunction(old=>document.querySelector(".leaflet-map-pane")?.style.transform!==old,before);
          }
          assert(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),"Horizontal overflow");
          console.log("PASS",locale,width,theme,"selection, overlap, filters, clear and gestures");
        } finally { await ctx.close(); }
      }
    }
  }
  console.log("All " + widths.length*4 + " map selection scenarios passed");
} finally { await browser.close(); }
