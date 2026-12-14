import test from "node:test";
import assert from "node:assert/strict";
import { policyArea } from "../src/coverage.ts";
import { benefit, resolvePolicy, chooseTier } from "../src/rules.ts";
import local from "../data/unemployment/index.json" with { type: "json" };
import provinces from "../data/unemployment/provinces.json" with { type: "json" };
import regions from "../data/regions/index.json" with { type: "json" };
test("江苏公式按缴费月数分档并应用当地上下限", () => {
  const r = resolvePolicy(local.南京, provinces.江苏省);
  assert.equal(benefit(r, 60).rate, null);
  assert.deepEqual(
    [119, 120, 239, 240].map((m) => benefit({ ...r, average: 4000 }, m).rate),
    [1800, 2000, 2000, 2200],
  );
  assert.equal(benefit({ ...r, average: 2000 }, 60).rate, 1728);
  assert.equal(benefit({ ...r, average: 20000 }, 60).rate, 2660);
  assert.equal(benefit({ ...r, average: 20000 }, 60, "2026-06-30").rate, null);
});
test("全地区逐月检查期限及档位", () => {
  for (const c of regions) {
    const r = resolvePolicy(local[c.name], provinces[policyArea(c)]);
    for (const zone of Object.keys(r?.tiers || { "": [] })) {
      let last = 0;
      for (let m = 0; m <= 720; m++) {
        const x = benefit(chooseTier(r, zone), m);
        if (x.duration != null) {
          assert(
            x.duration >= last &&
              x.duration <= (m < 12 ? 0 : m < 60 ? 12 : m < 120 ? 18 : 24),
            c.name + " " + m,
          );
          last = x.duration;
        }
        if (x.rate == null || !x.duration) assert.equal(x.total, null);
      }
    }
  }
});
