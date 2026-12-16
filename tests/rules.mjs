import test from "node:test";
import assert from "node:assert/strict";
import { months, benefit, claim, periods, supplement } from "../src/rules.ts";
import policies from "../data/unemployment/index.json" with { type: "json" };
import health from "../data/medical/index.json" with { type: "json" };
test("期限边界与总额", () => {
  assert.deepEqual(
    [11, 12, 47, 48, 53, 54, 60, 168, 500].map((n) => months("广东", n)),
    [0, 1, 3, 4, 4, 5, 6, 24, 24],
  );
  assert.equal(benefit(policies.广州, 54).total, 12060);
  assert.equal(benefit(policies.上海, 144).total, 50544);
  assert.equal(benefit(policies.北京, 60).total, 2156 * 12 + 2129);
  assert.equal(benefit(policies.广州, 60, "2025-01-01").rate, 2070);
  assert.match(supplement("广州", "2024-10-01"), /15%/);
  assert.match(supplement("广州", "2026-01-01"), /原按月求职补贴已取消/);
  assert.equal(benefit(undefined, 60).total, null);
});
test("跨省与重复参保", () => {
  const rows = [
    { city: "上海", start: "2020-01", end: "2022-12" },
    { city: "深圳", start: "2023-01", end: "2024-06" },
  ];
  assert.deepEqual(periods(rows.reverse()), { count: 54, last: "深圳" });
  assert.throws(() => periods([...rows, ...rows]));
});
test("门诊起付、分段、限额与异地保护", () => {
  function pay(city, paid = 0, d = 0, sub = 0, away = false) {
    return claim(
      city,
      health[city].plans[0],
      1,
      1200,
      1000,
      paid,
      d,
      sub,
      0,
      0,
      away,
    ).fund;
  }
  assert.throws(() => pay("北京", 10));
  assert.equal(pay("北京"), 0);
  assert.equal(pay("北京", 19650, 1800), 650);
  assert.equal(pay("上海"), 375);
  assert.equal(pay("广州", 8100), 122);
  assert.equal(pay("深圳", 5300, 0, 5300), 11.71);
  assert.throws(() => pay("上海", 0, 0, 0, true));
});
test("广东省全部地市计发及版本边界", () => {
  const cities = Object.values(policies).filter((r) => r.region === "广东");
  assert.equal(cities.length, 21);
  assert.equal(benefit(policies.中山, 60).rate, 2070);
  assert.equal(benefit(policies.汕头, 60).rate, 1836);
  assert.equal(benefit(policies.汕头, 60, "2026-08-31").rate, null);
  assert.match(supplement("汕头", "2026-12-01", "广东"), /原按月求职补贴已取消/);
});
import provinces from "../data/unemployment/provinces.json" with { type: "json" };
import { resolvePolicy } from "../src/rules.ts";
test("地方标准和省级期限合并，跨档与未知值", () => {
  const get = (n, m) => benefit(provinces[n], m).duration;
  assert.deepEqual(
    [11, 12, 14, 15, 59, 60, 63, 64, 180].map((m) => get("浙江省", m)),
    [0, 2, 2, 3, 10, 10, 10, 11, 24],
  );
  assert.deepEqual(
    [59, 60, 67, 68].map((m) => get("海南省", m)),
    [9, 10, 10, 11],
  );
  assert.equal(
    benefit(resolvePolicy(policies.威海, provinces.山东省), 60).total,
    38880,
  );
  assert.equal(benefit(provinces.山东省, 60).rate, null);
  assert.equal(benefit(provinces.云南省, 60).total, 26559);
  assert.deepEqual(
    [11, 12, 24, 36, 59, 60, 95, 96, 119, 120].map((m) => get("四川省", m)),
    [0, 3, 6, 12, 12, 15, 15, 18, 18, 24],
  );
  assert.equal(get("辽宁省", 108), 18);
  assert.equal(get("辽宁省", 120), 24);
});
