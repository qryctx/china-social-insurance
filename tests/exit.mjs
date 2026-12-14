import test from "node:test";
import assert from "node:assert/strict";
import {
  years,
  limit,
  plus,
  severance,
  gap,
  eligibility,
} from "../src/exit.ts";
test("工龄按最后在职日及整半年折算", () => {
  assert.deepEqual(
    ["2024-06-29", "2024-06-30", "2024-12-31", "2025-01-01", "2025-06-30"].map(
      (d) => years("2024-01-01", d),
    ),
    [0.5, 1, 1, 1.5, 2],
  );
  assert.throws(() => years("2024-12-31", "2023-01-01"));
});
test("经济性裁员、协议、代通知金与违法解除互斥", () => {
  const calc = (mode, n = "否", pay = 12000) =>
    severance(3, 10000, 8000, 2000, mode, pay, n).total;
  assert.deepEqual(
    ["41", "36", "40", "illegal"].map((k) => calc(k)),
    [30000, 30000, 42000, 60000],
  );
  assert.equal(calc("40", "是"), 30000);
  assert.equal(calc("40", "否", NaN), null);
  assert.equal(severance(15, 30001, 10000, 2200, "41", 0, "否").total, 360000);
  assert.equal(severance(15, 30000, 10000, 2200, "41", 0, "否").total, 450000);
  assert.equal(severance(1, 1000, 10000, 2200, "41", 0, "否").total, 2200);
});
test("一般仲裁、欠薪、时效例外及跨年", () => {
  assert.match(limit("2025-11-30", "2024-02-29", false, false), /^2025-02-28/);
  assert.match(limit("2025-11-30", "2024-02-29", true, false), /^2026-11-30/);
  assert.match(limit("2025-11-30", "", true, true), /中止/);
  assert.equal(plus("2025-12-31", 15), "2026-01-15");
});
test("历史领取和制度切换不能重复计算", () => {
  assert.match(eligibility(false, true, 60), /剩余/);
  assert.equal(eligibility(false, false, 54), "");
  assert.match(eligibility(true, false, 54), /辞职/);
  assert.match(gap("是", 3), /免等待/);
  assert.doesNotMatch(gap("是", 4), /免等待/);
});
