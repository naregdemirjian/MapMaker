# The whole Earth at 2.44 km (16,384 x 8,192, the app's 4,096 grid four times as fine): the Blue Marble Next
# Generation (NASA, GIBS WMS) and the Earth's heights (AWS Terrain Tiles, terrarium, zoom 6, where there is land).
# Public sources only; nothing about the user is sent.
#   python -I fetch_all.py <download folder> <earth-4096.f32>
import sys, os, io, math, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
OUT, E4 = sys.argv[1], sys.argv[2]
GW, GH = 16384, 8192; D = 360 / GW
os.makedirs(f'{OUT}/bm', exist_ok=True); os.makedirs(f'{OUT}/t6', exist_ok=True)
def get(url, path, tries=5):
    if os.path.exists(path) and os.path.getsize(path) > 0: return open(path, 'rb').read()
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'map-tool'})
            b = urllib.request.urlopen(req, timeout=180).read(); open(path + '.part', 'wb').write(b); os.replace(path + '.part', path); return b
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            print('retry', url[:100], e, file=sys.stderr, flush=True); time.sleep(2 + 4 * k)
        except Exception as e:
            print('retry', url[:100], e, file=sys.stderr, flush=True); time.sleep(2 + 4 * k)
    raise RuntimeError(url)
# 1. The Blue Marble: 8 x 4 pieces of 45 degrees, 2,048 pixels each way.
def bm(ab):
    a, b = ab; w = -180 + 45 * a; n = 90 - 45 * b
    return get(f'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&STYLES=&CRS=EPSG:4326&BBOX={n - 45},{w},{n},{w + 45}&WIDTH=2048&HEIGHT=2048&FORMAT=image/png&LAYERS=BlueMarble_NextGeneration', f'{OUT}/bm/{a}-{b}.png')
with ThreadPoolExecutor(4) as ex: list(ex.map(bm, [(a, b) for b in range(4) for a in range(8)]))
print('blue marble pieces done', flush=True)
if not os.path.exists(f'{OUT}/bm.u8'):
    big = np.zeros((GH, GW, 3), np.uint8)
    for b in range(4):
        for a in range(8):
            big[2048 * b:2048 * b + 2048, 2048 * a:2048 * a + 2048] = np.asarray(Image.open(f'{OUT}/bm/{a}-{b}.png').convert('RGB'))
    big.tofile(f'{OUT}/bm.u8'); del big
print('blue marble joined', flush=True)
# 2. The heights: terrarium tiles at zoom 6 wherever the Earth's 4,096 heights have land within the tile (or near it).
e4 = np.fromfile(E4, np.float32).reshape(2048, 4096)
land4 = e4 > -50
Z = 6; NT = 2 ** Z
def lat_of(y): return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / NT))))
want = []
for y in range(NT):
    n, s = lat_of(y), lat_of(y + 1)
    r0 = max(0, int((90 - n) / (180 / 2048)) - 2); r1 = min(2048, int((90 - s) / (180 / 2048)) + 3)
    for x in range(NT):
        c0 = max(0, int(x * 4096 / NT) - 2); c1 = min(4096, int((x + 1) * 4096 / NT) + 3)
        if land4[r0:r1, c0:c1].any(): want.append((x, y))
print('terrain tiles wanted', len(want), flush=True)
def t6(xy):
    x, y = xy
    return get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png', f'{OUT}/t6/{x}-{y}.png')
done = 0
with ThreadPoolExecutor(8) as ex:
    for _ in ex.map(t6, want):
        done += 1
        if done % 200 == 0: print('tiles', done, flush=True)
print('terrain tiles done', flush=True)
# 3. The heights on the 16,384 grid (bilinear in the Mercator tiles), whole metres; the sea where no tile was had.
if not os.path.exists(f'{OUT}/h.i16'):
    have = {xy for xy in want if os.path.exists(f'{OUT}/t6/{xy[0]}-{xy[1]}.png')}
    H = np.full((GH, GW), -1000, np.int16)
    ZP = 256 * NT
    lonc = -180 + (np.arange(GW) + 0.5) * D; X = (lonc + 180) / 360 * ZP - 0.5
    for y in range(NT):
        # rows of the 16,384 grid whose middles fall in this tile row (with one more for the bilinear read)
        n, s = lat_of(y), lat_of(y + 1)
        rows = np.arange(max(0, int((90 - n) / D) - 1), min(GH, int((90 - s) / D) + 2))
        latc = 90 - (rows + 0.5) * D
        ok = (latc < 85.05) & (latc > -85.05); rows = rows[ok]; latc = latc[ok]
        Y = (1 - np.log(np.tan(np.radians(latc)) + 1 / np.cos(np.radians(latc))) / math.pi) / 2 * ZP - 0.5
        sel = (Y >= 256 * y - 0.5) & (Y < 256 * (y + 1) - 0.5); rows = rows[sel]; Y = Y[sel]
        if not len(rows): continue
        # a strip of this tile row and the next, across the world
        strip = np.full((512 + 2, ZP), np.nan, np.float32)
        for yy in (y - 1, y, y + 1):
            if yy < 0 or yy >= NT: continue
            for x in range(NT):
                if (x, yy) not in have: continue
                im = np.asarray(Image.open(f'{OUT}/t6/{x}-{yy}.png').convert('RGB')).astype(np.float32)
                h = im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
                o = 256 * (yy - y + 1) - 255 + 1
                # strip row r holds tile row y-1's last row at 0 ... arrange: strip index = Ypix - (256*y - 1)
                r0 = 256 * yy - (256 * y - 1)
                a0, a1 = max(0, r0), min(strip.shape[0], r0 + 256)
                if a1 > a0: strip[a0:a1, 256 * x:256 * x + 256] = h[a0 - r0:a1 - r0]
        sy = Y - (256 * y - 1); y0 = np.floor(sy).astype(int); fy = (sy - y0)[:, None]
        x0 = np.floor(X).astype(int); fx = (X - x0)[None, :]; x0m = x0 % ZP; x1m = (x0 + 1) % ZP
        A = strip[y0][:, x0m]; B = strip[y0][:, x1m]; C = strip[y0 + 1][:, x0m]; Dd = strip[y0 + 1][:, x1m]
        v = A * (1 - fx) * (1 - fy) + B * fx * (1 - fy) + C * (1 - fx) * fy + Dd * fx * fy
        H[rows] = np.where(np.isfinite(v), np.clip(np.round(v), -12000, 9000), -1000).astype(np.int16)
    H.tofile(f'{OUT}/h.i16')
print('heights done', flush=True)
