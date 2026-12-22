# Step 1: the Earth's rough "layer 1" (what grows where), from the downloads of step1-fetch.sh. Rough: good enough to
# judge a palette on. It writes plain grids in longitude and latitude (north-west corner first):
#   <scratch>/l1/bare.npy       the bare ground's own tone: Blue Marble's mean over the months without snow (21,600 x 10,800)
#   <scratch>/l1/world.npz      the whole Earth at 3.9 km (10,240 x 5,120)
#   <scratch>/l1/<view>.npz     a view's box at 1 km (and its land cover at 500 m for the close views)
# (kind, kind5, kind7: the land cover's kinds themselves, 1 to 17, for round two's step1b_paint.py.)
# In each: plants (the vegetation index of the three greenest months: each place in its green season), forest, crop,
# town, ice, water (shares of the land cover's kinds), and for the world the look-up "the Earth without people".
#   python3 -I step1_layer1.py <scratch folder> step1-views.json [bare|world|<view> ...]
import sys, os, json, math, re
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
W = sys.argv[1].rstrip('/'); VIEWS = json.load(open(sys.argv[2])); what = sys.argv[3:] or ['bare', 'world'] + [v[0] for v in VIEWS if v[3] >= 3]
R = W + '/ref/'; os.makedirs(W + '/l1', exist_ok=True)

def key(path):   # a colour key of NASA GIBS: colour -> entry
    s = open(path).read(); out = []
    for m in re.finditer(r'<ColorMapEntry rgb="(\d+),(\d+),(\d+)"[^>]*?(?:sourceValue="\[(-?[\d.]+),(-?[\d.]+)[\)\]]")?[^>]*?(nodata="true")?[^>]*/>', s):
        out.append((tuple(int(m.group(i)) for i in (1, 2, 3)), m.group(4), m.group(5), m.group(0)))
    return out
NDK = {}
for rgb, lo, hi, raw in key(R + 'gibs/ndvi.xml'):
    v = re.search(r' value="\[(-?[\d.]+),(-?[\d.]+)', raw)
    NDK[rgb] = np.nan if 'nodata' in raw or v is None else (float(v.group(1)) + float(v.group(2))) / 2
LCK = {rgb: i + 1 for i, (rgb, lo, hi, raw) in enumerate(key(R + 'gibs/lc.xml'))}   # 1..17 the IGBP kinds, 18 unclassified
print('keys', len(NDK), len(LCK), LCK)

def tile(path, table, fill):
    if not os.path.exists(path): return None
    im = Image.open(path)
    if im.mode != 'P':
        a = np.asarray(im.convert('RGBA')); out = np.full(a.shape[:2], fill, dtype=np.float32)
        for rgb, v in table.items(): out[(a[..., 0] == rgb[0]) & (a[..., 1] == rgb[1]) & (a[..., 2] == rgb[2]) & (a[..., 3] > 0)] = v
        return out
    pal = np.array(im.getpalette()).reshape(-1, 3); tr = im.info.get('transparency')
    lut = np.full(256, fill, dtype=np.float32)
    for i, rgb in enumerate(map(tuple, pal)):
        if tuple(rgb) in table: lut[i] = table[tuple(rgb)]
    if isinstance(tr, int): lut[tr] = fill
    elif isinstance(tr, bytes):
        for i, t in enumerate(tr):
            if t == 0: lut[i] = fill
    return lut[np.asarray(im)]

def mosaic(pattern, level, table, fill, box=None):
    span = 288 / 2 ** level
    if box is None: r0, r1, c0, c1 = 0, math.ceil(180 / span) - 1, 0, math.ceil(360 / span) - 1
    else:
        w, s, e, n = box
        r0, r1 = max(0, int((90 - n) // span)), min(math.ceil(180 / span) - 1, int((90 - s) // span)); c0, c1 = int((w + 180) // span), int((e + 180) // span)
    out = np.full(((r1 - r0 + 1) * 512, (c1 - c0 + 1) * 512), fill, dtype=np.float32); miss = 0
    for r in range(r0, r1 + 1):
        for c in range(c0, c1 + 1):
            t = tile(pattern.format(level=level, r=r, c=c), table, fill)
            if t is None: miss += 1; continue
            out[(r - r0) * 512:(r - r0 + 1) * 512, (c - c0) * 512:(c - c0 + 1) * 512] = t
    if miss: print('  missing tiles', miss, pattern)
    return out, (-180 + c0 * span, 90 - r0 * span, 512 / span)        # the grid, and its west, north, pixels to a degree

def plants(level, box=None):   # the mean of the three greenest months
    stack = None
    for mo in range(1, 13):
        a, geo = mosaic(R + f'gibs/ndvi/{mo:02d}/' + '{level}-{r}-{c}.png', level, NDK, np.nan, box)
        a = np.where(np.isnan(a), -1, a)
        if stack is None: stack = np.full((3,) + a.shape, -1, dtype=np.float32)
        for i in range(3):                                   # keep the three largest, smallest first
            sw = a > stack[i]
            if i == 0: stack[0] = np.where(sw, a, stack[0])
            else:
                lo = stack[i - 1].copy(); stack[i - 1] = np.where(sw, stack[i], lo); stack[i] = np.where(sw, lo, stack[i])
    top = np.where(stack > -1, stack, np.nan)
    with np.errstate(all='ignore'): return np.nanmean(top, axis=0), geo
def half(a): return a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2).mean(axis=(1, 3))
def cover(level, box=None, halve=False):
    k, geo = mosaic(R + 'gibs/lc/{level}-{r}-{c}.png', level, LCK, 17, box); k = k.astype(np.uint8)
    hv = (lambda a: half(a)) if halve else (lambda a: a)
    out = dict(forest=hv(np.select([k <= 5, k == 8, k == 9, k == 14, (k == 6) | (k == 7)], [1, 0.55, 0.25, 0.3, 0.05], 0).astype(np.float32)))
    out['crop'] = hv(np.select([k == 12, k == 14], [1, 0.6], 0).astype(np.float32)); out['town'] = hv((k == 13).astype(np.float32))
    out['ice'] = hv((k == 15).astype(np.float32)); out['water'] = hv((k >= 17).astype(np.float32)); out['kind'] = k
    return out, geo

for w in what:
    if w == 'bare':
        tot = np.zeros((10800, 21600, 3), dtype=np.uint16); n = np.zeros((10800, 21600), dtype=np.uint8)
        for mo in range(1, 13):
            a = np.asarray(Image.open(R + f'bmng12/{mo:02d}.jpg').convert('RGB'))
            for r in range(0, 10800, 1200):                      # in bands, to spare memory
                x = a[r:r + 1200]; snow = (x.min(axis=2) > 140) & ((x.max(axis=2).astype(np.int16) - x.min(axis=2)) < 45)
                tot[r:r + 1200] += x * (~snow)[..., None]; n[r:r + 1200] += ~snow
            print('  month', mo); del a
        out = np.zeros((10800, 21600, 3), dtype=np.uint8)
        for r in range(0, 10800, 1200):
            m = n[r:r + 1200, :, None]; out[r:r + 1200] = np.where(m > 0, (tot[r:r + 1200] + m // 2) // np.maximum(m, 1), 240)   # always under snow: white
        np.save(W + '/l1/bare.npy', out); del tot, out
    elif w == 'world':
        nd, geo = plants(4)
        c, g5 = cover(5, None, True); kind5 = c.pop('kind')
        ne = np.asarray(Image.open(R + 'ne2/NE2_LR_LC.tif').convert('RGB').resize((10240, 5120), Image.BILINEAR))
        # the Earth without people: what Natural Earth II's colour of a place (a hand-made map of the land's natural
        # cover) means in plants and forest, learnt where the land cover shows no farmland and no towns
        q = (ne[..., 0] >> 3).astype(np.int32) * 1024 + (ne[..., 1] >> 3) * 32 + (ne[..., 2] >> 3)
        ok = (c['crop'] + c['town'] < 0.05) & (c['water'] < 0.2) & ~np.isnan(nd)
        cnt = np.bincount(q[ok], minlength=32768).astype(np.float32)
        lutp = np.bincount(q[ok], weights=nd[ok], minlength=32768) / np.maximum(cnt, 1); lutf = np.bincount(q[ok], weights=c['forest'][ok], minlength=32768) / np.maximum(cnt, 1)
        lutp[cnt < 20] = np.nan; lutf[cnt < 20] = np.nan
        natp = lutp[q].astype(np.float32); natf = lutf[q].astype(np.float32)
        print('  without people: places with no look-up', round(float(np.isnan(natp[c['crop'] > 0.5]).mean()), 3))
        np.savez(W + '/l1/world.npz', plants=nd, natplants=natp, natforest=natf, geo=np.array(geo), kind5=kind5, geo5=np.array(g5), **c)
    else:
        name, lon, lat, zoom = [v for v in VIEWS if v[0] == w][0]
        k = 0.96 * 1916 / 360 * 2 ** zoom; box = (lon - 958 / k - 1, lat - 559 / k - 1, lon + 958 / k + 1, lat + 559 / k + 1)
        nd, geo = plants(6, box); c, g6 = cover(6, box); kind = c.pop('kind'); extra = {}
        if zoom >= 7:
            c7, g7 = cover(7, box); extra = dict(kind7=c7['kind'], geo7=np.array(g7))
        np.savez(W + f'/l1/{w}.npz', plants=nd, geo=np.array(geo), kind=kind, **c, **extra)
    print('done', w)
