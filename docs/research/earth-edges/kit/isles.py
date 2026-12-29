"""Natural Earth's islands (10 m, between 60 N and 40 S) as the fine heights have them, and the islands it has not (missing.py).
python3 -I isles.py list <repository> <work>            -> <work>/isles.pkl, <work>/isles-tiles.txt (the height tiles wanted: z x y)
python3 -I isles.py check <tiles folder> <repository> <work>  -> <work>/shore-isles.pkl"""
import sys, os, math, pickle, json, time
import numpy as np, shapely
from shapely import geometry as G
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shores
from rasterio.features import rasterize
T = 512; R = 6371.0088
def km2(p):
    a = np.radians(np.asarray(p.exterior.coords)); return abs(np.sum((a[1:, 0] - a[:-1, 0]) * (2 + np.sin(a[1:, 1]) + np.sin(a[:-1, 1])) / 2)) * R * R
def xy(lon, lat, z): n = 2 ** z; return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
if sys.argv[1] == 'list':
    repo, work = sys.argv[2:4]; L = shores.ne(repo); P = [G.Polygon(p[0], p[1:]) for p in L]; P = [p if p.is_valid else p.buffer(0) for p in P]
    U = shapely.union_all(shapely.set_precision(np.array(P, dtype=object), 1e-4)); U = [g for g in U.geoms if g.geom_type == 'Polygon']
    tree = shapely.STRtree(P); isles = []; want = set()
    for g in U:
        a = km2(g); w, s, e, n = g.bounds
        if a > 3000 or s < -40 or n > 60: continue
        ids = [int(k) for k in tree.query(g) if P[k].representative_point().within(g.buffer(1e-4))]
        z = 9 if a < 300 else 8; lat = (s + n) / 2; m = max(3, 0.4 * math.sqrt(a)) / 111.2; mx = m / math.cos(math.radians(lat))
        x0, y0 = xy(max(-180, w - mx), n + m, z); x1, y1 = xy(min(179.9999, e + mx), s - m, z); box = (z, int(x0), int(y0), int(x1), int(y1))
        for y in range(box[2], box[4] + 1):
            for x in range(box[1], box[3] + 1): want.add((z, x, y))
        isles.append(dict(poly=g, items=ids, km2=a, box=box, view=(w - mx, s - m, e + mx, n + m)))
    for lon, lat, a, w, s, e, n in json.load(open(work + '/missing.json')):
        m = 2 / 111.2; mx = m / math.cos(math.radians(lat)); z = 9; w, s, e, n = max(-180, w - mx), s - m, min(179.9999, e + mx), n + m
        x0, y0 = xy(w, n, z); x1, y1 = xy(e, s, z); box = (z, int(x0), int(y0), int(x1), int(y1))
        for y in range(box[2], box[4] + 1):
            for x in range(box[1], box[3] + 1): want.add((z, x, y))
        isles.append(dict(poly=None, items=[], km2=0.0, box=box, view=(w, s, e, n)))
    pickle.dump((isles, U), open(work + '/isles.pkl', 'wb')); open(work + '/isles-tiles.txt', 'w').write('\n'.join('%d %d %d' % q for q in sorted(want)))
    print('islands', len(isles), 'tiles', len(want))
if sys.argv[1] == 'check':
    from functools import lru_cache
    from scipy.ndimage import label, distance_transform_edt, minimum
    folder, repo, work = sys.argv[2:5]; isles, U = pickle.load(open(work + '/isles.pkl', 'rb')); tree = shapely.STRtree(U); t0 = time.time()
    got = lru_cache(maxsize=600)(lambda z, x, y: shores.tile(folder, z, x, y))
    out = []; rows = []
    for k, s in enumerate(isles):
        z, x0, y0, x1, y1 = s['box']; n = 2 ** z * T; w, so, e, no = s['view']; (a0, b0), (a1, b1) = shores.px(np.array([[w, no], [e, so]]), z, x0, y0)
        W, H = (x1 - x0 + 1) * T, (y1 - y0 + 1) * T; m = np.zeros((H, W), dtype=np.uint8)
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                t = got(z, x, y)
                if t is not None: m[(y - y0) * T:(y - y0 + 1) * T, (x - x0) * T:(x - x0 + 1) * T] = t
        i0, i1, j0, j1 = max(0, int(a0)), min(W, int(a1) + 1), max(0, int(b0)), min(H, int(b1) + 1); m = m[j0:j1, i0:i1]; h, v = m.shape
        if shores.meets(w, so, e, no): m = (shores.mosaic(folder, z, x0 * T + i0, y0 * T + j0, x0 * T + i1, y0 * T + j1) > 0.5).astype(np.uint8)          # (a survey's sea that stands higher)
        def ras(g):
            q = shores.px(np.asarray(g.exterior.coords), z, x0, y0) - [i0, j0]; return rasterize([(G.Polygon(q, [shores.px(np.asarray(r.coords), z, x0, y0) - [i0, j0] for r in g.interiors]), 1)], out_shape=(h, v), dtype='uint8', all_touched=False) > 0
        N = ras(s['poly']) if s['poly'] is not None else np.zeros((h, v), bool); lat = (so + no) / 2; cell = 2 * math.pi * R / n * math.cos(math.radians(lat)); O = np.zeros((h, v), bool)
        for q in tree.query(G.box(w, so, e, no)):
            if s['poly'] is None or (U[q] is not s['poly'] and not U[q].equals(s['poly'])): O |= ras(U[q])
        # Whose land each piece of the true land is: a piece on this island alone is its own; one that lies on others too (a
        # strait narrower than the cells between them) is shared out by which outline is nearer; one that lies on none, the nearer's.
        dN = distance_transform_edt(~N) * cell if N.any() else np.full((h, v), 1e9); dO = distance_transform_edt(~O) * cell if O.any() else np.full((h, v), 1e9); reach = max(3, 0.4 * math.sqrt(s['km2']))
        lab, c = label(m, structure=np.ones((3, 3))); Rm = np.zeros((h, v), bool)
        if c:
            nN = np.bincount(lab[N], minlength=c + 1); nO = np.bincount(lab[O], minlength=c + 1)
            edge = np.zeros(c + 1, bool); edge[np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))] = True
            lN = minimum(dN, lab, np.arange(c + 1)); lO = minimum(dO, lab, np.arange(c + 1)); own = ((nN > 0) & (nO == 0)) | ((nN == 0) & (nO == 0) & ~edge & (lN <= lO)); own[0] = False; part = (nN > 0) & (nO > 0); part[0] = False
            if s['poly'] is None: own = (nO == 0) & ~edge & (lO > 0.5) & (np.bincount(lab.ravel(), minlength=c + 1) * cell * cell >= 1); own[0] = False; Rm = own[lab]
            else: Rm = own[lab] | (part[lab] & (dN < dO)); Rm &= dN <= reach
        both = (N & Rm).sum(); any_ = (N | Rm).sum(); real = float(Rm.sum() * cell * cell); iou = float(both / max(1, any_)); ring = (dN > 0) & (dN < 4) & ~O; wet = float(1 - m[ring].mean()) if ring.any() else 0.0
        ratio = real / max(1e-6, N.sum() * cell * cell if N.sum() > 3 else s['km2'])
        # Left as Natural Earth has it: an island in a river that lies above the sea (no sea round it), low land that the
        # heights have under half a metre (polders, flats), and one that would become far larger.
        s['why'] = 'none there' if real < 0.05 else '' if s['poly'] is None else 'no sea round it' if wet < 0.3 else 'low land' if ratio < (0.7 if iou >= 0.15 else 0.4) else 'too large' if ratio > (4 if s['km2'] > 10 else 12) else ''
        rows.append((s['km2'], iou, real, ratio, lat, (w + e) / 2, wet)); s['real'] = real; s['iou'] = iou
        s['mask'] = np.packbits(Rm); s['at'] = (z, x0, y0, i0, j0, h, v); s['cell'] = cell
        if k % 1000 == 999: print(k + 1, round(time.time() - t0), 's', flush=True)
    pickle.dump(isles, open(work + '/isles-checked.pkl', 'wb')); A = np.array(rows)
    new = [s for s in isles if s['poly'] is None]; print('islands it has not:', sum(s['why'] == '' for s in new), 'of', len(new), 'km2 in all', round(sum(s['real'] for s in new if s['why'] == '')))
    A = A[:len(isles) - len(new)]; rows = rows[:len(A)]; why = np.array([s['why'] for s in isles[:len(A)]])
    for lo, hi in ((0, 3), (3, 10), (10, 30), (30, 100), (100, 1000), (1000, 3001)):
        q = (A[:, 0] >= lo) & (A[:, 0] < hi); print('%5d to %5d km2: %5d islands, given their true outline %5d;' % (lo, hi, q.sum(), (q & (why == '')).sum()), ', '.join('%s %d' % (w, (q & (why == w)).sum()) for w in ('none there', 'no sea round it', 'low land', 'too large')))
    for w in ('no sea round it', 'low land', 'too large', ''):
        q = sorted([r for r, y in zip(rows, why) if y == w and r[0] > 60], key=lambda r: (r[3] if w == '' else -r[0]))[:14]; print(w or 'given: those that shrink most', [[round(r[0]), round(r[2]), round(r[1], 2), round(r[5], 1), round(r[4], 1)] for r in q])
