export function eligibility(personal: boolean, prior: boolean, count: number) {
  if (prior)
    return "请经办机构核对上次剩余期限、重新就业后的缴费及本次离职原因。符合条件的剩余期可合并，合计最长24个月。";
  if (personal)
    return "普通主动辞职通常不符合领取条件。若因单位违法解除，请带证据申请认定。";
  if (count < 12) return "首次申领累计不足12个月。";
  return "";
}
export function gap(continuous: string, interruption: number) {
  if (continuous === "是" && interruption >= 0 && interruption <= 3)
    return "符合制度切换等条件时可按转入地规定补缴，补缴后免等待，先向经办机构确认。";
  return "需查转入地等待期。居民非集中期或断保再参保通常有3个月固定等待期，另有加期和例外。";
}

type DatedPolicy = { status: string; start: string | null; end: string | null };

function inPeriod(c: DatedPolicy, date: string) {
  return (!c.start || c.start <= date) && (!c.end || date <= c.end);
}

export function current(c: DatedPolicy, date: string) {
  return c.status === "已核实" && inPeriod(c, date);
}

// 离职提取可以仅展示核实过的部分条件，测算仍须通过 current。
export function readable(c: DatedPolicy & { title: string }, date: string) {
  return (
    current(c, date) ||
    (c.title === "离职提取条件" && c.status === "部分核实" && inPeriod(c, date))
  );
}
export function fundTiming(
  city: string,
  origin: string,
  sealed: string,
  jobless: string,
  age: number,
  sex: string,
  other: string,
) {
  const messages: string[] = [];
  if (city === "广州" && jobless) {
    const month = new Date(jobless + "-01T00:00:00Z");
    month.setUTCMonth(month.getUTCMonth() + 11);
    const met =
      age > 0 && ((sex === "男" && age >= 45) || (sex === "女" && age >= 40));
    messages.push(
      "连续失业第12个月为" +
        month.toISOString().slice(0, 7) +
        (met ? "，已达年龄门槛。" : "，申请时还需男满45岁或女满40岁。"),
    );
  }
  if (["北京", "上海", "广州"].includes(city) && origin !== city && sealed) {
    const d = new Date(sealed + "T00:00:00Z"),
      day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + 7, 0);
    d.setUTCDate(Math.min(day, d.getUTCDate()));
    messages.push(
      other === "是"
        ? "已异地续缴，不能按异地未续缴条件提取。"
        : city === "上海"
          ? "另须核实上海社保连续停缴满半年，不能仅按封存日推算。"
          : "封存满半年参考日 " +
            d.toISOString().slice(0, 10) +
            "，须未异地续缴并经中心核定。",
    );
  }
  return messages.join("");
}

export function monthlyPension(
  base: number,
  rate: number,
  min: number,
  max: number,
  confirmedBases?: number[],
) {
  if (confirmedBases && !confirmedBases.includes(base)) return null;
  return base >= min && base <= max ? Math.round(base * rate) / 100 : null;
}
