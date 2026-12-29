"""All the lasting ice of the Earth on one grid in longitude and latitude, 65,536 x 32,768 (0.61 km), one byte a cell:
bit 1 a glacier or ice cap (Randolph Glacier Inventory 7.0), written to <out>/rgi65.u8 (a sparse file).
usage: python3 -I world_ice.py <src folder> <out folder>"""
import sys, os, glob, time, zipfile
import numpy as np, shapefile
from rasterio.features import rasterize
from rasterio.transform import from_origin
src, out = sys.argv[1].rstrip('/'), sys.argv[2].rstrip('/')
W, H, T = 65536, 32768, 4096
d = 360 / W
f = out + '/rgi65.u8'
if os.path.exists(f): os.remove(f)
open(f, 'wb').truncate(W * H)
m = np.memmap(f, dtype=np.uint8, mode='r+', shape=(H, W))
t0 = time.time()
for reg in sorted(os.listdir(src + '/rgi')):
    z = f'{src}/rgi/{reg}/g.zip'
    if not os.path.exists(z): continue
    x = f'{src}/rgi/{reg}/x'
    if not os.path.isdir(x):
        os.makedirs(x)
        with zipfile.ZipFile(z) as q:
            for n in q.namelist():
                if n.endswith(('.shp', '.shx')) and '/' not in n.strip('/') or n.endswith(('.shp', '.shx')): open(f'{x}/g{n[-4:]}', 'wb').write(q.read(n))
    r = shapefile.Reader(shp=open(f'{x}/g.shp', 'rb'), shx=open(f'{x}/g.shx', 'rb'))
    tiles = {}
    n = 0
    for s in r.iterShapes():
        if s.shapeType == 0 or not s.points: continue
        w_, s_, e_, n_ = s.bbox; n += 1
        for ty in range(int((90 - n_) / d) // T, int((90 - s_) / d) // T + 1):
            for tx in range(int((w_ + 180) / d) // T, min(W // T - 1, int((e_ + 180) / d) // T) + 1):
                tiles.setdefault((ty, tx), []).append(s.__geo_interface__)
    for (ty, tx), l in tiles.items():
        a = rasterize(((g, 1) for g in l), out_shape=(T, T), transform=from_origin(-180 + tx * T * d, 90 - ty * T * d, d, d), fill=0, dtype='uint8')
        m[ty * T:(ty + 1) * T, tx * T:(tx + 1) * T] |= a
    print(reg, n, 'glaciers', len(tiles), 'tiles', round(time.time() - t0), 's', flush=True)
m.flush()
