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
  rights: "裁员权益",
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
 <h2>我被裁员了</h2>${toolsMenu}<div class="bar"><h2>城市一览 <small id="count"></small></h2><div><select id="filter" aria-label="核实状态">${options(["全部地区", "部分核实", "待核实", "首批四城", "36 座重点城市"], filter)}</select> <select id="sort" aria-label="排序">${options(["推荐顺序", "月失业金 ↓", "领取期限 ↓", "门诊比例 ↓"], sort)}</select></div></div>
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
      result.innerHTML +=
        "<p>尽快申领。不得仅以超过60日拒发。</p>" + links("rx5");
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
import cards from "../data/rights.json";
import { gap, limit, years, plus, round, eligibility, severance } from "./exit";
const shortcuts = [
  ["rights", "我的裁员权益"],
  ["comp", "离职赔偿计算器"],
  ["job", "失业金计算器"],
  ["bridge", "失业后医保"],
  ["timeline", "办理时间线"],
  ["evidence", "维权与证据"],
];
const toolsMenu =
  '<div class="services">' +
  shortcuts
    .map(
      ([id, t], i) =>
        '<a href="#' + id + '"><small>0' + (i + 1) + "</small> " + t + " ↗</a>",
    )
    .join("") +
  "</div>";
const contact: Record<string, string> = {
  广州: "rx13 rp6 rx14 gzPortal gdPortal",
  北京: "rz4 bc rp2 bjPortal",
  上海: "rz5 sa rp4 shPortal",
  深圳: "rz6 sz rp5 gdPortal szPortal",
};
const papers = [
  "劳动合同、补充协议和入职证明",
  "工龄证明、调动手续及历次补偿凭证",
  "裁员通知、解除协议、离职证明和交接单",
  "工资条、银行流水、个税及奖金记录",
  "各地社保及公积金缴费明细",
  "考勤、加班审批、调休及年假记录",
  "绩效、股权授予及竞业协议",
  "合法取得的解除沟通记录及主张权利凭证",
];
const pick = (id: string, title: string, list: string[]) =>
  `<label>${title}<select id="${id}">${options(list)}</select></label>`;
const ask = (id: string, t: string, type = "number") =>
  `<label>${t}<input type="${type}" id="${id}" ${type === "number" ? 'min="0" step="0.01" max="999999999"' : type === "date" ? 'min="1900-01-01" max="2199-12-31"' : ""}></label>`;
const yn = ["待确认", "是", "否"];
const scenarios = [
  "待确认",
  "经济性裁员（第41条）",
  "单位提出协商一致",
  "第40条解除（含不能胜任等）",
  "主张违法解除赔偿",
  "要求恢复劳动关系",
  "普通主动辞职",
  "因单位违法依法解除（第38条）",
  "合同到期终止",
];
const selectCity = (id: string, t: string, n = focus) =>
  "<label>" + t + picker(id, n) + "</label>";
function checklist() {
  return (
    '<section id="proofs"><h2>维权与证据</h2><p>保存本人有权留存的原件与完整时间记录。欠薪可向劳动保障监察投诉。解除及补偿争议可调解或直接申请仲裁，准备申请书、双方基本信息、请求及计算表、证据副本。一般向合同履行地或单位所在地申请，双方分别申请时履行地优先。收到裁决后核对救济期限。</p>' +
    papers
      .map(
        (t) => '<label class="paper"><input type="checkbox"> ' + t + "</label>",
      )
      .join("") +
    links("rx4 rx20") +
    "</section>"
  );
}
function resources(n: string) {
  return (
    "<h3>" +
    n +
    " · 办理入口</h3><p>在政务平台按区搜索“劳动保障监察投诉”“劳动人事争议仲裁”“法律援助”“失业保险金申领”“住房公积金提取”。人社咨询 12333，法律服务 12348。" +
    (contact[n] ? "" : "当地专项入口待核实。") +
    "</p>" +
    links((contact[n] || "") + " publicJob publicMed")
  );
}
function catalog(n: string, localOnly = false) {
  const gd = byName.get(n)?.province === "广东省";
  return (
    '<section class="library"><h2>' +
    n +
    " · 权益逐项查</h2><p>地方政策按业务所在地查看。劳动争议、领取失业金与公积金提取可能分属不同城市。核实状态限卡片所述范围。</p>" +
    cards
      .filter(
        (c) =>
          (!localOnly && c.area === "全国") ||
          c.area === n ||
          (gd && c.area === "广东"),
      )
      .sort((a, b) => Number(a.area === "全国") - Number(b.area === "全国"))
      .map(
        (c) =>
          `<details><summary>${c.title}　<small>${c.area} · ${c.category}</small></summary>${rows({ 适用条件: c.who, 标准: c.amount, 持续时间: c.duration, 何时办理: c.deadline, 办理与材料: c.apply, 办理耗时: c.processing || "待核实", 依据: c.article, 版本: (c.start || "生效日待核") + " 至 " + (c.end || "失效日待核"), 核实记录: c.status + " " + (c.verified || "") })}${links(c.refs)}</details>`,
      )
      .join("") +
    "</section>"
  );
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
function rights(page: string) {
  const heading = shortcuts.find(([k]) => k === page)![1];
  const full = ["comp", "rights"].includes(page);
  main.innerHTML =
    intro(
      heading,
      "可跳过暂不确定的项目。输入仅保留在当前页面，切换前请先导出。",
    ) +
    `<form id="exit" autocomplete="off"><section><div class="fields">${selectCity("workplace", "工作城市")}${selectCity("venue", "实际履行地")}${selectCity("origin", "户籍地")}</div>
 <div ${full ? "" : "hidden"}><h2>01　核对解除情形</h2><div class="fields">${pick("reasonX", "解除依据与提出方", scenarios)}${pick("contract", "合同类型", ["待确认", "固定期限", "无固定期限", "完成任务为期限", "非标准劳动关系"])}${pick("notice", "提前30日书面通知", yn)}${ask("entry", "本单位入职日", "date")}${ask("mean", "前12个月应得月均（含奖金津补贴）")}${ask("lastPay", "上月工资（代通知金）")}</div>
 <p>不满12个月按实际工作月份平均。单位提出不等于经济性裁员。第41条通常须达到20人或不足20人但占职工总数10%以上，具备法定原因，提前30日向工会或全体职工说明、听取意见并向劳动行政部门报告。签个人辞职前先核对事实。</p>${links("rx1 rx2")}</div>
 <div class="fields">${ask("endX", "解除日（最后工作日）", "date")}${ask("known", "知道或应知侵权日", "date")}${pick("pause", "仲裁时效可能中断或中止", yn)}</div>
 <div ${full ? "" : "hidden"}><details><summary>工资上下限、离职结算和特殊情形</summary><div class="fields">${ask("standard", "适用地区上年职工月均（限额依据）")}${ask("floorX", "适用月最低工资")}${ask("arrears", "已确认应付未付工资")}${ask("bonus", "另应付奖金及津补贴（未计入欠薪）")}${ask("days", "折算后未休整天数（正常工资已付）")}${ask("leavePay", "剔除加班费后的月均工资")}${pick("special", "孕产哺乳期、医疗期等保护情形", yn)}${pick("transfer", "调动或既往工龄争议", yn)}${pick("compete", "有竞业限制协议", yn)}${ask("age", "年龄（岁）")}${pick("near", "距法定退休年龄不足一年", yn)}</div></details>
 <h2>02　累计失业保险</h2><p>申领测算按资料快照，历史申领请填实际起领日期。按各地实际缴费月填写，包括早期主动辞职前尚未使用的记录。只看本单位结算可留空。</p>
 <div class="fields">${ask("claimDate", "待遇起领日（可选）", "date")}</div><div id="segments"></div><button type="button" class="quiet" id="another">＋ 添加缴费经历</button>
 <div class="fields">${pick("prior", "曾核定失业待遇", yn)}${pick("registered", "已失业登记且有求职要求", yn)}${pick("actual", "当前仍未就业", yn)}</div>
 <details><summary>五险一金核对及补贴条件</summary><div class="fields">${selectCity("fundCity", "公积金缴存地")}${ask("sealed", "连续封存月数")}${ask("nojob", "连续失业月数")}${pick("sex", "公积金政策适用性别", ["待确认", "男", "女"])}${ask("pension", "灵活就业养老选定月基数")}${pick("injury", "离职前发生工伤", yn)}${pick("parents", "生育待遇待办", yn)}${pick("missing", "有社保或公积金缺缴", yn)}${pick("training", "有技能证书或创业计划", yn)}</div></details></div>
 <div class="fields" ${page === "timeline" || page === "evidence" ? 'style="display:none"' : ""}>${selectCity("careCity", "医保接续地")}${pick("continuous", "切换制度前连续参保满两年", yn)}${ask("breakMonths", "预计医保中断月数")}</div>
 <button>生成我的权益清单 ↓</button> <button type="reset" class="quiet">清空</button><p role="alert" id="warning"></p></section></form>
 <div id="actions"><p>导出含个人测算、勾选记录及已展开的政策卡片，请妥善保存。</p><button id="download">导出清单 .txt</button> <button class="quiet" id="print">打印 / 保存 PDF</button></div><div id="report"></div>${checklist()}<div id="localCards"></div>${toolsMenu}`;
  const form = get("exit") as HTMLFormElement;
  function segment() {
    const d = document.createElement("div");
    d.className = "period";
    d.innerHTML =
      "<label>参保地<select>" +
      options([...byName.keys()], value("workplace")) +
      '</select></label><label>起始月<input type="month"></label><label>结束月<input type="month"></label><button type="button" class="quiet">删除</button>';
    d.querySelector("button")!.onclick = () => {
      d.remove();
      invalidate();
    };
    get("segments").append(d);
  }
  function invalidate() {
    get("report").innerHTML = "";
    get("warning").textContent = "";
    get("actions").hidden = true;
  }
  get("another").onclick = () => {
    segment();
    invalidate();
  };
  if (full) segment();
  form.oninput = invalidate;
  form.onreset = () => rights(page);
  input("workplace").onchange = () => {
    for (const id of ["venue", "fundCity", "careCity"])
      input(id).value = value("workplace");
    const first = get("segments").querySelector("select");
    if (first && !get("segments").querySelector("input")?.value)
      first.value = value("workplace");
    get("localCards").innerHTML = catalog(value("workplace"));
  };
  get("localCards").innerHTML = catalog(focus);
  get("print").onclick = () => window.print();
  get("download").onclick = () => {
    const report = get("report");
    const txt = [
      "裁员权益清单 · " + snapshot,
      report.innerText,
      get("proofs").querySelector("p")!.innerText,
      ...Array.from(
        document.querySelectorAll<HTMLDetailsElement>(
          "#localCards details[open]",
        ),
      ).map((el) => el.innerText),
      ...Array.from(get("proofs").querySelectorAll("input")).map(
        (box, i) => (box.checked ? "☑ " : "☐ ") + papers[i],
      ),
      ...Array.from(
        document.querySelectorAll<HTMLAnchorElement>(
          "#report a.source,#proofs a.source,#localCards details[open] a.source",
        ),
      ).map((a) => a.textContent + " " + a.href),
    ].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\ufeff", txt], { type: "text/plain;charset=utf-8" }),
    );
    a.download = "裁员权益清单.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  function calculate() {
    invalidate();
    try {
      const v = value,
        num = numeric,
        work = v("workplace"),
        end = v("endX"),
        venue = v("venue"),
        origin = v("origin"),
        care = v("careCity"),
        fund = v("fundCity");
      const mode = [
        "unknown",
        "41",
        "36",
        "40",
        "illegal",
        "restore",
        "quit",
        "38",
        "expiry",
      ][scenarios.indexOf(v("reasonX"))];
      let employer: string[] = [],
        conditional: string[] = [],
        cash: string[] = [],
        insurance: string[] = [],
        sum = 0,
        items = 0;
      const add = (name: string, amount: number) => {
        if (Number.isFinite(amount)) {
          sum += amount;
          items++;
          employer.push(name + " " + money(amount));
        }
      };
      const list = (a: string[]) => a.join("；") || "待核实";
      let html =
        "<section><h2>" +
        work +
        " · " +
        heading +
        "</h2><p>资料截至 " +
        snapshot +
        "　" +
        (end ? "解除日 " + end : "尚未填写解除日期") +
        "</p>";
      if (full) {
        if (v("entry") && end && end < v("entry"))
          throw Error("解除日早于入职日");
        if (
          (v("entry") && v("entry") < "2008-01-01") ||
          v("transfer") === "是" ||
          work !== venue ||
          v("contract") === "非标准劳动关系" ||
          v("special") === "是"
        ) {
          conditional.push(
            "涉及分段工龄、跨地适用、特殊保护或用工关系，请先核定解除是否合法及计算口径。",
          );
        } else if (mode === "restore")
          conditional.push(
            "申请继续履行劳动合同。与违法解除赔偿择一，不合计。",
          );
        else if (mode === "expiry")
          conditional.push(
            "核实合同类型及单位是否维持或提高条件续订而本人拒绝，再判经济补偿。",
          );
        else if (mode === "quit")
          conditional.push("普通主动辞职一般不产生法定经济补偿。");
        else if (
          mode === "unknown" ||
          !v("entry") ||
          !end ||
          !(num("mean") > 0)
        )
          conditional.push("经济补偿待补解除依据、日期或平均工资。");
        else {
          const n = years(v("entry"), end),
            s = severance(
              n,
              num("mean"),
              num("standard"),
              num("floorX"),
              mode,
              num("lastPay"),
              v("notice"),
            );
          if (num("standard") > 0 && num("floorX") > 3 * num("standard"))
            throw Error("请核对最低工资与职工月平均工资");
          const description =
            (mode === "illegal" ? "违法解除赔偿 2N" : "经济补偿 N") +
            "（" +
            s.count +
            " × " +
            money(s.base) +
            (mode === "illegal" ? " × 2" : "") +
            (s.capped ? "，已按三倍上限及最多12年处理" : "") +
            "）";
          const uncertain =
            !(num("standard") > 0 && num("floorX") > 0) ||
            mode === "illegal" ||
            mode === "38" ||
            end > snapshot;
          if (uncertain)
            conditional.push(
              description +
                " " +
                money(s.principal) +
                "，需核实解除依据、当地上年职工月均和最低工资及适用日期",
            );
          else add(description, s.principal);
          if (mode === "40") {
            if (s.add === null)
              conditional.push("代通知金待核实通知和上月工资");
            else if (s.add > 0) {
              if (uncertain) conditional.push("代通知金 " + money(s.add));
              else add("代通知金", s.add);
            }
          }
        }
        add("应付工资", num("arrears"));
        add("单列奖金津贴", num("bonus"));
        if (v("days") && !Number.isInteger(num("days")))
          throw Error("未休天数请填折算后整天");
        if (num("days") > 0 && num("leavePay") > 0)
          add(
            "未休年假另补",
            round((num("days") * num("leavePay") * 2) / 21.75),
          );
        else if (num("days") !== 0)
          conditional.push("年假待核对折算天数与剔除加班费后的工资");
        if (v("compete") === "是")
          conditional.push("确认竞业范围、按月补偿及期限，最长两年");
        if (v("near") === "是")
          conditional.push("核对临退休延领和个人养老缴费支持");
        if (v("injury") === "是")
          conditional.push("立即核工伤认定期限，单位一般30日，个人一般1年");
        if (v("parents") === "是")
          insurance.push("确认生育医疗和津贴待遇期，广东详见下方卡片");
        if (v("missing") === "是")
          conditional.push("分别向社保征收机构、公积金中心提交缺缴记录");
        if (v("training") === "是")
          conditional.push("查下方培训和创业卡片，先核验目录、登记和用工条件");
        const segments = Array.from(get("segments").children)
          .map((el) => ({
            city: el.querySelector("select")!.value,
            start: el.querySelectorAll("input")[0].value,
            end: el.querySelectorAll("input")[1].value,
          }))
          .filter((j) => j.start || j.end);
        let ids = "rx1 rx2 rx3 rp7 rx4 law rx5 move rx8 rp9 rx19 a15";
        if (segments.length) {
          const { count, last } = periods(segments);
          const requested = v("claimDate");
          if (requested && end && requested < end)
            throw Error("待遇起领日不能早于解除日");
          const asOf =
            requested && requested <= snapshot ? requested : snapshot;
          if (requested > snapshot) cash.push("未来起领仅按资料快照估计");
          if (last === "广州") ids += " rx14";
          if (last === "广州" && mode !== "quit" && v("actual") !== "否")
            cash.push(
              "粤省事按月核对资格。通常受理后7个工作日审核，省内异地归集另计，审批通过次月15日前发放，节假日顺延。",
            );
          if (byName.get(last)?.province === "广东省") {
            ids += " skill26 a11 ry8";
            conditional.push(
              "广东2026年暂停失业保险技能提升补贴，另查职业培训项目。",
            );
          }

          if (end && segments.some((j) => j.end > end.slice(0, 7)))
            throw Error("参保经历超出解除月份，请核对");
          const stop =
            eligibility(mode === "quit", v("prior") === "是", count) ||
            (mode === "unknown" || v("prior") !== "否"
              ? "请确认离职原因和是否曾核定待遇。"
              : v("actual") === "否"
                ? "已重新就业，应及时停领。"
                : "");
          cash.push("累计 " + count + " 个月，最后参保地 " + last);
          if (stop) cash.push(stop);
          else {
            if (v("registered") !== "是" || v("actual") !== "是")
              conditional.push(
                "以下按仍未就业、完成登记且有求职要求假设，请核实",
              );
            if (
              !end ||
              end > snapshot ||
              segments.some((j) => j.end > snapshot.slice(0, 7))
            )
              cash.push("按快照试算，未来申领标准可能变化");
            for (const n of new Set([last, origin])) {
              const r = rule(n),
                b = benefit(r, count, asOf);
              const historical =
                asOf < snapshot && (!r?.start || asOf < r.start);
              const duration = historical ? null : b.duration;
              cash.push(
                n +
                  "首月 " +
                  money(b.rate) +
                  "，" +
                  (duration ? duration + "个月" : "期限待核") +
                  "，合计 " +
                  money(historical ? null : b.total) +
                  "。" +
                  (segments.some((j) => j.city !== n)
                    ? "向" + n + "核对异地归集，跨省申请转移接续。"
                    : "") +
                  (historical ? "历史月份需查核定单。" : r?.note || ""),
              );
              insurance.push(
                n +
                  "领金期职工医保由基金代缴，" +
                  (duration ? "预计" + duration + "个月" : "期限待核"),
              );
              ids +=
                " " +
                (r?.refs || "law") +
                " " +
                (contact[n] || "") +
                " " +
                (r?.history?.find(([a, b]) => a <= asOf && asOf <= b)?.[3] ||
                  "");
            }
            cash.push("仅可选择一地，按标准不变估算，重新就业停领。");
          }
        } else cash.push("填写历次失业保险缴费起止月后估算");
        if (fund === "广州") {
          ids += " a12 a13 gzPortal";
          const qualifies =
            ((v("sex") === "男" && num("age") >= 45) ||
              (v("sex") === "女" && num("age") >= 40)) &&
            num("nojob") >= 12;
          conditional.push(
            qualifies
              ? "可核查广州失业提取，备授权书和身份材料"
              : "广州失业提取需男满45或女满40且连续失业满12个月",
          );
          if (origin !== fund)
            conditional.push(
              num("sealed") >= 6
                ? "封存已满半年，核实异地未继续缴存后申请离职提取"
                : "异地户籍需封存满半年且未在异地续缴",
            );
        } else
          conditional.push(fund + "公积金封存与提取条件另核，账户余额不计收入");
        if (work === "广州" && num("pension") > 0) {
          insurance.push(
            "广州灵活就业养老按所填合规基数20%试算，自付每月 " +
              money(round(num("pension") * 0.2)) +
              "，请核当期上下限",
          );
          ids += " rz9";
        }
        html +=
          "<article><h3>公司一次性结算 · 税前</h3><strong>" +
          (items ? "已估项目小计 " + money(round(sum)) : "金额待核实") +
          "</strong><p>" +
          list(employer) +
          "</p></article><article><h3>政府现金待遇 · 备选城市不相加</h3>" +
          list(cash) +
          "</article><article><h3>医保等非现金保障</h3>" +
          list(insurance) +
          "</article><article><h3>待核及争议项目 · 未计入小计</h3>" +
          list(conditional) +
          "</article><p>以上按填写情形试算，无法判定解除合法性。未填项未计入。一次性补偿个税另查下方税收卡片。</p>" +
          links(ids + " rp1");
      }
      if (full || page === "bridge")
        html +=
          bridge(care) +
          "<p>" +
          gap(v("continuous"), num("breakMonths")) +
          "</p>";
      if (page !== "bridge")
        html +=
          "<h3>办理时间线</h3>" +
          rows({
            "收到通知 · 建议":
              "先存解除依据、工资及参保证明。签署前核对离职原因、赔偿明细和放弃权利条款。",
            离职当日: (end || "当日") + " 取离职证明、工资结算单，留交接凭证。",
            "单位义务 · 15日内":
              (end ? plus(end, 15) + " 为第15日提示，" : "") +
              "单位应在解除或终止后15日内办档案及社保关系转移。日期为日历提示。",
            "停保后 · 尽快":
              "电子社保卡申领，核实登记、停保原因和收款账户。超过60日不能单独作为拒发理由。" +
              (work === "广州"
                ? "粤省事 → 社保就业 → 失业 → 失业保障 → 失业金待遇申领。特殊情况补交劳动关系凭证。"
                : ""),
            领金期间:
              "核对首笔金额、代缴记录及当地资格确认要求。末月前安排续保，重新就业即报告。",
            一般仲裁时效: limit(end, v("known"), false, v("pause") === "是"),
            存续期拖欠工资:
              "在职期间不受一般一年限制，终止后 " +
              limit(end, v("known"), true, v("pause") === "是"),
            时效例外:
              "一般从知道或应当知道侵权起算。主张权利、向有关部门求助或对方同意履行可中断重算。不可抗力等可中止，原因消除后继续计算。未计节假日顺延或其他特殊情形。",
          }) +
          links("rx1 rx4 rx5 publicJob");
      html +=
        resources(venue) +
        (work === venue ? "" : resources(work)) +
        "</section>";
      const places = [
        ...new Set([
          work,
          care,
          fund,
          ...Array.from(get("segments").querySelectorAll("select")).map(
            (el) => el.value,
          ),
        ]),
      ];
      get("localCards").innerHTML =
        catalog(work) +
        places
          .slice(1)
          .map((n) => catalog(n, true))
          .join("");
      get("report").innerHTML = html;
      get("actions").hidden = false;
    } catch (err) {
      get("warning").textContent = (err as Error).message;
    }
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    calculate();
    if (!get("actions").hidden) get("actions").scrollIntoView();
  };
  calculate();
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
  else if (shortcuts.some(([k]) => k === page) && page !== "job") rights(page);
  else if (page === "job") job();
  else if (page === "compare") compare();
  else if (page === "guide") guide();
  else if (page === "care") care();
  else home();
  window.scrollTo(0, 0);
}
window.onhashchange = render;
render();
