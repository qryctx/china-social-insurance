import { benefit, resolvePolicy, snapshot, type Rule } from "./rules.ts";
import { current } from "./exit.ts";
import regions from "../data/regions/index.json" with { type: "json" };
import cards from "../data/rights.json" with { type: "json" };
import bridge from "../data/medical/bridge.json" with { type: "json" };
import local from "../data/unemployment/index.json" with { type: "json" };
import provinces from "../data/unemployment/provinces.json" with { type: "json" };
export const labels = [
  "失业金首月",
  "领取期限",
  "失业金合计",
  "地方医保衔接",
  "医保统筹区",
  "养老缴费",
  "生育保险",
  "工伤待遇",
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
export function inventory(c: (typeof regions)[number]) {
  const n = c.name,
    p = policyArea(c),
    u = (local as unknown as Record<string, Rule>)[n],
    v = (provinces as unknown as Record<string, Rule>)[p];
  const rule = resolvePolicy(u, v),
    b = benefit(rule, 60);
  const fields = [
    b.rate != null ? (u?.rates ? n : p) : "",
    b.duration != null ? (u?.term || u?.region ? n : p) : "",
    b.total != null ? n : "",
    n in bridge ? n : p in bridge ? p : "",
    c.pool || "",
  ];
  const reasons = [
    rule?.wageOnly
      ? "需先核实参保地最低工资档次"
      : rule?.tiers
        ? "按区县分档，需选择参保辖区"
        : rule?.formula
          ? "需输入个人平均缴费基数"
          : n === "苏州"
            ? "需个人缴费基数及当期上下限"
            : "需核参保地档位或现行标准",
    rule?.excludeTerm
      ? "兵团期限须单独核对"
      : n === "天津"
        ? "已收录最长月数，实际期限需核定"
        : "需核实际计发月数，不能套用上限",
    rule?.formula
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
    const item = matches.find((x) => current(x, snapshot));
    entries.push({
      area: item?.area || "",
      reason: item
        ? ""
        : matches.length
          ? "地方条款未完整核实或已过期"
          : "缺少当地" + topic + "依据",
    });
  }
  return entries;
}
export const counts = (rows: ReturnType<typeof inventory>[]) =>
  labels.map((_, i) => rows.filter((r) => r[i].area).length);
