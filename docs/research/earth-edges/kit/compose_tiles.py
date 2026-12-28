"""How the app's close-in heights are put together, tile by tile: the rules of src/terrain/edge-tiles.ts in Python (PLAN.md, "The composer"), to
check that code against, and to see a place before and after without the app.
usage: python3 -I compose_tiles.py <repository> <a folder for tiles> <views json> <out folder> <place> ...
draws each place twice, side by side: today's tiles, and the composed ones (the light of the app, one plain colour for the land).
  tile(z, x, y)   the 256 x 256 heights (metres) of a tile as the app numbers them; `beyond(lon, lat)` the same past the tiles' last row (85.05)"""
import sys, os, json, math, io, time, threading, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from functools import lru_cache
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import map_coordinates
import sketch
AWS, MH = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium', 'https://tiles.mapterhorn.com'; N = 256; at = (np.arange(N) + 0.5) / N
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def fetch(url, f):
    if not os.path.exists(f):
        for a in range(5):
            try: d = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=40).read(); break
            except urllib.error.HTTPError as e:
                if e.code in (404, 204): d = b''; break
                if a == 4: raise
            except OSError:
                if a == 4: raise
            time.sleep(1 + a)
        part = f'{f}.{threading.get_ident()}'; open(part, 'wb').write(d); os.replace(part, f)          # (several threads may ask for one tile)
    d = open(f, 'rb').read(); a = np.asarray(Image.open(io.BytesIO(d)).convert('RGB')).astype(np.float32) if d else None; return None if a is None else a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
@lru_cache(400)
def aws(z, x, y): return fetch(f'{AWS}/{z}/{x}/{y}.png', f'{work}/aws/{z}-{x}-{y}.png')
@lru_cache(200)
def mapterhorn(z, x, y): return fetch(f'{MH}/{z}/{x}/{y}.webp', f'{work}/tiles/{z}-{x}-{y}.webp')
# ---- The shipped parts ----
@lru_cache(None)
def shipped(name, w, h): return sketch.grid(name).reshape(h, w).astype(np.float32)
def polar(name, size, edge, lon, lat):                 # README, "How the shipped files are laid": pole-<n|s>-*.bin; evenly between the four cells around
    q = np.tan(np.radians(90 - np.abs(lat)) / 2) / math.tan(math.radians(edge / 2)); return map_coordinates(shipped(name, size, size), [(1 - q * np.cos(np.radians(lon))) * size / 2 - 0.5, (1 + q * np.sin(np.radians(lon))) * size / 2 - 0.5], order=1, mode='nearest')
north_sea = lambda lon, lat: polar('pole-n-sea', 2800, 31, lon, lat); south_sea = lambda lon, lat: polar('pole-s-sea', 2800, 31, lon, lat); south_land = lambda lon, lat: polar('pole-s-land', 2800, 31, lon, lat); south_inner = lambda lon, lat: polar('pole-s-inner', 2500, 5.6, lon, lat)
class Mends:                                           # sea-mends.bin: depth and weight on cells of one minute, in blocks of 10 x 10
    def __init__(s):
        m = sketch.grid('sea-mends').reshape(-1, 2000).astype(np.int32); t = m.ravel(); n, r = t[0] + (t[1] << 15), t[3]; k = -(-n // 200)
        cut = lambda q: q.reshape(k, 10, 200, 10).transpose(0, 2, 1, 3).reshape(-1, 10, 10)[:n]; s.depth, s.weight = cut(m[r:r + k * 10]), cut(m[r + k * 10:r + k * 20]); b = t[4:4 + 2 * n].reshape(-1, 2); s.index = np.full((1080, 2160), -1, dtype=np.int32); s.index[b[:, 1], b[:, 0]] = np.arange(n)
        s.islands = set(map(tuple, t[4 + 2 * n:4 + 2 * n + 2 * t[2]].reshape(-1, 2).tolist()))
    def cell(s, j, i): b = s.index[np.clip(j // 10, 0, 1079), (i := i % 21600) // 10]; ok = b >= 0; b = np.maximum(b, 0); w = s.weight[b, j % 10, i % 10] * ok; return s.depth[b, j % 10, i % 10] * ok, (w & 15) / 15.0, w >= 16, ok
    def at(s, lon, lat):                               # smooth (a cubic B-spline over 4 x 4 cells: no crease shows between cells): depth, weight; and whether no land is here (the cell's own)
        u, v = (lon + 180) * 60 - 0.5, (90 - lat) * 60 - 0.5; i, j = np.floor(u).astype(int), np.floor(v).astype(int); B = lambda f: ((1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f ** 2 + 4) / 6, (-3 * f ** 3 + 3 * f ** 2 + 3 * f + 1) / 6, f ** 3 / 6); bx, by = B(u - i), B(v - j); W, Z, K = np.zeros(u.shape), np.zeros(u.shape), np.zeros(u.shape)
        for b in range(4):
            for a in range(4): q = bx[a] * by[b]; z, w, _, ok = s.cell(j + b - 1, i + a - 1); W += q * w; Z += q * z * ok; K += q * ok
        return np.where(K > 0, Z / np.maximum(K, 1e-9), -1), W, s.cell(np.floor(v + 0.5).astype(int), np.floor(u + 0.5).astype(int))[2]
mends = lru_cache(None)(Mends)
@lru_cache(None)
def outline():                                         # Antarctica and its islands (the shipped 1:10m land south of 60 S): pieces and their boxes
    P = [[np.array(r, dtype=np.int64).reshape(-1, 2).cumsum(axis=0) * 1e-4 for r in p] for p in json.load(open(f'{sketch.repo}/data/natural-earth/ne-10m.json'))['layers']['land']['items']]; P = [p for p in P if p[0][:, 1].min() < -60]; return P, [(*p[0].min(axis=0), *p[0].max(axis=0)) for p in P]
def antarctic(z, x, y):                                 # which of a tile's cells are land by it
    n = 2 ** z; m = Image.new('L', (N, N), 0); d = ImageDraw.Draw(m); w, e = x / n * 360 - 180, (x + 1) / n * 360 - 180; lat = lambda q: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * q / n)))); t, b = lat(y), lat(y + 1)
    row = lambda a: (1 - np.log(np.tan(np.radians(a)) + 1 / np.cos(np.radians(a))) / np.pi) / 2 * n
    for p, (x0, y0, x1, y1) in zip(*outline()):
        if x0 > e or x1 < w or y0 > t or y1 < b: continue
        for i, a in enumerate(p): d.polygon(list(zip((((a[:, 0] + 180) / 360 * n - x) * N - 0.5).tolist(), ((row(np.clip(a[:, 1], -85.3, 85.3)) - y) * N - 0.5).tolist())), fill=0 if i else 255)
    return np.asarray(m) > 0
# ---- The composer ----
def true_land(z, x, y):                                 # whether a tile's land comes from Mapterhorn
    n = 2 ** z; lat = lambda q: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * q / n)))); k = max(0, z - 8)
    return lat(y) > 59.2 or lat(y + 1) < -56 or (z >= 8 and ((x >> k) in (0, 255) or (x >> k, y >> k) in mends().islands))
def smooth(z, x, y, k):                                 # the tile `k` zooms coarser on this tile's cells (cubic B-spline)
    n = 2 ** (z - k); X, Y = (x + at) / 2 ** k * N - 0.5, (y + at) / 2 ** k * N - 0.5; I, J = np.arange(math.floor(X[0]) - 1, math.floor(X[-1]) + 3), np.arange(math.floor(Y[0]) - 1, math.floor(Y[-1]) + 3); q = np.zeros((len(J), len(I)), np.float32); J = np.clip(J, 0, n * N - 1)
    for ty in np.unique(J // N):
        for tx in np.unique(I // N): q[np.ix_(J // N == ty, I // N == tx)] = aws(z - k, int(tx) % n, int(ty))[np.ix_(J[J // N == ty] % N, I[I // N == tx] % N)]
    return map_coordinates(q, np.meshgrid(Y - math.floor(Y[0]) + 1, X - math.floor(X[0]) + 1, indexing='ij'), order=3, mode='nearest', prefilter=False)
def tile(z, x, y):
    n = 2 ** z; x %= n; lon = np.broadcast_to((x + at) / n * 360 - 180, (N, N)); la = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (y + at) / n)))); lat = np.broadcast_to(la[:, None], (N, N)); k = max(0, z - 8); seam = z >= 8 and (x >> k) in (0, 255)
    kn, ks = ss(lat, 59.2, 60.5), ss(-lat, 60, 61); a = None if la.max() < -61 or la.min() > 60.5 else aws(z, x, y)        # (beyond, nothing of the old tiles is used)
    # the sea floor (NaN: not known)
    s = np.full((N, N), np.nan); mine = np.zeros((N, N)) if a is None else a
    if a is not None:
        if not seam: s = np.where(a < -0.5, a, np.nan)
        if seam or (z >= 9 and np.isnan(s).any()): u = smooth(z, x, y, z - 7 if seam else z - 8); s = np.where(np.isnan(s) & (u < -5), u, s)
        p, w, none = mends().at(lon, lat); s = np.where(w > 0, np.where(np.isnan(s), p, s * (1 - w) + p * w), s)
    for k_, deep in ((kn, north_sea), (ks, south_sea)):
        if k_.any(): d = deep(lon, lat); s = np.where(k_ > 0, np.where(np.isnan(s), d, s * (1 - k_) + d * k_), s)
    # the land
    if not true_land(z, x, y): land = (mine > 0.5) & ~none; return np.where(land, mine, np.where(np.isnan(s), np.where(mine > 0.5, -1, mine), s)).astype(np.float32)
    t = mapterhorn(z - 1, x >> 1, y >> 1); m = np.zeros((N, N)) if t is None else t[(y & 1) * N:(y & 1) * N + N, (x & 1) * N:(x & 1) * N + N]
    own = np.ones((N, N))                               # how far Mapterhorn's land stands for the old: 1 everywhere, but
    if la.max() > 59.2: own = own if seam or (z >= 8 and (x >> k, y >> k) in mends().islands) else kn        # over 1.3 degrees at 60 N,
    elif la.min() > -60 and z >= 8:                       # and over 24 cells beside a tile that keeps the old land
        e = 1 << k; X, Y = x & (e - 1), y & (e - 1); X, Y = (X + at) * N, (Y + at) * N; f = np.full((N, N), 1.0)
        for dx, dy, far in ((-1, 0, X[None, :]), (1, 0, e * N - X[None, :]), (0, -1, Y[:, None]), (0, 1, e * N - Y[:, None])):
            if not true_land(8, ((x >> k) + dx) % 256, (y >> k) + dy): f = np.minimum(f, np.clip(far / 24, 0, 1))
        own = f
    first = own >= 0.5; land = np.where(first, m > 0.5, mine > 0.5); h = np.where((m > 0.5) & (mine > 0.5) & (own < 1), mine * (1 - own) + m * own, np.where(first, m, mine))
    if la.min() < -60: out = antarctic(z, x, y); g = south_land(lon, lat); inner = ss(-lat, 84.6, 85.0); south = lat < -60; h = np.where(south, np.where(m > 0.5, m, g), h); h = np.where(south & (inner > 0), h * (1 - inner) + south_inner(lon, np.minimum(lat, -84.41)) * inner, h); land = np.where(south, out, land)
    return np.where(land, np.maximum(1, h), np.where(np.isnan(s), -1, np.minimum(-1, s))).astype(np.float32)
def beyond(lon, lat): return np.where(lat < 0, np.maximum(1, south_inner(lon, np.minimum(lat, -84.41))), np.minimum(-1, north_sea(lon, lat))).astype(np.float32)
# ---- To look at ----
def heights(b, z, new=True):
    n = 2 ** z; lat = b.lat(); fx = (b.lon() + 180) / 360 * n * N - 0.5; p = np.radians(np.clip(lat, -85.0511, 85.0511)); fy = np.clip((1 - np.log(np.tan(p) + 1 / np.cos(p)) / np.pi) / 2 * n * N - 0.5, 0, n * N - 1); x0, x1, y0, y1 = math.floor(fx[0]) // N, (math.floor(fx[-1]) + 1) // N, math.floor(fy[0]) // N, min(n - 1, (math.floor(fy[-1]) + 1) // N)
    J = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]; m = np.zeros(((y1 - y0 + 1) * N, (x1 - x0 + 1) * N), np.float32)
    with ThreadPoolExecutor(12) as ex: list(ex.map(lambda t: (aws(z, t[0] % n, t[1]) is None, new and true_land(z, t[0] % n, t[1]) and mapterhorn(z - 1, (t[0] % n) >> 1, t[1] >> 1) is None), J))
    for x, y in J: m[(y - y0) * N:(y - y0 + 1) * N, (x - x0) * N:(x - x0 + 1) * N] = tile(z, x, y) if new else aws(z, x % n, y)
    h = map_coordinates(m, np.meshgrid(fy - y0 * N, fx - x0 * N, indexing='ij'), order=1, mode='nearest'); LO, LA = np.meshgrid(b.lon(), lat); far = np.abs(LA) > 85.0
    return np.where(far, beyond(LO, LA), h) if new and far.any() else h
def draw(b, h, land):
    h = np.where(land, np.maximum(h, 1), np.minimum(h, -0.5)).astype(np.float32); s = sketch.light(h, b, land)[..., None]; c = np.where(land[..., None], np.array([.42, .44, .33], np.float32), sketch.ramp(sketch.SEA['mapcolour'], h)); return (np.clip(np.where(s < 0, c * (1 + np.maximum(s, -.85)), c + (1 - c) * np.minimum(s * .6, .6)), 0, 1) * 255 + .5).astype(np.uint8)
def zoom(v, b): c = max(0.05, math.cos(math.radians(b.north - b.h * b.d / 2))); return max(6, min(12, math.ceil(math.log2(156543 * c / (1.25 * b.d * 0.5 * 111195 * c)))))          # (the sketch's cells are two of the screen's)
if __name__ == '__main__':
    sketch.repo, work, views, out = [a.rstrip('/') for a in sys.argv[1:5]]; sketch.work = work; V = {v[0]: v for v in json.load(open(views))}
    for d in (out, work + '/aws', work + '/tiles'): os.makedirs(d, exist_ok=True)
    mends()                                             # (once, before the threads ask for it)
    for name in sys.argv[5:]:
        b = sketch.view(V[name], 0.5); z = zoom(V[name], b); fine = 156543 * math.cos(math.radians(b.north - b.h * b.d / 2)) / 2 ** z <= 155; o = [draw(b, h, h > 0 if fine else sketch.coast(b)) for h in (heights(b, z, False), heights(b, z))]
        Image.fromarray(np.concatenate([o[0], np.zeros((b.h, 4, 3), np.uint8), o[1]], axis=1)).save(f'{out}/{name}.png'); print(name, 'zoom', z, 'the coast from the heights' if fine else 'the coast from the outline', flush=True)
