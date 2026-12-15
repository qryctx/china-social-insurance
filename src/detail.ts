import { applies, policyArea } from "./coverage.ts";
import { readable } from "./exit.ts";
import {
  benefit,
  formulaComplete,
  chooseTier,
  resolvePolicy,
  snapshot,
  type Rule,
} from "./rules.ts";
import regions from "../data/regions/index.json" with { type: "json" };
import cards from "../data/rights.json" with { type: "json" };
import bridge from "../data/medical/bridge.json" with { type: "json" };
import local from "../data/unemployment/index.json" with { type: "json" };
import provinces from "../data/unemployment/provinces.json" with { type: "json" };
import medical from "../data/medical/index.json" with { type: "json" };

export const statuses = [
  "已核实",
  "部分核实",
  "待核实",
  "政策冲突",
  "历史政策",
];
export function detail(c: (typeof regions)[number]) {
  const lookup = <T>(d: Record<string, T>) => d[c.name] ?? d[policyArea(c)];
  const r = resolvePolicy(
    lookup<Rule>(local as unknown as Record<string, Rule>),
    lookup<Rule>(provinces as unknown as Record<string, Rule>),
  );
  const m = lookup(medical),
    b = lookup(bridge);
  const match = cards.filter((x) => applies(c, x.area));
  const active = match.filter((x) => readable(x, snapshot));
  const a = active.find((x) => x.title === "灵活就业养老缴费");
  const u = benefit(r, 60);
  const status = (v: unknown, part?: unknown) =>
    v ? statuses[0] : part ? statuses[1] : statuses[2];
  const amount = (v: unknown) =>
    r?.status === "政策冲突" ? statuses[3] : status(v);
  const hint = (str: string | undefined, p: RegExp) =>
    status(false, str && p.test(str));
  const verified = (refs: string | undefined, keys: string[]) =>
    refs?.split(" ").some((k) => keys.includes(k));
  const funds = active.filter((x) => x.topic === "住房公积金");
  const exitConflict = match.some(
    (x) =>
      x.topic === "住房公积金" &&
      x.title === "离职提取条件" &&
      x.status === "政策冲突",
  );
  const fundRefs = funds.map((x) => x.refs).join(" ");
  // 仅列出已核对提取条件、账户限制及办理材料的依据。
  const fundValid = verified(fundRefs, [
    "ezExit",
    "syHnExit",
    "zbExit",
    "smxExit",
    "jnExit",
    "exit驻马店",
    "exit淮安",
    "exit云浮",
    "exit广西壮族自治区",
  ]);
  const notes = (topic: string) =>
    active
      .filter((x) => x.topic === topic)
      .map((x) => x.amount)
      .join(" ");
  const injuryAmounts = active.some(
    (x) =>
      x.topic === "工伤保险" &&
      verified(x.refs, ["injHL14", "nxCourt31", "injXL23"]),
  );
  const fund = notes("住房公积金"),
    birth = notes("生育保险"),
    inj = notes("工伤保险");
  return {
    失业金直接金额: amount(u.rate),
    失业金区县分档: amount(
      r?.tiers &&
        Object.keys(r.tiers).length &&
        Object.keys(r.tiers).every((k) => benefit(chooseTier(r, k), 60).rate),
    ),
    失业金基数公式: amount(formulaComplete(r)),
    领取期限: status(u.duration),
    五年直接合计: amount(u.total),
    医保统筹区参考: status(false, c.pool),
    医保代缴: verified(b?.refs, [
      "term山西",
      "jxCare15",
      "guiTerm",
      "heReg",
      "btCare26",
      "care山东省",
      "care陕西省",
      "care云南省",
      "care广西壮族自治区",
      "care三亚",
      "care银川",
      "hn9",
    ])
      ? status(true)
      : hint(b?.note, /代缴|基金|缴费手续/),
    医保接续: hint(b?.note, /接续|补缴|续保|停保/),
    医保等待期: verified(b?.refs, ["jlSwitch", "nxSwitch15"])
      ? status(true)
      : hint(b?.note, /等待期/),
    医保缴费: status(false, m?.pay),
    医保门诊: status(false, m?.out),
    医保住院: status(false, m?.hospital),
    养老费率: status(a?.rate),
    养老基数: status(a?.min && a.max, a?.amount.match(/基数.{0,6}\d+元/)),
    养老最低月缴: status(a?.min && a.rate, a?.amount.includes("最低")),
    养老补贴: status(
      active.some((x) => x.refs === "guiAge"),
      active.some((x) => x.title.includes("社保补贴")),
    ),
    生育医疗: hint(birth, /医疗费|产检|分娩/),
    生育津贴: hint(birth, /津贴/),
    生育条件: status(false, birth),
    工伤认定: hint(inj, /认定/),
    工伤离职补助标准: status(
      active.some(
        (x) => x.topic === "工伤保险" && x.title.includes("离职补助"),
      ),
    ),
    工伤医疗补助: injuryAmounts ? status(true) : hint(inj, /医疗补助/),
    工伤就业补助: injuryAmounts ? status(true) : hint(inj, /就业补助/),
    公积金离职提取: exitConflict
      ? statuses[3]
      : status(
          fundValid,
          funds.some((x) =>
            [
              "公积金失业提取",
              "异地户口离职提取",
              "北京公积金销户",
              "离职提取条件",
            ].includes(x.title),
          ),
        ),
    公积金灵活缴存: status(
      funds.some((x) =>
        ["转灵活就业缴存", "跨市提取与自愿缴存"].includes(x.title),
      ),
    ),
    公积金封存:
      fundValid || funds.some((x) => x.title === "封存与转移")
        ? status(true)
        : hint(fund, /封存/),
    公积金提取: fundValid ? status(true) : hint(fund, /提取|销户/),
    公积金贷款: verified(fundRefs, ["exit广西壮族自治区"])
      ? status(true)
      : hint(fund, /贷款/),
    公积金转移: verified(fundRefs, [
      "jnExit",
      "exit淮安",
      "fund15hain",
      "fund15tz",
      "localFundfjs",
      "localFundfgd2",
    ])
      ? status(true)
      : hint(fund, /转移/),
    地方历史版本:
      r?.history?.length ||
      match.some((x) => x.status === "已失效" || (x.end && x.end < snapshot))
        ? statuses[4]
        : statuses[2],
  };
}
