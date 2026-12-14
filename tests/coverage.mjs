import assert from "node:assert/strict";
import test from "node:test";
import { inventory, counts, labels } from "../src/coverage.ts";
import regions from "../data/regions/index.json" with { type: "json" };
import { fundTiming } from "../src/exit.ts";
test("9项统计区分按区县计发、未核实和全国通用条款", () => {
  const rows = regions.map(inventory);
  assert.equal(rows.length, 369);
  assert.equal(labels.length, 9);
  for (const entry of rows.flat())
    assert(Boolean(entry.area) !== Boolean(entry.reason));
  assert.equal(
    counts(rows).reduce((s, n) => s + n, 0) +
      rows.flat().filter((f) => f.reason).length,
    regions.length * labels.length,
  );
  const sy = inventory(regions.find((c) => c.name === "沈阳"));
  assert(!sy[0].area && sy[1].area && !sy[2].area);
  assert.match(
    fundTiming("上海", "广州", "2026-01-01", "", 0, "", "否"),
    /社保连续停缴/,
  );
});
