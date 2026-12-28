"""A view as the app should draw it, sketched from the files it ships (data/terrain) and Mapterhorn's fine heights: the mark for the
building, and what the rules of the ice are (`paint`).
python3 -I sketch.py <repository> <a folder for tiles and grids> <views json: [[name, lon, lat, zoom], …]> <name> <out.png> [scale 0.5] [look mapcolour|natural|atlas]
It draws the flat map at the user's map size (1,916 x 1,118) times the scale; needs node, numpy, scipy, Pillow."""
import sys, os, json, math, io, subprocess, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import uniform_filter, map_coordinates
RE = 6371008.8
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
hexc = lambda s: np.array([int(s[k:k + 2], 16) / 255 for k in (1, 3, 5)], dtype=np.float32)
SEA = {'mapcolour': [(-11000, '#071624'), (-6000, '#0c2335'), (-3000, '#14324a'), (-1000, '#1a3f5b'), (-200, '#22506f'), (0, '#2d6283')]}
NATURAL = [(0, '#3c4d3a'), (300, '#4a5a3e'), (1000, '#5e6144'), (2000, '#6f664c'), (3000, '#7d7464'), (4500, '#968f86'), (6000, '#bdbab4'), (8000, '#e4e3e0')]
SNOW, GREY, BLUE = hexc('#eceff3'), hexc('#ccd7e1'), hexc('#a2c8e6')       # src/terrain/ice.ts
def tone(bare): t = bare[..., None]; return np.where(t < 0.4, SNOW + (GREY - SNOW) * t / 0.4, GREY + (BLUE - GREY) * (t - 0.4) / 0.6)
class Box:                                             # w x h cells of d degrees, from a north-west corner
    def __init__(s, west, north, d, w, h): s.west, s.north, s.d, s.w, s.h = west, north, d, w, h
    def lon(s): return s.west + (np.arange(s.w) + 0.5) * s.d
    def lat(s): return s.north - (np.arange(s.h) + 0.5) * s.d
def view(v, scale):
    n, lon, lat, z = v; k = 0.96 * 1916 / 360 * 2 ** z * scale; w, h = int(1916 * scale), int(1118 * scale); top = min(90, lat + h / 2 / k)
    return Box(lon - w / 2 / k, top, 1 / k, w, int(min(h, (top - max(-90, lat - h / 2 / k)) * k)))
def ramp(st, e): xs = [s[0] for s in st]; cs = np.stack([hexc(s[1]) for s in st]); return np.stack([np.interp(e, xs, cs[:, q]) for q in range(3)], axis=-1).astype(np.float32)
def grid(name):                                        # one of the app's height files, as metres
    f = f'{work}/{name}.i16'; new = lambda: os.path.getmtime(f'{repo}/data/terrain/{name}.bin') > os.path.getmtime(f)
    if not os.path.exists(f) or new(): subprocess.run(['node', '--disable-warning=ExperimentalWarning', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mmt1.mts'), 'back', f'{repo}/data/terrain/{name}.bin', f], check=True)
    return np.fromfile(f, dtype='<i2')
_g = {}
def polar(b, what):                                    # README: how the pole files are laid; NaN where they do not reach
    p = 'n' if b.north - b.h * b.d / 2 > 0 else 's'; k = f'pole-{p}-{what}'; P = 2800
    if k not in _g: _g[k] = grid(k).reshape(P, P).astype(np.float32)
    LO, LA = np.meshgrid(b.lon(), b.lat()); q = np.tan(np.radians(90 - np.abs(LA)) / 2) / math.tan(math.radians(15.5))
    a = map_coordinates(_g[k], [(1 - q * np.cos(np.radians(LO))) * P / 2 - 0.5, (1 + q * np.sin(np.radians(LO))) * P / 2 - 0.5], order=1, mode='nearest')
    a[np.abs(LA) < 60] = np.nan; a[LA * (1 if p == 'n' else -1) < 0] = np.nan; return a
def far(b):                                            # the heights from afar
    if 'far' not in _g: _g['far'] = grid('earth-4096').reshape(2048, 4096).astype(np.float32)
    LO, LA = np.meshgrid(b.lon(), b.lat()); a = np.concatenate([_g['far'], _g['far'][:, :1]], axis=1)
    return map_coordinates(a, [np.clip((90 - LA) / 180 * 2048 - 0.5, 0, 2047), ((LO + 180) / 360 * 4096 - 0.5) % 4096], order=1, mode='nearest')
def tile(z, x, y):
    f = f'{work}/tiles/{z}-{x}-{y}.webp'
    if not os.path.exists(f):
        for a in range(4):
            try: d = urllib.request.urlopen(urllib.request.Request(f'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp', headers={'User-Agent': 'Mozilla/5.0'}), timeout=40).read(); break
            except urllib.error.HTTPError as e:
                if e.code in (404, 204): d = b''; break
                if a == 3: raise
        open(f, 'wb').write(d)
    d = open(f, 'rb').read()
    if not d: return None
    a = np.asarray(Image.open(io.BytesIO(d)).convert('RGB')).astype(np.float64); return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
def fine(b):                                           # Mapterhorn's heights on the view's cells, NaN beyond 85.05
    row = lambda lat: (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2
    mid = math.radians(b.north - b.h * b.d / 2); z = int(max(0, min(12, math.ceil(math.log2(360 * max(0.09, math.cos(mid)) / 512 / b.d))))); n = 2 ** z
    x0, x1 = (b.west + 180) / 360 * n, (b.west + b.w * b.d + 180) / 360 * n; y0, y1 = row(min(85.05, b.north)) * n, row(max(-85.05, b.north - b.h * b.d)) * n
    X0, Y0, X1, Y1 = math.floor(x0), math.floor(y0), math.floor(x1 - 1e-9), math.floor(y1 - 1e-9); m = np.zeros(((Y1 - Y0 + 1) * 512, (X1 - X0 + 1) * 512))
    at = [(y, x) for y in range(Y0, Y1 + 1) for x in range(X0, X1 + 1)]
    with ThreadPoolExecutor(12) as ex:
        for (y, x), t in zip(at, ex.map(lambda k: tile(z, k[1] % n, k[0]), at)):
            if t is not None: m[(y - Y0) * 512:(y - Y0 + 1) * 512, (x - X0) * 512:(x - X0 + 1) * 512] = t
    p = np.radians(np.clip(b.lat(), -85.05, 85.05)); v = ((1 - np.log(np.tan(p) + 1 / np.cos(p)) / np.pi) / 2 * n - Y0) * 512 - 0.5; u = ((b.lon() + 180) / 360 * n - X0) * 512 - 0.5
    a = map_coordinates(m, np.meshgrid(v, u, indexing='ij'), order=1, mode='nearest').astype(np.float32); a[np.abs(b.lat()) > 85.05] = np.nan; return a
def coast(b):                                          # the land by the shipped coast (land with its ice shelves)
    m = Image.new('L', (b.w, b.h), 0); d = ImageDraw.Draw(m); c = json.load(open(f'{repo}/data/natural-earth/ne-10m.json')); s, e = b.north - b.h * b.d, b.west + b.w * b.d
    for p in c['layers']['land']['items']:
        for i, r in enumerate(p):
            a = np.array(r, dtype=np.int64).reshape(-1, 2).cumsum(axis=0) * c['quantum']
            if a[:, 1].max() < s or a[:, 1].min() > b.north: continue
            for sh in (-360, 0, 360):
                if a[:, 0].max() + sh > b.west and a[:, 0].min() + sh < e: d.polygon(list(zip(((a[:, 0] + sh - b.west) / b.d).tolist(), ((b.north - a[:, 1]) / b.d).tolist())), fill=1 if i == 0 else 0)
    return np.asarray(m) > 0
def pieces(b, name, T, cut):                           # 45 x 45 degree pictures put together: `cut` takes a layer out of one
    lon = (b.lon() + 180) % 360; lat = b.lat(); out = None
    for ty in range(4):
        for tx in range(8):
            J = np.nonzero((90 - lat >= 45 * ty) & (90 - lat < 45 * ty + 45))[0]; I = np.nonzero((lon >= 45 * tx) & (lon < 45 * tx + 45))[0]; f = f'{repo}/data/terrain/mapcolour/{name}{tx}-{ty}.webp'
            if not len(I) or not len(J) or not os.path.exists(f): continue
            L = cut(np.asarray(Image.open(f).convert('RGB')).astype(np.float32) / 255); out = [np.zeros((b.h, b.w), np.float32) for _ in L] if out is None else out
            for o, a in zip(out, L): o[np.ix_(J, I)] = map_coordinates(a, np.meshgrid((90 - lat[J] - 45 * ty) / 45 * a.shape[0] - 0.5, (lon[I] - 45 * tx) / 45 * a.shape[1] - 0.5, indexing='ij'), order=1, mode='nearest')
    return out
def light(h, b, land):                                 # the shade of terrain-gl.ts, with its bold shapes and hollows
    d = math.radians(b.d); cos = np.maximum(np.cos(np.radians(b.lat())), 0.05)[:, None]
    def sl(a, r): e = np.pad(a, r, mode='edge'); return (e[r:-r, 2 * r:] - e[r:-r, :-2 * r]) / (2 * r * d), (e[2 * r:, r:-r] - e[:-2 * r, r:-r]) / (2 * r * d), (e[r:-r, 2 * r:] + e[r:-r, :-2 * r] + e[2 * r:, r:-r] + e[:-2 * r, r:-r]) / 4
    dx, dy, _ = sl(h, 1); k = max(1 / 6, math.sqrt(2 * d * RE / 20000)); bx, by, mean = sl(uniform_filter(h, 8, mode='nearest'), 8); dist = 8 * d * RE
    kB = max(1 / 6, math.sqrt(2 * dist / 20000)); hollow = (mean - h) / dist * kB; X = dx * k + bx * max(kB - k, 0); Y = dy * k + by * max(kB - k, 0)
    nx, ny = -X * 6 / (RE * cos), Y * 6 / RE; ln = np.sqrt(nx * nx + ny * ny + 1); az, al = math.radians(315), math.radians(35); L = (math.sin(az) * math.cos(al), math.cos(az) * math.cos(al), math.sin(al))
    s = (nx * L[0] + ny * L[1] + L[2]) / ln - L[2]; q = hollow * 6; s = s - 0.35 * np.where(q > 0, 1, 0.5) * q / (1 + np.abs(q)); s = np.where(land, s, 0.7 * s) * 1.4
    return np.where(s > -0.3, s, -0.3 - 0.42 * (1 - np.exp((s + 0.3) / 0.42)))
def paint(b, look, wide):
    A = far(b); LA = np.abs(b.lat())[:, None]; south = b.north - b.h * b.d < -59.9; w = ss(LA, 60, 61); P = lambda what: np.nan_to_num(polar(b, what))
    sea = np.minimum(A, 0) * (1 - w) + P('sea') * w; kept = np.maximum(A, 0) if b.north > 0 else np.maximum(A, 0) * (1 - w) + P('land') * w; hi = np.full(kept.shape, np.nan, np.float32) if wide else fine(b)
    h = np.where(np.isnan(hi) | (south & (hi <= 0)), kept, hi); land = h > 0.5
    if south: land = np.where(LA > 60, coast(b), land)
    h = np.where(land, np.maximum(h, 1), np.minimum(sea, -0.5)); sh = light(h, b, land); d = math.radians(b.d); cos = np.maximum(np.cos(np.radians(b.lat())), 0.05)[:, None]
    hs = np.where(land, h, 0); slope = np.degrees(np.arctan(np.hypot(np.gradient(hs, axis=1) / (d * RE * cos), np.gradient(hs, axis=0) / (d * RE))))
    I, B = pieces(b, 'ice-', 2048, lambda a: [a[:4096, :, 0], a[4096:, :1024, 0]]) or [np.zeros(h.shape, np.float32)] * 2
    if look == 'mapcolour':                            # the ground as src/terrain/mapcolour.ts has it, without its snow
        g = pieces(b, '', 1024, lambda a: [a[k * 1024:(k + 1) * 1024, :, q] for k in range(6) for q in range(3)]); op, wo = np.stack(g[0:3], -1), np.stack(g[3:6], -1); share, pl, sl = g[6], g[12], g[15] * 255 * 25
        rug = ss(uniform_filter(slope, 25, mode='nearest'), 1.5, 7); tl = np.minimum(np.interp(LA, [0, 30, 45, 60, 68, 72, 90], [3900, 3900, 2200, 1000, 500, 0, -200]), sl - 600); up = ss(h, tl - 110, tl + 110); q = hexc
        veg = ss(pl, .03, .5); c = op.copy(); c += (q('#6c743c') - c) * (up * ss(pl, .15, .5) * .8)[..., None]; gg = op + (q('#8b8478') - op) * veg[..., None]; thin = ss(h, tl + 150, np.maximum(tl + 500, sl - 150)); r = q('#6f6557') if south else q('#8b8478')
        c += (gg * .5 + r * .5 - c) * (.7 * thin)[..., None]; c += (wo - c) * (share * (1 - up))[..., None]; rk = np.maximum(ss(h, (tl + sl) / 2, sl - 50), ss(slope, 33, 46) * rug); dry = (1 - ss(pl, .1, .4))[..., None]
        c += ((op if south else r + (gg * .62 + r * .3 - r) * dry) - c) * rk[..., None]; old = ss(h, sl - 150, sl + 170) * (1 - .9 * ss(slope, 30, 44)) * (1 - ss(LA, 57, 60))      # the finished snow-line rule, to 57 degrees
    else: c = ramp(NATURAL, h); old = 0
    a = np.maximum(I if wide else ss(I, 0.30, 0.70) * (1 - 0.85 * ss(slope, 42, 58)), old)                                      # the mapped ice, less on walls too steep for it
    c = c + (tone(B) - c) * a[..., None]; c = np.where(land[..., None], c, ramp(SEA['mapcolour'], h)); s = sh[..., None]
    return np.clip(np.where(s < 0, c * (1 + np.maximum(s, -0.85)), c + (1 - c) * np.minimum(s * 0.6, 0.6)), 0, 1)
if __name__ == '__main__':
    repo, work = [a.rstrip('/') for a in sys.argv[1:3]]; os.makedirs(work + '/tiles', exist_ok=True); v = {v[0]: v for v in json.load(open(sys.argv[3]))}[sys.argv[4]]
    im = paint(view(v, float(sys.argv[6]) if len(sys.argv) > 6 else 0.5), sys.argv[7] if len(sys.argv) > 7 else 'mapcolour', v[3] < 3.2)
    Image.fromarray((im * 255 + .5).astype(np.uint8)).save(sys.argv[5]); print(sys.argv[5], im.shape)
