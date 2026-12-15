import test from "node:test";
import assert from "node:assert/strict";
import {
  capScenario,
  benefit,
  resolvePolicy,
  snapshot,
  termLimit,
} from "../src/rules.ts";
import { policyArea } from "../src/coverage.ts";
import cities from "../data/regions/index.json" with { type: "json" };
import local from "../data/unemployment/index.json" with { type: "json" };
import provinces from "../data/unemployment/provinces.json" with { type: "json" };

test("天津仅接受核定期，不能自动取上限", () => {
  const group = cities.filter((c) => c.id === "120000");
  assert.equal(group.length, 1);
  for (const c of group) {
    const r = resolvePolicy(local[c.name], provinces[policyArea(c)]);
    for (const m of [11, 12, 35, 36, 59, 60, 119, 120]) {
      const cap = termLimit(r, m);
      for (const input of [undefined, 0, 1.5, cap + 1])
        assert.equal(benefit(r, m, snapshot, input).total, null);
      if (cap) assert.equal(benefit(r, m, snapshot, cap).duration, cap);
    }
    assert.equal(benefit(r, 60, snapshot, 13).total, 22450);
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

test("黄山当前快照与江苏分区上限、城市低保下限", () => {
  const hs = resolvePolicy(local.黄山, provinces.安徽省);
  assert.deepEqual(benefit(hs, 60), { rate: 1890, duration: 14, total: 26460 });
  assert.equal(benefit(hs, 60, "2025-06-01").rate, null);
  for (const [n, expected] of Object.entries({
    徐州: 1278,
    连云港: 1134,
    淮安: 1182,
    盐城: 1305,
    泰州: 1368,
    南通: 1402.5,
    扬州: 1401,
    镇江: 1474.5,
    宿迁: 1095,
  })) {
    const r = resolvePolicy(local[n], provinces.江苏省);
    assert.equal(
      benefit({ ...r, average: 5000 }, 60).rate,
      r.formula.caps ? null : Math.min(2250, r.formula.max),
    );
    for (const [wageZone, cap] of Object.entries(
      r.formula.caps ?? { "": r.formula.max },
    )) {
      const selected = { ...r, wageZone, average: 1000 };
      assert.equal(benefit(selected, 60).rate, expected);

      assert.equal(benefit({ ...selected, average: 9000 }, 60).total, cap * 10);
      assert.equal(
        benefit({ ...selected, average: 9000 }, 60, "2026-06-30").total,
        null,
      );
    }
  }
});

test("南通低保标准到期后保留期限，暂停金额", () => {
  const r = resolvePolicy(local.南通, provinces.江苏省);
  assert.equal(r.rateEnd, "2027-06-30");
  const selected = { ...r, wageZone: "市区、启东", average: 1000 };
  assert.equal(benefit(selected, 60).total, 14025);
  assert.deepEqual(benefit({ ...selected, rateEnd: "2026-12-13" }, 60), {
    rate: null,
    total: null,
    duration: 10,
  });
});

test("天津上限参考分段计价，不能代入实发期限、合计或医保", () => {
  const r = resolvePolicy(local.天津, provinces.天津市);
  for (const [m, months, total] of [
    [12, 6, 10380],
    [35, 6, 10380],
    [36, 12, 20760],
    [59, 12, 20760],
    [60, 18, 30900],
    [119, 18, 30900],
    [120, 24, 41040],
  ]) {
    assert.deepEqual(capScenario(r, m), { months, total });
    assert.deepEqual(benefit(r, m), {
      duration: null,
      rate: 1730,
      total: null,
    });
  }
  assert.equal(capScenario(r, 11), null);
  assert.equal(capScenario({ ...r, status: "政策冲突" }, 60), null);
  assert.equal(capScenario({ ...r, rates: undefined }, 60), null);
  assert.equal(capScenario(local.广州, 60), null);
});
