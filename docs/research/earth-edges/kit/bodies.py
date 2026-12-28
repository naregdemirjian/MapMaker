"""Land the fine heights have and the coast put together (compose.py) still lacks (D2002). Between 60 N and 40 S: islands of a square kilometre and
more close by a shore (missing.py passes over what lies within two kilometres of land it knows), and land that reaches more than 1.2 km beyond
Natural Earth's shore (the Andamans' west, the islands of river mouths), each with the true strait beside it where the file's land lies over that.
Flat land counts only where GEBCO has land too: the fine heights have wide rivers and the St Lawrence as land. In the far north and south: the small islands
Natural Earth has that the trace there (shores.py) is too coarse for; and Visokoi (South Sandwich Islands), where the fine heights have a hole: its
outline from GEBCO.
python3 -I bodies.py seeds <zoom-7 folder: mh7/ of sea_tiles.py> <repository, the coast put together in it> <Natural Earth's folder> <work>
  -> <work>/bodies-seeds.pkl, <work>/bodies-tiles.txt (the zoom-9 tiles wanted: fetch_heights.py … list)
python3 -I bodies.py shape <tiles folder> <repository> <gebco-mid.i16> <work>  -> <work>/bodies.pkl; then compose.py once more on Natural Earth's files
python3 -I bodies.py lacks <tiles folder> <repository, that coast in it> <gebco-mid.i16> <work>  -> what is missing after all that: every body of land closed in itself in the
  heights of which the coast has less than a fifth, though the file's shore half touches it (Haoya in the Oslofjord); added to <work>/bodies.pkl; then compose.py a last time"""
import sys, os, io, json, math, pickle, time
import numpy as np, shapely
from multiprocessing import Pool
from functools import lru_cache
from shapely import geometry as G
from PIL import Image
from scipy.ndimage import label, find_objects, binary_dilation, binary_fill_holes, binary_opening, distance_transform_edt, maximum_filter, minimum_filter, zoom as enlarge
from rasterio.features import rasterize, shapes
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shores
from compose_tiles import plate
T, R, ALL = 512, 6371.0088, np.ones((3, 3), bool); t0 = time.time(); say = lambda *a: print(round(time.time() - t0), 's', *a, flush=True)
FAR, WIDE = 1.2, 8                                     # km: beyond the file's shore; the widest window's margin
VISOKOI = (-27.45, -56.85, -26.95, -56.55)            # west, south, east, north
def rings(f):
    d = json.load(open(f)); return [[np.array(r, dtype=np.int64).reshape(-1, 2).cumsum(axis=0) * d['quantum'] for r in p] for p in d['layers']['land']['items']]
def tile(f):
    if not os.path.exists(f): return None
    b = open(f, 'rb').read()
    if not b: return None
    a = np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.int32); return ((a[..., 0] * 256 + a[..., 1]) + a[..., 2] / 256 - 32768).astype(np.float32)
def poly(r): g = G.Polygon(r[0], r[1:]); return g if g.is_valid else g.buffer(0)
size = lambda j, z: 2 * math.pi * R / (2 ** z * T) / math.cosh(math.pi * (1 - 2 * j / 2 ** z))              # a cell's side in km at a row (in tiles)
def grown(box, km): w, s, e, n = box; m = km / 111.2; x = m / math.cos(math.radians(max(abs(s), abs(n)))); return max(-180, w - x), s - m, min(179.9999, e + x), n + m
def seeds(folder, repo, ne, work):
    z, n, M = 7, 128, 8; L = [[shores.px(a, z, 0, 0) for a in r] for r in rings(repo + '/data/natural-earth/ne-10m.json')]; B = np.array([[r[0][:, 1].min(), r[0][:, 1].max()] for r in L]); out = []; count = [0, 0]
    for y in range(36, 81):
        top = y * T - M; m = np.zeros((T + 2 * M, n * T), bool)
        for yy, rows, at in ((y, slice(None), slice(M, T + M)), (y - 1, slice(T - M, T), slice(0, M)), (y + 1, slice(0, M), slice(T + M, T + 2 * M))):
            for x in range(n):
                h = tile(f'{folder}/{x}-{yy}.webp')
                if h is not None: m[at, x * T:(x + 1) * T] = h[rows] > 0.5
        P = [(G.Polygon(a[0] - [0, top], [h - [0, top] for h in a[1:]]), 1) for a, (lo, hi) in zip(L, B) if hi > top and lo < top + T + 2 * M]; C = rasterize(P, out_shape=m.shape, dtype='uint8', all_touched=True) > 0; cell = size(y + 0.5, z)
        D = m & ~binary_dilation(C, ALL); far = D & (distance_transform_edt(~C) * cell > FAR); taken = np.zeros_like(D)
        for kind, A, least in ((0, D, 0.8), (1, far, 2.0)):
            K, c = label(A, ALL); a = np.bincount(K.ravel(), minlength=c + 1) * cell * cell; o_ = find_objects(K)
            for k in np.nonzero(a >= least)[0]:
                if k == 0: continue
                o = o_[k - 1]; s = tuple(slice(max(0, q.start - 1), q.stop + 1) for q in o); e = K[s] == k
                if kind == 0:
                    ring = binary_dilation(e, ALL) & ~e
                    if (ring & m[s]).sum() >= 0.3 * ring.sum(): continue                                     # (mostly beside land the file has: its shore lies a little off there; if far, the second kind)
                    taken[s] |= e
                elif taken[s][e].any(): continue
                w, so, e_, no = [float(v) for v in shores.back(np.array([[s[1].start, s[0].stop + top], [s[1].stop, s[0].start + top]], float), z, 0, 0).ravel()]
                if no <= -40 or so >= 60: continue
                out.append(dict(km2=float(a[k]), kind=kind, lost=None, box=(w, so, e_, no), at=(s[1].start, s[0].start + top), mask=e.copy())); count[kind] += 1
    say('places between 60 N and 40 S: islands', count[0], 'land beyond the shore', count[1]); new = shapely.STRtree([poly(r) for r in rings(repo + '/data/natural-earth/ne-10m.json')]); small = 0
    for g in (poly(r) for r in rings(ne + '/data/natural-earth/ne-10m.json')):
        w, so, e, no = g.bounds; a = g.area * 111.2 ** 2 * math.cos(math.radians((so + no) / 2))
        if not (no > 60 or so < -40) or so < -60 or a > 3000 or sum(g.intersection(new.geometries[k]).area for k in new.query(g, predicate='intersects')) > 0.02 * g.area: continue
        out.append(dict(km2=a, kind=2, lost=g, box=grown(g.bounds, max(3, 0.4 * math.sqrt(a)) - 2))); small += 1
    n = 512; want = set(); Y = lambda b: (1 - math.asinh(math.tan(math.radians(b))) / math.pi) / 2 * n; X = lambda l: (l + 180) / 360 * n
    for q in out + [dict(box=b, kind=0) for b in boxes()]: w, so, e, no = grown(q['box'], 2 if q['kind'] == 2 else WIDE); want |= {(x, y) for y in range(int(Y(no)), int(Y(so)) + 1) for x in range(int(X(w)), int(X(e)) + 1)}
    pickle.dump(out, open(work + '/bodies-seeds.pkl', 'wb')); open(work + '/bodies-tiles.txt', 'w').write('\n'.join('9 %d %d' % q for q in sorted(want))); say('small islands lost in the far north and south', small, '| tiles', len(want))
Z = 9; S_ = {}
def setup(folder, repo, gebco): S_['at'] = lru_cache(maxsize=260)(lambda x, y: tile(f'{folder}/9-{x}-{y}.webp')); S_['P'] = [poly(r) for r in rings(repo + '/data/natural-earth/ne-10m.json')]; S_['tree'] = shapely.STRtree(S_['P']); S_['g'] = np.memmap(gebco, dtype='<i2', mode='r').reshape(-1, 86400)
def look(box):                                         # the window: heights, the file's land, GEBCO's land, a cell's side
    w, so, e, no = box; (a0, b0), (a1, b1) = shores.px(np.array([[w, no], [e, so]]), Z, 0, 0).astype(int); hh, ww = b1 - b0 + 1, a1 - a0 + 1; H = np.zeros((hh, ww), np.float32)
    for y in range(b0 // T, b1 // T + 1):
        for x in range(a0 // T, a1 // T + 1):
            t = S_['at'](x, y)
            if t is None: continue
            u, v = x * T - a0, y * T - b0; i0, j0, i1, j1 = max(0, u), max(0, v), min(ww, u + T), min(hh, v + T); H[j0:j1, i0:i1] = t[j0 - v:j1 - v, i0 - u:i1 - u]
    C = ras([shapely.clip_by_rect(S_['P'][k], w - 0.01, so - 0.01, e + 0.01, no + 0.01) for k in S_['tree'].query(G.box(w, so, e, no))], a0, b0, hh, ww); ll = shores.back(np.stack([np.arange(max(hh, ww)) + a0 + 0.5, np.arange(max(hh, ww)) + b0 + 0.5], axis=1).astype(float), Z, 0, 0)
    H = shores.sunk(H, ll[:ww, 0], ll[:hh, 1])         # (a survey's sea that stands higher; and level water over the sea)
    for x, y, metres in shores.PLATES:
        o = slice(max(0, 2 * y * T - b0), max(0, 2 * (y + 1) * T - b0)), slice(max(0, 2 * x * T - a0), max(0, 2 * (x + 1) * T - a0))
        if H[o].size: H[o][plate(H[o], metres)] = 0
    rows, cols = np.clip(((61 - ll[:hh, 1]) * 240).astype(int), 0, S_['g'].shape[0] - 1), ((ll[:ww, 0] + 180) * 240).astype(int) % 86400; g = np.asarray(S_['g'][rows[0]:rows[-1] + 1])[rows - rows[0]][:, cols] > 0
    return a0, b0, H, C, g, size((b0 + b1) / 2 / T, Z)
def boxes():                                           # the places with such a sea
    square = lambda x, y: tuple(float(v) for v in shores.back(np.array([[x * T, (y + 1) * T], [(x + 1) * T, y * T]], float), 8, 0, 0).ravel()); return [b[:4] for b in shores.SEAS] + [square(x, y) for x, y, _ in shores.PLATES]
def glued():                                           # the islands in them: in zoom 7's heights a sea that stands too high makes them one with their neighbours; here with that sea at 0 m
    out = []
    for w, so, e, no in boxes():
        a0, b0, H, C, _, cell = look(grown((w, so, e, no), 2)); i, j = -a0 % 4, -b0 % 4; hh, ww = (H.shape[0] - j) // 4, (H.shape[1] - i) // 4; x0, y0 = (a0 + i) // 4, (b0 + j) // 4
        K, _ = label(((H > 0.5) & ~binary_dilation(C, ALL))[j:j + 4 * hh, i:i + 4 * ww].reshape(hh, 4, ww, 4).sum(axis=(1, 3)) >= 8, ALL)
        for k, o in enumerate(find_objects(K), 1):
            s = tuple(slice(max(0, q.start - 1), q.stop + 1) for q in o); m = K[s] == k; a = float(m.sum() * (4 * cell) ** 2); x, y = x0 + s[1].start, y0 + s[0].start
            if a >= 0.8: w_, s_, e_, n_ = [float(v) for v in shores.back(np.array([[x, y + m.shape[0]], [x + m.shape[1], y]], float), 7, 0, 0).ravel()]; out.append(dict(km2=a, kind=0, lost=None, box=(w_, s_, e_, n_), at=(x, y), mask=m.copy()))
    return out
def ras(gs, a0, b0, hh, ww):
    q = [(G.Polygon(shores.px(np.asarray(p.exterior.coords), Z, 0, 0) - [a0, b0], [shores.px(np.asarray(r.coords), Z, 0, 0) - [a0, b0] for r in p.interiors]), 1) for g in gs for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and not p.is_empty]
    return rasterize(q, out_shape=(hh, ww), dtype='uint8') > 0 if q else np.zeros((hh, ww), bool)
pad = lambda q: np.pad(q, 1).astype(np.uint8)
def strait(body, H, C, cell):                          # true water under the file's land within 700 m of the island, where it opens to the file's sea
    q = (np.abs(H) <= 0.5) & (distance_transform_edt(~body) * cell < 0.7); Q, _ = label(q, ALL); sea = np.unique(Q[q & ~C]); return q & C & np.isin(Q, sea[sea > 0])
def shut(body, H, C, cell, island):
    """What of the file's sea a body cuts off from the rest: None where that may be a river's mouth, a harbour, a lagoon (it goes on beyond the window, though by an island
    that is only the other side of it; or the heights have water or ground below the sea in it); else its cells, land as well (the end of a bay that never was)."""
    inside = binary_fill_holes(body) & ~C; sea, after = ~C, (~C & ~inside) | strait(body, H, C, cell); K, _ = label(sea, ALL); Q, c = label(after, ALL); ring = binary_dilation(body, ALL, 3) & after; fill = np.zeros_like(body); area = np.bincount(Q.ravel(), minlength=c + 1); border = np.zeros(c + 1, bool); border[np.unique(np.concatenate([Q[0], Q[-1], Q[:, 0], Q[:, -1]]))] = True
    whose = {}                                         # (the pieces about the body, by the sea they were one of)
    for k in np.unique(Q[ring & sea]):
        if k: j = np.unravel_index(np.argmax((Q == k) & sea), Q.shape); whose.setdefault(int(K[j]), []).append(int(k))
    for ks in whose.values():
        for k in sorted(ks, key=lambda k: -area[k])[1:]:
            if area[k] * cell * cell < 0.05: fill |= Q == k; continue
            if border[k] and island: continue
            if border[k] or (H[Q == k] <= 0.5).mean() > 0.1: return None
            fill |= Q == k
    return fill
def made(s, body, H, C, a0, b0, cell, least, alone=False, **more):  # a body's outline and the true strait beside it (`alone`: an island whole, no part of one)
    M, W = H > 0.5, np.abs(H) <= 0.5; full = body if alone else body | (binary_dilation(body, ALL, 3) & M & C); i0, j0 = (a0 - 1) / T, (b0 - 1) / T; one = np.ones((full.shape[0] + 2, full.shape[1] + 2), np.uint8)
    L = shores.trace(pad(full), one, Z, i0, j0, least * 0.8, metres=100 if s['lost'] is not None else 200, pool=1)
    if not L: return []
    cut, V = strait(body, H, C, cell), []
    if cut.sum() * cell * cell > 0.03: V = shores.trace(pad(cut | (binary_dilation(cut, ALL, 2) & W & ~C)), one * 0, Z, i0, j0, 0.03, metres=100, pool=9)
    return [dict(land=L, water=V, km2=float(body.sum() * cell * cell), kind=s['kind'], lost=s['lost'] is not None, top=float(H[body].max()), **more)]
def lost(s):                                           # a small island of the far north or south: whatever of it the heights have, thin bars too
    a0, b0, H, C, g, cell = look(grown(s['box'], 2)); near = distance_transform_edt(~ras([s['lost']], a0, b0, *H.shape)) * cell; K, c = label((H > 0.5) & ~C, ALL); out = []
    for k, o in enumerate(find_objects(K), 1):
        q = tuple(slice(max(0, v.start - 24), v.stop + 24) for v in o); e = K[q] == k
        if e.sum() * cell * cell < 0.05 or near[q][e].min() > max(3, 0.4 * math.sqrt(s['km2'])): continue
        ring = binary_dilation(e, ALL, 2) & ~e
        if (ring & C[q] & (H[q] > 0.5)).sum() <= 0.2 * ring.sum(): out += made(s, e, H[q], C[q], a0 + q[1].start, b0 + q[0].start, cell, 0.05)
    return out or 'none there'
def one(s):
    if s['lost'] is not None: return lost(s)
    for km in (2, WIDE):
        # Land for certain: rough ground (forest, hills). What lies as flat as water (within a metre over five cells) is land only where GEBCO has land: the heights
        # have wide rivers as flat land at their own level. Then cut by a cell all round and grown again: bodies that hang together by a thread are two.
        a0, b0, H, C, g, cell = look(grown(s['box'], km)); M = H > 0.5; rough = maximum_filter(H, 5) - minimum_filter(H, 5) > 1.01; D = M & ~C & (rough | binary_dilation(g, ALL, 2)); K, c = label(binary_opening(D, ALL))
        x, y = s['at']; j, i = np.nonzero(np.kron(s['mask'], np.ones((4, 4), bool))); i, j = i + 4 * x - a0, j + 4 * y - b0; ok = (i >= 0) & (j >= 0) & (i < D.shape[1]) & (j < D.shape[0]); sd = np.zeros_like(D); sd[j[ok], i[ok]] = True
        n = np.bincount(K[sd], minlength=c + 1) * cell * cell; n[0] = 0; mine = np.nonzero(n >= 0.4)[0]; edge = set(np.unique(np.concatenate([K[0], K[-1], K[:, 0], K[:, -1]])).tolist())
        if not any(k in edge for k in mine): break
    out = []; why = 'none there'; from_land = distance_transform_edt(~C) * cell; far = from_land > FAR; open_sea = distance_transform_edt(from_land <= 3) * cell <= 3          # (where a disc of 6 km has room: no bay, no river's mouth)
    for k in mine:
        e = K == k; ring = binary_dilation(e, ALL, 2) & ~e; band = bool(k in edge or (ring & C & M).sum() > 0.2 * ring.sum())
        if band:                                       # land beside land the file has: what lies about the part far beyond its shore
            core = e & far
            if core.sum() * cell * cell < 4: why = 'by a shore'; continue
            e &= distance_transform_edt(~(core & sd if (core & sd).any() else core)) * cell < 2; Q, c = label(binary_opening(e, ALL, 2)); m = np.bincount(Q[core], minlength=c + 1); m[0] = 0
            if m.max() == 0: why = 'by a shore'; continue
            e = Q == m.argmax()
        a = e.sum() * cell * cell; seen, hilly = float(g[e].mean()), float(rough[e].mean())
        if a < 1: why = 'small'; continue
        if np.percentile(H[e], 95) < 2: why = 'low'; continue                                               # (a flat the tide leaves dry)
        # (An island: GEBCO has it, or it is a hill. Land beside a shore: GEBCO has it, and no flat land it has as water lies along it: a river's mouth, ponds behind dykes.)
        ring = binary_dilation(e, ALL, 3) & ~e
        if band: bad = seen < 0.75 or (ring & M & ~C & ~D).sum() > 0.08 * ring.sum() or open_sea[e].mean() < 0.85
        else: bad = seen < 0.35 and (hilly < 0.4 or np.percentile(H[e], 95) < 6 or (ring & M & ~C & ~D).sum() > 0.3 * ring.sum())
        if bad: why = 'GEBCO has water'; continue
        e |= binary_dilation(e, ALL, 2) & D; fill = shut(e, H, C, cell, not band)
        if fill is None: why = 'would shut water off'; continue
        e |= fill; o = find_objects(e.astype(np.uint8))[0]; q = tuple(slice(max(0, v.start - 24), v.stop + 24) for v in o)
        out += made(s, e[q], H[q], C[q], a0 + q[1].start, b0 + q[0].start, cell, 1, band=band, seen=seen)
    return out or why
def shape(folder, repo, gebco, work):
    setup(folder, repo, gebco); more = glued(); L = sorted(pickle.load(open(work + '/bodies-seeds.pkl', 'rb')) + more, key=lambda s: -s['km2']); out = []; found = {}; st = {}; say('places where the sea stands too high', len(more))
    with Pool(4, setup, (folder, repo, gebco)) as pool:
        for num, r in enumerate(pool.imap(one, L, chunksize=8)):
            if num % 2000 == 1999: say(num + 1, 'of', len(L), 'places,', len(out), 'bodies')
            if isinstance(r, str): st[r] = st.get(r, 0) + 1; continue
            for b in r:
                c = max(b['land'], key=lambda g: g.area).representative_point()
                if any(g.contains(c) for g in found.get((math.floor(c.x), math.floor(c.y)), [])): st['had'] = st.get('had', 0) + 1; continue
                for g in b['land']:
                    for u in range(math.floor(g.bounds[0]), math.floor(g.bounds[2]) + 1):
                        for v in range(math.floor(g.bounds[1]), math.floor(g.bounds[3]) + 1): found.setdefault((u, v), []).append(g)
                out.append(b)
    # Visokoi: GEBCO's land there, on cells four times finer.
    w, so, e, no = VISOKOI; g = np.memmap(gebco, dtype='<i2', mode='r').reshape(-1, 86400)[round((61 - no) * 240):round((61 - so) * 240), round((w + 180) * 240):round((e + 180) * 240)].astype(np.float32); f = enlarge(g, 4, order=1, grid_mode=True, mode='nearest') > 0
    for q, _ in shapes(f.astype(np.uint8), mask=f, connectivity=4):
        r = shores.smooth(q['coordinates'][0]); p = G.Polygon(np.stack([w + r[:, 0] / 960, no - r[:, 1] / 960], axis=1)).simplify(0.0012); out += [dict(land=[p], water=[], km2=p.area * 111.2 ** 2 * math.cos(math.radians(so)), kind=2, lost=True, top=float(g.max()))] if p.area > 1e-4 else []
    pickle.dump(out, open(work + '/bodies.pkl', 'wb')); a = np.array([b['km2'] for b in out if not b['lost']]); band = np.array([b['band'] for b in out if not b['lost']])
    say('islands', int((~band).sum()), '%.0f km2' % a[~band].sum(), '| land beyond a shore', int(band.sum()), '%.0f km2' % a[band].sum(), '| of 20 km2 and more', int((a >= 20).sum()), '| with a strait cut', sum(len(b['water']) > 0 for b in out))
    say('lost ones given back', sum(b['lost'] for b in out), '%.0f km2' % sum(b['km2'] for b in out if b['lost']), '| passed over', st, '| points', sum(len(p.exterior.coords) for b in out for p in b['land']))
def closed(q):                                         # a square of zoom 8: the bodies of land in the heights, closed in themselves or cut by its edge, of which the coast has less than a fifth
    w, no, e, so = shores.back(np.array([[q[0] * T, q[1] * T], [(q[0] + 1) * T - 0.01, (q[1] + 1) * T - 0.01]], float), 8, 0, 0).ravel(); a0, b0, H, C, g, cell = look((w, so, e, no)); K, c = label(H > 0.5); a = np.bincount(K.ravel(), minlength=c + 1) * cell * cell; b = np.bincount(K[C], minlength=c + 1) * cell * cell; out = []
    for k, o in enumerate(find_objects(K), 1):
        if a[k] >= 1 and b[k] <= 0.2 * a[k]: j, i = np.argwhere(K[o] == k)[0]; p = shores.back(np.array([[a0 + o[1].start, b0 + o[0].stop], [a0 + o[1].stop, b0 + o[0].start]], float), Z, 0, 0).ravel(); out.append((tuple(float(v) for v in p), (a0 + o[1].start + int(i), b0 + o[0].start + int(j))))
    return out
def island(s):                                         # one of them, with its true outline, if it is an island: water all round it in the heights, and GEBCO has it or it is a hill (as in `one`)
    box, (x, y) = s
    for km in (1, 3, WIDE):
        a0, b0, H, C, g, cell = look(grown(box, km)); K, _ = label(H > 0.5); k = K[min(max(0, y - b0), H.shape[0] - 1), min(max(0, x - a0), H.shape[1] - 1)]; e = K == k
        if k and not (e[0].any() or e[-1].any() or e[:, 0].any() or e[:, -1].any()): break
    else: return 'no island'
    a = e.sum() * cell * cell; seen, high = float(g[e].mean()), float(np.percentile(H[e], 95)); hilly = float((maximum_filter(H, 5) - minimum_filter(H, 5) > 1.01)[e].mean())
    if (e & C).sum() > 0.2 * e.sum(): return 'the coast has it'
    if high < 2: return 'low'
    if seen < 0.35 and (hilly < 0.4 or high < 6): return 'GEBCO has water'
    if a > 400: return 'large'
    fill = shut(e, H, C, cell, True)
    if fill is None: return 'would shut water off'
    # The same island as the file has it, off to the side by more than its own width: a piece of the file's land, of about its size, with next to no true land in it.
    Q, _ = label(C, ALL); twin = np.zeros_like(e); near = binary_dilation(e, ALL, int(1.5 / cell))
    for k, o in enumerate(find_objects(Q), 1):
        v = Q[o] == k; size_ = v.sum() * cell * cell
        if o[0].start and o[1].start and o[0].stop < e.shape[0] and o[1].stop < e.shape[1] and 0.2 * a < size_ < 4 * a and (near[o] & v).any() and (H[o][v] > 0.5).mean() < 0.3: twin[o] |= v
    r = made(dict(kind=3, lost=None), e | (fill & ~C), H, C, a0, b0, cell, 1, alone=True, band=False, seen=seen)
    if twin.any() and r: r[0]['water'] += shores.trace(pad(binary_dilation(twin, ALL)), np.zeros((e.shape[0] + 2, e.shape[1] + 2), np.uint8), Z, (a0 - 1) / T, (b0 - 1) / T, 0.03, metres=100, pool=9); r[0]['twin'] = True
    return r or 'small'
def lacks(folder, repo, gebco, work):                  # what the coast put together with all that still lacks between 60 N and 40 S: added to <work>/bodies.pkl
    setup(folder, repo, gebco); squares = sorted({(int(a) % 256, int(b)) for p in rings(repo + '/data/natural-earth/ne-10m.json') for a, b in np.floor(shores.px(p[0], 8, 0, 0) / T)}); lat = lambda y: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / 256)))); squares = [q for q in squares if lat(q[1]) < 60.5 and lat(q[1] + 1) > -40.5]
    want = [(2 * x + i, 2 * y + j) for x, y in squares for i in (0, 1) for j in (0, 1)]; miss = [q for q in want if not os.path.exists(f'{folder}/9-{q[0]}-{q[1]}.webp')]; open(work + '/lacks-tiles.txt', 'w').write('\n'.join('9 %d %d' % q for q in want))
    if miss: say(len(squares), 'squares;', len(miss), 'tiles wanted: fetch_heights.py', folder, 'list', work + '/lacks-tiles.txt'); return
    out, st, seen_ = [], {}, set()
    with Pool(4, setup, (folder, repo, gebco)) as pool:
        S = [s for r in pool.imap(closed, squares, chunksize=8) for s in r]; say(len(squares), 'squares;', len(S), 'bodies the coast has not')
        for r in pool.imap(island, S, chunksize=4):
            if isinstance(r, str): st[r] = st.get(r, 0) + 1; continue
            key = tuple(round(v, 3) for v in r[0]['land'][0].bounds)
            if key in seen_: st['twice'] = st.get('twice', 0) + 1; continue          # (one that lies over the edge of two squares)
            seen_.add(key); out += r
    old = [b for b in pickle.load(open(work + '/bodies.pkl', 'rb')) if b['kind'] != 3]; pickle.dump(old + out, open(work + '/bodies.pkl', 'wb')); say('islands more', len(out), '%.0f km2' % sum(b['km2'] for b in out), '| with a strait cut', sum(len(b['water']) > 0 for b in out), '| where the file has it to the side', sum('twin' in b for b in out), '| passed over', st)
if __name__ == '__main__': dict(seeds=seeds, shape=shape, lacks=lacks)[sys.argv[1]](*[a.rstrip('/') for a in sys.argv[2:]])
