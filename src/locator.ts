import cities from "../data/regions/index.json" with { type: "json" };
export const provinceNames = new Map(
  cities.map((c) => [c.id.slice(0, 2), c.province]),
);
export const isMetro = (code: string) =>
  ["11", "12", "31", "50"].includes(code);
export const normalize = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[’'\s-]/g, "")
    .replace(/市$/, "");
export function findCities(q: string) {
  const term = normalize(q);
  if (!term) return cities;
  const score = (c: (typeof cities)[number]) => {
    const [spell, short, province] = c.search.split(" ");
    const keys = [c.name, spell, short, c.id];
    if (keys.includes(term)) return 0;
    if (keys.some((k) => k.startsWith(term))) return 1;
    return [c.province, province, ...keys].some((k) => k.includes(term))
      ? 2
      : 3;
  };
  return cities
    .map((c) => ({ c, rank: score(c) }))
    .filter((x) => x.rank < 3)
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.c);
}
