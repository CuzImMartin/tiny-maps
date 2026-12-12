// The houses' meshes of the look Realistisch (site/fassaden-bau.mjs, docs/realistisch.md): no wall is drawn twice.
//   node scripts/test_fassaden.mjs [cells of Vienna's building model, as 1636_4820 ...]
// Always: a house in two tiles' pieces is cut along the tile's edge, gets no wall on the cut and one run of windows
// along its facade; the ear clipping with a hole. With cells (site/data/wien/bkm, scripts/fetch_bkm.py): no two walls
// in one plane over the same heights, no number that is not one, the pieces of the cell add up, the roofs' area.
import { readFileSync } from "node:fs";
import { build, earcut, cutRect, GRID } from "../site/fassaden-bau.mjs";
const BKM = process.env.BKM || new URL("../site/data/wien/bkm/", import.meta.url).pathname;
const EARTH = 40075016.686, mercY = (lat) => (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;
let bad = 0;
for (const k of process.argv.slice(2)) {
  const P = JSON.parse(readFileSync(`${BKM}/${k}.json`, "utf8")).p;
  const [cx, cy] = k.split("_").map(Number), lng = (cx + 0.5) / 100, lat = (cy + 0.5) / 100;
  const parts = P.map(([h, b, ...rings], i) => ({ h, b, n: i * 7919 + 13, col: null, r: rings.map((r) => { const o = []; let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x = i ? x + r[i] : r[i]; y = i ? y + r[i + 1] : r[i + 1]; o.push(x, y); } return o; }) }));
  const t0 = performance.now();
  const m = build({ grid: "deg", ax: ((lng + 180) / 360) * EARTH, ay: -mercY(lat) * EARTH, cl: Math.cos((lat * Math.PI) / 180), zone: "guertel", parts });
  const ms = performance.now() - t0;
  // no two walls in one plane over the same heights: same ends (either way round) and overlapping in height
  const seen = new Map(); let twice = 0, nan = 0;
  for (let i = 0; i < m.walls.length; i += 16) {
    const w = m.walls.subarray(i, i + 16);
    for (const v of w) if (!Number.isFinite(v)) nan++;
    const a = w[0].toFixed(2) + "," + w[1].toFixed(2), b = w[2].toFixed(2) + "," + w[3].toFixed(2), key = a < b ? a + ";" + b : b + ";" + a;
    const l = seen.get(key) || seen.set(key, []).get(key);
    for (const [z0, z1, d] of l) if (Math.min(z1, w[5]) - Math.max(z0, w[4]) > 0.06) { twice++; if (twice < 4) console.log("  pair", key, [z0, z1, d], [w[4], w[5], a < b ? 1 : -1], "H", w[6]); }
    l.push([w[4], w[5], a < b ? 1 : -1]);
  }
  let area = 0; for (let i = 0; i < m.roofs.length; i += 12) { const r = m.roofs; if (r[i + 3] === 0) area += Math.abs((r[i + 4] - r[i]) * (r[i + 9] - r[i + 1]) - (r[i + 8] - r[i]) * (r[i + 5] - r[i + 1])) / 2; }
  let want = 0; for (const p of parts) want += p.area / Math.cos((lat * Math.PI) / 180) ** 2;
  console.log(k, JSON.stringify(m.stats), `${ms.toFixed(0)} ms, walls in one plane twice: ${twice}, NaN: ${nan}, roof area ${area.toFixed(0)} of ${want.toFixed(0)} m2 (outer rings)`);
  const sum = (t) => t.reduce((a, k) => a + k[1], 0);
  if (sum(m.chunks.walls) !== m.walls.length / 16 || sum(m.chunks.low) + sum(m.chunks.high) !== m.roofs.length / 4 || sum(m.chunks.feet) !== m.feet.length / 5) { console.log("FAIL: the pieces do not add up"); bad++; }
  if (twice || nan) bad++;
}
// a house in two tiles' pieces (each reaching a little over the edge at x = 4096): cut along the edge, no wall on
// the cut, and the facade's two halves joined to one run again
const A = cutRect([[4000, 100, 4160, 100, 4160, 300, 4000, 300]], 0, 0, 4096, 4096), B = cutRect([[4032, 100, 4200, 100, 4200, 300, 4032, 300]], 4096, 0, 8192, 4096);
console.log("tile pieces:", JSON.stringify([A, B].map((p) => ({ r: p.r, cut: [...p.cut[0]] }))));
const k = GRID / 4096 / 2 ** 14 * 64, sc = (p) => ({ h: 20, b: 0, n: 5, col: null, r: p.r.map((r) => r.map((v) => v * k + (2 ** 34))), cut: p.cut });
const two = build({ grid: "tile", ax: 0.5 * 40075016.686, ay: -0.5 * 40075016.686, cl: 1, zone: "guertel", parts: [sc(A), sc(B)] });
console.log("two pieces:", JSON.stringify(two.stats), "walls", two.walls.length / 16);
if (two.stats.cut !== 2 || two.stats.joined !== 2 || two.walls.length / 16 !== 6) { console.log("FAIL: expected 2 cut edges, 2 joins, 6 walls"); bad++; }
const whole = cutRect([[10, 10, 50, 10, 50, 50, 10, 50]], 0, 0, 4096, 4096);
console.log("whole piece kept as it is:", whole.cut === null);
console.log("earcut square with hole:", earcut([0, 0, 10, 0, 10, 10, 0, 10, 3, 3, 7, 3, 7, 7, 3, 7], [4]).length / 3, "triangles");
console.log(bad ? "FAIL" : "ok");
process.exit(bad ? 1 : 0);
