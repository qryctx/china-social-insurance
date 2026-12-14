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

    await p.waitForSelector("#switch");
    assert.equal(await p.locator(".benefit").count(), 6);
    assert.equal(await p.locator(".benefit[open]").count(), 0);
    assert.match(await p.innerText(".summary"), /14,472/);
    const bg = () =>
      p.evaluate(() => getComputedStyle(document.body).backgroundColor);
    for (const size of [320, 390, 430, 768, 1024, 1440, width]) {
      await p.setViewportSize({ width: size, height: 844 });
      await check();
    }
    await p.emulateMedia({ colorScheme: "dark" });
    assert.equal(await bg(), "rgb(33, 33, 33)");
    await p.click("#theme summary");
    await p.click('[data-mode="light"]');
    await p.reload();
    assert.equal(await bg(), "rgb(255, 255, 255)");
    await p.click("#theme summary");
    await p.click('[data-mode="auto"]');
    assert.equal(await bg(), "rgb(33, 33, 33)");
    await p.emulateMedia({ colorScheme: "light" });
    assert.equal(await bg(), "rgb(255, 255, 255)");
    await p.click("#all");
    await p.click("#custom");
    await p.fill("#years", "4");
    for (const [m, months] of [
      [5, 4],
      [6, 5],
    ]) {
      await p.fill("#months", String(m));
      assert((await p.innerText("#numbers")).includes(months + " 个月"));
      assert.equal(await p.locator(".benefit[open]").count(), 6);
    }
    const [file] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#save"),
    ]);
    assert.match(await readFile(await file.path(), "utf8"), /12,060/);
    await p.fill("#years", "21");
    assert.match(await p.innerText("#context"), /21 年/);
    await p.click('[data-y="5"]');
    const bar = await p.locator("#slider").boundingBox();
    await p.mouse.move(bar.x + bar.width / 4, bar.y + bar.height / 2);
    await p.mouse.down();
    await p.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2, {
      steps: 10,
    });
    await p.mouse.up();
    assert(+(await p.inputValue("#slider")) > 100);
    await p.press("#slider", "Home");
    assert.match(await p.innerText("#numbers"), /不满一年/);
    await p.click('[data-y="5"]');
    await p.emulateMedia({ media: "print", colorScheme: "dark" });
    assert.equal(await bg(), "rgb(255, 255, 255)");
    assert((await p.pdf({ format: "A4" })).length > 10000);
    await p.emulateMedia({ media: "screen", colorScheme: "light" });
    await p.click("#switch");
    await p.fill("#place", "beijing");
    await p.press("#place", "ArrowDown");
    await p.press("#place", "Enter");
    await p.waitForURL("**/#city/110000");
    await p.reload();
    assert.match(await p.innerText("#switch"), /北京/);
    await p.goBack();
    await p.waitForFunction(() =>
      document.querySelector("#switch")?.textContent.includes("广州"),
    );
    await p.goForward();
    await p.waitForURL("**/#city/110000");
    await p.evaluate(() => (location.hash = "province/44"));
    await p.waitForSelector('#matches a[href="#city/440100"]');
    await p.click('#matches a[href="#city/440100"]');
    await p.waitForURL("**/#city/440100");
    await p.click("#switch");
    await check();
    for (const q of ["广州", "广州市", "guangzhou", "gz", "440100"]) {
      await p.fill("#place", q);
      await p.waitForSelector('#matches a[href="#city/440100"]');
    }
    await p.press("#place", "Enter");
    await p.waitForSelector(".benefit");
    await p.click(".summary .btn");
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
      await p.waitForSelector("#switch");
    }
    assert.deepEqual(errors, []);
    console.log("PASS", width);
    await p.close();
  }
} finally {
  await b.close();
}
