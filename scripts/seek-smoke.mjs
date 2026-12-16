import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1366]) {
    const p = await b.newPage({
      viewport: { width, height: 880 },
      colorScheme: width === 390 ? "dark" : "light",
    });
    p.setDefaultTimeout(4000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const url = process.argv[2];
    await p.goto(url);
    for (const job of [false, true]) {
      if (job) {
        await p.goto(url + "#job/440100");
        await p.locator(".period input").first().fill("2019-01");
        await p.locator(".period input").last().fill("2023-12");
        await p.click("#work button:not([type])");
      }
      await p.click("#seek > summary");
      await p
        .getByText("登记失业及就业困难人员求职援助", { exact: true })
        .click();
      assert.match(await p.innerText("#seek"), /须停领失业保险金/);
      await p.fill("#seekDate", "2024-01-01");
      await p.fill("#seekAvg", "20000");
      const amount = /30,?420/;
      assert.match(await p.innerText("#seekResult"), amount);
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.click("#seek > summary");
      const [d] = await Promise.all([
        p.waitForEvent("download"),
        p.click("#save"),
      ]);
      assert.match(readFileSync(await d.path(), "utf8"), amount);
      assert.ok((await p.pdf({ format: "A4" })).length > 1000);
      await p.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
      assert.match(await p.innerText("#report"), amount);
      await p.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    }
    await p.goto(url + "#compare");
    await p.click("#seekCompare > summary");
    await p.fill("#seekDate", "2024-01-01");
    await p.fill("#seekAvg", "20000");
    assert.match(await p.innerText("#comparison"), /30,?420/);
    await p.goto(url + "#city/340500");
    await p.click("#seek > summary");
    assert.match(await p.innerText("#seek"), /2023-10-07 起停止执行/);
    assert.match(await p.innerText("#seek"), /第33项/);
    assert.doesNotMatch(await p.innerText("#seekResult"), /一次性1000元/);
    await p.getByText("已核定但少发，如何申请核查？", { exact: true }).click();
    assert.match(await p.innerText("#seek"), /书面核查申请/);
    await p.goto(url + "#city/150500");
    await p.click("#seek > summary");
    await p.getByText("其他求职补贴 · 单独申请，不计入合计", { exact: true }).click();
    assert.match(await p.innerText("#seek"), /2000元/);
    await p.goto(url + "#city/520100");
    await p.click("#seek > summary");
    await p.getByText("已结束的申报窗口 · 不计入合计", { exact: true }).click();
    assert.match(await p.innerText("#seek"), /2026-10-30。申请期已过/);
    assert.doesNotMatch(await p.innerText("#seekResult"), /1500元/);
    await p.goto(url + "#city/350100");
    await p.click("#seek > summary");
    await p.getByText("其他求职补贴 · 单独申请，不计入合计", { exact: true }).click();
    assert.match(await p.innerText("#seek"), /二轮拟于2027年4至6月/);
    await p.goto(url + "#city/440100");
    await p.click("#seek > summary");
    await p.getByText("修法前已核定，剩余月份还能领吗？", { exact: true }).click();
    assert.match(await p.innerText("#seek"), /第65条/);
    assert.match(await p.innerText("#seek"), /支付流水/);
    await p.goto(url + "#city/360700");
    await p.click("#seek > summary");
    await p.getByText("培训合格后的求职补贴 · 同领待核实", { exact: true }).click();
    const text = await p.innerText("#seek");
    assert.match(text, /仅南康区/);
    assert.match(text, /仅章贡区/);
    assert.match(text, /仅石城县/);
    await p.getByText("培训合格后的求职补贴 · 同领待核实", { exact: true }).click();
    await p.click("#seek > summary");
    const [savedReport] = await Promise.all([p.waitForEvent("download"), p.click("#save")]);
    assert.match(readFileSync(await savedReport.path(), "utf8"), /仅石城县/);
    await p.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    assert.match(await p.innerText("#report"), /仅石城县/);
    await p.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    assert.equal(await p.locator("#seek[open]").count(), 0);
    assert.match(text, /15个工作日/);
    await p.goto(url + "#coverage");
    const [review] = await Promise.all([
      p.waitForEvent("download"),
      p.locator('a[href="./seek-review.csv"]').click(),
    ]);
    const csv = readFileSync(await review.path(), "utf8");
    assert.equal(csv.split("\r\n").length, 349);
    assert.match(csv, /仅南康区/);
    assert.match(csv, /仅石城县/);
    assert.match(csv, /巢湖市2021年/);
    const [projects] = await Promise.all([
      p.waitForEvent("download"),
      p.locator('a[href="./seek-projects.csv"]').click(),
    ]);
    const projectCsv = readFileSync(await projects.path(), "utf8");
    assert.match(projectCsv, /仅石城县.*职业资格证书.*500元.*shicheng.gov.cn/);
    console.log(width, "OK");
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await b.close();
}
