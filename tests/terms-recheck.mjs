import test from "node:test";
import assert from "node:assert/strict";
import { benefit, chooseTier, resolvePolicy, termHint } from "../src/rules.ts";
import { inventory, policyArea } from "../src/coverage.ts";
import regions from "../data/regions/index.json" with { type: "json" };
import local from "../data/unemployment/index.json" with { type: "json" };
import provinces from "../data/unemployment/provinces.json" with { type: "json" };
import audit from "../data/sources/audit.json" with { type: "json" };
import { usage } from "../scripts/usage.mjs";
const rule = (c) => resolvePolicy(local[c.name], provinces[policyArea(c)]);
test("河北及贵州19个缺口逐地逐月对照官方表，贵阳原规则兼容", () => {
  for (const c of regions.filter((x) =>
    ["河北省", "贵州省"].includes(x.province),
  )) {
    const r = rule(c),
      hb = c.province === "河北省";
    for (let m = 0; m <= 204; m++) {
      const y = Math.floor(m / 12);
      const n = y < 5 ? 3 * y : Math.min(24, y + (hb ? 8 : 9));
      assert.equal(benefit(r, m).duration, n, c.name + " " + m);
    }
    if (hb) {
      assert.equal(benefit(r, 60).total, null);
      for (const label of Object.keys(r.tiers)) {
        let zoned = chooseTier(r, label);
        assert.equal(benefit(zoned, 60).total, r.tiers[label][0] * 13);
        assert.equal(benefit(zoned, 60, "2025-11-30").rate, null);
      }
    } else {
      assert.equal(benefit(r, 60, "2025-01-31").rate, 1701);
      assert.equal(benefit(r, 60, "2025-02-01").total, 1917 * 14);
    }
  }
});
test("兵团12师市按指南第15页自动计发，天津仅展示上限", () => {
  const areas = regions.filter(
    (c) => c.name === "天津" || c.id.startsWith("659"),
  );
  assert.equal(areas.length, 13);
  for (const c of areas) {
    const r = rule(c);
    if (c.id.startsWith("659")) {
      assert.equal(r.termSource, "btTerm7");
      for (let m = 0; m <= 240; m++) {
        const y = Math.floor(m / 12),
          expected = y < 5 ? 3 * y : Math.min(24, y + 9);
        const b = benefit(r, m);
        assert.equal(b.duration, expected);
        assert.equal(b.total, expected ? expected * r.rates[0] : null);
      }
    } else {
      assert.equal(benefit(r, 60).duration, null);
      assert.equal(benefit(r, 60).total, null);
      assert.match(termHint(r, 60), /最长 18/);
    }
    if (c.id.startsWith("659")) {
      assert(!r.refs.includes("xjTerm"));
      assert.equal(inventory(c)[3].area, "新疆生产建设兵团");
      assert.equal(inventory(c)[6].area, "新疆生产建设兵团");
    }
  }
  for (const [n, v] of [
    [12, 6],
    [35, 6],
    [36, 12],
    [60, 18],
    [120, 24],
  ])
    assert.equal(
      termHint(provinces.天津市, n),
      "最长 " + v + " 个月，实发待核",
    );
});
test("已改引的404不再用于现行记录", () => {
  for (const [id, a] of Object.entries(audit))
    if (a.replacement) {
      assert.equal(usage.has(id), false);
      assert.equal(audit[a.replacement].http, "200");
      assert(usage.has(a.replacement));
    }
});
