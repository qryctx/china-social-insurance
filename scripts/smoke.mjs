import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const url = process.argv[2] || "http://localhost:4552/china-social-insurance/";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [1366, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 840 } });
    page.setDefaultTimeout(6500);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const response = await page.goto(url);
    assert.equal(response.status(), 200);
    if (width < 861) await page.click("#menu");
    await page.click("#nav a[href='#cities']");
    await page.waitForSelector("#query");
    const check = async () =>
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    await check();
    await page.fill("#query", "guangzhou");
    await page.click("#list a");
    await page.click('a[href="#detail/440100"]:visible');
    await page.waitForSelector("#date");
    await check();
    assert.match(await page.innerText("#history"), /2,412/);
    await page.fill("#date", "2024-12-01");
    await page.locator("#date").dispatchEvent("change");
    assert.match(await page.innerText("#history"), /2,070/);
    const link = page
      .locator("a.source")
      .filter({ hasText: "广东省失业保险条例" })
      .first();
    assert.match(await link.getAttribute("href"), /gov.cn/);
    if (width === 1366) {
      for (const target of [
        link,
        page
          .locator("a.source")
          .filter({ hasText: "广东省最低工资标准附表" })
          .first(),
      ]) {
        const popup = page.waitForEvent("popup");
        await target.click();
        const tab = await popup;
        await tab
          .waitForLoadState("domcontentloaded", { timeout: 15000 })
          .catch(() => {});
        assert.match(await tab.title(), /广东省失业保险条例|最低工资标准/);
        console.log("source", tab.url(), await tab.title());
        await tab.close();
      }
    }
    await page.click("#add");
    await page.waitForSelector("td");
    assert.match(await page.innerText("table"), /14,472/);
    await check();
    if (width < 861) await page.click("#menu");
    await page.click('#nav [href="#job"]');
    await page.locator(".period input").first().fill("2021-01");
    await page.locator(".period input").last().fill("2025-12");
    await page.click("#new");
    const p = page.locator(".period").last();
    await p.locator("select").selectOption({ label: "北京" });
    await p.locator("input").first().fill("2020-07");
    await p.locator("input").last().fill("2020-12");
    await page.click("#work button:not([type])");
    assert.match(await page.innerText("#result"), /66 个月/);
    await check();
    if (width < 861) await page.click("#menu");
    await page.click('#nav [href="#care"]');
    await page.selectOption("#where", { label: "广州" });
    await page.click("#medical button");
    assert.match(await page.innerText("#answer"), /640/);
    await check();
    if (width < 861) await page.click("#menu");
    await page.click('#nav [href="#guide"]');
    await page.waitForSelector("summary");
    await check();
    assert.deepEqual(errors, []);
    console.log("PASS", width);
    await page.close();
  }
} finally {
  await browser.close();
}
