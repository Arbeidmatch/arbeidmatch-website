import { existsSync } from "node:fs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { resolve } from "node:path";

const browser = await chromium.launch();
try {
  for (const [width,height] of [[1706,1237],[1440,832],[390,784]]) {
    const page = await browser.newPage({ viewport:{width,height} });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/*", route => {
      const path = new URL(route.request().url()).pathname;
      if (path.startsWith("/api/")) return route.fulfill({ json:{} });
      if (!path.startsWith("/annonse-form/")) return route.abort();
      if (process.env.LIVE_FORM) return route.continue();
      if(!existsSync(resolve("public","."+path)))return route.abort();
      return route.fulfill({path:resolve("public", "."+path)});
    });
    await page.goto("https://arbeidmatch.no/annonse-form/index.html");
    await page.waitForFunction(()=>!!window.__amL);
    const click = sel => page.locator(sel).first().evaluate(b=>b.click());
    const step = async n => assert.equal(await page.evaluate(()=>window.__v4.step()),n);
    const rail = n => click('[data-to="'+n+'"]');
    const choose = k => click('[data-k="'+k+'"]');
    const blocked = async n => {
      await click("#next");
      await step(n);
      await rail(11);
      await step(n);
      assert.ok(await page.locator("#miss").textContent());
    };
    await blocked(0);
    await click('[data-v="Sverige"]');
    await click("#next");
    await click('[data-off="self"]');
    await blocked(1);
    await page.fill("#i-title","Tømrer");
    await blocked(1);
    await click("[data-occ]");
    await blocked(1);
    await choose("type");
    await click("#next");
    await blocked(2);
    for(const k of ["ext","days","tod"]){
      await choose(k);
      await blocked(2);
    }
    await click('[data-k="start"][data-v="Velg dato"]');
    await blocked(2);
    await choose("start");
    await click("#next");
    await blocked(3);
    await page.fill("#i-place","Stockholm");
    await page.fill("#i-p0","270");
    await page.fill("#i-p1","  ");
    await blocked(3);
    await page.fill("#i-p1","300");
    await click("#next");
    await step(4);
    await rail(1);
    await page.fill("#i-title","");
    await rail(10);
    await step(1);
    await page.fill("#i-title","Tømrer");
    await rail(10);
    await step(10);
    await page.waitForTimeout(500);
    const metrics=await page.locator("#qb").evaluate(e=>[e.clientHeight,e.scrollHeight,e.getBoundingClientRect().bottom,document.documentElement.scrollWidth]);
    console.log(width,metrics,errors);
    assert.deepEqual(errors,[]);
    assert.ok(metrics[3]<=width);
    if(width>900) assert.ok(metrics[1]<=metrics[0]+1);
    if(width===1706)assert.ok(metrics[2]<=height);
    if(process.env.TEMP) await page.screenshot({path:process.env.TEMP+"/practical-"+width+".png"});
    await page.close();
  }
} finally { await browser.close(); }
