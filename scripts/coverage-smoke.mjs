import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { policyArea } from "../src/coverage.ts";
import { benefit, resolvePolicy, chooseTier } from "../src/rules.ts";
import { inventory, counts } from "../src/coverage.ts";
const base = process.argv[2] || "http://localhost:4552/china-social-insurance/";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    colorScheme: "dark",
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base + "#coverage");
  await page.waitForSelector("#area");
  const data = await page.evaluate(
    async () => await (await fetch("./policies.json")).json(),
  );
  const { regions, unemployment, provinces } = data;
  const totals = counts(regions.map(inventory));
  assert.deepEqual(
    await page
      .locator("#totals .row span")
      .evaluateAll((nodes) => nodes.map((n) => parseInt(n.textContent))),
    totals,
  );
  for (const province of new Set(regions.map((r) => r.province))) {
    await page.selectOption("#area", province);
    assert.equal(
      await page.locator("#district option").count(),
      regions.filter((r) => r.province === province).length + 1,
    );
  }
  await page.selectOption("#area", "辽宁省");
  await page.selectOption("#district", "沈阳");
  assert.match(await page.innerText("#totals"), /按区县分档/);
  const dataGaps = await page.evaluate(
    async () => await (await fetch("./gaps.csv")).text(),
  );
  assert.equal(
    dataGaps.trim().split("\n").length - 1,
    regions.length * totals.length - totals.reduce((a, b) => a + b),
  );
  for (const c of regions) {
    const f = unemployment[c.name]?.formula;
    if (!f) continue;
    await page.evaluate((id) => (location.hash = "city/" + id), c.id);
    await page.waitForFunction(
      (n) => document.querySelector("#zone .avg")?.dataset.city === n,
      c.name,
    );
    await page.fill("#zone input.avg", "9000");
    await page.locator("#zone input.avg").blur();
    if (f.caps) assert.match(await page.innerText("#numbers"), /待核实/);
    for (const [k, cap] of Object.entries(f.caps ?? { "": f.max })) {
      if (f.caps) await page.selectOption("#zone .tier", k);
      assert.equal(
        await page.locator("#numbers b").first().textContent(),
        "¥" + cap.toLocaleString("zh-CN"),
      );
      assert(
        await page.evaluate(() => document.body.scrollWidth <= innerWidth),
      );
    }
  }
  let checked = 0;
  for (const c of regions) {
    const r = resolvePolicy(unemployment[c.name], provinces[policyArea(c)]);
    if (!r?.tiers) continue;
    await page.evaluate((id) => (location.hash = "city/" + id), c.id);
    await page.waitForFunction(
      (n) => document.querySelector(".tier")?.dataset.city === n,
      c.name,
    );
    assert.match(await page.innerText("#numbers"), /待核实/);
    for (const key of Object.keys(r.tiers)) {
      await page.selectOption(".tier", { label: key });
      const v = benefit(chooseTier(r, key), 60);
      assert.equal(
        await page.locator("#numbers b").first().textContent(),
        "¥" + v.rate.toLocaleString("zh-CN"),
      );
      assert(
        await page.evaluate(() => document.body.scrollWidth <= innerWidth),
      );
      checked++;
    }
  }
  await page.evaluate(() => (location.hash = "city/320100"));
  await page.fill("#zone input.avg", "4000");
  await page.locator("#zone input.avg").blur();
  assert.match(await page.innerText("#numbers"), /1,800/);
  for (const [id, hint] of [
    ["520300", "26,838"],
    ["120000", "最长 18 个月"],
    ["659001", "26,208"],
  ]) {
    await page.evaluate((id) => (location.hash = "city/" + id), id);
    await page.waitForFunction(
      ([id, hint]) =>
        document.querySelector("#context")?.textContent.includes(id) &&
        document.querySelector("#numbers")?.textContent.includes(hint),
      [regions.find((c) => c.id === id).name, hint],
    );
    if (id === "120000") {
      assert.match(await page.innerText("#numbers"), /待核实/);
      assert.match(await page.innerText("#numbers"), /30,900 元，仅作上限参考/);
      assert.doesNotMatch(await page.innerText("#numbers"), /代缴职工医保 18/);
      await page.click("#zone .office summary");
      const offices = unemployment.天津.offices;
      assert.equal(offices.length, 21);
      for (const office of offices) {
        await page.selectOption("[data-office]", office.name);
        assert((await page.innerText(".office")).includes(office.address));
        assert.deepEqual(
          await page
            .locator(".office a[href^='tel:']")
            .evaluateAll((els) => els.map((el) => el.getAttribute("href"))),
          office.phones.map((t) => "tel:" + t),
        );
        assert(
          await page.evaluate(() => document.body.scrollWidth <= innerWidth),
        );
      }
      assert.match(await page.innerText("#numbers"), /待核实/);
      await page.selectOption("#zone .approved", "13");
      assert.equal(await page.inputValue("[data-office]"), offices.at(-1).name);
      assert.doesNotMatch(await page.innerText("#numbers"), /上限参考/);
      assert.match(await page.innerText("#numbers"), /22,450/);
      await page.selectOption("#zone .approved", "");
    }
    if (id === "659001")
      assert.doesNotMatch(
        await page.locator(".six").textContent(),
        /自治区三档/,
      );
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS",
    regions.length,
    "regions",
    checked,
    "tier selections",
    totals,
  );
} finally {
  await browser.close();
}
