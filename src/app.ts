import {
  lookup,
  seekStatus,
  schedule,
  seekCounts,
  oneTimeStatus,
  type SeekInput,
} from "./supplements";
import evidence from "../data/sources/evidence.json" with { type: "json" };
import { detail, statuses } from "./detail.ts";
import bridgeData from "../data/medical/bridge.json";
const continuity: Record<string, { note: string; refs: string }> = bridgeData;
const localBridge = (n: string) =>
  continuity[n] || continuity[policyArea(byName.get(n)!)];
import cities from "../data/regions/index.json";
import policies from "../data/unemployment/index.json";
import provinces from "../data/unemployment/provinces.json";
import medical from "../data/medical/index.json";
import sources from "../data/sources/index.json";
import common from "../data/sources/national.json";
import {
  benefit,
  chooseTier,
  termHint,
  termLimit,
  capScenario,
  resolvePolicy,
  periods,
  supplement,
  claim,
  snapshot,
  type Rule,
  type Medical,
} from "./rules";
const byName = new Map(cities.map((c) => [c.name, c]));
const local = policies as unknown as Record<string, Rule>;
const provincial = provinces as unknown as Record<string, Rule>;
const health = medical as unknown as Record<string, Medical>;
const get = (id: string) => document.getElementById(id)!;
const input = (id: string) => get(id) as HTMLInputElement;
const value = (id: string) => input(id).value;
const numeric = (id: string) => (value(id) === "" ? NaN : Number(value(id)));
const main = get("main");
const nav: Record<string, string> = {
  home: "我的权益",
  cities: "城市查询",
  compare: "城市对比",
  job: "失业金测算",
  care: "医保测算",
  guide: "政策指南",
};
let selected = ["广州", "深圳", "北京", "上海"];
let query = "",
  sort = "",
  filter = "",
  focus = "广州";
const rawRule = (name: string) =>
  resolvePolicy(local[name], provincial[policyArea(byName.get(name)!)]);
const zones = new Map<string, string>();
// 与缴费月数绑定，个人核定结果只供本页测算，不能作为城市标准。
const approvals = new Map<string, number>();
const approvalKey = (name: string, m: number) => name + "/" + m;

const bases = new Map<string, number>();
function rule(name: string) {
  const r = chooseTier(rawRule(name), zones.get(name) || "");
  return r?.formula
    ? {
        ...r,
        average: bases.get(name),
        wageZone: zones.get(name),
      }
    : r;
}
// 经办地点仅用于咨询，不改变参保地、核定月数或待遇。
let branchName = "";
function officePicker(r: Rule | undefined, months: number) {
  if (!r?.offices) return "";
  const active = r.offices.find((x) => x.name === branchName);
  const phones = active?.phones
    .map((t) => `<a href="tel:${t}">${t}</a>`)
    .join(" · ");
  return `<details class="office" ${active ? "open" : ""}><summary>如何确认核定月数？</summary>
 <p>向社保分中心确认「首次申领，累计缴费 ${months} 个月，核定能领几个月？从哪月开始？有无未计入的缴费记录？」</p>
 <label>查询社保分中心<select data-office><option value="">请选择分中心</option>${options(
   r.offices.map((x) => x.name),
   branchName,
 )}</select></label>
 <div aria-live="polite">${active ? `<p>${active.name} · ${active.address}</p><p>${phones}</p>` : ""}</div>
 <small>地址及电话取自市人社局 2025 年 3 月通讯录，前往前请电话确认。 ${links("tjOffice")}</small></details>`;
}
function zonePicker(name: string, m: number, personal = false) {
  const r = rawRule(name);
  const limit = termLimit(r, m);
  if (personal && limit) {
    const key = approvalKey(name, m);
    return `<label>首次申领核定月数（选填）<select class="approved" data-key="${key}"><option value="">按经办核定结果选择</option>${Array.from({ length: limit }, (_, i) => `<option value="${i + 1}" ${approvals.get(key) === i + 1 ? "selected" : ""}>${i + 1} 个月</option>`).join("")}</select></label><small>按天津人力社保APP或社保分中心核定结果填写。未核定请留空，最长 ${limit} 个月。</small>${officePicker(r, m)}`;
  }
  if (r?.formula)
    return (
      (r.formula.caps
        ? `<label>${name} · 参保地最低工资<select class="tier" data-city="${name}"><option value="">请确认参保地档位</option>${Object.entries(
            r.formula.caps,
          )
            .map(
              ([k, v]) =>
                `<option value="${k}" ${zones.get(name) === k ? "selected" : ""}>${k} · ${v} 元</option>`,
            )
            .join("")}</select></label>`
        : "") +
      `<label>${name} · 失业前12个月平均缴费基数（元）<input class="avg" type="number" inputmode="decimal" min="0.01" step="0.01" data-city="${name}" value="${bases.get(name) ?? ""}" placeholder="填写后计算" /></label>`
    );
  if (!r?.tiers) return "";
  const values = Object.keys(r.tiers)
    .map((k) => benefit(chooseTier(r, k), m).rate)
    .filter((v): v is number => v != null);
  const range = values.length
    ? Math.min(...values) + "–" + Math.max(...values) + " 元/月"
    : "";
  return `<label>${name}${r.wageOnly ? " · 仅选已核实的参保地最低工资档（非个人工资）" : "参保辖区"} <select class="tier" data-city="${name}"><option value="">请选择 ${range}</option>${options(Object.keys(r.tiers), zones.get(name))}</select></label>`;
}
function bindZones(fn: () => void) {
  const office = main.querySelector<HTMLSelectElement>("select[data-office]");
  if (office)
    office.onchange = () => {
      branchName = office.value;
      fn();
      const current = main.querySelector<HTMLSelectElement>(
        "select[data-office]",
      );
      if (current) {
        current.closest("details")!.open = true;
        current.focus({ preventScroll: true });
      }
    };
  for (const el of main.querySelectorAll<HTMLSelectElement>("select.approved"))
    el.onchange = () => {
      const key = el.dataset.key!;
      if (el.value) approvals.set(key, +el.value);
      else approvals.delete(key);
      fn();
    };
  for (const el of main.querySelectorAll<HTMLInputElement>(".avg")) {
    el.onchange = () => {
      const name = el.dataset.city!;

      if (el.value && !el.validity.valid) {
        bases.delete(name);
        el.reportValidity();
      } else if (!el.value) bases.delete(name);
      else bases.set(name, el.valueAsNumber);
      fn();
    };
  }
  for (const el of main.querySelectorAll<HTMLSelectElement>("select.tier"))
    el.onchange = () => {
      zones.set(el.dataset.city!, el.value);
      fn();
    };
}
const options = (list: string[], active = "") =>
  list
    .map((n) => `<option ${n === active ? "selected" : ""}>${n}</option>`)
    .join("");
const picker = (id: string, active: string, names = [...byName.keys()]) =>
  `<select id="${id}" aria-label="选择城市">${options(names, active)}</select>`;
const money = (n?: number | null) =>
  n == null
    ? "待核实"
    : n.toLocaleString("zh-CN", { maximumFractionDigits: 2 }) + " 元";
const jump = (n: string) => "#city/" + byName.get(n)!.id;
function capText(r: Rule | undefined, m: number) {
  const x = capScenario(r, m);
  return x
    ? `按现行标准领满 ${x.months} 个月共 ${money(x.total)}，仅作上限参考。`
    : "";
}
function links(ids: string) {
  return [...new Set(ids.trim().split(/ +/).filter(Boolean))]
    .map((k) => {
      const [title, url] = (sources as Record<string, string[]>)[k];
      return `<a class="source" target="_blank" rel="noopener noreferrer" href="${url}">${title} ↗</a>`;
    })
    .join(" ");
}
function citations(ids: string) {
  return [...new Set(ids.split(" "))]
    .flatMap((id) => {
      const v = evidence[id as keyof typeof evidence];
      if (!v) return [];
      return [
        `<details><summary>${v.area} · ${v.article}</summary>${rows({ 文件: (sources as Record<string, string[]>)[id][0], 发文机关: v.agency || "待核实", 适用地区: v.area, 条款: v.article, ...("published" in v ? { 发布日期: v.published } : {}), 生效日期: v.start || "待核实", 核实日期: v.verified })} ${links(id)}</details>`,
      ];
    })
    .join("");
}
function rows(obj: Record<string, string | undefined>) {
  return Object.entries(obj)
    .map(
      ([name, detail]) =>
        `<div class="row"><b>${name}</b><span>${detail || "待核实"}</span></div>`,
    )
    .join("");
}
function general() {
  return [
    ...common,
    [
      "家庭共济",
      "绑定后近亲属使用自己的医保凭证结算，按本人参保待遇报销，合规自付部分可用共济余额支付。",
      "family",
    ],
  ]
    .map(
      ([name, detail, ids]) =>
        `<details><summary>${name}</summary><p>${detail}</p>${links(ids)}</details>`,
    )
    .join("");
}
function intro(title: string, sub: string) {
  return `<h1>${title}</h1><p class="muted">${sub}</p>`;
}
function guide() {
  main.innerHTML =
    intro("政策指南", "全国通用规则 · 请结合参保地的有效日期和适用人群查看。") +
    `<section>${general()}<p><a href="https://si.12333.gov.cn/" target="_blank" rel="noopener">国家社会保险公共服务平台 ↗</a>　<a href="https://fuwu.nhsa.gov.cn/" target="_blank" rel="noopener">国家医保服务平台 ↗</a></p></section><section><h2>查询范围</h2><p>首批四城提供测算，其他地区分批核实。金额均为人民币。已核实指该字段有官方依据，部分核实表示仍有遗漏。未公布或未确认的待遇不按零处理。日期为资料核对快照，历史日期仅查已收录的版本。</p><p>个人输入只在当前页面计算。医保费率、报销与医院等级、目录和个人资格相关，结果仅作估算。</p></section>`;
}
function directory() {
  main.innerHTML = `<div class="hero"><h1>城市查询</h1><form id="search"><span>⌕</span><input id="query" aria-label="搜索城市" placeholder="输入城市、省份或拼音" autocomplete="off"/><button>查询</button></form>
 <div class="hot">${["广州", "北京", "上海", "深圳", "成都", "重庆"].map((n) => `<a href="${jump(n)}">${n}</a>`).join("")}</div></div>
 <div class="bar"><h2>城市一览 <small id="count"></small></h2><div><select id="filter" aria-label="核实状态">${options(["全部地区", "部分核实", "待核实", "首批四城", "36 座重点城市"], filter)}</select> <select id="sort" aria-label="排序">${options(["推荐顺序", "月失业金 ↓", "领取期限 ↓", "门诊比例 ↓"], sort)}</select></div></div>
 <p class="hint">按累计缴费 5 年、首次申领首月比较。门诊按在职职工本地普通三级医院计算，深圳选一档。</p>
 <div class="table"><div class="line labels"><span>城市 / 地区</span><span>月失业金</span><span>可领期限</span><span>三级门诊</span><span>核实状态</span><span></span></div><div id="list"></div></div><button id="more" class="quiet">显示更多</button>`;
  input("query").value = query;
  let limit = 24;
  const draw = () => {
    query = value("query");
    sort = value("sort");
    filter = value("filter");
    const term = query
      .trim()
      .toLowerCase()
      .replace(/市$|\s+/g, "");
    const data = findCities(term)
      .filter(
        (c) =>
          ({
            首批四城: c.batch === 1,
            "36 座重点城市": c.batch <= 2,
            部分核实: !!rule(c.name),
            待核实: !rule(c.name),
          })[filter] ?? true,
      )
      .map((c) => {
        const r = rule(c.name),
          v = benefit(r, 60),
          pct =
            health[c.name]?.plans[0][2][
              c.name === "广州" || c.name === "北京" ? 1 : 2
            ];
        return {
          ...c,
          ...v,
          pct,
          score:
            {
              "月失业金 ↓": v.rate,
              "领取期限 ↓": v.duration,
              "门诊比例 ↓": pct,
            }[sort] ?? -1,
        };
      })
      .sort((a, b) => b.score - a.score);
    get("count").textContent = String(data.length);
    get("more").hidden = data.length <= limit;
    get("list").innerHTML =
      data
        .slice(0, limit)
        .map(
          (c) =>
            `<a class="line" href="${jump(c.name)}"><span><strong>${c.name}</strong><small>${c.province}</small></span><span class="amount">${c.rate ? "¥ " + c.rate.toLocaleString() : "—"}</span><span>${c.duration ? c.duration + " 个月" : "—"}</span><span>${c.pct ? c.pct + "%" : "—"}</span><span><small class="${rule(c.name) ? "tag" : ""}">${rule(c.name) ? "部分核实" : "待核实"}</small></span><span>›</span></a>`,
        )
        .join("") || "<p>没有匹配的城市，请尝试省份或拼音。</p>";
  };
  get("search").onsubmit = (e) => {
    e.preventDefault();
    draw();
    const one = get("list").querySelector("a");
    if (one) one.click();
  };
  for (const id of ["query", "sort", "filter"])
    get(id).oninput = () => {
      limit = 24;
      draw();
    };
  get("more").onclick = () => {
    limit += 48;
    draw();
  };
  draw();
}
const training =
  "湖北2026年技能提升补贴按证书、参保情况与当地目录核定，需单独申请。";
function city(n: string) {
  focus = n;
  const c = byName.get(n)!,
    r = rule(n),
    h = health[n];
  main.innerHTML = `<a href="#cities">‹ 城市一览</a>　<a href="${jump(n)}">查看${n}五险一金</a><div class="bar"><h1>${n}</h1><a class="btn" id="add" href="#compare">加入对比</a></div>
 <p class="muted">${c.province}　·　医保统筹区参考 ${c.pool || "待核实"} ${c.poolRefs ? links(c.poolRefs) : ""}　·　${r ? "部分核实" : "地方政策待核实"}</p>
 <section><div class="bar"><h2>失业保险</h2><label>申请日期 <input type="date" id="date" max="${snapshot}" value="${snapshot}"/></label></div>
 <div id="history"></div><h3>最新收录的地方规定</h3><p>${r?.note || "市级标准待核实，请先查看下方全国申领条件。"}</p>
 ${r?.region === "广东" ? "<p>前4年每满一年领1个月，超过4年每满半年再领1个月，最长24个月。2025年省条例删除按月求职补贴。</p>" : ""}
 ${c.province === "湖北省" ? "<p>" + training + "</p>" + links("training") : ""}
 ${n === "广州" ? "<h3>历史版本</h3><p>2021.12 起 2070 元 → 2025.03 起 2250 元 → 2026.09 起 2412 元。旧求职补贴按失业前12个月平均缴费工资的15%发放，不足12个月按实际月数，最长6个月。2025年1月12日修法，过渡个案需查待遇核定单。</p>" + links("go g1 g2 amend") : ""}
 <p>${links(r?.refs || "law")}</p><a href="#job">按自己的经历测算 →</a></section>
 <section><h2>医疗保险 · 2026</h2>${rows({ 职工与灵活就业: h?.pay, 个人账户: h?.account, 在职普通门诊: h?.out, 在职住院: h?.hospital, 城乡居民: h?.res, 慢特病与大病: h?.extra, 医保退休: h?.retire, 生育保障: h?.birth })}
 <p>${links(h?.refs || "law")}</p>${h ? '<a href="#care">测算普通门诊 →</a>' : ""}</section><section><h2>全国通用规则</h2>${general()}</section>`;
  get("add").onclick = () => {
    if (!selected.includes(n)) selected = [n, ...selected].slice(0, 5);
  };
  function history() {
    const d = value("date");
    if (!d || d > snapshot) {
      get("history").textContent = "请选择快照日期以内的日期";
      return;
    }
    const v = benefit(r, 60, d);
    get("history").innerHTML = rows({
      缴满5年首月: money(v.rate),
      按月求职补贴: supplement(n, d, r?.region) + links(lookup(n).refs),
      所选月标准版本起点: v.rate
        ? (r?.history?.find(([a, b]) => a <= d && d <= b)?.[0] ??
          r?.start ??
          "待核实")
        : "待核实",
      月标准核实状态: v.rate
        ? (d < snapshot && r?.history?.some(([a, b]) => a <= d && b >= d)
            ? "历史政策"
            : "已核实") +
          " · " +
          (r?.verified || snapshot)
        : "待核实",
    });
  }
  get("date").onchange = history;
  history();
}
function seekInputs(compare = false) {
  return `<div class="fields">
  <label>申请日<input type="date" id="seekDate" min="2014-07-01" max="${snapshot}" value="${snapshot}"></label>
  <label>核定起领月（默认申请月）<input type="month" id="seekFirst" max="${snapshot.slice(0, 7)}"></label>
  <label id="seekWage" hidden>失业前12个月平均失业保险缴费工资（元）<input type="number" step=".01" min=".01" id="seekAvg"></label>
  ${
    compare
      ? ""
      : `<label>待遇类型<select id="seekType"><option>按月领取</option><option>一次性失业保险金</option></select></label>
  <label>本次已领失业金（月）<input type="number" id="seekPaid" value="0" min="0" max="24"></label>
  <label id="seekUsed" hidden>本次已领求职补贴（月）<input type="number" id="seekSub" min="0" max="6" value="0"></label>
  <label id="seekRetire" hidden>达到法定退休年龄月份（选填）<input type="month" id="seekRet"></label>
  <label>重新就业等首个停领月（选填）<input type="month" id="seekStop"></label>`
  }</div>`;
}
function localSeekDetails(city: string) {
  const { special, closed, checks } = lookup(city);
  const projects = [...special, ...closed].filter(p => p.area !== "全国");
  if (!projects.length && !checks.length) return "地方专项待核实";
  return `<details><summary>查看地方记录（${projects.length + checks.length}）</summary>
    ${projects.map(p => `<h3>${closed.includes(p) ? "申报已结束 · " : ""}${p.title}</h3>
      <p>${p.who}${p.amount}，限一次。${p.apply}${p.concurrent}。</p>${links(p.refs)}`).join("")}
    ${checks.map(p => `<h3>${p.title}</h3><p>${p.note}</p>${links(p.refs)}`).join("")}</details>`;
}
function seekPanel(n: string, stop = "") {
  const {
    rule: r,
    special,
    closed,
    checks,
    oneTimeStop,
    assistance: aid,
  } = lookup(n);
  const training = special.filter(p => p.audience === "training");
  const other = special.filter(p => p.audience !== "training");
  return `<details id="seek"><summary>求职补贴 · ${r ? "旧制已取消 · 查看历史测算" : oneTimeStop ? "原一次性补贴已停发" : "同领待核实"}</summary>
 ${oneTimeStop ? `<p><b>${oneTimeStatus(n)}</b></p><p>${oneTimeStop.note}</p><p>${oneTimeStop.caseGuide}</p><p>${oneTimeStop.transition}</p>${links(oneTimeStop.refs)}` : ""}
 <p>按月同领 · ${seekStatus(n).note}</p>
 ${r ? `<details><summary>修法前已核定，剩余月份还能领吗？</summary><p>${r.caseGuide}</p><p>${r.transition}</p><p>${r.apply}</p><p>${lookup(n).exception?.note || ""}</p>${links(lookup(n).refs)}</details>` : ""}
 ${stop ? "<p>先核定本次失业金资格和剩余期限。</p>" : `<p>本栏单独复核本次待遇，按核定起领月计，不按离职日或银行到账日计。上方保留快照估算。</p>${r ? seekInputs() : ""}<div id="seekResult" aria-live="polite"></div>`}
 ${training.length ? `<details><summary>培训合格后的求职补贴 · 同领待核实</summary>${training.map(p => `<h3>${p.title}</h3><p>${p.who}${p.amount}，限一次。${p.apply}${p.concurrent}。</p>${links(p.refs)}`).join("")}</details>` : ""}
 ${checks.map(p => `<details><summary>${p.area} · 地方求职补贴核查（不计入合计）</summary><p>${p.note}</p>${links(p.refs)}</details>`).join("")}
 <details><summary>已核定但少发，如何申请核查？</summary><p>${aid.review}</p>${links("seekRecords seekQuery")}</details>
 <details><summary>${aid.title}</summary><p>${aid.who}${aid.apply}</p><p>${aid.condition}</p><p>${aid.concurrent}</p>${links(aid.refs)}</details>
 ${closed.length ? `<details><summary>已结束的申报窗口 · 不计入合计</summary>${closed.map(x => `<h3>${x.title}</h3><p>${x.start ? x.start + " 至 " : "截至 "}${x.end}。申请期已过。</p><p>${x.who}${x.amount}，限一次。${x.apply}${x.concurrent}。</p>${links(x.refs)}`).join("")}</details>` : ""}
 <details><summary>其他求职补贴 · 单独申请，不计入合计</summary>${other.map((x) => `<h3>${x.title}</h3><p>${x.who}${x.amount}，限一次。${x.apply}${x.concurrent}。</p>${links(x.refs)}`).join("")}<p>其他困难人员及异地求职交通项目请向当地公共就业服务机构确认。</p></details></details>`;
}
function readSeek(names: string[]) {
  const date = value("seekDate");
  if (!date) throw Error("请填写申请日");
  const once = !!get("seekType") && value("seekType") === "一次性失业保险金";
  for (const id of ["seekFirst", "seekPaid", "seekStop"]) {
    const label = get(id)?.closest("label");
    if (label) label.hidden = once;
  }
  const show = names.some(
    (n) => seekStatus(n, date, once).state === "允许同时领取",
  );
  for (const id of ["seekWage", "seekUsed", "seekRetire"])
    if (get(id)) get(id).hidden = !show;
  return {
    applied: date,
    first: once ? undefined : value("seekFirst") || undefined,
    average: show && value("seekAvg") ? numeric("seekAvg") : undefined,
    once,
    paid: !once && get("seekPaid") ? numeric("seekPaid") : 0,
    subPaid: show && get("seekSub") ? numeric("seekSub") : 0,
    retirement:
      show && get("seekRet") ? value("seekRet") || undefined : undefined,
    stop: !once && get("seekStop") ? value("seekStop") || undefined : undefined,
  };
}
function updateSeek(n: string, m: number) {
  const out = get("seekResult");
  if (!out) return;
  get("seek").oninput = () => updateSeek(n, m);
  try {
    const q: SeekInput = get("seekDate")
      ? readSeek([n])
      : { applied: snapshot };
    const s = schedule(n, rule(n), m, {
      ...q,
      approved: approvals.get(approvalKey(n, m)),
    });
    const info = lookup(n);
    const old = s.policy.state === "允许同时领取";
    const citation = links(
      [
        s.policy.refs,
        rule(n)?.refs,
        ...(rule(n)?.history || [])
          .filter(([start, end]) =>
            s.rows.some(
              (x) =>
                x.period >= start.slice(0, 7) && x.period <= end.slice(0, 7),
            ),
          )
          .map((h) => h[3]),
      ]
        .filter(Boolean)
        .join(" "),
    );
    if (q.once || !s.rows.length) {
      out.innerHTML = `<p>${s.policy.note} ${q.once ? "一次性待遇不按月测算。" : s.cash === 0 ? "本次无剩余月份。" : "请先确认申领资格和核定期限。"}</p>${citation}`;
      return;
    }
    out.innerHTML = `<p>${q.applied} 申请 · ${s.rows[0].period} 起剩余 ${s.rows.length} 个月。未来月份按快照标准估算。</p>
  ${old && q.average ? "<p>平均缴费工资 " + money(q.average) + "</p>" : ""}
  ${old ? `<p>${s.policy.note}达到法定退休年龄次月停发。${info.rule?.apply}</p>` : s.policy.state === "待核实" && q.applied !== snapshot ? "<p>" + s.policy.note + "</p>" : ""}
  ${rows({ 剩余失业金: money(s.insurance), 求职补贴: s.policy.state === "历史取消" ? "旧制已取消" : money(s.extra) + (s.months != null ? " · " + s.months + "个月" : ""), 首个未领月合计: money(s.rows[0].cash), 剩余现金合计: money(s.cash) })}
  <div class="scroll"><table><thead><tr><th>待遇月</th><th>失业金</th><th>求职补贴</th><th>合计</th></tr></thead><tbody>${s.rows.map((x) => `<tr><td>${x.period}</td><td>${money(x.insurance)}</td><td>${x.extra === null || x.extra === 0 ? x.status : money(x.extra)}</td><td>${money(x.cash)}</td></tr>`).join("")}</tbody></table></div>
  <small>合计仅含失业金与按月求职补贴，缺少金额或资格时不合计。</small><div>${citation}</div>`;
  } catch (e) {
    out.textContent = (e as Error).message;
  }
}

function compare() {
  main.innerHTML =
    intro("城市对比", "选择 2—5 个地区，按同一缴费时间比较首次申领。") +
    `<section><div id="selectors"></div><button class="quiet" id="plus">＋ 添加城市</button> <label>累计缴费（月） <input type="number" min="12" max="720" id="duration" value="${quick}"/></label><details id="seekCompare"><summary>按申请日比较求职补贴</summary>${seekInputs(true)}<small>历史测算按首次按月申领。累计月份相同，未核实的月标准不参与合计。</small></details><div id="comparison" class="scroll"></div></section>`;
  function draw() {
    const count = numeric("duration");
    if (
      !Number.isInteger(count) ||
      count < 12 ||
      count > 720 ||
      new Set(selected).size !== selected.length
    ) {
      get("comparison").textContent =
        count >= 0 && count < 12
          ? "缴费不满一年，通常不符合首次申领条件。"
          : "请选不同城市并输入12—720间的整数月数";
      return;
    }
    setMonths(count);
    let q;
    try {
      q = readSeek(selected);
      schedule(selected[0], rule(selected[0]), count, q);
    } catch (e) {
      get("comparison").textContent = (e as Error).message;
      return;
    }
    const values = selected.map((n) => {
      const r = rule(n),
        v = benefit(r, count, q.applied),
        cash = schedule(n, r, count, q),
        h = health[n];
      return [
        `<a href="${jump(n)}">${n} ↗</a>${zonePicker(n, count)}`,
        money(cash.rows.length ? cash.rows[0].insurance : v.rate),
        cash.policy.note,
        oneTimeStatus(n, q.applied) + links(lookup(n).oneTimeStop?.refs || ""),
        v.duration ? v.duration + "个月" : termHint(r, count),
        (q.applied === snapshot && capText(r, count)) || money(cash.insurance),
        cash.policy.state,
        cash.months == null ? "待核实" : cash.months + "个月",
        money(cash.extra),
        money(cash.rows[0]?.cash),
        money(cash.cash),
        links(cash.policy.refs),
        localSeekDetails(n),
        h?.pay,
        h?.out,
        h?.hospital,
        h?.res,
      ];
    });
    get("comparison").innerHTML =
      "<table>" +
      [
        "城市",
        "首月失业金",
        "按月求职补贴",
        "失业基金一次性求职补贴（申请日口径）",
        "领取期限",
        "失业金合计",
        "同领资格及状态",
        "补贴期限",
        "补贴合计",
        "首月现金合计",
        "全期现金合计",
        "求职补贴依据",
        "地方专项与历史核查（资料快照，不计入合计）",
        "医保缴费",
        "在职门诊",
        "在职住院",
        "居民医保",
      ]
        .map(
          (t, i) =>
            `<tr><th>${t}</th>${values.map((v) => `<td>${v[i] || "待核实"}</td>`).join("")}</tr>`,
        )
        .join("") +
      "</table>";
    bindZones(draw);
  }
  function setup() {
    get("selectors").innerHTML = selected
      .map(
        (n, i) =>
          `<span>${picker("sel" + i, n)}<button class="quiet" aria-label="移除${n}" ${selected.length <= 2 ? "disabled" : ""}>×</button></span>`,
      )
      .join("");
    get("selectors")
      .querySelectorAll("button")
      .forEach((b, i) => {
        b.onclick = () => {
          selected.splice(i, 1);
          setup();
        };
        get("sel" + i).onchange = () => {
          selected[i] = value("sel" + i);
          draw();
        };
      });
    get("plus").hidden = selected.length >= 5;
    draw();
  }
  get("plus").onclick = () => {
    selected.push(cities.find((c) => !selected.includes(c.name))!.name);
    setup();
  };
  get("seekCompare").oninput = draw;
  get("duration").oninput = draw;
  setup();
}
function job() {
  main.innerHTML =
    intro(
      "失业金测算",
      "仅填已缴失业保险的月份，含起止月。可分段录入，重叠月份不能重复计算。",
    ) +
    `<section><h2>参保经历</h2><form id="work"><div id="jobs"></div><button type="button" class="quiet" id="new">＋ 添加经历</button><h2>申领条件</h2><div class="fields"><label>户籍地${picker("hukou", focus)}</label>
 <label>最后离职原因<select id="reason">${options(["单位裁员", "单位提出协商解除", "合同到期终止", "个人原因主动辞职", "依法因单位违法解除", "其他情况"])}</select></label>
 <label>曾经核定失业金<select id="previous"><option>未核定过</option><option>曾核定或有未领完待遇</option></select></label></div>
 <details><summary>可选 · 接续医保、养老、工伤和公积金</summary><div class="fields"><label>灵活就业养老月基数（元）<input id="base" type="number" min="1" max="999999" step=".01"></label><label>距法定退休年龄不足1年<select id="near">${options(["待确认", "是", "否"])}</select></label><label>制度切换前连续参保满2年<select id="continuous">${options(["待确认", "是", "否"])}</select></label><label>医保中断月数<input type="number" min="0" id="gapMonths"></label><label>离职前发生工伤<select id="injury">${options(["待确认", "是", "否"])}</select></label><label>公积金缴存地${picker("fund", focus)}</label><label>封存日<input type="date" id="sealed" max="${snapshot}"></label><label>离职后已在异地续缴<select id="continued">${options(["待确认", "是", "否"])}</select></label><label>连续失业起始月<input id="unemployed" type="month" max="${snapshot.slice(0, 7)}"></label><label>年龄（周岁）<input id="age" type="number" min="16" max="120"></label><label>公积金适用性别<select id="sex">${options(["待确认", "男", "女"])}</select></label></div></details><p>按失业登记、有求职要求、缴费均能归集且持续失业估算。未来月份采用当前快照。</p><button>计算待遇</button></form></section><div id="result" aria-live="polite"></div>`;
  let index = 0;
  function add() {
    const id = ++index,
      div = document.createElement("div");
    div.className = "period";
    div.innerHTML = `<label>参保地${picker("place" + id, focus)}</label><label>起始月<input type="month" required /></label><label>结束月<input type="month" required /></label><button class="quiet" type="button">删除</button>`;

    div.querySelector("button")!.onclick = () => {
      if (get("jobs").children.length > 1) div.remove();
      get("result").replaceChildren();
    };
    get("jobs").append(div);
    get("result").replaceChildren();
  }
  add();
  get("new").onclick = add;
  get("work").oninput = () => get("result").replaceChildren();
  get("work").onsubmit = (e) => {
    e.preventDefault();
    const result = get("result");
    try {
      const jobs = Array.from(get("jobs").children).map((el) => ({
        city: el.querySelector("select")!.value,
        start: el.querySelectorAll("input")[0].value,
        end: el.querySelectorAll("input")[1].value,
      }));
      const { count, last } = periods(jobs);
      const reason = value("reason");
      const stop =
        eligibility(
          reason === "个人原因主动辞职",
          value("previous") !== "未核定过",
          count,
        ) ||
        (reason === "其他情况" ? "请核实是否属于非本人意愿中断就业。" : "");
      const places = [...new Set([last, value("hukou")])];
      result.innerHTML =
        '<div id="report"><h2>共缴费 ' +
        count +
        " 个月</h2>" +
        (places.length > 1 ? "<p>领取地二选一，不能重复领取。</p>" : "") +
        "<label>按领取地查看 " +
        picker("payCity", last, places) +
        '</label><div id="benefits"></div></div>' +
        actions();
      const show = () => {
        const n = value("payCity");
        get("benefits").innerHTML =
          "<h3>" +
          n +
          " · " +
          (n === last ? "最后参保地" : "户籍地") +
          "</h3><p>按 " +
          snapshot +
          " 标准估算。" +
          (jobs.some((j) => j.city !== n)
            ? "先核对未使用的缴费记录，跨省向转入地申请失业保险关系转移。"
            : "") +
          "</p>" +
          (stop ? "" : zonePicker(n, count, true)) +
          topics(n, true, count, stop) +
          seekPanel(n, stop);
        updateSeek(n, count);
        bindZones(show);
      };
      input("payCity").onchange = show;
      show();
      bindActions();
      result.scrollIntoView();
    } catch (err) {
      result.textContent = (err as Error).message;
    }
  };
}
function care() {
  const names = Object.keys(health);
  main.innerHTML =
    intro(
      "医保测算",
      "2026 年普通门诊 · 估算本次基本医保支付，暂未纳入住院、门特、大病二次支付和商业保险。",
    ) +
    `<section><form id="medical"><div class="fields"><label>参保地${picker("where", health[focus] ? focus : "广州", names)}</label><label>参保类型<select id="plan"></select></label><label>定点医疗机构<select id="level"></select></label><label>就医情况<select id="away">${options(["本地按规定选点", "异地已备案", "异地未备案"])}</select></label>
 ${[
   ["total", "医疗总费用", 1000],
   ["eligible", "可进入统筹计算的费用", 800],
   ["paid", "年度此类门诊已报销", 0],
   ["deducted", "起付线已累计金额", 0],
   ["sub", "其中二级以上及专科已报", 0],
   ["account", "本次先用当年账户金额", 0],
   ["used", "此前计入统筹限额的费用", 0],
 ]
   .map(
     ([id, title, v]) =>
       `<label>${title}（元）<input type="number" required min="0" step=".01" id="${id}" value="${v}"/></label>`,
   )
   .join(
     "",
   )}</div><p id="terms"></p><p>请输入剔除目录外和先行自付后的合规金额。限普通成人常规项目，不含特殊药品、特殊检查、基本药物加成及其他优惠。上海职工应先用完当年账户再计算自负段。</p><button>计算报销</button></form><div id="answer" aria-live="polite"></div><p id="proof"></p></section>`;
  const plan = () =>
    health[value("where")].plans[
      (get("plan") as HTMLSelectElement).selectedIndex
    ];
  function update() {
    const p = plan(),
      n = value("where");
    get("level").innerHTML = options(p[1]);
    for (const id of ["sub", "deducted", "account", "used", "paid"]) {
      const active =
        id === "deducted"
          ? !!p[3]
          : id === "sub"
            ? p[0] === "在职一档"
            : id === "paid"
              ? n !== "上海"
              : n === "上海" && p[0] === "在职职工";
      input(id).disabled = !active;
      input(id).parentElement!.hidden = !active;
      input(id).value = "0";
    }
    get("terms").textContent =
      "起付 / 自负段 " +
      p[3] +
      " 元 · " +
      p[1].map((t, i) => t + " " + p[2][i] + "%").join(" / ") +
      (p[4] ? " · 限额 " + money(p[4]) : "") +
      (p[0] === "在职一档" ? "，其中二级以上及专科限5311.71元" : "");
    get("proof").innerHTML = links(health[n].refs);
    get("answer").replaceChildren();
  }
  function reset() {
    get("plan").innerHTML = options(
      health[value("where")].plans.map((p) => p[0]),
    );
    update();
  }
  get("where").onchange = reset;
  get("plan").onchange = update;
  reset();
  get("medical").oninput = () => get("answer").replaceChildren();
  get("medical").onsubmit = (e) => {
    e.preventDefault();
    try {
      const v = claim(
        value("where"),
        plan(),
        (get("level") as HTMLSelectElement).selectedIndex,
        numeric("total"),
        numeric("eligible"),
        numeric("paid"),
        numeric("deducted"),
        numeric("sub"),
        numeric("account"),
        numeric("used"),
        value("away") !== "本地按规定选点",
      );
      get("answer").innerHTML =
        `<article><h2>医保预计支付 ${money(v.fund)}</h2>个人承担 ${money(v.personal)}（含个人账户支付）</article>`;
    } catch (err) {
      get("answer").textContent = (err as Error).message;
    }
  };
}
function bridge(n: string) {
  const h = health[n];
  return (
    "<h3>" +
    n +
    " · 停保后怎样接医保</h3>" +
    rows({
      领金期职工医保:
        "基金缴基本医保费，个人免缴。请查核定首末月及实际到账记录。" +
        (h?.out || "门诊待核实") +
        (h?.hospital || "住院待核实"),
      灵活就业职工医保:
        (n === "广州"
          ? "2026年末前按基数8%，按6234元基数举例为498.72元/月。"
          : "个人缴费标准待核实。") +
        "核对当地职工待遇档次及缴费年限，不能直接套用单位费率。" +
        (h?.retire || "退休年限待核实。"),
      居民医保:
        (h?.res || "年度标准待核。") +
        "请确认集中参保期及待遇起日，转职工医保时另核年限。",
      生育: h?.birth || "领金期间按规定核定生育医疗和津贴。",
    }) +
    links(
      "law zg0 nf1 a15 publicMed " +
        (h?.refs || "") +
        (n === "广州" ? " ry6" : ""),
    ) +
    '<p><a href="#care">按医院等级估算门诊报销 →</a></p>'
  );
}
import cards from "../data/rights.json";
import {
  eligibility,
  gap,
  current,
  readable,
  fundTiming,
  monthlyPension,
} from "./exit";
const active = (c: (typeof cards)[number]) => current(c, snapshot);
function topics(n: string, personal = false, count = 0, stop = "") {
  const r = rule(n),
    h = health[n],
    gd = byName.get(n)!.province === "广东省";
  const applies = (city: string, c: (typeof cards)[number]) =>
    c.area === "全国" || matchesArea(byName.get(city)!, c.area);
  const district = byName.get(n)!;
  const localCards = cards.filter((c) => applies(n, c));
  const isGz = n === "广州";
  const origin = personal ? value("hukou") : "";
  const fund = personal ? value("fund") : n;
  const base = personal ? numeric("base") : NaN;
  const p = localCards.find((c) => c.title === "灵活就业养老缴费" && active(c));
  const rate = p && (origin === n ? p.localRate : p.rate);
  const monthly =
    p && rate && p.min && p.max
      ? monthlyPension(base, rate, p.min, p.max, p.confirmedBases)
      : null;
  const pension = !p
    ? "个人缴费标准待核实。"
    : monthly !== null
      ? "按所填基数 × " + rate + "%，个人约 " + money(monthly) + "/月。"
      : (base > 0
          ? p.min && p.max
            ? p.confirmedBases
              ? "该基数不在已核实档位中，未计算。"
              : "基数超出范围，未计算。"
            : "请按当地缴费档次核定，暂不估算个人金额。"
          : "") + p.amount;
  const b = benefit(
    r,
    count,
    snapshot,
    personal && !stop ? approvals.get(approvalKey(n, count)) : undefined,
  );
  const duration = personal && !stop && b.duration ? b.duration + "个月" : "";
  const rateText =
    r?.formula && !r.average && !stop
      ? "请补充失业前12个月平均缴费基数，月金额暂不计算。"
      : stop
        ? "未计算"
        : b.rate
          ? "首月 " +
            money(b.rate) +
            (b.duration
              ? (r?.termCaps ? "，按所填核定期 " : "，可领 ") +
                b.duration +
                " 个月，合计 " +
                money(b.total)
              : "，" + termHint(r, count) + "。" + capText(r, count))
          : "当地金额待核实" +
            (b.duration ? "，" + "可领 " + b.duration + " 个月" : "");
  const birth = localCards.find(
    (c) => c.area !== "全国" && c.topic === "生育保险" && active(c),
  );
  const injuries = localCards.filter(
    (c) => c.area !== "全国" && c.topic === "工伤保险" && active(c),
  );
  const jobInjury =
    injuries.find((c) => c.title.includes("离职补助")) ?? injuries[0];
  const funds = cards.filter(
    (c) => applies(fund, c) && c.topic === "住房公积金",
  );
  const localFunds = funds.filter(
    (c) => c.area !== "全国" && readable(c, snapshot),
  );
  const conflict = funds.find(
    (c) =>
      c.area === fund && c.title === "离职提取条件" && c.status === "政策冲突",
  );
  const fundGuide =
    conflict ??
    (fund === "广州"
      ? undefined
      : (localFunds.find(
          (c) => c.area === fund && c.title === "离职提取条件",
        ) ??
        localFunds.find((c) => c.area === fund) ??
        localFunds[0]));
  const fundNational = funds.find((c) => c.area === "全国" && active(c));
  const canEstimate =
    !conflict &&
    fundGuide?.status !== "部分核实" &&
    funds.some((c) => c.area === fund && active(c));
  const timing =
    personal && canEstimate
      ? fundTiming(
          fund,
          origin,
          fund === "广州" &&
            !funds.some((c) => c.title === "异地户口离职提取" && active(c))
            ? ""
            : value("sealed"),
          funds.some((c) => c.title === "公积金失业提取" && active(c))
            ? value("unemployed")
            : "",
          numeric("age"),
          value("sex"),
          value("continued"),
        )
      : "";
  const injury = personal ? value("injury") : "";
  const extra =
    personal && value("gapMonths")
      ? gap(value("continuous"), numeric("gapMonths"))
      : "";
  const near = personal && value("near") === "是";
  const draw = (
    title: string,
    what: string,
    amount: string,
    criteria: string,
    apply: string,
    refs: string,
    more = "",
  ) => {
    const details = (
      title === "住房公积金"
        ? funds
        : localCards.filter((c) => c.topic === title)
    ).sort((a, b) => Number(a.area === "全国") - Number(b.area === "全国"));
    const proof = [
      refs,
      ...details
        .filter((c) => readable(c, snapshot) || c === conflict)
        .map((c) => c.refs),
    ].join(" ");
    return `<details class="benefit" ${personal ? "open" : ""}><summary><strong>${title}</strong><span>${what}</span></summary>${rows({ 金额及期限: amount, 申请条件: criteria, 办理方式: apply })}<details><summary>官方依据与细则</summary>${links(proof)}${citations(proof)}${more}${details.map((c) => `<details><summary>${c.title} · ${c.status === "已失效" || (c.end && c.end < snapshot) ? "历史政策" : c.status}</summary><p>${c.who}。${c.amount}</p><p>${c.duration} · ${c.deadline}。${c.apply} ${c.processing || ""}</p><small>${c.area} · ${c.article} ${c.start || ""} ${c.end ? "至 " + c.end : ""} · 核实 ${c.verified || "待核实"}</small><div>${links(c.refs)}</div></details>`).join("")}</details></details>`;
  };
  return (
    '<div class="six">' +
    draw(
      "失业保险",
      stop ? "本次未估算失业金。" : "按月领取现金，重新就业须停领。",
      (zones.get(n) && !stop ? zones.get(n) + " · " : "") + rateText,
      stop || "首次申领一般需缴满1年、非本人意愿失业，已登记且有求职要求。",
      r?.claimGuide ??
        (isGz
          ? "<a href='https://si.12333.gov.cn/' target='_blank' rel='noopener'>国家社保平台 ↗</a> 或粤省事 → 社保就业 → 失业 → 失业保障。按月核对资格，审批通过次月15日前发放，节假日顺延。"
          : "停保后尽快通过电子社保卡或<a href='https://si.12333.gov.cn/' target='_blank' rel='noopener'>国家社保平台 ↗</a>申领。核对收款账户。"),
      (r?.refs || "law") + " rx5 move",
      "<p>不得仅因超过60日拒发。" +
        (r?.note || "地方标准待核实。") +
        '</p><a href="' +
        "#detail/" +
        byName.get(n)!.id +
        '">查询历史版本</a>',
    ) +
    draw(
      "医疗保险",
      "领金期间参加职工医保。",
      duration
        ? "失业保险基金代缴约 " + duration + "，个人免缴基本医保费。"
        : "领金期间基金代缴，个人免缴。停领后另办参保。",
      "核对单位停缴月、基金首末代缴月和待遇状态。",
      "<a href='https://fuwu.nhsa.gov.cn/' target='_blank' rel='noopener'>国家医保服务平台 ↗</a>。停领前接续单位、灵活就业或居民医保。" +
        (localBridge(n)?.note || "当地续保及等待期待核。") +
        extra,
      "law jobMedical publicMed nf1 zg0 " +
        (localBridge(n)?.refs || "") +
        " " +
        (h?.refs || "") +
        (isGz ? " ry6" : ""),
      (district.pool
        ? "<p>普通地方职工医保统筹区参考 · " +
          district.pool +
          "。省直、行业及单列单位请核对参保记录。此映射不用于计算报销比例。</p>" +
          links(district.poolRefs!)
        : "") + bridge(n),
    ) +
    draw(
      "养老保险",
      "断缴前年限保留，续缴后累计。",
      pension,
      "距法定退休年龄不足1年的领金人员，符合条件可申请最低档缴费支持。",
      (near ? "优先核查大龄领金支持。" : "") +
        "个人续缴向参保地办理。大龄补贴向领金地申请。",
      "law rp9 carry",
    ) +
    draw(
      "生育保险",
      "符合条件可享生育医疗和津贴。",
      gd
        ? "基金缴生育保险费次月起享受，停缴次月起停止。"
        : birth?.amount || "当地金额和待遇起止月待核实。",
      "核对生育时的领金和参保状态。",
      birth?.apply || "持生育、就诊凭证向参保地医保机构申请。",
      "a15 publicMed",
    ) +
    draw(
      "工伤保险",
      injury === "否"
        ? "未报告工伤，无需按事故申请。"
        : "离职前发生工伤，先查认定进度。" + (jobInjury?.title || ""),
      "单位一般30日内申请，单位未申请，个人等一般1年内申请。" +
        (jobInjury?.amount || ""),
      "从事故伤害发生或职业病诊断、鉴定之日起算。" +
        (jobInjury ? jobInjury.who + "。" : ""),
      "向统筹地区社保行政部门交申请表、劳动关系证明及诊断证明。" +
        (jobInjury?.apply || ""),
      "rx8",
    ) +
    draw(
      "住房公积金",
      fund +
        (conflict
          ? " · 离职提取口径有差异，需中心确认。"
          : fundGuide?.status === "部分核实"
            ? " · 离职提取条件部分核实，请向缴存中心确认。"
            : " · 可核查提取或转移，本人余额不计补贴。"),
      (timing ? timing + " " + (fundGuide?.amount || "") : "") ||
        fundGuide?.amount ||
        (["广州", "北京", "上海"].includes(fund)
          ? "非本市户籍离职未异地续缴，可核查封存满半年提取。"
          : fund === "深圳"
            ? "封存期间可按规定提取，新贷款需正常缴存。"
            : (fundNational?.amount || "") + "当地提取时间与额度待核实。"),
      fund === "广州"
        ? "另有失业提取，男满45岁、女满40岁且连续失业满12个月。"
        : fundGuide?.who || "先查封存状态、户籍、异地续缴及贷款条件。",
      fund === "广州"
        ? "广州公积金微信 → 新增提取 → 非住房性消费提取。已有贷款请核对扣款。"
        : fundGuide
          ? fundGuide.apply + " " + links(fundGuide.refs)
          : "向缴存中心查提取条件，已有贷款按期还款。",
      "rx19",
    ) +
    "</div>"
  );
}
function actions() {
  return '<div class="buttons"><button id="save" class="quiet">导出清单</button><button id="print" class="quiet">打印 / 存为 PDF</button></div>';
}
function closedReportSections() {
  return Array.from(main.querySelectorAll<HTMLDetailsElement>(
    "#report .benefit:not([open]), #report #seek:not([open]), #report #seek details:not([open])",
  ));
}
let printClosed: HTMLDetailsElement[] = [];
window.addEventListener("beforeprint", () => {
  printClosed = closedReportSections();
  for (const detail of printClosed) detail.open = true;
});
window.addEventListener("afterprint", () => {
  for (const detail of printClosed) detail.open = false;
  printClosed = [];
});
function bindActions() {
  const withDetails = (fn: () => void) => {
    const closed = closedReportSections();
    closed.forEach((d) => (d.open = true));
    try {
      fn();
    } finally {
      closed.forEach((d) => (d.open = false));
    }
  };
  get("print").onclick = () => window.print();
  get("save").onclick = () =>
    withDetails(() => {
      const root = get("report");
      const text = [
        snapshot,
        root.innerText
          .split("\n")
          .filter(
            (line) =>
              !/^(全部展开|全部收起|按实际缴费经历测算|查看计算依据|收起计算依据)$/.test(
                line.trim(),
              ),
          )
          .join("\n"),
        ...new Set(
          Array.from(root.querySelectorAll<HTMLAnchorElement>("a.source")).map(
            (a) => a.textContent + " " + a.href,
          ),
        ),
      ].join("\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob(["\ufeff", text], { type: "text/plain;charset=utf-8" }),
      );
      a.download = "五险一金清单.txt";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
}
import { findCities, normalize, isMetro, provinceNames } from "./locator";
const provinceLink = (code: string) =>
  isMetro(code) ? "#city/" + code + "0000" : "#province/" + code;
const cityChoice = (c: (typeof cities)[number]) =>
  '<a href="' + jump(c.name) + '">' + c.name + "</a>";
import {
  contact,
  inventory,
  labels,
  counts,
  applies as matchesArea,
  policyArea,
  conditionalSummary,
  latestReview,
} from "./coverage";
function pref(key: string, next?: string) {
  try {
    const db = key === "months" ? sessionStorage : localStorage;
    if (next !== undefined) db.setItem("guide." + key, next);
    return db.getItem("guide." + key);
  } catch {
    return null;
  }
}
let quick = Number(pref("months") ?? 60);
if (!Number.isInteger(quick) || quick < 0 || quick > 720) quick = 60;
function setMonths(m: number) {
  quick = m;
  pref("months", String(m));
}
const recent = (pref("recent") || "")
  .split(",")
  .filter((n) => byName.has(n))
  .slice(0, 5);
focus = recent[0] || "广州";
const theme = get("theme") as HTMLDetailsElement;
function markTheme() {
  for (const btn of theme.querySelectorAll("button"))
    btn.setAttribute(
      "aria-pressed",
      String(
        btn.dataset.mode === (document.documentElement.dataset.theme || "auto"),
      ),
    );
}
markTheme();
for (const btn of theme.querySelectorAll("button"))
  btn.onclick = () => {
    const mode = btn.dataset.mode!;
    document.documentElement.dataset.theme = mode;
    pref("theme", mode);
    markTheme();
    theme.open = false;
    theme.querySelector("summary")!.focus();
  };
const menu = get("menu");
function toggleMenu(open: boolean) {
  menu.setAttribute("aria-expanded", String(open));
  get("nav").classList.toggle("show", open);
}
menu.onclick = () => toggleMenu(menu.getAttribute("aria-expanded") !== "true");
document.addEventListener("click", (e) => {
  const node = e.target as Node;
  if (!theme.contains(node)) theme.open = false;
  if (!menu.contains(node)) toggleMenu(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    theme.open = false;
    toggleMenu(false);
  }
});

const dialog = get("chooser") as HTMLDialogElement,
  field = input("place"),
  matches = get("matches");
function choose(code = "") {
  let index = -1;
  const group = (label: string, body: string) =>
    body ? `<h3>${label}</h3><div class="choices">${body}</div>` : "";
  const names = (list: string[]) =>
    list.map((n) => cityChoice(byName.get(n)!)).join("");
  function show() {
    index = -1;
    const q = normalize(field.value);
    const areas = [...provinceNames]
      .sort()
      .map(
        ([id, name]) =>
          `<a href="${provinceLink(id)}">${name.replace(/壮族自治区|回族自治区|维吾尔自治区|自治区|市$|省$/, "")}</a>`,
      )
      .join("");
    matches.innerHTML = q
      ? group("搜索结果", findCities(q).map(cityChoice).join("")) ||
        "<p>没有找到匹配城市，请尝试完整名称。</p>"
      : code
        ? '<button class="text" id="backAll">← 全部省份</button>' +
          group(
            provinceNames.get(code)!,
            cities
              .filter((c) => c.id.startsWith(code))
              .map(cityChoice)
              .join(""),
          )
        : group("最近使用", names(recent)) +
          group(
            "常用城市",
            names(["北京", "上海", "广州", "深圳", "杭州", "成都"]),
          ) +
          group("按省份选择", areas);
    matches.scrollTop = 0;
    if (get("backAll"))
      get("backAll").onclick = () => {
        code = "";
        show();
        field.focus();
      };
  }
  field.value = "";
  show();
  field.oninput = show;
  field.onkeydown = (e) => {
    const list = [...matches.querySelectorAll("a")];
    if (!list.length || e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      list[Math.max(0, index)].click();
      return;
    }
    if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    index =
      e.key === "ArrowDown"
        ? (index + 1) % list.length
        : index <= 0
          ? list.length - 1
          : index - 1;
    list.forEach((a, i) => a.classList.toggle("current", i === index));
    list[index].scrollIntoView({ block: "nearest" });
  };
  matches.onclick = (e) => {
    const a = (e.target as Element).closest("a");
    if (!a) return;
    if (a.hash.startsWith("#province/")) {
      e.preventDefault();
      code = a.hash.split("/")[1];
      field.value = "";
      show();
      return;
    }
    dialog.close();
  };
  if (!dialog.open) dialog.showModal();
  if (matchMedia("(min-width: 761px)").matches) field.focus();
}
get("dismiss").onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dialog.close();
  }
};
dialog.onclose = () => {
  if (location.hash.startsWith("#province/"))
    history.replaceState(null, "", jump(focus));
};
function overview(n: string) {
  if (!location.hash || location.hash === "#home")
    history.replaceState({ home: n }, "", location.href);
  focus = n;
  const c = byName.get(n)!,
    r = rule(n);
  if (recent.includes(n)) recent.splice(recent.indexOf(n), 1);
  recent.unshift(n);
  recent.splice(5);
  pref("recent", recent.join(","));
  main.innerHTML = `<div class="bar location"><button id="switch" aria-label="切换城市">${n} <i></i></button><small>失业金快照 ${snapshot}</small></div>
 <h1>被裁员后，五险一金怎么办？</h1>
 <div class="bar"><label for="slider">累计缴纳失业保险</label><strong id="time"></strong></div>
 <input id="slider" type="range" min="0" max="240" step="1"/>
 <div id="presets">${[1, 3, 5, 10].map((y) => `<button data-y="${y}">${y} 年</button>`).join("")}<button id="custom" aria-expanded="false">自定义</button></div>
 <div id="manual" hidden><label>年 <input type="number" id="years" min="0" max="60" inputmode="numeric"></label><label>月 <input type="number" id="months" min="0" max="11" inputmode="numeric"></label><small id="warn" role="alert"></small></div>
 <div id="report"><div id="zone"></div><div class="summary"><div id="context"></div><div id="numbers" aria-live="polite"></div>
 <div class="bar controls"><a class="btn" href="#job/${c.id}">按实际缴费经历测算</a><button class="text" id="explain" aria-expanded="false">查看计算依据</button></div>
 <div id="basis" hidden><p id="formula"></p>${r?.note || "地方规则待核实。"}<div>${links((r?.refs || "law") + " jobMedical")}</div></div></div>
 ${seekPanel(n)}
 <div class="bar heading"><h2>五险一金权益</h2><button id="all" class="text">全部展开</button></div>
 ${topics(n, false, quick)}</div>
 <div class="buttons"><a href="#detail/${c.id}">历史标准及医保明细</a><a href="#compare" id="add">加入对比</a></div>${actions()}`;
  get("switch").onclick = () => choose();
  get("add").onclick = () => {
    selected = [n, ...selected.filter((x) => x !== n)].slice(0, 5);
  };
  const items = [...main.querySelectorAll<HTMLDetailsElement>(".benefit")];
  const sync = () =>
    (get("all").textContent = items.every((d) => d.open)
      ? "全部收起"
      : "全部展开");
  items.forEach((d) => (d.ontoggle = sync));
  get("all").onclick = () => {
    const open = !items.every((d) => d.open);
    items.forEach((d) => (d.open = open));
    sync();
  };
  get("explain").onclick = () => {
    const hidden = (get("basis").hidden = !get("basis").hidden);
    get("explain").setAttribute("aria-expanded", String(!hidden));
    get("explain").textContent = hidden ? "查看计算依据" : "收起计算依据";
  };
  const slider = input("slider"),
    manual = get("manual");
  function update(m: number, editing = false) {
    setMonths(m);
    const time = Math.floor(m / 12) + " 年 " + (m % 12) + " 个月";
    get("time").textContent = time;
    slider.value = String(Math.min(240, m));
    slider.setAttribute("aria-valuetext", time);
    if (!editing) {
      input("years").value = String(Math.floor(m / 12));
      input("months").value = String(m % 12);
    }
    get("warn").textContent = "";
    for (const btn of main.querySelectorAll<HTMLButtonElement>("[data-y]"))
      btn.setAttribute("aria-pressed", String(+btn.dataset.y! * 12 === m));
    const r = rule(n);
    if (!r?.formula || !get("zone").children.length)
      get("zone").innerHTML = zonePicker(n, m, true);
    bindZones(() => update(m));
    const b = benefit(r, m, snapshot, approvals.get(approvalKey(n, m))),
      short = m < 12;
    const yuan = (v: number | null) =>
      v == null
        ? r?.formula && !r.average
          ? "待填基数"
          : "待核实"
        : "¥" + v.toLocaleString("zh-CN");
    const metric = (label: string, v: string) =>
      `<div>${label}<b class="${v === "待核实" ? "pending" : ""}">${v}</b></div>`;
    get("context").textContent =
      n +
      (zones.get(n) ? " · " + zones.get(n) : "") +
      " · 累计缴费 " +
      time +
      " · 首次申领估算";
    const scenario = b.duration ? "" : capText(r, m);
    get("numbers").innerHTML = short
      ? "<p>缴费不满一年，通常不符合首次申领条件。</p>"
      : `<div class="metrics">${metric("首月失业金", yuan(b.rate))}${metric(r?.termCaps && b.duration ? "所填核定期" : "领取期限", b.duration ? b.duration + " 个月" : termHint(r, m))}${metric("失业金合计", yuan(b.total))}</div>${scenario ? `<p>${scenario}</p>` : ""}<p>领金期间由失业保险基金代缴职工医保${b.duration ? " " + b.duration + " 个月" : ""}。</p>`;
    get("formula").textContent =
      "按非本人意愿失业、已办理失业登记且有求职要求估算。跨省或曾申领请用完整测算。" +
      (r?.formula && r.average
        ? money(r.average) +
          " × " +
          r.formula.percent[Math.min(2, Math.floor(m / 120))] +
          "%，按上下限调整后计算。"
        : "") +
      (b.total && b.duration
        ? money(b.rate) +
          " × " +
          Math.min(12, b.duration) +
          (b.duration > 12
            ? " + " + money(r?.later ?? b.rate) + " × " + (b.duration - 12)
            : "") +
          " = " +
          money(b.total)
        : "");
    updateSeek(n, m);
    const info = quickInfo(b, m, r);
    if (r?.formula && !r.average && m >= 12) {
      info[0][0] =
        "请填写平均缴费基数，" +
        (b.duration ? `可领 ${b.duration} 个月` : "期限待核实");
      info[0][1] = info[0][0];
    }
    for (const [i, row] of info.entries()) {
      items[i].querySelector("summary span")!.textContent = row[0];
      items[i].querySelector(".row span")!.textContent = row[1];
    }
  }
  slider.oninput = () => update(+slider.value);
  for (const btn of main.querySelectorAll<HTMLButtonElement>("[data-y]"))
    btn.onclick = () => update(+btn.dataset.y! * 12);
  function custom(open: boolean) {
    manual.hidden = !open;
    get("custom").setAttribute("aria-expanded", String(open));
    if (open) input("years").focus();
    else update(quick);
  }
  get("custom").onclick = () => custom(manual.hidden);
  manual.oninput = () => {
    const y = numeric("years"),
      z = numeric("months"),
      m = y * 12 + z;
    if (
      !Number.isInteger(y) ||
      !Number.isInteger(z) ||
      y < 0 ||
      z < 0 ||
      z > 11 ||
      m > 720
    ) {
      get("warn").textContent = "请输入 0–60 年、0–11 个月，合计不超过 60 年。";
      return;
    }
    update(m, true);
  };
  update(quick);
  bindActions();
}
function quickInfo(
  b: ReturnType<typeof benefit>,
  m: number,
  r: Rule | undefined,
) {
  if (m < 12)
    return [
      ["缴费不满一年", "通常不符合首次申领条件。"],
      ["请核对停保时间并办理续保", "未按领金资格估算代缴。"],
    ];
  const period = b.duration
    ? (r?.termCaps ? "按所填核定期 " : "可领 ") + b.duration + " 个月"
    : termHint(r, m);
  const cash = "首月 " + money(b.rate) + "，" + period;
  return [
    [
      cash,
      cash +
        "，合计 " +
        money(b.total) +
        (b.duration ? "" : "。" + capText(r, m)),
    ],
    [
      "领金期间由基金代缴" + (b.duration ? " " + b.duration + " 个月" : ""),
      "个人免缴，代缴" +
        (b.duration ? b.duration + " 个月" : "期限待核实") +
        "。停领后另办参保。",
    ],
  ];
}
function stats() {
  main.innerHTML = `<h1>政策覆盖</h1><p>内地 31 个省级地区 · 失业金快照 ${snapshot} · 最近补录核实 ${latestReview}</p>
<div class="fields"><label>省份<select id="area">${options(["全国", ...provinceNames.values()])}</select></label><label>地区<select id="district"></select></label></div>
<div id="totals"></div><p class="hint">${conditionalSummary()}</p>
<div class="buttons"><a href="./sources.csv" download>出处 CSV</a><a href="./history.csv" download>历史 CSV</a><a href="./coverage.csv" download>明细 CSV</a><a href="./gaps.csv" download>下载全国缺口 CSV</a><a href="#guide">全国通用规则</a><a href="https://github.com/qryctx/china-social-insurance/commits/main/data/">政策变更记录 ↗</a></div>`;
  function group() {
    const citiesHere = cities.filter(
      (c) => value("area") === "全国" || c.province === value("area"),
    );
    get("district").innerHTML = options([
      "全部地区",
      ...citiesHere.map((c) => c.name),
    ]);
    function draw() {
      const selected = citiesHere.filter(
        (c) => value("district") === "全部地区" || c.name === value("district"),
      );
      const data = selected.map(inventory);
      const city = selected.length === 1 ? selected[0] : null;
      get("totals").innerHTML =
        (city
          ? `<a href="${jump(city.name)}">查看${city.name}权益与依据 →</a>`
          : "") +
        rows(
          Object.fromEntries(
            counts(data).map((n, i) => [
              labels[i],
              city
                ? data[0][i].area ||
                  "待核实 · " + data[0][i].reason + " · 咨询" + contact[i]
                : `${n} / ${data.length}　${((100 * n) / data.length).toFixed(1)}%`,
            ]),
          ),
        );
      get("totals").innerHTML +=
        "<h2>失业金与按月求职补贴</h2>" +
        rows(
          Object.fromEntries(
            Object.entries(seekCounts(selected.map((c) => c.name))).map(
              ([k, v]) => [k, String(v) + " 地"],
            ),
          ),
        ) +
        "<p>按快照日新申请统计。历史取消仅指已核实的旧制。特殊人群一次性补贴另列。</p>" +
        `<p>另计：原失业基金一次性求职补贴停止执行 ${selected.filter((c) => lookup(c.name).oneTimeStop).length} 地。</p>` +
        `<p>有地方专项记录（含已结束申报）${selected.filter(c => {
          const { special, closed } = lookup(c.name);
          return [...special, ...closed].some(p => p.area !== "全国");
        }).length} 地。含区县限定项目，不代表全市可领或可与失业金同领。</p>` +
        (city ? seekStatus(city.name).note : "") +
        ' <a href="./supplements.csv" download>全国求职补贴对照 CSV</a> · <a href="./seek-review.csv" download>逐地核查记录 CSV</a> · <a href="./seek-projects.csv" download>专项条件与出处 CSV</a>';
      const records = selected.map(detail);
      get("totals").innerHTML +=
        `<details><summary>地方政策明细</summary><p>按地区计。部分核实包括参考映射和条文关键词线索，不能据此计算。待核实也包含未采用该计发方式的地区。历史版本单列。</p><div style="overflow:auto"><table><thead><tr><th>项目</th>${statuses.map((s) => `<th>${s}</th>`).join("")}</tr></thead><tbody>${Object.keys(
          records[0],
        )
          .map(
            (k) =>
              `<tr><th>${k}</th>${statuses.map((s) => `<td>${records.filter((x) => x[k as keyof typeof x] === s).length}</td>`).join("")}</tr>`,
          )
          .join("")}</tbody></table></div></details>`;
    }
    input("district").onchange = draw;
    draw();
  }
  input("area").onchange = group;
  group();
}
function render() {
  if (dialog.open) dialog.close();
  toggleMenu(false);
  if (
    [
      "rights",
      "comp",
      "timeline",
      "bridge",
      "evidence",
      "arbitration",
    ].includes(location.hash.slice(1).split("/")[0])
  )
    history.replaceState(null, "", "#home");
  const [page, id] = location.hash.slice(1).split("/");
  const item = cities.find((c) => c.id === id);
  if (item) focus = item.name;
  document.title =
    item && page === "city"
      ? item.name + "五险一金 · 裁员后指南"
      : "被裁员后，五险一金怎么办？";
  get("nav").innerHTML = Object.entries(nav)
    .map(
      ([k, t]) =>
        `<a class="${(page === "city" ? "home" : page || "home") === k ? "active" : ""}" href="#${k}${k === "job" && item ? "/" + item.id : ""}">${t}</a>`,
    )
    .join("");
  if (page === "city" && item) overview(item.name);
  else if (page === "detail" && item) city(item.name);
  else if (page === "province" && provinceNames.has(id)) {
    overview(recent[0] || "广州");
    choose(id);
  } else if (page === "coverage") stats();
  else if (page === "cities") directory();
  else if (page === "job") {
    job();
  } else if (page === "compare") compare();
  else if (page === "guide") guide();
  else if (page === "care") care();
  else
    overview(
      byName.has(history.state?.home)
        ? history.state.home
        : recent[0] || "广州",
    );
  if (!get("switch")) {
    const change = document.createElement("button");
    change.className = "text";
    change.textContent = "切换城市";
    change.onclick = () => choose();
    get("nav").prepend(change);
  }
  window.scrollTo(0, 0);
}
window.onhashchange = render;
render();
