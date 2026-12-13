"""Flughafen Wien-Schwechat (LOWW) as landmark models (scripts/landmarks_world.py builds them): the control tower,
the terminals and piers with their passenger bridges, the car parks, offices and hotels before them, and the hangars
in the west. Every outline, every stated height and level count, the fixed bridge sections, the apron's light masts
and the gates are OpenStreetMap's (data/landmarks/world.osm.json, the site "vie"); the stands the bridges reach for
are those of site/data/taxiways/LOWW.json; what OpenStreetMap does not state (a storey's height, a roof's edge, the
tower's membrane between its mapped levels) follows the published descriptions of the buildings (docs/landmarks.md).

The airport is four models, each within reach of its own anchor: vie-tower, vie-terminals, vie-city, vie-hangars.
They are drawn with the layer's materials of our time ("modern" in the header: curtain wall, ribbon windows, ribbed
cladding, metal panels, parking decks, lamps and obstruction lights, see site/landmarks.mjs)."""
import json, math, os

from landmarks import ring_dist

from landmarks_world import (B, Frame, area2, build_roof, centroid, clean, fit_rect, inside, merc_y, offset, simplify, num, pal, Mesh, Q_PROTO, R_EARTH,
                             STONE, FACADE, ROOF, COPPER, GLASS, BRONZE, GOLD, MARBLE, WATER, PLINTH, PAVING, RED, WHITE, TILE, TRIM, DARK)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# the palette's slots as the modern shader reads them
CONCRETE, WINDOWS, FLATROOF, ALU, CURTAIN, RIBBED, LAMP, MEMBRANE, CAB, DECK, ASPHALT, BEACON, PAINT, SHEET, RAIL, STEEL = (
    STONE, FACADE, ROOF, COPPER, GLASS, BRONZE, GOLD, MARBLE, WATER, PLINTH, PAVING, RED, WHITE, TILE, TRIM, DARK)
VIE_PAL = pal(stone="#C9CAC6", facade="#B9BDBF", roof="#6C7074", copper="#AAB1B6", glass="#3B5266", bronze="#33373C",
              gold="#FFE7B0", marble="#D3D7D9", water="#2C5560", plinth="#BDBEBA", paving="#55585B", red="#D8141C",
              white="#F1F2F0", tile="#9AA1A6", trim="#C3C8CB", dark="#23272C")
SKIRT = -4.0   # the walls start below the ground: the land under an airport is not quite level, the anchor's height is one


def out(r, d):
    """a counter-clockwise ring moved d metres outward."""
    return offset(r, -d)


def loft(M, levels, m):
    """faces between rings of the same number of corners: levels are (ring, z) from the bottom up."""
    for (r0, z0), (r1, z1) in zip(levels, levels[1:]):
        M.band(r0, r1, z0, z1, m)


def slab(M, r, z0, z1, m, top=None):
    """a prism seen from below too (a roof's edge, a deck, a catwalk)."""
    M.prism([r], z0, z1, m, m if top is None else top, bottom=True)


def rim(M, r, d, z0, z1, m, top=None):
    """a roof's edge reaching d metres out beyond its walls: a ring, the roof itself left to what is under it."""
    M.prism([out(r, d), r[::-1]], z0, z1, m, m if top is None else top, bottom=True)


# ------------------------------------------------------------------------------------------------------- the tower
def tower(L):
    """109 m (2005): a glazed base of 25 m on a square of 24 m, the shaft in a membrane drawn in from the base's
    square to a waist and turned on its way up, the head from 78 m: two glazed floors, the gallery at 96 m, the cab
    with its panes leaning out from 98 to 104 m, the technical drum, radome, antennas and obstruction lights.
    The levels are OpenStreetMap's building parts; the membrane between them is a ruled skin over rings."""
    L.anchor_on("relation", 12998268)
    base = L.ring("relation", 12998268)
    F, w, d = fit_rect(base)
    cx, cy = F.ox, F.oy
    far, near = L.far, L.near
    b = B(far, Frame(cx, cy, 0))
    # the base building: glass to its parapet
    far.walls(base, SKIRT, 24.2, CURTAIN)
    slab(far, out(base, 0.35), 24.2, 25.0, RAIL, FLATROOF)
    L.cut_ring(base)
    L.check("tower base", base, F, -w / 2, w / 2, -d / 2, d / 2)

    # the membrane: from the square at 25 m to the waist at 60 m and out again under the head, turned by 40 degrees
    n, half = 32, min(w, d) / 2 - 0.6
    def skin(t):
        k = t ** 0.8                                         # how round (0 the square, 1 a circle)
        rad = 6.2 + (half - 6.2) * (1 - t / 0.7) ** 1.7 if t < 0.7 else 6.2 + 2.0 * ((t - 0.7) / 0.3) ** 2
        turn = F.angle + math.radians(40) * t
        ring = []
        for i in range(n):
            a = 2 * math.pi * i / n
            sq = 1 / max(abs(math.cos(a)), abs(math.sin(a)))  # (the square's radius toward a, its half side 1)
            r = rad * ((1 - k) * sq + k)
            ring.append((cx + r * math.cos(a + turn), cy + r * math.sin(a + turn)))
        return ring
    steps = 12
    levels = [(skin(i / steps), 25.0 + 50.0 * i / steps) for i in range(steps + 1)]
    loft(far, levels, MEMBRANE)
    # (the steel rings the membrane is stretched over, and the seams running up with its turn)
    for i in range(2, steps, 2):
        r, z = levels[i]
        far.band(out(r, 0.12), out(r, 0.12), z - 0.2, z + 0.2, STEEL)
    for q in range(4):
        i = q * n // 4 + n // 8
        for (r0, z0), (r1, z1) in zip(levels, levels[1:]):
            p0, p1 = out(r0, 0.1)[i], out(r1, 0.1)[i]
            near.beam((*p0, z0), (*p1, z1), 0.3, 0.3, STEEL)

    # the head, on OpenStreetMap's rings: the neck, two glazed floors with a metal band between, the gallery
    neck = [(cx + 5.6 * math.cos(2 * math.pi * i / 20), cy + 5.6 * math.sin(2 * math.pi * i / 20)) for i in range(20)]
    far.walls(neck, 74.0, 78.4, CONCRETE)
    hr = simplify(L.ring("way", 420876945), 0.15)
    slab(far, hr, 78.0, 81.0, RAIL)
    far.walls(hr, 81.0, 86.0, CURTAIN)
    slab(far, out(hr, 0.25), 86.0, 91.0, ALU)
    far.walls(hr, 91.0, 96.0, CURTAIN)
    gal = out(hr, 1.5)
    slab(far, gal, 96.0, 96.5, RAIL)
    far.walls(hr, 96.5, 98.0, ALU)
    for i in range(len(gal)):
        a, c = out(hr, 1.4)[i], out(hr, 1.4)[(i + 1) % len(gal)]
        near.beam((*a, 97.6), (*c, 97.6), 0.08, 0.08, STEEL)
        near.beam((*a, 96.5), (*a, 97.6), 0.08, 0.08, STEEL)
    # the cab: its panes lean out (no glare from the apron's lights), a roof with a wide edge
    cab = simplify(L.ring("way", 418262913), 0.15)
    far.walls(cab, 98.0, 99.0, ALU)
    loft(far, [(cab, 99.0), (out(cab, 1.3), 103.3)], CAB)
    for i in range(len(cab)):
        near.beam((*cab[i], 99.0), (*out(cab, 1.3)[i], 103.3), 0.22, 0.22, RAIL)
    slab(far, out(cab, 2.0), 103.3, 104.0, RAIL, FLATROOF)
    # the technical drum, the radome, antennas, the red lights
    b.cyl(0, 0, 104.0, 106.0, 3.4, 3.4, ALU, 16)
    b.dome(0, 0, 106.0, 1.7, 1.5, PAINT, 12, 3)
    far.beam((cx, cy, 107.4), (cx, cy, 109.0), 0.22, 0.22, STEEL)
    far.box(cx, cy, 109.0, 0.5, 0.5, 0.45, BEACON)
    top = out(cab, 1.6)
    for i in range(0, len(top), max(1, len(top) // 4)):
        x, y = top[i]
        far.box(x, y, 104.0, 0.5, 0.5, 0.5, BEACON)
        near.beam((x, y, 104.0), (x, y, 107.2), 0.07, 0.07, STEEL)
    for a in (0.6, 2.2, 3.9, 5.3):
        x, y = cx + 2.6 * math.cos(a), cy + 2.6 * math.sin(a)
        near.beam((x, y, 106.0), (x, y, 108.6), 0.09, 0.09, PAINT)
    L.height = 109.0


# ------------------------------------------------------------------------------------- the airport's own frame
ARP = (16.5697, 48.1103)   # the reference point site/data/taxiways/LOWW.json counts from (its "lon", "lat")


def arp(lon, lat):
    """metres east and north of the airport's reference point (to say which building belongs to which model)."""
    k = math.cos(math.radians(ARP[1]))
    return (math.radians(lon - ARP[0]) * R_EARTH * k, (merc_y(lat) - merc_y(ARP[1])) * k)


def arp_ll(x, y):
    k = math.cos(math.radians(ARP[1]))
    return (ARP[0] + math.degrees(x / (R_EARTH * k)), math.degrees(2 * math.atan(math.exp((merc_y(ARP[1]) + y / k) / R_EARTH)) - math.pi / 2))


def where(L, e):
    g = L.geom(e["type"], e["id"])
    return arp(sum(p[0] for p in g) / len(g), sum(p[1] for p in g) / len(g)) if g else None


def stands(L):
    """the stands of site/data/taxiways/LOWW.json in the model's metres: ((x, y), heading or -1), and every node."""
    T = json.load(open(os.path.join(ROOT, "site", "data", "taxiways", "LOWW.json")))
    kx = 111320 * math.cos(math.radians(T["lat"]))
    at = lambda i: L.P(T["lon"] + T["n"][2 * i] / 10 / kx, T["lat"] + T["n"][2 * i + 1] / 10 / 111320)  # noqa: E731
    return [(at(T["s"][i]), T["s"][i + 1]) for i in range(0, len(T["s"]), 2)], [at(i) for i in range(len(T["n"]) // 2)]


# ------------------------------------------------------------------------------------------------ what a tag means
LEVEL = {"transportation": 5.0, "terminal": 5.0, "office": 3.7, "hotel": 3.2, "parking": 2.9, "public": 5.0}
TALL = {"transportation": 10.9, "terminal": 10.9, "hangar": 19.0, "warehouse": 11.0, "industrial": 12.0, "service": 3.2, "roof": 5.0, "fire_station": 9.0, "storage_tank": 12.0,
        "guardhouse": 3.2, "container": 2.9, "supermarket": 6.0, "retail": 4.0, "train_station": 9.0, "transformer_tower": 8.0}
DARKS = ("black", "dimgray", "dimgrey", "#000000")
BLUES = ("navy", "steelblue", "teal", "#0400ff")


def kind_of(t):
    k = t.get("building:part") or t.get("building") or "yes"
    if k == "yes" and t.get("aeroway") == "terminal":
        k = "transportation"
    if k == "yes" and t.get("amenity") == "parking":
        k = "parking"
    return k


def heights(t, up=None):
    """(base, top, storey) of a building or part: its stated height and min_height, else its levels at the storey of
    its kind, else what such a building commonly has. up: its building's tags, for what the part leaves out."""
    k = kind_of(t)
    if k in ("yes", "roof", "bridge") and up:
        lh = LEVEL.get(kind_of(up), 3.6)
    else:
        lh = LEVEL.get(k, 3.6)
    base = num(t.get("min_height"))
    if base is None:
        base = (num(t.get("building:min_level"), 0) or 0) * lh
    top = num(t.get("height"))
    if top is None:
        lv = num(t.get("building:levels"))
        if lv and k != "bridge":
            top = lv * lh + (0.9 if k != "roof" else 0)
        elif k == "bridge":
            top = base + 4.0
        else:
            top = TALL.get(k, 7.0 if not up else heights(up)[1])
    if k == "bridge" and base == 0:
        base = max(0.0, top - 4.0) if top > 6 else 4.6
        top = max(top, base + 3.2)
    return base, max(top, base + 0.6), lh


def dress(t, up=None):
    """how a building or part is clad, from its kind, colour and material (the part's, else its building's)."""
    g = lambda key: t.get(key) or (up or {}).get(key) or ""  # noqa: E731
    k, col, mat = kind_of(t), g("building:colour") or g("colour"), g("building:material")
    if k == "yes" and up:
        k = kind_of(up)
    if k == "roof":
        return ("canopy",)
    if k == "bridge":
        return ("bridge",)
    if k == "parking":
        return ("parking",)
    if k == "hangar":
        return ("hangar",)
    if k == "hotel":
        return ("windows",)
    if col in DARKS:
        return ("banded", RIBBED, CURTAIN, 0.30, 0.84)
    if col in BLUES or (mat == "glass" and k == "office"):
        return ("curtain",)
    if mat == "glass" or k in ("transportation", "terminal", "public", "train_station"):
        return ("banded", ALU, CURTAIN, 0.22, 0.88)
    if k == "office":
        return ("banded", ALU, CURTAIN, 0.30, 0.80)
    if k in ("warehouse", "industrial", "service", "container", "transformer_tower") or mat == "metal":
        return ("plain", SHEET)
    if k == "storage_tank":
        return ("plain", PAINT)
    if (num(t.get("building:levels"), 0) or 0) >= 3:
        return ("windows",)
    return ("plain", CONCRETE)


def roof_mat(t, up=None):
    c = t.get("roof:colour") or (up or {}).get("roof:colour") or ""
    return SHEET if c in ("silver", "lightgrey", "lightgray", "metal", "white") else FLATROOF


# ---------------------------------------------------------------------------------------------------- shapes
def rectish(r):
    F, w, d = fit_rect(r)
    return (F, w, d) if abs(area2(r)) > 0.84 * w * d else None


def barrel(M, F, w, d, z, rise, m, gable, k=8):
    """a vault over a rectangle (F at its middle, w along u, d along v): the arch across v, the ridge along u."""
    zf = lambda v: z + rise * (1 - (2 * v / d) ** 2)  # noqa: E731
    for i in range(k):
        v0, v1 = -d / 2 + d * i / k, -d / 2 + d * (i + 1) / k
        M.quad((*F.p(-w / 2, v0), zf(v0)), (*F.p(w / 2, v0), zf(v0)), (*F.p(w / 2, v1), zf(v1)), (*F.p(-w / 2, v1), zf(v1)), m)
        for u in (-w / 2, w / 2):
            M.quad((*F.p(u, v0), z), (*F.p(u, v1), z), (*F.p(u, v1), zf(v1)), (*F.p(u, v0), zf(v0)), gable)


def banded(M, r, z0, z1, lh, solid, glazed, a, b):
    """walls in storeys: a spandrel, a ribbon of glass from a to b of the storey's height, a spandrel."""
    z = z0
    first = True
    while z < z1 - 0.3:
        top = min(z1, z + lh)
        if top - z < 0.6 * lh:
            M.walls(r, z, top, solid)
            break
        za, zb = z + a * lh, z + b * lh
        M.walls(r, SKIRT if first and z0 <= 0 else z, za, solid)
        M.walls(r, za, min(zb, top), glazed)
        if zb < top:
            M.walls(r, zb, top, solid)
        z, first = top, False


def tunnel(M, a, b, w, za, zb, h, side=CURTAIN, shell=ALU, ends=True):
    """a walkway from a to b (x, y), w wide and h high, its floor at za and zb: glass sides, a metal shell."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    ln = math.hypot(dx, dy) or 1
    nx, ny = -dy / ln * w / 2, dx / ln * w / 2
    al, ar, bl, br = (a[0] + nx, a[1] + ny), (a[0] - nx, a[1] - ny), (b[0] + nx, b[1] + ny), (b[0] - nx, b[1] - ny)
    M.quad((*al, za), (*bl, zb), (*bl, zb + h), (*al, za + h), side)
    M.quad((*ar, za), (*br, zb), (*br, zb + h), (*ar, za + h), side)
    M.quad((*al, za + h), (*bl, zb + h), (*br, zb + h), (*ar, za + h), shell)
    M.quad((*al, za), (*bl, zb), (*br, zb), (*ar, za), shell)
    if ends:
        M.quad((*al, za), (*ar, za), (*ar, za + h), (*al, za + h), shell)
        M.quad((*bl, zb), (*br, zb), (*br, zb + h), (*bl, zb + h), shell)


def rnd(seed):
    """numbers in 0..1 that are the same at every build (where the units stand on a roof)."""
    s = seed & 0x7FFFFFFF or 1
    while True:
        s = (s * 1103515245 + 12345) & 0x7FFFFFFF
        yield s / 0x7FFFFFFF


def proto_unit():
    """a rooftop air handler: a metal case of 4 by 2.2 m on a frame, its fans' cowl on top."""
    M = Mesh(Q_PROTO)
    M.box(0, 0, 0.3, 4.0, 2.2, 1.7, ALU)
    M.box(-0.9, 0, 2.0, 1.4, 1.4, 0.35, STEEL)
    M.box(0.9, 0, 2.0, 1.4, 1.4, 0.35, STEEL)
    return M


def proto_mast(h=30.0):
    """an apron floodlight mast: a tapering pole, the lamps' frame on top, an obstruction light."""
    M = Mesh(Q_PROTO)
    M.cyl(0, 0, 0, h, 0.42, 0.2, ALU, 6, False)
    M.box(0, 0, h - 0.3, 3.6, 0.5, 0.25, STEEL)
    M.box(0, 0.25, h - 2.0, 3.4, 0.3, 1.7, LAMP)
    M.box(0, 0, h, 0.3, 0.3, 0.3, BEACON)
    return M


def proto_column(h=4.6, r=0.45):
    M = Mesh(Q_PROTO)
    M.cyl(0, 0, SKIRT, h, r, r, CONCRETE, 8, False)
    return M


def proto_bogie():
    """a passenger bridge's drive: the two wheels under their beam (the columns above are the far mesh's)."""
    M = Mesh(Q_PROTO)
    M.box(0, 0, 0.9, 4.4, 0.5, 0.4, STEEL)
    for x in (-1.5, 1.5):
        M.box(x, 0, 0, 0.45, 1.1, 1.1, STEEL)
    return M


def units(L, r, z, seed, most=12):
    """air handlers on a large flat roof (close up only), a share of them by its area, in rows along its long side."""
    a = abs(area2(r))
    if a < 900:
        return
    F, w, d = fit_rect(r)
    g, n, tries = rnd(seed), min(most, int(a / 1400) + 1), 0
    inner = offset(r, 4.5)
    while n > 0 and tries < 80:
        tries += 1
        u, v = (next(g) - 0.5) * (w - 12), (round((next(g) - 0.5) * 3) / 3) * (d - 12)
        p = F.p(u, v)
        if inside(p, r) and inside(p, inner):
            L.put("unit", proto_unit, p[0], p[1], z, math.degrees(F.angle))
            n -= 1


# ---------------------------------------------------------------------------------------------- one building
class Parts:
    """OpenStreetMap's building parts of the site (ways and multipolygons) with their rings, asked for by outline."""

    def __init__(self, L):
        self.all, self.taken = [], set()
        for e in L.els:
            t = e.get("tags", {})
            if t.get("building:part", "no") == "no" or e["type"] == "node":
                continue
            try:
                r = L.ring(e["type"], e["id"])
            except (KeyError, ValueError):
                continue
            if len(r) >= 3 and abs(area2(r)) > 4:
                self.all.append((t, r, e["id"], centroid(r)))

    def of(self, ring):
        """the parts lying in an outline (most of their corners) that no building has taken yet: a part is built
        once, with the smallest building around it."""
        wide = offset(ring, -1.0)
        xs, ys = [p[0] for p in wide], [p[1] for p in wide]
        got = [(t, r, i) for t, r, i, c in self.all
               if i not in self.taken and min(xs) < c[0] < max(xs) and min(ys) < c[1] < max(ys) and sum(inside(p, wide) for p in r) >= 0.7 * len(r)]
        self.taken.update(i for _, _, i in got)
        return got


def block(L, r, t, up, eid, report=None):
    """one building or part as its tags dress it. Returns its top."""
    far, near = L.far, L.near
    z0, z1, lh = heights(t, up)
    how = dress(t, up)
    r = simplify(r, 0.25) if len(r) > 8 else r
    a = abs(area2(r))
    rm = roof_mat(t, up)
    shape = t.get("roof:shape", "flat")
    if how[0] == "canopy":
        slab(far, r, z1 - 0.5, z1, RAIL, rm)
        F, w, d = fit_rect(r)
        if w > 14 and z1 - 0.5 > 2.5:
            nu, nv = max(2, min(9, round(w / 14) + 1)), 2 if d > 9 else 1
            for i in range(nu):
                for j in range(nv):
                    p = F.p(-w / 2 + 1.5 + (w - 3) * i / (nu - 1), (-d / 2 + 1.5 + (d - 3) * j / max(1, nv - 1)) if nv > 1 else 0)
                    if inside(p, r):
                        far.beam((*p, SKIRT), (*p, z1 - 0.5), 0.5, 0.5, CONCRETE)
        return z1
    if how[0] == "bridge":
        far.walls(r, z0, z1 - 0.3, CURTAIN)
        slab(far, out(r, 0.15), z1 - 0.3, z1, ALU, FLATROOF)
        far.cap([r], z0, ALU)
        return z1
    if how[0] == "hangar":
        return hangar(L, r, t, eid)
    if how[0] == "parking":
        # the decks behind their parapets (the shader's), the top deck open, a stair tower at the corners of the long sides
        far.walls(r, SKIRT, z1, DECK)
        far.cap([offset(r, 0.3)] if a > 300 else [r], z1 - 1.1, ASPHALT)
        F, w, d = fit_rect(r)
        for su, sv in ((-1, -1), (1, 1), (-1, 1), (1, -1))[:4 if w > 90 else 2]:
            p = F.p(su * (w / 2 - 4.5), sv * (d / 2 - 3.5))
            if inside(p, r):
                far.box(p[0], p[1], SKIRT, 7.0, 5.0, z1 + 3.2 - SKIRT, CONCRETE, F.angle, FLATROOF)
        return z1 + 3.2
    low = SKIRT if z0 <= 0 else z0
    par = 0.4 if a > 150 and shape == "flat" else 0.0   # (a parapet: the roof lies a little below the walls' top)
    if how[0] == "banded":
        banded(far, r, z0, z1, lh, how[1], how[2], how[3], how[4])
    elif how[0] == "curtain":
        far.walls(r, low, z1 - 0.7, CURTAIN)
        far.walls(r, z1 - 0.7, z1, ALU)
    elif how[0] == "windows":
        far.walls(r, low, z1, WINDOWS)
    else:
        far.walls(r, low, z1, how[1])
    if z0 > 0:
        far.cap([r], z0, ALU)
    rh = num(t.get("roof:height"), None)
    rect = rectish(r)
    if shape in ("round", "many") and rect and (rh or 0) != 0:
        F, w, d = rect
        barrel(far, F, w, d, z1, rh or min(6.0, d / 7), rm, how[1] if how[0] in ("banded", "plain") else ALU)
        return z1 + (rh or min(6.0, d / 7))
    if shape in ("pyramidal", "dome", "hipped", "gabled") and a < 3000:
        build_roof(far, r, z1, rh or 2.0, shape, rm, CONCRETE)
        return z1 + (rh or 2.0)
    far.cap([r], z1 - par, rm)
    if how[0] != "parking" and z1 > 5:
        units(L, r, z1 - par, eid)
    return z1


def building(L, P, e, report, special=None):
    """a building of OpenStreetMap: its parts where it has them (and its outline under them where they leave most of
    it bare), else its outline; the ground under it cleared of the map's own houses."""
    t = e.get("tags", {})
    try:
        ring = L.ring(e["type"], e["id"])
    except (KeyError, ValueError):
        return None
    if len(ring) < 3:
        return None
    a = abs(area2(ring))
    parts = [(pt, pr, pi) for pt, pr, pi in P.of(ring) if pi != e["id"] or e["type"] != "way"]
    if special and special(L, e, ring, parts):
        top, how = L.height, "by hand"
    else:
        covered = sum(abs(area2(pr)) for pt, pr, pi in parts if heights(pt, t)[0] < 1 and kind_of(pt) != "roof")
        top = 0
        if not parts or covered < 0.75 * a:
            top = block(L, offset(ring, 0.3) if parts else ring, t, None, e["id"])
        # (a part standing in a larger one with a wall in the larger's own plane, a stair core in a pier's end: set
        # out a hand's width, or the two walls would flicker through each other)
        parts.sort(key=lambda q: -abs(area2(q[1])))
        zs = [heights(pt, t)[:2] for pt, pr, pi in parts]
        for k, (pt, pr, pi) in enumerate(parts):
            if any(zs[j][0] < zs[k][1] and zs[k][0] < zs[j][1] and sum(ring_dist(q, parts[j][1]) < 0.3 for q in pr) >= 2 for j in range(k)):
                pr = out(pr, 0.35)
            top = max(top, block(L, pr, pt, t, pi))
            L.hide = getattr(L, "hide", set()) | {pi * 10 + k for k in (0, 1, 2, 3)}
        how = f"{len(parts)} parts" if parts else "outline"
    # (the map tiles' building of this outline, by its number there: gone as soon as the model is, before the layer
    # has looked under it)
    L.hide = getattr(L, "hide", set()) | {e["id"] * 10 + k for k in (0, 1, 2, 3)}
    cut = simplify(ring, 0.6) if len(ring) > 12 else ring
    L.cut_ring(cut, 1.5 if a > 200 else 0.8)
    report.append((t.get("name") or t.get("ref") or "", f"{e['type'][0]}{e['id']}", kind_of(t), round(a), round(top, 1),
                   "stated" if t.get("height") else "levels" if t.get("building:levels") else "parts" if parts else "assumed", how))
    return ring


def ensemble(L, mine, special=None, least=40.0):
    """every building of the site that mine(tags, (x, y) from the reference point, element) takes, largest first."""
    P = Parts(L)
    report, rings = [], {}
    todo = []
    for e in L.els:
        t = e.get("tags", {})
        if "building" not in t or e["type"] == "node":
            continue
        # (the tower's grouping relation and its outline are the tower model's)
        if e["id"] in (6693875, 12998268):
            continue
        c = where(L, e)
        if c and mine(t, c, e):
            todo.append(e)
    todo.sort(key=lambda e: abs(area2(L.ring(e["type"], e["id"]))))
    for e in todo:
        sp = (special or {}).get(e["id"])
        r = None
        try:
            if abs(area2(L.ring(e["type"], e["id"]))) >= least:
                r = building(L, P, e, report, sp)
        except (KeyError, ValueError, AssertionError):
            r = None
        if r:
            rings[e["id"]] = r
    L.notes.append(f"{len(report)} buildings of OpenStreetMap: " + ", ".join(f"{n or i} ({k}, {h} m {src})" for n, i, k, a, h, src, how in sorted(report, key=lambda x: -x[3])[:14]) + " ...")
    L.report = report
    return rings


def masts(L, mine):
    """the apron's floodlight masts where OpenStreetMap has them, at their stated heights: a slim stand-in from afar,
    the mast with its lamps close up."""
    n = 0
    for e in L.els:
        t = e.get("tags", {})
        if e["type"] != "node" or t.get("man_made") != "mast" or t.get("tower:type") != "lighting":
            continue
        if not mine(arp(e["lon"], e["lat"])):
            continue
        x, y = L.P(e["lon"], e["lat"])
        h = num(t.get("height"), 30.0)
        L.put("mast", proto_mast, x, y, 0, 0, h / 30.0)
        L.lo.beam((x, y, 0), (x, y, h), 0.7, 0.7, ALU)
        L.lo.box(x, y, h - 2.0, 3.2, 0.8, 1.8, LAMP)
        n += 1
    L.notes.append(f"{n} floodlight masts")


def viaducts(L, mine):
    """the roads and paths OpenStreetMap carries on bridges here: a deck at its layer's height on columns."""
    WIDE = {"motorway": 12, "motorway_link": 8, "primary": 14, "primary_link": 8, "tertiary": 11, "unclassified": 9, "service": 6.5}
    n = 0
    for e in L.els:
        t = e.get("tags", {})
        if e["type"] != "way" or t.get("bridge") != "yes" or "highway" not in t or "building" in t:
            continue
        c = where(L, e)
        if not c or not mine(c):
            continue
        line = clean([L.P(*p) for p in L.geom("way", e["id"])], 0.3)
        if len(line) < 2:
            continue
        w = WIDE.get(t["highway"], 3.2)
        z = 5.6 * (num(t.get("layer"), 1) or 1)
        from landmarks import polyline_offset
        lft, rgt = polyline_offset(line, w / 2), polyline_offset(line, -w / 2)
        for i in range(len(line) - 1):
            L.far.quad((*lft[i], z), (*lft[i + 1], z), (*rgt[i + 1], z), (*rgt[i], z), ASPHALT)
            L.far.quad((*lft[i], z - 1.0), (*lft[i + 1], z - 1.0), (*rgt[i + 1], z - 1.0), (*rgt[i], z - 1.0), CONCRETE)
            for side in (lft, rgt):
                L.far.quad((*side[i], z - 1.0), (*side[i + 1], z - 1.0), (*side[i + 1], z + 0.9), (*side[i], z + 0.9), CONCRETE)
        # (its columns, 22 m apart along it)
        run = 11.0
        for a, b in zip(line, line[1:]):
            ln = math.hypot(b[0] - a[0], b[1] - a[1])
            while run < ln:
                p = (a[0] + (b[0] - a[0]) * run / ln, a[1] + (b[1] - a[1]) * run / ln)
                L.far.beam((*p, SKIRT), (*p, z - 1.0), 1.1, 1.1, CONCRETE)
                run += 22.0
            run -= ln
        n += 1
    L.notes.append(f"{n} road and foot bridges")

# ------------------------------------------------------------------------------------------- passenger bridges
def bridge_head(L, D, f, sill=4.2):
    """the cab at the aircraft's door: D its middle, f the aircraft's heading (a unit vector); its floor at the sill."""
    ang = math.atan2(f[1], f[0])
    L.far.box(D[0], D[1], sill - 0.3, 3.4, 3.0, 3.0, ALU, ang, FLATROOF)
    lx, ly = -f[1], f[0]
    L.far.box(D[0] - lx * 1.65, D[1] - ly * 1.65, sill - 0.1, 2.4, 0.45, 2.5, STEEL, ang)


def bridge_run(L, E, D, zE=4.3, sill=4.2):
    """the turning drum on its column at E, the telescoping walkway in two glazed sections down to the cab's edge
    near D, its drive's portal two thirds along."""
    far = L.far
    drum = [(E[0] + 2.5 * math.cos(2 * math.pi * k / 10), E[1] + 2.5 * math.sin(2 * math.pi * k / 10)) for k in range(10)]
    slab(far, drum, zE - 0.3, zE + 3.2, ALU, FLATROOF)
    far.beam((*E, SKIRT), (*E, zE - 0.3), 1.0, 1.0, CONCRETE)
    dx, dy = D[0] - E[0], D[1] - E[1]
    ln = math.hypot(dx, dy)
    ux, uy = dx / ln, dy / ln
    a = (E[0] + ux * 2.3, E[1] + uy * 2.3)
    b = (D[0] - ux * 1.6, D[1] - uy * 1.6)
    m = (a[0] + (b[0] - a[0]) * 0.55, a[1] + (b[1] - a[1]) * 0.55)
    zb = sill - 0.3
    zm = zE + (zb - zE) * 0.55
    tunnel(far, a, m, 2.7, zE, zm, 2.9)
    tunnel(far, m, b, 2.2, zm + 0.1, zb + 0.1, 2.6)
    p = (a[0] + (b[0] - a[0]) * 0.72, a[1] + (b[1] - a[1]) * 0.72)
    zp = zE + (zb - zE) * 0.72
    for s in (-1.7, 1.7):
        q = (p[0] - uy * s, p[1] + ux * s)
        far.beam((*q, 1.0), (*q, zp + 0.2), 0.32, 0.32, STEEL)
    L.put("bogie", proto_bogie, p[0], p[1], 0, math.degrees(math.atan2(uy, ux)) + 90)


def jetbridges(L, region):
    """a passenger bridge at the outer end of every fixed bridge section OpenStreetMap has at the piers (building
    parts of the kind bridge, 15 m and longer and at most 6.5 m wide) and along every aeroway=jet_bridge line: docked at
    the stand of site/data/taxiways/LOWW.json it serves, or drawn back where no stand tells where to. Docked means at
    the left front door of the aircraft the map parks there: its model stands with its main gear on the stand's node
    (site/aircraft-shapes.mjs: an A320's main gear 17.7 m and its first door 5.1 m from the nose), so the door is
    12.6 m ahead of the node, and the cab's middle 3.6 m left of the axis (a fuselage of 3.95 m). A stand takes one
    bridge: the nearest fitting."""
    st, _ = stands(L)
    known = [(p, h) for p, h in st if h >= 0]
    full = []
    for p, h in st:
        if h < 0 and known:
            q, hq = min(known, key=lambda s: math.dist(s[0], p))
            h = hq if math.dist(q, p) < 70 else -1
        full.append((p, h))
    docked = parked = 0
    used, table = set(), []

    def dock(E, away, line=None):
        nonlocal docked, parked
        best = None
        for S, hd in full:
            if hd < 0 or math.dist(S, E) > 50 or S in used:
                continue
            f = (math.sin(math.radians(hd)), math.cos(math.radians(hd)))
            l = (-f[1], f[0])
            fw, lf = (E[0] - S[0]) * f[0] + (E[1] - S[1]) * f[1], (E[0] - S[0]) * l[0] + (E[1] - S[1]) * l[1]
            if 5 <= lf <= 30 and -12 <= fw <= 32:
                cost = abs(lf - 11) + 0.5 * abs(fw - 14)
                if best is None or cost < best[0]:
                    best = (cost, S, f, l)
        if best:
            _, S, f, l = best
            D = (S[0] + f[0] * 12.6 + l[0] * 3.6, S[1] + f[1] * 12.6 + l[1] * 3.6)
            if 6.5 <= math.dist(E, D) <= 42:
                bridge_run(L, E, D)
                bridge_head(L, D, f)
                used.add(S)
                table.append(f"{math.dist(E, D):.0f}")
                docked += 1
                return
        if line:
            # (no stand to dock at: as OpenStreetMap draws it)
            D = line[-1]
            ln = math.dist(E, D)
            bridge_run(L, E, D)
            bridge_head(L, D, (-(D[1] - E[1]) / ln, (D[0] - E[0]) / ln))
            parked += 1
            return
        # drawn back: 13 m on, turned a little off the fixed section's line
        c, s = math.cos(math.radians(-32)), math.sin(math.radians(-32))
        v = (away[0] * c - away[1] * s, away[0] * s + away[1] * c)
        D = (E[0] + v[0] * 13, E[1] + v[1] * 13)
        bridge_run(L, E, D)
        bridge_head(L, D, (-v[1], v[0]))
        parked += 1

    for e in L.els:
        t = e.get("tags", {})
        if e["type"] != "way":
            continue
        c = where(L, e)
        if not c or not region(c):
            continue
        if t.get("building:part") == "bridge":
            g = clean([L.P(*p) for p in L.geom("way", e["id"])])
            if len(g) < 4:
                continue
            F, w, d = fit_rect(g)
            if w < 15 or d > 6.5:
                continue
            ends = [F.p(-w / 2 + 0.5, 0), F.p(w / 2 - 0.5, 0)]
            near = lambda p: min(math.dist(p, s[0]) for s in st)  # noqa: E731
            E, I = sorted(ends, key=near)
            ln = math.dist(E, I)
            dock(E, ((E[0] - I[0]) / ln, (E[1] - I[1]) / ln))
        elif t.get("aeroway") == "jet_bridge":
            line = clean([L.P(*p) for p in L.geom("way", e["id"])], 0.5)
            if len(line) < 2:
                continue
            near = lambda p: min(math.dist(p, s[0]) for s in st)  # noqa: E731
            if near(line[0]) < near(line[-1]):
                line = line[::-1]
            # (the line's end at the pier is the drum; from there to the stand's door as the others, else along the line)
            E, D = line[0], line[-1]
            ln = math.dist(E, D)
            dock(E, ((D[0] - E[0]) / ln, (D[1] - E[1]) / ln), line)
    L.notes.append(f"{docked + parked} passenger bridges: {docked} docked at a stand of LOWW.json each at its own (walkways of "
                   f"{', '.join(sorted(table, key=float))} m), {parked} drawn back")


# ------------------------------------------------------------------------------------------------------- hangars
def hangar(L, r, t, eid):
    """a maintenance hangar: sheet walls to the eaves, a low vault over the span, the door's leaves along the long
    side toward the taxiways with a band of glass over them, the roof's trusses outside (close up)."""
    far, near = L.far, L.near
    F, w, d = fit_rect(r)
    eave = num(t.get("height")) or (24.0 if w > 100 else 15.0)
    rise = d / 11
    far.walls(r, SKIRT, eave, SHEET)
    barrel(far, F, w, d, eave, rise, ALU, SHEET)
    cx, cy = F.ox, F.oy
    close = [p for p in getattr(L, "taxi", []) if math.dist(p, (cx, cy)) < 260]
    sv = -1.0
    if close:
        mx, my = sum(p[0] for p in close) / len(close), sum(p[1] for p in close) / len(close)
        sv = 1.0 if F.uv(mx, my)[1] > 0 else -1.0
    v = sv * (d / 2 + 0.3)
    u0, u1 = -0.44 * w, 0.44 * w
    P = lambda u, z: (*F.p(u, v), z)  # noqa: E731
    far.quad(P(u0, 0.2), P(u1, 0.2), P(u1, eave - 3.4), P(u0, eave - 3.4), PAINT)
    far.quad(P(u0, eave - 3.0), P(u1, eave - 3.0), P(u1, eave - 0.8), P(u0, eave - 0.8), CURTAIN)
    vt = sv * (d / 2 + 0.5)
    for k in range(7):
        u = u0 + (u1 - u0) * k / 6
        near.beam((*F.p(u, vt), 0.2), (*F.p(u, vt), eave - 3.4), 0.35, 0.35, STEEL)
    near.beam((*F.p(u0, vt), eave - 3.2), (*F.p(u1, vt), eave - 3.2), 0.5, 0.5, STEEL)
    n = max(3, round(w / 14))
    for k in range(n + 1):
        u = -w / 2 + w * k / n
        pts = [(*F.p(u, -d / 2 + d * j / 8), eave + rise * (1 - (2 * (-d / 2 + d * j / 8) / d) ** 2) + 0.35) for j in range(9)]
        for a, b in zip(pts, pts[1:]):
            near.beam(a, b, 0.5, 0.7, STEEL)
    return eave + rise


# ---------------------------------------------------------------------------------------------- the four models
def in_city(t, c):
    """before the terminals: the car parks, offices, hotels and the station (not the terminals' own buildings)."""
    x, y = c
    if t.get("aeroway") == "terminal":
        return False
    return (-1110 < x < -140 and 1322 <= y < 1600) or (-570 < x < -240 and 1135 < y < 1322)


def roof_glass(L, r, z, rise=0.0, rows=3, step=30.0, size=(18.0, 3.4), units_too=True):
    """skylights in rows along a long roof, and the roof's plant rooms on its middle line."""
    F, w, d = fit_rect(r)
    k = 0
    for j in range(rows):
        v = (j - (rows - 1) / 2) * d / (rows + 0.6)
        u = -w / 2 + step * 0.6
        while u < w / 2 - step * 0.6:
            zz = z + rise * (1 - (2 * v / d) ** 2)
            ring = F.rect(u - size[0] / 2, u + size[0] / 2, v - size[1] / 2, v + size[1] / 2)
            if all(inside(p, r) for p in ring):
                if units_too and j == rows // 2 and k % 4 == 1:
                    L.far.prism([F.rect(u - 7, u + 7, v - 4.5, v + 4.5)], zz - 0.3, zz + 3.4, ALU, FLATROOF)
                else:
                    L.far.prism([ring], zz - 0.3, zz + 0.8, RAIL, CURTAIN)
            u += step
            k += 1


def terminals(L):
    """Terminal 3 with its check-in hall and the Pier Nord (the F and G gates), Terminals 1, 1A and 2, the Pier West
    (C gates) and Pier Ost (D gates), the forecourt's roofs, the fixed bridge sections and the passenger bridges at
    the stands, the apron's floodlight masts and the fire station by the runway."""
    L.anchor(*arp_ll(-480, 1010))
    L.taxi = stands(L)[1]

    def mine(t, c, e):
        x, y = c
        if 300 < x < 460 and 300 < y < 430:
            return True
        return -1070 < x < 140 and 730 < y < 1322 and not in_city(t, c)
    rings = ensemble(L, mine)
    P = lambda i: L.ring("way", i)  # noqa: E731
    # Terminal 3's roof: its edge reaching out over the glass, skylights and plant rooms on it
    if ("way", 578620446) in L.by:
        r = simplify(P(578620446), 0.4)
        rim(L.far, r, 3.2, 29.5, 30.0, RAIL, FLATROOF)
        loft(L.far, [(out(r, 3.2), 29.5), (out(r, 0.4), 28.6)], RAIL)
        roof_glass(L, r, 30.0, 1.0, rows=3, step=26.0)
    # the Pier Nord's raised middle: the same edge, a line of skylights
    if ("way", 578204805) in L.by:
        r = P(578204805)
        rim(L.far, r, 1.6, 29.6, 30.0, RAIL, FLATROOF)
        roof_glass(L, r, 30.0, rows=1, step=24.0, size=(14.0, 3.0))
    if ("way", 578603613) in L.by:
        r = simplify(P(578603613), 0.4)
        rim(L.far, r, 1.4, 24.6, 25.0, RAIL, FLATROOF)
    # Terminal 1A: the white hall of sheds beside Terminal 1
    if ("way", 30171952) in L.by:
        r = P(30171952)
        F, w, d = fit_rect(r)
        z = heights(L.by[("way", 30171952)]["tags"], {"building": "transportation"})[1]
        b = B(L.far, F)
        for k in range(5):
            u0, u1 = -w / 2 + w * k / 5, -w / 2 + w * (k + 1) / 5
            b.gable(u0, u1, -d / 2 - 0.6, d / 2 + 0.6, z, 2.6, MEMBRANE, PAINT, along="v")
    jetbridges(L, lambda c: -1070 < c[0] < 140 and 730 < c[1] < 1322)
    masts(L, lambda c: c[0] > -1600 and c[1] < 1700)
    L.height = max(p[2] / L.q for p in L.far.v)


def city(L):
    """the airport city before the terminals: the multi-storey car parks (Parkhaus 3, 4, 7 and 8) with their decks and
    stair towers, Office Park 1 to 4, the hotels, the station's entrance, the walkways and road bridges between them."""
    L.anchor(*arp_ll(-610, 1390))
    L.taxi = []
    ensemble(L, lambda t, c, e: in_city(t, c))
    viaducts(L, lambda c: -1110 < c[0] < -140 and 1100 < c[1] < 1600)
    # the station's entrance: a canopy over its doors
    if ("way", 156546332) in L.by:
        r = L.ring("way", 156546332)
        z = heights(L.by[("way", 156546332)]["tags"])[1]
        slab(L.far, out(r, 3.5), z, z + 0.5, RAIL, CURTAIN)
    L.height = max(p[2] / L.q for p in L.far.v)


def hangars(L):
    """the west: the three large hangars and Hangars 6 to 9 with their doors toward the taxiways, the General
    Aviation Center, the workshops, catering and training buildings around them, the fire station."""
    L.anchor(*arp_ll(-2110, 1960))
    L.taxi = stands(L)[1]
    ensemble(L, lambda t, c, e: -2800 < c[0] < -1600 and 1540 < c[1] < 2420)
    masts(L, lambda c: c[0] <= -1600 and c[1] > 1300)
    L.height = max(p[2] / L.q for p in L.far.v)


WIN = {"bay": 3.0, "w": 1.8, "plinth": 3.3, "rows": [], "style": 0}
LANDMARKS = [
    {"id": "vie-tower", "name": "Tower Flughafen Wien", "site": "vie", "build": tower, "modern": 1, "drape": 1, "pal": VIE_PAL, "win": WIN,
     "addr": "1300 Wien-Flughafen"},
    {"id": "vie-terminals", "name": "Flughafen Wien – Terminals", "site": "vie", "build": terminals, "modern": 1, "drape": 1, "q": 20, "pal": VIE_PAL, "win": WIN,
     "addr": "1300 Wien-Flughafen"},
    {"id": "vie-city", "name": "Flughafen Wien – Airport City", "site": "vie", "build": city, "modern": 1, "drape": 1, "pal": VIE_PAL, "win": WIN,
     "addr": "1300 Wien-Flughafen"},
    {"id": "vie-hangars", "name": "Flughafen Wien – Hangars und General Aviation", "site": "vie", "build": hangars, "modern": 1, "drape": 1, "pal": VIE_PAL, "win": WIN,
     "addr": "Niki Lauda Allee, 1300 Wien-Flughafen"},
]
