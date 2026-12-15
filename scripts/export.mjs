import evidence from "../data/sources/evidence.json" with { type: "json" };
import audit from "../data/sources/audit.json" with { type: "json" };
import bridge from "../data/medical/bridge.json" with { type: "json" };
import rights from "../data/rights.json" with { type: "json" };
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { benefit, snapshot, resolvePolicy } from "../src/rules.ts";
import regions from "../data/regions/index.json" with { type: "json" };
import unemployment from "../data/unemployment/index.json" with { type: "json" };
import provinces from "../data/unemployment/provinces.json" with { type: "json" };
import medical from "../data/medical/index.json" with { type: "json" };
import sources from "../data/sources/index.json" with { type: "json" };
import common from "../data/sources/national.json" with { type: "json" };
assert.equal(new Set(regions.map((r) => r.province)).size, 31);
for (const key of ["name", "id"])
  assert.equal(new Set(regions.map((r) => r[key])).size, 369);
assert.equal(regions.filter((r) => r.batch < 3).length, 36);
for (const n of Object.keys({ ...medical, ...unemployment }))
  assert(
    regions.some((r) => r.name === n),
    n,
  );
for (const [title, url] of Object.values(sources)) {
  assert(title);
  assert(new URL(url).hostname.endsWith(".gov.cn"));
}
for (const obj of [
  ...rights.filter((c) => c.refs),
  ...Object.values(unemployment),
  ...Object.values(provinces),
  ...Object.values(medical),
  ...Object.values(bridge),
  ...common.map((c) => ({ refs: c[2] })),
])
  for (const id of obj.refs.split(" ")) assert(sources[id], id);
mkdirSync("public", { recursive: true });
writeFileSync(
  "public/policies.json",
  JSON.stringify(
    {
      rights,
      snapshot,
      regions,
      unemployment,
      provinces,
      medical,
      bridge,
      sources,
      audit,
      evidence,
      common,
    },
    null,
    2,
  ),
);
const rows = [
  [
    "区划索引",
    "省级地区",
    "地区",
    "医保统筹区",
    "失业金首月_缴费五年",
    "期限_月",
    "合计_元",
    "当地说明",
    "职工门诊",
    "住院",
    "居民医保",
    "来源",
    "核实日期",
    "地方医保衔接",
    "地方医保衔接依据",
    "参保辖区与首月金额_缴费五年",
    "统筹区依据",
    "统筹区资料核对日",
  ],
];
for (const r of regions) {
  if (r.pool)
    assert(
      r.poolVerified && r.poolRefs.split(" ").every((id) => sources[id]),
      r.name,
    );
  const u = resolvePolicy(unemployment[r.name], provinces[policyArea(r)]),
    m = medical[r.name];
  const b = benefit(u, 60);
  rows.push([
    r.id,
    r.province,
    r.name,
    r.pool,
    b.rate,
    b.duration,
    b.total,
    u?.note,
    m?.out,
    m?.hospital,
    m?.res,
    [u?.refs, m?.refs]
      .filter(Boolean)
      .join(" ")
      .split(" ")
      .filter(Boolean)
      .map((k) => sources[k][1])
      .join(" "),
    u?.verified || m?.verified || null,
    (bridge[r.name] || bridge[policyArea(r)])?.note,
    (bridge[r.name] || bridge[policyArea(r)])?.refs
      .split(" ")
      .map((k) => sources[k][1])
      .join(" "),
    u?.tiers
      ? Object.keys(u.tiers)
          .map(
            (k) =>
              k +
              " " +
              (benefit({ ...u, rates: u.tiers[k] }, 60).rate ?? "待核实"),
          )
          .join(" / ")
      : "",
    r.poolRefs
      ?.split(" ")
      .map((k) => sources[k][1])
      .join(" "),
    r.poolVerified,
  ]);
}
writeFileSync(
  "public/cities.csv",
  "\ufeff" +
    rows
      .map((row) =>
        row
          .map((v) => '"' + String(v ?? "待核实").replaceAll('"', '""') + '"')
          .join(","),
      )
      .join("\r\n"),
);

for (const c of rights) {
  if (c.status === "已核实") assert(c.refs && c.verified && c.article);
  if (c.start && c.end) assert(c.start <= c.end);
}
const report = rights.map((c) => ({
  ...c,
  urls: c.refs
    .split(" ")
    .filter(Boolean)
    .map((k) => sources[k][1])
    .join(" "),
}));
const fields = [...new Set(report.flatMap((c) => Object.keys(c)))];
writeFileSync(
  "public/rights.csv",
  "\ufeff" +
    [fields, ...report.map((r) => fields.map((k) => r[k]))]
      .map((row) =>
        row
          .map((v) => '"' + String(v ?? "待核实").replaceAll('"', '""') + '"')
          .join(","),
      )
      .join("\r\n"),
);

for (const [n, p] of Object.entries({ ...provinces, ...unemployment })) {
  if (p.offices) {
    assert.equal(new Set(p.offices.map((o) => o.name)).size, p.offices.length);
    for (const o of p.offices) {
      assert(o.name && o.address && !/[<>&"]/.test(o.name + o.address));
      assert(
        o.phones.length && o.phones.every((t) => /^0\d{2,3}-\d{7,8}$/.test(t)),
      );
    }
  }
  if (p.formula) {
    const f = p.formula;
    assert(
      p.start &&
        f.min > 0 &&
        f.min <= f.max &&
        f.percent.length === 3 &&
        f.percent.every((n) => n > 0 && n <= 100),
    );
    if (f.caps)
      assert(
        Object.keys(f.caps).length &&
          Math.max(...Object.values(f.caps)) === f.max &&
          Object.values(f.caps).every((cap) => cap > 0 && cap >= f.min),
      );
    for (const ref of [f.minSource, f.maxSource, f.percentSource])
      assert(sources[ref] && p.refs.split(" ").includes(ref));
  }
  if (p.currentOnly) assert(p.start == null && p.verified, n);
  for (const [i, [from, to, amount, ref]] of (p.history || []).entries()) {
    assert(from <= to && amount > 0 && sources[ref], n);
    assert(!p.history.slice(0, i).some(([a, b]) => a <= to && b >= from), n);
  }
}
for (const [name, p] of Object.entries(provinces)) {
  assert(
    regions.some((r) => policyArea(r) === name),
    name,
  );
  if (!p.term) continue;
  assert(sources[p.termSource]);
  if (Array.isArray(p.term)) {
    assert.equal(p.term.at(-1), 24);
    for (const [i, t] of p.term.entries())
      if (t != null) assert(t >= 1 && t <= (i < 4 ? 12 : i < 9 ? 18 : 24));
  }
}
for (const p of Object.values(unemployment))
  if (p.tiers)
    assert(
      !p.rates &&
        p.start &&
        Object.values(p.tiers).every((v) => v.length && v.every((x) => x > 0)),
    );
  else if (p.rates)
    assert(
      (p.start || p.currentOnly) && p.verified && p.rates.every((r) => r > 0),
    );

const reviewDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
for (const name of Object.keys(bridge))
  assert(
    regions.some((c) => c.name === name || policyArea(c) === name),
    name,
  );
for (const c of [
  ...Object.values(bridge),
  ...Object.values(provinces),
  ...Object.values(unemployment),
]) {
  assert(c.verified && c.verified <= reviewDate);
  if (c.start && c.end) assert(c.start <= c.end);
  if (c.termSource) assert(c.refs.split(" ").includes(c.termSource));
}

import {
  policyArea,
  inventory,
  labels,
  counts,
  contact,
  conditionalSummary,
  latestReview,
} from "../src/coverage.ts";
const matrix = regions.map(inventory);
const missing = matrix.flatMap((row, i) =>
  row.flatMap((f, j) =>
    f.area
      ? []
      : [
          [
            regions[i].id,
            regions[i].province,
            regions[i].name,
            labels[j],
            f.reason,
            contact[j],
          ],
        ],
  ),
);
writeFileSync(
  "public/gaps.csv",
  "\ufeff" +
    [["代码", "省份", "地区", "字段", "待核实原因", "核实渠道"], ...missing]
      .map((r) => r.join(","))
      .join("\r\n"),
);
const totals = counts(matrix);
const details = regions.map(detail);
const exitCount = (status) => details.filter((x) => x.公积金离职提取 === status).length;
const summary = `<!-- coverage -->
失业金快照 ${snapshot} · 最近补录核实 ${latestReview} · 内地 31 个省级地区 · ${regions.length} 个查询入口

| 地方政策 | 覆盖地区 | 比例 |
|---|---:|---:|
${totals.map((n, i) => `| ${labels[i]} | ${n} | ${((100 * n) / regions.length).toFixed(1)}% |`).join("\n")}

${conditionalSummary()}公积金按至少一项地方规则计，含封存、转移、贷款或自愿缴存。离职提取已核实 ${exitCount("已核实")} 地，部分核实 ${exitCount("部分核实")} 地，口径冲突 ${exitCount("政策冲突")} 地。统筹区仅作参考。
<!-- /coverage -->`;
const doc = readFileSync("README.md", "utf8");
const updated = doc.replace(
  /<!-- coverage -->[\s\S]*?<!-- \/coverage -->/,
  summary,
);
if (doc !== updated) writeFileSync("README.md", updated);

import { usage } from "./usage.mjs";
import { detail } from "../src/detail.ts";
function download(name, records) {
  const encode = (v) => '"' + String(v ?? "").replaceAll('"', '""') + '"';
  writeFileSync(
    "public/" + name + ".csv",
    "\ufeff" + records.map((row) => row.map(encode).join(",")).join("\r\n"),
  );
}
for (const id of usage.keys()) assert(sources[id], id);
download("sources", [
  [
    "标识",
    "文件或说明",
    "官方链接",
    "发文机关",
    "文件条款",
    "条款生效日",
    "本轮条款核实日",
    "适用范围",
    "关联字段",
    "条款",
    "关联政策起点",
    "关联政策终点",
    "关联记录核实日",
    "链接检查日",
    "HTTP",
    "响应检查（不代表政策有效）",
    "原链接",
    "替代来源标识",
    "替代原文",
    "文件发布日期",
  ],
  ...Object.entries(sources).map(([id, [title, url]]) => {
    const col = (k) =>
      [...new Set((usage.get(id) || []).map((x) => x[k]).filter(Boolean))].join(
        "、",
      );
    const check = audit[id];
    return [
      id,
      title,
      url,
      evidence[id]?.agency,
      evidence[id]?.article,
      evidence[id]?.start,
      evidence[id]?.verified,
      ...["area", "topic", "article", "start", "end", "verified"].map(col),
      check?.date,
      check?.http,
      check?.result || "未批检",
      check?.previousUrl,
      check?.replacement,
      sources[check?.replacement]?.[1],
      evidence[id]?.published,
    ];
  }),
]);
download("history", [
  ["范围", "政策", "起点", "终点", "历史待遇", "来源标识"],
  ...[unemployment, provinces].flatMap((data) =>
    Object.entries(data).flatMap(([n, r]) =>
      (r.history || []).map(([from, to, v, id]) => [
        n,
        "失业金月标准",
        from,
        to,
        v,
        id,
      ]),
    ),
  ),
  ...rights
    .filter((r) => r.status === "已失效" || (r.end && r.end < snapshot))
    .map((r) => [r.area, r.title, r.start, r.end, r.amount, r.refs]),
]);
download("coverage", [
  ["代码", "省份", "地区", ...labels, ...Object.keys(details[0])],
  ...regions.map((c, i) => [
    c.id,
    c.province,
    c.name,
    ...matrix[i].map((x) => x.area || x.reason),
    ...Object.values(details[i]),
  ]),
]);
