import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("巡检识别标题以政策名开头、正文变化、链接异常及到期记录", () => {
  const dir = mkdtempSync(join(tmpdir(), "rights-watch-"));
  try {
    for (const i of [1, 2]) {
      execFileSync(
        process.execPath,
        [
          "--input-type=module",
          "-e",
          `
let n=0
global.fetch=async(url)=>url.endsWith('.pdf')?new Response("version"+${i},{headers:{'Content-Type':'application/pdf'}}):new Response('<a href="#"><span>失业保险政策${i}</span></a><a href="/file.pdf">附件</a><a href="/base">最低工资标准${i}</a>',{status:n++===0?403:200,headers:{'Content-Type':'text/html'}})
await import('${new URL("../scripts/watch.mjs", import.meta.url).href}')
`,
        ],
        { cwd: dir },
      );
    }
    const r = JSON.parse(readFileSync(join(dir, "review.json")));
    assert(
      r.review.some(
        (x) => x.url?.endsWith("/file.pdf") && x.status.includes("页面变化"),
      ),
    );
    assert(
      r.review.some(
        (x) => x.title?.includes("最低工资标准2") && x.target.endsWith("/base"),
      ),
    );
    for (const key of ["HTTP 403", "页面变化", "新标题线索", "有效期"])
      assert(
        r.review.some((row) => row.status.includes(key)),
        key,
      );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
