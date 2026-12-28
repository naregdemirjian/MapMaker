"""The terrain view's coast put together: <out>/coast-{110m,50m,10m}.json: what replaces which pieces of Natural Earth's land and coastline.
The new land's own coastline is not written: it is the edge of its pieces, but for the sides where they are cut (along a tenth degree
of longitude or latitude). In `coastline` are only the pieces of Natural Earth's own lines that run into the far north or south.
python3 -I compose.py <repository> <work (shore-north, shore-south, isles-checked)> <antarctica folder (coast.py)> <out>"""
import sys, os, json, math, pickle, time
import numpy as np, shapely
from shapely import geometry as G
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shores
repo, work, ant, out = [a.rstrip('/') for a in sys.argv[1:5]]; os.makedirs(out, exist_ok=True); t0 = time.time(); Q = 1e-4; PIECE = 400
def say(*a): print(round(time.time() - t0), 's', *a, flush=True)
def polys(g): return [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and not q.is_empty]
def lines(g):
    if g.geom_type == 'LineString': return [g]
    return [x for q in getattr(g, 'geoms', []) for x in lines(q)]
def area(p):
    a = np.radians(np.asarray(p.exterior.coords)); return abs(np.sum((a[1:, 0] - a[:-1, 0]) * (2 + np.sin(a[1:, 1]) + np.sin(a[:-1, 1])) / 2)) * 6371.0088 ** 2
def enc(a):
    v = np.round(np.asarray(a) / Q).astype(np.int64); v = v[np.concatenate([[True], (np.diff(v, axis=0) != 0).any(axis=1)])]
    return np.concatenate([v[:1], np.diff(v, axis=0)]).ravel().tolist()
def dec(r): return np.array(r, dtype=np.int64).reshape(-1, 2).cumsum(axis=0) * Q
def tiled(g):                                         # cut into tiles of 10 degrees, as Natural Earth's finest scale is
    w, s, e, n = g.bounds; o = []
    for j in range(math.floor(s / 10), math.ceil(n / 10)):
        for i in range(math.floor(w / 10), math.ceil(e / 10)):
            c = G.box(10 * i, 10 * j, 10 * i + 10, 10 * j + 10)
            for q in polys(g if c.contains(g) else g.intersection(c)):
                rs = [enc(q.exterior.coords)] + [enc(h.coords) for h in q.interiors]
                if len(rs[0]) >= 8: o.append([r for r in rs if len(r) >= 8])
    return o
base = {s: json.load(open(f'{repo}/data/natural-earth/ne-{s}.json')) for s in ('110m', '50m', '10m')}
NORTH = G.box(-180, 60, 180, 90); SOUTH = G.box(-180, -60, 180, -40); MID = G.box(-180, -40, 180, 60)
L = [G.Polygon(p[0], p[1:]) for p in shores.ne(repo)]; L = [p if p.is_valid else p.buffer(0) for p in L]
drop, land, coast = set(), [], []
for zone, box in (('north', NORTH), ('south', SOUTH)):
    P = [q for g in pickle.load(open(f'{work}/shore-{zone}.pkl', 'rb')) for q in polys(g.intersection(box))]; a = len(land)
    for g in P: land += tiled(g)
    say(zone, 'polygons', len(P), 'pieces', len(land) - a)
for k, g in enumerate(L):
    if g.bounds[1] >= 60 - 1e-6 or g.bounds[3] <= -40 + 1e-6: drop.add(k)
say('pieces of the far north and south left out', len(drop))
isles = pickle.load(open(work + '/isles-checked.pkl', 'rb')); new = []; gone = []; kept = more = 0
for s in isles:
    if s['why']: kept += s['poly'] is not None; continue
    z, x0, y0, i0, j0, h, v = s['at']; m = np.unpackbits(s['mask'], count=h * v).reshape(h, v)
    P = shores.trace(np.pad(m, 1), np.ones((h + 2, v + 2), np.uint8), z, x0 + (i0 - 1) / 512, y0 + (j0 - 1) / 512, min(0.3, s['real'] / 3) if s['poly'] is not None else 1, metres=200, pool=1)
    # (An islet beside it that Natural Earth does not have: from a square kilometre on.)
    if s['poly'] is None: new += P; more += len(P); continue
    P = [q for q in P if q.intersects(s['poly']) or area(q) >= min(1, s['km2'] / 3)]
    if not P: kept += 1; continue
    new += P; gone.append(s); drop.update(s['items'])
say('islands given their true outline', len(gone), 'left as they were', kept, 'islands it had not', more)
U = polys(shapely.union_all(np.array([p if p.is_valid else p.buffer(0) for p in new], dtype=object)))
rest = [L[k] for k in range(len(L)) if k not in drop]; tree = shapely.STRtree(rest); isl = []
for g in U:                                           # (never over a land that stays as it was)
    near = [rest[k] for k in tree.query(g, predicate='intersects')]
    isl += polys(g.difference(shapely.union_all(near)) if near else g)
say('islands as polygons', len(isl), 'points', sum(len(g.exterior.coords) for g in isl))
for g in isl:
    g = g.intersection(MID)
    for q in polys(g): land += tiled(q)
# Natural Earth's coastline: the lines of what was left out go; one that crosses into the far north or south is cut there.
C = base['10m']['layers']['coastline']['items']; edge = shapely.STRtree([s['poly'].boundary for s in gone]); dl = set(); added = 0
for k, r in enumerate(C):
    a = dec(r); lo, hi = a[:, 1].min(), a[:, 1].max()
    if lo >= 60 - 1e-6 or hi <= -40 + 1e-6: dl.add(k); continue
    if hi > 60 or lo < -40:
        dl.add(k); g = G.LineString(a).intersection(MID)
        for l in lines(g):
            e = enc(l.coords)
            if len(e) >= 4: coast.append(e); added += 1
        continue
    p = G.Point(a[len(a) // 2])
    if len(edge.query(p, predicate='dwithin', distance=2e-4)): dl.add(k)
say('lines left out', len(dl), 'of', len(C), 'cut at the zones', added)
def write(scale, dropLand, dropLines, land, coast):
    of = {'dataset': 'natural-earth', 'version': base[scale]['version'], 'land': len(base[scale]['layers']['land']['items']), 'coastline': len(base[scale]['layers']['coastline']['items'])}
    f = {'format': 'mapmaker-coast-1', 'scale': scale, 'quantum': Q, 'of': of, 'drop': {'land': sorted(dropLand), 'coastline': sorted(dropLines)}, 'layers': {'land': {'kind': 'polygons', 'items': land}, 'coastline': {'kind': 'lines', 'items': coast}}}
    b = json.dumps(f, separators=(',', ':')); open(f'{out}/coast-{scale}.json', 'w').write(b); say(scale, 'left out', len(dropLand), 'and', len(dropLines), '| new', len(land), 'polygons', len(coast), 'lines, points', sum(len(r) // 2 for p in land for r in p), '|', round(len(b) / 1e3), 'kB')
for scale in ('110m', '50m', '10m'):
    A = json.load(open(f'{ant}/antarctica-{scale}.json'))['layers']; B = base[scale]['layers']
    south = lambda r: dec(r)[:, 1].max() < -60 + 1e-6
    dA = {k for k, p in enumerate(B['land']['items']) if south(p[0])}; dC = {k for k, r in enumerate(B['coastline']['items']) if south(r)}
    if scale == '10m': write(scale, drop | dA, dl | dC, land + A['land']['items'], coast)
    else: write(scale, dA, dC, A['land']['items'], [])
