# What a coarse cell of the Earth's high mountains hides (Map Studio, D4021): a measure for a planet's snow in the
# satellite colours. The rule built from it was not kept (not-kept-hidden-walls.patch, beside this file): by this
# measure a planet's ground under its snow hides next to nothing. A planet's land in detail has cells of 5 km; the Earth's rule
# for snow acts on cells of about 100 m, where walls are steep. Here the Earth's public heights (Terrarium tiles, zoom
# 10: about 120 m) over twelve high regions, rugged and smooth, are thinned to cells of C metres (block means), and
# for the ground above each region's snow line is measured, by C and by how rugged the land is around a cell (R: the
# mean slope, degrees, of the coarse cells in blocks of four, read smoothly between the blocks, as the app reads it):
#   the hidden slope: the spread of the fine slopes about the cell's own (rise over run, each way);
#   the share of the fine ground that sheds its snow and the share that is rock wall, by the Earth's rule, measured and
#     as a normal spread of that size about the cell's own slope gives them back (the app's model);
#   the spread of the fine heights about the cell's plane, as a share of hidden slope x cell.
#   python3 -I snow_hidden.py <scratch folder>       (fetches 2,100 tiles the first time, 200 MB; three minutes)
# It ends with the two tables as the rule in the patch has them.
import sys, os, math, io, urllib.request
import numpy as np
from PIL import Image
OUT, Z = sys.argv[1], 10
# name: west, east, south, north, the snow line (m) the ground is counted above
REGIONS = {
  'everest': (86.2, 87.6, 27.5, 28.5, 5600), 'tianshan': (79.0, 81.0, 41.7, 42.7, 4000), 'alps': (7.2, 8.6, 45.7, 46.6, 2900), 'karakoram': (75.5, 77.0, 35.3, 36.3, 5200),
  'blanca': (-78.0, -77.0, -9.7, -8.7, 5000), 'alaska': (-152.0, -150.0, 62.6, 63.4, 1800), 'tibet': (85.0, 86.5, 33.5, 34.5, 5300), 'altiplano': (-68.5, -67.0, -19.5, -18.5, 4800),
  'tibet2': (87.0, 90.0, 33.0, 35.0, 5200), 'puna': (-68.5, -66.5, -25.0, -23.5, 4600), 'pamir': (73.0, 75.0, 37.5, 39.0, 4300), 'kunlun': (80.0, 82.5, 35.0, 36.6, 5300),
}
def tx(lon): return int((lon + 180) / 360 * 2 ** Z)
def ty(lat): return int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * 2 ** Z)
def heights(name):
    w, e, s, n, _ = REGIONS[name]; path = os.path.join(OUT, f'{name}-{Z}.npy'); px = 156543.03392 * math.cos(math.radians((s + n) / 2)) / 2 ** Z
    if os.path.exists(path): return np.load(path), px
    x0, x1, y0, y1 = tx(w), tx(e), ty(n), ty(s)
    g = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            for k in range(4):
                try: b = urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png', timeout=60).read(); break
                except Exception:
                    if k == 3: raise
            a = np.asarray(Image.open(io.BytesIO(b)).convert('RGB'), np.float32)
            g[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    np.save(path, g)
    return g, px
def ss(x, lo, hi):
    t = np.clip((x - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)
def slopes(g, m): return (np.roll(g, -1, 1) - np.roll(g, 1, 1)) / (2 * m), (np.roll(g, 1, 0) - np.roll(g, -1, 0)) / (2 * m)
def block(a, b):
    h, w = (a.shape[0] // b) * b, (a.shape[1] // b) * b
    return a[:h, :w].reshape(h // b, b, w // b, b).mean((1, 3))
def smooth_blocks(a, b):
    m = block(a, b); H, W = a.shape
    y = np.clip((np.arange(H) + 0.5) / b - 0.5, 0, m.shape[0] - 1); x = np.clip((np.arange(W) + 0.5) / b - 0.5, 0, m.shape[1] - 1)
    y0 = np.clip(np.floor(y).astype(int), 0, max(0, m.shape[0] - 2)); x0 = np.clip(np.floor(x).astype(int), 0, max(0, m.shape[1] - 2))
    y1 = np.minimum(m.shape[0] - 1, y0 + 1); x1 = np.minimum(m.shape[1] - 1, x0 + 1); fy = (y - y0)[:, None]; fx = (x - x0)[None, :]
    return (m[y0][:, x0] * (1 - fx) + m[y0][:, x1] * fx) * (1 - fy) + (m[y1][:, x0] * (1 - fx) + m[y1][:, x1] * fx) * fy
rng = np.random.default_rng(1); GX, GY = rng.standard_normal(4000), rng.standard_normal(4000)
def model(own, sh):
    t = np.degrees(np.arctan(np.hypot(own + sh * GX, sh * GY)))
    return (0.9 * ss(t, 30, 44)).mean(), ss(t, 33, 46).mean()
os.makedirs(OUT, exist_ok=True)
BINS = [0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 13, 16, 20, 25, 30, 90]
CS = [300, 600, 1250, 2500, 5000, 10000]
rows = {}
for name in REGIONS:
    g, px = heights(name); line = REGIONS[name][4]
    b0 = max(1, round(120 / px)); g = block(g, b0); px *= b0
    sx, sy = slopes(g, px); sf = np.degrees(np.arctan(np.hypot(sx, sy)))
    shed, rock = 0.9 * ss(sf, 30, 44), ss(sf, 33, 46)
    print(f'{name}: cells of {px:.0f} m; above {line} m the mean slope is {sf[g > line].mean():.1f} degrees, {100 * shed[g > line].mean():.0f} % sheds its snow', flush=True)
    for C in CS:
        b = max(2, round(C / px))
        gc = block(g, b); cx, cy = slopes(gc, px * b); tc = np.hypot(cx, cy); R = smooth_blocks(np.degrees(np.arctan(tc)), 4)
        h, w = gc.shape
        rx = sx[:h * b, :w * b] - np.repeat(np.repeat(cx, b, 0), b, 1); ry = sy[:h * b, :w * b] - np.repeat(np.repeat(cy, b, 0), b, 1)
        hid = block(rx * rx + ry * ry, b) / 2
        sd2 = np.maximum(0, block(g * g, b) - gc * gc - (tc * px * b) ** 2 / 12)
        ok = np.zeros_like(gc, bool); ok[2:-2, 2:-2] = gc[2:-2, 2:-2] > line
        for i in range(len(BINS) - 1):
            m = ok & (R >= BINS[i]) & (R < BINS[i + 1])
            r = rows.setdefault((C, i), np.zeros(7))
            r += [m.sum(), block(shed, b)[m].sum(), block(rock, b)[m].sum(), sd2[m].sum(), hid[m].sum(), tc[m].sum(), R[m].sum()]
print('cell m | rugged around: cells; hidden slope; sheds its snow measured, by the model; rock wall measured, by the model; heights\' spread m, over (hidden x cell)')
NODES = [0, 1, 2, 3, 4, 5, 6, 8, 10, 13, 16, 20, 25]
table, spread = [], []
for C in CS:
    pts, ratio, cells = [(0.0, 0.0)], 0.0, 0
    for i in range(len(BINS) - 1):
        r = rows.get((C, i))
        if r is None or r[0] < 40: continue
        n = r[0]; sh = math.sqrt(r[4] / n); ms, mw = model(r[5] / n, sh); sd = math.sqrt(r[3] / n)
        print(f'{C:5d} | {r[6]/n:5.1f}: {int(n):6d}; {sh:.3f}; {r[1]/n:.3f} {ms:.3f}; {r[2]/n:.3f} {mw:.3f}; {sd:4.0f} {sd/(sh*C):.2f}')
        # (never less hidden where the land is more rugged: the few cells of the most rugged bins scatter)
        pts.append((r[6] / n, max(sh, pts[-1][1]))); ratio += n * sd / (sh * C); cells += n
    table.append([round(float(np.interp(x, [p[0] for p in pts], [p[1] for p in pts])), 3) for x in NODES]); spread.append(round(float(ratio / cells), 2))
print('const HIDDEN_CELL =', CS, ', HIDDEN_R =', NODES, ';')
print('const HIDDEN = [\n' + ',\n'.join('  ' + str(t) for t in table) + ',\n];')
print('const SPREAD =', spread, ';')
