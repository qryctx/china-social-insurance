export const snapshot = "2026-12-14";
export type Rule = {
  formula?: {
    min: number;
    caps?: Record<string, number>;
    max: number;
    percent: number[];
    minSource: string;
    maxSource: string;
    percentSource: string;
  };
  average?: number;

  wageZone?: string;
  tiers?: Record<string, number[]>;

  rateEnd?: string;
  annualIncrease?: { afterYears: number; amount: number; below: number };
  wageOnly?: boolean;
  claimGuide?: string;
  offices?: { name: string; address: string; phones: string[] }[];
  termCaps?: number[][];
  currentOnly?: boolean;
  status?: string;
  term?: (number | null)[] | string;
  termSource?: string;
  requiredTermSource?: string;
  verified?: string;
  region?: string;
  start?: string | null;
  end?: string;
  note: string;
  refs: string;
  rates?: number[];
  later?: number;
  history?: [string, string, number, string][];
};
export function months(region: string | undefined, m: number) {
  const y = Math.floor(m / 12);
  if (!region) return null;
  const total =
    region === "广东"
      ? y < 4
        ? y
        : 4 + Math.floor((m - 48) / 6)
      : region === "上海"
        ? y * 2
        : region === "北京"
          ? y < 5
            ? y * 3
            : 12 + y - 4
          : region === "重庆"
            ? y < 5
              ? 3 * y
              : y < 7
                ? 15
                : y + 9
            : null;
  return total === null ? null : Math.min(24, total);
}
export function resolvePolicy(
  city: Rule | undefined,
  province: Rule | undefined,
): Rule | undefined {
  // 兵团师市与自治区共用行政索引，禁止错用自治区的计发表。
  if (
    city?.requiredTermSource &&
    city.requiredTermSource !== province?.termSource
  )
    return city;
  if (!province) return city;
  if (!city) return province;
  return {
    ...province,
    ...city,
    refs: [...new Set((city.refs + " " + province.refs).split(" "))].join(" "),
    note: [city.note, province.note].join(" "),
  };
}
// 上限只供展示，不作为实发期或医保代缴期。
export function termLimit(r: Rule | undefined, m: number) {
  return r?.termCaps?.reduce((n, [min, limit]) => (m >= min ? limit : n), 0);
}
export function termHint(r: Rule | undefined, m: number) {
  const cap = termLimit(r, m);
  return cap ? "最长 " + cap + " 个月，实发待核" : "期限待核实";
}
export function termMonths(rule: Rule | undefined, m: number) {
  if (!rule?.term) return months(rule?.region, m);
  if (m < 12) return 0;
  const t = rule.term;
  if (Array.isArray(t))
    return t[Math.min(t.length, Math.floor(m / 12)) - 1] ?? null;
  if (t === "qinghai")
    return m < 24
      ? 4
      : m % 12 || m === 108
        ? null
        : Math.min(24, 2 + (2 * m) / 12);
  const z = t === "zhejiang";
  if (!z && t !== "hainan") return null;
  return Math.min(
    24,
    Math.floor((Math.min(m, 60) + (z ? 3 : 0)) / 6) +
      Math.floor((Math.max(0, m - 60) + (z ? 4 : 0)) / 8),
  );
}
export function chooseTier(rule: Rule | undefined, zone: string) {
  if (!rule?.tiers) return rule;
  return {
    ...rule,
    rates: Object.hasOwn(rule.tiers, zone) ? rule.tiers[zone] : undefined,
  };
}
export function formulaComplete(r?: Rule) {
  const f = r?.formula;
  if (!f?.min) return false;
  return Object.keys(f.caps ?? { "": f.max }).every(
    (wageZone) => benefit({ ...r, average: f.min, wageZone }, 60).total != null,
  );
}
export function benefit(
  rule: Rule | undefined,
  m: number,
  date = snapshot,
  approved?: number,
) {
  const blocked = rule?.status && rule.status !== "已核实";
  const limit = termLimit(rule, m);
  const supplied =
    approved !== undefined &&
    Number.isInteger(approved) &&
    approved > 0 &&
    approved <= limit &&
    date === snapshot;
  const duration =
    blocked || (rule?.end && date > rule.end)
      ? null
      : (termMonths(rule, m) ?? (supplied ? approved : null));
  const old = rule?.history?.find(
    ([start, end]) => start <= date && date <= end,
  );
  const spec = rule?.formula,
    avg = rule?.average;
  const percent = spec?.percent[Math.min(2, Math.floor(m / 120))];
  const cap = spec?.caps
    ? rule?.wageZone && Object.hasOwn(spec.caps, rule.wageZone)
      ? spec.caps[rule.wageZone]
      : null
    : spec?.max;
  const floor = spec?.min;
  const formulaRate =
    spec &&
    percent &&
    avg &&
    Number.isFinite(avg) &&
    avg > 0 &&
    cap &&
    floor &&
    floor > 0 &&
    floor <= cap
      ? Math.min(cap, Math.max(floor, Math.round(avg * percent) / 100))
      : null;
  const rates = rule?.rates;
  const active =
    !blocked &&
    (rule?.currentOnly
      ? date === rule.verified
      : rule?.start && date >= rule.start) &&
    (!rule?.rateEnd || date <= rule.rateEnd) &&
    date <= (rule?.end || snapshot);
  let rate =
    old?.[2] ??
    (active && formulaRate !== null
      ? formulaRate
      : active && rates
        ? rates[Math.min(rates.length - 1, Math.floor(m / 60))]
        : null);
  const step = rule?.annualIncrease;
  if (step && rate != null && !old) {
    rate += Math.max(0, Math.floor(m / 12) - step.afterYears) * step.amount;
    if (rate >= step.below) rate = null;
  }
  const total =
    duration && rate
      ? Math.min(12, duration) * rate +
        Math.max(0, duration - 12) * (rule?.later ?? rate)
      : null;
  return { duration, rate: m < 12 ? null : rate, total };
}
// 期限上限的情景金额与实发估算分开，不能写入 benefit、医保期限或覆盖统计。
export function capScenario(rule: Rule | undefined, m: number) {
  const months = termLimit(rule, m);
  if (!months || benefit(rule, m).duration != null) return null;
  const { total } = benefit(rule, m, snapshot, months);
  return total == null ? null : { months, total };
}
export function supplement(city: string, date: string, region?: string) {
  if (city === "广州") {
    if (date >= "2014-07-01" && date < "2025-01-12")
      return "原平均缴费工资的15%，最多6个月";
    if (date >= "2025-01-12" && date < "2025-03-01") return "过渡期需核定";
  }
  if (city === "深圳" && date < "2025-02-01") return "旧案需核定";
  return date >= "2025-03-01" &&
    date <= snapshot &&
    (region === "广东" ||
      ["广州", "深圳", "北京", "上海", "珠海", "佛山", "东莞"].includes(city))
    ? "无普发月补贴"
    : "待核实";
}
function serial(v: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) throw Error("请填完整起止年月");
  const [y, m] = v.split("-").map(Number);
  return y * 12 + m;
}
export function periods(rows: { city: string; start: string; end: string }[]) {
  const sorted = rows
    .map((r) => ({ city: r.city, a: serial(r.start), b: serial(r.end) }))
    .sort((x, y) => x.a - y.a);
  let count = 0;
  for (const [i, row] of sorted.entries()) {
    if (row.a > row.b) throw Error("结束月须晚于或等于开始月");
    if (i && row.a <= sorted[i - 1].b)
      throw Error("缴费月份重叠，请按实际缴费记录只保留一份");
    count += row.b - row.a + 1;
  }
  return { count, last: sorted.at(-1)!.city };
}
export type Plan = [string, string[], number[], number, number | null];
export type Medical = {
  refs: string;
  pay: string;
  res: string;
  out: string;
  hospital: string;
  extra?: string;
  account?: string;
  retire?: string;
  birth?: string;
  plans: Plan[];
};
export function claim(
  city: string,
  plan: Plan,
  level: number,
  total: number,
  eligible: number,
  paid: number,
  deducted: number,
  sub: number,
  account: number,
  used: number,
  away: boolean,
) {
  if (away)
    throw Error("异地备案、转诊及就医目录影响支付。请到参保地核定，暂不估算。");
  if (
    [total, eligible, paid, deducted, sub, account, used].some(
      (n) => !Number.isFinite(n) || n < 0,
    ) ||
    !Number.isFinite(plan[2][level]) ||
    (paid > 0 && deducted < plan[3]) ||
    eligible > total ||
    deducted > plan[3] ||
    sub > paid ||
    paid > (plan[4] ?? Infinity) ||
    account > eligible
  )
    throw Error("请检查金额、已抵起付线、年度已报及子限额");
  const ratio = plan[2][level] / 100;
  const net = Math.max(0, eligible - account - plan[3] + deducted);
  let amount = net * ratio;
  if (city === "北京") {
    const first = Math.min(net, Math.max(0, 20000 - paid) / ratio);
    amount = first * ratio + (net - first) * 0.6;
  }
  if (city === "上海" && plan[0] === "在职职工") {
    const first = Math.min(net, Math.max(0, 670000 - used));
    amount = first * ratio + (net - first) * 0.8;
  }
  if (city === "深圳" && plan[0] === "在职一档" && level > 0)
    amount = Math.min(amount, Math.max(0, 5311.71 - sub));
  const fund =
    Math.round(Math.min(amount, (plan[4] ?? Infinity) - paid) * 100) / 100;
  return { fund, personal: Math.round((total - fund) * 100) / 100 };
}
