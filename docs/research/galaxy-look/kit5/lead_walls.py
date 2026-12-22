# A lead, not a result (the parent session, after round 4): the dust seen close in M51 and M83 is a net: cream
# "scales" outlined by thin brown lines, stretched along the flow. A cloud field alone gives blobs. Here the dust is
# the walls of a foam of cells (unequal, pushed about, stretched along the flow) that stand upright through a thin
# gas layer, their strength given by a cloud field; seen from above over smooth cream light, beside M51 at the same
# scale (8 pc a cell). Three quick tries: thin shells round clusters gave streaks; cells in a thick layer gave
# mottle; this gave scales in kind (too even, no thick lanes, one direction). Numpy only, 10 s.
#   python3 lead_walls.py [key=value ...]      -> ../trials/R4-05-lead-walls-beside-M51.jpg
import numpy as np, time, sys, os
from PIL import Image
N, NZ, PC, DZ = 512, 10, 8.0, 12.0
t0 = time.time()
A = dict(stretch=3.0, ang=30.0, warp=0.22, sig=0.38, tilt=0.35, cells=(480.0, 200.0, 95.0), thick=(0.07, 0.06, 0.07), wgt=(1.0, 0.6, 0.35), tau=1.3, floor=0.02, seed=3)
for a in sys.argv[1:]:
    k, v = a.split('=')
    A[k] = v if isinstance(A[k], str) else (tuple(eval(v)) if isinstance(A[k], tuple) else type(A[k])(eval(v)))

def fbm2(seed, beta, lmax_pc, n=N):
    r = np.random.default_rng(seed); W = np.fft.rfft2(r.standard_normal((n, n)).astype(np.float32))
    ky = np.fft.fftfreq(n)[:, None]; kx = np.fft.rfftfreq(n)[None, :]; k = np.hypot(kx, ky) + 1e-9
    g = np.fft.irfft2(W * k ** (-beta / 2) * (1 - np.exp(-(k * lmax_pc / PC) ** 2)), s=(n, n)).astype(np.float32)
    return g / g.std()

def hash2(i, j, s):
    h = (i * 374761393 + j * 668265263 + s * 1274126177) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFFFF).astype(np.float32) / float(0x1000000)

def walls2(px, py, c, seed):
    x = px / c; y = py / c; ix = np.floor(x).astype(np.int64); iy = np.floor(y).astype(np.int64)
    d1 = np.full(x.shape, 9.0, np.float32); d2 = d1.copy()
    for ox in (-2, -1, 0, 1, 2):
        for oy in (-2, -1, 0, 1, 2):
            cx = ix + ox; cy = iy + oy
            keep = hash2(cx, cy, seed + 7) < 0.62                      # cells of unequal size: some seeds are missing
            sx = cx + hash2(cx, cy, seed); sy = cy + hash2(cx, cy, seed + 1)
            d = np.where(keep, np.hypot(x - sx, y - sy), 9.0).astype(np.float32)
            m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); d1 = np.where(m, d, d1)
    return d2 - d1

ax = (np.arange(N, dtype=np.float32) + 0.5) * PC
X, Y = np.meshgrid(ax, ax); z = ((np.arange(NZ) + 0.5 - NZ / 2) * DZ).astype(np.float32)
s = A['seed'] * 100
g = fbm2(s + 1, 2.8, 1500.0); g2 = fbm2(s + 6, 2.6, 300.0)
wx = fbm2(s + 2, 3.6, 1200.0); wy = fbm2(s + 3, 3.6, 1200.0); vx = fbm2(s + 4, 3.2, 250.0); vy = fbm2(s + 5, 3.2, 250.0)
tx = fbm2(s + 8, 3.0, 400.0); ty = fbm2(s + 9, 3.0, 400.0)
ca, sa = np.cos(np.radians(A['ang'])), np.sin(np.radians(A['ang']))
col = np.zeros((N, N), np.float32)
prof = np.exp(-0.5 * (z / 40.0) ** 2)
for l in range(NZ):
    tot = np.zeros((N, N), np.float32)
    for c, th, wg, n in zip(A['cells'], A['thick'], A['wgt'], range(9)):
        w1 = A['warp'] * c
        px = X + w1 * (wx + 0.6 * vx * min(1.0, 250.0 / c)) + A['tilt'] * z[l] * tx
        py = Y + w1 * (wy + 0.6 * vy * min(1.0, 250.0 / c)) + A['tilt'] * z[l] * ty
        qx = (ca * px + sa * py) / A['stretch']; qy = -sa * px + ca * py
        d = walls2(qx, qy, c, s + 10 * n)
        # a wall is strong where the cloud field is strong, and fades out elsewhere: the net keeps breaking
        tot += wg * np.exp(-(d / th) ** 2) * np.exp(0.8 * A['sig'] * (g2 if c < 300 else g))
    col += prof[l] * (A['floor'] + tot) * np.exp(A['sig'] * g)
print('walls %.1f s' % (time.time() - t0))
tau = A['tau'] * col / col.mean()
grad = 0.80 + 0.30 * (1 - Y / (N * PC))
out = np.zeros((N, N, 3), np.float32); cream = np.array([1.0, 0.88, 0.72])
for c, k in enumerate((0.70, 1.0, 1.40)):
    out[..., c] = cream[c] * grad * (0.34 + 0.66 * np.exp(-tau * k))
out *= 1 + 0.035 * np.random.default_rng(1).standard_normal((N, N, 1))
img = (np.clip(out, 0, 1) ** (1 / 1.8) * 255).astype(np.uint8)[::-1]
HERE = os.path.dirname(os.path.abspath(__file__)); sheet = Image.open(os.path.join(HERE, '..', 'r4-3-close.jpg')).convert('RGB'); w = sheet.width // 4
ref = np.asarray(sheet.crop((2 * w, 0, 3 * w, sheet.height - 40)))[40:552, 130:642]
Image.fromarray(np.concatenate([img, np.zeros((N, 8, 3), np.uint8), ref], 1)).save(os.path.join(HERE, '..', 'trials', 'R4-05-lead-walls-beside-M51.jpg'), quality=90)
print('done %.1f s' % (time.time() - t0))
