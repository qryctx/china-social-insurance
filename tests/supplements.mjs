import test from "node:test";
import assert from "node:assert/strict";
import {
  schedule,
  seekStatus,
  oneTimeStatus,
  seekCounts,
  lookup,
} from "../src/supplements.ts";
import regions from "../data/regions/index.json" with { type: "json" };
import u from "../data/unemployment/index.json" with { type: "json" };
const gz = (q = {}, m = 60) =>
  schedule("广州", u.广州, m, { applied: "2024-01-01", average: 20000, ...q });
test("按领取地判断旧制，不推广深圳口径或毕业生项目", () => {
  const counts = seekCounts(regions.map((c) => c.name));
  assert.equal(counts.历史取消, 21);
  assert.equal(counts.待核实, 348);
  assert.equal(seekStatus("深圳", "2025-01-31").state, "待核实");
  assert.equal(seekStatus("深圳", "2025-02-01").state, "历史取消");
  assert.equal(seekStatus("广州", "2025-01-12").state, "待核实");
  assert.ok(!lookup("广州").refs.includes("zs"));
  assert.match(seekStatus("深圳", "2024-09-30", true).note, /不含/);
  assert.equal(gz({ once: true }).cash, null);
  assert.equal(schedule("北京", u.北京, 60).cash, null);
  assert.equal(schedule("广州", u.广州, 60).cash, 14472);
});
test("旧制按月叠加、最长六个月及缺参", () => {
  const g = gz();
  assert.equal(g.cash, 30420);
  assert.equal(g.rows[0].cash, 5070);
  const long = gz({}, 84);
  assert.equal(long.extra, 18000);
  assert.equal(long.rows[6].cash, 2070);
  assert.equal(gz({ average: undefined }).months, 6);
  assert.equal(gz({ average: undefined }).cash, null);
  assert.equal(gz({ average: undefined }).insurance, 12420);
  assert.equal(gz({ retirement: "2024-02" }).extra, 6000);
  assert.equal(gz({ paid: 2, subPaid: 2, stop: "2024-05" }).cash, 10140);
  assert.throws(() => gz({ paid: 1, subPaid: 2 }));
  assert.throws(() => gz({ applied: "2024-02-30" }));
});
test("申请月、待遇月和调整月分别处理", () => {
  const x = gz({ first: "2024-12" });
  assert.equal(x.rows[0].extra, 3000);
  assert.equal(x.rows[1].extra, null);
  assert.equal(x.cash, null);
  const y = gz({ applied: "2025-02-01" });
  assert.equal(y.rows[0].insurance, 2070);
  assert.equal(y.rows[1].insurance, 2250);
  const z = schedule("北京", u.北京, 180);
  assert.equal(z.rows[12].insurance, u.北京.later);
  assert.equal(gz({ applied: "2025-01-15" }).cash, null);
});

import { benefit, resolvePolicy } from "../src/rules.ts";
import { policyArea } from "../src/coverage.ts";
import provinces from "../data/unemployment/provinces.json" with { type: "json" };
test("全国逐地核对分月失业金与原合计，待核实补贴不作零元处理", () => {
  for (const c of regions) {
    const rule = resolvePolicy(u[c.name], provinces[policyArea(c)]);
    for (const m of [12, 53, 54, 60, 120, 240]) {
      const q = schedule(c.name, rule, m);
      assert.equal(q.insurance, benefit(rule, m).total, c.name);
      if (q.policy.state === "待核实") {
        assert.equal(q.extra, null, c.name);
        assert.equal(q.cash, null, c.name);
      }
    }
  }
});
test("跨年核账只按待遇所属月，不从到账月推定续发或顺延", () => {
  const s = gz({ applied: "2024-12-01" });
  assert.equal(s.rows[0].cash, 5070);
  assert.equal(s.rows[1].cash, null);
  assert.equal(gz({ paid: 3, subPaid: 1 }).cash, null);
  assert.equal(gz({ retirement: "2023-12" }).cash, null);
  assert.ok(lookup("广州").refs.includes("seekGZCase"));
  assert.ok(!lookup("佛山").refs.includes("seekGZCase"));
});
test("江门旧规仅按月同领，湛江问答不推定一次性规则", () => {
  assert.equal(seekStatus("江门", "2018-01-01", true).state, "已核实");
  assert.equal(seekStatus("江门", "2018-01-01").state, "允许同时领取");
  assert.equal(seekStatus("湛江", "2018-01-01", true).state, "待核实");
});

test("登记失业和就业援助不直接触发现金；跨修法月不推断续发", () => {
  for (const c of regions) {
    const { assistance, rule } = lookup(c.name);
    assert.match(assistance.concurrent, /重新就业/);
    assert.match(assistance.refs, /seekAid seekgrad law/);
    if (rule) {
      const x = schedule(
        c.name,
        resolvePolicy(u[c.name], provinces[policyArea(c)]),
        60,
        {
          applied: "2024-11-01",
          average: 12000,
        },
      );
      assert.equal(x.rows[1].extra, 1800);
      assert.equal(x.rows[2].extra, null);
      assert.equal(x.cash, null);
    }
  }
});
test("地方核查材料不跨市，不将机构补贴和历史线索算给个人", () => {
  for (const city of ["重庆", "朝阳", "无锡", "景德镇"]) {
    assert.equal(lookup(city).localCheck.area, city);
    assert.equal(schedule(city, u[city], 60).cash, null);
  }
  assert.equal(lookup("沈阳").localCheck, undefined);
});
test("安徽历史首月补贴、万盛公示、就业后补助均不自动叠加", () => {
  for (const city of ["六安", "马鞍山", "淮南", "重庆", "山南", "岳阳"]) {
    const s = schedule(city, u[city], 60);
    assert.equal(s.cash, null);
    assert.equal(s.extra, null);
    assert.equal(lookup(city).localCheck.area, city);
  }
  assert.match(lookup("重庆").localCheck.note, /季度不一致/);
  assert.match(lookup("六安").localCheck.note, /1000/);
});
test("安徽16市按印发日停原一次性项目，既不推断旧案也不覆盖按月状态", () => {
  const cities = regions.filter((r) => r.province === "安徽省");
  assert.equal(cities.length, 16);
  for (const { name } of cities) {
    assert.match(oneTimeStatus(name, "2023-10-06"), /旧案/);
    assert.match(oneTimeStatus(name, "2023-10-07"), /停止执行/);
    assert.match(oneTimeStatus(name), /停止执行/);
    assert.equal(seekStatus(name).state, "待核实");
    assert.match(lookup(name).oneTimeStop.refs, /seekAH230/);
  }
  assert.equal(oneTimeStatus("南京"), "待核实");
});
test("黑龙江新版仅覆盖本省困难毕业生，不计入一般失业现金", () => {
  const cities = regions.filter((c) =>
    lookup(c.name).special.some((p) => p.refs.includes("seekLink268 ")),
  );
  assert.equal(cities.length, 13);
  for (const c of cities) {
    assert.equal(c.province, "黑龙江省");
    const project = lookup(c.name).special.find((p) => p.area === c.province);
    assert.equal(project.end, "2030-12-31");
    assert.equal(project.requiresBenefit, false);
    assert.equal(schedule(c.name, u[c.name], 60).cash, null);
  }
  assert.ok(lookup("通辽").special.some((p) => p.amount.includes("2000")));
  assert.match(lookup("泰州").localCheck.note, /已结束/);
  assert.match(lookup("朝阳").localCheck.note, /建平县/);
});
test("补发须核定，地方毕业生项目不计入按月失业待遇", () => {
  assert.match(lookup("广州").rule.transition, /少发.*次月补发/);
  assert.match(lookup("合肥").assistance.review, /书面核查/);
  assert.equal(gz({ applied: "2024-12-01" }).cash, null);
  for (const pair of [
    ["江苏省", "seekJS27"],
    ["湖南省", "seekHNGrad"],
    ["赣州", "seekGZJX"],
  ]) {
    for (const c of regions) {
      const x = lookup(c.name).special.find((p) => p.refs.split(" ").includes(pair[1]));
      assert.equal(!!x, c.province === pair[0] || c.name === pair[0]);
      if (x) assert.equal(x.requiresBenefit, false);
    }
  }
  assert.match(lookup("淄博").localCheck.note, /600元/);
});
test("地方毕业生补贴限定省份，安徽档案查询不恢复旧项目", () => {
  for (const [ref, province, count] of [
    ["seekNM26", "内蒙古自治区", 12],
    ["seekZJGrad", "浙江省", 11],
  ]) {
    const matches = regions.filter(c => lookup(c.name).special.some(p => p.refs.split(" ").includes(ref)));
    assert.equal(matches.length, count);
    assert.ok(matches.every(c => c.province === province));
  }
  assert.ok(!lookup("通辽").special.some(p => p.amount.includes("1500")));
  assert.match(lookup("合肥").oneTimeStop.transition, /第75条/);
  assert.equal(schedule("赣州", u["赣州"], 60).cash, null);
});
test("已结束的毕业生申报窗口独立展示，不影响当期待遇", () => {
  for (const [province, ref, end, count] of [
    ["贵州省", "seekGZ27", "2026-10-30", 9],
    ["山东省", "seekSD27", "2026-10-07", 16],
    ["云南省", "seekYX", "2026-06-25", 16],
  ]) {
    const cities = regions.filter(c => lookup(c.name).closed.some(p => p.refs === ref));
    assert.equal(cities.length, count);
    for (const c of cities) {
      assert.equal(c.province, province);
      const { closed, special } = lookup(c.name);
      assert.equal(closed.find(p => p.refs === ref).end, end);
      assert.ok(!special.some(p => p.refs === ref));
      assert.equal(schedule(c.name, u[c.name], 60).cash, null);
    }
  }
  assert.match(lookup("阜新").localCheck.note, /异议期/);
  assert.match(lookup("景德镇").localCheck.note, /2024年/);
});
test("少发纠错期限不等于续发，困难毕业生申请不恢复安徽停发项目", () => {
  assert.match(lookup("广州").rule.transition, /发现需要纠错之日起5个工作日内重新审核/);
  assert.match(lookup("淮北").oneTimeStop.transition, /第37项/);
  assert.match(lookup("淮北").special.find(p => p.refs === "seekHB27").apply, /次月底/);
  assert.ok(!lookup("芜湖").special.some(p => p.refs === "seekHB27"));
  assert.match(lookup("芜湖").localCheck.note, /常态化申请/);
  assert.match(lookup("福州").special.find(p => p.refs === "seekFJ27").apply, /二轮/);
  for (const city of ["天津", "郑州"]) {
    assert.ok(lookup(city).closed.some(p => p.end === "2026-10-31"));
  }
  for (const city of ["淮北", "芜湖", "福州", "天津", "郑州", "普洱"]) {
    assert.equal(schedule(city, u[city], 60).cash, null);
  }
});
test("旧案纠错与新申请分开，机构和就业后补贴不得计入失业收入", () => {
  assert.match(lookup("深圳").exception.note, /未说明修法后/);
  assert.match(lookup("广州").rule.refs, /seekGD65/);
  assert.match(lookup("淮北").localCheck.note, /首月失业金/);
  assert.match(lookup("宣城").localCheck.note, /800元为上限/);
  assert.match(lookup("福州").localCheck.note, /机构向失业保险/);
  assert.match(lookup("上海").special.find(p => p.refs.includes("seekSJ26")).apply, /旧细则已/);
  assert.match(lookup("赣州").special.find(p => p.refs === "seekXG26").concurrent, /停领/);
  for (const c of regions) {
    const { special, closed, assistance } = lookup(c.name);
    assert.match(assistance.refs, /seekFund/);
    assert.ok(!special.some(p => p.refs.includes("seekGS27")));
    assert.equal(closed.some(p => p.refs.includes("seekGS27")), c.province === "甘肃省");
    const result = schedule(c.name, u[c.name], 60);
    assert.equal(result.cash, c.province === "广东省" ? result.insurance : null);
    assert.ok(result.rows.every(row => row.extra === (c.province === "广东省" ? 0 : null)));
  }
});
test("旧案不同标准不得合算，省级历史说明按地区隔离", () => {
  assert.match(lookup("淮北").localCheck.note, /1000元.*1500元/);
  assert.match(lookup("六安").localCheck.note, /800元.*1000元/);
  for (const c of regions) {
    const { checks, special } = lookup(c.name);
    assert.equal(checks.some(p => p.refs.includes("seekLN19")), c.province === "辽宁省");
    assert.equal(special.some(p => p.refs.includes("seekNKGuide")), c.name === "赣州");
    assert.equal(special.some(p => p.refs.includes("seekZGTrain")), c.name === "赣州");
  }
  assert.match(lookup("汉中").localCheck.note, /未按批次总额/);
  assert.match(lookup("株洲").localCheck.note, /2020年12月31日/);
  assert.equal(schedule("淮北", u["淮北"], 60, { applied: "2019-09-03" }).extra, null);
});
