import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import sources from "../data/sources/index.json" with { type: "json" };
const old = existsSync("previous.json")
  ? JSON.parse(readFileSync("previous.json", "utf8"))
  : {};
const next = { ...old },
  report = [];
const urls = [...new Set(Object.values(sources).map((x) => x[1]))];
for (let i = 0; i < urls.length; i += 5)
  await Promise.all(
    urls.slice(i, i + 5).map(async (url) => {
      try {
        const response = await fetch(url, {
          signal: AbortSignal.timeout(16000),
        });
        if (!response.ok) throw Error("HTTP " + response.status);
        const digest = createHash("sha256")
          .update(new Uint8Array(await response.arrayBuffer()))
          .digest("hex");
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
