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
const PLASTER = [
  ["#D9CCB2", "#E0D5C2", "#C9BEA8", "#DCC08E", "#C4AE8C", "#E3D9C6", "#CFB89C", "#B9AD9A", "#E2CB8A", "#D3AE98", "#BCC6AE", "#ADA79E", "#E0CDA6", "#C99A7A", "#D6B77A"],
  ["#D0B58E", "#C8B293", "#C2BFB5", "#C59C76", "#B26A54", "#D3C39C"],
  ["#D1CEC5", "#C9BAA2", "#D1B9A8", "#D7D5CD", "#BFC5BE", "#D5CAAE"],
  ["#527389", "#3E4750", "#6B8292", "#4A6670"],
  ["#E8E4DA", "#DFD1A8", "#D8D6CF", "#E3D3BC", "#CFC8BA", "#D9C9B0"],
].map((l) => l.map(hexRgb));
function kindOf(zone, h, n) {
  const d10 = n % 10, d20 = n % 20;
  switch (zone) {
    case "guertel": return h >= 40 ? 3 : h >= 28 && d20 === 19 ? 3 : h < 6.5 ? 4 : d20 < 3 && h >= 10 && h < 32 ? 2 : d20 === 3 && h >= 11 && h < 28 ? 1 : 0;
    case "wien": return h >= 34 ? 3 : h < 8.5 ? 4 : d10 < 4 ? 0 : d10 < 7 ? 1 : 2;
    case "stadt": return h >= 30 ? 3 : d10 === 0 && h >= 12 ? 2 : h >= 7 ? 0 : 4;
    case "west": case "land": return h >= 30 ? 3 : h >= 13 ? 2 : 4;
    default: return h >= 30 ? 3 : h < 8.5 ? 4 : d10 < 5 ? 0 : d10 < 8 ? 2 : 1;
  }
}
function styleOf(zone, h, n, col) {
  const kind = kindOf(zone, h, n), list = PLASTER[kind], c = col || list[Math.floor(n / 7) % list.length], k = 0.96 + 0.08 * (((n >> 3) % 16) / 15);
  return { kind, r: Math.min(1, c[0] * k), g: Math.min(1, c[1] * k), b: Math.min(1, c[2] * k), seed: ((n * 2654435761) >>> 0) / 4294967296 };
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
  const major = parts.map((p) => p.b < 0.5 && p.area >= 40);
  for (const p of parts) p.style = styleOf(zone, p.h, p.n, p.col);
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
          if (gnd === 0 && iv[0] < 0.6 && r.segs[e + 4] >= 0.8) F.push(r.segs[e], r.segs[e + 1], r.segs[e + 2], r.segs[e + 3], S.kind < 3.5 && iv[1] - iv[0] > 6 ? 1 : 0.3);
        }
        u0 += r.segs[e + 4];
      }
    }
    stats.runs++;
  };
  for (const r of runs) if (!r.led && !r.done) emit(r);
  for (const r of runs) if (!r.done) emit(r);   // (a ring of runs that all follow one another)
  // the roofs: every part's top, a floating part's underside; the low tops (up to 7 m) apart from the others: from a
  // driver's cab only those are in sight
  const lowV = [], highV = [];
  for (const p of parts) {
    if (!p.R.length) continue;
    const flat = [], holes = [], V = p.h > 7 ? highV : lowV, gnd = p.g || 0;
    for (let ri = 0; ri < p.R.length; ri++) { if (ri) holes.push(flat.length / 2); for (let i = 0; i < p.R[ri].n * 2; i++) flat.push(p.R[ri].m[i]); }
    let tris;
    try { tris = earcut(flat, holes); } catch { tris = []; }
    for (let t = 0; t < tris.length; t += 3) {
      const a = tris[t] * 2, b = tris[t + 1] * 2, c = tris[t + 2] * 2;
      V.push(flat[a], flat[a + 1], p.h + gnd, 0, flat[b], flat[b + 1], p.h + gnd, 0, flat[c], flat[c + 1], p.h + gnd, 0);
      if (p.b > 0.3) V.push(flat[a], flat[a + 1], p.b + gnd, 1, flat[b], flat[b + 1], p.b + gnd, 1, flat[c], flat[c + 1], p.b + gnd, 1);
      stats.roofTris += p.b > 0.3 ? 2 : 1;
    }
  }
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
  const tri = (d, i) => [(d[i] + d[i + 4] + d[i + 8]) / 3, (d[i + 1] + d[i + 5] + d[i + 9]) / 3, Math.min(d[i], d[i + 4], d[i + 8]), Math.min(d[i + 1], d[i + 5], d[i + 9]), Math.max(d[i], d[i + 4], d[i + 8]), Math.max(d[i + 1], d[i + 5], d[i + 9]), d[i + 2]];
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
