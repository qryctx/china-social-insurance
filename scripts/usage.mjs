import provinces from "../data/unemployment/provinces.json" with { type: "json" };
import local from "../data/unemployment/index.json" with { type: "json" };
import bridge from "../data/medical/bridge.json" with { type: "json" };
import medical from "../data/medical/index.json" with { type: "json" };
import regions from "../data/regions/index.json" with { type: "json" };
import rights from "../data/rights.json" with { type: "json" };
import common from "../data/sources/national.json" with { type: "json" };
export const usage = new Map();
function add(ids, area, topic, record = {}) {
  for (const id of (ids || "").split(" ").filter(Boolean)) {
    if (!usage.has(id)) usage.set(id, []);
    usage.get(id).push({
      area,
      topic,
      article: record.article,
      start: record.start,
      end: record.end,
      verified: record.verified,
    });
  }
}
for (const [topic, data] of [
  ["失业保险", local],
  ["失业保险", provinces],
  ["医保衔接", bridge],
  ["医保待遇", medical],
])
  for (const [area, r] of Object.entries(data)) {
    add(r.refs, area, topic, r);
    for (const [start, end, , id] of r.history || [])
      add(id, area, "历史月标准", { start, end });
    for (const [key, label] of [
      ["minSource", "下限"],
      ["maxSource", "上限"],
      ["percentSource", "比例"],
    ])
      add(r.formula?.[key], area, "失业金" + label, r);
  }
for (const r of regions)
  add(r.poolRefs, r.name, "医保统筹区参考", { verified: r.poolVerified });
for (const r of rights) add(r.refs, r.area, r.topic + " · " + r.title, r);
for (const [title, , ids] of common) add(ids, "全国", title);

import supplements from "../data/unemployment/supplements.json" with { type: "json" };
for (const p of [
  ...supplements.monthly,
  ...supplements.exceptions,
  supplements.assistance,
  ...supplements.oneTimeStops,
  ...supplements.localChecks,
  ...supplements.special,
  ...supplements.archive,
])
  add(p.refs, p.city || p.area, p.title || "失业期间求职补贴", {
    verified: supplements.verified,
    ...p,
  });
