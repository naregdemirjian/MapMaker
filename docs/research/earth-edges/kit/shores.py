"""The terrain view's own coast at the finest scale (D2000): where Natural Earth's outline is furthest from the land as it lies (its
small islands beside the true ones, the far north off by a kilometre), traced from the fine heights instead.
python3 -I shores.py trace <tiles folder> <repository> <work> north <gebco-n.i16> <rgi65.u8>   (the south: … south <gebco-mid.i16> <rgi65.u8>)
-> <work>/shore-<zone>.pkl (polygons in longitude and latitude)"""
import sys, os, json, math, pickle, time, io
import numpy as np, shapely
from shapely import geometry as G
from PIL import Image
from rasterio.features import rasterize, shapes
from rasterio.transform import Affine
from scipy.ndimage import maximum_filter, binary_closing, binary_fill_holes, label, find_objects
T = 512; R = 6371.0088; t0 = time.time()
def say(*a): print(round(time.time() - t0), 's', *a, flush=True)
def ne(repo, layer='land'):
    d = json.load(open(repo + '/data/natural-earth/ne-10m.json')); q = d['quantum']; out = []
    if 'coast' in d: sys.exit('data/natural-earth holds the coast put together already (compose.py): run scripts/fetch-natural-earth.mjs first')
    for p in d['layers'][layer]['items']: out.append([np.array(r, dtype=np.int64).reshape(-1, 2).cumsum(axis=0) * q for r in p])
    return out
def px(a, z, x0, y0):                                 # longitude and latitude to the cells of a mosaic of tiles
    n = 2 ** z * T; p = np.radians(np.clip(a[:, 1], -85.05, 85.05)); return np.stack([(a[:, 0] + 180) / 360 * n - x0 * T, (1 - np.arcsinh(np.tan(p)) / np.pi) / 2 * n - y0 * T], axis=1)
def back(a, z, x0, y0):
    n = 2 ** z * T; return np.stack([(a[:, 0] + x0 * T) / n * 360 - 180, np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (a[:, 1] + y0 * T) / n))))], axis=1)
def tile(folder, z, x, y, low=False):                 # which cells of a tile are land (higher than half a metre); `low`: and which are ground under the sea's level
    f = f'{folder}/{z}-{x}-{y}.webp'
    if not os.path.exists(f): raise SystemExit('missing ' + f)
    b = open(f, 'rb').read()
    if not b: return None
    a = np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.int32); h = (a[..., 0] * 256 + a[..., 1]) * 256 + a[..., 2]; land = h > int(32768.5 * 256)
    return (land, h < int(32767.4 * 256)) if low else land
def heights(folder, z, x, y):
    f = f'{folder}/{z}-{x}-{y}.webp'
    if not os.path.exists(f): raise SystemExit('missing ' + f)
    b = open(f, 'rb').read()
    if not b: return np.zeros((T, T), np.float32)
    a = np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.float32); return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
# Where a survey has its sea not at 0 m but a metre or two higher, as sheets of level ground with straight edges, or with its waves (D2002): there land is what
# lies higher than so many metres, or what such land encloses. West, south, east, north, metres. (sea_mends.py puts them in the file the app's heights are mended with.)
SEAS = (
    (-18.3, 27.5, -13.2, 29.6, 2),                                                                                                                              # the Canaries: sheets of 1 m as far as 5 km out
    (-1.7, 45.75, -1.0, 46.3, 2), (-0.7245, 37.65, -0.6, 37.8, 1),                                                                                              # Re and Oleron; Isla Grosa
    (-7.3, 57.75, -6.42, 58.6, 2), (-6.42, 57.95, -6.0, 58.6, 2), (-5.1, 55.3, -4.42, 56.12, 2), (-3.75, 55.96, -2.85, 56.22, 2),                               # Lewis and Harris; the firths of Clyde and Forth
    (-5.15, 54.88, -4.97, 55.05, 2), (-4.5, 54.78, -4.28, 54.93, 3), (-1.42, 54.72, -1.2, 55.06, 1),                                                            # Loch Ryan, Wigtown Bay, Sunderland
    (-3.3, 53.24, -3.075, 53.42, 4), (-3.03, 53.33, -2.93, 53.42, 4), (-2.93, 53.3, -2.7, 53.36, 4),                                                            # the Dee and the Mersey
    (-4.22, 51.195, -3.66, 51.26, 4), (-4.265, 51.14, -4.22, 51.26, 4), (-4.32, 51.005, -4.25, 51.165, 4), (-5.08, 50.44, -4.84, 50.62, 1),                    # Exmoor, Morte Point, Bideford Bay, Padstow
    (-4.75, 50.55, -4.54, 51.03, 4), (-5.6, 49.94, -5.17, 50.135, 2),                                                                                           # Bude, Mount's Bay
    (-1.4, 50.74, -1.15, 50.8, 2), (-1.085, 50.64, -0.98, 50.77, 2),                                                                                            # the Solent and Spithead
    (-59.3, 50.6, -57.6, 51.6, 1), (-65.3, 45.44, -64.8, 45.62, 4),                                                                                             # Quebec's lower north shore, the Bay of Fundy
    (-70.003, 47.503, -69.97, 47.536, 8), (-70.003, 47.536, -69.898, 47.602, 8), (-69.915, 47.585, -69.862, 47.632, 8), (-69.797, 47.643, -69.749, 47.697, 8), (-70.003, 47.536, -69.996, 47.8, 3),  # false hills in the Saint Lawrence off Kamouraska
    (-123.35, 48.2, -122.56, 48.72, 2), (-122.56, 48.47, -122.51, 48.6, 2), (-122.76, 47.093, -122.69, 47.12, 2),                                               # the San Juan Islands, the Nisqually's mouth
    (-124.85, 48.05, -123.75, 48.62, 2), (-124.8, 47.2, -124.2, 48.1, 2), (-132.0, 52.2, -131.0, 53.0, 2),                                                      # Cape Flattery and the coast south of it, Haida Gwaii
    (-122.2, 35.8, -121.5, 36.62, 2), (-122.3, 36.62, -121.79, 36.98, 1), (-120.95, 34.31, -119.53, 35.2, 1),                                                   # Big Sur, Monterey Bay, Santa Barbara
    (-160.0, 70.44, -159.35, 70.62, 1), (177.27, 64.79, 177.5, 64.925, 3), (177.0, 64.905, 177.27, 65.05, 1),                                                   # the lagoon at Wainwright; Onemen Bay by Anadyr
    (-69.75, -51.72, -69.2, -51.5, 1), (175.1, -40.6, 175.22, -40.35, 1), (100.55, 2.0, 100.9, 2.35, 1))                                                        # the Rio Gallegos, Foxton Beach, the Rokan's mouth
# Water in Mapterhorn itself that stands over the sea as level ground, amid low land: tiles of zoom 8, and at which whole metres (where far more false land lies level at that height than true). By steep coasts,
# and where waves lie on it, boxes do better: SEAS.
PLATES = ((78, 89, (1, 3)), (78, 88, (1, 3)), (76, 90, (1, 2)), (77, 90, (4,)), (77, 88, (1,)),  # the Saint Lawrence's mouth and Lake Saint-Pierre, the Saguenay
          (81, 76, (1, 2)), (79, 77, (1, 2)), (79, 76, (2, 4)), (85, 83, (1,)),                  # the firths of Ungava Bay, Lake Melville
          (40, 90, (1,)), (15, 75, (1,)), (137, 132, (1,)), (218, 98, (1,)), (215, 140, (1,)))   # the Columbia, Bristol Bay, the Congo, Korea, King Sound
def meets(w, s, e, n): return any(w < e_ and e > w_ and s < n_ and n > s_ for w_, s_, e_, n_, _ in SEAS)
def sunk(h, lon, lat):                                # heights on cells (their columns' longitudes, their rows' latitudes) with that sea at 0 m
    out = h
    for w, s, e, n, q in SEAS:
        i, j = np.nonzero((lon > w) & (lon < e))[0], np.nonzero((lat > s) & (lat < n))[0]
        if not len(i) or not len(j): continue
        if out is h: out = h.copy()
        o = (slice(j[0], j[-1] + 1), slice(i[0], i[-1] + 1)); v = out[o]; v[(v > 0.5) & (v <= q + 0.01) & ~binary_fill_holes(v > q + 0.01)] = 0
    return out
def mosaic(folder, z, i0, j0, i1, j1):                # the heights of a window of cells (counted from the whole map's corner), that sea at 0 m; and where its cells lie
    h = np.zeros((j1 - j0, i1 - i0), np.float32)
    for y in range(j0 // T, (j1 - 1) // T + 1):
        for x in range(i0 // T, (i1 - 1) // T + 1):
            u, v = x * T - i0, y * T - j0; a, b, c, d = max(0, u), max(0, v), min(i1 - i0, u + T), min(j1 - j0, v + T); h[b:d, a:c] = heights(folder, z, x, y)[b - v:d - v, a - u:c - u]
    lon = (np.arange(i0, i1) + 0.5) / (2 ** z * T) * 360 - 180; lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (np.arange(j0, j1) + 0.5) / (2 ** z * T))))); return sunk(h, lon, lat)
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
def fjords(inland, z, y0, top, floor, ice, lakes):
    """Of the water far inside Natural Earth's land (`inland`: cells at sea level), what is a fjord all the same: one it does not have, or one a glacier has
    gone back from since it was drawn. So it is where the sea floor lies deep under it (two fifths below 10 m under the sea), or where it opens to the
    sea among glaciers (all Greenland; else ice within some 6 km); never a lake of Natural Earth's. `floor`: GEBCO's rows from latitude `top` down."""
    H, W = inland.shape; n = 2 ** z * T; out = np.zeros((H, W), bool); got = []; lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (np.arange(H) + 0.5 + y0 * T) / n))))
    row = np.clip(((top - lat) * 240).astype(int), 0, floor.shape[0] - 1); own, more = 8 * T, 2 * T
    for x in range(0, W, own):                        # strips, each with the start of the next: no fjord is longer
        L, _ = label(inland[:, x:x + own + more] == 1); size = np.bincount(L.ravel())
        for c, o in enumerate(find_objects(L), 1):
            if size[c] < 24 or o[1].start >= own: continue
            j, i = np.nonzero(L[o] == c); s = slice(None, None, max(1, len(j) // 3000)); j = j + o[0].start; i = i + o[1].start + x; lo = (i + 0.5) / n * 360 - 180
            if lakes[j[s], i[s]].mean() >= 0.5: continue
            deep = (floor[row[j[s]], np.minimum(86399, ((lo[s] + 180) * 240).astype(int))] < -10).mean() >= 0.4
            if not deep:
                a, b, l, r = max(0, j.min() - 1), min(H, j.max() + 2), max(0, i.min() - 1), min(W, i.max() + 2); q = inland[a:b, l:r]; e = np.zeros(q.shape, bool); e[j - a, i - l] = True
                if not (maximum_filter(e, size=(3, 3)) & (q == 2)).any(): continue    # (2: the open sea)
                la, lm = float(np.median(lat[j])), float(np.median(lo)); k = 65536 / 360; d = 6 / 111.2; u, v = int((90 - la - d) * k), int((90 - la + d) * k) + 1; w = d / math.cos(math.radians(la))
                if not (-74 <= lm < -10 and la > 59) and not (ice[max(0, u):v, max(0, int((lm - w + 180) * k)):int((lm + w + 180) * k) + 1] > 0).mean() > 0.04: continue
            out[j, i] = True; got.append((len(j) * (2 * math.pi * R / n * math.cos(math.radians(float(np.median(lat[j]))))) ** 2, round(float(np.median(lo)), 2), round(float(np.median(lat[j])), 2), 'deep' if deep else 'by ice'))
    return out, sorted(got, reverse=True)
if __name__ == '__main__' and sys.argv[1] == 'trace':
    folder, repo, work, zone, gebco, glaciers = sys.argv[2:8]; z, y0, y1 = {'north': (7, 0, 37), 'south': (8, 156, 181)}[zone]; n = 2 ** z; H, W = (y1 - y0 + 1) * T, n * T
    m = np.zeros((H, W), dtype=np.uint8); low = np.zeros((H, W), bool)
    for y in range(y0, y1 + 1):
        for x in range(n):
            t = tile(folder, z, x, y, True); at = (slice((y - y0) * T, (y - y0 + 1) * T), slice(x * T, (x + 1) * T))
            if t is not None: m[at], low[at] = t
    for w, s, e, n_, _ in SEAS:                       # (a survey's sea that stands higher)
        (i0, j0), (i1, j1) = px(np.array([[w, n_], [e, s]], float), z, 0, y0).astype(int); j0, j1 = max(0, j0), min(H, j1 + 1); i1 += 1
        if j0 < j1: m[j0:j1, i0:i1] = mosaic(folder, z, i0, j0 + y0 * T, i1, j1 + y0 * T) > 0.5
    say('heights read: land', round(float(m.mean()) * 100, 2), '% of the cells')
    P = []
    for p in ne(repo):
        if p[0][:, 1].max() < (55 if zone == 'north' else -65) or p[0][:, 1].min() > (90 if zone == 'north' else -35): continue
        P.append((G.Polygon(px(p[0], z, 0, y0), [px(h, z, 0, y0) for h in p[1:]]), 1))
    land = rasterize(P, out_shape=(H, W), dtype='uint8'); say('Natural Earth laid on the same cells')
    # (Water further than 4 km inside Natural Earth's land is a lake or a river, not the sea, but for its fjords.)
    sea = (land == 0).astype(np.uint8); del land; inland = ((m == 0) & ~low).view(np.uint8); inland *= 2; del low
    for j in range(0, H, T):
        lat = math.atan(math.sinh(math.pi * (1 - 2 * ((j + T / 2) / T + y0) / n))); k = int(math.ceil(4 / (2 * math.pi * R / (n * T) * math.cos(lat))))
        a, b = max(0, j - k), min(H, j + T + k); near = maximum_filter(sea[a:b], size=(2 * k + 1, 2 * k + 1), mode='nearest')[j - a:j - a + T]
        q = m[j:j + T]; far = (q == 0) & (near == 0); w = inland[j:j + T]; w[far & (w == 2)] = 1; q[far] = 1
    lakes = [G.Polygon(px(p[0], z, 0, y0)) for p in ne(repo, 'lakes') if p[0][:, 1].max() > 55 or p[0][:, 1].min() < -35]; lakes = rasterize(lakes, out_shape=(H, W), dtype='uint8')
    ice = np.memmap(glaciers, dtype=np.uint8, mode='r', shape=(32768, 65536)); top = {'north': 90, 'south': 61}[zone]
    kept, got = fjords(inland, z, y0, top, np.memmap(gebco, dtype='<i2', mode='r').reshape(-1, 86400), ice, lakes); m[kept] = 0; sea[kept] = 1
    say('fjords', len(got), round(sum(a for a, *_ in got)), 'km2'); json.dump(got, open(f'{work}/fjords-{zone}.json', 'w')); del inland, lakes, kept
    # (Channels a cell or two wide: closed. They are the arms of a delta, cut off where the four kilometres end.)
    m = binary_closing(np.pad(m, 2) > 0, structure=np.ones((3, 3), bool))[2:-2, 2:-2].astype(np.uint8) | m
    say('lakes and rivers filled: land', round(float(m.mean()) * 100, 2), '%')
    out = trace(m, sea, z, 0, y0, 1.5 if zone == 'north' else 0.5); say('polygons', len(out), 'points', sum(len(p.exterior.coords) + sum(len(h.coords) for h in p.interiors) for p in out), 'with holes', sum(len(p.interiors) > 0 for p in out))
    pickle.dump(out, open(f'{work}/shore-{zone}.pkl', 'wb')); say('written')
