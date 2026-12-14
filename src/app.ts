import cities from "../data/regions/index.json";
import policies from "../data/unemployment/index.json";
import provinces from "../data/unemployment/provinces.json";
import medical from "../data/medical/index.json";
import sources from "../data/sources/index.json";
import common from "../data/sources/national.json";
import {
  benefit,
  months,
  periods,
  supplement,
  claim,
  snapshot,
  type Rule,
  type Medical,
} from "./rules";
const byName = new Map(cities.map((c) => [c.name, c]));
const local = policies as unknown as Record<string, Rule>;
const provincial = provinces as Record<string, Rule>;
const health = medical as unknown as Record<string, Medical>;
const get = (id: string) => document.getElementById(id)!;
const input = (id: string) => get(id) as HTMLInputElement;
const value = (id: string) => input(id).value;
const numeric = (id: string) => (value(id) === "" ? NaN : Number(value(id)));
const main = get("main");
const nav: Record<string, string> = {
  home: "城市查询",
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
const rule = (name: string) =>
  local[name] || provincial[byName.get(name)!.province];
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
function links(ids: string) {
  return [...new Set(ids.trim().split(/ +/).filter(Boolean))]
    .map((k) => {
      const [title, url] = (sources as Record<string, string[]>)[k];
      return `<a class="source" target="_blank" rel="noopener noreferrer" href="${url}">${title} ↗</a>`;
    })
    .join(" ");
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
function home() {
  main.innerHTML = `<div class="hero"><div class="art" aria-hidden="true"><em></em>${[22, 32, 48, 34, 68, 42, 28, 60, 81, 45, 25, 57, 35].map((h, i) => `<i style="height:${h}%;--i:${i}"></i>`).join("")}</div>
 <small>全国 31 个省级地区　 /　 ${cities.length} 个查询地区</small>
 <h1>查查你的城市保障</h1><p>查失业金能领多少，算看病能报多少。</p>
 <form id="search"><span>⌕</span><input id="query" aria-label="搜索城市" placeholder="输入城市、省份或拼音" autocomplete="off"/><button>查询</button></form>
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
    const data = cities
      .filter(
        (c) =>
          (c.name + c.province + " " + c.search).includes(term) &&
          ({
            首批四城: c.batch === 1,
            "36 座重点城市": c.batch <= 2,
            部分核实: !!rule(c.name),
            待核实: !rule(c.name),
          }[filter] ??
            true),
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
  main.innerHTML = `<a href="#home">‹ 城市一览</a><div class="bar"><h1>${n}</h1><a class="btn" id="add" href="#compare">加入对比</a></div>
 <p class="muted">${c.province}　·　医保统筹区 ${c.pool || "待核实"}　·　${r ? "部分核实" : "地方政策待核实"}</p>
 <section><div class="bar"><h2>失业保险</h2><label>待遇日期 <input type="date" id="date" max="${snapshot}" value="${snapshot}"/></label></div>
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
      按月求职补贴: supplement(n, d, r?.region),
      所选月标准版本起点: v.rate
        ? (r?.history?.find(([a, b]) => a <= d && d <= b)?.[0] ??
          r?.start ??
          "待核实")
        : "待核实",
      月标准核实状态: v.rate ? "已核实 · " + snapshot : "待核实",
    });
  }
  get("date").onchange = history;
  history();
}
function compare() {
  main.innerHTML =
    intro("城市对比", "选择 2—5 个地区，按同一缴费时间比较首次申领。") +
    `<section><div id="selectors"></div><button class="quiet" id="plus">＋ 添加城市</button> <label>累计缴费（月） <input type="number" min="12" max="720" id="duration" value="60"/></label><div id="comparison" class="scroll"></div></section>`;
  function draw() {
    const count = numeric("duration");
    if (
      !Number.isInteger(count) ||
      count < 12 ||
      count > 720 ||
      new Set(selected).size !== selected.length
    ) {
      get("comparison").textContent = "请选不同城市并输入12—720间的整数月数";
      return;
    }
    const values = selected.map((n) => {
      const r = rule(n),
        v = benefit(r, count),
        h = health[n];
      return [
        `<a href="${jump(n)}">${n} ↗</a>`,
        money(v.rate),
        supplement(n, snapshot, r?.region),
        v.duration ? v.duration + "个月" : "待核实",
        money(v.total),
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
        "求职补贴",
        "领取期限",
        "失业金合计",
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
  get("duration").oninput = draw;
  setup();
}
function job() {
  main.innerHTML =
    intro(
      "失业金测算",
      "仅填已缴失业保险的月份，含起止月。可分段录入，重叠月份不能重复计算。",
    ) +
    `<section><h2>参保经历</h2><form id="work"><div id="jobs"></div><button type="button" class="quiet" id="new">＋ 添加经历</button><div class="fields"><label>户籍地${picker("hukou", focus)}</label>
 <label>最后离职原因<select id="reason">${options(["单位裁员", "单位提出协商解除", "合同到期终止", "个人原因主动辞职", "依法因单位违法解除", "其他情况"])}</select></label>
 <label>曾经核定失业金<select id="previous"><option>未核定过</option><option>曾核定或有未领完待遇</option></select></label></div>
 <p>按失业登记、有求职要求、缴费均能归集且持续失业估算。未来月份采用当前快照。</p><button>计算待遇</button></form><div id="result" aria-live="polite"></div></section><section>${general()}</section>`;
  let index = 0;
  function add() {
    const id = ++index,
      div = document.createElement("div");
    div.className = "period";
    div.innerHTML = `<label>参保地${picker("place" + id, focus)}</label><label>起始月<input type="month" required value="2021-01"/></label><label>结束月<input type="month" required value="2025-12"/></label><button class="quiet" type="button">删除</button>`;
    if (id > 1) div.querySelectorAll("input").forEach((el) => (el.value = ""));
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
        reason === "个人原因主动辞职"
          ? "个人原因自愿离职通常不符合本次领取条件。"
          : value("previous") !== "未核定过"
            ? "需经办机构核实已使用期限、保留年限和剩余月数，暂不重复估算。"
            : count < 12
              ? "首次申领累计缴费不足一年。"
              : reason === "其他情况"
                ? "请核实是否属于非本人意愿中断就业。"
                : "";
      result.innerHTML =
        `<h2>共缴费 ${count} 个月</h2>` +
        (stop ||
          [...new Set([last, value("hukou")])]
            .map((n) => {
              const v = benefit(rule(n), count);
              return `<article><h3><a href="${jump(n)}">${n} · ${last === n ? "最后参保地" : "户籍地"} ↗</a></h3><strong>预计合计 ${money(v.total)}</strong><p>首月 ${money(v.rate)}　·　可领及职工医保代缴 ${v.duration ? v.duration + " 个月" : "期限待核实"}</p><p>${jobs.some((j) => j.city !== n) ? "向" + n + "申请归集异地记录，跨省需办理失业保险关系转移接续。" : "确认停保、失业登记及收款账户。"} ${rule(n)?.note || ""}</p></article>`;
            })
            .join("") +
            "<p>候选领取地只能选一处，须符合当地申领资格。未计入补贴和临近退休延领。</p>" +
            links("law move"));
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
function render() {
  const [page, id] = location.hash.slice(1).split("/");
  get("nav").innerHTML = Object.entries(nav)
    .map(
      ([k, t]) =>
        `<a class="${(page === "city" || !page ? "home" : page) === k ? "active" : ""}" href="#${k}">${t}</a>`,
    )
    .join("");
  const item = cities.find((c) => c.id === id);
  if (page === "city" && item) city(item.name);
  else if (page === "job") job();
  else if (page === "compare") compare();
  else if (page === "guide") guide();
  else if (page === "care") care();
  else home();
  window.scrollTo(0, 0);
}
window.onhashchange = render;
render();
