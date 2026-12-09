# The finer band (what a photograph has at 2.44 km beyond its 10 km pixels) in the test regions: its strength on wild
# land, and how much of it is the photograph's own sun on the relief (hillshade of the Earth's heights, best sun).
#   python -I band.py <regions folder> <earth dump (4096)>
import sys, json, numpy as np
from PIL import Image
from scipy import ndimage as nd
R, DUMP = sys.argv[1], sys.argv[2]
meta = json.load(open(f'{R}/regions.json'))
W4, H4 = 4096, 2048
wild4 = np.fromfile(f'{DUMP}/wild.u8', np.uint8).reshape(H4, W4) > 0
kind4 = np.fromfile(f'{DUMP}/kind.u8', np.uint8).reshape(H4, W4); kinds = json.load(open(f'{DUMP}/kinds.json')); LAKE = kinds.index('lake')
def up4(a, m):  # the region's cells of the 4,096 grid, each repeated 4 x 4
    r0, c0 = m['row4096'], m['col4096']; rows, cols = m['rows'] // 4, m['cols'] // 4
    return np.repeat(np.repeat(a[r0:r0 + rows, c0:c0 + cols], 4, 0), 4, 1)
def coarse_up(img):  # each 4 x 4 block's mean, then read bilinearly at the fine pixels' middles
    h, w = img.shape[:2]; c = img.reshape(h // 4, 4, w // 4, 4, -1).mean((1, 3))
    y = (np.arange(h) + 0.5) / 4 - 0.5; x = (np.arange(w) + 0.5) / 4 - 0.5
    y0 = np.clip(np.floor(y).astype(int), 0, h // 4 - 2); x0 = np.clip(np.floor(x).astype(int), 0, w // 4 - 2)
    fy = np.clip(y - y0, 0, 1)[:, None, None]; fx = np.clip(x - x0, 0, 1)[None, :, None]
    a = c[y0][:, x0]; b = c[y0][:, x0 + 1]; cc = c[y0 + 1][:, x0]; d = c[y0 + 1][:, x0 + 1]
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + cc * (1 - fx) * fy + d * fx * fy
def hillshade(h, lat, az, el, dx):
    gy, gx = np.gradient(h, dx); gx = gx / np.cos(np.radians(lat))[:, None]
    # slope components toward east (gx) and south (gy grows southward since rows go south)
    azr, elr = np.radians(az), np.radians(el)
    sx, sy = np.sin(azr) * np.cos(elr), -np.cos(azr) * np.cos(elr)  # sun direction east, south components (az from north, clockwise)
    nz = 1 / np.sqrt(1 + gx * gx + gy * gy); nx = -gx * nz; ny = gy * nz  # normal's east and south components (rows southward: dh/dsouth = gy)
    return nx * sx + ny * sy + nz * np.sin(elr)
print(f'{"region":9s} {"photo":5s} {"wild px":>8s} {"band rms":>8s} | rough land: {"r best":>6s} {"az":>4s} {"band r2":>7s} {"rms":>5s} | smooth r2')
for name, m in meta.items():
    d = f'{R}/{name}'; h = np.fromfile(f'{d}/heights.f32', np.float32).reshape(m['rows'], m['cols'])
    lat = m['north'] - (np.arange(m['rows']) + 0.5) * 360 / 16384
    wild = up4(wild4, m) & (up4(kind4, m) != LAKE) & (h > 0)
    rel = nd.maximum_filter(h, 9) - nd.minimum_filter(h, 9)  # relief within about 20 km
    for ph in ('bmng', 's2'):
        img = np.asarray(Image.open(f'{d}/{ph}.png').convert('RGB')).astype(np.float32)
        band = img - coarse_up(img); L = band.mean(-1)
        rms = np.sqrt((band[wild] ** 2).mean())
        best = (0, 0)
        hs_f = None
        for az in range(0, 360, 15):
            hs = hillshade(h, lat, az, 40, 2443.0); hsf = hs - coarse_up(hs[..., None])[..., 0]
            m2 = wild & (rel > 600)
            if m2.sum() < 1000: break
            r = np.corrcoef(L[m2], hsf[m2])[0, 1]
            if abs(r) > abs(best[0]): best = (r, az); hs_f = hsf
        m2 = wild & (rel > 600); m3 = wild & (rel < 150)
        if m2.sum() >= 1000:
            r2s = np.corrcoef(L[m3], hs_f[m3])[0, 1] ** 2 if m3.sum() > 1000 else float('nan')
            rmsr = np.sqrt((band[m2] ** 2).mean())
            print(f'{name:9s} {ph:5s} {wild.sum():8d} {rms:8.2f} | {best[0]:+6.3f} {best[1]:4d} {best[0] ** 2:7.3f} {rmsr:5.1f} | {r2s:.3f}  (rough px {m2.sum()})')
        else:
            print(f'{name:9s} {ph:5s} {wild.sum():8d} {rms:8.2f} | (little rough land)')
