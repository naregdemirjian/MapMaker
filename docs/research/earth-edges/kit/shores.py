"""The terrain view's own coast at the finest scale (D2000): where Natural Earth's outline is furthest from the land as it lies (its
small islands beside the true ones, the far north off by a kilometre), traced from the fine heights instead.
step 1: python3 -I shores.py trace <tiles folder> <repository> <work> north|south   -> <work>/shore-<zone>.pkl (polygons in longitude and latitude)"""
import sys, os, json, math, pickle, time, io
import numpy as np, shapely
from shapely import geometry as G
from PIL import Image
from rasterio.features import rasterize, shapes
from rasterio.transform import Affine
from scipy.ndimage import maximum_filter, binary_closing
T = 512; R = 6371.0088; t0 = time.time()
def say(*a): print(round(time.time() - t0), 's', *a, flush=True)
def ne(repo):
    d = json.load(open(repo + '/data/natural-earth/ne-10m.json')); q = d['quantum']; out = []
    if 'coast' in d: sys.exit('data/natural-earth holds the coast put together already (compose.py): run scripts/fetch-natural-earth.mjs first')
    for p in d['layers']['land']['items']: out.append([np.array(r, dtype=np.int64).reshape(-1, 2).cumsum(axis=0) * q for r in p])
    return out
def px(a, z, x0, y0):                                 # longitude and latitude to the cells of a mosaic of tiles
    n = 2 ** z * T; p = np.radians(np.clip(a[:, 1], -85.05, 85.05)); return np.stack([(a[:, 0] + 180) / 360 * n - x0 * T, (1 - np.arcsinh(np.tan(p)) / np.pi) / 2 * n - y0 * T], axis=1)
def back(a, z, x0, y0):
    n = 2 ** z * T; return np.stack([(a[:, 0] + x0 * T) / n * 360 - 180, np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (a[:, 1] + y0 * T) / n))))], axis=1)
def tile(folder, z, x, y):                            # which cells of a tile are land (higher than half a metre)
    f = f'{folder}/{z}-{x}-{y}.webp'
    if not os.path.exists(f): raise SystemExit('missing ' + f)
    b = open(f, 'rb').read()
    if not b: return None
    a = np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.int32); return ((a[..., 0] * 256 + a[..., 1]) * 256 + a[..., 2]) > int(32768.5 * 256)
def smooth(r):                                        # a ring along the cells' edges: the middles of those edges (a line at 45 degrees round every corner)
    r = np.asarray(r); d = np.diff(r, axis=0); L = np.abs(d).sum(axis=1).astype(int); s = np.sign(d); k = np.arange(L.sum()) - np.repeat(np.cumsum(L) - L, L) + 0.5
    q = np.repeat(r[:-1], L, axis=0) + np.repeat(s, L, axis=0) * k[:, None]; return np.vstack([q, q[:1]])
def trace(m, seas, z, x0, y0, least, tol=0.7, metres=180, pool=2):
    """The land of a mask of cells as polygons in longitude and latitude; `seas`: the cells Natural Earth has as sea (a pool in the land that is none of it is left out)."""
    out = []; n = 2 ** z * T
    for g, _ in shapes(m, mask=m > 0, connectivity=4):
        rs = g['coordinates']; e = np.asarray(rs[0]); x = e[:, 0]; y = e[:, 1]
        ymid = (y.min() + y.max()) / 2; lat = math.atan(math.sinh(math.pi * (1 - 2 * (ymid + y0 * T) / n))); cell = 2 * math.pi * R / n * math.cos(lat)
        a = abs(np.sum(x[:-1] * y[1:] - x[1:] * y[:-1])) / 2 * cell * cell
        if a < least: continue
        holes = []
        for h in rs[1:]:
            h = np.asarray(h); hx, hy = h[:, 0], h[:, 1]
            if abs(np.sum(hx[:-1] * hy[1:] - hx[1:] * hy[:-1])) / 2 * cell * cell < pool: continue
            i0, i1, j0, j1 = int(hx.min()), int(hx.max()), int(hy.min()), int(hy.max()); w = rasterize([(G.Polygon(h - [i0, j0]), 1)], out_shape=(j1 - j0, i1 - i0), dtype='uint8') > 0
            if seas[j0:j1, i0:i1][w].mean() > 0.3: holes.append(h)
        P = G.Polygon(smooth(e), [smooth(h) for h in holes if len(h) > 4]).simplify(max(tol, metres / 1000 / cell), preserve_topology=True)
        if not P.is_valid: P = P.buffer(0)
        for u in getattr(P, 'geoms', [P]):
            if u.geom_type != 'Polygon' or u.is_empty: continue
            q = G.Polygon(back(np.asarray(u.exterior.coords), z, x0, y0), [back(np.asarray(h.coords), z, x0, y0) for h in u.interiors]); out.append(q if q.is_valid else q.buffer(0))
    return out
if __name__ == '__main__' and sys.argv[1] == 'trace':
    folder, repo, work, zone = sys.argv[2:6]; z, y0, y1 = {'north': (7, 0, 37), 'south': (8, 156, 181)}[zone]; n = 2 ** z; H, W = (y1 - y0 + 1) * T, n * T
    m = np.zeros((H, W), dtype=np.uint8)
    for y in range(y0, y1 + 1):
        for x in range(n):
            t = tile(folder, z, x, y)
            if t is not None: m[(y - y0) * T:(y - y0 + 1) * T, x * T:(x + 1) * T] = t
    say('heights read: land', round(float(m.mean()) * 100, 2), '% of the cells')
    P = []
    for p in ne(repo):
        if p[0][:, 1].max() < (55 if zone == 'north' else -65) or p[0][:, 1].min() > (90 if zone == 'north' else -35): continue
        P.append((G.Polygon(px(p[0], z, 0, y0), [px(h, z, 0, y0) for h in p[1:]]), 1))
    land = rasterize(P, out_shape=(H, W), dtype='uint8'); say('Natural Earth laid on the same cells')
    # (Water further than 4 km inside Natural Earth's land is a lake or a river, not the sea.)
    sea = (land == 0).astype(np.uint8)
    for j in range(0, H, T):
        lat = math.atan(math.sinh(math.pi * (1 - 2 * ((j + T / 2) / T + y0) / n))); k = int(math.ceil(4 / (2 * math.pi * R / (n * T) * math.cos(lat))))
        a, b = max(0, j - k), min(H, j + T + k); near = maximum_filter(sea[a:b], size=(2 * k + 1, 2 * k + 1), mode='nearest')[j - a:j - a + T]
        q = m[j:j + T]; q[(q == 0) & (near == 0)] = 1
    # (Channels a cell or two wide: closed. They are the arms of a delta, cut off where the four kilometres end.)
    m = binary_closing(np.pad(m, 2) > 0, structure=np.ones((3, 3), bool))[2:-2, 2:-2].astype(np.uint8) | m
    say('lakes and rivers filled: land', round(float(m.mean()) * 100, 2), '%')
    out = trace(m, sea, z, 0, y0, 1.5 if zone == 'north' else 0.5); say('polygons', len(out), 'points', sum(len(p.exterior.coords) + sum(len(h.coords) for h in p.interiors) for p in out), 'with holes', sum(len(p.interiors) > 0 for p in out))
    pickle.dump(out, open(f'{work}/shore-{zone}.pkl', 'wb')); say('written')
