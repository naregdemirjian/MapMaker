# The finer band of the whole Earth (what the Blue Marble has at 2.44 km beyond its 10 km pixels), the fields of the
# land's fine shape at 2.44 km (L2) and 4.89 km (L4), and the rule that ties the band to them (D369).
#   python -I band_all.py <download folder> <earth dump (4,096)> <earth-4096.f32> <out folder>
import sys, json, os, numpy as np
from scipy import ndimage as nd
DL, DUMP, E4, OUT = sys.argv[1:5]
os.makedirs(OUT, exist_ok=True)
GW, GH = 16384, 8192; D = 360 / GW; W4, H4 = 4096, 2048
def bits(n): return np.unpackbits(np.fromfile(f'{DL}/{n}.bits', np.uint8))[:GW * GH].reshape(GH, GW).astype(bool)
bm = np.memmap(f'{DL}/bm.u8', np.uint8, 'r', shape=(GH, GW, 3))
H = np.memmap(f'{DL}/h.i16', np.int16, 'r', shape=(GH, GW))
s2 = np.fromfile(f'{DUMP}/photo.rgb', np.uint8).reshape(H4, W4, 3).astype(np.float32)
e4 = np.fromfile(E4, np.float32).reshape(H4, W4)
# Pixels the rule is learned on and pieces taken from (clean.py).
clean = np.unpackbits(np.fromfile(f'{OUT}/clean.bits', np.uint8))[:GW * GH].reshape(GH, GW).astype(bool)
print('clean share of the grid', clean.mean(), flush=True)
def up_bilinear(c, f, rows=None):
    # a picture of blocks (each f x f pixels) read bilinearly at the fine pixels' middles (round the world in x)
    h, w = c.shape[:2]; Hf, Wf = h * f, w * f
    y = (np.arange(Hf) + 0.5) / f - 0.5 if rows is None else (rows + 0.5) / f - 0.5
    x = (np.arange(Wf) + 0.5) / f - 0.5
    y0 = np.clip(np.floor(y).astype(int), 0, h - 2); fy = np.clip(y - y0, 0, 1)
    x0 = np.floor(x).astype(int); fx = x - x0; x0m = x0 % w; x1m = (x0 + 1) % w
    fy = fy.reshape(-1, 1, *([1] * (c.ndim - 2))); fx = fx.reshape(1, -1, *([1] * (c.ndim - 2)))
    a = c[y0][:, x0m]; b = c[y0][:, x1m]; cc = c[y0 + 1][:, x0m]; d = c[y0 + 1][:, x1m]
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + cc * (1 - fx) * fy + d * fx * fy
# The Blue Marble's 10 km means (the app's 4,096 pixels), its band beyond them, by strips.
blocks = np.zeros((H4, W4, 3), np.float32)
for r in range(0, GH, 512):
    blocks[r // 4:(r + 512) // 4] = bm[r:r + 512].astype(np.float32).reshape(128, 4, W4, 4, 3).mean((1, 3))
if not os.path.exists(f'{OUT}/band.f16'):
    band = np.memmap(f'{OUT}/band.f16', np.float16, 'w+', shape=(GH, GW, 3))
    for r in range(0, GH, 512):
        band[r:r + 512] = (bm[r:r + 512].astype(np.float32) - up_bilinear(blocks, 4, np.arange(r, r + 512))).astype(np.float16)
    band.flush(); print('band done', flush=True)
band = np.memmap(f'{OUT}/band.f16', np.float16, 'r', shape=(GH, GW, 3))
# The fields of the fine shape (high-passed by a box of about 12 km), at L2 and at L4 (the heights' 2 x 2 means).
def fields(h, lat, dx, box):
    hz = np.maximum(h, 0); hs = np.sqrt(hz)
    hf = hs - nd.uniform_filter(hs, box, mode='nearest')
    gy, gx = np.gradient(hz, dx); gx = gx / np.maximum(0.05, np.cos(np.radians(lat)))[:, None]
    sl = np.sqrt(np.hypot(gx, gy)); slf = sl - nd.uniform_filter(sl, box, mode='nearest')
    lap = np.zeros_like(hz); lap[1:-1, 1:-1] = (hz[:-2, 1:-1] + hz[2:, 1:-1] + hz[1:-1, :-2] + hz[1:-1, 2:] - 4 * hz[1:-1, 1:-1]) / 1000
    lapf = lap - nd.uniform_filter(lap, box, mode='nearest')
    return np.stack([hf, slf * 10, np.sign(lapf) * np.sqrt(np.abs(lapf))], -1).astype(np.float32), hs
rng = np.random.default_rng(1)
samples = {2: [], 4: []}
for r in range(0, GH, 512):
    m = 8; a0, a1 = max(0, r - m), min(GH, r + 512 + m)
    lat = 90 - (np.arange(a0, a1) + 0.5) * D
    h2 = H[a0:a1].astype(np.float32)
    F2, hs2 = fields(h2, lat, 2443.0, 5)
    s = slice(r - a0, r - a0 + 512)
    # L2 samples: clean pixels, about one in 30
    cl = clean[r:r + 512]; ys, xs = np.nonzero(cl)
    if len(ys):
        pick = rng.random(len(ys)) < 1 / 30; ys, xs = ys[pick], xs[pick]
        ctx_col = up_bilinear(s2, 4, r + ys)[np.arange(len(ys)), xs] if False else None
        samples[2].append((r + ys, xs, F2[s][ys, xs], hs2[s][ys, xs], band[r:r + 512][ys, xs].astype(np.float32)))
    # L4: the heights' and the band's 2 x 2 means
    h4 = h2.reshape((a1 - a0) // 2, 2, GW // 2, 2).mean((1, 3)); lat4 = 90 - (np.arange(a0 // 2, a1 // 2) + 0.5) * 2 * D
    F4, hs4 = fields(h4, lat4, 4886.0, 3)
    s4 = slice((r - a0) // 2, (r - a0) // 2 + 256)
    b4 = band[r:r + 512].astype(np.float32).reshape(256, 2, GW // 2, 2, 3).mean((1, 3))
    cl4 = clean[r:r + 512].reshape(256, 2, GW // 2, 2).all((1, 3)); ys, xs = np.nonzero(cl4)
    if len(ys):
        pick = rng.random(len(ys)) < 1 / 8; ys, xs = ys[pick], xs[pick]
        samples[4].append((r // 2 + ys, xs, F4[s4][ys, xs], hs4[s4][ys, xs], b4[ys, xs]))
    if r % 2048 == 0: print('strip', r, flush=True)
# The context of each sample: the app's 10 km colour (the Sentinel-2 picture, read bilinearly), its root height, latitude.
for L, f in ((2, 4), (4, 2)):
    rows = np.concatenate([a[0] for a in samples[L]]); cols = np.concatenate([a[1] for a in samples[L]])
    F = np.concatenate([a[2] for a in samples[L]]); HS = np.concatenate([a[3] for a in samples[L]]); B = np.concatenate([a[4] for a in samples[L]])
    y = (rows + 0.5) / f - 0.5; x = (cols + 0.5) / f - 0.5
    y0 = np.clip(np.floor(y).astype(int), 0, H4 - 2); fy = np.clip(y - y0, 0, 1)[:, None]; x0 = np.floor(x).astype(int); fx = (x - x0)[:, None]
    C = s2[y0, x0 % W4] * (1 - fx) * (1 - fy) + s2[y0, (x0 + 1) % W4] * fx * (1 - fy) + s2[y0 + 1, x0 % W4] * (1 - fx) * fy + s2[y0 + 1, (x0 + 1) % W4] * fx * fy
    lat = 90 - (rows + 0.5) * D * (4 // f)
    np.savez_compressed(f'{OUT}/samples-L{L}.npz', rows=rows, cols=cols, F=F, HS=HS, B=B, C=C, lat=lat)
    print('L', L, 'samples', len(rows), flush=True)
