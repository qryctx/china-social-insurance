const iso = (d: Date) => d.toISOString().slice(0, 10);
export function plus(day: string, days: number) {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return iso(d);
}
function shift(day: string, m: number) {
  const d = new Date(day + "T00:00:00Z");
  const n = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + m);
  const end = new Date(d);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  d.setUTCDate(Math.min(n, end.getUTCDate()));
  return iso(d);
}
export function years(start: string, end: string) {
  if (end < start) throw Error("解除日不能早于入职日");
  const after = plus(end, 1);
  let y = Number(after.slice(0, 4)) - Number(start.slice(0, 4));
  if (shift(start, y * 12) > after) y--;
  return (
    y +
    (shift(start, y * 12) === after
      ? 0
      : shift(start, y * 12 + 6) <= after
        ? 1
        : 0.5)
  );
}
export function limit(
  end: string,
  known: string,
  wage: boolean,
  exception: boolean,
) {
  if (exception)
    return "存在中止或中断情形，请带主张权利、求助或对方同意履行等证据核算";
  const base = wage ? end : known;
  return base
    ? shift(base, 12) + "（一年对应日，仅作提醒，请提前申请）"
    : "待补起算日期";
}
export const round = (n: number) => Math.round(n * 100) / 100;
export function severance(
  n: number,
  avg: number,
  local: number,
  minimum: number,
  mode: string,
  last: number,
  notice: string,
) {
  if (!(avg > 0 && n > 0)) throw Error("工资和工龄需大于零");
  const capped = local > 0 && avg > local * 3;
  const base = capped ? local * 3 : Math.max(minimum || 0, avg);
  const count = capped ? Math.min(n, 12) : n;
  const add =
    mode === "40" && notice === "否"
      ? last > 0
        ? last
        : null
      : mode === "40" && notice !== "是"
        ? null
        : 0;
  const principal = round(base * count * (mode === "illegal" ? 2 : 1));
  return {
    base,
    count,
    capped,
    principal,
    add,
    total: add === null ? null : round(principal + add),
  };
}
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
