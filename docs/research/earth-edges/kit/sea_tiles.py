"""What sea_mends.py reads, into <work folder>: z7/ (every zoom-7 tile of the app's Terrain Tiles between 61 N and 61 S with sea in it, 340 MB), z8/ (their
zoom-8 tiles that hold a shore, or land where the shipped coast has sea) and mh7/ (Mapterhorn's land for those), 630 MB; and the list z8.json.
usage: python3 -I sea_tiles.py <repository> <work folder>      (2 minutes)"""
import http.client, sys, os, json, math, time, urllib.request, urllib.error
import numpy as np
from PIL import Image, ImageDraw
from concurrent.futures import ThreadPoolExecutor
repo, out = [a.rstrip('/') for a in sys.argv[1:3]]; AWS, MH = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium', 'https://tiles.mapterhorn.com'; t0 = time.time()
for d in ('z7', 'z8', 'mh7'): os.makedirs(f'{out}/{d}', exist_ok=True)
def get(job):
    url, f = job
    if os.path.exists(f): return 0
    for a in range(5):
        try: b = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=40).read(); break
        except urllib.error.HTTPError as e:
            if e.code in (404, 204): b = b''; break           # (nothing there: sea)
            if a == 4: raise
        except (OSError, http.client.HTTPException):
            if a == 4: raise
        time.sleep(1 + a)
    open(f + '.part', 'wb').write(b); os.rename(f + '.part', f); return len(b)
def fetch(jobs):
    with ThreadPoolExecutor(20) as ex: n = sum(ex.map(get, jobs))
    print(len(jobs), 'tiles', round(n / 1e6), 'MB', round(time.time() - t0), 's', flush=True)
land = lambda s: [[np.array(r, dtype=np.int64).reshape(-1, 2).cumsum(axis=0) * 1e-4 for r in p] for p in json.load(open(f'{repo}/data/natural-earth/ne-{s}.json'))['layers']['land']['items']]
row = lambda lat, n: (1 - np.log(np.tan(np.radians(lat)) + 1 / np.cos(np.radians(lat))) / np.pi) / 2 * n; lat = lambda y, n: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))
def raster(P, k, w, h, top):                            # land on cells of 1/k degree, from 180 W and <top>
    m = Image.new('L', (w, h), 0); d = ImageDraw.Draw(m)
    for p in P:
        for i, a in enumerate(p): d.polygon(list(zip(((a[:, 0] + 180) * k).tolist(), ((top - a[:, 1]) * k).tolist())), fill=0 if i else 255)
    return np.asarray(m) > 0
rough = raster(land('50m'), 10, 3600, 1800, 90); seven = [(x, y) for y in range(128) if lat(y, 128) <= 62.5 and lat(y + 1, 128) >= -62.5 for x in range(128) if not rough[int((90 - lat(y, 128)) * 10):int((90 - lat(y + 1, 128)) * 10) + 1, int(x / 128 * 3600):int((x + 1) / 128 * 3600) + 1].all()]
fetch([(f'{AWS}/7/{x}/{y}.png', f'{out}/z7/{x}-{y}.png') for x, y in seven])
P = land('10m'); hit = set(); n = 256
for p in P:                                              # the zoom-8 tiles a shore runs through
    for a in p:
        if a[:, 1].max() < -56.2 or a[:, 1].min() > 59.4: continue
        k = np.maximum(1, np.ceil(np.abs(np.diff(a, axis=0)).max(axis=1) / 0.05).astype(int)); r = np.repeat(np.arange(len(k)), k); f = (np.arange(len(r)) - np.repeat(np.cumsum(k) - k, k)) / np.repeat(k, k); q = a[r] + (a[r + 1] - a[r]) * f[:, None]
        q = q[(q[:, 1] < 59.4) & (q[:, 1] > -56.2)]; hit |= set(zip((np.floor((q[:, 0] + 180) / 360 * n).astype(int) % n).tolist(), np.floor(row(q[:, 1], n)).astype(int).tolist()))
L = raster(P, 60, 21600, 7320, 61); W, H = 21600, 7320      # and those where the tiles have land and the coast has sea
for y in range(128):
    for x in range(128):
        f = f'{out}/z7/{x}-{y}.png'
        if not os.path.exists(f): continue
        a = np.asarray(Image.open(f).convert('RGB')).astype(np.float32); a = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768; j, i = np.nonzero(a > 0.5); u, v = x * 2 + i / 128, y * 2 + j / 128
        la = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * v / n)))); ok = (la < 59.3) & (la > -56.1); u, v, la = u[ok], v[ok], la[ok]; s = ~L[np.clip(((61 - la) * 60).astype(int), 0, H - 1), np.clip((u / n * W).astype(int), 0, W - 1)]
        hit |= set(zip(np.floor(u[s]).astype(int).tolist(), np.floor(v[s]).astype(int).tolist()))
todo = sorted(hit); json.dump(todo, open(out + '/z8.json', 'w'))
fetch([(f'{AWS}/8/{x}/{y}.png', f'{out}/z8/{x}-{y}.png') for x, y in todo] + [(f'{MH}/7/{x}/{y}.webp', f'{out}/mh7/{x}-{y}.webp') for x, y in sorted({(x // 2, y // 2) for x, y in todo})])
