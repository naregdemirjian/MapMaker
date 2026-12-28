"""The Earth's coast put together: Natural Earth's files (data/natural-earth/ne-{110m,50m,10m}.json as scripts/fetch-natural-earth.mjs
writes them) with Antarctica as it is, its ice shelves too, and at 1:10m the far north, the far south and the small islands by their true
outline. At 1:10m the coastline is not written: it is the land's own edge, but for the sides where the land is cut (along a tenth
degree of longitude or latitude); basemap.ts makes it. The three files are written over the repository's.
python3 -I compose.py <repository> <work (shore-north, shore-south, isles-checked)> <antarctica folder (coast.py)>"""
import sys, os, json, math, pickle, time
import numpy as np, shapely
from shapely import geometry as G
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shores
repo, work, ant = [a.rstrip('/') for a in sys.argv[1:4]]; t0 = time.time(); Q = 1e-4
def say(*a): print(round(time.time() - t0), 's', *a, flush=True)
def polys(g): return [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and not q.is_empty]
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
if any('coast' in f for f in base.values()): sys.exit('data/natural-earth holds the coast put together already: run scripts/fetch-natural-earth.mjs first')
NORTH = G.box(-180, 60, 180, 90); SOUTH = G.box(-180, -60, 180, -40); MID = G.box(-180, -40, 180, 60)
L = [G.Polygon(p[0], p[1:]) for p in shores.ne(repo)]; L = [p if p.is_valid else p.buffer(0) for p in L]
drop, land = set(), []
true = {zone: [q for q in pickle.load(open(f'{work}/shore-{zone}.pkl', 'rb'))] for zone in ('north', 'south')}
for zone, box in (('north', NORTH), ('south', SOUTH)):
    P = [q for g in true[zone] for q in polys(g.intersection(box))]; a = len(land)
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
def onseam(p):                                        # an island cut at the 180th meridian: cut there exactly
    f = lambda v: np.column_stack([np.where(np.abs(v[:, 0]) > 179.9975, np.sign(v[:, 0]) * 180, v[:, 0]), v[:, 1]]); g = shapely.transform(p, f); return g if g.is_valid else g.buffer(0)
U = polys(shapely.union_all(np.array([onseam(p) for p in new], dtype=object)))
rest = [L[k] for k in range(len(L)) if k not in drop]; tree = shapely.STRtree(rest); isl = []
for g in U:                                           # (never over a land that stays as it was)
    near = [rest[k] for k in tree.query(g, predicate='intersects')]
    isl += polys(g.difference(shapely.union_all(near)) if near else g)
say('islands as polygons', len(isl), 'points', sum(len(g.exterior.coords) for g in isl))
# Islands close by a shore, each with its strait, and the small ones the trace of the far north and south was too coarse for (bodies.py: made
# from this file's own coast without them; so this runs twice).
if os.path.exists(work + '/bodies.pkl'):
    bodies = pickle.load(open(work + '/bodies.pkl', 'rb')); far = [p for b in bodies if b['lost'] for p in b['land']]; more = shapely.union_all(np.array([p for b in bodies if not b['lost'] for p in b['land']], dtype=object)); cut = shapely.union_all(np.array([p for b in bodies for p in b['water']], dtype=object)).difference(more)
    for p in far: land += tiled(p)
    parts = shapely.STRtree(polys(more) + polys(cut)); hit = lambda g: len(parts.query(g, predicate='intersects')) > 0; changed = [g for g in isl if hit(g)]; isl = [g for g in isl if not hit(g)]; n = len(changed)
    for k, g in enumerate(L):
        if k not in drop and hit(g): drop.add(k); changed.append(g)
    say('islands by a shore', len(bodies) - len(far), 'small ones given back', len(far), '| pieces changed', len(changed) - n, 'and islands', n)
    new = polys(shapely.union_all(np.array([q for g in changed for q in polys(g.difference(cut))] + polys(more), dtype=object))); rest = [L[k] for k in range(len(L)) if k not in drop]
    isl += new
# Where the two coasts meet (60 N, 40 S) they lie up to a kilometre or two apart: cut along the parallel, the coast would run there in
# straight steps. So the true coast goes on beyond the parallel to the place where the two next cross: whatever only one of them has
# as land, and lies across the parallel, is taken as the true coast has it. (Its own tiles are then made anew.)
grid = lambda g: shapely.set_precision(g, 1e-7)
def join(lat, far, zone):
    box = G.box(-180, min(lat, far), 180, max(lat, far)); lo, hi = (lat - 10, lat) if far < lat else (lat, lat + 10); out = []; n = 0
    mine = [g for g in rest + isl if g.bounds[3] > lo + 1e-9 and g.bounds[1] < hi - 1e-9]; at = shapely.STRtree(mine); T = grid(shapely.union_all(np.array([g.intersection(box) for g in true[zone] if g.bounds[3] > box.bounds[1] and g.bounds[1] < box.bounds[3]], dtype=object)))
    E = grid(shapely.union_all(np.array([mine[k].intersection(box) for k in at.query(box, predicate='intersects')], dtype=object))); K = [g for g in polys(T.symmetric_difference(E)) if (abs(g.bounds[3] - lat) < 1e-6 if far < lat else abs(g.bounds[1] - lat) < 1e-6)]
    say('joined at', lat, 'pieces across', len(K), 'reaching', round(min(g.bounds[1] for g in K) if far < lat else max(g.bounds[3] for g in K), 3)); K = shapely.union_all(np.array(K, dtype=object)); add = polys(T.intersection(K))
    for i in range(-18, 18):
        t = G.box(10 * i, lo, 10 * i + 10, hi); g = shapely.union_all(np.array([mine[k].intersection(t) for k in at.query(t, predicate='intersects')], dtype=object)); near = K.intersection(t)
        if not near.is_empty: g = shapely.union_all(np.array([grid(g).difference(near)] + [q.intersection(t) for q in add if q.intersects(t)], dtype=object))
        out += [q for q in polys(shapely.set_precision(g, Q)) if area(q) > 0.02]
    return lo, hi, out
done = [join(60, 58.86, 'north'), join(-40, -37, 'south')]; inside = lambda g: any(g.bounds[3] > lo + 1e-9 and g.bounds[1] < hi - 1e-9 for lo, hi, _ in done)
for lo, hi, P in done:
    for q in P: land += tiled(q)
for g in isl:                                         # (an island on both sides of such a tile's far edge: only what lies outside it)
    for lo, hi, _ in done: g = g.difference(G.box(-181, lo, 181, hi)) if g.bounds[3] > lo and g.bounds[1] < hi else g
    for q in polys(g.intersection(MID)): land += tiled(q)
for k, g in enumerate(L):
    if k not in drop and inside(g): drop.add(k)
say('pieces left out', len(drop))
MADE = 'the coast put together by docs/research/earth-edges/kit/compose.py (D2000)'
for scale in ('110m', '50m', '10m'):
    A = json.load(open(f'{ant}/antarctica-{scale}.json'))['layers']; f = base[scale]; B = f['layers']; south = lambda r: dec(r)[:, 1].max() < -60 + 1e-6
    gone_ = {k for k, p in enumerate(B['land']['items']) if south(p[0])} | (drop if scale == '10m' else set())
    B['land']['items'] = [p for k, p in enumerate(B['land']['items']) if k not in gone_] + (land + [t for p in A['land']['items'] for t in tiled(G.Polygon(dec(p[0]), [dec(r) for r in p[1:]]).buffer(0))] if scale == '10m' else A['land']['items'])
    if scale == '10m': B['coastline'] = {'kind': 'edges', 'of': 'land', 'cut': 10}
    else: B['coastline']['items'] = [r for r in B['coastline']['items'] if not south(r)] + A['coastline']['items']
    layers = f.pop('layers'); f['coast'] = MADE; f['layers'] = layers; b = json.dumps(f, separators=(',', ':')); open(f'{repo}/data/natural-earth/ne-{scale}.json', 'w').write(b)
    say(scale, 'left out', len(gone_), '| pieces', len(B['land']['items']), 'points', sum(len(r) // 2 for p in B['land']['items'] for r in p), '|', round(len(b) / 1e3), 'kB')
