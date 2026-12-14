# Test regions for the finer pattern (D369 study): the Blue Marble Next Generation (NASA, GIBS) and Sentinel-2 cloudless
# 2016 (EOX) at 2.44 km a pixel (the 16,384 x 8,192 grid, four times as fine as the app's 4,096), and the Earth's
# heights there (AWS Terrain Tiles, terrarium, zoom 6). Public sources only; nothing about the user is sent.
#   python -I fetch.py <out folder>
import sys, os, io, math, time, urllib.request, json
import numpy as np
from PIL import Image
OUT = sys.argv[1]
GW, GH = 16384, 8192; D = 360 / GW
REG = {  # name: (west, north, columns, rows) in fine pixels' degrees, snapped to the 4,096 grid
  'andes': (-72, -18, 448, 448), 'tibet': (75, 37, 448, 320), 'niger': (-8, 18, 448, 288), 'lena': (118, 66, 448, 288),
  'amazon': (-68, -2, 448, 288), 'eyre': (134, -24, 448, 384), 'basin': (-118, 42, 448, 288), 'ethiopia': (35, 12, 448, 320),
  'alaska': (-150, 66, 448, 288), 'gobi': (98, 48, 448, 288),
}
def snap(v, step): return round(v / step) * step
def get(url, path, tries=4):
    if os.path.exists(path) and os.path.getsize(path) > 0: return open(path, 'rb').read()
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'map-tool'})
            b = urllib.request.urlopen(req, timeout=120).read(); open(path, 'wb').write(b); return b
        except Exception as e:
            print('retry', url[:90], e, file=sys.stderr); time.sleep(2 + 3 * k)
    raise RuntimeError(url)
os.makedirs(OUT, exist_ok=True)
meta = {}
for name, (w0, n0, cols, rows) in REG.items():
    w = snap(w0, 4 * D); n = snap(n0, 4 * D); e = w + cols * D; s = n - rows * D
    d = os.path.join(OUT, name); os.makedirs(d, exist_ok=True)
    bm = get(f'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&STYLES=&CRS=EPSG:4326&BBOX={s},{w},{n},{e}&WIDTH={cols}&HEIGHT={rows}&FORMAT=image/png&LAYERS=BlueMarble_NextGeneration', os.path.join(d, 'bmng.png'))
    s2 = get(f'https://tiles.maps.eox.at/wms?service=wms&request=getmap&version=1.1.1&layers=s2cloudless&styles=&srs=EPSG:4326&bbox={w},{s},{e},{n}&width={cols}&height={rows}&format=image/png', os.path.join(d, 's2.png'))
    # Heights: terrarium tiles at zoom 6, sampled bilinearly at each pixel's middle.
    z = 6; Z = 256 * 2 ** z
    lon = w + (np.arange(cols) + 0.5) * D; lat = n - (np.arange(rows) + 0.5) * D
    X = (lon + 180) / 360 * Z; Y = (1 - np.log(np.tan(np.radians(lat)) + 1 / np.cos(np.radians(lat))) / math.pi) / 2 * Z
    tx = range(int(X.min() // 256), int(X.max() // 256) + 1); ty = range(int(Y.min() // 256), int(Y.max() // 256) + 2)
    mos = np.zeros((256 * len(ty), 256 * len(tx)), np.float32)
    for a, y in enumerate(ty):
        for b, x in enumerate(tx):
            raw = get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', os.path.join(d, f't{z}-{x}-{y}.png'))
            im = np.asarray(Image.open(io.BytesIO(raw)).convert('RGB')).astype(np.float32)
            mos[256 * a:256 * a + 256, 256 * b:256 * b + 256] = im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
    gx = X - tx[0] * 256 - 0.5; gy = Y - ty[0] * 256 - 0.5
    GX, GY = np.meshgrid(gx, gy); x0 = np.clip(np.floor(GX).astype(int), 0, mos.shape[1] - 2); y0 = np.clip(np.floor(GY).astype(int), 0, mos.shape[0] - 2)
    fx = GX - x0; fy = GY - y0
    hgt = (mos[y0, x0] * (1 - fx) * (1 - fy) + mos[y0, x0 + 1] * fx * (1 - fy) + mos[y0 + 1, x0] * (1 - fx) * fy + mos[y0 + 1, x0 + 1] * fx * fy).astype(np.float32)
    hgt.tofile(os.path.join(d, 'heights.f32'))
    meta[name] = {'west': w, 'north': n, 'cols': cols, 'rows': rows, 'col4096': round((w + 180) / (4 * D)), 'row4096': round((90 - n) / (4 * D))}
    print(name, meta[name], 'bmng', len(bm), 's2', len(s2), 'height range', float(hgt.min()), float(hgt.max()), flush=True)
json.dump(meta, open(os.path.join(OUT, 'regions.json'), 'w'), indent=1)
