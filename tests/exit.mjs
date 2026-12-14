import test from "node:test";
import assert from "node:assert/strict";
import { gap, eligibility, current, fundTiming } from "../src/exit.ts";
test("历史领取和制度切换不能重复计算", () => {
  assert.match(eligibility(false, true, 60), /剩余/);
  assert.equal(eligibility(false, false, 54), "");
  assert.match(eligibility(true, false, 54), /辞职/);
  assert.match(gap("是", 3), /免等待/);
  assert.doesNotMatch(gap("是", 4), /免等待/);
});

test("公积金年龄、封存及异地续缴条件", () => {
  assert.match(
    fundTiming("广州", "广州", "", "2026-01", 45, "男", "否"),
    /2026-12，已达/,
  );
  assert.match(
    fundTiming("广州", "广州", "", "2026-01", 39, "女", "否"),
    /申请时/,
  );
  assert.match(
    fundTiming("广州", "北京", "2025-08-31", "", 0, "", "否"),
    /2026-02-28/,
  );
  assert.match(
    fundTiming("上海", "深圳", "2025-06-01", "", 0, "", "是"),
    /不能/,
  );
  assert.equal(fundTiming("北京", "北京", "2025-08-31", "", 0, "", "否"), "");
});
test("只用已核实且适用的政策", () => {
  const c = { status: "已核实", start: "2026-01-01", end: "2026-12-31" };
  assert(current(c, c.end));
  assert(!current(c, "2027-01-01"));
  assert(!current({ ...c, status: "待核实" }, c.start));
});

import { monthlyPension } from "../src/exit.ts";
test("养老基数边界及深圳户籍差异", () => {
  assert.equal(monthlyPension(5520, 20, 5521, 27603), null);
  assert.equal(monthlyPension(5521, 20, 5521, 27603), 1104.2);
  assert.equal(monthlyPension(8000, 21, 5521, 27603), 1680);
  assert.equal(monthlyPension(27604, 20, 5521, 27603), null);
});
