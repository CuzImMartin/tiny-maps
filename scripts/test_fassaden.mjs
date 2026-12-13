// The houses' meshes of the look Realistisch (site/fassaden-bau.mjs, docs/realistisch.md): no wall is drawn twice.
//   node scripts/test_fassaden.mjs [cells of Vienna's building model, as 1636_4820 ...]
// Always: a house in two tiles' pieces is cut along the tile's edge, gets no wall on the cut and one run of windows
// along its facade; the ear clipping with a hole; the roofs (every shape covers its house's footprint exactly once, lies
// flat at the eave where the roofs wear the photo, agrees along a tile's cut, stands on unchanged walls); the kinds
// (all twelve, by the part of the world, no street of one kind); the pictures' memory. With cells (site/data/wien/bkm, scripts/fetch_bkm.py): no two walls
// in one plane over the same heights, no number that is not one, the pieces of the cell add up, the roofs' area.
import { readFileSync } from "node:fs";
import { build, earcut, cutRect, GRID, roofInfo, ROOF, KIND_NAMES, regionOf } from "../site/fassaden-bau.mjs";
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
  let area = 0; for (let i = 0; i < m.roofs.length; i += 12) { const r = m.roofs; if (roofInfo(r[i + 3]).type <= ROOF.FLAT && !roofInfo(r[i + 3]).under) area += Math.abs((r[i + 4] - r[i]) * (r[i + 9] - r[i + 1]) - (r[i + 8] - r[i]) * (r[i + 5] - r[i + 1])) / 2; }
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

/* ----- the roofs and the kinds ----- */
const fail = (msg) => { console.log("FAIL:", msg); bad++; };
const mercX = (lng) => (lng + 180) / 360;
// a cell of houses at a place: each { x, y: its middle in metres from the cell's, w, d: its sides, a: turned by, h, b, n, cutAt: cut in two pieces across its length }
function cellOf(lng, lat, zone, houses) {
  const X = mercX(lng) * GRID, Y = mercY(lat) * GRID, cl = Math.cos((lat * Math.PI) / 180), u = GRID / (EARTH * cl), parts = [];
  houses.forEach((H, i) => {
    const ca = Math.cos(H.a || 0), sa = Math.sin(H.a || 0), at = (x, y) => [Math.round(X + (H.x + x * ca - y * sa) * u), Math.round(Y + (H.y + x * sa + y * ca) * u)];
    const ring = (H.ring || [[-H.w / 2, -H.d / 2], [H.w / 2, -H.d / 2], [H.w / 2, H.d / 2], [-H.w / 2, H.d / 2]]).flatMap(([x, y]) => at(x, y));
    const base = { h: H.h, b: H.b || 0, n: H.n ?? i * 7919 + 13, col: null, hid: "h" + i };
    if (H.cutAt == null) { parts.push({ ...base, r: [ring] }); return; }
    // (cut as the tiles cut: along a line of the grid, both pieces reaching it exactly)
    const lim = Math.round(X + (H.x + H.cutAt) * u), A = cutRect([ring], lim - 1e9, -1e12, lim, 1e12), B = cutRect([ring], lim, -1e12, lim + 1e9, 1e12);
    parts.push({ ...base, r: A.r, cut: A.cut }, { ...base, r: B.r, cut: B.cut });
  });
  return { grid: "tile", ax: mercX(lng) * EARTH, ay: -mercY(lat) * EARTH, cl, zone, lng, lat, parts };
}
const triArea = (r, i) => Math.abs((r[i + 4] - r[i]) * (r[i + 9] - r[i + 1]) - (r[i + 8] - r[i]) * (r[i + 5] - r[i + 1])) / 2;
// what a mesh's roofs come to: the plan area of what covers the houses, the highest rise, every number a number
function roofSum(m, cl) {
  const r = m.roofs, o = { plan: 0, rise: 0, nan: 0, types: new Set(), standing: 0, zs: new Set() };
  for (let i = 0; i < r.length; i += 12) {
    const q = roofInfo(r[i + 3]);
    for (let k = 0; k < 12; k++) if (!Number.isFinite(r[i + k])) o.nan++;
    o.types.add(q.type);
    for (const k of [3, 7, 11]) o.rise = Math.max(o.rise, roofInfo(r[i + k]).rise);
    o.zs.add(r[i + 2]); o.zs.add(r[i + 6]); o.zs.add(r[i + 10]);
    if (q.under) continue;
    if (q.type >= 1 && q.type <= ROOF.FLAT) o.plan += triArea(r, i) * cl * cl; else if (q.type === ROOF.FILL || q.type === ROOF.COPING) o.standing += triArea(r, i) * cl * cl;
  }
  return o;
}
// 1. a number packed into a corner comes out again
{
  const m = build(cellOf(16.37, 48.2, "guertel", [{ x: 0, y: 0, w: 20, d: 12, h: 18 }]));
  for (let i = 3; i < m.roofs.length; i += 4) { const q = roofInfo(m.roofs[i]); if (!(q.type >= 1 && q.type <= 10) || !(q.rise >= 0 && q.rise <= 25.5) || q.col.some((v) => !(v >= 0 && v <= 1))) { fail("a roof corner's number does not read back: " + m.roofs[i]); break; } }
}
// 2. every shape of roof, on a free-standing house of every kind's number: it covers the footprint exactly once (so the
// flat top it becomes under the photo is the top it always was), all its corners carry the eave's height, its walls
// are the four it had
{
  const shapes = {}, kinds = new Array(KIND_NAMES.length).fill(0);
  let worst = 0, houses = 0;
  for (const [lng, lat, zone] of [[16.37, 48.2, "guertel"], [16.45, 48.25, "wien"], [11.39, 47.27, "stadt"], [11.0, 47.1, "west"], [13.4, 52.52, "ausland"], [2.34, 48.87, "ausland"], [12.5, 41.9, "ausland"], [8.54, 47.0, "ausland"], [-74, 40.7, "ausland"]]) {
    for (let i = 0; i < 260; i++) {
      const w = 8 + (i % 7) * 3, d = 7 + (i % 5) * 2, h = 4 + ((i * 37) % 40), a = (i % 9) * 0.31;
      const cell = cellOf(lng, lat, zone, [{ x: 0, y: 0, w, d, a, h, n: i * 613 + 7 }]), cl = cell.cl, m = build(cell), s = roofSum(m, cl);
      houses++;
      for (const k in m.stats.roofs) if (m.stats.roofs[k]) shapes[k] = (shapes[k] || 0) + 1;
      m.stats.kinds.forEach((v, k) => { kinds[k] += v; });
      worst = Math.max(worst, Math.abs(s.plan - w * d) / (w * d));
      if (s.nan) fail("a roof with a number that is not one");
      if (m.walls.length / 16 !== 4) fail("a roof changed its house's walls: " + m.walls.length / 16);
      if (s.zs.size !== 1 || Math.abs([...s.zs][0] - Math.fround(h)) > 1e-3) fail("a roof's corners do not all carry the eave's height: " + [...s.zs]);
      if (m.stats.roofs.flat && s.rise > 4.3) fail("a flat roof rises " + s.rise);
      if (!m.stats.roofs.flat && !(s.rise > 0.5 && s.rise <= 10.5)) fail("a pitched roof rises " + s.rise);
      // (a slope's courses and seams lie along its eave: the direction its corners carry is level on it)
      for (let k = 0, r = m.roofs; k < r.length; k += 12) {
        const q = roofInfo(r[k + 3]);
        if (q.type < 1 || q.type > ROOF.COPPER) continue;
        const z = [0, 4, 8].map((o) => roofInfo(r[k + o + 3]).rise), ax = (r[k + 4] - r[k]) * cl, ay = (r[k + 5] - r[k + 1]) * cl, bx = (r[k + 8] - r[k]) * cl, by = (r[k + 9] - r[k + 1]) * cl, det = ax * by - ay * bx;
        if (Math.abs(det) < 0.5) continue;
        const gx = ((z[1] - z[0]) * by - (z[2] - z[0]) * ay) / det, gy = ((z[2] - z[0]) * ax - (z[1] - z[0]) * bx) / det, g = Math.hypot(gx, gy);
        if (g > 0.15 && Math.abs(gx * Math.cos(q.eave) + gy * Math.sin(q.eave)) > 0.12 * g + 0.06) { fail("a slope's eave does not run level: " + [gx, gy, q.eave].map((v) => v.toFixed(2))); break; }
      }
      const top = Math.max(0, ...m.chunks.low.map((t) => t[5]), ...m.chunks.high.map((t) => t[5]));
      if (top < h + s.rise - 0.11) fail("the roofs' pieces do not reach their ridge: " + top + " of " + (h + s.rise));
    }
  }
  console.log("roofs on", houses, "houses:", JSON.stringify(shapes), "footprint covered to", (worst * 100).toFixed(2), "%");
  console.log("kinds:", KIND_NAMES.map((k, i) => k + " " + kinds[i]).join(", "));
  if (worst > 0.004) fail("a roof does not cover its footprint exactly once");
  for (const k of ["flat", "hip", "gable", "halfhip", "mansard", "shed"]) if (!shapes[k]) fail("no roof of the shape " + k);
  kinds.forEach((v, k) => { if (!v) fail("no house of the kind " + KIND_NAMES[k]); });
}
// 3. a house the tiles cut in two: one kind, one roof, the same heights along the cut, the same roof as the whole house
{
  let agree = 0, pitched = 0;
  for (let i = 0; i < 120; i++) {
    const H = { x: 0, y: 0, w: 14 + (i % 6) * 3, d: 9 + (i % 4) * 2, h: 12 + (i % 11), n: i * 811 + 5 }, cutAt = -3 + (i % 5) * 1.7;
    const whole = build(cellOf(16.37, 48.2, "guertel", [H])), cell = cellOf(16.37, 48.2, "guertel", [{ ...H, cutAt }]), two = build(cell), cl = cell.cl;
    const a = roofSum(whole, cl), b = roofSum(two, cl);
    if (two.stats.cut !== 2 || two.walls.length / 16 !== 6) fail("a house in two pieces: " + JSON.stringify(two.stats));
    const kinds = new Set(); for (let k = 11; k < two.walls.length; k += 16) kinds.add(two.walls[k]);
    if (kinds.size !== 1 || whole.walls[11] !== two.walls[11]) fail("the pieces of a house are of two kinds");
    if (JSON.stringify(whole.stats.roofs) !== JSON.stringify(two.stats.roofs)) fail("the pieces of a house wear another roof than the house");
    if (Math.abs(a.plan - b.plan) > 0.02 * a.plan || Math.abs(a.rise - b.rise) > 0.11) fail("a cut house's roof: plan " + b.plan + " of " + a.plan + ", rise " + b.rise + " of " + a.rise);
    // the roof's heights on the cut, from either piece: the same profile (a height at every place along it)
    const xc = cutAt / cl, prof = [new Map(), new Map()], r = two.roofs;
    for (let k = 0; k < r.length; k += 12) {
      const q = roofInfo(r[k + 3]);
      if (!(q.type >= 1 && q.type <= ROOF.FLAT)) continue;
      const side = (r[k] + r[k + 4] + r[k + 8]) / 3 < xc ? 0 : 1;
      for (const o of [0, 4, 8]) if (Math.abs(r[k + o] - xc) < 0.02) { const y = Math.round(r[k + o + 1] * 20), z = roofInfo(r[k + o + 3]).rise; prof[side].set(y, Math.max(prof[side].get(y) ?? 0, z)); }
    }
    if (!whole.stats.roofs.flat) pitched++;
    let ok = prof[0].size > 0 && prof[1].size > 0;
    for (const [y, z] of prof[0]) if (prof[1].has(y) && Math.abs(prof[1].get(y) - z) > 0.11) ok = false;
    const ends = (p) => { const ys = [...p.keys()].sort((u, v) => u - v); return [ys[0], ys[ys.length - 1], Math.max(...p.values())].join(); };
    if (ok && ends(prof[0]) !== ends(prof[1])) ok = false;
    if (ok) agree++; else fail("a cut house's roof does not meet along the cut (house " + i + ")");
  }
  console.log("cut houses:", agree, "of 120 meet along the cut,", pitched, "of them pitched");
}
// 4. a street: no two neighbours the same, many kinds, each house the same whatever stands beside it
{
  const row = (n0) => Array.from({ length: 60 }, (_, i) => ({ x: (i % 20 - 10) * 16, y: Math.floor(i / 20) * 40, w: 15.9, d: 12, h: 14 + ((i * 7) % 12), n: n0 + i * 1013 }));
  for (const [name, lng, lat, zone, least] of [["Wien", 16.35, 48.2, "guertel", 6], ["Innsbruck", 11.39, 47.27, "stadt", 5], ["Berlin", 13.4, 52.52, "ausland", 6], ["Paris", 2.34, 48.87, "ausland", 5], ["Roma", 12.5, 41.9, "ausland", 4], ["New York", -74, 40.7, "ausland", 6]]) {
    const m = build(cellOf(lng, lat, zone, row(31))), looks = new Map(), order = [];
    for (let k = 0; k < m.walls.length; k += 16) { const key = m.walls[k + 12]; if (!looks.has(key)) { looks.set(key, [m.walls[k + 11], m.walls[k + 8].toFixed(3), m.walls[k + 9].toFixed(3), m.walls[k + 10].toFixed(3)].join()); order.push(key); } }
    const kinds = m.stats.kinds.filter((v) => v > 0).length, same = new Set(looks.values()).size, shapes = Object.values(m.stats.roofs).filter((v) => v > 0).length;
    console.log(name + " (" + (zone === "ausland" ? regionOf(lng, lat) : zone) + "):", kinds, "kinds,", same, "looks of wall on", looks.size, "houses,", shapes, "shapes of roof:", KIND_NAMES.map((k, i) => (m.stats.kinds[i] ? k + " " + m.stats.kinds[i] : "")).filter(Boolean).join(", "));
    if (kinds < least) fail(name + ": only " + kinds + " kinds of houses in a street");
    if (same < 0.9 * looks.size) fail(name + ": houses that look the same: " + same + " looks on " + looks.size);
    if (shapes < 3) fail(name + ": only " + shapes + " shapes of roof");
    if (Math.max(...m.stats.kinds) > 0.62 * 60) fail(name + ": one kind is nearly all of the street");
  }
  // (built again: the same numbers; and a house alone is the house it is in its street)
  const A = build(cellOf(16.35, 48.2, "guertel", row(31))), B = build(cellOf(16.35, 48.2, "guertel", row(31)));
  if (A.walls.length !== B.walls.length || A.roofs.length !== B.roofs.length || A.walls.some((v, i) => v !== B.walls[i]) || A.roofs.some((v, i) => v !== B.roofs[i])) fail("a cell built twice is not the same");
}
// 5. neighbours wall to wall: the roof does not slope toward a neighbour of the same height (the wall between them goes
// up), and no wall is drawn on the shared side
{
  const m = build(cellOf(16.35, 48.2, "guertel", [{ x: -8, y: 0, w: 16, d: 12, h: 18, n: 4242 }, { x: 8, y: 0, w: 16, d: 12, h: 18, n: 977 }])), s = roofSum(m, Math.cos((48.2 * Math.PI) / 180));
  if (m.walls.length / 16 !== 6) fail("two houses wall to wall: " + m.walls.length / 16 + " walls, not 6");
  if (Math.abs(s.plan - 2 * 16 * 12) > 2) fail("two houses wall to wall: their roofs cover " + s.plan + " of 384 m2");
}
// 6. a house with a yard, a floating part, a house that is no rectangle: flat tops as before, the underside there
{
  const yard = { grid: "deg", ax: ((16.365 + 180) / 360) * EARTH, ay: -mercY(48.205) * EARTH, cl: Math.cos((48.205 * Math.PI) / 180), zone: "guertel", parts: [
    { h: 20, b: 0, n: 3, col: null, r: [[16365000, 48205000, 16365400, 48205000, 16365400, 48205300, 16365000, 48205300], [16365100, 48205100, 16365300, 48205100, 16365300, 48205200, 16365100, 48205200]] },
    { h: 14, b: 9, n: 8, col: null, r: [[16366000, 48205000, 16366200, 48205000, 16366200, 48205100, 16366000, 48205100]] }] };
  const m = build(yard), r = m.roofs;
  let under = 0, tops = 0, risen = 0;
  for (let i = 0; i < r.length; i += 4) { const q = roofInfo(r[i + 3]); if (q.under) under++; else if (q.type === ROOF.FLAT) tops++; if (q.type >= 1 && q.type <= 5 && q.rise > 0) risen++; }
  if (m.stats.roofs.flat !== 2 || !under || !tops || risen) fail("a house with a yard and a floating part: " + JSON.stringify(m.stats.roofs) + " undersides " + under + " risen " + risen);
}
// 7. the pictures: two a kind and three a ground floor's family, within the graphics memory they may take
{
  const { BAKE_CHECK: B } = await import("../site/fassaden.mjs");
  const mb = (B.layers * 2 * B.tex * B.tex * 4 * (4 / 3)) / 1048576;
  console.log("pictures:", B.kinds.length, "kinds,", B.layers, "layers of", B.tex, "px in two arrays:", mb.toFixed(1), "MB with their mip levels");
  if (B.kinds.length !== KIND_NAMES.length) fail("the layer knows " + B.kinds.length + " kinds, the builder " + KIND_NAMES.length);
  if (B.kinds.length < 10 || mb > 30) fail("the pictures: " + B.kinds.length + " kinds in " + mb.toFixed(1) + " MB");
  const seen = new Set();
  for (let l = 0; l < B.layers; l++) { const q = B.spec(l); seen.add(q.part + ":" + q.kind + ":" + q.v); if (!(q.size[0] > 1 && q.size[1] > 2)) fail("layer " + l + " has no measures"); }
  if (seen.size !== B.layers) fail("two layers hold the same picture");
  for (const k of B.kinds) if (!(k.gf >= 0 && k.gf < (B.layers - B.upper) / 3)) fail("a kind's ground floor has no pictures");
}
console.log(bad ? "FAIL" : "ok");
process.exit(bad ? 1 : 0);
