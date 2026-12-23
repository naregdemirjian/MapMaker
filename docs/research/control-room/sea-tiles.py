# The Earth's height tiles (the app's source, `TERRAIN_TILES`) by the coasts: where the finer ones (zooms 9 and 10) give the
# sea 0 m though the tiles of zoom 8 have its depth. For 43 coasts: the share of the sea deeper than 20 m that is flat.
#   python3 sea-tiles.py <folder to keep the tiles in>       (10 to 20 seconds, some 250 MB of tiles)
import concurrent.futures as cf, math, os, sys, urllib.request
import numpy as np
from PIL import Image
KEEP, BASE = sys.argv[1], 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium'
os.makedirs(KEEP, exist_ok=True)

def tile(z, x, y):
    p = f'{KEEP}/{z}-{x}-{y}.png'
    for _ in range(3):
        if os.path.exists(p): break
        try:
            d = urllib.request.urlopen(f'{BASE}/{z}/{x}/{y}.png', timeout=20).read()
            open(p, 'wb').write(d)
        except OSError: pass
    if not os.path.exists(p): return np.full((256, 256), np.nan)
    a = np.asarray(Image.open(p).convert('RGB')).astype(float)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

def at(lon, lat, z):
    s = math.sin(math.radians(lat))
    return (lon + 180) / 360 * 2 ** z, (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * 2 ** z

def area(w, s, e, n, z):
    (x0, y0), (x1, y1) = at(w, n, z), at(e, s, z)
    xs, ys = range(int(x0), int(x1) + 1), range(int(y0), int(y1) + 1)
    with cf.ThreadPoolExecutor(8) as ex: ts = list(ex.map(lambda t: tile(z, *t), [(x, y) for y in ys for x in xs]))
    a = np.vstack([np.hstack(ts[i * len(xs):(i + 1) * len(xs)]) for i in range(len(ys))])
    return a[int((y0 - ys[0]) * 256):int((y1 - ys[0]) * 256), int((x0 - xs[0]) * 256):int((x1 - xs[0]) * 256)]

COASTS = {
    'Naples': (14.3, 40.7), 'Cilento': (15.3, 40.1), 'Lisbon': (-9.3, 38.6), 'Barcelona': (2.2, 41.3), 'Marseille': (5.3, 43.2), 'Genoa': (8.9, 44.3),
    'Venice': (12.6, 45.3), 'Split': (16.4, 43.4), 'Athens': (23.7, 37.8), 'Izmir': (26.8, 38.4), 'Istanbul': (29.0, 41.0), 'Beirut': (35.4, 33.9),
    'Alexandria': (29.9, 31.3), 'Tunis': (10.4, 36.9), 'Algiers': (3.1, 36.9), 'Tangier': (-5.8, 35.8), 'Bilbao': (-3.0, 43.4), 'Brest': (-4.6, 48.3),
    'Dover': (1.3, 51.0), 'Edinburgh': (-3.0, 56.1), 'Bergen': (5.2, 60.3), 'Oslo': (10.6, 59.3), 'Dakar': (-17.4, 14.7), 'Cape Town': (18.3, -34.0),
    'Mogadishu': (45.4, 2.0), 'Muscat': (58.6, 23.7), 'Mumbai': (72.7, 18.9), 'Colombo': (79.8, 6.9), 'Bangkok': (100.8, 13.2), 'Hong Kong': (114.2, 22.2),
    'Tokyo': (139.8, 35.2), 'Busan': (129.1, 35.0), 'Manila': (120.8, 14.5), 'Sydney': (151.3, -33.9), 'Auckland': (174.8, -36.8), 'San Francisco': (-122.5, 37.7),
    'Los Angeles': (-118.4, 33.8), 'Miami': (-80.0, 25.7), 'New York': (-73.7, 40.5), 'Rio': (-43.1, -23.0), 'Lima': (-77.2, -12.1), 'Valparaiso': (-71.7, -33.0),
    'Havana': (-82.4, 23.2),
}

def one(name):
    lon, lat = COASTS[name]
    box, row = (lon - .6, lat - .5, lon + .6, lat + .5), [name]
    deep = area(*box, 8)
    for z in (9, 10):
        a = area(*box, z)
        yi = np.minimum((np.arange(a.shape[0]) + .5) / a.shape[0] * deep.shape[0], deep.shape[0] - 1).astype(int)
        xi = np.minimum((np.arange(a.shape[1]) + .5) / a.shape[1] * deep.shape[1], deep.shape[1] - 1).astype(int)
        d = deep[yi][:, xi]
        sea = d < -20
        flat = sea & (np.abs(a) <= .5)
        row += [100 * flat.sum() / max(1, sea.sum()), d[flat].min() if flat.any() else 0]
    return row

with cf.ThreadPoolExecutor(4) as ex: rows = sorted(ex.map(one, COASTS), key=lambda r: -max(r[1], r[3]))
print('coast            zoom 9: flat, deepest there | zoom 10')
for r in rows: print(f'{r[0]:15s} {r[1]:5.0f} % {r[2]:7.0f} m | {r[3]:5.0f} % {r[4]:7.0f} m')
print('coasts with more than 1 % of the sea flat: zoom 9', sum(r[1] > 1 for r in rows), 'and zoom 10', sum(r[3] > 1 for r in rows), 'of', len(rows))
