# Rivers in dry land on the Earth at 10 km: the photograph's belts, wild and farmed, against ours; where they are.
import numpy as np, sys, json
from scipy import ndimage as nd
D, HF = sys.argv[1], sys.argv[2]
W, H = 4096, 2048
def rd(n, t, c=1): a = np.fromfile(f'{D}/{n}', t); return a.reshape(H, W, c) if c > 1 else a.reshape(H, W)
photo = rd('photo.rgb', np.uint8, 3).astype(np.float32); ours = rd('ground.rgb', np.uint8, 3).astype(np.float32)
wild = rd('wild.u8', np.uint8) > 0; cor = rd('corridor.u8', np.uint8).astype(np.float32) / 255
kind = rd('kind.u8', np.uint8); X = rd('inputs.f32', np.float32, 8); kinds = json.load(open(f'{D}/kinds.json')); LAKE = kinds.index('lake')
h = np.fromfile(HF, np.float32).reshape(H, W); land = (h > 0) & (kind != LAKE)
lat = 90 - (np.arange(H) + 0.5) / H * 180; LAT = np.repeat(lat[:, None], W, 1); lon = (np.arange(W) + 0.5) / W * 360 - 180; LON = np.repeat(lon[None, :], H, 0)
base = land & (np.abs(LAT) < 60) & np.isfinite(X[..., 2]); dry = base & (X[..., 2] < np.log10(0.5))
inb = cor >= 1 / 3; d = nd.distance_transform_edt(~(cor > 0)); ring = (d >= 2) & (d <= 4)
L = lambda a: a.mean(-1); G = lambda a: a[..., 1] - (a[..., 0] + a[..., 2]) / 2
for nm, w in (('wild', wild), ('farmed or towns', ~wild)):
    a = dry & inb & w; b = dry & ring & w
    print(f'{nm:16s} dry belts {a.sum():6d} px: photo {photo[a].mean(0).round(0)} ring {photo[b].mean(0).round(0)} | contrast photo L {L(photo)[a].mean() - L(photo)[b].mean():+.1f} G {G(photo)[a].mean() - G(photo)[b].mean():+.1f} | ours L {L(ours)[a].mean() - L(ours)[b].mean():+.1f} G {G(ours)[a].mean() - G(ours)[b].mean():+.1f}')
# Where the wild dry belts lie: by 10-degree boxes, the largest groups.
a = dry & inb & wild; ys, xs = np.nonzero(a); keys = {}
for y, x in zip(ys, xs): k = (int(LON[y, x] // 10 * 10), int(LAT[y, x] // 10 * 10)); keys[k] = keys.get(k, 0) + 1
print('wild dry belts by 10-degree box (lon, lat): ' + ', '.join(f'{k}: {v}' for k, v in sorted(keys.items(), key=lambda kv: -kv[1])[:14]))
a = dry & inb & ~wild; ys, xs = np.nonzero(a); keys = {}
for y, x in zip(ys, xs): k = (int(LON[y, x] // 10 * 10), int(LAT[y, x] // 10 * 10)); keys[k] = keys.get(k, 0) + 1
print('farmed dry belts by box: ' + ', '.join(f'{k}: {v}' for k, v in sorted(keys.items(), key=lambda kv: -kv[1])[:10]))
