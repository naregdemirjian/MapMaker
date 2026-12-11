# The Earth's pieces for the finer pattern (D369): the band with the rule's part taken out ("the rest"), in pieces of
# 64 x 64 pixels of 2.44 km, square on the ground (laid east-west 1/cos(latitude) as wide in the grid), from clean wild
# land only; with what each is like at 10 km (the app's Sentinel-2 colour, the root of its height and how rough that is,
# its latitude), as a planet's map can say of its own places.
#   python -I pieces.py <download folder> <earth dump> <earth-4096.f32> <out folder>
import sys, json, numpy as np
from scipy import ndimage as nd
DL, DUMP, E4, OUT = sys.argv[1:5]
GW, GH = 16384, 8192; D = 360 / GW; W4, H4 = 4096, 2048; P = 64
def bits(n, d): return np.unpackbits(np.fromfile(f'{d}/{n}.bits', np.uint8))[:GW * GH].reshape(GH, GW).astype(bool)
clean = bits('clean', OUT)
band = np.memmap(f'{OUT}/band.f16', np.float16, 'r', shape=(GH, GW, 3))
H = np.memmap(f'{DL}/h.i16', np.int16, 'r', shape=(GH, GW))
s2 = np.fromfile(f'{DUMP}/photo.rgb', np.uint8).reshape(H4, W4, 3).astype(np.float32)
e4 = np.fromfile(E4, np.float32).reshape(H4, W4); hs4 = np.sqrt(np.maximum(e4, 0))
B2 = np.array(json.load(open(f'{OUT}/rule.json'))['L2'], np.float32)
def up_rows(c, f, rows):
    h, w = c.shape[:2]; y = (rows + 0.5) / f - 0.5; x = (np.arange(w * f) + 0.5) / f - 0.5
    y0 = np.clip(np.floor(y).astype(int), 0, h - 2); fy = np.clip(y - y0, 0, 1).reshape(-1, 1, *([1] * (c.ndim - 2)))
    x0 = np.floor(x).astype(int); fx = (x - x0).reshape(1, -1, *([1] * (c.ndim - 2))); x0m = x0 % w; x1m = (x0 + 1) % w
    return c[y0][:, x0m] * (1 - fx) * (1 - fy) + c[y0][:, x1m] * fx * (1 - fy) + c[y0 + 1][:, x0m] * (1 - fx) * fy + c[y0 + 1][:, x1m] * fx * fy
def fields(h, lat, dx, box):
    hz = np.maximum(h, 0); hs = np.sqrt(hz)
    hf = hs - nd.uniform_filter(hs, box, mode='nearest')
    gy, gx = np.gradient(hz, dx); gx = gx / np.maximum(0.05, np.cos(np.radians(lat)))[:, None]
    sl = np.sqrt(np.hypot(gx, gy)); slf = sl - nd.uniform_filter(sl, box, mode='nearest')
    lap = np.zeros_like(hz); lap[1:-1, 1:-1] = (hz[:-2, 1:-1] + hz[2:, 1:-1] + hz[1:-1, :-2] + hz[1:-1, 2:] - 4 * hz[1:-1, 1:-1]) / 1000
    lapf = lap - nd.uniform_filter(lap, box, mode='nearest')
    return np.stack([hf, slf * 10, np.sign(lapf) * np.sqrt(np.abs(lapf))], -1).astype(np.float32), hs
# The rest, by strips (once: kept in the out folder).
import os
have = os.path.exists(f'{OUT}/rest.f16')
rest = np.memmap(f'{OUT}/rest.f16', np.float16, 'r' if have else 'w+', shape=(GH, GW, 3))
for r in ([] if have else range(0, GH, 512)):
    m = 8; a0, a1 = max(0, r - m), min(GH, r + 512 + m)
    lat = 90 - (np.arange(a0, a1) + 0.5) * D
    F, hs = fields(H[a0:a1].astype(np.float32), lat, 2443.0, 5)
    s = slice(r - a0, r - a0 + 512); F = F[s]; hs = hs[s]
    C = up_rows(s2, 4, np.arange(r, r + 512)); latc = np.cos(np.radians(90 - (np.arange(r, r + 512) + 0.5) * D))
    ctx = np.concatenate([np.ones(C.shape[:2] + (1,), np.float32), C / 64, (hs / 30)[..., None], np.broadcast_to(latc[:, None, None], C.shape[:2] + (1,))], -1)
    X = (F[..., :, None] * ctx[..., None, :]).reshape(512, GW, -1)
    rest[r:r + 512] = (band[r:r + 512].astype(np.float32) - X @ B2).astype(np.float16)
if not have: rest.flush()
print('rest done', flush=True)
# The pieces: centres every 32 pixels north-south, every 32/cos east-west; clean for 97 % of the piece.
pieces, feats, where = [], [], []
oy = np.arange(P) - (P - 1) / 2
for rc in range(P // 2 + 8, int((90 + 60) / D) - P // 2, 32):
    # (The piece's rows rc - P/2 to rc + P/2 - 1, whole rows: its middle at row rc's top edge.)
    lat0 = 90 - rc * D; cosl = np.cos(np.radians(lat0))
    stepx = 32 / cosl; n = int(GW / stepx)
    rows = np.clip(rc - P // 2 + np.arange(P), 0, GH - 1)
    cl = clean[rows]; rs = rest[rows].astype(np.float32)
    for k in range(n):
        cx = k * stepx
        xs = cx + oy / cosl; x0 = np.floor(xs).astype(int); fx = (xs - x0)[None, :, None]
        a = np.take(cl, x0 % GW, axis=1)
        if a.mean() < 0.97: continue
        v = np.take(rs, x0 % GW, axis=1) * (1 - fx) + np.take(rs, (x0 + 1) % GW, axis=1) * fx
        # what it is like at 10 km: the 4,096 pixels within it
        r4 = np.clip((rows[::4] // 4), 0, H4 - 1); c4 = (x0[::4] // 4) % W4
        col = s2[r4][:, c4].reshape(-1, 3).mean(0); h4 = hs4[r4][:, c4]
        feats.append([*col, h4.mean(), h4.std(), cosl]); pieces.append(np.clip(np.round(v), -127, 127).astype(np.int8)); where.append((lat0, -180 + cx * D))
    if rc % 640 < 32: print('row', rc, len(pieces), flush=True)
pieces = np.array(pieces); feats = np.array(feats, np.float32); where = np.array(where, np.float32)
np.save(f'{OUT}/pieces.npy', pieces); np.save(f'{OUT}/feats.npy', feats); np.save(f'{OUT}/where.npy', where)
print('pieces', pieces.shape, 'rms', float(np.sqrt((pieces.astype(np.float32) ** 2).mean())))
