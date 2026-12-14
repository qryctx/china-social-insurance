import test from "node:test";
import assert from "node:assert/strict";
import { benefit, resolvePolicy, snapshot, termLimit } from "../src/rules.ts";
import { policyArea } from "../src/coverage.ts";
import cities from "../data/regions/index.json" with { type: "json" };
import local from "../data/unemployment/index.json" with { type: "json" };
import provinces from "../data/unemployment/provinces.json" with { type: "json" };

test("天津和兵团仅接受核定期，不能自动取上限", () => {
  const group = cities.filter(
    (c) => c.id === "120000" || c.id.startsWith("659"),
  );
  assert.equal(group.length, 13);
  for (const c of group) {
    const r = resolvePolicy(local[c.name], provinces[policyArea(c)]);
    for (const m of [11, 12, 35, 36, 59, 60, 119, 120]) {
      const cap = termLimit(r, m);
      for (const input of [undefined, 0, 1.5, cap + 1])
        assert.equal(benefit(r, m, snapshot, input).total, null);
      if (cap) assert.equal(benefit(r, m, snapshot, cap).duration, cap);
    }
    assert.equal(
      benefit(r, 60, snapshot, 13).total,
      c.id === "120000" ? 22450 : r.rates[0] * 13,
    );
    assert.equal(benefit(r, 60).total, null);
  }
});
test("广西逐年增发和封顶待核，金额到期不影响独立期限", () => {
  const r = provinces.广西壮族自治区;
  assert.deepEqual(
    [60, 191, 192, 288, 300].map((m) => benefit(r, m).rate),
    [1980, 1980, 2002, 2178, null],
  );
  assert.deepEqual(benefit({ ...r, rateEnd: "2026-11-30" }, 60), {
    rate: null,
    total: null,
    duration: 14,
  });
});
test("江苏缴费基数下限、上限与费率切换", () => {
  const r = local.苏州;
  assert.equal(benefit(r, 60).rate, null);
  assert.deepEqual(
    [1000, 5000, 9000].map((average) => benefit({ ...r, average }, 60).rate),
    [1891.5, 2250, 2660],
  );
  assert.equal(benefit({ ...r, average: 5000 }, 120).rate, 2500);
});
