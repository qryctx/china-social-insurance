import policies from "../data/unemployment/supplements.json" with { type: "json" };
import regions from "../data/regions/index.json" with { type: "json" };
import { benefit, snapshot, type Rule } from "./rules.ts";

const areas = new Map(
  regions.map((c) => [
    c.name,
    c.id.startsWith("659") ? "新疆生产建设兵团" : c.province,
  ]),
);
export function lookup(city: string) {
  const area = areas.get(city);
  const rule = policies.monthly.find((p) => p.area === area);
  const exception = policies.exceptions.find((p) => p.city === city);
  const localCheck = policies.localChecks.find(p => p.area === city);
  const provinceCheck = policies.localChecks.find(p => p.area === area);
  const checks = policies.localChecks.filter(p => p === localCheck || p === provinceCheck);
  const local = policies.special.filter(
    (p) =>
      [area, city, "全国"].includes(p.area) &&
      (!p.start || p.start <= snapshot),
  );
  return {
    rule,
    exception,
    special: local.filter(p => !p.end || p.end >= snapshot),
    closed: local.filter(p => p.end && p.end < snapshot),
    oneTimeStop: policies.oneTimeStops.find((p) => p.area === area),
    assistance: policies.assistance,
    localCheck,
    checks,
    refs: [rule?.refs, exception?.refs].filter(Boolean).join(" "),
  };
}
export function oneTimeStatus(city: string, date = snapshot) {
  const rule = lookup(city).oneTimeStop;
  if (!rule || date > snapshot) return "待核实";
  if (date < rule.start) return "旧案按当地历史核定记录核查";
  return rule.start + " 起停止执行原失业保险基金求职补贴";
}
export const seekStates = [
  "已核实",
  "允许同时领取",
  "附条件领取",
  "历史取消",
  "政策冲突",
  "待核实",
] as const;
export function seekStatus(city: string, date = snapshot, once = false) {
  const { rule: r, exception: e, refs } = lookup(city);
  const pending = {
    state: "待核实",
    note: "未核实当地按月同领政策，请向领取地失业保险经办机构确认。",
    refs,
  };
  if (!r || !r.refs || date < r.start || date > snapshot) return pending;
  if (r.status === "政策冲突")
    return { ...pending, state: r.status, note: "政策冲突，暂停估算" };
  if (r.status !== "历史取消") return pending;
  if (once && e?.excludeOnce && date <= r.end)
    return { state: "已核实", note: "一次性待遇不含求职补贴", refs };
  if (once) return { ...pending, note: "一次性待遇须另核，不能套用按月规则。" };
  if (date <= r.end)
    return {
      state: "允许同时领取",
      note:
        "随失业金按月发放，失业前" +
        r.averageMonths +
        "个月平均缴费工资的" +
        r.percent +
        "%，不足" +
        r.averageMonths +
        "个月按实际月数，最多" +
        r.maxMonths +
        "个月。",
      refs,
    };
  // 修法月可能包含新旧核定，不能倒推同月所有人的资格。
  if (
    date.slice(0, 7) === r.repeal.slice(0, 7) ||
    (e?.cutoff && date < e.cutoff)
  )
    return { ...pending, note: "过渡期需核定。" + r.transition };
  return {
    state: r.status,
    note:
      "原按月求职补贴已取消。" +
      (e?.cutoff ? e.note : r.repeal + " 修法删除原条款。"),
    refs,
  };
}
export function supplement(city: string, date: string, _region?: string) {
  return seekStatus(city, date).note;
}
export function seekCounts(names: string[]) {
  const states = names.map((n) => seekStatus(n).state);
  return Object.fromEntries(
    seekStates.map((s) => [s, states.filter((t) => t === s).length]),
  );
}

export type SeekInput = {
  applied?: string;
  first?: string;
  average?: number;
  paid?: number;
  subPaid?: number;
  retirement?: string;
  stop?: string;
  once?: boolean;
  approved?: number;
};
function serial(s: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(s)) throw Error("请填写有效年月");
  return Number(s.slice(0, 4)) * 12 + Number(s.slice(-2)) - 1;
}
const month = (i: number) =>
  Math.floor(i / 12) + "-" + String((i % 12) + 1).padStart(2, "0");
const sum = (vs: (number | null)[]) =>
  vs.some((v) => v == null)
    ? null
    : vs.reduce<number>((t, v) => t + Math.round(v! * 100), 0) / 100;

export function schedule(
  city: string,
  r: Rule | undefined,
  m: number,
  input: SeekInput = {},
) {
  const {
    applied = snapshot,
    first = applied.slice(0, 7),
    average,
    paid = 0,
    subPaid = 0,
    retirement,
    stop,
    once,
    approved,
  } = input;
  if (
    !/^\d{4}-\d\d-\d\d$/.test(applied) ||
    !Number.isFinite(Date.parse(applied)) ||
    new Date(applied).toISOString().slice(0, 10) !== applied ||
    applied < "2014-07-01" ||
    applied > snapshot
  )
    throw Error("请选择快照日期以内的有效申请日");
  const base = serial(first);
  if (retirement) serial(retirement);
  if (first < applied.slice(0, 7) || first > snapshot.slice(0, 7))
    throw Error("核定起领月须在申请月和快照月之间");
  const policy = seekStatus(city, applied, once);
  const { rule } = lookup(city);
  const b = benefit(r, m, applied, approved);
  const old = policy.state === "允许同时领取" ? rule : undefined;
  const max = old?.maxMonths ?? 0;
  const length = once ? null : b.duration;
  const end = stop ? serial(stop) - base : Infinity;
  if (
    ![paid, subPaid].every((n) => Number.isInteger(n) && n >= 0) ||
    paid > (length ?? 0) ||
    subPaid > Math.min(paid, max) ||
    end < paid
  )
    throw Error("请核对已领月数、补贴月数和停领月份");
  if (
    average != null &&
    (!Number.isFinite(average) || average <= 0 || average > 9999999)
  )
    throw Error("请核对平均缴费工资");
  const rows = [];
  for (let i = paid; i < Math.min(length ?? 0, end); i++) {
    const period = month(base + i);
    const date = period >= snapshot.slice(0, 7) ? snapshot : period + "-01";
    const quote = benefit(r, m, date);
    const insurance =
      i >= 12 &&
      quote.rate != null &&
      (date === snapshot || (r?.start && date >= r.start))
        ? (r?.later ?? quote.rate)
        : quote.rate;
    let extra: number | null = null;
    let status = policy.note;
    if (old) {
      if (retirement && retirement < first) {
        status = "起领前已达退休年龄，资格待核";
      } else if (
        subPaid + i - paid >= max ||
        (retirement && period > retirement)
      ) {
        extra = 0;
        status = "已到期";
      } else if (period >= old.repeal.slice(0, 7)) {
        status = "过渡期需核定";
      } else if (subPaid < Math.min(paid, max)) {
        status = "已领月数不一致，查核定单";
      } else if (average == null) {
        status = "缺缴费工资";
      } else {
        extra =
          Math.round((Math.round(average * 100) * old.percent) / 100) / 100;
        status = "旧制估算";
      }
    } else if (policy.state === "历史取消") {
      extra = 0;
      status = "旧制已取消";
    } else status = policy.state;
    rows.push({
      period,
      insurance,
      extra,
      status,
      cash: sum([insurance, extra]),
    });
  }
  const canSum = length != null && length > 0;
  return {
    policy,
    rows,
    insurance: canSum ? sum(rows.map((x) => x.insurance)) : null,
    extra: canSum ? sum(rows.map((x) => x.extra)) : null,
    cash: canSum ? sum(rows.map((x) => x.cash)) : null,
    months:
      canSum && rows.every((x) => x.extra != null || x.status === "缺缴费工资")
        ? rows.filter(
            (x) => x.status === "旧制估算" || x.status === "缺缴费工资",
          ).length
        : null,
  };
}
