"""Islands the fine heights have and Natural Earth has not (between 60 N and 40 S), looked for on cells of about a kilometre.
python3 -I missing.py <tiles folder> <repository> <work>  -> <work>/missing.json: [lon, lat, km2, west, south, east, north] of each"""
import sys, os, math, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shores
from shapely import geometry as G
from rasterio.features import rasterize
from scipy.ndimage import label, find_objects, binary_dilation
folder, repo, work = sys.argv[1:4]; z, y0, y1, T, R = 6, 18, 40, 512, 6371.0088; n = 2 ** z; H, W = (y1 - y0 + 1) * T, n * T; m = np.zeros((H, W), bool)
for y in range(y0, y1 + 1):
    for x in range(n):
        t = shores.tile(folder, z, x, y)
        if t is not None: m[(y - y0) * T:(y - y0 + 1) * T, x * T:(x + 1) * T] = t
P = [(G.Polygon(shores.px(p[0], z, 0, y0)), 1) for p in shores.ne(repo)]; land = rasterize(P, out_shape=(H, W), dtype='uint8', all_touched=True) > 0
# (Close by a land it has: not a missing island but an islet off its shore.)
lab, c = label(m, structure=np.ones((3, 3))); touched = np.zeros(c + 1, bool); touched[np.unique(lab[binary_dilation(land, iterations=2)])] = True; out = []
for k, s in enumerate(find_objects(lab), 1):
    if touched[k]: continue
    q = lab[s] == k; j = (s[0].start + s[0].stop) / 2; lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (j / T + y0) / n)))); cell = 2 * math.pi * R / (n * T) * math.cos(math.radians(lat)); a = q.sum() * cell * cell
    if a < 1.0 or lat > 60 or lat < -40: continue
    b = shores.back(np.array([[s[1].start, s[0].stop], [s[1].stop, s[0].start]], dtype=float), z, 0, y0); out.append([float(b[:, 0].mean()), lat, float(a), *b[0].tolist(), *b[1].tolist()])
out.sort(key=lambda r: -r[2]); json.dump(out, open(work + '/missing.json', 'w')); print('missing', len(out)); print([[round(v, 1) for v in r[:3]] for r in out[:40]])
