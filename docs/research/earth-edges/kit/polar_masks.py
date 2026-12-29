"""The polar lands' outlines as pictures on their own polar maps (400 m a cell), from the vector sources.
  south.u8  EPSG:3031, 17,000 x 17,000 from (-3,400 km, 3,400 km): 0 sea, 1 land under the ice sheet or bare, 2 floating shelf, 3 ice tongue, 4 a rise in a shelf
  rock.u8   the same frame: bare rock (share, 0 to 255; from 200 m)
  green.u8  EPSG:3413, Greenland: ice of the sheet and what joins it, its rocks left out (share, 0 to 255; from 200 m)
usage: python3 -I polar_masks.py <src folder> <out folder>"""
import sys, sqlite3, json, time
import numpy as np, shapely
from rasterio.features import rasterize
from rasterio.transform import from_origin
src, out = sys.argv[1].rstrip('/'), sys.argv[2].rstrip('/')
def wkb(b):                                      # a GeoPackage geometry's WKB, past its own header
    env = (b[3] >> 1) & 7
    return bytes(b[8 + {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[env]:])
def layer(path, cols=''):
    c = sqlite3.connect('file:' + path + '?mode=ro', uri=True)
    t = c.execute("select table_name from gpkg_contents where data_type='features'").fetchone()[0]
    return [(shapely.from_wkb(wkb(r[0])),) + r[1:] for r in c.execute(f'select geom{cols} from "{t}"') if r[0] is not None]
t0 = time.time()
R, N = 400, 17000
tr = from_origin(-N * R / 2, N * R / 2, R, R)
code = {'land': 1, 'ice shelf': 2, 'ice tongue': 3, 'rumple': 4}
polys = layer(src + '/add/coast/poly.gpkg', ', surface')
print({k: sum(1 for p in polys if p[1] == k) for k in {p[1] for p in polys}})
order = {'land': 0, 'ice shelf': 1, 'ice tongue': 2, 'rumple': 3}
polys.sort(key=lambda p: order.get(p[1], 9))
a = rasterize(((p, code[s]) for p, s in polys), out_shape=(N, N), transform=tr, fill=0, dtype='uint8')
a.tofile(out + '/south.u8'); print('south', [int((a == k).sum() * R * R / 1e6) for k in range(5)], 'km2', round(time.time() - t0)); del a
# bare rock at 200 m, halved to shares
import shapefile
r = shapefile.Reader(out + '/../src/add/rock-landsat/x/add_rockoutcrop_landsat_v7.3.shp')
def shapes():
    for s in r.iterShapes():
        if s.shapeType == 0 or not s.points: continue
        yield s.__geo_interface__, 1
tr2 = from_origin(-N * R / 2, N * R / 2, R / 2, R / 2)
b = np.zeros((2 * N, 2 * N), dtype=np.uint8)
buf = []
def flush():
    global buf
    if buf: rasterize(buf, out=b, transform=tr2); buf = []
for s in shapes():
    buf.append(s)
    if len(buf) >= 50000: flush()
flush()
rock = np.zeros((N, N), dtype=np.uint8)
for y in range(0, N, 1000): rock[y:y + 1000] = (b[2 * y:2 * y + 2000].reshape(1000, 2, N, 2).sum(axis=(1, 3)) * 255 // 4).astype(np.uint8)
rock.tofile(out + '/rock.u8'); print('rock', int(rock.astype(np.float64).sum() / 255 * R * R / 1e6), 'km2', round(time.time() - t0)); del b, rock
# Greenland's ice at 200 m, halved
g = layer(src + '/promice/06-ice-nunatak.gpkg')
x0, y0, x1, y1 = g[0][0].bounds; print('greenland bounds', [round(v / 1000) for v in (x0, y0, x1, y1)])
x0 = np.floor(x0 / R) * R - 4 * R; y1 = np.ceil(y1 / R) * R + 4 * R; w = int(np.ceil((x1 - x0) / R)) + 4; h = int(np.ceil((y1 - y0) / R)) + 4
b = rasterize([(g[0][0], 1)], out_shape=(2 * h, 2 * w), transform=from_origin(x0, y1, R / 2, R / 2), fill=0, dtype='uint8')
s = (b.reshape(h, 2, w, 2).sum(axis=(1, 3)) * 255 // 4).astype(np.uint8); s.tofile(out + '/green.u8')
json.dump({'x0': float(x0), 'y1': float(y1), 'w': w, 'h': h, 'R': R}, open(out + '/green.json', 'w'))
print('greenland ice', int(s.astype(np.float64).sum() / 255 * R * R / 1e6), 'km2', (w, h), round(time.time() - t0))
