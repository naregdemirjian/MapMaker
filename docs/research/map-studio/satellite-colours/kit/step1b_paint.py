# Step 1, round two (D4002): a view of the terrain map with the land coloured, made outside the app as step1_paint.py
# does, with what round one lacked: a colour of its own for each kind of land (the land cover's kinds give the hue,
# the plants' density how much of it), far less smoothing (the data's own fineness kept), the bare ground's real
# variety of tone, snow only near the data's lasting ice, wet ground and river banks filled in from the land around.
#   python3 -I step1b_paint.py <scratch folder> step1-views.json <view> <out folder> [palettes, e.g. DE] [flat]
# (run from the repository's folder, after step1_layer1.py; it keeps a view's fields in <scratch>/cache2)
import sys, os, json, math
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

W = sys.argv[1].rstrip('/'); VIEWS = json.load(open(sys.argv[2])); view = sys.argv[3]; OUT = sys.argv[4].rstrip('/')
PALS = sys.argv[5] if len(sys.argv) > 5 else 'DE'; FLAT = len(sys.argv) > 6
REPO = os.environ.get('REPO', os.getcwd()).rstrip('/') + '/'; TILES = REPO + '.tmp/now-projects/.terrain-tiles/'
name, lon0, lat0, zoom = [v for v in VIEWS if v[0] == view][0]
VW, VH = 1916, 1118
k = 0.96 * VW / 360 * 2 ** zoom                                  # the view's pixels to a degree
lon = lon0 + (np.arange(VW) + 0.5 - VW / 2) / k
lat = lat0 - (np.arange(VH) + 0.5 - VH / 2) / k
LON, LAT = np.meshgrid(lon, np.clip(lat, -89.99, 89.99))
os.makedirs(OUT, exist_ok=True)
T = np.asarray(Image.open(f'{W}/now/terrain-{view}.png').convert('RGB'), dtype=np.float32) / 255

ss = lambda a, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((a - lo) / (hi - lo), 0, 1))
mix = lambda a, b, t: a + (b - a) * (t[..., None] if np.ndim(t) == 2 and (np.shape(a)[-1:] == (3,) or np.shape(b)[-1:] == (3,)) else t)
hex3 = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)], dtype=np.float32)
lum = lambda a: 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
def rgb2lab(a):
    a = np.where(a > 0.04045, ((a + 0.055) / 1.055) ** 2.4, a / 12.92)
    M = np.array([[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.0721750], [0.0193339, 0.1191920, 0.9503041]], dtype=np.float32)
    xyz = a @ M.T / np.array([0.95047, 1.0, 1.08883], dtype=np.float32)
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], axis=-1)
def lab2rgb(l):
    fy = (l[..., 0] + 16) / 116; fx = fy + l[..., 1] / 500; fz = fy - l[..., 2] / 200
    f = np.stack([fx, fy, fz], axis=-1)
    xyz = np.where(f > 0.206893, f ** 3, (f - 16 / 116) / 7.787) * np.array([0.95047, 1.0, 1.08883], dtype=np.float32)
    M = np.array([[3.2404542, -1.5371385, -0.4985314], [-0.9692660, 1.8760108, 0.0415560], [0.0556434, -0.2040259, 1.0572252]], dtype=np.float32)
    a = np.clip(xyz @ M.T, 0, 1)
    return np.where(a > 0.0031308, 1.055 * a ** (1 / 2.4) - 0.055, 12.92 * a)

# ---- heights at every pixel: the bundled grid (10 km), and the tiles the app downloaded for the view where they cover it
g = np.fromfile(f'{W}/work/earth-4096.i16', dtype='<i2').reshape(2048, 4096).astype(np.float32)
h = map_coordinates(g, [np.clip((90 - LAT) / 180 * 2048 - 0.5, 0, 2047), ((LON + 180) / 360 * 4096 - 0.5) % 4096], order=1, mode='grid-wrap')
h10 = h.copy(); fine = False
def tiles_at(tz):
    n = 2 ** tz * 256
    X = (lon + 180) / 360 * n; la = np.radians(np.clip(lat, -85, 85)); Y = (1 - np.log(np.tan(la) + 1 / np.cos(la)) / math.pi) / 2 * n
    tx0, tx1, ty0, ty1 = int(X.min() // 256) - 1, int(X.max() // 256) + 1, int(Y.min() // 256) - 1, int(Y.max() // 256) + 1
    if (tx1 - tx0) * (ty1 - ty0) > 4000: return None
    have = [(tx, ty) for tx in range(tx0, tx1 + 1) for ty in range(ty0, ty1 + 1) if os.path.exists(f'{TILES}{tz}/{tx}/{ty}.png')]
    if len(have) < 0.5 * (tx1 - tx0 - 1) * (ty1 - ty0 - 1): return None
    mos = np.full(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.nan, dtype=np.float32)
    for tx, ty in have:
        a = np.asarray(Image.open(f'{TILES}{tz}/{tx}/{ty}.png').convert('RGB'), dtype=np.float32)
        mos[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    MX, MY = np.meshgrid(X - tx0 * 256 - 0.5, Y - ty0 * 256 - 0.5)
    return map_coordinates(mos, [MY, MX], order=1, mode='nearest')
if zoom >= 3:
    for tz in (11, 10, 9, 8, 7, 6):
        hf = tiles_at(tz)
        if hf is not None and np.isnan(hf).mean() < 0.03:
            h = np.where(np.isnan(hf), h, hf); fine = True; print('heights from tiles of zoom', tz, 'without:', round(float(np.isnan(hf).mean()), 4)); break

# ---- layer 1 on the view's pixels: smoothed, the water filled in from the land around it
def crop(a, geo, margin):
    w0, n0, ppd = geo
    c0 = int(math.floor((lon.min() - margin - w0) * ppd)); c1 = int(math.ceil((lon.max() + margin - w0) * ppd))
    r0 = max(0, int(math.floor((n0 - lat.max() - margin) * ppd))); r1 = min(a.shape[0], int(math.ceil((n0 - lat.min() + margin) * ppd)))
    full = round(360 * ppd)
    if a.shape[1] == full: sub = np.take(a[r0:r1], np.arange(c0, c1) % full, axis=1)
    else: c0 = max(0, c0); c1 = min(a.shape[1], c1); sub = a[r0:r1, c0:c1]
    return np.asarray(sub, dtype=np.float32), (w0 + c0 / ppd, n0 - r0 / ppd, ppd)
def reduce(a, n):
    if n == 1: return a
    hh, ww = a.shape[0] // n * n, a.shape[1] // n * n
    return a[:hh, :ww].reshape(hh // n, n, ww // n, n, *a.shape[2:]).mean(axis=(1, 3))
def blur(x, s):   # a wide blur is made on a smaller copy (fast), and enlarged again
    n = int(s / 3)
    if n < 2: return gaussian_filter(x, s)
    hh, ww = -(-x.shape[0] // n) * n, -(-x.shape[1] // n) * n
    small = gaussian_filter(reduce(np.pad(x, ((0, hh - x.shape[0]), (0, ww - x.shape[1])), mode='edge'), n), s / n)
    rr, cc = np.meshgrid((np.arange(x.shape[0]) + 0.5) / n - 0.5, (np.arange(x.shape[1]) + 0.5) / n - 0.5, indexing='ij')
    return map_coordinates(small, [rr, cc], order=1, mode='nearest')
def to_view(a, w, geo, sigma_px):
    """a: a field (or colours) on a grid; w: how much each cell counts; smoothed by sigma_px of the view's pixels."""
    n = max(1, int(geo[2] / (k * 1.3))); a = reduce(a * (w[..., None] if a.ndim == 3 else w), n); w = reduce(w, n); ppd = geo[2] / n
    s = max(0.6, sigma_px * ppd / k)
    gf = lambda x, s: np.stack([blur(x[..., c], s) for c in range(x.shape[2])], axis=-1) if x.ndim == 3 else blur(x, s)
    num, den = gf(a, s), blur(w, s); numw, denw = gf(a, s * 7), blur(w, s * 7)
    numw2, denw2 = gf(a, s * 40), blur(w, s * 40)
    e = lambda d: d[..., None] if a.ndim == 3 else d
    wide = np.where(e(denw) > 0.02, numw / e(np.maximum(denw, 1e-6)), numw2 / e(np.maximum(denw2, 1e-6)))
    t = np.clip(den / 0.3, 0, 1); out = (num / e(np.maximum(den, 1e-6))) * e(t) + wide * e(1 - t)
    rows = (geo[1] - LAT) * ppd - 0.5; cols = (LON - geo[0]) * ppd - 0.5
    if out.ndim == 3: return np.stack([map_coordinates(out[..., c], [rows, cols], order=1, mode='nearest') for c in range(3)], axis=-1)
    return map_coordinates(out, [rows, cols], order=1, mode='nearest')


# ---- layer 1 on the view's pixels: little smoothing, water and wet ground filled in from the land around
GROUPS = dict(rain=[2], conif=[1, 3], mixed=[4, 5], woodsav=[8], sav=[9], shrub=[6, 7], grass=[10], wet=[11], crop=[12], mosaic=[14], town=[13], barren=[16])
CACHE = f'{W}/cache2/{view}.npz'
src = None if zoom < 7 else np.load(f'{W}/l1/{view}.npz')
if os.path.exists(CACHE):
    z = np.load(CACHE); F = {key: z['F_' + key] for key in GROUPS}; plants, ice, icewide, bare = z['plants'], z['ice'], z['icewide'], z['bare']
else:
    world = np.load(f'{W}/l1/world.npz'); s1 = world if zoom < 3 else np.load(f'{W}/l1/{view}.npz')
    geo = tuple(s1['geo']); M = 2.0 / min(1, 2 ** (zoom - 3)) if zoom < 6 else 0.6
    kind, kgeo = (world['kind5'], tuple(world['geo5'])) if zoom < 3 else (s1['kind7'], tuple(s1['geo7'])) if zoom >= 7 else (s1['kind'], geo)
    if zoom < 1: kind, kgeo = kind[::2, ::2], (kgeo[0], kgeo[1], kgeo[2] / 2)          # the whole world at once: every second cell, to spare memory
    kc, kg = crop(kind, kgeo, M); water = (kc >= 17).astype(np.float32); landw = 1 - water + 1e-4
    SK = max(0.9, 0.55 * k / kg[2])                                                      # the smoothing, in the view's pixels: half a cell of the data
    F = {key: to_view(np.isin(kc, codes).astype(np.float32), landw, kg, SK) for key, codes in GROUPS.items()}
    one = np.ones_like(water); isice = (kc == 15).astype(np.float32)
    ice = to_view(isice, one, kg, max(0.8, SK * 0.7)); icewide = to_view(isice, one, kg, 12 / 111 * k)      # lasting ice, and how much of it lies within 12 km
    pl_raw, pg = crop(s1['plants'], geo, M)
    bad = gaussian_filter(np.maximum(water, (kc == 11).astype(np.float32)), 1.2 * kg[2] / pg[2] + 0.5)   # water, wet ground and their banks read as few plants: not counted
    rr, cc = np.meshgrid((kg[1] - (pg[1] - (np.arange(pl_raw.shape[0]) + 0.5) / pg[2])) * kg[2] - 0.5, ((pg[0] + (np.arange(pl_raw.shape[1]) + 0.5) / pg[2]) - kg[0]) * kg[2] - 0.5, indexing='ij')
    badp = map_coordinates(bad, [rr, cc], order=1, mode='nearest')
    ok = (~np.isnan(pl_raw)).astype(np.float32) * (1 - ss(badp, 0.08, 0.3)) + 1e-5; pl_raw = np.nan_to_num(pl_raw)
    SP = max(0.8, 0.6 * k / pg[2])
    plants = to_view(pl_raw, ok, pg, SP); plants_wide = to_view(pl_raw, ok, pg, SP * 3)
    plants = mix(plants, plants_wide, ss(F['crop'] + F['town'], 0.2, 0.7))                 # farmland calmed: no speckle of fields
    bm = np.load(f'{W}/l1/bare.npy', mmap_mode='r'); b, bgeo = crop(bm[::4, ::4], (-180.0, 90.0, 15.0), M) if zoom < 1 else crop(bm, (-180.0, 90.0, 60.0), M); b = b / 255
    exg = (2 * b[..., 1] - b[..., 0] - b[..., 2]) / np.maximum(b.sum(axis=2), 0.05); Lb = lum(b)
    bwater = (b[..., 2] > b[..., 0] * 1.12) & (b[..., 2] > b[..., 1] * 0.9) & (Lb < 0.4)
    wb = (~bwater) * ss(Lb, 0.1, 0.22) * (1 - ss(exg, 0.0, 0.07)) * (1 - ss(b.min(axis=2), 0.72, 0.85)) + 1e-4
    bare = to_view(b, wb.astype(np.float32), bgeo, max(0.8, 0.7 * k / 60))                # the bare ground's own tone, as fine as Blue Marble has it
    os.makedirs(f'{W}/cache2', exist_ok=True); np.savez(CACHE, plants=plants, ice=ice, icewide=icewide, bare=bare, **{'F_' + key: v for key, v in F.items()})

# warmth: a year's mean temperature from latitude and height (rough: no climate data is used)
temp = 27 - 0.0082 * LAT ** 2 - 6.5 * np.maximum(gaussian_filter(h, 2), 0) / 1000

# ---- layer 3: the fine heights lay the colours out
zone = None
if zoom >= 4.4 and fine:
    dx = 111320 * math.cos(math.radians(lat0)) / k; dy = 111320 / k
    hs = gaussian_filter(h, 1.5); gy, gx = np.gradient(hs); gx /= dx; gy /= -dy
    slope = np.degrees(np.arctan(np.hypot(gx, gy)))
    sun = np.clip((-gy if lat0 > 0 else gy) / np.maximum(np.hypot(gx, gy), 1e-4), -1, 1) * np.clip(slope / 15, 0, 1)
    a = abs(lat0)
    tl = float(np.interp(a, [0, 20, 30, 40, 46, 60, 68, 72], [3600, 3900, 3900, 3000, 2150, 900, 350, 0]))
    sl_lat = float(np.interp(a, [0, 20, 30, 40, 46, 60, 70, 80], [4800, 5400, 5300, 3900, 2950, 1600, 1100, 300])); sl = sl_lat + 250; how = []
    if zoom >= 7:
        k7 = src['kind7']; g7 = tuple(src['geo7'])
        kv = k7[np.clip(np.round((g7[1] - LAT) * g7[2] - 0.5).astype(int), 0, k7.shape[0] - 1), np.clip(np.round((LON - g7[0]) * g7[2] - 0.5).astype(int), 0, k7.shape[1] - 1)]
        isf = (kv <= 5) | (kv == 8); isi = kv == 15
        if isf.sum() > 20000 and ((kv != 17) & ~isf & (h > np.percentile(h[isf], 97))).sum() > 20000: tl = float(np.percentile(h[isf], 97)); how.append('tree line from the land cover')
        if isi.sum() > 5000: sl = float(max(np.percentile(h[isi], 30), sl_lat - 200)); how.append('snow line from the land cover, never far below the latitude\'s')
    print(f'tree line {tl:.0f} m, snow line {sl:.0f} m (by latitude {sl_lat:.0f})', how)
    relief = ss(gaussian_filter(slope, 25), 1.5, 7)
    woodsfactor = (1 + relief * (0.9 * ss(slope, 3, 14) - 0.45))                          # woods keep to the slopes, valley floors open
    above = ss(h, tl - 110 + 120 * sun, tl + 110 + 120 * sun)
    for key in ('rain', 'conif', 'mixed', 'woodsav'): F[key] = np.clip(F[key] * woodsfactor, 0, 1) * (1 - above)
    thin = ss(h, tl + 150, max(tl + 500, sl - 150))
    rock = np.maximum(ss(h, (tl + sl) / 2, sl - 50), ss(slope, 33, 46) * relief)
    near = ss(icewide, 0.03, 0.15)                                                        # snow by height only where the data has lasting ice nearby: rather too little than too much
    snow = np.maximum(ss(h, sl - 150 + 160 * sun, sl + 170 + 160 * sun) * (1 - 0.7 * ss(slope, 40, 55)) * near, ss(ice, 0.35, 0.7) * ss(h, sl - 900, sl - 600))
    zone = dict(above=above, thin=thin, rock=rock, snow=snow)

# ---- the palettes: a colour for each kind of land; the plants' density says how much of it
PALETTES = {
 'D': dict(name='Clear', rain='#1d4a22', mixed='#3a5f2c', conif='#27473a', woodsav='#4d6330', sav='#787638', shrub='#857852', grass='#8a8550', lushgrass='#5f7a3a',
           wet='#48603a', crop='#64753a', tundra='#716f58', rock='#8b8478', snow='#eceff3', meadow='#6c743c', sand=(40, 67), chroma=0.9, sat=1.0),
 'E': dict(name='Rich', rain='#134a1c', mixed='#33642a', conif='#1f463a', woodsav='#48662a', sav='#7d7a30', shrub='#8c7848', grass='#928a44', lushgrass='#587f33',
           wet='#40623a', crop='#627c33', tundra='#73705a', rock='#8f857a', snow='#eef2f6', meadow='#6c7a36', sand=(40, 68), chroma=1.1, sat=1.05),
}
def colour(p):
    c = {key: hex3(v) for key, v in p.items() if isinstance(v, str) and v.startswith('#')}
    dn = np.clip((plants - 0.12) / 0.62, 0, 1); cold = 1 - ss(temp, -7, 3)
    lab = rgb2lab(np.clip(bare, 0, 1)); lo, hi = p['sand']                                # bare ground: its own tone, its variety kept, inside the band of lightness
    Lb = lo + (hi - lo) * np.clip((lab[..., 0] - 30) / (86 - 30), 0, 1); ch = p['chroma'] * (1 - 0.3 * cold) * (1 - 0.2 * ss(np.hypot(lab[..., 1], lab[..., 2]), 28, 46))
    ground = lab2rgb(np.stack([Lb, lab[..., 1] * ch, lab[..., 2] * ch], axis=-1))
    # the open land's colour: steppe from straw to green by density, savanna olive-gold, scrub, farmland, wet ground; tundra where it is cold
    steppe = mix(c['grass'], c['lushgrass'], ss(dn, 0.35, 0.8))
    wsum = sum(F[key] for key in ('sav', 'shrub', 'grass', 'wet', 'crop', 'mosaic', 'woodsav')) + 1e-3
    low = (F['sav'][..., None] * mix(c['sav'], c['woodsav'], ss(dn, 0.6, 0.95) * 0.6) + F['shrub'][..., None] * c['shrub'] + F['grass'][..., None] * steppe + F['wet'][..., None] * c['wet']
           + F['crop'][..., None] * mix(c['grass'], c['crop'], ss(dn, 0.3, 0.7)) + F['mosaic'][..., None] * mix(c['crop'], c['mixed'], 0.35) + F['woodsav'][..., None] * c['woodsav']) / wsum[..., None]
    low = mix(steppe, low, np.clip(wsum / 0.5, 0, 1)); low = mix(low, c['tundra'], cold * 0.9)
    col = mix(ground, low, ss(dn, 0.03, 0.5))
    if zone is not None:
        col = mix(col, c['meadow'], zone['above'] * ss(dn, 0.15, 0.5) * 0.8); col = mix(col, ground * 0.5 + c['rock'] * 0.5, zone['thin'] * 0.7)
    woods = F['rain'] + F['mixed'] + F['conif'] + 1e-3
    wc = (F['rain'][..., None] * c['rain'] + F['mixed'][..., None] * mix(c['mixed'], c['rain'], ss(temp, 19, 25) * 0.6) + F['conif'][..., None] * mix(c['conif'], c['mixed'], ss(temp, 8, 16) * 0.5)) / woods[..., None]
    col = mix(col, wc, np.clip(woods, 0, 1) ** 0.8 * ss(dn, 0.2, 0.5) * 0.96)
    if zone is not None:
        rockc = mix(c['rock'], ground * 0.62 + c['rock'] * 0.3, 1 - ss(dn, 0.1, 0.4))
        col = mix(col, rockc, zone['rock']); snow = zone['snow']
    else: snow = ss(ice, 0.25, 0.75) * (1 - ss(temp, 2, 8))
    if p['sat'] != 1: l = rgb2lab(np.clip(col, 0, 1)); col = lab2rgb(np.stack([l[..., 0], l[..., 1] * p['sat'], l[..., 2] * p['sat']], axis=-1))
    return mix(col, c['snow'], snow)

# ---- the app's own relief, read off its picture and laid on the new colours
stops = [(0, '#3c4d3a'), (300, '#4a5a3e'), (1000, '#5e6144'), (2000, '#6f664c'), (3000, '#7d7464'), (4500, '#968f86'), (6000, '#bdbab4'), (8000, '#e4e3e0')]
B = np.stack([np.interp(h, [s[0] for s in stops], [hex3(s[1])[c] for s in stops]) for c in range(3)], axis=-1)
sea = (T[..., 2] > 1.3 * T[..., 0] + 0.02) | (np.abs(lat)[:, None] > 90) | (np.abs(lon - lon0)[None, :] > 180)   # the picture's own: water, and what lies outside the map
YT, YB = lum(T), lum(B); fr = YT / np.maximum(YB, 1e-3)
kk = np.clip((YT - YB) / np.maximum(1 - YB, 1e-3), 0, 1)[..., None]
for P in PALS:
    C = colour(PALETTES[P])
    shaded = np.where(fr[..., None] <= 1, C * np.clip(fr, 0, 1)[..., None], C + (1 - C) * kk)
    res = np.where(sea[..., None], T, C if FLAT else shaded)
    out = f'{OUT}/{view}-{P}{"-flat" if FLAT else ""}.png'
    Image.fromarray(np.clip(res * 255 + 0.5, 0, 255).astype(np.uint8)).save(out)
    landL = rgb2lab(res[~sea])[..., 0] if (~sea).any() else np.zeros(1)
    print('ok', out, 'land lightness: mean', round(float(landL.mean()), 1), 'today', round(float(rgb2lab(T[~sea])[..., 0].mean()), 1))
