"""Figures for the x/y coordinates post. Uses the blog-figures toolkit (figkit.py).

Data (not committed), placed in $GEO_DIR:
  land.json     Natural Earth ne_50m_land.geojson (public domain)
  streets.json  Overpass: highway ways in (-25.475,-49.325,-25.385,-49.215), "out geom" (OpenStreetMap, ODbL)

  FIGKIT_DIR=~/.claude/skills/blog-figures GEO_DIR=... FIGKIT_ROOT=... python make_figs.py
"""
import json, math, os, sys
sys.path.insert(0, os.path.expanduser(os.environ.get("FIGKIT_DIR", "~/.claude/skills/blog-figures")))
from figkit import *
from pyproj import Transformer

GEO = os.environ["GEO_DIR"]
LAND = json.load(open(f"{GEO}/land.json"))["features"]
WAYS = [w for w in json.load(open(f"{GEO}/streets.json"))["elements"] if w["type"] == "way"]
UTM = Transformer.from_crs(4326, 32722, always_xy=True)
CWB = (-49.2733, -25.4284)
SEA, LANDC = "#dbe9f6", "#b9c4ae"


def rings():
    for f in LAND:
        g = f["geometry"]
        for poly in [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]:
            yield poly[0]


def globe(s, cx, cy, R, center=(-50, -18)):
    l0, p0 = map(math.radians, center)

    def proj(lon, lat):
        l, p = math.radians(lon) - l0, math.radians(lat)
        x = math.cos(p) * math.sin(l)
        y = math.cos(p0) * math.sin(p) - math.sin(p0) * math.cos(p) * math.cos(l)
        z = math.sin(p0) * math.sin(p) + math.cos(p0) * math.cos(p) * math.cos(l)
        if z < 0:  # behind the globe: push onto the limb
            n = math.hypot(x, y) or 1
            x, y = x / n, y / n
        return cx + R * x, cy - R * y, z >= 0

    s.circle(cx, cy, R, fill=SEA)
    for ring in rings():
        pts = [proj(*c[:2]) for c in ring]
        if any(v for *_, v in pts):
            s.path("M" + " L".join(f"{x:.1f} {y:.1f}" for x, y, _ in pts) + "Z", fill=LANDC)
    lines = [[(lon, lat) for lat in range(-80, 81, 3)] for lon in range(-180, 180, 20)]
    lines += [[(lon, lat) for lon in range(-180, 181, 3)] for lat in range(-60, 61, 20)]
    for ln in lines:
        run = []
        for c in ln + [None]:
            q = proj(*c) if c else None
            if q and q[2]:
                run.append(q[:2])
            else:
                if len(run) > 1:
                    s.poly(run, "#5b7a99", 1.5, extra='opacity="0.5"')
                run = []
    s.circle(cx, cy, R, stroke=INK, sw=3)
    return proj


def pin(s, x, y, r=13):
    s.circle(x, y, r + 5, fill="#ffffff")
    s.circle(x, y, r, fill=YELLOW, stroke=INK, sw=4)


def projections():
    s = SVG(1840, 1150)
    y0 = s.title("One city, two coordinate systems", "Curitiba, as degrees on the globe and as metres on a plane")
    ch = 1150 - y0 - 40
    for x, name, sub in [(40, "WGS84", "longitude, latitude in degrees"), (940, "UTM zone 22S", "easting, northing in metres")]:
        s.card(x, y0, 860, ch)
        s.text(x + 40, y0 + 66, name, size=36, weight=900)
        s.text(x + 40, y0 + 112, sub, size=24, fill=MUTED)
    R = 300
    cx, cy = 470, y0 + 150 + R
    proj = globe(s, cx, cy, R)
    px, py, _ = proj(*CWB)
    pin(s, px, py)
    s.text(cx, y0 + ch - 40, "Curitiba  (-49.2733, -25.4284)", size=28, weight=900, anchor="middle")

    # street map in real UTM coordinates
    ex, ny = UTM.transform(*CWB)
    half_w, half_h = 4300, 3300
    bx, by, bw, bh = 970, y0 + 145, 750, 750 * half_h / half_w
    k = bw / (2 * half_w)
    X = lambda e: bx + (e - ex + half_w) * k
    Y = lambda n: by + (half_h - (n - ny)) * k
    s.defs.append(f'<clipPath id="map"><rect x="{bx}" y="{by}" width="{bw}" height="{bh:.0f}" rx="14"/></clipPath>')
    s.rect(bx, by, bw, bh, r=14, fill="#ffffff")
    s.add('<g clip-path="url(#map)">')
    big = {"motorway", "trunk", "primary", "secondary"}
    for w in WAYS:
        es, ns = UTM.transform([p["lon"] for p in w["geometry"]], [p["lat"] for p in w["geometry"]])
        major = w["tags"]["highway"] in big
        s.poly([(X(e), Y(n)) for e, n in zip(es, ns)], INK if major else "#8b93a1", 2.6 if major else 1.1)
    es_t = [e for e in range(670000, 680001, 2000) if bx + 30 < X(e) < bx + bw - 30]
    ns_t = [n for n in range(7180000, 7200001, 2000) if by + 30 < Y(n) < by + bh - 30]
    for e in es_t:
        s.line(X(e), by, X(e), by + bh, stroke=MP, sw=2, dash="8 8")
    for n in ns_t:
        s.line(bx, Y(n), bx + bw, Y(n), stroke=MP, sw=2, dash="8 8")
    s.add("</g>")
    s.rect(bx, by, bw, bh, r=14, stroke=INK, sw=3)
    for e in es_t:
        s.text(X(e), by + bh + 36, f"{e:,}", size=26, fill=MP_D, anchor="middle", weight=700)
    for n in ns_t:
        s.text(bx + bw + 40, Y(n), f"{n:,}", size=26, fill=MP_D, anchor="middle", weight=700,
               extra=f'transform="rotate(-90 {bx + bw + 40} {Y(n):.0f})"')
    pin(s, X(ex), Y(ny))
    s.text(1370, y0 + ch - 40, f"Curitiba  ({ex:,.0f}, {ny:,.0f})", size=28, weight=900, anchor="middle")
    s.save("projections")


def haversine(lat1, lon1, lat2, lon2):
    a, b = math.radians(lat1), math.radians(lat2)
    h = math.sin((b - a) / 2) ** 2 + math.cos(a) * math.cos(b) * math.sin(math.radians(lon2 - lon1) / 2) ** 2
    return 2 * 6371008.8 * math.asin(math.sqrt(h))


def arrays():
    lat = [-25.4284, -25.4296, -25.4325, -25.4331]
    lon = [-49.2733, -49.2712, -49.2708, -49.2681]
    x, y = UTM.transform(lon, lat)
    dh = [haversine(lat[i], lon[i], lat[i + 1], lon[i + 1]) for i in range(3)]
    de = [math.hypot(x[i + 1] - x[i], y[i + 1] - y[i]) for i in range(3)]

    s = SVG(1840, 1370)
    y0 = s.title("Same layout, different distance", "Four positions in Curitiba, stored both ways")
    ch = 1370 - y0 - 40
    for cx0, name in [(40, "Geographic: haversine"), (940, "Planar x/y: euclidean")]:
        s.card(cx0, y0, 860, ch)
        s.text(cx0 + 40, y0 + 66, name, size=36, weight=900)

    # globe with a magnified, curved patch holding the same four positions
    R, gy = 150, y0 + 280
    proj = globe(s, 250, gy, R, center=(-50, -18))
    gx, gpy, _ = proj(*CWB)
    zx, zr = 660, 185
    for ty_ in (gy - zr, gy + zr):
        s.line(gx, gpy, zx - 20, ty_, stroke=FAINT, sw=2, dash="8 8")
    pin(s, gx, gpy, r=9)
    s.circle(zx, gy, zr, fill="#ffffff")
    s.defs.append(f'<clipPath id="zoom"><circle cx="{zx}" cy="{gy}" r="{zr}"/></clipPath>')
    s.add('<g clip-path="url(#zoom)">')
    for i in range(-4, 5):
        d = i * 55
        s.path(f"M{zx + d * 0.7} {gy - zr} Q{zx + d * 1.45} {gy} {zx + d * 0.7} {gy + zr}", stroke=HAIR, sw=2)
        s.path(f"M{zx - zr} {gy + d + 34} Q{zx} {gy + d - 34} {zx + zr} {gy + d + 34}", stroke=HAIR, sw=2)
    s.add("</g>")
    s.circle(zx, gy, zr, stroke=INK, sw=3)
    zk = 215 / (max(x) - min(x))
    zpts = [(zx + (e - (max(x) + min(x)) / 2) * zk, gy - (n - (max(y) + min(y)) / 2) * zk) for e, n in zip(x, y)]
    for (ax, ay), (cx_, cy_) in zip(zpts, zpts[1:]):
        dpath = f"M{ax:.1f} {ay:.1f} Q{(ax + cx_) / 2:.1f} {(ay + cy_) / 2 - 22:.1f} {cx_:.1f} {cy_:.1f}"
        s.path(dpath, stroke=INK, sw=8)
        s.path(dpath, stroke=YELLOW, sw=4)
    for i, (px, py) in enumerate(zpts):
        pin(s, px, py, r=10)
        s.text(px + 6, py - 26, f"p{i}", size=24, weight=900)

    # plane: straight segments between the four points
    bx, by, bw, bh = 1100, y0 + 110, 540, 340
    s.rect(bx, by, bw, bh, r=14, fill="#ffffff", stroke=HAIR, sw=2)
    for i in range(1, 9):
        s.line(bx + i * 60, by, bx + i * 60, by + bh, stroke=HAIR, sw=1.5)
    for j in range(1, 6):
        s.line(bx, by + j * 60, bx + bw, by + j * 60, stroke=HAIR, sw=1.5)
    k = min(380 / (max(x) - min(x)), 240 / (max(y) - min(y)))
    pts = [(bx + 80 + (e - min(x)) * k, by + bh - 50 - (n - min(y)) * k) for e, n in zip(x, y)]
    s.poly(pts, INK, 8)
    s.poly(pts, YELLOW, 4)
    for i, (px, py) in enumerate(pts):
        pin(s, px, py, r=10)
        s.text(px + 16, py - 18, f"p{i}", size=24, weight=900)

    def table(tx, ty, rows):
        s.text(tx + 196, ty - 16, "p0", size=22, fill=MUTED, anchor="middle")
        for i in range(1, 4):
            s.text(tx + 196 + i * 180, ty - 16, f"p{i}", size=22, fill=MUTED, anchor="middle")
        for r, (name, vals) in enumerate(rows):
            yy = ty + r * 84
            s.code(tx, yy + 44, name, size=30)
            for i, v in enumerate(vals):
                s.rect(tx + 108 + i * 180, yy, 176, 66, r=8, fill="#ffffff", stroke=INK, sw=2)
                s.text(tx + 196 + i * 180, yy + 45, v, size=25, weight=700, anchor="middle")

    ty = y0 + 530
    table(58, ty, [("lon", [f"{v:.4f}" for v in lon]), ("lat", [f"{v:.4f}" for v in lat])])
    table(958, ty, [("x (m)", [f"{v:,.0f}" for v in x]), ("y (m)", [f"{v:,.0f}" for v in y])])

    cy = ty + 190
    code_l = ("a = (sin(dlat / 2)**2\n     + cos(lat0) * cos(lat1)\n       * sin(dlon / 2)**2)\nd = 2 * R * arcsin(sqrt(a))")
    code_r = "d = hypot(dx, dy)"
    for cx0, code, dist, note in [(68, code_l, dh, "on a sphere, with trigonometry"), (968, code_r, de, "on a plane, with no trigonometry")]:
        s.rect(cx0, cy, 804, 210, r=16, fill="#ffffff", stroke=HAIR, sw=2)
        if "\n" in code:
            s.code(cx0 + 30, cy + 48, code, size=30)
        else:
            s.code(cx0 + 402, cy + 122, code, size=48, anchor="middle")
        s.text(cx0 + 402, cy + 262, note, size=24, fill=MUTED, anchor="middle")
        s.text(cx0, cy + 326, "d (m)", size=26, weight=900)
        for i, v in enumerate(dist):
            s.rect(cx0 + 192 + i * 206, cy + 288, 190, 62, r=31, fill=YELLOW)
            s.text(cx0 + 287 + i * 206, cy + 330, f"{v:.1f}", size=28, weight=900, anchor="middle")
    s.save("flat_arrays")
    print("haversine", dh, "euclidean", de)


projections()
arrays()
