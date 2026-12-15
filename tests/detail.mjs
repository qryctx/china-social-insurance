import { detail } from "../src/detail.ts";
import { monthlyPension, current, readable } from "../src/exit.ts";
import regions from "../data/regions/index.json" with { type: "json" };
import rights from "../data/rights.json" with { type: "json" };
import sources from "../data/sources/index.json" with { type: "json" };
import evidence from "../data/sources/evidence.json" with { type: "json" };
import { usage } from "../scripts/usage.mjs";
import test from "node:test";
import assert from "node:assert/strict";
test("地方明细区分按档查询、基数公式和直接计算", () => {
  const all = Object.fromEntries(regions.map((c) => [c.name, detail(c)]));
  assert.equal(all.南京.失业金基数公式, "已核实");
  assert.equal(all.南京.五年直接合计, "待核实");
  assert.equal(all.襄阳.失业金区县分档, "已核实");
  assert.equal(all.南宁.公积金贷款, "已核实");
  assert.equal(all.济南.医保代缴, "已核实");
  for (const k in evidence) assert(sources[k] && usage.has(k), k);
});
test("年度缴费标准只计算已确认档位", () => {
  for (const r of rights.filter((x) => x.confirmedBases)) {
    assert(current(r, "2026-12-14"));
    assert(!current(r, "2027-01-01"));
    const pay = (x) =>
      monthlyPension(x, r.rate, r.min, r.max, r.confirmedBases);
    assert.equal(pay(r.min + 1), null);
    assert.equal(pay(r.min), r.min / 5);
    if (r.area === "内蒙古自治区") assert.equal(pay(5479.5), 1095.9);
  }
});

test("领金医保代缴与转居民医保等待期分别核对", () => {
  const fields = (name) => detail(regions.find((c) => c.name === name));
  for (const name of ["太原", "南昌", "贵阳"]) {
    assert.equal(fields(name).医保代缴, "已核实");
    assert.notEqual(fields(name).医保等待期, "已核实");
  }
  for (const name of ["银川", "中卫"])
    assert.equal(fields(name).医保等待期, "已核实");
  const birth = rights.find((x) => x.refs === "nxBirth15");
  assert(!current(birth, "2025-12-31"));
  assert(current(birth, "2026-01-01"));
  assert(!current(birth, "2031-01-01"));
});

test("医保统筹区参考保留独立证据，区分自治区、兵团和省直", () => {
  const lookup = (name) => regions.find((c) => c.name === name);
  assert.equal(lookup("济源").pool, "济源产城融合示范区");
  assert.equal(lookup("白杨").pool, "兵团第九师");
  assert.equal(lookup("石河子").pool, "兵团第八师");
  assert.equal(lookup("克拉玛依").pool, "克拉玛依市");
  for (const r of regions) {
    if (!r.pool) continue;
    assert(r.poolVerified && r.poolRefs);
    assert(r.poolRefs.split(" ").every((id) => sources[id]));
    assert.equal(detail(r).医保统筹区参考, "部分核实");
  }
});

test("公积金转移与销户提取分别核实，自治区提取政策不套用兵团", () => {
  const local = (name) => detail(regions.find((c) => c.name === name));
  assert.equal(local("海口").公积金转移, "已核实");
  assert.equal(local("海口").公积金提取, "待核实");
  assert.equal(local("喀什地区").公积金提取, "部分核实");
  assert.equal(local("石河子").公积金提取, "待核实");
  assert.equal(local("济南").公积金提取, "部分核实");
  assert.equal(local("济南").公积金离职提取, "待核实");
  assert.equal(local("石家庄").公积金离职提取, "部分核实");
  const sy = rights.find((r) => r.refs === "fund15syf");
  assert(current(sy, "2026-12-31"));
  assert(!current(sy, "2027-01-01"));
});

test("工伤认定、津贴调整和七至十级离职补助分开统计", async () => {
  const { inventory } = await import("../src/coverage.ts");
  const area = (name) => regions.find((c) => c.name === name);
  for (const name of [
    "天津",
    "海口",
    "喀什地区",
    "福州",
    "合肥",
    "太原",
    "银川",
    "哈尔滨",
    "锡林郭勒盟",
  ]) {
    assert(inventory(area(name))[7].area);
    assert.equal(detail(area(name)).工伤离职补助标准, "已核实");
  }
  for (const name of ["白杨", "石河子", "呼和浩特", "贵阳", "通辽"]) {
    assert.equal(inventory(area(name))[7].area, "");
    assert.match(inventory(area(name))[7].reason, /缺七至十级/);
  }
  const record = (region) =>
    rights.find((x) => x.area === region && x.topic === "工伤保险");
  assert.match(record("天津").amount, /8、6、4、2.*12、9、6、3/);
  assert.match(record("新疆维吾尔自治区").amount, /9、8、7、6.*21、18、15、12/);
  assert.match(record("新疆生产建设兵团").amount, /师市人社/);
});

test("公积金分开核对缴存、封存、转移和提取，过期停止适用", () => {
  const local = (name) => detail(regions.find((c) => c.name === name));
  for (const city of ["南京", "成都", "昆明"]) {
    assert.equal(local(city).公积金灵活缴存, "已核实");
  }
  assert.equal(local("晋城").公积金转移, "已核实");
  assert.equal(local("福州").公积金封存, "已核实");
  assert.notEqual(local("福州").公积金提取, "已核实");
  const hebei = rights.find((r) => r.refs === "localFundfheb");
  assert(current(hebei, "2029-03-31"));
  assert(!current(hebei, "2029-04-01"));
});

test("工伤补助按当地证据适用，月数是计价倍数", () => {
  const local = (name) => detail(regions.find((c) => c.name === name));
  const standard = (key) => rights.find((r) => r.refs.split(" ").includes(key));
  assert.match(standard("injHL14").amount, /20、15、10、5.*12、10、8、6.*10%/);
  assert.match(
    standard("nxCourt31").amount,
    /缴费工资.*15、12、9、6.*30%.*20%/,
  );
  assert.match(standard("injXL23").amount, /16、13、10、7.*职业病.*20%/);
  assert.equal(standard("injXL23").area, "锡林郭勒盟");
  assert.equal(local("包头").工伤离职补助标准, "待核实");
  assert.equal(local("中卫").工伤离职补助标准, "已核实");
});

test("离职提取区分材料、期限、历史和冲突，不能按省内其他城市补齐", () => {
  const local = (name) => detail(regions.find((c) => c.name === name));
  const byRef = (key) => rights.find((r) => r.refs.split(" ").includes(key));
  for (const name of ["烟台", "沈阳"]) {
    assert.equal(local(name).公积金离职提取, "政策冲突");
    const r = rights.find((r) => r.area === name && r.status === "政策冲突");
    assert(!current(r, "2026-12-14"));
    assert.equal(r.refs.split(" ").length, 2);
  }
  assert.equal(local("济宁").公积金离职提取, "已核实");
  assert.equal(local("济宁").地方历史版本, "历史政策");
  assert(!current(byRef("jnPrev"), "2025-12-01"));
  assert(!current(byRef("jnExit"), "2025-11-30"));
  assert(current(byRef("jnExit"), "2025-12-01"));
  for (const id of [
    "tmExit",
    "jygExit",
    "xcExit",
    "szsExit",
    "lxExit",
    "yxExit",
    "mzExit",
  ]) {
    const card = byRef(id);
    assert.equal(card.status, "部分核实");
    assert.equal(local(card.area).公积金离职提取, card.status);
    assert(readable(card, "2026-12-14"));
    assert(!current(card, "2026-12-14"));
  }
  assert(readable(byRef("lxExit"), "2028-03-31"));
  assert(!readable(byRef("lxExit"), "2028-04-01"));
  assert.match(byRef("jygExit").amount, /185天/);
  assert.match(byRef("syHnExit").apply, /封存满6个月免交/);
  assert.equal(local("许昌").公积金离职提取, "部分核实");
  assert.equal(local("鄂州").公积金离职提取, "已核实");
  assert.equal(local("兰州").公积金离职提取, "待核实");
  assert.equal(evidence.yxExit.start, "2023-10-16");
  assert.equal(evidence.yxExit.published, "2023-10-19");
});
