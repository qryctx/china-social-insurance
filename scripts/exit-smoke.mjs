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
    await check();
    await p.click('.services a[href="#rights"]');
    await p.waitForSelector("#report article");
    await check();
    await p.selectOption("#reasonX", { index: 1 });
    await p.fill("#entry", "2025-01-01");
    await p.fill("#endX", "2026-11-30");
    await p.fill("#mean", "12000");
    await p.locator("#exit details summary").first().click();
    await p.fill("#standard", "13000");
    await p.fill("#floorX", "2680");
    await p.selectOption("#prior", "否");
    await p.click("#another");
    for (const [i, city, start, end] of [
      [0, "北京", "2022-06", "2024-12"],
      [1, "广州", "2025-01", "2026-11"],
    ]) {
      const d = p.locator("#segments .period").nth(i);
      await d.locator("select").selectOption(city);
      await d.locator("input").first().fill(start);
      await d.locator("input").last().fill(end);
    }
    await p.click("#exit button:not([type])");
    const result = await p.innerText("#report");
    for (const key of [
      "24,000",
      "54 个月",
      "12,060",
      "5个月",
      "2026-12-15",
      "2027-11-30",
    ])
      assert(result.includes(key), key);
    await check();
    await p.locator("#proofs input").first().check();
    const [d] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#download"),
    ]);
    const text = await readFile(await d.path(), "utf8");
    assert.match(text, /☑ 劳动合同/);
    assert.match(text, /12,060/);
    await p.selectOption("#reasonX", { index: 4 });
    assert(await p.isHidden("#download"));
    await p.click("#exit button:not([type])");
    assert.match(await p.innerText("#report"), /48,000/);
    assert.doesNotMatch(await p.innerText("#report"), /已估项目小计/);
    for (const route of ["timeline", "bridge", "evidence", "comp"]) {
      await p.click('.services a[href="#' + route + '"]');
      await p.waitForSelector("#report h2");
      await check();
    }
    assert.deepEqual(errors, []);
    console.log("PASS", width);
    await p.close();
  }
} finally {
  await b.close();
}
