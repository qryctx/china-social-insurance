import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1366]) {
    const p = await b.newPage({ viewport: { width, height: 844 } });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(
      process.argv[2] || "http://localhost:4552/china-social-insurance/",
    );
    const check = async () =>
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );

    await p.waitForSelector(".benefit");
    assert.equal(await p.inputValue("#region"), "广州");
    assert.equal(await p.locator(".benefit").count(), 6);
    assert.equal(await p.locator(".benefit>.row").count(), 24);
    assert.doesNotMatch(await p.innerText("main"), /仲裁|离职赔偿|个税/);
    await check();
    for (const n of ["上海", "北京", "深圳", "阿坝藏族羌族自治州", "广州"]) {
      if (!(await p.locator("#region option").filter({ hasText: n }).count()))
        continue;
      await p.selectOption("#region", n);
      await check();
    }
    await p.click('#nav a[href="#job"]');
    await p.click("#new");
    for (const [idx, n, start, end] of [
      [0, "北京", "2022-06", "2024-12"],
      [1, "广州", "2025-01", "2026-11"],
    ]) {
      const d = p.locator(".period").nth(idx);
      await d.locator("select").selectOption(n);
      await d.locator("input").first().fill(start);
      await d.locator("input").last().fill(end);
    }
    await p.click("#work summary");
    await p.fill("#base", "8000");
    await p.fill("#unemployed", "2025-11");
    await p.selectOption("#sex", "女");
    await p.fill("#age", "41");
    await p.click("#work button:not([type])");
    await p.waitForSelector("#report h2");
    await check();
    const txt = await p.innerText("#report");
    for (const key of ["54 个月", "12,060", "5个月", "1,600", "2026-10"])
      assert(txt.includes(key), key);
    const [download] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#save"),
    ]);
    const body = await readFile(await download.path(), "utf8");
    assert.match(body, /12,060/);
    assert.match(body, /https:/);
    await p.emulateMedia({ media: "print" });
    assert(await p.isHidden("#work"));
    assert.equal(await p.locator(".benefit:visible").count(), 6);
    assert((await p.pdf({ format: "A4" })).length > 10000);
    await p.emulateMedia({ media: "screen" });
    await p.selectOption("#previous", { index: 1 });
    assert(await p.isHidden("#save"));
    await p.click("#work button:not([type])");
    assert.doesNotMatch(await p.innerText("#report"), /12,060/);
    for (const hash of ["comp", "evidence", "timeline", "rights", "bridge"]) {
      await p.evaluate((h) => {
        location.hash = h;
      }, hash);
      await p.waitForURL("**/#home");
      await p.waitForSelector("#region");
    }
    assert.deepEqual(errors, []);
    console.log("PASS", width);
    await p.close();
  }
} finally {
  await b.close();
}
