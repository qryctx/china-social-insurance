import previous from "../data/regions/index.json" with { type: "json" };
import { pinyin } from "pinyin-pro";
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
const areas = createRequire(import.meta.url)(
  "china-division/dist/pcas-code.json",
);
const names =
  "广州 北京 上海 深圳 天津 石家庄 太原 呼和浩特 沈阳 大连 长春 哈尔滨 南京 杭州 宁波 合肥 福州 厦门 南昌 济南 青岛 郑州 武汉 长沙 南宁 海口 重庆 成都 贵阳 昆明 拉萨 西安 兰州 西宁 银川 乌鲁木齐".split(
    " ",
  );
const reviewed = new Map(previous.map((c) => [c.id, c]));
const regions = [];
for (const province of areas) {
  const cities = ["11", "12", "31", "50"].includes(province.code)
    ? [province]
    : province.children.flatMap((a) =>
        a.name.includes("直辖县级") ? a.children : [a],
      );
  for (const city of cities) {
    const name = city.name.replace(/市$/, "");
    const spell = pinyin(name, { toneType: "none", type: "array" });
    const pos = names.indexOf(name);
    const id = city.code.padEnd(6, "0");
    const old = reviewed.get(id);
    // 仅沿用代码、名称和省份都未改变的人工核对结果。
    const keep = old?.name === name && old.province === province.name && old.pool;
    regions.push({
      id,
      province: province.name,
      name,
      search: [
        spell.join(""),
        spell.map((x) => x[0]).join(""),
        pinyin(province.name, { toneType: "none", separator: "" }),
      ].join(" "),
      batch:
        pos < 0
          ? ["佛山", "东莞", "苏州", "无锡", "珠海"].includes(name)
            ? 3
            : 4
          : pos < 4
            ? 1
            : 2,
      pool: keep ? old.pool : null,
      ...(keep && { poolRefs: old.poolRefs, poolVerified: old.poolVerified }),
    });
  }
}
const order = (name) => (names.includes(name) ? names.indexOf(name) : 100);
regions.sort((a, b) => order(a.name) - order(b.name));
mkdirSync("data/regions", { recursive: true });
writeFileSync("data/regions/index.json", JSON.stringify(regions, null, 2) + "\n");
console.log(
  regions.length,
  regions.filter((x) => x.batch <= 2).length,
  regions.filter((x) => x.name.includes("新区") || x.name.includes("虚拟")),
);
