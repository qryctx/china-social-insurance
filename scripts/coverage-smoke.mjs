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
    [...totals, 0, 0, 0, 21, 0, 348],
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
  for (const [name, text] of [
    ["哈尔滨", "20、15、10、5"],
    ["银川", "15、12、9、6"],
    ["锡林郭勒盟", "16、13、10、7"],
    ["济宁", "近12个月有上述贷款逾期记录"],
    ["嘉峪关", "封存满185天"],
    ["许昌", "离职提取条件部分核实"],
    ["烟台", "离职提取口径有差异"],
    ["天津", "8、6、4、2"],
    ["晋城", "缴存时间合并计算"],
    ["福州", "封存期间正常计息"],
    ["兰州", "30090.75"],
    ["昆明", "其余15个州市"],
    ["烟台", "青岛、威海、潍坊或日照"],
    ["海口", "外省按月连续稳定缴存满半年"],
    ["赣州", "180天"],
    ["六安", "异地开户缴存的应办理转移"],
    ["银川", "仅适用于居民医保"],
    ["太原", "省本级失业保险参保人员"],
    ["白杨", "兵团第九师"],
  ]) {
    const id = regions.find((c) => c.name === name).id;
    await page.evaluate((id) => (location.hash = "city/" + id), id);
    await page.waitForFunction(
      (text) => document.querySelector(".six")?.textContent.includes(text),
      text,
    );
    if (["哈尔滨", "银川", "锡林郭勒盟", "济宁", "嘉峪关"].includes(name)) {
      const main = await page.locator(".six .benefit > :not(details)").allTextContents();
      assert(main.join("").includes(text), name);
    }
    if (name === "白杨")
      assert.doesNotMatch(await page.locator(".six").textContent(), /本中心未结清的公积金或贴息贷款/);
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS",
    regions.length,
    "regions",
    checked,
    "tier selections",
    [...totals, 0, 0, 0, 21, 0, 348],
  );
} finally {
  await browser.close();
}
