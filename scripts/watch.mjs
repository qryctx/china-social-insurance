import supplements from "../data/unemployment/supplements.json" with { type: "json" };
import audit from "../data/sources/audit.json" with { type: "json" };
import { usage } from "./usage.mjs";
import provinces from "../data/unemployment/provinces.json" with { type: "json" };
import bridge from "../data/medical/bridge.json" with { type: "json" };
import rights from "../data/rights.json" with { type: "json" };
import local from "../data/unemployment/index.json" with { type: "json" };
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import sources from "../data/sources/index.json" with { type: "json" };
import feeds from "../data/sources/feeds.json" with { type: "json" };
import medical from "../data/medical/index.json" with { type: "json" };
const old = existsSync("previous.json")
  ? JSON.parse(readFileSync("previous.json", "utf8"))
  : {};
const next = { ...old },
  report = [];
for (const c of [
  ...rights,
  ...supplements.special,
  ...[local, provinces, bridge, medical]
    .flatMap((data) => Object.entries(data))
    .map(([title, r]) => ({ title, ...r })),
]) {
  const end = c.rateEnd ?? c.end;
  if (
    end &&
    Date.parse(end + "T23:59:59+08:00") < Date.now() + 60 * 86400000 &&
    c.status !== "已失效"
  )
    report.push({
      title: c.title,
      end,
      status: "有效期不足60天或已过期，请查续期文件",
    });
}
const impact = new Map();
const year = new Date(Date.now() + 8 * 3600000).getUTCFullYear();
for (const [id, [title, url]] of Object.entries(sources)) {
  const affected = (usage.get(id) || []).map((x) => x.area + " · " + x.topic);
  impact.set(url, [...new Set([...(impact.get(url) || []), ...affected])]);
  if (
    /缴费基数|最低工资|缴费标准|缴费档次/.test(title) &&
    new Date(Date.now() + 60 * 86400000).getUTCFullYear() > year
  )
    report.push({
      url,
      title,
      status: year + 1 + " 年标准待复核，核对新文件及执行起点",
    });
}
const urls = [
  ...new Set([
    ...Object.values(feeds),
    ...Object.entries(sources)
      .filter(([id]) => !audit[id]?.replacement || usage.has(id))
      .map(([, x]) => x[1]),
  ]),
];
const seen = new Set(urls);
const documents = /\.(?:png|jpe?g|pdf|pptx?|docx?|xlsx?|zip|ofd)(?:[?#]|$)/i;
const titles =
  /求职补贴|求职补助|求职交通补贴|异地求职|求职津贴|补贴|失业保险|医疗保险|住房公积金|医保|生育保险|工伤|养老保险|缴费基数|最低工资|低保标准|最低生活保障|社会救助标准|灵活就业|参保缴费|社保缴费|缴费标准|缴存基数/;

for (let i = 0; i < urls.length; i += 5)
  await Promise.all(
    urls.slice(i, i + 5).map(async (url) => {
      try {
        const response = await fetch(url, {
          signal: AbortSignal.timeout(16000),
        });
        if (!response.ok) throw Error("HTTP " + response.status);
        if (response.redirected && response.url !== old["redirect:" + url]) {
          report.push({
            url,
            target: response.url,
            status: "跳转地址变化，核实是否替代文件",
          });
          next["redirect:" + url] = response.url;
        }
        const body = new Uint8Array(await response.arrayBuffer());
        if (response.headers.get("content-type")?.includes("html")) {
          if (documents.test(url)) throw Error("附件返回网页，请复核");
          const html = new TextDecoder()
            .decode(body)
            .replace(/<\/?(?:span|em|strong|b)\b[^>]*>/gi, "");
          if (
            /<title[^>]*>[^<]*(?:访问被拦截|访问受限|页面不存在|404 Not Found|验证码)/i.test(
              html,
            )
          )
            throw Error("页面不可读，需人工核查");
          const links = new Map();
          for (const [, attrs, body] of html.matchAll(
            /<a\b([^>]*)>([\s\S]{0,900}?)<\/a>/gi,
          )) {
            const label = body
              .replace(/<[^>]*>/g, "")
              .replace(/\s+/g, " ")
              .trim();
            const path = attrs.match(/\bhref\s*=\s*["']([^"']+)/i)?.[1];
            if (!path) continue;
            let dest;
            try {
              dest = new URL(
                path.replaceAll("&amp;", "&"),
                response.url || url,
              );
            } catch {
              continue;
            }
            if (
              !["http:", "https:"].includes(dest.protocol) ||
              !dest.hostname.endsWith(".gov.cn")
            )
              continue;
            const file = documents.test(dest.href);
            if (
              file &&
              dest.hostname === new URL(url).hostname &&
              !seen.has(dest.href) &&
              !documents.test(url)
            ) {
              seen.add(dest.href);
              urls.push(dest.href);
              impact.set(dest.href, impact.get(url) || [url]);
            }
            if (file || titles.test(label))
              links.set((label || "附件") + " · " + dest.href, dest.href);
          }
          const hits = [...links.keys()];
          const k = "titles:" + url;
          if (old[k])
            for (const title of hits
              .filter((t) => !old[k].includes(t))
              .slice(0, 12))
              report.push({
                url,
                title,
                target: links.get(title),
                status: "新标题线索，请核原文",
              });
          next[k] = hits;
        }
        const digest = createHash("sha256").update(body).digest("hex");
        if (old[url] && old[url] !== digest)
          report.push({ url, status: "页面变化，请复核" });
        next[url] = digest;
      } catch (e) {
        report.push({ url, status: e.message });
      }
    }),
  );
writeFileSync("previous.json", JSON.stringify(next));
writeFileSync(
  "review.json",
  JSON.stringify(
    {
      checked: new Date(),
      count: urls.length,
      review: report.map((x) => ({
        ...x,
        affected: impact.get(x.url) ?? [x.title || x.url],
      })),
    },
    null,
    2,
  ),
);
console.log(report.length, "条待核实");
