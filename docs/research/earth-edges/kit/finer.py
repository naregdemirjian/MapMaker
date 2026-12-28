"""Where the older heights have false land in their finer zooms only (D2002): the Gulf of Saint Lawrence is level land 1 to 4 m high from zoom 9 on, right at zoom 8, the one that sea_mends.py looks
through; Puget Sound, the coast south of Monterey. Zoom 11, square by square of zoom 8, against two witnesses, the coast's file and Mapterhorn (its zoom 8, cells of zoom 9). Four areas in km2, each of
patches some half a kilometre and more wide, the sum and the largest patch:
  false  land in the older heights alone        lost  land in the older heights and the coast's file, water in Mapterhorn
  won    land in Mapterhorn and the coast's file, water in the older heights        new  land in Mapterhorn alone
First the squares with a shore in them (<work folder>/z8.json); then the open sea's: those beside a square with false land, and on from there while there is any.
usage: python3 -I finer.py <repository> <work folder> [squares .json: only these]        Writes <work folder>/finer.json, which sea_mends.py reads."""
import sys, io, json, math, time, numpy as np, urllib.request, urllib.error
from multiprocessing import Pool
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw
from scipy.ndimage import binary_opening, label
repo, work = [a.rstrip('/') for a in sys.argv[1:3]]; t0 = time.time(); Z = 11; K = 8; WIDE = np.ones((7, 7), dtype=bool)
row = lambda la: (1 - np.arcsinh(np.tan(np.radians(la))) / np.pi) / 2; lat = lambda y: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / 256))))
def init():
    global P, B, ex
    P = [[np.array(r, dtype=np.int64).reshape(-1, 2).cumsum(axis=0) * 1e-4 for r in p] for p in json.load(open(repo + '/data/natural-earth/ne-10m.json'))['layers']['land']['items']]
    P = [[np.stack([(r[:, 0] + 180) / 360 * 256, row(np.clip(r[:, 1], -85, 85)) * 256], 1) for r in p] for p in P if p[0][:, 1].max() > -61]
    B = np.array([[*p[0].min(axis=0), *p[0].max(axis=0)] for p in P]); ex = ThreadPoolExecutor(16)
def get(u):                                            # the file; empty, if there is none; None, if no answer came
    for k in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=30).read()
        except urllib.error.HTTPError as e:
            if e.code == 404 or (e.code == 403 and 'amazonaws' in u): return b''
        except Exception: pass
        time.sleep(0.5 * (k + 1))
def dec(b): a = np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.float32); return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
def one(t):
    x, y = t; n = 256 * K; b = get(f'https://tiles.mapterhorn.com/8/{x}/{y}.webp'); subs = [(i, j) for j in range(K) for i in range(K)]
    T = list(ex.map(lambda s: get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x * K + s[0]}/{y * K + s[1]}.png'), subs))
    if b is None or None in T: return [x, y, None]
    old = np.zeros((n, n), dtype=bool)
    for (i, j), q in zip(subs, T):
        if q: old[j * 256:j * 256 + 256, i * 256:i * 256 + 256] = dec(q) > 0.5
    new = np.repeat(np.repeat(dec(b) > 0.5, K // 2, axis=0), K // 2, axis=1) if b else np.zeros((n, n), dtype=bool); im = Image.new('L', (n, n), 0); d = ImageDraw.Draw(im)
    for i in np.nonzero((B[:, 0] < x + 1) & (B[:, 2] > x) & (B[:, 1] < y + 1) & (B[:, 3] > y))[0]:
        for q, r in enumerate(P[i]): d.polygon([(u, v) for u, v in ((r - [x, y]) * n).tolist()], fill=0 if q else 255)
    c = np.asarray(im) > 0; km2 = (40075 / 2 ** Z / 256 * math.cos(math.radians(lat(y + 0.5)))) ** 2; out = [x, y]
    for m in (old & ~new & ~c, old & ~new & c, new & ~old & c, new & ~old & ~c):
        L, k = label(binary_opening(m, WIDE)) if m.sum() * km2 >= 0.2 else (None, 0); s = np.bincount(L.ravel())[1:] * km2 if k else np.zeros(1); out += [round(float(s.sum()), 2), round(float(s.max()), 2)]
    return out
if __name__ == '__main__':
    shore = [tuple(t) for t in json.load(open(work + '/z8.json'))]; fit = lambda t: 0 < t[0] < 255 and 59.2 >= lat(t[1]) and lat(t[1]) >= -60; todo = sorted(filter(fit, map(tuple, json.load(open(sys.argv[3])) if len(sys.argv) > 3 else shore))); R, seen = [], set(shore)
    with Pool(4, init) as pool:
        while todo:
            print(len(todo), 'squares', round(time.time() - t0), 's', flush=True); q = []
            for r in pool.imap_unordered(one, todo, chunksize=2):
                q.append(r)
                if len(q) % 100 == 0: print(' ', len(q), round(time.time() - t0), 's', flush=True)
            R += q; seen |= set(todo); todo = sorted(filter(fit, {(r[0] + a, r[1] + b) for r in q if r[2] and r[2] >= 1 for a in (-1, 0, 1) for b in (-1, 0, 1)} - seen))
    lost = [r[:2] for r in R if r[2] is None]; R = sorted(r for r in R if r[2] is not None); json.dump(R, open(work + '/finer.json', 'w')); print('done', len(R), 'squares; without an answer', lost, round(time.time() - t0), 's')
