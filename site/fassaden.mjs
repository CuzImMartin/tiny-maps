/* ---------- the houses of the look Realistisch: one layer of our own, one material ----------
   Until now a house was four of MapLibre's extrusion layers on one footprint (ground floor, patterned wall,
   parapet, roof lid), its windows a picture tiled along each ring from wherever the tile cut it. That cannot be
   made free of seams: a house in two tiles is drawn by both, each with its own start of the picture; the parts of
   Vienna's building model share walls and stand in front of each other, each with its own window grid.
   Here every wall is drawn once (site/fassaden-bau.mjs works the cells out, in a worker), and the facade is laid
   out from the wall's own measures, from pictures this file draws itself once (BAKE_FS): whole windows between its corners, whole storeys
   under its cornice, a ground floor with shop fronts and gates, the plinth and the shade at the foot of the wall,
   lit by the sun of the hour, with lit rooms and shop windows toward the night and the haze of the distance.
   The kinds: Gruenderzeit/Altbau, Gemeindebau, Nachkrieg, Glas, Hof and Gewerbe.
   One instanced draw call for a cell's walls, one for its roofs, and close up one for the shade at the walls' feet. */
const ver = new URL(import.meta.url).search;
const BAU = new URL("./fassaden-bau.mjs" + ver, import.meta.url).href;
const { zoneAt } = await import(new URL("./boden.mjs" + ver, import.meta.url).href);
const { GRID, cutRect } = await import(BAU);
const EARTH = 40075016.686, R = Math.PI / 180;
const mercX = (lng) => (lng + 180) / 360, mercY = (lat) => (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;
const CELL = GRID / 2 ** 15;   // a cell of the tiles' houses: a tile of zoom 15, about 800 m in Wien

const HEAD = `#version 300 es
precision highp float;
uniform mat4 u_m; uniform float u_invE; uniform float u_mpm; uniform float u_cl; uniform vec3 u_cam;
`;
const WALL_VS = HEAD + `in vec4 a_seg; in vec4 a_dim; in vec4 a_col; in vec4 a_sty;
out vec2 v_uz; out vec3 v_rel; flat out vec4 v_w; flat out vec4 v_col; flat out vec3 v_sty; flat out vec2 v_n;
flat out vec4 v_lay; flat out vec4 v_lay2; flat out vec4 v_lay3;
void main() {
  float s = float(gl_VertexID & 1), t = float(gl_VertexID >> 1);
  vec2 d = a_seg.zw - a_seg.xy; float l = length(d);
  vec2 n = vec2(d.y, -d.x) / max(l, 1e-6);
  // (a wall seen from behind is not drawn: the camera on the house's side of its plane)
  if (dot(n, a_seg.xy - u_cam.xy) >= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 p = mix(a_seg.xy, a_seg.zw, s); float z = mix(a_dim.x, a_dim.y, t);
  float gnd = a_sty.w;
  float zDraw = z + gnd - ((gnd != 0.0 && a_dim.x < 0.6 && t < 0.5) ? 5.0 : 0.0);
  gl_Position = u_m * vec4(p.x * u_invE, -p.y * u_invE, zDraw * u_mpm, 1.0);
  v_uz = vec2(a_sty.z + s * l * u_cl, z);
  v_rel = vec3((p - u_cam.xy) * u_cl, zDraw - u_cam.z);
  v_w = a_dim; v_col = a_col; v_sty = a_sty.xyz; v_n = n;
  // the wall's own measures, once per wall: a ground floor where it stands on the street and is high enough, the
  // cornice where it reaches the part's top, between them whole storeys, along it whole bays between two piers
  int kind = int(a_col.a + 0.5);
  float z0 = a_dim.x, z1 = a_dim.y, len = a_dim.w;
  bool ground = z0 < 0.6, top = z1 > a_dim.z - 0.05;
  float egH = kind == 0 ? 4.4 : kind == 3 ? 4.6 : 3.5;
  float eg = (ground && kind != 4 && z1 - z0 > egH + 2.4) ? egH : 0.0;
  float cor = top ? (kind == 0 ? 0.55 : kind == 3 ? 0.22 : 0.32) : 0.0;
  float lo = z0 + eg + ((kind == 4 && ground) ? 0.4 : 0.0), hi = z1 - cor;
  float shN = kind == 0 ? 3.7 : kind == 1 ? 3.1 : kind == 2 ? 2.95 : kind == 3 ? 3.6 : 2.9;
  float rows = floor((hi - lo) / shN + 0.35), sh = (hi - lo) / max(rows, 1.0);
  float bayN = kind == 0 ? 2.45 + 0.5 * fract(a_sty.x * 7.31) : kind == 1 ? 2.9 : kind == 2 ? 3.3 : kind == 3 ? 1.5 : 3.4;
  float mg = kind == 3 ? 0.08 : 0.42;
  float bays = floor((len - 2.0 * mg) / bayN + 0.3), bw = (len - 2.0 * mg) / max(bays, 1.0);
  float sN = kind == 0 ? 3.3 : kind == 3 ? 2.4 : 3.9, sn = floor((len - 0.5) / sN + 0.3), sw = (len - 0.5) / max(sn, 1.0);
  v_lay = vec4(bw, bays, sh, rows); v_lay2 = vec4(lo, hi, eg, cor); v_lay3 = vec4(sw, sn, mg, 0.0);
}`;
const LIGHT = `uniform vec3 u_sun; uniform vec3 u_light; uniform vec3 u_amb; uniform vec3 u_sky; uniform vec3 u_hor; uniform vec3 u_fog;
uniform float u_fogK; uniform float u_night; uniform float u_fade;
float h1(float n) { return fract(sin(n * 127.1 + 31.7) * 43758.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;
/* the facade's pictures: one bay of one storey of every kind (plain and its special: the main floor with lintels, the
   stairs' windows, a loggia) and one bay of every kind's ground floor (a shop front, a gate, a window), worked out
   once by this shader into two small texture arrays with their mip levels; a wall then only looks its pixels up.
   A picture holds its colour in three parts, so one picture serves every house: what is the same on all (frames,
   stone), how much of the house's own plaster shows, and how much of its second colour (shop trim, shutters, band).
   BAKE: [bay metres, storey metres] of the pictures; upper pictures 2 a kind, ground 3 a kind from layer 10 */
const BAKE = [[2.7, 3.7], [2.9, 3.1], [3.3, 2.95], [1.5, 3.6], [3.4, 2.9]], LAYERS = 22, TEX = 256;
const BAKE_FS = `#version 300 es
precision highp float;
uniform int u_kind; uniform int u_part; uniform int u_var; uniform vec2 u_size;
in vec2 uv;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// how much of a pixel's width w around x lies in [a, b]: an edge is never a staircase
float bp(float a, float b, float x, float w) { return clamp((min(b, x + 0.5 * w) - max(a, x - 0.5 * w)) / w, 0.0, 1.0); }
vec3 bay(vec3 wall, vec3 trim, out float glass, out float shop) {
  int kind = u_kind;
  float lu = uv.x, lz = uv.y, bw = u_size.x, sh = u_size.y, wu = 1.0 / ${TEX}.0, wz = wu;
  vec3 col = wall, stucco = mix(wall, vec3(0.93, 0.90, 0.84), kind == 0 ? 0.66 : 0.4), frame = vec3(0.90, 0.88, 0.83);
  glass = 0.0; shop = 0.0;
  if (u_part == 0) {
    // a storey above the ground floor: a window's width in metres, its height and its sill as shares of the storey
    float wm, hf, sill;
    if (kind == 0) { wm = 1.18; hf = u_var == 1 ? 0.60 : 0.55; sill = 0.20; }
    else if (kind == 1) { wm = 1.12; hf = 0.46; sill = 0.29; }
    else if (kind == 2) { wm = 2.0; hf = 0.48; sill = 0.30; }
    else if (kind == 3) { wm = bw - 0.07; hf = 1.0 - 0.95 / sh; sill = 0.90 / sh; }
    else { wm = 1.1; hf = 0.44; sill = 0.30; }
    float a0 = 0.5 - 0.5 * wm / bw, a1 = 0.5 + 0.5 * wm / bw, b0 = sill, b1 = sill + hf, hm = hf * sh;
    if (kind == 1 && u_var == 1) { a0 = 0.5 - 0.3 / bw; a1 = 0.5 + 0.3 / bw; b0 = 0.1; b1 = 0.9; hm = 0.8 * sh; wm = 0.6; }
    float win = bp(a0, a1, lu, wu) * bp(b0, b1, lz, wz);
    if (kind == 0) {
      // string course at every floor, the windows' surrounds, a lintel over those of the main floor
      col = mix(col, stucco, 0.85 * bp(0.0, 0.17 / sh, lz, wz));
      col *= 1.0 - 0.16 * bp(0.17 / sh, 0.25 / sh, lz, wz);
      col = mix(col, stucco, 0.9 * bp(a0 - 0.15 / bw, a1 + 0.15 / bw, lu, wu) * bp(b0 - 0.12 / sh, b1 + 0.16 / sh, lz, wz));
      if (u_var == 1) { col = mix(col, stucco * 1.03, bp(a0 - 0.26 / bw, a1 + 0.26 / bw, lu, wu) * bp(b1 + 0.16 / sh, b1 + 0.36 / sh, lz, wz)); col *= 1.0 - 0.2 * bp(a0 - 0.2 / bw, a1 + 0.2 / bw, lu, wu) * bp(b1 + 0.08 / sh, b1 + 0.16 / sh, lz, wz); }
      col *= 1.0 - 0.22 * bp(a0 - 0.2 / bw, a1 + 0.2 / bw, lu, wu) * bp(b0 - 0.2 / sh, b0 - 0.12 / sh, lz, wz);
    } else if (kind == 1) {
      // a plain frame round every window; the main floor's band in the house's second colour
      if (u_var == 0) col = mix(col, stucco, 0.7 * bp(a0 - 0.09 / bw, a1 + 0.09 / bw, lu, wu) * bp(b0 - 0.09 / sh, b1 + 0.09 / sh, lz, wz));
    } else if (kind == 2) {
      // the windows in a band of panels; the special bay is a loggia with its parapet
      col = mix(col, wall * 0.86, 0.75 * bp(b0 - 0.05, b1 + 0.05, lz, wz));
      if (u_var == 1) {
        float lg = bp(0.08, 0.92, lu, wu) * bp(0.12, 0.90, lz, wz);
        col = mix(col, vec3(0.20, 0.20, 0.21), 0.92 * lg);
        col = mix(col, wall * 0.93, lg * bp(0.12, 0.46, lz, wz));
        win = 0.0;
      }
    } else if (kind == 3) {
      col = vec3(0.60, 0.63, 0.65);
      col = mix(col, mix(wall * 0.55, vec3(0.16, 0.19, 0.22), 0.4), bp(a0, a1, lu, wu) * bp(0.04 / sh, sill - 0.04 / sh, lz, wz));
    } else {
      // shutters beside the window, in the house's second colour
      col = mix(col, trim, 0.9 * (bp(a0 - 0.42 / bw, a0 - 0.03 / bw, lu, wu) + bp(a1 + 0.03 / bw, a1 + 0.42 / bw, lu, wu)) * bp(b0, b1, lz, wz));
      col = mix(col, stucco, 0.6 * bp(a0 - 0.08 / bw, a1 + 0.08 / bw, lu, wu) * bp(b0 - 0.1 / sh, b0, lz, wz));
    }
    // the window: its frame, a post and a transom, the pane
    float gu = (lu - a0) / max(a1 - a0, 1e-4), gz = (lz - b0) / max(b1 - b0, 1e-4), ku = wu * bw / wm, kz = wz * sh / hm;
    float pane = bp(0.07 / wm, 1.0 - 0.07 / wm, gu, ku) * bp(0.07 / hm, 1.0 - 0.07 / hm, gz, kz);
    if (kind != 3) pane *= (1.0 - bp(0.5 - 0.03 / wm, 0.5 + 0.03 / wm, gu, ku) * step(1.05, wm)) * (1.0 - bp(0.68, 0.68 + 0.06 / hm, gz, kz) * step(1.5, hm));
    col = mix(col, frame, win);
    glass = win * pane;
  } else {
    // a bay of the ground floor, eg high: a shop front with its sign (0), a gate (1) or a window (2)
    float sw = u_size.x, eg = u_size.y, sl = uv.x, ez = uv.y * eg, su = wu, fz = wz * eg;
    if (kind == 0) { col = mix(wall * 0.84, vec3(0.62, 0.60, 0.56), 0.3); col *= 1.0 - 0.2 * bp(0.0, 0.11, fract(ez / 0.46), fz / 0.46); }
    else if (kind == 3) col = vec3(0.52, 0.55, 0.57);
    else col = wall * (kind == 2 ? 0.84 : 0.92);
    col = mix(col, stucco * 0.96, (kind == 0 ? 0.9 : 0.5) * bp(eg - 0.3, eg, ez, fz));
    col *= 1.0 - 0.18 * bp(eg - 0.4, eg - 0.3, ez, fz);
    if (u_var == 1) {
      // a gate: wood in the house's second colour, a glazed light over it
      float hw = min(0.44, 0.95 / sw), gt = min(3.3, eg - 0.75);
      float door = bp(0.5 - hw, 0.5 + hw, sl, su) * bp(0.08, gt, ez, fz);
      col = mix(col, stucco, 0.8 * bp(0.5 - hw - 0.16 / sw, 0.5 + hw + 0.16 / sw, sl, su) * bp(0.0, gt + 0.18, ez, fz));
      vec3 wood = trim * (1.0 - 0.25 * bp(0.46, 0.54, fract((sl - 0.5 + hw) / (2.0 * hw) * 2.0), su / hw));
      col = mix(col, wood, door);
      glass = door * bp(gt - 0.62, gt - 0.08, ez, fz) * bp(0.5 - hw + 0.08 / sw, 0.5 + hw - 0.08 / sw, sl, su);
    } else if (u_var == 0) {
      float t1 = eg - (kind == 3 ? 0.5 : 1.05);
      float open = bp(0.07, 0.93, sl, su) * bp(0.48, t1, ez, fz);
      if (kind != 3) { col = mix(col, trim, bp(0.04, 0.96, sl, su) * bp(t1 + 0.04, eg - 0.42, ez, fz)); col = mix(col, trim * 1.25 + 0.05, 0.9 * bp(0.2, 0.8, sl, su) * bp(t1 + 0.2, eg - 0.58, ez, fz)); }
      col = mix(col, kind == 3 ? vec3(0.30, 0.32, 0.34) : trim * 0.9, open);
      float pw = 0.86 * sw, pu = (sl - 0.07) / 0.86;
      float pane = bp(0.07 / pw, 1.0 - 0.07 / pw, pu, su / 0.86) * bp(0.56, t1 - 0.07, ez, fz) * (1.0 - bp(0.62 - 0.03 / pw, 0.62 + 0.03 / pw, pu, su / 0.86));
      glass = open * pane; shop = glass;
    } else {
      float w2 = min(0.4, 0.62 / sw), gw = bp(0.5 - w2, 0.5 + w2, sl, su) * bp(1.15, eg - 1.2, ez, fz);
      col = mix(col, stucco, 0.7 * bp(0.5 - w2 - 0.12 / sw, 0.5 + w2 + 0.12 / sw, sl, su) * bp(1.03, eg - 1.08, ez, fz));
      col = mix(col, frame, gw);
      glass = gw * bp(0.5 - w2 + 0.07 / sw, 0.5 + w2 - 0.07 / sw, sl, su) * bp(1.22, eg - 1.27, ez, fz);
    }
  }
  return col;
}
void main() {
  float g, sp, x;
  vec3 a = bay(vec3(0.0), vec3(0.0), g, sp), b = bay(vec3(1.0), vec3(0.0), x, x), c = bay(vec3(0.0), vec3(1.0), x, x);
  o0 = vec4(a, clamp(b.r - a.r, 0.0, 1.0));
  o1 = vec4(g, sp, clamp(c.r - a.r, 0.0, 1.0), 1.0);
}`;
const WALL_FS = `#version 300 es
precision highp float;
precision highp sampler2DArray;
` + LIGHT + `uniform sampler2DArray u_t0; uniform sampler2DArray u_t1;
in vec2 v_uz; in vec3 v_rel; flat in vec4 v_w; flat in vec4 v_col; flat in vec3 v_sty; flat in vec2 v_n;
flat in vec4 v_lay; flat in vec4 v_lay2; flat in vec4 v_lay3;
out vec4 o;
void main() {
  if (u_fade < 1.0 && h2(gl_FragCoord.xy) > u_fade) discard;
  float z0 = v_w.x, z1 = v_w.y, len = v_w.w, u = v_uz.x, z = v_uz.y;
  vec2 du = vec2(dFdx(u), dFdy(u)), dz = vec2(dFdx(z), dFdy(z));
  float fz = max(abs(dz.x) + abs(dz.y), 1e-4);
  int kind = int(v_col.a + 0.5);
  float seed = v_sty.x, wseed = v_sty.y;
  float bw = v_lay.x, sh = v_lay.z, lo = v_lay2.x, hi = v_lay2.y, eg = v_lay2.z, cor = v_lay2.w, sw = v_lay3.x, mg = v_lay3.z;
  vec3 wall = v_col.rgb, col = wall;
  bool ground = z0 < 0.6;
  float glass = 0.0, lit = 0.0, shop = 0.0, iu = 0.0, iz = 0.0;
  if (eg > 0.0 && z < z0 + eg) {
    // the ground floor: its bays from the pictures (a shop, a gate or a window, by the bay's own number), the piers
    // at the wall's ends plain, the plinth along all of it
    float ez = z - z0;
    col = kind == 0 ? mix(wall * 0.84, vec3(0.62, 0.60, 0.56), 0.3) : kind == 3 ? vec3(0.52, 0.55, 0.57) : wall * (kind == 2 ? 0.84 : 0.92);
    if (v_lay3.y > 0.5 && u > 0.25 && u < len - 0.25) {
      float scu = (u - 0.25) / sw;
      iu = floor(scu);
      float k = h2(vec2(iu * 3.1 + wseed * 57.0, seed * 13.0)), k2 = fract(k * 77.7);
      float shops = kind == 0 ? 0.62 : kind == 1 ? 0.16 : kind == 2 ? 0.36 : 1.0;
      float var = kind == 3 ? 0.0 : k < 0.15 ? 1.0 : k < 0.15 + shops ? 0.0 : 2.0;
      vec3 q = vec3(scu, ez / eg, 10.0 + float(kind) * 3.0 + var);
      vec4 t0 = textureGrad(u_t0, q, vec2(du.x / sw, dz.x / eg), vec2(du.y / sw, dz.y / eg)), t1 = textureGrad(u_t1, q, vec2(du.x / sw, dz.x / eg), vec2(du.y / sw, dz.y / eg));
      vec3 trim = var > 0.5 ? (k2 < 0.6 ? vec3(0.25, 0.17, 0.11) : vec3(0.16, 0.22, 0.18)) : k2 < 0.3 ? vec3(0.17, 0.24, 0.20) : k2 < 0.55 ? vec3(0.30, 0.14, 0.13) : k2 < 0.8 ? vec3(0.16, 0.17, 0.19) : vec3(0.15, 0.20, 0.30);
      col = t0.rgb + wall * t0.a + trim * t1.b;
      glass = t1.r; shop = t1.g * step(k2, 0.78);
      lit = (glass - t1.g) * step(fract(k * 31.3), 0.45 * u_night) * 0.7;
    }
    float ph = kind == 0 ? 0.62 : 0.42;
    col = mix(col, mix(vec3(0.36, 0.35, 0.34), wall * 0.5, 0.35), 0.92 * (1.0 - smoothstep(ph - fz, ph + fz, ez)) * (1.0 - glass));
  } else if (v_lay.y > 0.5 && v_lay.w > 0.5 && u > mg && u < len - mg && z > lo && z < hi) {
    // the storeys above: every bay from the pictures, the special one by the bay's place or number
    float cu = (u - mg) / bw, cz = (z - lo) / sh;
    iu = floor(cu); iz = floor(cz);
    float var = kind == 0 ? step(iz, 0.5) : kind == 1 ? step(mod(iu + floor(seed * 6.0), 6.0), 0.5) : kind == 2 ? step(h2(vec2(iu * 3.7 + wseed * 41.0, seed * 17.0)), 0.22) : 0.0;
    vec3 q = vec3(cu, cz, float(kind) * 2.0 + var);
    vec4 t0 = textureGrad(u_t0, q, vec2(du.x / bw, dz.x / sh), vec2(du.y / bw, dz.y / sh)), t1 = textureGrad(u_t1, q, vec2(du.x / bw, dz.x / sh), vec2(du.y / bw, dz.y / sh));
    float pick = fract(seed * 11.3);
    vec3 trim = pick < 0.5 ? vec3(0.29, 0.42, 0.27) : pick < 0.8 ? vec3(0.43, 0.30, 0.20) : vec3(0.29, 0.36, 0.42);
    col = t0.rgb + wall * t0.a + trim * t1.b;
    // (the Gemeindebau's band in its second colour under the first row of windows)
    if (kind == 1 && iz < 0.5) col = mix(col, mix(vec3(0.55, 0.28, 0.22), vec3(0.30, 0.38, 0.33), step(0.5, fract(seed * 5.7))), 0.8 * (1.0 - smoothstep(0.5 - fz, 0.5 + fz, z - lo)) * (1.0 - t1.r));
    glass = t1.r;
    // a room with its light on: its own number, more of them the darker it gets
    float room = h2(vec2((kind == 3 ? floor(iu / 3.0) : iu) * 1.7 + wseed * 311.0, iz * 2.3 + seed * 97.0));
    lit = step(room, (kind == 3 ? 0.30 : 0.44) * u_night) * mix(0.55, 1.0, fract(room * 91.7));
  } else if (kind == 4 && ground && z < lo) col = mix(wall * 0.6, vec3(0.42, 0.41, 0.40), 0.5);
  if (cor > 0.0) {
    // the cornice: a light band with its shade under it, a dark coping on the newer houses
    float c = smoothstep(z1 - cor - fz, z1 - cor + fz, z);
    vec3 stucco = mix(wall, vec3(0.93, 0.90, 0.84), kind == 0 ? 0.66 : 0.4);
    col *= 1.0 - (kind == 0 ? 0.24 : 0.12) * (smoothstep(z1 - cor - 0.16 - fz, z1 - cor - 0.16 + fz, z) - c);
    col = mix(col, kind == 0 ? stucco * 1.02 : kind == 3 ? vec3(0.50, 0.52, 0.54) : mix(wall, vec3(0.5), 0.25), c);
    if (kind != 0) col = mix(col, vec3(0.30, 0.31, 0.32), smoothstep(z1 - 0.07 - fz, z1 - 0.07 + fz, z));
  }
  // the shade at the foot of the wall, in its corners and under the eave: a house stands on the street
  float ao = (ground ? mix(0.60, 1.0, smoothstep(0.0, 2.8, z - z0)) * mix(0.82, 1.0, smoothstep(0.0, 0.5, z - z0)) : mix(0.84, 1.0, smoothstep(0.0, 0.9, z - z0)));
  ao *= mix(0.90, 1.0, smoothstep(0.0, 0.7, min(u, len - u)));
  vec3 n3 = vec3(v_n, 0.0);
  float ndl = max(dot(v_n, u_sun.xy), 0.0);
  vec3 c = col * ao * (u_amb * (0.86 + 0.14 * clamp(z / 14.0, 0.0, 1.0)) + u_light * (ndl + 0.05));
  if (glass > 0.003) {
    // glass: the sky in it, more of it at a flat angle, the sun's glint; a room's light behind it at night
    vec3 vd = normalize(v_rel);
    float f = 1.0 - abs(dot(vd, n3)), fres = 0.10 + 0.55 * f * f * f * f;
    vec3 sky = mix(u_hor, u_sky, clamp(0.35 + 0.02 * z, 0.0, 1.0)) * 0.8;
    vec3 inside = (kind == 3 ? wall * 0.34 : vec3(0.10, 0.12, 0.15)) * (u_amb + 0.2 * u_light);
    float warm = fract(wseed * 53.7 + iu * 0.731 + iz * 0.377);
    // (a curtain in some windows)
    if (kind != 3 && z > lo) inside = mix(inside, vec3(0.74, 0.71, 0.64) * u_amb, 0.5 * step(0.74, fract(warm * 7.9)));
    float g = max(dot(reflect(vd, n3), u_sun), 0.0), g4 = g * g * g * g, g16 = g4 * g4 * g4 * g4;
    vec3 gcol = mix(inside, sky, fres) + u_light * g16 * g16 * g16 * 1.4;
    vec3 lamp = kind == 3 ? vec3(0.70, 0.73, 0.72) : warm < 0.08 ? vec3(0.50, 0.62, 0.92) : mix(vec3(1.0, 0.72, 0.40), vec3(1.0, 0.90, 0.68), warm);
    gcol = mix(gcol, lamp * 0.95, lit);
    gcol = mix(gcol, vec3(1.0, 0.84, 0.60) * (0.7 + 0.3 * warm), shop * u_night * 0.92);
    c = mix(c, gcol, glass);
  }
  // (the light a shop window throws on its own frame and the wall beside it)
  c += vec3(1.0, 0.80, 0.52) * 0.10 * u_night * (1.0 - glass) * step(z, z0 + eg) * step(0.5, eg);
  c = mix(c, u_fog, (1.0 - exp(-length(v_rel) * u_fogK)) * 0.9);
  o = vec4(c, 1.0);
}`;
const ROOF_VS = HEAD + `in vec4 a_p;
out vec3 v_rel; out float v_h; flat out float v_k;
void main() {
  gl_Position = u_m * vec4(a_p.x * u_invE, -a_p.y * u_invE, a_p.z * u_mpm, 1.0);
  v_rel = vec3((a_p.xy - u_cam.xy) * u_cl, a_p.z - u_cam.z); v_h = a_p.z; v_k = a_p.w;
}`;
const ROOF_FS = `#version 300 es
precision highp float;
` + LIGHT + `uniform float u_key; uniform float u_near;
in vec3 v_rel; in float v_h; flat in float v_k;
out vec4 o;
void main() {
  if (u_fade < 1.0 && h2(gl_FragCoord.xy) > u_fade) discard;
  vec3 c;
  if (v_k > 0.5) c = vec3(0.30, 0.29, 0.28) * (u_amb + 0.1 * u_light);
  // (from above the roof is drawn in the key colour that carries its height: site/realistisch.mjs gives it the photo)
  else if (u_key > 0.5) { o = vec4(0.9, 0.3 + 0.0015 * clamp(v_h, 0.0, 300.0), 0.9, 1.0); return; }
  else {
    float pick = mod(floor(v_h * 3.7), 5.0);
    c = pick < 1.0 ? vec3(0.50, 0.31, 0.25) : pick < 2.0 ? vec3(0.40, 0.42, 0.45) : pick < 3.0 ? vec3(0.45, 0.29, 0.24) : pick < 4.0 ? vec3(0.49, 0.47, 0.45) : vec3(0.53, 0.35, 0.29);
    // (from street level a low top is seen edge on: roofing felt, not a patch of tiles at eye height)
    c = mix(c, vec3(0.36, 0.36, 0.37), 0.8 * u_near * step(v_h, 7.0));
    c *= u_amb + u_light * max(u_sun.z, 0.0) * 0.9;
  }
  o = vec4(mix(c, u_fog, (1.0 - exp(-length(v_rel) * u_fogK)) * 0.9), 1.0);
}`;

/* the shade a house throws at its own foot, on the pavement: a strip along every wall that stands on the ground,
   dark by day, and by night the glow of the ground floor's windows on it */
const FOOT_VS = HEAD + `in vec4 a_seg; in float a_k;
out vec3 v_t; out vec3 v_rel;
void main() {
  float s = float(gl_VertexID & 1), t = float(gl_VertexID >> 1);
  vec2 d = a_seg.zw - a_seg.xy; float l = length(d);
  vec2 n = vec2(d.y, -d.x) / l;
  vec2 p = mix(a_seg.xy, a_seg.zw, s) + n * t * 3.4 / u_cl;
  gl_Position = u_m * vec4(p.x * u_invE, -p.y * u_invE, 0.04 * u_mpm, 1.0);
  // (how far out, how far from the wall's nearer end, whether the house has a ground floor of shops)
  v_t = vec3(t, min(s, 1.0 - s) * l * u_cl, a_k);
  v_rel = vec3((p - u_cam.xy) * u_cl, -u_cam.z);
}`;
const FOOT_FS = `#version 300 es
precision highp float;
` + LIGHT + `uniform float u_key;
in vec3 v_t; in vec3 v_rel;
out vec4 o;
void main() {
  float t = v_t.x, end = smoothstep(0.0, 0.5, v_t.y);
  float ao = (1.0 - smoothstep(0.0, 0.42, t)) * 0.40 + (1.0 - smoothstep(0.0, 0.10, t)) * 0.22;
  float glow = (1.0 - t) * (1.0 - t) * 0.17 * u_night * v_t.z;
  float far = exp(-length(v_rel) * u_fogK) * u_key * end;
  // (laid over the ground: the shade takes light away, the glow adds its own)
  o = vec4(vec3(1.0, 0.80, 0.54) * glow * far, ao * far * (1.0 - 0.45 * u_night));
}`;

/* map: the map; state: the look's state (on, fly, view, sun, hour); low(): to save power; keyed(): the roofs wear the
   photo; sharp(): the power setting "60 fps" (the pictures filtered more finely at a flat angle); bkm(): Vienna's building model as the map has it now, null where it is not shown, else { keys, parts(k) };
   lowered(): the houses stand lower just now (while navigating, app.js navLook: MapLibre's own houses then);
   onCover(): the layer began or stopped standing in for MapLibre's houses */
export function makeFassaden(map, { state, low, keyed, sharp = () => false, bkm = () => null, lowered = () => false, onCover = () => {} }) {
  let gl = null, wallP = null, roofP = null, footP = null, ok = false, worker = null, jobs = new Map(), jobId = 0, bau = null;
  let active = false, covering = false, dirtyTiles = true, tileTimer = 0, lastFilter = "", syncAt = 0;
  let calls = 0, epoch = 1;   // (draw calls of the last frame, for the checks; counted up whenever the houses changed)
  const ALL = { x: 0, y: 0, r: 1000, h: 120 };   // (a whole cell round its anchor)
  const cells = new Map();   // key -> { ver, job, mesh: { wvao, wbuf, n, rvao, rbuf, rn }, ax, ay, cl, born, stats }
  const m64 = new Float64Array(16), m32 = new Float32Array(16);
  const shown = (id) => map.getLayer(id) && (map.getLayoutProperty(id, "visibility") || "visible") === "visible";
  const wanted = () => ok && state.on && !state.fly && !low() && !lowered() && map.getZoom() >= (active ? 14.0 : 14.2) && (shown("haus-3d") || shown("haus-wien"));
  const elevAt = (lng, lat) => {
    if (!map.getTerrain()) return 0;
    try { const e = map.queryTerrainElevation([lng, lat]); return Number.isFinite(e) ? e : 0; } catch { return 0; }
  };

  function program(vs, fs, names) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn("fassaden", gl.getShaderInfoLog(s)); ok = false; } return s; };
    const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); gl.deleteShader(a); gl.deleteShader(b);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn("fassaden", gl.getProgramInfoLog(p)); ok = false; }
    return { p, u: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)])) };
  }
  const QUAD_VS = `#version 300 es
out vec2 uv;
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); uv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
  const UNI = ["u_t0", "u_t1", "u_near", "u_m", "u_invE", "u_mpm", "u_cl", "u_cam", "u_sun", "u_light", "u_amb", "u_sky", "u_hor", "u_fog", "u_fogK", "u_night", "u_fade", "u_key"];

  /* the facade's pictures (BAKE_FS), drawn once into two texture arrays: in the first frame, where MapLibre takes
     the state of the graphics context back afterwards */
  let tex0 = null, tex1 = null;
  function bake() {
    const levels = Math.log2(TEX) + 1, aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    const make = () => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, TEX, TEX, LAYERS);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      // (a street seen along its houses: sharp at a flat angle too, where the graphics chip can)
      if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(sharp() ? 8 : 4, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      return t;
    };
    gl.activeTexture(gl.TEXTURE0);
    tex0 = make(); tex1 = make();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    const P = program(QUAD_VS, BAKE_FS, ["u_kind", "u_part", "u_var", "u_size"]);
    if (!ok) return;
    const fb = gl.createFramebuffer(), before = gl.getParameter(gl.FRAMEBUFFER_BINDING), vp = gl.getParameter(gl.VIEWPORT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, TEX, TEX);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true); gl.depthMask(false);
    gl.useProgram(P.p); gl.bindVertexArray(null);
    const GROUND = [[3.3, 4.4], [3.9, 3.5], [3.9, 3.5], [2.4, 4.6]];
    for (let layer = 0; layer < LAYERS; layer++) {
      const upper = layer < 10, kind = upper ? layer >> 1 : Math.floor((layer - 10) / 3), v = upper ? layer & 1 : (layer - 10) % 3, size = upper ? BAKE[kind] : GROUND[kind];
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex0, 0, layer);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, tex1, 0, layer);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      gl.uniform1i(P.u.u_kind, kind); gl.uniform1i(P.u.u_part, upper ? 0 : 1); gl.uniform1i(P.u.u_var, v); gl.uniform2f(P.u.u_size, size[0], size[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, before); gl.viewport(vp[0], vp[1], vp[2], vp[3]);
    gl.deleteFramebuffer(fb); gl.deleteProgram(P.p);
    for (const t of [tex0, tex1]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
  }

  /* the cells' meshes: worked out in a worker (a cell of Vienna's model takes about a tenth of a second), here on
     the page only where a worker cannot be had */
  function send(key, cell) {
    const c = cells.get(key), id = ++jobId;
    c.job = id;
    jobs.set(id, key);
    if (worker) { worker.postMessage({ id, cell }); return; }
    (bau ||= import(BAU)).then((m) => { const r = m.build(cell); done({ id, walls: r.walls, roofs: r.roofs, feet: r.feet, chunks: r.chunks, stats: r.stats }); }).catch((err) => done({ id, error: String(err) }));
  }
  function free(c) {
    if (!c?.mesh || !gl) return;
    for (const k of [...c.mesh.w, ...c.mesh.f]) gl.deleteVertexArray(k.vao);
    gl.deleteVertexArray(c.mesh.wall); gl.deleteVertexArray(c.mesh.foot);
    gl.deleteVertexArray(c.mesh.rvao); gl.deleteBuffer(c.mesh.wbuf); gl.deleteBuffer(c.mesh.rbuf); gl.deleteBuffer(c.mesh.fbuf);
    c.mesh = null;
  }
  function done({ id, walls, roofs, feet, chunks, stats, error }) {
    const key = jobs.get(id), c = cells.get(key);
    jobs.delete(id);
    if (!c || c.job !== id || !gl) { settle(); return; }
    c.job = 0;
    if (error) { console.warn("fassaden", error); settle(); return; }
    const first = !c.mesh;
    free(c);
    // a cell in 3 by 3 pieces (fassaden-bau.mjs chunks): the walls and the feet of each piece a vertex array of its
    // own into the cell's one buffer, the roofs' pieces ranges of one
    const wbuf = gl.createBuffer(), fbuf = gl.createBuffer(), rvao = gl.createVertexArray(), rbuf = gl.createBuffer();
    const at = (p, name, size, stride, off, div) => { const l = gl.getAttribLocation(p, name); if (l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(l, div); };
    const piece = (t) => ({ first: t[0], n: t[1], x: t[2], y: t[3], r: t[4], h: t[5], vao: null });
    gl.bindBuffer(gl.ARRAY_BUFFER, wbuf); gl.bufferData(gl.ARRAY_BUFFER, walls, gl.STATIC_DRAW);
    const w = chunks.walls.map((t) => {
      const k = piece(t), o = k.first * 64;
      k.vao = gl.createVertexArray(); gl.bindVertexArray(k.vao);
      at(wallP.p, "a_seg", 4, 64, o, 1); at(wallP.p, "a_dim", 4, 64, o + 16, 1); at(wallP.p, "a_col", 4, 64, o + 32, 1); at(wallP.p, "a_sty", 4, 64, o + 48, 1);
      return k;
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, fbuf); gl.bufferData(gl.ARRAY_BUFFER, feet, gl.STATIC_DRAW);
    const f = chunks.feet.map((t) => {
      const k = piece(t), o = k.first * 20;
      k.vao = gl.createVertexArray(); gl.bindVertexArray(k.vao);
      at(footP.p, "a_seg", 4, 20, o, 1); at(footP.p, "a_k", 1, 20, o + 16, 1);
      return k;
    });
    // (and all of the cell's walls as one: from above nearly every piece is in the view, one call then)
    const wall = gl.createVertexArray();
    gl.bindVertexArray(wall); gl.bindBuffer(gl.ARRAY_BUFFER, wbuf);
    at(wallP.p, "a_seg", 4, 64, 0, 1); at(wallP.p, "a_dim", 4, 64, 16, 1); at(wallP.p, "a_col", 4, 64, 32, 1); at(wallP.p, "a_sty", 4, 64, 48, 1);
    gl.bindVertexArray(rvao); gl.bindBuffer(gl.ARRAY_BUFFER, rbuf); gl.bufferData(gl.ARRAY_BUFFER, roofs, gl.STATIC_DRAW);
    at(roofP.p, "a_p", 4, 16, 0, 0);
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
    // (and its feet as one, and how many of the roofs' corners are low tops: a small cell is drawn whole)
    const foot = gl.createVertexArray();
    gl.bindVertexArray(foot); gl.bindBuffer(gl.ARRAY_BUFFER, fbuf);
    at(footP.p, "a_seg", 4, 20, 0, 1); at(footP.p, "a_k", 1, 20, 16, 1);
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
    const lowN = chunks.low.reduce((a, t) => a + t[1], 0);
    let maxH = 120;
    for (const t of chunks.walls) if (t[5] > maxH) maxH = t[5];
    c.mesh = { wbuf, fbuf, rvao, rbuf, w, f, wall, foot, lowN, fn: feet.length / 5, low: chunks.low.map(piece), high: chunks.high.map(piece), n: walls.length / 16, rn: roofs.length / 4, maxH };
    c.stats = stats;
    // (a cell new in the view comes in over a third of a second; one worked out again is swapped as it is)
    c.born = first && covering ? performance.now() : 0;
    settle();
    map.triggerRepaint();
  }
  // the layer stands in for MapLibre's houses once at least one cell is built (never hide MapLibre's houses with 0 meshes)
  function hasReady() { for (const c of cells.values()) if (c.mesh) return true; return false; }
  function settle() {
    const was = covering;
    covering = active && hasReady() && (covering || jobs.size === 0);
    if (was !== covering) onCover(covering);
  }

  // Vienna's model: the cells the map shows now
  function syncBkm(B) {
    const want = new Set(), ter = !!map.getTerrain();
    for (const k of B.keys) {
      const key = "b" + k;
      want.add(key);
      const c0 = cells.get(key);
      if (c0 && c0.epoch === epoch) continue;   // (nothing changed since this cell was looked at)
      const feats = B.parts(k), c = c0;
      if (!feats) continue;
      const [cx, cy] = k.split("_").map(Number), lng = (cx + 0.5) / 100, lat = (cy + 0.5) / 100;
      const gCell = ter ? elevAt(lng, lat) : 0;
      const ver = feats.length + ":" + (ter ? (gCell ? "t1" : "t0") : "f");
      if (c && c.ver === ver) { c.epoch = epoch; continue; }
      const parts = [];
      for (const f of feats) {
        const r = [];
        for (const ring of f.geometry.coordinates) {
          const o = [];
          for (let i = 0; i < ring.length - 1; i++) o.push(Math.round(ring[i][0] * 1e6), Math.round(ring[i][1] * 1e6));
          if (o.length >= 6) r.push(o);
        }
        if (!r.length) continue;
        const n = ((Math.imul(r[0][0], 73856093) ^ Math.imul(r[0][1], 19349663)) >>> 0) % 99991;
        const g = ter && gCell ? elevAt(r[0][0] / 1e6, r[0][1] / 1e6) : 0;
        parts.push({ h: f.properties.h, b: f.properties.b || 0, g, n, col: null, r });
      }
      const cell = { ver, epoch, job: 0, mesh: c?.mesh || null, ax: mercX(lng) * EARTH, ay: -mercY(lat) * EARTH, cl: Math.cos(lat * R), lng, lat, g0: gCell, born: 0 };
      cells.set(key, cell);
      send(key, { grid: "deg", ax: cell.ax, ay: cell.ay, cl: cell.cl, zone: zoneAt([lng, lat]), parts });
    }
    return want;
  }
  // the map tiles' houses: every house in the tiles the map holds, sorted into cells; a cell is worked out again
  // when its houses changed (a neighbouring tile brought the rest of a house on its edge)
  let tileCells = new Map();
  function scanTiles() {
    dirtyTiles = false;
    const filter = map.getFilter("haus-3d");
    lastFilter = JSON.stringify(filter ?? null);
    let fs = [];
    try { fs = map.querySourceFeatures("omt", { sourceLayer: "building", filter: filter || undefined }); } catch { /* tiles loading */ }
    const from = new Map();   // (which of the two sources a house comes from: their tiles are told apart)
    for (const f of fs) from.set(f, "o");
    // (and what is left of a house a landmark's model stands in part of: site/landmarks.mjs draws it as a plain block)
    if (map.getLayer("landmarks-rest")) try { for (const f of map.querySourceFeatures("landmarks-rest")) { from.set(f, "r"); fs.push(f); } } catch { /* not yet */ }
    // the tiles the houses come from; of a tile and one it lies in, only the larger (they hold the same houses)
    const tiles = new Set();
    for (const f of fs) if (Number.isInteger(f._z)) tiles.add(from.get(f) + f._z + "/" + f._x + "/" + f._y);
    const under = (src, z, x, y) => { for (let k = 1; k <= z; k++) if (tiles.has(src + (z - k) + "/" + (x >> k) + "/" + (y >> k))) return true; return false; };
    const houses = new Map(), Q0 = GRID / 2 ** 24;   // (about 2.4 m at the equator: areas in small numbers)
    for (const f of fs) {
      const q = f.properties || {}, h = Number(q.render_height ?? 12), b = Number(q.render_min_height ?? 0), z = f._z;
      if (!(h > b)) continue;
      const known = Number.isInteger(z);
      if (known && under(from.get(f), z, f._x, f._y)) continue;
      const S = known ? GRID / 2 ** z : 0, X0 = f._x * S, Y0 = f._y * S;
      const g = f.geometry, polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
      for (const poly of polys) {
        const rings = [];
        for (const ring of poly) {
          const o = [];
          let px = NaN, py = NaN;
          for (const pt of ring) { const X = Math.round(mercX(pt[0]) * GRID), Y = Math.round(mercY(pt[1]) * GRID); if (X !== px || Y !== py) o.push(X, Y); px = X; py = Y; }
          if (o.length >= 4 && o[0] === o[o.length - 2] && o[1] === o[o.length - 1]) o.length -= 2;
          if (o.length >= 6) rings.push(o); else if (!rings.length) break;
        }
        if (!rings.length) continue;
        const piece = known ? cutRect(rings, X0, Y0, X0 + S, Y0 + S) : { r: rings, cut: null };
        if (!piece) continue;
        const id = f.id ?? "g" + rings[0][0] + "," + rings[0][1];
        let H = houses.get(id);
        if (!H) {
          const raw = Math.floor(Math.abs(Number(f.id) || rings[0][0] * 31 + rings[0][1]) / 10);
          const col = typeof q.colour === "string" && /^#[0-9a-f]{6}$/i.test(q.colour) ? [1, 3, 5].map((i) => parseInt(q.colour.slice(i, i + 2), 16) / 255) : null;
          houses.set(id, (H = { h, b, col, n: ((raw % 997) * 37 + Math.floor(h * 3)) % 997 + (raw % 89) * 997, pieces: [], seen: new Set(), area: 0, x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }));
        }
        // (the same piece from a tile held twice)
        const sig = piece.r[0].length + ":" + piece.r[0][0] + "," + piece.r[0][1] + "," + piece.r[0][2] + "," + piece.r[0][3];
        if (H.seen.has(sig)) continue;
        H.seen.add(sig);
        H.pieces.push(piece);
        const r0 = piece.r[0];
        for (let i = 0, j = r0.length - 2; i < r0.length; j = i, i += 2) H.area += (r0[j] / Q0) * (r0[i + 1] / Q0) - (r0[i] / Q0) * (r0[j + 1] / Q0);
        for (let i = 0; i < r0.length; i += 2) { if (r0[i] < H.x0) H.x0 = r0[i]; if (r0[i] > H.x1) H.x1 = r0[i]; if (r0[i + 1] < H.y0) H.y0 = r0[i + 1]; if (r0[i + 1] > H.y1) H.y1 = r0[i + 1]; }
      }
    }
    // into cells by the house's middle (all of a house's pieces in one cell); a cell's sum tells when its houses
    // changed: another house, or more of one (not how the tiles cut them: that changes with every zoom)
    const next = new Map(), Q = GRID / 2 ** 26, ter = !!map.getTerrain();
    for (const H of houses.values()) {
      const mx = (H.x0 + H.x1) / 2, my = (H.y0 + H.y1) / 2;
      const cx = Math.floor(mx / CELL), cy = Math.floor(my / CELL), key = "t" + cx + "_" + cy;
      let C = next.get(key);
      if (!C) next.set(key, (C = { cx, cy, sum: 0, n: 0, ter: 0, parts: [] }));
      let g = 0;
      if (ter) {
        const lngH = (mx / GRID) * 360 - 180, latH = Math.atan(Math.sinh(Math.PI * (1 - (2 * my) / GRID))) / R;
        g = elevAt(lngH, latH);
        if (g) C.ter = 1;
      }
      for (const piece of H.pieces) C.parts.push({ h: H.h, b: H.b, g, n: H.n, col: H.col, r: piece.r, cut: piece.cut });
      C.n++;
      C.sum = (C.sum + Math.round(Math.abs(H.area)) * 23 + H.n * 31 + (Math.round(H.x0 / Q) % 9973) * 7 + (Math.round(H.y0 / Q) % 9973) * 13 + (Math.round(H.x1 / Q) % 9973) * 17 + (Math.round(H.y1 / Q) % 9973) * 19) % 1000000007;
    }
    tileCells = next;
  }
  function syncTiles() {
    const want = new Set(), ter = !!map.getTerrain();
    for (const [key, C] of tileCells) {
      want.add(key);
      const X = (C.cx + 0.5) * CELL / GRID, Y = (C.cy + 0.5) * CELL / GRID, lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * Y))) / R, lng = X * 360 - 180;
      const gCell = ter ? elevAt(lng, lat) : 0;
      const ver = C.n + ":" + C.sum + (ter ? (C.ter || gCell ? ":t1" : ":t0") : ":f"), c = cells.get(key);
      if (c && c.ver === ver) continue;
      const cell = { ver, job: 0, mesh: c?.mesh || null, ax: X * EARTH, ay: -Y * EARTH, cl: Math.cos(lat * R), lng, lat, g0: C.ter ? gCell : 0, born: 0 };
      cells.set(key, cell);
      send(key, { grid: "tile", ax: cell.ax, ay: cell.ay, cl: cell.cl, zone: zoneAt([lng, lat]), parts: C.parts });
    }
    return want;
  }
  function sync() {
    syncAt = performance.now();
    const was = active;
    active = wanted();
    if (!active) {
      if (was) { for (const c of cells.values()) free(c); cells.clear(); jobs.clear(); tileCells = new Map(); dirtyTiles = true; }
      settle();
      return;
    }
    const B = bkm();
    let want;
    if (B) want = syncBkm(B);
    else {
      if (dirtyTiles || lastFilter !== JSON.stringify(map.getFilter("haus-3d") ?? null)) scanTiles();
      want = syncTiles();
    }
    for (const [key, c] of cells) if (!want.has(key)) { free(c); cells.delete(key); }
    settle();
    if (was !== active) map.triggerRepaint();
  }
  const onTile = (e) => {
    if (e.sourceId !== "omt" && e.sourceId !== "landmarks-rest" && e.sourceId !== "topo-dem") return;
    if (e.sourceId !== "topo-dem" && !e.tile) return;
    if (e.sourceId === "topo-dem") epoch++;
    dirtyTiles = true;
    clearTimeout(tileTimer);
    tileTimer = setTimeout(sync, 260);
  };
  let moveTimer = 0;
  const onMove = () => {
    dirtyTiles = true;
    clearTimeout(moveTimer);
    const dt = performance.now() - syncAt;
    if (dt > 240) sync();
    else moveTimer = setTimeout(sync, 250 - dt);
  };

  const layer = { id: "real-fassaden", type: "custom", renderingMode: "3d",
    // (added again after the WebGL context was lost: everything made anew)
    onAdd(_, g) {
      gl = g; ok = typeof WebGL2RenderingContext !== "undefined" && g instanceof WebGL2RenderingContext;
      cells.clear(); jobs.clear(); active = false; covering = false; dirtyTiles = true; tex0 = tex1 = null;
      if (!ok) return;
      wallP = program(WALL_VS, WALL_FS, UNI); roofP = program(ROOF_VS, ROOF_FS, UNI); footP = program(FOOT_VS, FOOT_FS, UNI);
      if (!ok) return;
      if (!worker) try { worker = new Worker(BAU, { type: "module" }); worker.onmessage = (e) => done(e.data); worker.onerror = () => { worker = null; for (const c of cells.values()) c.ver = null; sync(); }; } catch { worker = null; }
      map.off("sourcedata", onTile); map.off("moveend", onMove);
      map.on("sourcedata", onTile); map.on("moveend", onMove);
      sync();
    },
    render(g, o) {
      if (!active) return;
      if (!tex0) { bake(); if (!ok) { active = false; settle(); return; } }
      const M = o?.defaultProjectionData?.mainMatrix || o?.modelViewProjectionMatrix || o, now = performance.now();
      const s = state.sun, h = state.hour, el = Math.max(2, s.el) * R, az = s.az * R, up = Math.max(0, Math.min(1, (s.el + 3) / 9));
      const sun = [Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)];
      const lc = h.lightColor.map((v) => (v / 255) * (0.12 + h.light * 0.56) * (0.3 + 0.7 * up)), b = h.bright;
      const night = Math.max(0, Math.min(1, (6 - s.el) / 10)), near = state.view === "ego" || state.view === "side";
      const key = keyed() ? 1 : 0;
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex0);
      let fading = false, drawn = 0;
      // (from a cab only the low tops are in sight; the strips at the walls' feet from street level and a little above)
      const z = map.getZoom(), foot = near ? 1 : z >= 17 ? 0.6 * Math.min(1, (z - 17) / 0.8) : 0;
      for (const P of foot > 0 ? [wallP, roofP, footP] : [wallP, roofP]) {
        if (P === footP) { gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); }
        gl.useProgram(P.p);
        gl.uniform1f(P.u.u_invE, 1 / EARTH);
        if (P === wallP) { gl.uniform1i(P.u.u_t0, 0); gl.uniform1i(P.u.u_t1, 1); }
        gl.uniform3f(P.u.u_sun, sun[0], sun[1], sun[2]);
        gl.uniform3f(P.u.u_light, lc[0], lc[1], lc[2]);
        gl.uniform3f(P.u.u_amb, 0.545 * b, 0.55 * b, 0.575 * b);
        gl.uniform3f(P.u.u_sky, h.sky[0] / 255, h.sky[1] / 255, h.sky[2] / 255);
        gl.uniform3f(P.u.u_hor, h.horizon[0] / 255, h.horizon[1] / 255, h.horizon[2] / 255);
        gl.uniform3f(P.u.u_fog, h.fog[0] / 255, h.fog[1] / 255, h.fog[2] / 255);
        // the haze of the distance: from a cab the far end of a street is in it, from above only the horizon
        gl.uniform1f(P.u.u_fogK, P === footP ? 1 / 260 : key ? 0 : near ? 1 / 1700 : 1 / 4200);
        gl.uniform1f(P.u.u_night, night);
        if (P.u.u_key) gl.uniform1f(P.u.u_key, P === footP ? foot : key);
        if (P.u.u_near) gl.uniform1f(P.u.u_near, near ? 1 : 0);
        const ter = !!map.getTerrain();
        for (const c of cells.values()) {
          const m = c.mesh;
          if (!m) continue;
          const ax = c.ax / EARTH, ay = -c.ay / EARTH;
          const gNow = ter && c.lng != null ? elevAt(c.lng, c.lat) : 0;
          const dz = ter ? (gNow - (c.g0 || 0)) / (EARTH * c.cl) : 0;
          for (let i = 0; i < 16; i++) m64[i] = M[i];
          for (let i = 0; i < 4; i++) m64[12 + i] = M[i] * ax + M[4 + i] * ay + M[8 + i] * dz + M[12 + i];
          // (a cell wholly behind the camera: w, the depth along the view, below 0 for all of its 900 m round & altitude)
          if (m64[15] + Math.hypot(m64[3], m64[7]) * (900 / (EARTH * c.cl)) + Math.abs(m64[11]) * ((m.maxH || 120) / (EARTH * c.cl)) < 0) continue;
          // where the camera stands, from the view's own matrix (the point it maps to no place on the screen: x, y
          // and w all 0), in metres from the cell's anchor: the same in every projection and with any padding
          const a0 = m64[0], a1 = m64[4], a2 = m64[8], a3 = m64[12], b0 = m64[1], b1 = m64[5], b2 = m64[9], b3 = m64[13], c0 = m64[3], c1 = m64[7], c2 = m64[11], c3 = m64[15];
          const det = a0 * (b1 * c2 - b2 * c1) - a1 * (b0 * c2 - b2 * c0) + a2 * (b0 * c1 - b1 * c0) || 1e-30;
          const ex = (-a3 * (b1 * c2 - b2 * c1) + a1 * (b3 * c2 - b2 * c3) - a2 * (b3 * c1 - b1 * c3)) / det;
          const ey = (-a0 * (b3 * c2 - b2 * c3) + a3 * (b0 * c2 - b2 * c0) - a2 * (b0 * c3 - b3 * c0)) / det;
          const ez = (-a0 * (b1 * c3 - b3 * c1) + a1 * (b0 * c3 - b3 * c0) - a3 * (b0 * c1 - b1 * c0)) / det;
          // (from street level the haze has closed the view after two kilometres; the shade at the walls' feet shows
          // only close by)
          const far = Math.hypot(ex, ey) * EARTH * c.cl;
          if ((near && far > 2100) || (P === footP && far > 1300)) continue;
          m32.set(m64);
          gl.uniformMatrix4fv(P.u.u_m, false, m32);
          gl.uniform1f(P.u.u_mpm, 1 / (EARTH * c.cl));
          gl.uniform1f(P.u.u_cl, c.cl);
          gl.uniform3f(P.u.u_cam, ex * EARTH, -ey * EARTH, ez * EARTH * c.cl);
          const fade = c.born ? Math.min(1, (now - c.born) / 340) : 1;
          if (fade < 1) fading = true; else c.born = 0;
          gl.uniform1f(P.u.u_fade, fade);
          // a piece of the cell is drawn when the view holds any of it: its middle against the view's four sides
          // and the camera's own plane, each pushed out by the piece's reach (clip space: -w < x, y < w)
          const kE = 1 / EARTH, kZ = 1 / (EARTH * c.cl);
          const X = [a0 * kE, -a1 * kE, a2 * kZ, a3], Y = [b0 * kE, -b1 * kE, b2 * kZ, b3], Wr = [c0 * kE, -c1 * kE, c2 * kZ, c3];
          const side = (q, sx, sy) => { const p0 = Wr[0] + sx * X[0] + sy * Y[0], p1 = Wr[1] + sx * X[1] + sy * Y[1], p2 = Wr[2] + sx * X[2] + sy * Y[2]; return p0 * q.x + p1 * q.y + p2 * q.h * 0.5 + Wr[3] + sx * X[3] + sy * Y[3] + Math.hypot(p0, p1, p2) * (q.r + q.h * 0.5); };
          const seen = (q) => side(q, 0, 0) > 0 && side(q, 1, 0) > 0 && side(q, -1, 0) > 0 && side(q, 0, 1) > 0 && side(q, 0, -1) > 0;
          // (a small cell, as the tiles' houses make them: one call for each of its three, where any of it is in the view)
          const cellAll = m.maxH > 120 ? { x: 0, y: 0, r: 1000, h: m.maxH } : ALL;
          if (m.n < 9000) {
            if (!seen(cellAll)) continue;
            if (P === wallP) { gl.bindVertexArray(m.wall); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.n); drawn++; }
            else if (P === footP) { if (m.fn && fade >= 1 && far < 1100) { gl.bindVertexArray(m.foot); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.fn); drawn++; } }
            else { const rn = ez * EARTH * c.cl > 9 ? m.rn : m.lowN; if (rn) { gl.bindVertexArray(m.rvao); gl.drawArrays(gl.TRIANGLES, 0, rn); drawn++; } }
            continue;
          }
          // (from street level piece by piece; from above the cell as a whole, where any of it is in the view)
          if (!near && P !== footP) {
            if (!seen(cellAll)) continue;
            // (all of its pieces in the view: one call; else only those that are)
            if (P === wallP) {
              let all = true;
              for (const q of m.w) if (!(q.on = seen(q))) all = false;
              if (all) { gl.bindVertexArray(m.wall); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.n); drawn++; }
              else for (const q of m.w) if (q.on) { gl.bindVertexArray(q.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, q.n); drawn++; }
            } else { gl.bindVertexArray(m.rvao); gl.drawArrays(gl.TRIANGLES, 0, m.rn); drawn++; }
            continue;
          }
          if (P === wallP) { for (const q of m.w) if (seen(q)) { gl.bindVertexArray(q.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, q.n); drawn++; } }
          // (the shade at the walls' feet and, from street level, the low tops: only what is close by)
          const cx = ex * EARTH, cy = -ey * EARTH, close = (q, d) => Math.hypot(q.x - cx, q.y - cy) * c.cl - q.r < d;
          if (P === wallP) { /* drawn above */ }
          else if (P === footP) { if (fade >= 1) for (const q of m.f) if (close(q, 650) && seen(q)) { gl.bindVertexArray(q.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, q.n); drawn++; } }
          else {
            gl.bindVertexArray(m.rvao);
            for (const q of m.low) if ((!near || close(q, 900)) && seen(q)) { gl.drawArrays(gl.TRIANGLES, q.first, q.n); drawn++; }
            // (the tops above 7 m only when the camera is high enough to see one: not from a cab or beside a vehicle
            // at street level, but from the side view where it looks down)
            if (ez * EARTH * c.cl > 9) for (const q of m.high) if (seen(q)) { gl.drawArrays(gl.TRIANGLES, q.first, q.n); drawn++; }
          }
        }
      }
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
      gl.bindVertexArray(null); gl.depthMask(true); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      calls = drawn;
      if (fading) map.triggerRepaint();
    },
    onRemove() {
      map.off("sourcedata", onTile); map.off("moveend", onMove); clearTimeout(tileTimer); clearTimeout(moveTimer);
      for (const c of cells.values()) free(c);
      cells.clear(); jobs.clear();
      if (wallP) gl.deleteProgram(wallP.p);
      if (roofP) gl.deleteProgram(roofP.p);
      if (footP) gl.deleteProgram(footP.p);
      if (tex0) { gl.deleteTexture(tex0); gl.deleteTexture(tex1); tex0 = tex1 = null; }
      wallP = roofP = footP = null; active = false;
      if (covering) { covering = false; onCover(false); }
      worker?.terminate(); worker = null;
    },
  };
  return {
    layer, sync,
    // (the houses changed: Vienna's model came or went, a landmark took a house's place)
    changed() { dirtyTiles = true; epoch++; sync(); },
    get covering() { return covering; },
    get available() { return ok; },
    // for the checks: what is drawn
    get stats() {
      const t = { cells: 0, ready: 0, building: jobs.size, calls, walls: 0, roofTris: 0, hidden: 0, trimmed: 0, twice: 0, cut: 0, parts: 0, joined: 0, covering, active, worker: !!worker };
      for (const c of cells.values()) { t.cells++; if (c.mesh) { t.ready++; t.walls += c.mesh.n; t.roofTris += c.mesh.rn / 3; } if (c.stats) for (const k of ["hidden", "trimmed", "twice", "cut", "parts", "joined"]) t[k] += c.stats[k] || 0; }
      return t;
    },
  };
}
