"""Antarctica's coast for the terrain view (D2000): the land and the floating ice shelves south of 60 S, from the SCAR Antarctic
Digital Database (medium-resolution polygons, version 7.13), as basemap files (format mapmaker-basemap-1,
scripts/fetch-natural-earth.mjs) in the three scales the map chooses from: <out>/antarctica-110m.json, antarctica-50m.json, antarctica-10m.json.
Layers: land (polygons, the holes of open water in the shelves kept), coastline (where land or ice meets the sea; not the
line where the ice begins to float, not the map's own edge at 180 degrees and at the pole).
usage: python3 -I coast.py <src folder> <out folder>"""
import sys, os, sqlite3, json, math, time
import numpy as np, shapely
from shapely import geometry as G, ops
from pyproj import Transformer
src, out = sys.argv[1].rstrip('/'), sys.argv[2].rstrip('/'); os.makedirs(out, exist_ok=True); t0 = time.time()
to = Transformer.from_crs(3031, 4326, always_xy=True)
def wkb(b): return bytes(b[8 + {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[(b[3] >> 1) & 7]:])
c = sqlite3.connect('file:' + src + '/add/coast/poly.gpkg?mode=ro', uri=True); t = c.execute("select table_name from gpkg_contents where data_type='features'").fetchone()[0]
polys = [shapely.make_valid(shapely.from_wkb(wkb(r[0]))) for r in c.execute(f'select geom from "{t}"') if r[0] is not None]
whole = shapely.union_all(shapely.set_precision(np.array(polys, dtype=object), 0.5))             # land, shelves, tongues, rises: one shape
whole = [g for g in getattr(whole, 'geoms', [whole]) if g.geom_type == 'Polygon']
print('shapes', len(whole), 'km2', round(sum(g.area for g in whole) / 1e6), round(time.time() - t0), 's')
Q = 1e-4
# On the polar map the date line runs from the pole straight down (x = 0, y < 0). Each shape is cut there into a western and an
# eastern half, so that no edge crosses it; the main land's cut gets the line itself, down to the pole.
FAR = 4e6
def halves(g):
    for box, side in ((G.box(-FAR, -FAR, 0, FAR), -1), (G.box(0, -FAR, FAR, FAR), 1)):
        h = g.intersection(box)
        for q in getattr(h, 'geoms', [h]):
            if q.geom_type == 'Polygon' and q.area > 0: yield q, side
def lonlat(xy, side):
    x, y = np.asarray(xy, dtype=float).T; lo, la = to.transform(x, y); lo = np.where((np.abs(x) < 0.6) & (y < 0), side * 180.0, lo); lo = np.where((np.abs(x) < 0.6) & (y > 0), 0.0, lo)
    return np.stack([lo, np.maximum(la, -90)], axis=1)
def dense(xy, step):                                 # a long straight edge on the polar map bends in longitude and latitude: points on the way
    o = [xy[0]]; q = [xy[0]]
    for a, b in zip(xy[:-1], xy[1:]):                 # (the cut along the date line passes through the pole: a point there)
        if abs(a[0]) < 0.6 and abs(b[0]) < 0.6 and a[1] * b[1] < 0: q.append((0.0, 0.0))
        q.append(b)
    for a, b in zip(q[:-1], q[1:]):
        n = int(math.hypot(b[0] - a[0], b[1] - a[1]) // step)
        for k in range(1, n + 1): o.append((a[0] + (b[0] - a[0]) * k / (n + 1), a[1] + (b[1] - a[1]) * k / (n + 1)))
        o.append(b)
    return o
def ring(xy, side, step):
    p = lonlat(dense([tuple(q[:2]) for q in xy], step), side); o = []
    for i, (lo, la) in enumerate(p[:-1]):
        o.append((lo, la)); hi, lb = p[i + 1]
    # (Round the pole: the ring touches it once; there it runs along the map's lower edge from one side to the other.)
    k = [i for i, q in enumerate(o) if q[1] < -89.99]
    if k:
        i = k[0]; a, b = o[i - 1][0], o[(k[-1] + 1) % len(o)][0]; o[k[0]:k[-1] + 1] = [(a, -90.0), (b, -90.0)]
    return o + [o[0]]
def enc(p):
    r = []; px = py = None
    for lo, la in p:
        x, y = round(lo / Q), round(la / Q)
        if px is None: r += [x, y]
        elif (x, y) != (px, py): r += [x - px, y - py]
        px, py = x, y
    return r
def clip(p, x0, x1):                                 # Sutherland-Hodgman between two meridians
    pts = p[:-1]
    for ins, X in ((lambda q: q[0] >= x0, x0), (lambda q: q[0] <= x1, x1)):
        r = []
        for i in range(len(pts)):
            a, b = pts[i - 1], pts[i]; ia, ib = ins(a), ins(b)
            if ia != ib: r.append((X, a[1] + (X - a[0]) / (b[0] - a[0]) * (b[1] - a[1])))
            if ib: r.append(b)
        pts = r
        if not pts: return []
    return pts + [pts[0]]
area = lambda p: abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p[:-1], p[1:]))) / 2
for scale, tol, least, tiled, step in (('110m', 6000, 1500e6, False, 60000), ('50m', 1200, 25e6, False, 30000), ('10m', 120, 0.25e6, True, 10000)):
    land, coast = [], []
    for g in whole:
        if g.area < least: continue
        s = g.simplify(tol, preserve_topology=True); s = G.Polygon(s.exterior, [h for h in s.interiors if G.Polygon(h).area >= least])
        if not s.is_valid: s = s.buffer(0)
        for u in getattr(s, 'geoms', [s]):
            if u.area < least: continue
            for q, side in halves(u):
                rs = [ring(list(q.exterior.coords), side, step)] + [ring(list(h.coords), side, step) for h in q.interiors]
                lo0, lo1 = min(p[0] for p in rs[0]), max(p[0] for p in rs[0])
                cuts = range(math.floor(lo0 / 10), math.ceil(lo1 / 10)) if tiled and lo1 - lo0 > 10 else [None]
                for k in cuts:
                    ps = rs if k is None else [clip(r, 10 * k, 10 * k + 10) for r in rs]; ps = [p for i, p in enumerate(ps) if len(p) > 3 and (area(p) > 1e-9)]
                    if ps: e = [enc(p) for p in ps]; e = [r for r in e if len(r) >= 8]; land.append(e) if e else None
            for r in [u.exterior] + list(u.interiors):
                xy = [tuple(p[:2]) for p in r.coords]; line = []; last = None
                for a, b in zip(xy[:-1], xy[1:]):      # split where the line crosses 180 degrees
                    if last is None: line = [a]; last = a
                    if (a[0] < 0) != (b[0] < 0) and (a[1] + (b[1] - a[1]) * (-a[0]) / ((b[0] - a[0]) or 1)) < 0:
                        y = a[1] + (b[1] - a[1]) * (-a[0]) / (b[0] - a[0]); line.append((0.0, y)); coast.append((line, -1 if a[0] < 0 else 1)); line = [(0.0, y)]
                    line.append(b)
                coast.append((line, -1 if (sum(p[0] for p in line) < 0) else 1))
    lines = []
    for l, side in coast:
        p = [tuple(q) for q in lonlat(dense(l, step), side)]
        for i in range(0, len(p) - 1, 400 if tiled else 10 ** 9):
            e = enc(p[i:i + (401 if tiled else 10 ** 9)])
            if len(e) >= 4: lines.append(e)
    f = {'format': 'mapmaker-basemap-1', 'dataset': 'scar-add', 'version': '7.13', 'scale': scale, 'quantum': Q, 'layers': {'land': {'kind': 'polygons', 'items': land}, 'coastline': {'kind': 'lines', 'items': lines}}}
    b = json.dumps(f, separators=(',', ':')); open(f'{out}/antarctica-{scale}.json', 'w').write(b)
    print(scale, 'polygons', len(land), 'lines', len(lines), 'points', sum(len(r) // 2 for i in land for r in i), 'kB', len(b) // 1024, round(time.time() - t0), 's')
