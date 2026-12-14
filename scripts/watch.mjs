import provinces from "../data/unemployment/provinces.json" with { type: "json" };
import bridge from "../data/medical/bridge.json" with { type: "json" };
import rights from "../data/rights.json" with { type: "json" };
import local from "../data/unemployment/index.json" with { type: "json" };
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import sources from "../data/sources/index.json" with { type: "json" };
const old = existsSync("previous.json")
  ? JSON.parse(readFileSync("previous.json", "utf8"))
  : {};
const next = { ...old },
  report = [];
for (const c of [
  ...rights,
  ...[local, provinces, bridge]
    .flatMap((data) => Object.entries(data))
    .map(([title, r]) => ({ title, ...r })),
]) {
  if (
    c.end &&
    Date.parse(c.end + "T23:59:59+08:00") < Date.now() + 60 * 86400000 &&
    c.status !== "已失效"
  )
    report.push({
      title: c.title,
      end: c.end,
      status: "有效期不足60天或已过期，请查续期文件",
    });
}
const urls = [...new Set(Object.values(sources).map((x) => x[1]))];
for (let i = 0; i < urls.length; i += 5)
  await Promise.all(
    urls.slice(i, i + 5).map(async (url) => {
      try {
        const response = await fetch(url, {
          signal: AbortSignal.timeout(16000),
        });
        if (!response.ok) throw Error("HTTP " + response.status);
        const body = new Uint8Array(await response.arrayBuffer());
        if (response.headers.get("content-type")?.includes("html")) {
          const html = new TextDecoder()
            .decode(body)
            .replace(/<\/?(?:span|em|strong|b)\b[^>]*>/gi, "");
          if (
            /<title[^>]*>[^<]*(?:访问被拦截|访问受限|页面不存在|404 Not Found|验证码)/i.test(
              html,
            )
          )
            throw Error("页面不可读，需人工核查");
          const hits = [
            ...new Set(
              [
                ...html.matchAll(
                  /<a\b[^>]*>([^<>]{0,110}(?:补贴|失业保险|医疗保险|住房公积金|劳动争议|经济补偿|医保|劳动合同)[^<>]{0,90})<\/a>/gi,
                ),
              ].map((m) => m[1].trim()),
            ),
          ];
          const k = "titles:" + url;
          if (old[k])
            for (const title of hits
              .filter((t) => !old[k].includes(t))
              .slice(0, 12))
              report.push({ url, title, status: "新标题线索，请核原文" });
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
    { checked: new Date(), count: urls.length, review: report },
    null,
    2,
  ),
);
console.log(report.length, "条待核实");
