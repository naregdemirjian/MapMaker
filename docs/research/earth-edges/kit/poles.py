"""The heights of both polar caps on even cells (azimuthal stereographic, about 2.5 km), for the close look (D2000):
from GEBCO_2026 (gebco.py) and, for what is land and floating ice around Antarctica, the SCAR Antarctic Digital Database's outline
(polar_masks.py's south.u8).
Two planes for each pole, N x N int16 (metres), written to <work>/pole-<n|s>-<land|sea>.i16:
  land  the mean height of the land (the ice's surface, the floating shelves too) in the cell, spread a little over the coast; 0 far from land
  sea   the mean depth of the sea floor in the cell; carried on smoothly under the land, so that nothing of the land mixes in at the coast
A place of longitude l and latitude b (from its pole) lies at column (1 + r sin l) N / 2, row (1 - r cos l) N / 2, r = tan((90 - |b|) / 2) / tan(31 / 2).
usage: python3 -I poles.py <work folder> [N, 2800]"""
import sys, time
import numpy as np
from pyproj import Transformer
from scipy.ndimage import gaussian_filter, map_coordinates
w = sys.argv[1].rstrip('/'); N = int(sys.argv[2]) if len(sys.argv) > 2 else 2800
EDGE = 31.0; T = np.tan(np.radians(EDGE / 2)); Q = 5; W = 86400; t0 = time.time()
surf = {'n': np.memmap(w + '/gebco-n.i16', dtype='<i2', mode='r').reshape(-1, W), 's': np.memmap(w + '/gebco-s.i16', dtype='<i2', mode='r').reshape(-1, W)}
under = np.memmap(w + '/gebco-sub.i16', dtype='<i2', mode='r').reshape(-1, W); M = 17000; codes = np.memmap(w + '/south.u8', dtype=np.uint8, mode='r', shape=(M, M))
to3031 = Transformer.from_crs(4326, 3031, always_xy=True)
def fill(a, n):                                    # cells with nothing in them carried on smoothly from what is around (pull and push over a pyramid)
    P = -(-N // 256) * 256; q = np.zeros((P, P), dtype=np.float32); k = q.copy(); q[:N, :N] = np.where(n > 0, a, 0); k[:N, :N] = n > 0
    lv = [(q, k)]
    while lv[-1][0].shape[0] > 11:
        q, k = lv[-1]; m = q.shape[0] // 2; f = lambda t: t.reshape(m, 2, m, 2).sum(axis=(1, 3)); ks = f(k); lv.append((np.where(ks > 0, f(q * k) / np.maximum(ks, 1e-6), 0), np.minimum(1, ks)))
    v = gaussian_filter(lv[-1][0] * lv[-1][1], 2, mode='nearest') / np.maximum(gaussian_filter(lv[-1][1], 2, mode='nearest'), 1e-6)
    for q, k in lv[-2::-1]:
        u = map_coordinates(v, np.meshgrid(*[(np.arange(q.shape[0]) + 0.5) / 2 - 0.5] * 2, indexing='ij'), order=1, mode='nearest'); v = np.where(k > 0, q, gaussian_filter(np.where(k > 0, q, u), 1.0, mode='nearest'))
    return v[:N, :N]
for pole in 'ns':
    g = surf[pole]; top = 90.0 if pole == 'n' else -59.0; rows = g.shape[0]
    sl, nl, ss_, ns = (np.zeros((N, N), dtype=np.float32) for _ in range(4))
    c = (np.arange(N * Q) + 0.5) / Q * 2 / N - 1
    for y0 in range(0, N, 140):
        Y = -c[y0 * Q:(y0 + 140) * Q][:, None]; X = c[None, :]
        lon = np.degrees(np.arctan2(X, Y)); lat = 90 - 2 * np.degrees(np.arctan(np.hypot(X, Y) * T))
        if pole == 's': lat = -lat
        ok = np.abs(lat) > 59.002
        j = np.clip(np.floor((top - lat) * 240).astype(np.int32), 0, rows - 1); i = np.floor((lon + 180) * 240).astype(np.int32) % W
        h = np.asarray(g[j[ok].min():j[ok].max() + 1])[j[ok] - j[ok].min(), i[ok]].astype(np.float32) if ok.any() else np.zeros(0, dtype=np.float32)
        land = h > 0; dep = h.copy()
        if pole == 's':
            la, lo = lat[ok], np.broadcast_to(lon, lat.shape)[ok]; x, y = to3031.transform(lo, la)
            a = np.clip(((x + M * 200) / 400).astype(np.int32), 0, M - 1); b = np.clip(((M * 200 - y) / 400).astype(np.int32), 0, M - 1); k = codes[b, a] > 0
            land = np.where(la < -60, k, land)
            gone = ~land & (h >= 0) & (la > -78.99); dep[gone] = under[np.clip(((-59 - la[gone]) * 240).astype(np.int32), 0, under.shape[0] - 1), i[ok][gone]]
        for (S_, C_), use, val in (((sl, nl), land & (h > 0), h), ((ss_, ns), ~land & (dep < 0), dep)):
            v = np.zeros(lat.shape, dtype=np.float32); m = np.zeros(lat.shape, dtype=np.float32); v[ok] = np.where(use, val, 0); m[ok] = use
            r = v.shape[0] // Q; S_[y0:y0 + r] = v.reshape(r, Q, N, Q).sum(axis=(1, 3)); C_[y0:y0 + r] = m.reshape(r, Q, N, Q).sum(axis=(1, 3))
    A = np.where(nl > 0, sl / np.maximum(nl, 1), 0); B = np.where(ns > 0, ss_ / np.maximum(ns, 1), 0)
    near = gaussian_filter((nl > 0).astype(np.float32), 2.0, mode='constant') > 0.02
    A = np.where(near, fill(A, nl), 0); B = np.minimum(-1, fill(B, ns))
    for name, a in (('land', A), ('sea', B)): np.round(a).astype('<i2').tofile(f'{w}/pole-{pole}-{name}.i16')
    print(pole, 'cells with land', int((nl > 0).sum()), 'with sea', int((ns > 0).sum()), 'highest', round(float(A.max())), 'deepest', round(float(B.min())), round(time.time() - t0), 's', flush=True)
