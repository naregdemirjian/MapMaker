"""Low land of Mapterhorn's that is none: surveys whose sea stands a metre or more too high (`SEAS` and `PLATES` in shores.py; D2002). To look at a place, and to search all squares.
usage: python3 -I false_seas.py look <repository> <a folder for tiles> <out.jpg> <columns> <lon,lat,half[,zoom]> ...
         a place both ways (`half`: half its width in degrees of longitude): left Mapterhorn's land, right the old tiles'; 1 m red, 2 m orange, 3 m yellow, 4 m light green, 5 m teal, higher
         ground brown, 0 m and less blue; black the shore the app has, white the boxes of SEAS, the lines of the grid named for reading a new box off. At zoom 10 or finer: zoom 8 says whole pairs of metres.
       python3 -I false_seas.py search <repository> <a folder for tiles> <gebco-mid.i16> <gebco-n.i16> <out.json> [w,s,e,n]
         every square of zoom 8 whose land is Mapterhorn's (all: 4,900 squares, 30 minutes, alone on the machine): land of 5 m at most where GEBCO has 4 m of water and more, outside the app's
         shore and where the old tiles have sea too. Most of what it finds is true (skerries, tidal flats): look at the largest with `look`."""
import sys, os, json, math, io, time, http.client, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import maximum_filter, label, find_objects
from rasterio.features import rasterize
import shores
MODE, repo, work = sys.argv[1:4]; rest = sys.argv[4:]; os.makedirs(work, exist_ok=True)
row = lambda la: (1 - np.arcsinh(np.tan(np.radians(la))) / np.pi) / 2; lat = lambda v: np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * v))))
def get(url, name):                                    # a tile, kept; empty where there is none (all sea)
    f = f'{work}/{name}'
    if os.path.exists(f): return open(f, 'rb').read()
    for k in range(6):
        try: b = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=40).read(); break
        except urllib.error.HTTPError as e:
            if e.code in (404, 204): b = b''; break
        except (OSError, http.client.HTTPException): pass
        time.sleep(0.5 + k)
    else: raise SystemExit(f'{url} cannot be had')
    open(f + f'.{os.getpid()}', 'wb').write(b); os.replace(f + f'.{os.getpid()}', f); return b
def dec(b, n): a = np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.float32) if b else None; return np.zeros((n, n), np.float32) if a is None else a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
def new(z, x, y): return dec(get(f'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp', f'm-{z}-{x}-{y}.webp'), 512)
def old(z, x, y): return dec(get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', f'o-{z}-{x}-{y}.png'), 256)
def land():                                            # the pieces of the app's coast, in parts of the whole map (0 to 1), and their boxes
    P = [[np.stack([(a[:, 0] + 180) / 360, row(np.clip(a[:, 1], -85, 85))], 1) for a in (np.array(r, dtype=np.int64).reshape(-1, 2).cumsum(axis=0) * 1e-4 for r in p)] for p in json.load(open(f'{repo}/data/natural-earth/ne-10m.json'))['layers']['land']['items']]
    return P, np.array([(*p[0].min(0), *p[0].max(0)) for p in P])
def within(B, a, b, c, d): return np.nonzero((B[:, 0] < c) & (B[:, 2] > a) & (B[:, 1] < d) & (B[:, 3] > b))[0]
C = [(150, 190, 225), (255, 120, 120), (255, 190, 90), (250, 240, 110), (170, 220, 120), (120, 190, 150)]; W = 440
def half(c, h, z, size, tile):                         # a source's low land round a place, by whole metres
    n = 2 ** z * size; a, b, m = int((c[0] - h) * n), int((c[1] - h) * n), int(2 * h * n) + 1; X = range(a // size, (a + m) // size + 1); Y = range(b // size, (b + m) // size + 1)
    with ThreadPoolExecutor(8) as p: t = list(p.map(lambda q: tile(z, *q), [(x, y) for y in Y for x in X]))
    H = np.concatenate([np.concatenate(t[k * len(X):(k + 1) * len(X)], 1) for k in range(len(Y))])[b - Y[0] * size:b - Y[0] * size + m, a - X[0] * size:a - X[0] * size + m]
    g = np.clip((H - 5) / 60, 0, 1)[..., None]; r = np.where((H >= 5.5)[..., None], np.array([150, 170, 120]) * (1 - g) + np.array([110, 90, 60]) * g, np.array(C[0])).astype(np.uint8); r[H <= -0.5] = (110, 150, 200)
    for q in range(1, 6): r[(H >= q - 0.5) & (H < q + 0.5)] = C[q]
    return Image.fromarray(r).resize((W, W), Image.NEAREST)
def look(out, columns, *places):
    P, B = land(); O = []
    for s in places:
        v = [float(q) for q in s.split(',')]; h = v[2] / 360; c = (v[0] + 180) / 360, float(row(v[1])); z = int(v[3]) if len(v) > 3 else min(11, max(6, int(math.log2(W / 512 / (2 * h)) + 0.99)))
        im = Image.new('RGB', (2 * W + 4, W), 'white'); k = W / (2 * h); w0, w1, s0, n0 = (c[0] - h) * 360 - 180, (c[0] + h) * 360 - 180, float(lat(c[1] + h)), float(lat(c[1] - h)); st = next(s for s in (0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1) if (w1 - w0) / s < 12)
        for i, (size, tile) in enumerate(((512, new), (256, old))):
            p = half(c, h, z + i, size, tile); d = ImageDraw.Draw(p); X = lambda u: ((u + 180) / 360 - c[0] + h) * k; Y = lambda u: (float(row(u)) - c[1] + h) * k
            for u in np.arange(math.ceil(w0 / st) * st, w1, st): d.line([(X(u), 0), (X(u), W)], fill=(120, 120, 170)); d.text((X(u) + 1, W - 12), f'{u:.2f}', fill=(40, 40, 110))
            for u in np.arange(math.ceil(s0 / st) * st, n0, st): d.line([(0, Y(u)), (W, Y(u))], fill=(120, 120, 170)); d.text((1, Y(u)), f'{u:.2f}', fill=(40, 40, 110))
            for q in within(B, c[0] - h, c[1] - h, c[0] + h, c[1] + h):
                for r in P[q]: d.line([tuple(e) for e in ((r - [c[0] - h, c[1] - h]) * k).tolist()], fill=(0, 0, 0), width=2)
            for w, s_, e, n, q in shores.SEAS:
                if w < w1 and e > w0 and s_ < n0 and n > s0: d.rectangle((X(w), Y(n), X(e), Y(s_)), outline=(255, 255, 255), width=2)
            im.paste(p, (i * (W + 4), 0))
        d = ImageDraw.Draw(im); d.rectangle((0, 0, 150, 12), fill='white'); d.text((2, 1), f'{v[0]:.2f} {v[1]:.2f} z{z}', fill='black'); O.append(im)
    n = int(columns); o = Image.new('RGB', (n * (2 * W + 10), -(-len(O) // n) * (W + 6)), 'white')
    for k, p in enumerate(O): o.paste(p, ((k % n) * (2 * W + 10), (k // n) * (W + 6)))
    o.save(out, quality=88); print(out, o.size)
M = 1024
def begin(mid, north): global A, G, Gn, ex; A = land(); G = np.memmap(mid, dtype='<i2', mode='r').reshape(29280, 86400); Gn = np.memmap(north, dtype='<i2', mode='r').reshape(-1, 86400); ex = ThreadPoolExecutor(8)
def square(t):
    x, y = t; at = (np.arange(M) + 0.5) / M; four = [(2 * x + i, 2 * y + j) for j in (0, 1) for i in (0, 1)]; put = lambda q: np.concatenate([np.concatenate(q[:2], 1), np.concatenate(q[2:], 1)])
    h = put(list(ex.map(lambda q: new(9, *q), four))); la = lat((y + at) / 256); h = shores.sunk(h, (x + at) / 256 * 360 - 180, la); c = (h > 0.5) & (h <= 5.01); km = (40075 / 256 / M * math.cos(math.radians(float(lat((y + 0.5) / 256))))) ** 2
    if c.sum() * km < 0.2: return []
    i = np.floor((x + at) / 256 * 86400).astype(int) % 86400; F, r = (Gn, np.floor((90 - la) * 240).astype(int)) if la.max() >= 61 else (G, np.floor((61 - la) * 240).astype(int)); ok = r < F.shape[0]; r = np.clip(r, 0, F.shape[0] - 1); g = np.where(ok[:, None], np.asarray(F[r.min():r.max() + 1])[r - r.min()][:, i], 0)
    if not (c := c & (g <= -4)).any(): return []
    p = [(dict(type='Polygon', coordinates=[((ring * 256 - [x, y]) * M).tolist() for ring in A[0][q]]), 1) for q in within(A[1], x / 256, y / 256, (x + 1) / 256, (y + 1) / 256)]          # (each piece with its holes: an island may lie in another's)
    c &= ~maximum_filter(rasterize(p, out_shape=(M, M), dtype='uint8') if p else np.zeros((M, M), np.uint8), 7).astype(bool)
    if c.sum() * km >= 0.2 and float(lat((y + 1) / 256)) < 60.5: c &= np.kron(put(list(ex.map(lambda q: old(9, *q), four))), np.ones((2, 2), np.float32)) < 0.5
    if c.sum() * km < 0.2: return []
    L, _ = label(maximum_filter(c, 5), np.ones((3, 3))); s = np.bincount(L.ravel(), weights=c.ravel()) * km; s[0] = 0; n = int(s.argmax()); j, i = find_objects(L)[n - 1]; v = h[c & (L == n)]
    return [f'{x}/{y}', round(float(s[n]), 1), round(float(c.sum() * km), 1), round((x + (i.start + i.stop) / 2 / M) / 256 * 360 - 180, 3), round(float(lat((y + (j.start + j.stop) / 2 / M) / 256)), 3), round(float(np.median(v)), 1), round(float((np.abs(v - np.round(v)) < 0.02).mean()), 2)]
def search(mid, north, out, box='-180,-60,180,83.5'):
    import compose_tiles as ct; ct.sketch.repo, ct.sketch.work = repo, work; w, s, e, n = map(float, box.split(',')); P, B = land(); Q = set()
    for p in P:
        for r in p: Q |= {(int(a) % 256, int(b)) for a, b in np.floor(r * 256)}
    Q = sorted(q for q in Q if ct.true_land(8, *q) and (q[0] + 1) / 256 * 360 - 180 > w and q[0] / 256 * 360 - 180 < e and lat(q[1] / 256) > s and lat((q[1] + 1) / 256) < n); print(len(Q), 'squares', flush=True)
    with Pool(4, begin, (mid, north)) as p: R = sorted((r for r in p.imap_unordered(square, Q, chunksize=4) if r), key=lambda r: -r[1])
    json.dump(R, open(out, 'w')); print('the square, km2 of its largest patch, of all, where that lies, its middle height, the share of it at whole metres')
    for r in R[:120]: print(*r)
if __name__ == '__main__': {'look': look, 'search': search}[MODE](*rest)
