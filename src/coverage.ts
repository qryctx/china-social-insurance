import {
  formulaComplete,
  chooseTier,
  benefit,
  resolvePolicy,
  snapshot,
  type Rule,
} from "./rules.ts";
import { readable } from "./exit.ts";
import regions from "../data/regions/index.json" with { type: "json" };
import cards from "../data/rights.json" with { type: "json" };
import bridge from "../data/medical/bridge.json" with { type: "json" };
import local from "../data/unemployment/index.json" with { type: "json" };
import provinces from "../data/unemployment/provinces.json" with { type: "json" };
import evidence from "../data/sources/evidence.json" with { type: "json" };
export const latestReview = Object.values(evidence)
  .map((e) => e.verified)
  .sort()
  .at(-1);
export const labels = [
  "失业金首月",
  "领取期限",
  "失业金合计",
  "地方医保衔接",
  "医保统筹区",
  "养老缴费",
  "生育保险",
  "工伤离职补助",
  "公积金",
];
export const contact = [
  "失业保险经办机构",
  "失业保险经办机构",
  "失业保险经办机构",
  "医保经办机构",
  "参保单位及医保经办机构",
  "社保和税务部门",
  "医保经办机构",
  "工伤保险经办机构",
  "缴存地公积金中心",
];
// 兵团师市沿用新疆行政索引，待遇按实际参保体系匹配。
export function policyArea(c: (typeof regions)[number]) {
  return c.id.startsWith("659") ? "新疆生产建设兵团" : c.province;
}
export function applies(c: (typeof regions)[number], area: string) {
  return (
    area === c.name ||
    area === policyArea(c) ||
    (area === "广东" && c.province === "广东省")
  );
}
function ruleFor(c: (typeof regions)[number]) {
  const n = c.name,
    p = policyArea(c),
    u = (local as unknown as Record<string, Rule>)[n],
    v = (provinces as unknown as Record<string, Rule>)[p];
  return { n, p, u, rule: resolvePolicy(u, v) };
}
// 仅当所有档位都能计算时计入。个人基数用公式下限探测，不作为实际待遇。
export function conditionalSummary() {
  let monthly = 0,
    direct = 0,
    district = 0,
    wage = 0,
    base = 0;
  for (const c of regions) {
    const { rule: r } = ruleFor(c);
    const value = benefit(r, 60);
    if (value.rate != null) monthly++;
    if (value.total != null) direct++;
    else if (formulaComplete(r)) base++;
    else if (
      r?.tiers &&
      Object.keys(r.tiers).length &&
      Object.keys(r.tiers).every(
        (k) => benefit(chooseTier(r, k), 60).total != null,
      )
    ) {
      if (r.wageOnly) wage++;
      else district++;
    }
  }
  return `首次缴满五年，${direct} 地可直接计算合计。另有 ${district} 地需选辖区或档位、${wage} 地需确认当地最低工资、${base} 地需输入个人缴费基数并按需选档。补齐这些信息后，${monthly + district + wage + base} 地可算首月，${direct + district + wage + base} 地可算合计，不含手填核定期限。`;
}
// 认定流程、短期用工基数或单一盟市的问答不能证明其他地区的补助倍数。
const injuryGaps: Record<string, string> = {
  新疆生产建设兵团: "兵团认定规程未列计发倍数，不套用自治区标准",
  内蒙古自治区: "锡林郭勒盟问答尚无全区适用依据，需核参保盟市标准",
  贵州省: "省条例仅核到短期用工等条款，未核到补助倍数及退休减额文件",
};
export function inventory(c: (typeof regions)[number]) {
  const { n, p, u, rule } = ruleFor(c),
    b = benefit(rule, 60);
  const fields = [
    b.rate != null ? (u?.rates ? n : p) : "",
    b.duration != null ? (u?.term || u?.region ? n : p) : "",
    b.total != null ? n : "",
    n in bridge ? n : p in bridge ? p : "",
    c.pool || "",
  ];
  const reasons = [
    rule?.formula?.caps
      ? rule.note
      : rule?.wageOnly
        ? "需先核实参保地最低工资档次"
        : rule?.tiers
          ? "按区县分档，需选择参保辖区"
          : rule?.formula
            ? "需输入个人平均缴费基数"
            : n === "苏州"
              ? "需个人缴费基数及当期上下限"
              : "需核参保地档位或现行标准",
    n === "天津"
      ? "已收录最长月数，实际期限需核定"
      : "需核实际计发月数，不能套用上限",
    rule?.formula?.caps
      ? rule.note
      : rule?.formula
        ? "需输入个人平均缴费基数"
        : rule?.tiers
          ? "需先确认参保辖区及期限"
          : "缺少金额或期限",
    "需核当地代缴或续保规则",
    "缺少统筹区对应文件",
  ];
  const entries = fields.map((area, i) => ({
    area,
    reason: area ? "" : reasons[i],
  }));
  for (const topic of ["养老保险", "生育保险", "工伤保险", "住房公积金"]) {
    const matches = cards.filter(
      (x) =>
        x.topic === topic &&
        applies(c, x.area) &&
        (topic !== "养老保险" || x.title === "灵活就业养老缴费"),
    );
    const active = matches.filter((x) => readable(x, snapshot));
    const item = active.find(
      (x) => topic !== "工伤保险" || x.title.includes("离职补助"),
    );
    entries.push({
      area: item?.area || "",
      reason: item
        ? ""
        : topic === "工伤保险" && active.length
          ? "缺七至十级离职补助标准，" +
            (injuryGaps[p] || "已有" + active[0].title)
          : matches.length
            ? "地方条款未完整核实或已过期"
            : "缺少当地" + topic + "依据",
    });
  }
  return entries;
}
export const counts = (rows: ReturnType<typeof inventory>[]) =>
  labels.map((_, i) => rows.filter((r) => r[i].area).length);
