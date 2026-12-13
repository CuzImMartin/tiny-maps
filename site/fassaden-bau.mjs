/* ---------- the houses of the look Realistisch as one mesh per cell (site/fassaden.mjs draws it) ----------
   Worked out once per cell of the map, in a worker where the browser has one, from the houses' footprints with
   their heights: Vienna's building model (every part of a building, scripts/fetch_bkm.py) or the map tiles' houses.
   What comes out is the walls a person can see, each once:
   - a wall two parts share is left out where the neighbour covers it and kept only above (or below) the neighbour,
     so no wall stands inside a house and no two walls lie in one plane;
   - the same wall given twice (two parts on one footprint, or one house in two tiles) is drawn once;
   - the straight pieces of one facade are one run, so the shader fits whole windows between its corners;
   - a small or floating part (a bay window, a balcony, a roof step) takes the plaster and the storeys of the house
     it is attached to.
   And the roofs: every part's top as triangles (ear clipping), a floating part's underside too. */
const EARTH = 40075016.686;
export const GRID = 2 ** 35;   // the tiles' houses in whole numbers of one grid for all zooms: a tile's own 4096 steps down to zoom 23
const mercY = (lat) => (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;

/* ----- ear clipping with holes (the earcut algorithm, Mapbox, ISC licence; as scripts/earcut.py, without its z-order
   hashing: a footprint has a few dozen corners) ----- */
function node(i, x, y, last) {
  const p = { i, x, y, prev: null, next: null, steiner: false };
  if (!last) { p.prev = p; p.next = p; } else { p.next = last.next; p.prev = last; last.next.prev = p; last.next = p; }
  return p;
}
const unlink = (p) => { p.next.prev = p.prev; p.prev.next = p.next; };
const area = (p, q, r) => (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y);
const same = (a, b) => a.x === b.x && a.y === b.y;
function signedArea(d, s, e) { let a = 0; for (let i = s, j = e - 2; i < e; i += 2) { a += (d[j] - d[i]) * (d[i + 1] + d[j + 1]); j = i; } return a; }
function linked(d, s, e, cw) {
  let last = null;
  if (cw === signedArea(d, s, e) > 0) for (let i = s; i < e; i += 2) last = node(i / 2, d[i], d[i + 1], last);
  else for (let i = e - 2; i >= s; i -= 2) last = node(i / 2, d[i], d[i + 1], last);
  if (last && same(last, last.next)) { unlink(last); last = last.next; }
  return last;
}
function filterPoints(start, end) {
  if (!start) return start;
  if (!end) end = start;
  let p = start, again;
  do {
    again = false;
    if (!p.steiner && (same(p, p.next) || area(p.prev, p, p.next) === 0)) { unlink(p); p = end = p.prev; if (p === p.next) break; again = true; } else p = p.next;
  } while (again || p !== end);
  return end;
}
const inTri = (ax, ay, bx, by, cx, cy, px, py) => (cx - px) * (ay - py) >= (ax - px) * (cy - py) && (ax - px) * (by - py) >= (bx - px) * (ay - py) && (bx - px) * (cy - py) >= (cx - px) * (by - py);
function isEar(ear) {
  const a = ear.prev, b = ear, c = ear.next;
  if (area(a, b, c) >= 0) return false;
  const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), y0 = Math.min(a.y, b.y, c.y), y1 = Math.max(a.y, b.y, c.y);
  for (let p = c.next; p !== a; p = p.next)
    if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 && inTri(a.x, a.y, b.x, b.y, c.x, c.y, p.x, p.y) && area(p.prev, p, p.next) >= 0) return false;
  return true;
}
const sign = (v) => (v > 0) - (v < 0);
const onSeg = (p, q, r) => q.x <= Math.max(p.x, r.x) && q.x >= Math.min(p.x, r.x) && q.y <= Math.max(p.y, r.y) && q.y >= Math.min(p.y, r.y);
function crosses(p1, q1, p2, q2) {
  const o1 = sign(area(p1, q1, p2)), o2 = sign(area(p1, q1, q2)), o3 = sign(area(p2, q2, p1)), o4 = sign(area(p2, q2, q1));
  if (o1 !== o2 && o3 !== o4) return true;
  return (o1 === 0 && onSeg(p1, p2, q1)) || (o2 === 0 && onSeg(p1, q2, q1)) || (o3 === 0 && onSeg(p2, p1, q2)) || (o4 === 0 && onSeg(p2, q1, q2));
}
const locallyInside = (a, b) => (area(a.prev, a, a.next) < 0 ? area(a, b, a.next) >= 0 && area(a, a.prev, b) >= 0 : area(a, b, a.prev) < 0 || area(a, a.next, b) < 0);
function crossesPolygon(a, b) {
  let p = a;
  do { if (p.i !== a.i && p.next.i !== a.i && p.i !== b.i && p.next.i !== b.i && crosses(p, p.next, a, b)) return true; p = p.next; } while (p !== a);
  return false;
}
function middleInside(a, b) {
  let p = a, inside = false;
  const px = (a.x + b.x) / 2, py = (a.y + b.y) / 2;
  do { if ((p.y > py) !== (p.next.y > py) && p.next.y !== p.y && px < ((p.next.x - p.x) * (py - p.y)) / (p.next.y - p.y) + p.x) inside = !inside; p = p.next; } while (p !== a);
  return inside;
}
const validDiagonal = (a, b) => a.next.i !== b.i && a.prev.i !== b.i && !crossesPolygon(a, b)
  && ((locallyInside(a, b) && locallyInside(b, a) && middleInside(a, b) && (area(a.prev, a, b.prev) || area(a, b.prev, b)))
    || (same(a, b) && area(a.prev, a, a.next) > 0 && area(b.prev, b, b.next) > 0));
function splitPolygon(a, b) {
  const a2 = { i: a.i, x: a.x, y: a.y, prev: null, next: null, steiner: false }, b2 = { i: b.i, x: b.x, y: b.y, prev: null, next: null, steiner: false };
  const an = a.next, bp = b.prev;
  a.next = b; b.prev = a; a2.next = an; an.prev = a2; b2.next = a2; a2.prev = b2; bp.next = b2; b2.prev = bp;
  return b2;
}
function cureLocal(start, tris) {
  let p = start;
  do {
    const a = p.prev, b = p.next.next;
    if (!same(a, b) && crosses(a, p, p.next, b) && locallyInside(a, b) && locallyInside(b, a)) { tris.push(a.i, p.i, b.i); unlink(p); unlink(p.next); p = start = b; }
    p = p.next;
  } while (p !== start);
  return filterPoints(p);
}
function splitEarcut(start, tris) {
  let a = start;
  do {
    for (let b = a.next.next; b !== a.prev; b = b.next) if (a.i !== b.i && validDiagonal(a, b)) {
      let c = splitPolygon(a, b);
      a = filterPoints(a, a.next); c = filterPoints(c, c.next);
      earcutLinked(a, tris, 0); earcutLinked(c, tris, 0);
      return;
    }
    a = a.next;
  } while (a !== start);
}
function earcutLinked(ear, tris, pass) {
  if (!ear) return;
  let stop = ear, guard = 0;
  while (ear.prev !== ear.next && guard++ < 100000) {
    const prev = ear.prev, next = ear.next;
    if (isEar(ear)) { tris.push(prev.i, ear.i, next.i); unlink(ear); ear = next.next; stop = next.next; continue; }
    ear = next;
    if (ear === stop) {
      if (pass === 0) earcutLinked(filterPoints(ear), tris, 1);
      else if (pass === 1) { ear = cureLocal(filterPoints(ear), tris); earcutLinked(ear, tris, 2); }
      else if (pass === 2) splitEarcut(ear, tris);
      break;
    }
  }
}
function leftmost(start) { let p = start, l = start; do { if (p.x < l.x || (p.x === l.x && p.y < l.y)) l = p; p = p.next; } while (p !== start); return l; }
const sectorContains = (m, p) => area(m.prev, m, p.prev) < 0 && area(p.next, m, m.next) < 0;
function holeBridge(hole, outer) {
  let p = outer, qx = -Infinity, m = null;
  const hx = hole.x, hy = hole.y;
  do {
    if (hy <= p.y && hy >= p.next.y && p.next.y !== p.y) {
      const x = p.x + ((hy - p.y) * (p.next.x - p.x)) / (p.next.y - p.y);
      if (x <= hx && x > qx) { qx = x; m = p.x < p.next.x ? p : p.next; if (x === hx) return m; }
    }
    p = p.next;
  } while (p !== outer);
  if (!m) return null;
  const stop = m, mx = m.x, my = m.y;
  let tanMin = Infinity;
  p = m;
  do {
    if (hx >= p.x && p.x >= mx && hx !== p.x && inTri(hy < my ? hx : qx, hy, mx, my, hy < my ? qx : hx, hy, p.x, p.y)) {
      const tan = Math.abs(hy - p.y) / (hx - p.x);
      if (locallyInside(p, hole) && (tan < tanMin || (tan === tanMin && (p.x > m.x || (p.x === m.x && sectorContains(m, p)))))) { m = p; tanMin = tan; }
    }
    p = p.next;
  } while (p !== stop);
  return m;
}
export function earcut(data, holes = []) {
  const outerLen = holes.length ? holes[0] * 2 : data.length, tris = [];
  let outer = linked(data, 0, outerLen, true);
  if (!outer || outer.next === outer.prev) return tris;
  if (holes.length) {
    const queue = [];
    for (let k = 0; k < holes.length; k++) {
      const l = linked(data, holes[k] * 2, k + 1 < holes.length ? holes[k + 1] * 2 : data.length, false);
      if (!l) continue;
      if (l === l.next) l.steiner = true;
      queue.push(leftmost(l));
    }
    queue.sort((a, b) => a.x - b.x || a.y - b.y);
    for (const h of queue) {
      const bridge = holeBridge(h, outer);
      if (!bridge) continue;
      const rev = splitPolygon(bridge, h);
      filterPoints(rev, rev.next);
      outer = filterPoints(bridge, bridge.next);
    }
  }
  earcutLinked(outer, tris, 0);
  return tris;
}

/* ----- a house's style: which of the five kinds it is (0 Gründerzeit/Altbau, 1 Gemeindebau, 2 Nachkrieg, 3 Glas,
   4 Hof, Gewerbe and the low houses of the outskirts and the country) and its plaster, from where it stands, how
   high it is and a number of its own (as site/boden.mjs styleOf, its zones) ----- */
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
/* the kinds of houses (their pictures and measures: KINDS in site/fassaden.mjs, in this order) and each kind's
   plasters; the last list is the limestone of a French street (kind 0 there) */
export const KIND_NAMES = ["gruenderzeit", "gemeindebau", "nachkrieg", "glas", "hof", "jugendstil", "barock", "backstein", "stein", "alpin", "mediterran", "halle"];
const PLASTER = [
  ["#D9CCB2", "#E0D5C2", "#C9BEA8", "#DCC08E", "#C4AE8C", "#E3D9C6", "#CFB89C", "#B9AD9A", "#E2CB8A", "#D3AE98", "#BCC6AE", "#ADA79E", "#E0CDA6", "#C99A7A", "#D6B77A", "#E4C06C", "#DDB7A0", "#C3CDB6", "#B8B6B0", "#E6C4A4", "#D8CFBA"],
  ["#D0B58E", "#C8B293", "#C2BFB5", "#C59C76", "#B26A54", "#D3C39C", "#D8B98A", "#E0CFA0", "#B9C2A0", "#C4876A"],
  ["#D1CEC5", "#C9BAA2", "#D1B9A8", "#D7D5CD", "#BFC5BE", "#D5CAAE", "#C6CCD0", "#DCD2B8", "#CDBFB0"],
  ["#527389", "#3E4750", "#6B8292", "#4A6670", "#3F6E5E", "#7A6248", "#8E9AA3", "#3A5A80", "#5C7F78", "#6A7078"],
  ["#E8E4DA", "#DFD1A8", "#D8D6CF", "#E3D3BC", "#CFC8BA", "#D9C9B0", "#E6DCC4", "#D4C4A4"],
  ["#E6E0D0", "#D9D3BE", "#CBD3C0", "#E3D6B5", "#D7C9B8", "#C9D2D6", "#E9E4D8", "#D6CFA8"],
  ["#E9D9A6", "#E3C58E", "#D9A48A", "#E6E1D3", "#C7D0B8", "#D8B36E", "#C9B8A6", "#E2B79A", "#BFC9D0", "#EBDDB8"],
  ["#9C4A38", "#8A3F32", "#A85A3C", "#B5764A", "#6E3B30", "#C08A5A", "#7A4A3A", "#B89A6A", "#93503C", "#A4674A"],
  ["#D8CDB8", "#C9B99C", "#B9744F", "#A8A39A", "#8C8A85", "#D2C4A8", "#9A6B4A", "#BDB5A6", "#C7A27E"],
  ["#F0EBDF", "#E8E0CC", "#EDE6D6", "#E3DAC6", "#F2EEE4", "#E9DFC8"],
  ["#E6D2A8", "#E3C9A0", "#D9B38A", "#E8DDC6", "#D8A683", "#E9E2D0", "#D6BE8E", "#E2B98E", "#EAD9B0", "#DDC7A6"],
  ["#B8BCC0", "#9AA3A8", "#C9C6BC", "#A14B3A", "#7F8A93", "#C8CCD0", "#A9AFA6", "#B9A88E"],
  ["#E3D9C3", "#D9CDB4", "#E8DFCB", "#CFC3A8", "#DDD2BA", "#E6DAC0"],
].map((l) => l.map(hexRgb));
// a number between 0 and 1 from a house's number, another for every salt
const hash = (n, salt) => { let x = Math.imul((n | 0) + salt * 7919, 2654435761); x ^= x >>> 15; x = Math.imul(x, 2246822519); x ^= x >>> 13; return (x >>> 0) / 4294967296; };
const pick = (list, u) => { let t = 0; for (const e of list) t += e[e.length - 1]; let x = u * t; for (const e of list) { x -= e[e.length - 1]; if (x < 0) return e; } return list[list.length - 1]; };
/* where in the world a cell lies, for the houses outside Austria: the Mediterranean, France, the north-west (brick),
   the Alps, the rest of Europe, the rest of the world */
export function regionOf(lng, lat) {
  if (!(lng > -11 && lng < 40 && lat > 30 && lat < 72)) return "int";
  if (lat < 44.6) return "med";
  if (lat >= 45.8 && lat < 47.9 && lng >= 5.9 && lng < 14.5) return "alp";
  if (lng >= -5 && lng < 7.5 && lat < 50.9) return "fr";
  if (lat >= 50) return "nw";
  return "ce";
}
// what stands where, of the houses between the low ones and the towers: [kind, weight] by zone or region
const MID = {
  guertel: [[0, 46], [5, 12], [6, 8], [1, 6], [2, 12], [7, 6], [8, 5], [10, 2]],
  wien: [[0, 22], [1, 20], [2, 20], [5, 5], [7, 11], [8, 9], [6, 3], [10, 2]],
  stadt: [[6, 30], [0, 22], [5, 6], [2, 14], [1, 6], [9, 8], [8, 6], [7, 4], [10, 3]],
  stadtwest: [[6, 28], [9, 24], [0, 16], [2, 12], [5, 5], [8, 6], [1, 4], [10, 3]],
  west: [[2, 36], [9, 26], [8, 14], [6, 12], [0, 10]],
  land: [[2, 40], [8, 14], [0, 16], [1, 10], [7, 6], [6, 12]],
  nw: [[7, 34], [0, 22], [2, 16], [8, 10], [5, 4], [6, 5], [1, 5], [10, 2]],
  fr: [[0, 50], [10, 14], [6, 10], [2, 10], [5, 6], [8, 6], [7, 4]],
  med: [[10, 50], [6, 16], [0, 10], [2, 12], [8, 8], [5, 4]],
  alp: [[9, 30], [6, 18], [0, 14], [2, 16], [8, 10], [5, 5], [10, 3], [7, 4]],
  ce: [[0, 36], [6, 14], [5, 8], [2, 16], [1, 6], [7, 8], [8, 8], [10, 4]],
  int: [[7, 26], [2, 24], [8, 16], [0, 12], [10, 8], [1, 4], [5, 4], [6, 6]],
};
const LOW = {
  guertel: [[4, 70], [7, 15], [6, 15]], wien: [[4, 62], [7, 16], [9, 8], [6, 8], [10, 6]], stadt: [[4, 45], [6, 30], [9, 15], [7, 10]],
  stadtwest: [[9, 60], [4, 20], [6, 20]], west: [[9, 72], [4, 18], [6, 10]], land: [[4, 62], [9, 16], [6, 14], [10, 8]],
  nw: [[7, 46], [4, 38], [6, 10], [8, 6]], fr: [[4, 40], [10, 30], [6, 20], [7, 10]], med: [[10, 72], [4, 14], [6, 14]],
  alp: [[9, 66], [4, 18], [6, 16]], ce: [[4, 55], [6, 18], [7, 12], [9, 8], [10, 7]], int: [[4, 40], [7, 28], [10, 18], [8, 14]],
};
const LOW_H = { guertel: 6.5, wien: 8.5, stadt: 7, stadtwest: 8, west: 12, land: 11, alp: 9.5 };
// the kind of a house: h its height, n its number, A its footprint in square metres
function kindOf(key, h, n, A) {
  const u = hash(n, 1), u2 = hash(n, 2);
  const tall = key === "guertel" ? h >= 40 || (h >= 28 && u2 < 0.05) : key === "wien" ? h >= 34 : h >= 30;
  if (tall) return u < 0.62 ? 3 : u < 0.84 ? 8 : 2;
  if (h < (LOW_H[key] || 8.5)) return h < 9 && A >= 320 && u2 < 0.78 ? 11 : pick(LOW[key] || LOW.ce, u)[0];
  return pick(MID[key] || MID.ce, u)[0];
}
function styleOf(key, h, n, col, A) {
  const kind = kindOf(key, h, n, A), list = PLASTER[kind === 0 && key === "fr" ? 12 : kind], c = col || list[Math.floor(hash(n, 3) * list.length)];
  // (no two neighbours the same: each house a little lighter or darker, a little warmer or cooler)
  const k = 0.94 + 0.12 * hash(n, 4), t = col ? 0 : 0.05 * (hash(n, 5) - 0.5);
  return { kind, r: Math.min(1, c[0] * k * (1 + t)), g: Math.min(1, c[1] * k), b: Math.min(1, c[2] * k * (1 - t)), seed: ((n * 2654435761) >>> 0) / 4294967296 };
}

/* ----- the roofs. A roof's corner is four numbers as before: x, y, the height of the eave, and one number that is 0
   for a plain top, 1 for a floating part's underside, and else holds what the corner is of (ROOF), twelve bits of
   colour (of a tiled, slated or sheet metal slope instead: which way its eave runs, in 256 steps of half a turn, and
   which of its material's colours, ROOF_PAL: so the courses and seams lie along the eave, each number exact) and how
   far this corner rises over the eave, in tenths of a metre. The layer lifts a corner by its
   rise only where the roofs are not wearing the photo: there every roof is the flat top at the eave's height it
   always was (site/fassaden.mjs ROOF_VS) ----- */
export const ROOF = { TILE: 1, SLATE: 2, ZINC: 3, COPPER: 4, FLAT: 5, FILL: 6, COPING: 7, BOX: 8, CHIMNEY: 9, GLASS: 10 };
const q4 = (v) => Math.max(0, Math.min(15, Math.round(v * 15)));
const pack = (type, c, rise) => type * 1048576 + ((q4(c[0]) << 8) | (q4(c[1]) << 4) | q4(c[2])) * 256 + Math.max(0, Math.min(255, Math.round(rise * 10)));
// (a slope: the eave's direction as an angle, the colour's place in its material's list)
const packSlope = (mat, ang, pal, rise) => mat * 1048576 + ((((Math.round((((ang % Math.PI) + Math.PI) % Math.PI) / Math.PI * 256) % 256) << 4) | pal) * 256) + Math.max(0, Math.min(255, Math.round(rise * 10)));
export function roofInfo(w) {
  if (w < 1.5) return { type: 0, under: w > 0.5, rise: 0, col: null };
  const type = Math.floor(w / 1048576), rem = w - type * 1048576, c = Math.floor(rem / 256);
  if (type <= ROOF.COPPER) return { type, under: false, rise: (rem - c * 256) / 10, col: ROOF_PAL[type - 1][c & 15], eave: ((c >> 4) / 256) * Math.PI };
  return { type, under: false, rise: (rem - c * 256) / 10, col: [(c >> 8) / 15, ((c >> 4) & 15) / 15, (c & 15) / 15] };
}
const riseOf = (w) => (w < 1.5 ? 0 : (w % 256) / 10);
const ROOF_COL = {
  1: ["#96513A", "#8A4936", "#A05A40", "#80483A", "#70423A", "#9A6048", "#864C3C"], 2: ["#4A4F57", "#3F444B", "#565A60", "#484C50"],
  3: ["#8E979C", "#9AA3A6", "#7F888D", "#A3A9A8"], 4: ["#6FA08C", "#7FB39B", "#5E9482"],
  gravel: ["#8F8C86", "#9A968E", "#A39E94"], felt: ["#4E4E50", "#5A595B", "#66625E"], sheet: ["#B9B8B2", "#C9C7C0", "#A9ABAA"], green: ["#6F7F54", "#7C8A5C"], terrace: ["#B98466", "#C29A7A", "#A8795E"],
};
for (const k in ROOF_COL) ROOF_COL[k] = ROOF_COL[k].map(hexRgb);
// the colours of tiles, slate, zinc and copper (up to eight each)
export const ROOF_PAL = [1, 2, 3, 4].map((k) => ROOF_COL[k]);
// the roofs a kind wears: [shape, material, weight]; fr, nw: where the streets' roofs are of zinc and slate
const SHAPES = [
  [["mansard", 2, 14], ["mansard", 3, 10], ["hip", 1, 34], ["hip", 2, 12], ["gable", 1, 16], ["flat", 0, 14]],
  [["hip", 1, 45], ["flat", 0, 38], ["gable", 1, 17]],
  [["flat", 0, 64], ["hip", 1, 12], ["hip", 3, 8], ["gable", 1, 10], ["shed", 3, 6]],
  [["flat", 0, 1]],
  [["gable", 1, 40], ["hip", 1, 20], ["shed", 3, 14], ["flat", 0, 18], ["halfhip", 1, 8]],
  [["mansard", 2, 32], ["hip", 1, 28], ["hip", 4, 12], ["mansard", 4, 6], ["flat", 0, 22]],
  [["hip", 1, 44], ["gable", 1, 22], ["mansard", 1, 14], ["hip", 4, 6], ["halfhip", 1, 14]],
  [["gable", 2, 28], ["flat", 0, 36], ["hip", 2, 12], ["mansard", 2, 12], ["gable", 1, 12]],
  [["flat", 0, 84], ["shed", 3, 16]],
  [["gable", 1, 44], ["gable", 2, 12], ["halfhip", 1, 30], ["hip", 1, 14]],
  [["hip", 1, 54], ["flat", 0, 34], ["gable", 1, 12]],
  [["gable", 3, 44], ["flat", 0, 40], ["shed", 3, 16]],
];
const SHAPES_FR = [["mansard", 3, 60], ["mansard", 2, 24], ["hip", 2, 6], ["flat", 0, 10]], SHAPES_NW = [["mansard", 2, 24], ["hip", 2, 26], ["gable", 2, 16], ["hip", 1, 14], ["flat", 0, 20]];
const T = (deg) => Math.tan((deg * Math.PI) / 180);
function roofOf(kind, key, n) {
  const u = hash(n, 11), v = hash(n, 12), w = hash(n, 13), old = kind === 0 || kind === 5 || kind === 6;
  const [shape, mat] = pick(old && key === "fr" ? SHAPES_FR : kind === 0 && key === "nw" ? SHAPES_NW : SHAPES[kind], u);
  const low = kind === 1 || kind === 2 || kind === 9 || kind === 10 || kind === 11;
  const r = { shape, mat, tan: 0, cap: 0, hb: 0, tanU: 0, parapet: 0, col: null, pal: 0, n };
  if (shape === "flat") {
    const sort = kind === 10 && w < 0.6 ? "terrace" : (kind === 8 || kind === 2 || kind === 3) && w < 0.1 ? "green" : w < 0.45 ? "gravel" : w < 0.75 ? "felt" : "sheet", l = ROOF_COL[sort];
    r.col = l[Math.floor(v * l.length)];
    r.parapet = kind === 2 || kind === 3 || kind === 8 || kind === 11 ? 0.45 + 0.6 * v : kind === 10 ? 0.7 + 0.3 * v : 0.25 + 0.3 * v;
    return r;
  }
  const l = ROOF_COL[mat];
  r.pal = Math.floor(v * l.length); r.col = l[r.pal];
  if (shape === "mansard") { r.tan = T(70); r.hb = 2.4 + 1.4 * w; r.tanU = T(14 + 8 * v); r.cap = r.hb + 1.1 + 1.3 * v; }
  else if (shape === "shed") { r.tan = T(8 + 6 * w); r.cap = 3.6; }
  else { r.tan = T(kind === 6 ? 44 + 8 * w : kind === 9 ? 21 + 6 * w : low ? 19 + 8 * w : 31 + 11 * w); r.cap = kind === 6 ? 8.5 : low ? 4.2 + 1.6 * v : 5.2 + 2.6 * v; }
  return r;
}
function inRing(pts, u, v) {
  let inside = false;
  for (let i = 0, n = pts.length, j = n - 1; i < n; j = i++) if ((pts[i].v > v) !== (pts[j].v > v) && u < ((pts[j].u - pts[i].u) * (v - pts[i].v)) / (pts[j].v - pts[i].v) + pts[i].u) inside = !inside;
  return inside;
}

// an interval of heights without what the neighbours cover
function minus(list, lo, hi) {
  const out = [];
  for (const iv of list) {
    if (hi <= iv[0] || lo >= iv[1]) out.push(iv);
    else { if (lo > iv[0] + 0.05) out.push([iv[0], lo]); if (hi < iv[1] - 0.05) out.push([hi, iv[1]]); }
  }
  return out;
}

/* a cell's mesh.
   cell: { grid: "deg" (millionths of a degree) or "tile" (the tiles' grid GRID, y to the south), ax, ay: its anchor in
   mercator metres (x east, y north), cl: cos of its latitude, zone, parts: [{ r: [ring, ring ...] each a flat list
   of whole numbers x, y (not closed), h, b: top and base in metres, n: a number of its own, col: [r, g, b] or null,
   cut: for a house in pieces along the tiles' edges, per ring which edges are a cut (no wall there) }] }
   -> { walls: Float32Array, 16 numbers a wall (x0, y0, x1, y1 in metres from the anchor; base, top, the part's top,
        the run's length; red, green, blue, kind; the house's number, the wall's, where the run begins, 0),
        roofs: Float32Array, 4 a corner (x, y, height, 0 a top or 1 an underside), the tops up to 7 m first,
        feet: Float32Array, 5 a wall that stands on the ground (x0, y0, x1, y1, 1 with a ground floor of shops),
        chunks: { walls, feet, low, high }: each a list of [first, count, x, y, reach, height] (see below), stats } */
export function build(cell) {
  const { grid, ax, ay, cl, zone } = cell, parts = cell.parts;
  // (where the cell lies: what is built there, by Austria's zones and outside it by the part of the world)
  const lng = cell.lng ?? (ax / EARTH) * 360 - 180, lat = cell.lat ?? (Math.atan(Math.sinh(Math.PI * (1 + (2 * ay) / EARTH))) * 180) / Math.PI;
  const key = zone === "ausland" ? regionOf(lng, lat) : zone === "stadt" && lng < 13.9 && lat > 46.6 && lat < 47.75 ? "stadtwest" : zone;
  const mx = grid === "deg" ? (X) => ((X / 1e6 + 180) / 360) * EARTH - ax : (X) => (X / GRID) * EARTH - ax;
  const my = grid === "deg" ? (Y) => -mercY(Y / 1e6) * EARTH - ay : (Y) => -(Y / GRID) * EARTH - ay;
  const stats = { parts: parts.length, edges: 0, walls: 0, hidden: 0, trimmed: 0, twice: 0, cut: 0, runs: 0, roofTris: 0 };
  // the rings in metres, the outer one counter-clockwise (the house to the left of every edge), holes clockwise
  const edges = new Map();
  for (let pi = 0; pi < parts.length; pi++) {
    const p = parts[pi];
    p.R = [];
    p.area = 0;
    for (let ri = 0; ri < p.r.length; ri++) {
      let ints = p.r[ri], cut = p.cut?.[ri] || null;
      const n = ints.length >> 1;
      if (n < 3) continue;
      let m = new Float64Array(n * 2), a = 0;
      for (let i = 0; i < n; i++) { m[i * 2] = mx(ints[i * 2]); m[i * 2 + 1] = my(ints[i * 2 + 1]); }
      for (let i = 0, j = n - 1; i < n; j = i++) a += m[j * 2] * m[i * 2 + 1] - m[i * 2] * m[j * 2 + 1];
      if ((a < 0) === (ri === 0)) {
        // (turned round: the cut of the edge from corner i to i+1 goes with it)
        const ints2 = new Array(n * 2), m2 = new Float64Array(n * 2), cut2 = cut ? new Uint8Array(n) : null;
        for (let i = 0; i < n; i++) { const s = n - 1 - i; ints2[i * 2] = ints[s * 2]; ints2[i * 2 + 1] = ints[s * 2 + 1]; m2[i * 2] = m[s * 2]; m2[i * 2 + 1] = m[s * 2 + 1]; if (cut) cut2[i] = cut[(s - 1 + n) % n]; }
        ints = ints2; m = m2; cut = cut2;
      }
      if (ri === 0) p.area = Math.abs(a) * 0.5 * cl * cl;
      p.R.push({ ints, m, n, cut });
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, k = ints[i * 2] + "," + ints[i * 2 + 1] + "," + ints[j * 2] + "," + ints[j * 2 + 1];
        const l = edges.get(k);
        if (l) l.push(pi); else edges.set(k, [pi]);
        stats.edges++;
      }
    }
  }
  // which parts touch, and along how many metres: a small or floating part takes its house's style
  const touch = parts.map(() => new Map());
  for (let pi = 0; pi < parts.length; pi++) for (const R of parts[pi].R) for (let i = 0; i < R.n; i++) {
    const j = (i + 1) % R.n, back = edges.get(R.ints[j * 2] + "," + R.ints[j * 2 + 1] + "," + R.ints[i * 2] + "," + R.ints[i * 2 + 1]);
    if (!back) continue;
    const len = Math.hypot(R.m[j * 2] - R.m[i * 2], R.m[j * 2 + 1] - R.m[i * 2 + 1]) * cl;
    for (const q of back) if (q !== pi) touch[pi].set(q, (touch[pi].get(q) || 0) + len);
  }
  // the houses: the tiles hand a house out in pieces (the same hid, or without one the same number and heights);
  // its kind, plaster and roof are the house's, whatever the pieces. (Vienna's model has no houses, only parts: there a part
  // under 110 m2, a wing or a roof's step, takes the style of the part it stands against, see below)
  const houses = new Map();
  for (let pi = 0; pi < parts.length; pi++) {
    const p = parts[pi];
    if (!p.R.length) continue;
    const k = p.hid ?? (grid === "tile" ? p.n + ":" + p.h + ":" + p.b : "p" + pi);
    let G = houses.get(k);
    if (!G) houses.set(k, (G = { parts: [], A: 0, major: false, style: null }));
    G.parts.push(p); G.A += p.area; p.G = G;
  }
  for (const G of houses.values()) { const p = G.parts[0]; G.style = styleOf(key, p.h, p.n, p.col, G.A); G.major = p.b < 0.5 && G.A >= (grid === "deg" ? 110 : 40); for (const q of G.parts) q.style = G.style; }
  const major = parts.map((p) => !!p.G && p.G.major);
  for (const p of parts) if (!p.style) p.style = styleOf(key, p.h, p.n, p.col, p.area || 0);
  for (let round = 0; round < 2; round++) for (let pi = 0; pi < parts.length; pi++) {
    if (major[pi]) continue;
    let best = -1, bestLen = 0;
    for (const [q, len] of touch[pi]) { const l = len * (major[q] ? 4 : 1); if (l > bestLen) { bestLen = l; best = q; } }
    if (best >= 0) parts[pi].style = parts[best].style;
  }
  // the walls: each edge's heights without what a neighbour on the other side covers and without what an earlier
  // part already draws in the same plane; the straight pieces of a facade with the same heights are one run
  const W = [];
  const shown = (pi, R, i) => {
    if (R.cut && R.cut[i]) { stats.cut++; return null; }
    const p = parts[pi], j = (i + 1) % R.n, a = R.ints[i * 2] + "," + R.ints[i * 2 + 1], b = R.ints[j * 2] + "," + R.ints[j * 2 + 1];
    let list = [[p.b, p.h]];
    const back = edges.get(b + "," + a);
    // (a ring that goes out along an edge and back: a notch without a width, no wall on either side)
    if (back && back.includes(pi)) { stats.hidden++; return null; }
    if (back) for (const q of back) list = minus(list, parts[q].b, parts[q].h);
    const twin = edges.get(a + "," + b);
    // (a ring that runs along the same edge twice: its wall once)
    if (twin.length > 1 && twin.indexOf(pi) !== twin.lastIndexOf(pi)) { p.done ||= new Set(); if (p.done.has(a + "," + b)) { stats.twice++; return null; } p.done.add(a + "," + b); }
    if (twin.length > 1) for (const q of twin) if (q < pi) { const n0 = list.length; list = minus(list, parts[q].b, parts[q].h); if (list.length !== n0 || !list.length) stats.twice++; }
    if (!list.length) { stats.hidden++; return null; }
    if (list.length !== 1 || list[0][0] !== p.b || list[0][1] !== p.h) stats.trimmed++;
    return list;
  };
  const runs = [], F = [], q = (v) => Math.round(v * 20);
  for (let pi = 0; pi < parts.length; pi++) {
    const p = parts[pi], S = p.style;
    for (const R of p.R) {
      const n = R.n, lists = new Array(n), keys = new Array(n), dir = new Float64Array(n * 2), len = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, dx = R.m[j * 2] - R.m[i * 2], dy = R.m[j * 2 + 1] - R.m[i * 2 + 1], l = Math.hypot(dx, dy);
        len[i] = l * cl; dir[i * 2] = l ? dx / l : 0; dir[i * 2 + 1] = l ? dy / l : 0;
        lists[i] = len[i] > 0.02 ? shown(pi, R, i) : null;
        keys[i] = lists[i] ? lists[i].map((v) => v[0].toFixed(1) + ":" + v[1].toFixed(1)).join("|") : "";
      }
      // (where a wall reaches the part's top and stands free there: the roof's eave, see the roofs below)
      R.top = new Uint8Array(n);
      for (let i = 0; i < n; i++) if (lists[i] && lists[i][lists[i].length - 1][1] >= p.h - 0.05) R.top[i] = 1;
      // (a run goes on over a corner of less than 14 degrees between two edges with the same heights)
      const joins = (i) => { const h = (i - 1 + n) % n; return !!lists[i] && keys[i] === keys[h] && dir[i * 2] * dir[h * 2] + dir[i * 2 + 1] * dir[h * 2 + 1] > 0.97; };
      let start = 0;
      while (start < n && joins(start)) start++;
      const closed = start === n;
      if (closed) start = 0;
      for (let k = 0; k < n;) {
        const i0 = (start + k) % n;
        if (!lists[i0]) { k++; continue; }
        let m = 1, total = len[i0];
        while (k + m < n && joins((start + k + m) % n)) { total += len[(start + k + m) % n]; m++; }
        const segs = [];
        for (let e = 0; e < m; e++) { const i = (start + k + e) % n, j = (i + 1) % n; segs.push(R.m[i * 2], R.m[i * 2 + 1], R.m[j * 2], R.m[j * 2 + 1], len[i]); }
        const iE = (start + k + m - 1) % n, jE = (iE + 1) % n;
        runs.push({ p, S, list: lists[i0], key: keys[i0] + "/" + S.seed, segs, total, closed, sx: R.m[i0 * 2], sy: R.m[i0 * 2 + 1], ex: R.m[jE * 2], ey: R.m[jE * 2 + 1],
          d0x: dir[i0 * 2], d0y: dir[i0 * 2 + 1], d1x: dir[iE * 2], d1y: dir[iE * 2 + 1], next: null, led: false });
        k += m;
      }
    }
  }
  // a facade in pieces (a house cut along the tiles' edges, a part and its bay window in one plane): the runs that
  // meet end to start in one line with the same heights and the same house go on as one
  const byStart = new Map();
  for (const r of runs) { if (r.closed) continue; const k = q(r.sx) + "," + q(r.sy) + "/" + r.key, l = byStart.get(k); if (l) l.push(r); else byStart.set(k, [r]); }
  for (const r of runs) {
    if (r.closed) continue;
    const l = byStart.get(q(r.ex) + "," + q(r.ey) + "/" + r.key);
    if (!l) continue;
    const c = l.find((c) => c !== r && !c.led && r.d1x * c.d0x + r.d1y * c.d0y > 0.97);
    if (c) { r.next = c; c.led = true; stats.joined = (stats.joined || 0) + 1; }
  }
  const emit = (head) => {
    let total = 0, n = 0;
    for (let r = head; r && n < 4096; r = r.next, n++) { total += r.total; r.done = true; if (r.next === head) break; }
    // (the wall's own number: from its place, so the same wall has the same lit windows whoever draws it)
    const wn = (((Math.round(head.sx * 7.3) * 73856093) ^ (Math.round(head.sy * 7.3) * 19349663)) >>> 0) / 4294967296, S = head.S;
    let u0 = 0, m = 0;
    for (let r = head; r && m < n; r = r.next, m++) {
      for (let e = 0; e < r.segs.length; e += 5) {
        const gnd = r.p.g || 0;
        for (const iv of r.list) {
          W.push(r.segs[e], r.segs[e + 1], r.segs[e + 2], r.segs[e + 3], iv[0], iv[1], r.p.h, total, S.r, S.g, S.b, S.kind, S.seed, wn, u0, gnd); stats.walls++;
          // (a wall that stands on the ground: its foot on the pavement, see fassaden.mjs FOOT; flat ground only)
          if (gnd === 0 && iv[0] < 0.6 && r.segs[e + 4] >= 0.8) F.push(r.segs[e], r.segs[e + 1], r.segs[e + 2], r.segs[e + 3], S.kind !== 4 && S.kind !== 9 && S.kind !== 11 && iv[1] - iv[0] > 6 ? 1 : 0.3);
        }
        u0 += r.segs[e + 4];
      }
    }
    stats.runs++;
  };
  for (const r of runs) if (!r.led && !r.done) emit(r);
  for (const r of runs) if (!r.done) emit(r);   // (a ring of runs that all follow one another)
  /* the roofs, house by house. A house has one rectangle (along the direction most of its walls run in) and its roof
     is a height over the eave at every point of it: the lowest of a few planes, one rising from each side of the
     rectangle that stands free (a hip; only two of them a gable; a steep and a shallow one a mansard), under a flat
     deck. Each of the house's pieces is cut along the lines where two planes meet, so the pieces of a house the
     tiles cut agree along the cut whatever the zoom, and where the roof ends over a wall that does not slope (a
     gable, a fire wall to the neighbour) the wall goes up to it. A house that is no rectangle, has a yard or
     floats keeps its flat top, with a parapet along the walls that stand free and what stands on a flat roof.
     The low tops (up to 7 m) apart from the others: from a driver's cab mostly those are in sight */
  const lowV = [], highV = [];
  stats.roofs = { flat: 0, hip: 0, gable: 0, halfhip: 0, mansard: 0, shed: 0 };
  stats.kinds = new Array(KIND_NAMES.length).fill(0);
  const roofHouse = (G) => {
    const P0 = G.parts[0], S = P0.style, V = P0.h > 7 ? highV : lowV, gz = P0.h + (P0.g || 0), wallC = [S.r, S.g, S.b], floating = P0.b > 0.3;
    stats.kinds[S.kind]++;
    let holes = false, C4 = 0, S4 = 0;
    for (const p of G.parts) {
      if (p.R.length > 1) holes = true;
      for (const R of p.R) for (let i = 0; i < R.n; i++) {
        if (R.cut && R.cut[i]) continue;
        const j = (i + 1) % R.n, dx = R.m[j * 2] - R.m[i * 2], dy = R.m[j * 2 + 1] - R.m[i * 2 + 1], a4 = 4 * Math.atan2(dy, dx), l = Math.hypot(dx, dy);
        C4 += l * Math.cos(a4); S4 += l * Math.sin(a4);
      }
    }
    // the rectangle: u along its longer side, v across, in metres
    const th = Math.atan2(S4, C4) / 4;
    let ex = Math.cos(th), ey = Math.sin(th);
    const ext = () => {
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (const p of G.parts) { const R = p.R[0]; for (let i = 0; i < R.n; i++) { const x = R.m[i * 2] * cl, y = R.m[i * 2 + 1] * cl, u = x * ex + y * ey, v = y * ex - x * ey; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; } }
      return [u0, u1, v0, v1];
    };
    let [u0, u1, v0, v1] = ext();
    if (v1 - v0 > u1 - u0) { [ex, ey] = [-ey, ex]; [u0, u1, v0, v1] = ext(); }
    const L2 = u1 - u0, W2 = v1 - v0, fill = G.A / Math.max(1, L2 * W2), spec = roofOf(S.kind, key, P0.n), n = P0.n;
    const loc = (R) => { const o = []; for (let i = 0; i < R.n; i++) { const x = R.m[i * 2] * cl, y = R.m[i * 2 + 1] * cl; o.push({ u: x * ex + y * ey, v: y * ex - x * ey, f: R.cut && R.cut[i] ? 2 : 1 }); } return o; };
    const put = (q, w) => V.push((q.u * ex - q.v * ey) / cl, (q.u * ey + q.v * ex) / cl, gz, w);
    const tri3 = (a, b, c, type, col, ra, rb, rc) => { put(a, pack(type, col, ra)); put(b, pack(type, col, rb)); put(c, pack(type, col, rc)); stats.roofTris++; };
    // (a standing face over the edge a to b, from the rises r0 up to ra and rb)
    const face = (a, b, type, col, r0, ra, rb) => { tri3(a, b, b, type, col, r0, r0, rb); if (ra > r0) tri3(a, b, a, type, col, r0, rb, ra); };
    const box = (cu, cv, hu, hv, r0, r1, type, col) => {
      const c = [{ u: cu - hu, v: cv - hv }, { u: cu + hu, v: cv - hv }, { u: cu + hu, v: cv + hv }, { u: cu - hu, v: cv + hv }];
      for (let i = 0; i < 4; i++) face(c[i], c[(i + 1) % 4], type, col, r0, r1, r1);
      tri3(c[0], c[1], c[2], type, col, r1, r1, r1); tri3(c[0], c[2], c[3], type, col, r1, r1, r1);
    };
    // (what stands on a roof stands on the house, whichever of its pieces: all four corners over one of them)
    let rings = null;
    const over = (u, v) => { rings ||= G.parts.map((p) => loc(p.R[0])); for (const q of rings) if (inRing(q, u, v)) return true; return false; };
    const fits = (cu, cv, hu, hv) => over(cu - hu, cv - hv) && over(cu + hu, cv - hv) && over(cu + hu, cv + hv) && over(cu - hu, cv + hv);
    const r = (i) => hash(n, 40 + i), one = !holes && !floating && (grid !== "deg" || G.major);
    const chimC = S.kind === 7 ? wallC.map((v) => v * 0.9) : [0.5 * wallC[0] + 0.30, 0.5 * wallC[1] + 0.21, 0.5 * wallC[2] + 0.17];
    // which sides of the rectangle stand free at the eave: the walls along each that reach the top unhidden
    const expo = [0, 0, 0, 0], tolV = Math.max(1, 0.15 * W2), tolU = Math.max(1, 0.1 * L2);
    for (const p of G.parts) {
      const R = p.R[0], q = loc(R);
      for (let i = 0; i < R.n; i++) {
        if (!R.top || !R.top[i] || q[i].f === 2) continue;
        const a = q[i], b = q[(i + 1) % R.n], du = b.u - a.u, dv = b.v - a.v, l = Math.hypot(du, dv), mu = (a.u + b.u) / 2, mv = (a.v + b.v) / 2;
        if (Math.abs(du) > 0.8 * l) { if (mv < v0 + tolV) expo[0] += l; else if (mv > v1 - tolV) expo[1] += l; }
        else if (Math.abs(dv) > 0.8 * l) { if (mu < u0 + tolU) expo[2] += l; else if (mu > u1 - tolU) expo[3] += l; }
      }
    }
    const open = [expo[0] >= 0.5 * L2, expo[1] >= 0.5 * L2, expo[2] >= 0.5 * W2, expo[3] >= 0.5 * W2];
    let planes = null;
    if (spec.shape !== "flat" && !holes && !floating && fill >= 0.56 && W2 >= 4.5 && G.A >= 20 && (grid !== "deg" || (G.major && fill >= 0.8 && G.A >= 50))) {
      // a plane: the height over the eave is a * u + b * v + c; from side s at the slope t, o higher
      const side = (s, t, o) => (s === 0 ? [0, t, o - t * v0, 0] : s === 1 ? [0, -t, o + t * v1, 0] : s === 2 ? [t, 0, o - t * u0, 1] : [-t, 0, o + t * u1, 1]);
      const pl = [];
      // (a ridge runs between two sides that slope: along the house where its long sides stand free, else across)
      const pair = (expo[0] + expo[1]) / L2 >= (expo[2] + expo[3]) / W2 ? [0, 1] : [2, 3], other = pair[0] === 0 ? [2, 3] : [0, 1], half = (pair[0] === 0 ? W2 : L2) / 2;
      if (spec.shape === "hip") { for (let s = 0; s < 4; s++) if (open[s]) pl.push(side(s, spec.tan, 0)); }
      else if (spec.shape === "mansard") { for (let s = 0; s < 4; s++) if (open[s]) pl.push(side(s, spec.tan, 0), side(s, spec.tanU, spec.hb * (1 - spec.tanU / spec.tan))); }
      else if (spec.shape === "shed") { const s = expo[pair[0]] >= expo[pair[1]] ? pair[0] : pair[1]; if (open[s]) pl.push(side(s, spec.tan, 0)); }
      else {
        for (const s of pair) if (open[s]) pl.push(side(s, spec.tan, 0));
        if (spec.shape === "halfhip" && pl.length) for (const s of other) if (open[s]) pl.push(side(s, spec.tan, 0.55 * Math.min(spec.cap, spec.tan * half)));
      }
      if (pl.length) { pl.push([0, 0, spec.cap, 0]); planes = pl; }
    }
    if (planes) {
      const before = V.length;
      const deckC = spec.col.map((v) => v * 0.8);
      for (const p of G.parts) {
        const ring = loc(p.R[0]);
        for (let i = 0; i < planes.length; i++) {
          // the part of the piece where plane i is the lowest: cut by every other plane's line (flags: 1 a wall, 2 a tile's cut, 0 a line of the roof)
          let poly = ring;
          for (let j = 0; j < planes.length && poly.length >= 3; j++) {
            if (j === i) continue;
            const A = planes[i][0] - planes[j][0], B = planes[i][1] - planes[j][1], C = planes[i][2] - planes[j][2];
            if (Math.abs(A) < 1e-9 && Math.abs(B) < 1e-9) { if (C > 0 || (C === 0 && j < i)) poly = []; continue; }
            const out = [];
            for (let k = 0; k < poly.length; k++) {
              const P = poly[k], Q = poly[(k + 1) % poly.length], gp = A * P.u + B * P.v + C, gq = A * Q.u + B * Q.v + C;
              if (gp <= 0) { out.push(P); if (gq > 0) { const t = gp / (gp - gq); out.push({ u: P.u + t * (Q.u - P.u), v: P.v + t * (Q.v - P.v), f: 0 }); } }
              else if (gq <= 0) { const t = gp / (gp - gq); out.push({ u: P.u + t * (Q.u - P.u), v: P.v + t * (Q.v - P.v), f: P.f }); }
            }
            poly = out;
          }
          if (poly.length < 3) continue;
          const flat = [];
          for (const q of poly) flat.push(q.u, q.v);
          let tris;
          try { tris = earcut(flat, []); } catch { tris = []; }
          const q = planes[i], hi = (P) => Math.max(0, q[0] * P.u + q[1] * P.v + q[2]), deck = i === planes.length - 1;
          // (the eave's direction: along the rectangle for its long sides' slopes, across for its ends')
          const ang = q[3] ? Math.atan2(ex, -ey) : Math.atan2(ey, ex);
          for (let t = 0; t < tris.length; t += 3) {
            const a = poly[tris[t]], b = poly[tris[t + 1]], c = poly[tris[t + 2]];
            if (deck) tri3(a, b, c, ROOF.FLAT, deckC, hi(a), hi(b), hi(c));
            else { put(a, packSlope(spec.mat, ang, spec.pal, hi(a))); put(b, packSlope(spec.mat, ang, spec.pal, hi(b))); put(c, packSlope(spec.mat, ang, spec.pal, hi(c))); stats.roofTris++; }
          }
          // (where the roof ends over a wall that does not slope, the wall goes up to it)
          for (let k = 0; k < poly.length; k++) {
            const a = poly[k];
            if (a.f !== 1) continue;
            const b = poly[(k + 1) % poly.length], ha = hi(a), hb = hi(b);
            if (Math.max(ha, hb) > 0.12) { if (hb >= ha) face(a, b, ROOF.FILL, wallC, 0, ha, hb); else face(b, a, ROOF.FILL, wallC, 0, hb, ha); }
          }
        }
      }
      if (V.length > before) {
        stats.roofs[spec.shape]++;
        // (chimneys)
        if (one && S.kind !== 3 && S.kind !== 8 && S.kind !== 11 && S.kind !== 2) {
          const hAt = (u, v) => { let h = Infinity; for (const q of planes) h = Math.min(h, q[0] * u + q[1] * v + q[2]); return Math.max(0, h); };
          for (let i = 0, m = G.A < 60 ? Math.floor(r(0) * 1.7) : 1 + Math.floor(r(0) * 1.5); i < m; i++) {
            const cu = u0 + L2 * (0.18 + 0.64 * r(1 + i)), cv = v0 + W2 * (0.3 + 0.4 * r(4 + i)), h = hAt(cu, cv);
            if (h > 0.9 && fits(cu, cv, 0.6, 0.6)) box(cu, cv, 0.28 + 0.2 * r(7 + i), 0.28, Math.max(0, h - 0.7), Math.min(25, h + 0.7 + 0.7 * r(10 + i)), ROOF.CHIMNEY, chimC);
          }
        }
        return;
      }
    }
    stats.roofs.flat++;
    // a flat top: a house that would wear tiles keeps their colour from above
    const lid = spec.col, par = spec.shape === "flat" ? spec.parapet : 0, copeC = [0.4 * wallC[0] + 0.45, 0.4 * wallC[1] + 0.44, 0.4 * wallC[2] + 0.43];
    for (const p of G.parts) {
      const flat = [], hs = [];
      for (let ri = 0; ri < p.R.length; ri++) { if (ri) hs.push(flat.length / 2); for (let i = 0; i < p.R[ri].n * 2; i++) flat.push(p.R[ri].m[i]); }
      let tris;
      try { tris = earcut(flat, hs); } catch { tris = []; }
      const w = pack(ROOF.FLAT, lid, 0), gp = p.h + (p.g || 0);
      for (let t = 0; t < tris.length; t += 3) {
        const a = tris[t] * 2, b = tris[t + 1] * 2, c = tris[t + 2] * 2;
        V.push(flat[a], flat[a + 1], gp, w, flat[b], flat[b + 1], gp, w, flat[c], flat[c + 1], gp, w);
        if (p.b > 0.3) V.push(flat[a], flat[a + 1], p.b + (p.g || 0), 1, flat[b], flat[b + 1], p.b + (p.g || 0), 1, flat[c], flat[c + 1], p.b + (p.g || 0), 1);
        stats.roofTris += p.b > 0.3 ? 2 : 1;
      }
      // (the parapet: a rim over every wall that stands free at the top)
      if (par > 0 && !floating && (grid !== "deg" || G.major)) for (const R of p.R) {
        const q = loc(R);
        for (let i = 0; i < R.n; i++) if (R.top && R.top[i] && q[i].f === 1) { const b = q[(i + 1) % R.n]; if (Math.hypot(b.u - q[i].u, b.v - q[i].v) >= 1.2) face(q[i], b, ROOF.COPING, copeC, 0, par, par); }
      }
    }
    // what stands on a flat roof: a lift's or a plant room's house, ventilation, skylights, chimneys
    if (one && fill >= 0.6 && L2 >= 7 && W2 >= 5) {
      const k = S.kind, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
      const stand = (bu, bv, hu, hv, r1, type, col) => { if (fits(bu, bv, hu + 0.4, hv + 0.4)) box(bu, bv, hu, hv, 0, r1, type, col); };
      if (k === 3 || k === 8 || (k === 2 && P0.h > 16)) stand(cu + (r(0) - 0.5) * 0.2 * L2, cv + (r(1) - 0.5) * 0.2 * W2, L2 * (k === 3 ? 0.2 + 0.1 * r(2) : 0.1 + 0.08 * r(2)), W2 * (0.16 + 0.1 * r(3)), 2.6 + 1.4 * r(4), ROOF.BOX, [0.45, 0.46, 0.48]);
      else if (k === 2 || k === 1) stand(cu + (r(0) - 0.5) * 0.5 * L2, cv + (r(1) - 0.5) * 0.3 * W2, 1.3, 1.5, 2.3, ROOF.BOX, [0.6, 0.6, 0.58]);
      if (k === 11 || ((k === 4 || k === 8 || k === 7) && r(5) < 0.4)) for (let i = 0, m = Math.max(1, Math.min(5, Math.floor(L2 / 5))); i < m; i++) stand(u0 + (L2 * (i + 0.5)) / m, cv, Math.min(1.1, (L2 / m) * 0.3), W2 * 0.2, 0.35, ROOF.GLASS, [0.5, 0.6, 0.66]);
      const units = k === 3 || k === 8 || k === 2 || k === 11 ? 1 + Math.floor(r(6) * 3) : k === 7 ? Math.floor(r(6) * 2) : 0;
      for (let i = 0; i < units; i++) stand(u0 + L2 * (0.15 + 0.7 * r(10 + i)), v0 + W2 * (r(14 + i) < 0.5 ? 0.2 : 0.8), 0.6 + 0.6 * r(18 + i), 0.45 + 0.35 * r(22 + i), 0.8 + 0.6 * r(26 + i), ROOF.BOX, [0.72, 0.74, 0.75]);
      if (k === 0 || k === 5 || k === 6 || k === 1 || k === 7 || k === 10 || k === 4) for (let i = 0, m = Math.floor(r(30) * 2.2); i < m; i++) stand(u0 + L2 * (0.2 + 0.6 * r(31 + i)), v0 + W2 * (0.25 + 0.5 * r(34 + i)), 0.32, 0.55, 1.0 + 0.6 * r(37 + i), ROOF.CHIMNEY, chimC);
    }
  };
  for (const G of houses.values()) roofHouse(G);
  // all of it sorted into 3 by 3 pieces of the cell, each with its middle, how far it reaches from there and how
  // high: the layer draws only the pieces the view holds
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < W.length; i += 16) { x0 = Math.min(x0, W[i], W[i + 2]); x1 = Math.max(x1, W[i], W[i + 2]); y0 = Math.min(y0, W[i + 1], W[i + 3]); y1 = Math.max(y1, W[i + 1], W[i + 3]); }
  const N = 3, kx = N / Math.max(1, x1 - x0 + 0.01), ky = N / Math.max(1, y1 - y0 + 0.01);
  const chunk = (x, y) => Math.max(0, Math.min(N - 1, Math.floor((y - y0) * ky))) * N + Math.max(0, Math.min(N - 1, Math.floor((x - x0) * kx)));
  // src: the numbers, stride: how many an item (a wall, a foot, a triangle), at: an item's place and height
  const sorted = (src, stride, at) => {
    const n = src.length / stride, of = new Uint8Array(n), count = new Array(N * N).fill(0), box = [];
    for (let c = 0; c < N * N; c++) box.push([Infinity, Infinity, -Infinity, -Infinity, 0]);
    for (let i = 0; i < n; i++) {
      const q = at(src, i * stride), c = chunk(q[0], q[1]), B = box[c];
      of[i] = c; count[c]++;
      if (q[2] < B[0]) B[0] = q[2]; if (q[3] < B[1]) B[1] = q[3]; if (q[4] > B[2]) B[2] = q[4]; if (q[5] > B[3]) B[3] = q[5]; if (q[6] > B[4]) B[4] = q[6];
    }
    const start = [], out = new Float32Array(src.length), table = [];
    let t = 0;
    for (let c = 0; c < N * N; c++) { start.push(t); t += count[c]; }
    const next = start.slice();
    for (let i = 0; i < n; i++) { const o = next[of[i]]++ * stride; for (let k = 0; k < stride; k++) out[o + k] = src[i * stride + k]; }
    for (let c = 0; c < N * N; c++) if (count[c]) { const B = box[c]; table.push([start[c], count[c], (B[0] + B[2]) / 2, (B[1] + B[3]) / 2, Math.hypot(B[2] - B[0], B[3] - B[1]) / 2 + 2, B[4]]); }
    return { out, table };
  };
  const seg = (d, i) => [(d[i] + d[i + 2]) / 2, (d[i + 1] + d[i + 3]) / 2, Math.min(d[i], d[i + 2]), Math.min(d[i + 1], d[i + 3]), Math.max(d[i], d[i + 2]), Math.max(d[i + 1], d[i + 3]), 0];
  const tri = (d, i) => [(d[i] + d[i + 4] + d[i + 8]) / 3, (d[i + 1] + d[i + 5] + d[i + 9]) / 3, Math.min(d[i], d[i + 4], d[i + 8]), Math.min(d[i + 1], d[i + 5], d[i + 9]), Math.max(d[i], d[i + 4], d[i + 8]), Math.max(d[i + 1], d[i + 5], d[i + 9]), Math.max(d[i + 2] + riseOf(d[i + 3]), d[i + 6] + riseOf(d[i + 7]), d[i + 10] + riseOf(d[i + 11]))];
  const walls = sorted(W, 16, (d, i) => { const q = seg(d, i); q[6] = Math.max(0, d[i + 5] + d[i + 15]); return q; }), feet = sorted(F, 5, seg), low = sorted(lowV, 12, tri), high = sorted(highV, 12, tri);
  const roofs = new Float32Array(low.out.length + high.out.length);
  roofs.set(low.out); roofs.set(high.out, low.out.length);
  // (a triangle is three corners: the tables count corners from the roofs' start)
  const lowT = low.table.map((t) => [t[0] * 3, t[1] * 3, t[2], t[3], t[4], t[5]]), highT = high.table.map((t) => [t[0] * 3 + low.out.length / 4, t[1] * 3, t[2], t[3], t[4], t[5]]);
  return { walls: walls.out, roofs, feet: feet.out, stats, chunks: { walls: walls.table, feet: feet.table, low: lowT, high: highT } };
}

/* ----- the map tiles' houses: MapLibre hands a house out in pieces, one per tile it reaches into (at every zoom
   above the tiles' last the tiles are cut again), each cut off a little beyond its tile's edge, so the pieces
   overlap. Each piece cut along its own tile's edge: then they meet without overlapping, and the cut edges get no
   wall (build joins the facade's pieces to one run again).
   rings: flat lists of whole numbers in GRID; X0, Y0, X1, Y1: the tile -> { r, cut } or null ----- */
export function cutRect(rings, X0, Y0, X1, Y1) {
  let inside = true;
  for (const ring of rings) for (let i = 0; i < ring.length && inside; i += 2) if (ring[i] < X0 || ring[i] > X1 || ring[i + 1] < Y0 || ring[i + 1] > Y1) inside = false;
  if (inside) return { r: rings, cut: null };
  const r = [], cut = [];
  for (const ring of rings) {
    // (Sutherland and Hodgman, one side of the tile after the other)
    let pts = ring;
    for (const [axis, lim, keepLess] of [[0, X0, false], [0, X1, true], [1, Y0, false], [1, Y1, true]]) {
      const inp = pts, n = inp.length >> 1; pts = [];
      const within = (i) => (keepLess ? inp[i * 2 + axis] <= lim : inp[i * 2 + axis] >= lim);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, a = within(i), b = within(j);
        if (a) pts.push(inp[i * 2], inp[i * 2 + 1]);
        if (a !== b) {
          const t = (lim - inp[i * 2 + axis]) / (inp[j * 2 + axis] - inp[i * 2 + axis]), o = Math.round(inp[i * 2 + 1 - axis] + t * (inp[j * 2 + 1 - axis] - inp[i * 2 + 1 - axis]));
          if (axis === 0) pts.push(lim, o); else pts.push(o, lim);
        }
      }
      if (pts.length < 6) break;
    }
    // (corners given twice out)
    const clean = [];
    for (let i = 0, n = pts.length >> 1; i < n; i++) { const h = (i - 1 + n) % n; if (pts[i * 2] !== pts[h * 2] || pts[i * 2 + 1] !== pts[h * 2 + 1]) clean.push(pts[i * 2], pts[i * 2 + 1]); }
    if (clean.length < 6) { if (!r.length) return null; continue; }
    const n = clean.length >> 1, c = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if ((clean[i * 2] === clean[j * 2] && (clean[i * 2] === X0 || clean[i * 2] === X1)) || (clean[i * 2 + 1] === clean[j * 2 + 1] && (clean[i * 2 + 1] === Y0 || clean[i * 2 + 1] === Y1))) c[i] = 1;
    }
    r.push(clean); cut.push(c);
  }
  return r.length ? { r, cut } : null;
}

// in a worker: a cell in, its mesh out (the arrays handed over, not copied)
if (typeof self !== "undefined" && typeof window === "undefined" && typeof self.postMessage === "function") {
  self.onmessage = (e) => {
    const { id, cell } = e.data;
    try { const m = build(cell); self.postMessage({ id, walls: m.walls, roofs: m.roofs, feet: m.feet, chunks: m.chunks, stats: m.stats }, [m.walls.buffer, m.roofs.buffer, m.feet.buffer]); }
    catch (err) { self.postMessage({ id, error: String(err) }); }
  };
}
