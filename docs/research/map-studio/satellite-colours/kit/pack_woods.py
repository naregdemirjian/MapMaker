# The woods' share at 2.4 km (D4007), for the middle distance: from the land cover's cells of 2 km (the far picture's
# and the other parts are at 4.9 km), as 32 grey tiles of 2,048 x 2,048: data/terrain/mapcolour/woods-<x>-<y>.webp
#   python3 -I pack_woods.py <scratch folder> <out folder> [quality, 80] [the blur in cells of 2 km, 0.7]
# (D4013: the blur 0.7 cells, before 1.3: the woods' patches keep the shapes the land cover's 2 km cells give them.)
import sys, os
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image
W, OUT = sys.argv[1].rstrip('/'), sys.argv[2].rstrip('/')
TW, TH, T = 16384, 8192, 2048
ss = lambda a, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((a - lo) / (hi - lo), 0, 1))
L = W + '/l1/world8192/'
u8 = lambda n: np.fromfile(L + n, dtype=np.uint8).reshape(4096, 8192).astype(np.float32) / 255
kind = np.load(W + '/l1/world.npz')['kind5']                                # 20,480 x 10,240
woody = gaussian_filter(np.isin(kind, [1, 2, 3, 4, 5]).astype(np.float32), float(sys.argv[4]) if len(sys.argv) > 4 else 0.7, mode=('nearest', 'wrap'))
land = gaussian_filter((kind < 17).astype(np.float32), 0.7, mode=('nearest', 'wrap')); del kind
coarse = np.minimum(1, u8('rain.u8') + u8('mixed.u8') + u8('conif.u8')); plants = u8('plants.u8')
out = np.zeros((TH, TW), dtype=np.uint8)
for y0 in range(0, TH, 1024):                                                # in strips, to keep the memory small
    lat = 90 - (np.arange(y0, y0 + 1024) + 0.5) * 180 / TH; lon = -180 + (np.arange(TW) + 0.5) * 360 / TW
    at = lambda a: map_coordinates(a, np.meshgrid((90 - lat) * a.shape[0] / 180 - 0.5, (lon + 180) * a.shape[1] / 360 - 0.5, indexing='ij'), order=1, mode='grid-wrap')
    w, l, c, p = at(woody), at(land), at(coarse), at(plants)
    w = np.where(l > 0.02, w / np.maximum(l, 0.02), c) * ss(l, 0.02, 0.3) + c * (1 - ss(l, 0.02, 0.3))   # water takes the land's around
    w = np.minimum(1, w + 1e-3) ** 0.8 * ss(p, 0.2, 0.5) * 0.96             # the rule's share (woodsShare in mapcolour.ts)
    w = w + 0.5 * (ss(w, 0.15, 0.85) - w)                                    # edges a little firmer
    out[y0:y0 + 1024] = np.clip(w * 255 + 0.5, 0, 255).astype(np.uint8)
os.makedirs(OUT, exist_ok=True); total = 0
for ty in range(4):
    for tx in range(8):
        f = f'{OUT}/woods-{tx}-{ty}.webp'; Image.fromarray(out[ty * T:(ty + 1) * T, tx * T:(tx + 1) * T]).save(f, 'WEBP', quality=int(sys.argv[3]) if len(sys.argv) > 3 else 80, method=6); total += os.path.getsize(f)
print('tiles 32 bytes', total)
out.tofile(W + '/parts/woods16384.u8')
