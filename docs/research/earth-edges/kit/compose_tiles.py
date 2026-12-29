"""How the app's close-in heights are put together, tile by tile: the rules of src/terrain/edge-tiles.ts in Python (PLAN.md, "The composer"), to
check that code against, and to see a place before and after without the app.
usage: python3 -I compose_tiles.py <repository> <a folder for tiles> <views json> <out folder> <place> ...
draws each place twice, side by side: today's tiles, and the composed ones (the light of the app, one plain colour for the land).
  tile(z, x, y)   the 256 x 256 heights (whole metres) of a tile as the app numbers them; `beyond(lon, lat)` the same past the tiles' last row (85.05).
                  Land is 1 m or more. Below 0 the number says itself what it is: ODD is water for certain; EVEN is what the old tile has below the sea,
                  water or low land (the Netherlands): there the coastline decides, as it always did (terrain-gl.ts, u_closeCoast); a dip of a few metres over a floor deeper than 25 m is water.
  cells(m, y, x)  how a grid's cells are read between a tile's pixels: water counts as 0 m beside land, so that the land is to the cell what it was
                  before the sea had its depth; what is no land has the depth of the water around it."""
import http.client, sys, os, json, math, io, time, threading, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from functools import lru_cache
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import map_coordinates, distance_transform_cdt, maximum_filter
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
            except (OSError, http.client.HTTPException):
                if a == 4: raise
            time.sleep(1 + a)
        part = f'{f}.{threading.get_ident()}'; open(part, 'wb').write(d); os.replace(part, f)          # (several threads may ask for one tile)
    d = open(f, 'rb').read(); a = np.asarray(Image.open(io.BytesIO(d)).convert('RGB')).astype(np.float64) if d else None; return None if a is None else a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
@lru_cache(400)
def aws(z, x, y): return fetch(f'{AWS}/{z}/{x}/{y}.png', f'{work}/aws/{z}-{x}-{y}.png')
@lru_cache(200)
def mapterhorn(z, x, y): return fetch(f'{MH}/{z}/{x}/{y}.webp', f'{work}/tiles/{z}-{x}-{y}.webp')
# ---- The shipped parts ----
@lru_cache(None)
def shipped(name, w, h): return sketch.grid(name).reshape(h, w).astype(np.float32)
def polar(name, size, edge, lon, lat):                 # README, "How the shipped files are laid": pole-<n|s>-*.bin; smooth (a cubic B-spline over 4 x 4 cells: evenly between four cells showed as facets)
    q = np.tan(np.radians(90 - np.abs(lat)) / 2) / math.tan(math.radians(edge / 2)); return map_coordinates(shipped(name, size, size), [(1 - q * np.cos(np.radians(lon))) * size / 2 - 0.5, (1 + q * np.sin(np.radians(lon))) * size / 2 - 0.5], order=3, prefilter=False, mode='nearest')
north_sea = lambda lon, lat: polar('pole-n-sea', 2800, 31, lon, lat); south_sea = lambda lon, lat: polar('pole-s-sea', 2800, 31, lon, lat); south_land = lambda lon, lat: polar('pole-s-land', 2800, 31, lon, lat); south_inner = lambda lon, lat: polar('pole-s-inner', 2500, 5.6, lon, lat)
class Mends:                                           # sea-mends.bin: depth and weight on cells of one minute, in blocks of 10 x 10
    def __init__(s):
        m = sketch.grid('sea-mends').reshape(-1, 2000).astype(np.int32); t = m.ravel(); n, r = t[0] + (t[1] << 15), t[3]; k = -(-n // 200)
        cut = lambda q: q.reshape(k, 10, 200, 10).transpose(0, 2, 1, 3).reshape(-1, 10, 10)[:n]; s.depth, s.weight = cut(m[r:r + k * 10]), cut(m[r + k * 10:r + k * 20]); b = t[4:4 + 2 * n].reshape(-1, 2); s.index = np.full((1080, 2160), -1, dtype=np.int32); s.index[b[:, 1], b[:, 0]] = np.arange(n)
        pairs = lambda a, k: (set(map(tuple, t[a:a + 2 * k].reshape(-1, 2).tolist())), a + 2 * k); s.islands, a = pairs(4 + 2 * n, t[2]); s.low, a = pairs(a + 1, t[a]); s.inland, a = pairs(a + 1, t[a]); s.lands = []; c = t[a]; a += 1
        for _ in range(c): x, x1, y, y1, w, h = t[a:a + 6]; s.lands.append((x * 240 + x1, y * 240 + y1, t[a + 6:a + 6 + w * h].reshape(h, w).astype(np.float64))); a += 6 + w * h
        c = t[a]; s.plates = {(x, y): [h for h in range(15) if b >> h & 1] for x, y, b in t[a + 1:a + 1 + 3 * c].reshape(-1, 3).tolist()}; a += 1 + 3 * c; two = lambda a: ([(q[0] + q[1] / 1e4 - 180, 90 - q[2] - q[3] / 1e4, q[4] + q[5] / 1e4 - 180, 90 - q[6] - q[7] / 1e4, q[8]) for q in t[a + 1:a + 1 + 9 * t[a]].reshape(-1, 9).tolist()], a + 1 + 9 * t[a]); s.seams, a = two(a); s.seas, a = two(a)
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
    return lat(y) > 59.2 or lat(y) < -39.9 or lat(y + 1) < -56 or (z >= 8 and ((x >> k) in (0, 255) or (x >> k, y >> k) in mends().islands))
def smooth(z, x, y, k):                                 # the sea floor (land counted as 0 m) of the tile `k` zooms coarser on this tile's cells (cubic B-spline)
    n = 2 ** (z - k); X, Y = (x + at) / 2 ** k * N - 0.5, (y + at) / 2 ** k * N - 0.5; I, J = np.arange(math.floor(X[0]) - 1, math.floor(X[-1]) + 3), np.arange(math.floor(Y[0]) - 1, math.floor(Y[-1]) + 3); q = np.zeros((len(J), len(I)), np.float32); J = np.clip(J, 0, n * N - 1)
    for ty in np.unique(J // N):
        for tx in np.unique(I // N): q[np.ix_(J // N == ty, I // N == tx)] = aws(z - k, int(tx) % n, int(ty))[np.ix_(J[J // N == ty] % N, I[I // N == tx] % N)]
    return map_coordinates(np.minimum(q, 0), np.meshgrid(Y - math.floor(Y[0]) + 1, X - math.floor(X[0]) + 1, indexing='ij'), order=3, mode='nearest', prefilter=False)
def bridge(h, z, x, y):                                 # where two surveys meet in Mapterhorn's land with a groove, a wall or a step between them: straight across, from the heights so far off on the one side to those on the other (h: a whole tile of Mapterhorn's)
    n = 512; k = 2 ** z * n; m = 40075016.7 / k / math.cosh(math.pi * (1 - 2 * (y + 0.5) / 2 ** z)); out = h; jj, ii = np.mgrid[0:n, 0:n].astype(np.float64); row = lambda q: (1 - math.asinh(math.tan(math.radians(q))) / math.pi) / 2
    def read(u, v): u, v = np.clip(u, 0, n - 1), np.clip(v, 0, n - 1); i, j = np.minimum(np.floor(u).astype(int), n - 2), np.minimum(np.floor(v).astype(int), n - 2); a, b = u - i, v - j; return (h[j, i] * (1 - a) + h[j, i + 1] * a) * (1 - b) + (h[j + 1, i] * (1 - a) + h[j + 1, i + 1] * a) * b
    for w, s, e, t, far in mends().seams:
        r = max(far / m, 1.5); x0, x1 = [(q + 180) / 360 * k - x * n - 0.5 for q in (w, e)]; y0, y1 = [row(q) * k - y * n - 0.5 for q in (s, t)]
        if max(x0, x1) < -r or min(x0, x1) > n - 1 + r or max(y0, y1) < -r or min(y0, y1) > n - 1 + r: continue
        l = math.hypot(x1 - x0, y1 - y0); dx, dy = (x1 - x0) / l, (y1 - y0) / l; a, b = (ii - x0) * dx + (jj - y0) * dy, (jj - y0) * dx - (ii - x0) * dy; c = (a >= 0) & (a <= l) & (np.abs(b) < r)
        if not c.any(): continue
        if out is h: out = h.copy()
        px, py = x0 + a[c] * dx, y0 + a[c] * dy; f = (b[c] / r + 1) / 2; out[c] = read(px + r * dy, py - r * dx) * (1 - f) + read(px - r * dy, py + r * dx) * f
    return out
def plate(h, heights):                                 # water standing over the sea as level ground: cells within two of the middle of three by three that are level at one of these whole metres, and no higher than that (the rim toward the sea is lower)
    e = np.pad(h, 1, mode='edge'); w = np.lib.stride_tricks.sliding_window_view(e, (3, 3)); top, low = w.max(axis=(2, 3)), w.min(axis=(2, 3)); return np.any([maximum_filter((top <= q + 0.01) & (low >= q - 0.01), 5, mode='constant') & (h > 0.5) & (h <= q + 0.01) for q in heights], axis=0)
def tile(z, x, y):
    n = 2 ** z; x %= n; lon = np.broadcast_to((x + at) / n * 360 - 180, (N, N)); la = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (y + at) / n)))); lat = np.broadcast_to(la[:, None], (N, N)); k = max(0, z - 8); seam = z >= 8 and (x >> k) in (0, 255)
    kn, ks = ss(lat, 59.2, 60.5), ss(-lat, 60, 61); a = None if la.max() < -61 or la.min() > 60.5 else aws(z, x, y)        # (beyond, nothing of the old tiles is used)
    # the sea floor: a depth for every place (-1 where none is known: by the shore)
    s = np.full((N, N), -1.0); mine = np.zeros((N, N)) if a is None else a; none = np.zeros((N, N), bool)
    if a is not None:
        if seam: s = smooth(z, x, y, z - 7)
        else:
            s = np.where(a < -0.5, a, -1.0)
            if z >= 9 and ((a <= 0.5).any() or true_land(z, x, y)):             # zoom 8 knows as much of the sea floor as the finer zooms (made from the same data), without their squares of 0 m by every coast and their cracks of -5,000 m at 90 W and 90 E
                u = smooth(z, x, y, z - 8); d = a - u; crack = (np.abs(np.abs(lon) - 90) < 900 / n / N) & (d < -100); mine = np.where(crack, u, mine)
                T = 3 + 0.03 * np.abs(u); t8 = (x >> k, y >> k); near = 0.0 if t8 in mends().islands else 1.0 if t8 in mends().low else 1 - ss(-u, 15, 25) * (1 - ss(np.abs(d), T / 2, T))          # (the finer zoom's own depth stays: over -20 m, where it differs plainly, and round the dry basins; never by islands, where it stands in squares)
                s = np.where((a > -0.5) | crack, u, u + d * near)
            if z >= 8 and (x >> k) in (1, 254):         # (and beside those columns its depth goes over into theirs, zoom 7's, over 48 cells)
                far = ((x + at) - (1 << k) if (x >> k) == 1 else (255 << k) - (x + at)) * N; q = 1 - ss(far, 0, 48)[None, :]; s = s if q.max() <= 0 else np.minimum(s, -1) * (1 - q) + np.minimum(smooth(z, x, y, z - 7), -1) * q
        p, w, none = mends().at(lon, lat); s = np.minimum(s, -1) * (1 - w) + p * w
    for k_, deep in ((kn, north_sea), (ks, south_sea)):
        if k_.any(): s = np.minimum(s, -1) * (1 - k_) + deep(lon, lat) * k_
    # the land
    old_land = (mine >= 0.5) & ~none; low = (mine < -0.5) & ~none          # (as the app takes them today: under half a metre is water)
    basin = z >= 8 and (x >> k, y >> k) in mends().low; deep = np.zeros((N, N), bool) if a is None or basin else (mine > -10) & (s < -25)          # (a few metres below the sea where its floor lies far deeper is no low land: the old heights dip so beside steep shores, and over false shoals)
    low = low & ~deep
    def rims(land, low, sea):                           # round a dry basin the ground crosses 0 m: what lies within half a metre of it between land and lower land (within four cells of both; at the tile's edge of one) is ground too, no water; and all of it where no sea comes near
        L, U = maximum_filter(land, 9, mode='constant'), maximum_filter(low, 9, mode='constant'); q = (np.arange(N) < 4) | (np.arange(N) > N - 5); return ~land & ~low & ~sea & (((x >> k, y >> k) in mends().inland) | np.where(q[:, None] | q[None, :], L | U, L & U))
    whole = lambda land, h, low: np.where(land, np.maximum(1, np.floor(h + 0.5)), (lambda d: np.where(low, d & ~1, d | 1))(np.minimum(-1, np.floor(s + 0.5)).astype(np.int32))).astype(np.int16)
    if not true_land(z, x, y): return np.where(rims(old_land, low, none), -2, whole(old_land, mine, low)).astype(np.int16) if basin else whole(old_land, mine, low)
    t = mapterhorn(z - 1, x >> 1, y >> 1)
    if t is not None and z >= 8: t = bridge(t, z - 1, x >> 1, y >> 1); t = np.where(plate(t, mends().plates[x >> k, y >> k]), 0, t) if (x >> k, y >> k) in mends().plates else t
    m = np.zeros((N, N)) if t is None else t[(y & 1) * N:(y & 1) * N + N, (x & 1) * N:(x & 1) * N + N]
    for w, no, e, so, q in mends().seas if z >= 8 else ():    # a survey's sea a metre or two high, waves and all: what is no higher is water
        if la[0] > so and la[-1] < no and x / n * 360 - 180 < e and (x + 1) / n * 360 - 180 > w: m = np.where((m > 0.5) & (m <= q + 0.01) & (lon > w) & (lon < e) & (lat > so) & (lat < no), 0, m)
    for x0, y0, q in mends().lands:                     # an island Mapterhorn has nothing of: GEBCO's heights of it, smooth (a cubic B-spline over 4 x 4 cells)
        u, v = (np.broadcast_to(lon, (N, N)) + 180) * 240 - 0.5 - x0, (90 - np.broadcast_to(lat, (N, N))) * 240 - 0.5 - y0; ok = (u >= 1) & (v >= 1) & (u < q.shape[1] - 2) & (v < q.shape[0] - 2)
        if ok.any(): b = np.where(ok, map_coordinates(q, [v, u], order=3, prefilter=False, mode='nearest'), 0); m = np.where((m < 0.5) & (b > 0.5), b, m)
    own = np.ones((N, N))                               # how far Mapterhorn's land stands for the old: 1 everywhere, but
    if la.max() > 59.2: own = own if seam or (z >= 8 and (x >> k, y >> k) in mends().islands) else kn        # over 1.3 degrees at 60 N,
    elif la.min() > -60 and z >= 8:                       # and over 24 cells beside a tile that keeps the old land
        e = 1 << k; X, Y = x & (e - 1), y & (e - 1); X, Y = (X + at) * N, (Y + at) * N; f = np.full((N, N), 1.0)
        for dx, dy, far in ((-1, 0, X[None, :]), (1, 0, e * N - X[None, :]), (0, -1, Y[:, None]), (0, 1, e * N - Y[:, None])):
            if not true_land(8, ((x >> k) + dx) % 256, (y >> k) + dy): f = np.minimum(f, np.clip(far / 24, 0, 1))
        own = f
    first = own > 0          # (Mapterhorn says where land is from the first cell on, though the heights go over: the old tiles have fjords and river mouths filled, Russell Fiord, the Geba, and a rim of false land along many shores)
    land = np.where(first, m > 0.5, old_land); low = np.where(first, (a is not None) & (m < -0.5) & ~none, low) & ~deep          # (Mapterhorn's sea is 0 m to the bit: what it has below that is land, Patagonia's dry basins)
    h = np.where((m > 0.5) & (mine > 0.5) & (own < 1), mine * (1 - own) + m * own, np.where(first, m, mine))
    if la.min() < -60: out = antarctic(z, x, y); g = south_land(lon, lat); inner = ss(-lat, 84.6, 85.0); south = lat < -60; h = np.where(south, np.where(m > 0.5, m, g), h); h = np.where(south & (inner > 0), h * (1 - inner) + south_inner(lon, np.minimum(lat, -84.41)) * inner, h); land = np.where(south, out, land); low = low & ~south
    return np.where(rims(land, low, none), -2, whole(land, h, low)).astype(np.int16) if basin else whole(land, h, low)
def beyond(lon, lat): return np.where(lat < 0, np.maximum(1, np.round(south_inner(lon, np.minimum(lat, -84.41)))), np.minimum(-1, np.round(north_sea(lon, lat))).astype(np.int32) | 1).astype(np.int16)
def cells(m, fy, fx, basin=False):                                   # rows and columns (in pixels, between their middles) of whole tiles put together
    j, i = np.floor(fy).astype(int), np.floor(fx).astype(int); v, u = (fy - j)[:, None], (fx - i)[None, :]; J, I = [np.clip(j + k, 0, m.shape[0] - 1) for k in (0, 1)], [np.clip(i + k, 0, m.shape[1] - 1) for k in (0, 1)]
    q = [(m[np.ix_(J[b], I[a])].astype(np.int32), (v if b else 1 - v) * (u if a else 1 - u)) for b in (0, 1) for a in (0, 1)]; water = [(t < 1) & ((t & 1 == 1) | (t == 0)) for t, _ in q]
    h = np.floor(sum(np.where(k, 0, t) * w for (t, w), k in zip(q, water)) + 0.5).astype(np.int32); W = sum(w * k for (_, w), k in zip(q, water)); D = sum(w * (t < 0) for t, w in q); d = np.minimum(-1, np.floor(np.where(D > 0, sum(w * np.where(t < 0, t, 0) for t, w in q) / np.maximum(D, 1e-9), -1) + 0.5)).astype(np.int32)
    return np.where(h >= 1, h, np.where((W >= 0.5) | ((h == 0) & (not basin)), d | 1, d & ~1)).astype(np.int16)
def shoal(h, cell):                                     # the finished grid, close in: of the water known as such the cell beside land has a tenth of its depth, the next two thirds (the shore lies at 0 m), else every shore by deep water has a dark rim. (Wider, 500 m, gave every island a halo.) cell: a cell's metres
    if cell > 155 or not (h >= 1).any(): return h
    f = ss(distance_transform_cdt(h < 1, 'chessboard'), 0.5, 3); return np.where((h < 0) & (h & 1 == 1), np.minimum(-1, np.floor(h * f + 0.5)).astype(np.int32) | 1, h).astype(np.int16)
# ---- To look at ----
def heights(b, z, new=True):
    n = 2 ** z; lat = b.lat(); fx = (b.lon() + 180) / 360 * n * N - 0.5; p = np.radians(np.clip(lat, -85.0511, 85.0511)); fy = np.clip((1 - np.log(np.tan(p) + 1 / np.cos(p)) / np.pi) / 2 * n * N - 0.5, 0, n * N - 1); x0, x1, y0, y1 = math.floor(fx[0]) // N, (math.floor(fx[-1]) + 1) // N, math.floor(fy[0]) // N, min(n - 1, (math.floor(fy[-1]) + 1) // N)
    J = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]; m = np.zeros(((y1 - y0 + 1) * N, (x1 - x0 + 1) * N), np.int16)
    with ThreadPoolExecutor(12) as ex: list(ex.map(lambda t: (aws(z, t[0] % n, t[1]) is None, new and true_land(z, t[0] % n, t[1]) and mapterhorn(z - 1, (t[0] % n) >> 1, t[1] >> 1) is None), J))
    for x, y in J: m[(y - y0) * N:(y - y0 + 1) * N, (x - x0) * N:(x - x0 + 1) * N] = tile(z, x, y) if new else (lambda a: np.where(a < 0, a & ~1, a))(np.floor(aws(z, x % n, y) + 0.5).astype(np.int32))
    h = cells(m, fy - y0 * N, fx - x0 * N); LO, LA = np.meshgrid(b.lon(), lat); far = np.abs(LA) > 85.0
    return shoal(np.where(far, beyond(LO, LA), h) if far.any() else h, b.d * 111195) if new else h
def draw(b, h, land):
    h = np.where(land, np.maximum(h, 1), np.minimum(h, -0.5)).astype(np.float32); s = sketch.light(h, b, land)[..., None]; c = np.where(land[..., None], np.array([.42, .44, .33], np.float32), sketch.ramp(sketch.SEA['mapcolour'], h)); return (np.clip(np.where(s < 0, c * (1 + np.maximum(s, -.85)), c + (1 - c) * np.minimum(s * .6, .6)), 0, 1) * 255 + .5).astype(np.uint8)
def zoom(v, b): c = max(0.05, math.cos(math.radians(b.north - b.h * b.d / 2))); return max(6, min(12, math.ceil(math.log2(156543 * c / (1.25 * b.d * scale * 111195 * c)))))          # (the sketch's cells are 1 / scale of the screen's)
if __name__ == '__main__':
    sketch.repo, work, views, out = [a.rstrip('/') for a in sys.argv[1:5]]; sketch.work = work; scale = float(os.environ.get('SCALE', 0.5)); V = {v[0]: v for v in json.load(open(views))}
    for d in (out, work + '/aws', work + '/tiles'): os.makedirs(d, exist_ok=True)
    mends()                                             # (once, before the threads ask for it)
    for name in sys.argv[5:]:
        b = sketch.view(V[name], scale); z = zoom(V[name], b); fine = z >= 10 or 156543 * math.cos(math.radians(b.north - b.h * b.d / 2)) / 2 ** z <= 155; line = sketch.coast(b); L = []
        for new in (False, True): h = heights(b, z, new); L.append((h > 0) | ((h < 0) & (h & 1 == 0) & line) if fine else line); L.append(draw(b, h, L[-1]))
        Image.fromarray(np.concatenate([L[1], np.zeros((b.h, 4, 3), np.uint8), L[3]], axis=1)).save(f'{out}/{name}.png'); print(name, 'zoom', z, 'the coast from the', 'heights' if fine else 'outline', 'land cells', int(L[0].sum()), '->', int(L[2].sum()), 'gone', int((L[0] & ~L[2]).sum()), 'new', int((L[2] & ~L[0]).sum()), flush=True)
