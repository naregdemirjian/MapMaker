# How strongly the Earth's fine colour pattern (photograph fine less our colours fine) follows rivers, lakes, valleys
# and slopes: the effect sizes (of 255) the tie would have to bring, wild land, |lat| < 60.
#   contrasts.py <dump> <earth heights f32>
import numpy as np, sys
from scipy import ndimage as nd
D, HF = sys.argv[1], sys.argv[2]
W, H = 4096, 2048
def rd(n, t, c=1): a = np.fromfile(f'{D}/{n}', t); return a.reshape(H, W, c) if c > 1 else a.reshape(H, W)
photo = rd('photo.rgb', np.uint8, 3).astype(np.float32); ours = rd('ground.rgb', np.uint8, 3).astype(np.float32)
wild = rd('wild.u8', np.uint8) > 0; cor = rd('corridor.u8', np.uint8).astype(np.float32) / 255
kind = rd('kind.u8', np.uint8); X = rd('inputs.f32', np.float32, 8)
import json; kinds = json.load(open(f'{D}/kinds.json')); LAKE = kinds.index('lake')
h = np.fromfile(HF, np.float32).reshape(H, W); land = h > 0
def box(a, r): return nd.uniform_filter(a.astype(np.float64), size=2 * r + 1, mode=('nearest', 'wrap')).astype(np.float32)
def soft(a): return box(box(box(a, 2), 2), 2)
lw = soft(land.astype(np.float32))
def fine(a):
    m = np.where(land, a, 0).astype(np.float32)
    return np.where(land, a - soft(m) / np.maximum(lw, 1e-3), 0).astype(np.float32)
R = np.stack([fine(photo[..., c]) - fine(ours[..., c]) for c in range(3)], -1)
P = np.stack([fine(photo[..., c]) for c in range(3)], -1); O = np.stack([fine(ours[..., c]) for c in range(3)], -1)
L = lambda a: a.mean(-1); G = lambda a: a[..., 1] - (a[..., 0] + a[..., 2]) / 2
lat = 90 - (np.arange(H) + 0.5) / H * 180; LAT = np.repeat(lat[:, None], W, 1); wt = np.cos(np.radians(LAT))
lake = kind == LAKE
base = wild & land & ~lake & (np.abs(LAT) < 60) & np.isfinite(X[..., 2])
dry = base & (X[..., 2] < np.log10(0.5)); wet = base & (X[..., 2] >= np.log10(0.5))
rms = np.sqrt(np.average((R[base] ** 2).mean(-1), weights=wt[base]))
print(f'residual rms on wild land {rms:.2f} of 255; pixels {base.sum()}')
def mean(a, m): return float(np.average(a[m], weights=wt[m])) if m.sum() else float('nan')
# Rivers: within a belt (a third of a pixel or more) against the ring 2 to 4 pixels from any belt.
inb = cor >= 1 / 3; d = nd.distance_transform_edt(~(cor > 0)); ring = (d >= 2) & (d <= 4)
for nm, m in (('dry', dry), ('wet', wet)):
    a, b = m & inb, m & ring
    print(f'rivers {nm}: belt {a.sum()} px, ring {b.sum()} px | residual L {mean(L(R), a) - mean(L(R), b):+.2f} G {mean(G(R), a) - mean(G(R), b):+.2f} | photo L {mean(L(P), a) - mean(L(P), b):+.2f} G {mean(G(P), a) - mean(G(P), b):+.2f} | ours L {mean(L(O), a) - mean(L(O), b):+.2f} G {mean(G(O), a) - mean(G(O), b):+.2f}')
    for lo, hi in ((1 / 3, 2 / 3), (2 / 3, 1.01)):
        a2 = m & (cor >= lo) & (cor < hi)
        print(f'   belt share {lo:.2f}-{hi:.2f}: {a2.sum()} px, residual L {mean(L(R), a2) - mean(L(R), b):+.2f} G {mean(G(R), a2) - mean(G(R), b):+.2f}')
# Lakes: shores (1 pixel from a lake) against 3 to 5 pixels away.
dl = nd.distance_transform_edt(~lake)
for nm, m in (('dry', dry), ('wet', wet)):
    a, b = m & (dl <= 1.5), m & (dl >= 3) & (dl <= 5)
    print(f'lake shores {nm}: {a.sum()} px | residual L {mean(L(R), a) - mean(L(R), b):+.2f} G {mean(G(R), a) - mean(G(R), b):+.2f} | photo L {mean(L(P), a) - mean(L(P), b):+.2f} G {mean(G(P), a) - mean(G(P), b):+.2f}')
# Valleys and ridges: the fine part of the heights' square root, and slope, on rough land (relief in 50 km over 600 m).
hz = np.maximum(h, 0); hf = fine(np.sqrt(hz)); rel = nd.maximum_filter(hz, 5, mode=('nearest', 'wrap')) - nd.minimum_filter(hz, 5, mode=('nearest', 'wrap'))
gy, gx = np.gradient(hz, 9780.0); gx = gx / np.maximum(0.05, np.cos(np.radians(LAT))); slope = np.hypot(gx, gy)
for nm, m in (('rough >=600 m', base & (rel >= 600)), ('hilly 150-600 m', base & (rel >= 150) & (rel < 600)), ('rough, dry', dry & (rel >= 600)), ('rough, wet', wet & (rel >= 600))):
    for fn, f in (('fine height', hf), ('slope', slope)):
        x = f[m]; w = wt[m]; x = (x - np.average(x, weights=w)); sd = np.sqrt(np.average(x * x, weights=w))
        out = []
        for lab, y in (('L', L(R)[m]), ('G', G(R)[m]), ('photoL', L(P)[m])):
            y = y - np.average(y, weights=w); beta = np.sum(w * x * y) / np.sum(w * x * x); r = np.sum(w * x * y) / np.sqrt(np.sum(w * x * x) * np.sum(w * y * y))
            out.append(f'{lab} {beta * sd:+.2f}/sd (r {r:+.3f})')
        print(f'{nm:16s} {fn:12s} {m.sum():7d} px: ' + ', '.join(out))
