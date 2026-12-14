import test from "node:test";
import assert from "node:assert/strict";
import { findCities, provinceNames, targets } from "../src/locator.ts";
import cities from "../data/regions/index.json" with { type: "json" };
test("全部省级入口与城市名称、拼音、区划码", () => {
  assert.deepEqual(
    Object.keys(targets).sort(),
    [...provinceNames.keys()].sort(),
  );
  for (const c of cities) {
    for (const key of [c.name, c.id, ...c.search.split(" ").slice(0, 2)])
      assert(
        findCities(key).some((hit) => hit.id === c.id),
        key,
      );
  }
  assert.equal(findCities("gz")[0].name, "广州");
});
