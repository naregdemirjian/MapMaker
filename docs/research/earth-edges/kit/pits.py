"""False holes of GEBCO_2026 in shallow seas by the coasts (Kuskokwim Bay 770 m, the Yellow River's mouth 492 m, Onega Bay 369 m, James Bay, the Jiangsu
shoals): deeper than 60 m in a shelf that is over -45 m nearly everywhere about it, in GEBCO itself and in the older sea floor, which has nothing of them;
and the four that are too large for that rule, by hand. A few of them are true (the tidal channels by Zhoushan): the older floor never had those either.
On cells of one minute. sea_mends.py asks `holes` (61 N to 61 S). For the far north's sea and the heights from afar, once each, the depth about a hole is
carried on over it:
python3 -I pits.py <gebco-mid.i16> <gebco-n.i16> <out .i16.npz of sea_mends.py (its older floor)> <the heights before D2000, 4096 x 2048 .i16> <heights .i16> <pole-n-sea .i16> <out folder>
  -> <out folder>/earth-4096.i16, <out folder>/pole-n-sea.i16; then mmt1.mts for each"""
import sys, math, numpy as np
from scipy.ndimage import label, find_objects, uniform_filter, gaussian_filter, binary_dilation, binary_propagation, map_coordinates
W, EIGHT = 21600, np.ones((3, 3), bool)
LARGE = ((-164.5, 59.5, -162.2, 60.15), (-82.3, 53.0, -81.0, 53.4), (143.2, -9.7, 144.1, -9.1), (114.9, 4.8, 115.4, 5.3))   # Kuskokwim Bay, James Bay by Akimiski, Torres Strait, Brunei Bay (west, south, east, north)
def lowest(f, h):                                      # GEBCO's lowest height in each cell
    g = np.memmap(f, dtype='<i2', mode='r').reshape(-1, W * 4); L = np.zeros((h, W), np.float32)
    for j in range(h): L[j] = np.asarray(g[4 * j:4 * j + 4]).astype(np.float32).reshape(4, W, 4).min(axis=(0, 2))
    return L
def holes(L, A, top, tell=None):                       # L: GEBCO's lowest, A: the older floor, from latitude `top` down -> the cells of the holes, their slopes too
    H = len(L); sea = L < 0; out = np.zeros((H, W), bool); core = np.zeros((H, W), bool)
    for r in range(0, H, 60):                          # (windows about as wide as high)
        a, b, e = max(0, r - 40), min(H, r + 100), min(H, r + 60); lat = math.radians(top - (r + e) / 120); wide = min(4001, int(38 / math.cos(lat))) | 1; f = lambda q: uniform_filter(q[a:b].astype(np.float32), (31, wide), mode=('nearest', 'wrap'))[r - a:e - a]
        n = np.maximum(f(sea), 1e-3); core[r:e] = sea[r:e] & (L[r:e] < -60) & (f(sea & (L > -45)) / n > 0.85) & (f(sea & (A > -45)) / n > 0.9)
    lb, _ = label(core, EIGHT)
    for k, o in enumerate(find_objects(lb), 1):
        m = lb[o] == k; y = top - (o[0].start + o[0].stop) / 120
        if A[o][m].min() < -35 or m.sum() * math.cos(math.radians(y)) < 2: continue
        out[o] |= m
        if tell: j, i = np.nonzero(m); q = int(np.argmin(L[o][m])); tell(float(L[o][m].min()), int(m.sum()), (o[1].start + i[q] + 0.5) / 60 - 180, top - (o[0].start + j[q] + 0.5) / 60, float(A[o][m].min()))
    for x0, y0, x1, y1 in LARGE:
        if y1 < top and y0 > top - H / 60: q = np.s_[round((top - y1) * 60):round((top - y0) * 60), round((x0 + 180) * 60):round((x1 + 180) * 60)]; out[q] |= sea[q] & (L[q] < -45) & (A[q] > -35)
    return binary_propagation(out, mask=sea & (L < -20) & (L < A - 8) & binary_dilation(out, EIGHT, 8), structure=EIGHT)
def over(L, m):                                        # the depth about the holes carried on over them
    ok = (L < 0) & ~binary_dilation(m, EIGHT, 1); z = L.copy()
    for s in (2, 4, 8, 16): c = gaussian_filter(ok.astype(np.float32), s, mode=('nearest', 'wrap')); r = ~ok & (c > 0.05); z[r] = (gaussian_filter(np.where(ok, z, 0), s, mode=('nearest', 'wrap')) / np.maximum(c, 1e-6))[r]; ok = ok | r
    return np.minimum(-1, z)
def put(a, lat, lon, L, m, top, rim):                     # into a grid whose cells lie at lat, lon: where a hole is, the depth carried on over it
    j, i = (top - lat) * 60 - 0.5, (lon + 180) * 60 - 0.5; r = binary_dilation(m, EIGHT, rim); at = np.clip(np.round(j), 0, len(L) - 1).astype(int); hit = (j > 0) & (j < len(L) - 1) & (a < 0); hit &= r[at, np.round(i).astype(int) % W]; z = over(L, m)
    b = a.copy(); v = map_coordinates(z, [j[hit], i[hit]], order=1, mode='nearest'); b[hit] = np.where(v > a[hit] + 3, np.minimum(-1, np.round(v)), a[hit]); return b, int((b != a).sum())
if __name__ == '__main__':
    mid, north, npz, before, now, pole, out = sys.argv[1:8]; q = []; say = lambda *a: q.append(a); lat = 90 - (np.arange(2048) + 0.5) * 180 / 2048; lon = (np.arange(4096) + 0.5) * 360 / 4096 - 180; B, a = (np.fromfile(f, dtype='<i2').reshape(2048, 4096).astype(np.int32) for f in (before, now)); LA, LO = np.meshgrid(lat, lon, indexing='ij')
    old = lambda top, h: map_coordinates(B.astype(np.float32), np.meshgrid((90 - top + (np.arange(h) + 0.5) / 60) / 180 * 2048 - 0.5, (np.arange(W) + 0.5) / W * 4096 - 0.5, indexing='ij'), order=1, mode='nearest')
    L, M = lowest(mid, 7320), lowest(north, 1860); m = holes(L, np.load(npz)['A'], 61, say); n = len(q); k = holes(M, old(90, 1860), 90, say); print(n, 'holes from 61 N to 61 S,', len(q) - n, 'from 59 N on'); [print('%5.0f m, %3d cells at %.2f %.2f | the older floor there %.0f' % v) for v in sorted(q) if v[0] < -100]
    b, c = put(a, LA, LO, L, m, 61, 8); b, d = put(b, LA, LO, M, k, 90, 8); b.astype('<i2').tofile(out + '/earth-4096.i16'); print('heights from afar', c, 'and', d, 'cells')
    p = np.fromfile(pole, dtype='<i2').reshape(2800, 2800).astype(np.int32); s = 2800; y, x = np.meshgrid(1 - (np.arange(s) + 0.5) * 2 / s, (np.arange(s) + 0.5) * 2 / s - 1, indexing='ij'); r = np.hypot(x, y) * math.tan(math.radians(15.5))
    c, d = put(p, 90 - np.degrees(np.arctan(r)) * 2, np.degrees(np.arctan2(x, y)), M, k, 90, 4); c.astype('<i2').tofile(out + '/pole-n-sea.i16'); print("the far north's sea", d, 'cells')
