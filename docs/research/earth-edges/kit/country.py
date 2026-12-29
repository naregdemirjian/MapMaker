"""The country Antarctica with its ice shelves, as the app adds it to a map: its outline in data/natural-earth/countries-50m.json and
regions-10m.json (the two regions Natural Earth gives it: the mainland, now with the shelves; and "?", its islands).
python3 -I country.py <repository> <antarctica folder (coast.py)>"""
import sys, json, numpy as np, shapely
from shapely import geometry as G
repo, ant = [a.rstrip('/') for a in sys.argv[1:3]]; f = json.load(open(ant + '/antarctica-50m.json'))
dec = lambda r: np.array(r, dtype=np.int64).reshape(-1, 2).cumsum(axis=0) * f['quantum']
P = [G.Polygon(dec(p[0]), [dec(r) for r in p[1:]]) for p in f['layers']['land']['items']]
U = shapely.union_all(np.array([p if p.is_valid else p.buffer(0) for p in P], dtype=object)); U = sorted([g for g in U.geoms if g.geom_type == 'Polygon'], key=lambda g: -g.area)
def outline(a):                                        # the pole's side as Natural Earth has it: a point every 360/256 degrees, a hair off the pole
    a = np.asarray(a)[:-1]; k = np.nonzero(a[:, 1] < -89.99)[0]
    if len(k):
        a = np.roll(a, -k[0], axis=0); a = a[a[:, 1] >= -89.99]; east = a[-1, 0] > 0; lon = np.linspace(180, -180, 257) * (1 if east else -1)
        a = np.vstack([a, np.stack([lon, np.full(257, -89.9989)], axis=1)])
    return np.vstack([a, a[:1]])
def enc(a, q):
    v = np.round(a / q).astype(np.int64); v = v[np.concatenate([[True], (np.diff(v, axis=0) != 0).any(axis=1)])]
    return np.concatenate([v[:1], np.diff(v, axis=0)]).ravel().tolist()
rings = lambda g, q: [r for r in [enc(outline(g.exterior.coords), q)] + [enc(np.asarray(h.coords), q) for h in g.interiors] if len(r) >= 8]
name = repo + '/data/natural-earth/countries-50m.json'; d = json.load(open(name))
c = [c for c in d['countries'] if c['iso3'] == 'ATA'][0]; c['polygons'] = [rings(g, d['quantum']) for g in U]; open(name, 'w').write(json.dumps(d, separators=(',', ':'), ensure_ascii=False))
name = repo + '/data/natural-earth/regions-10m.json'; d = json.load(open(name))
for r in d['regions']:
    if r['iso'] == 'AQ-X01~': r['polygons'] = [rings(U[0], d['quantum'])]
    if r['iso'] == 'AQ-X02~': r['polygons'] = [p for p in (rings(g, d['quantum']) for g in U[1:]) if p]
open(name, 'w').write(json.dumps(d, separators=(',', ':'), ensure_ascii=False)); print(len(U), 'polygons; the mainland', len(c['polygons'][0][0]) // 2, 'points,', len(c['polygons'][0]) - 1, 'holes')
