import test from "node:test";
import assert from "node:assert/strict";
import { resolvePolicy, benefit, chooseTier } from "../src/rules.ts";
import local from "../data/unemployment/index.json" with { type: "json" };
import provinces from "../data/unemployment/provinces.json" with { type: "json" };
test("分档、缴费年限及过期保护", () => {
  const r = resolvePolicy(local.沈阳, provinces.辽宁省);
  assert.equal(benefit(r, 60).total, null);
  assert.equal(benefit(chooseTier(r, "其他九区"), 119).rate, 1895.5);
  assert.equal(benefit(chooseTier(r, "其他九区"), 120).rate, 2007);
  assert.equal(benefit({ ...local.广州, end: "2026-11-30" }, 60).total, null);
  assert.equal(benefit({ ...local.广州, status: "政策冲突" }, 60).rate, null);
  assert.equal(benefit(provinces.安徽省, 60).duration, 14);
  assert.equal(
    benefit(resolvePolicy(local.石河子, provinces.新疆维吾尔自治区), 60)
      .duration,
    null,
  );
  assert.equal(benefit(provinces.海南省, 60).total, 20250);
});
