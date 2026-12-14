# Do the Earth's river banks show in the finer band? Its mean beside the Natural Earth rivers, by distance, on wild land
# away from lakes and coasts, in dry and wet land.
import sys, numpy as np
from scipy import ndimage as nd
DL, DUMP, OUT = sys.argv[1:4]
GW, GH = 16384, 8192
def bits(n, d=DL): return np.unpackbits(np.fromfile(f'{d}/{n}.bits', np.uint8))[:GW * GH].reshape(GH, GW).astype(bool)
rivers = bits('rivers'); lakes = bits('lakes'); pw = bits('pwater'); land = bits('land')
wild4 = np.fromfile(f'{DUMP}/wild.u8', np.uint8).reshape(2048, 4096) > 0
rain4 = np.fromfile(f'{DUMP}/rain.f32', np.float32).reshape(2048, 4096)
print('rain percentiles on land', np.percentile(rain4[wild4], [10, 50, 90]))
band = np.memmap(f'{OUT}/band.f16', np.float16, 'r', shape=(GH, GW, 3))
# distance (px) from the rivers' belts, within 12 px; only in strips around the middle latitudes to save memory
out = {}
for r0 in range(1024, GH - 1536, 1024):
    sl = slice(r0, r0 + 1024)
    dist = nd.distance_transform_edt(~rivers[sl])
    wet = nd.binary_dilation(lakes[sl] | pw[sl], iterations=3) | nd.binary_dilation(~land[sl], iterations=5)
    wild = np.repeat(np.repeat(wild4[r0 // 4:(r0 + 1024) // 4], 4, 0), 4, 1)
    rain = np.repeat(np.repeat(rain4[r0 // 4:(r0 + 1024) // 4], 4, 0), 4, 1)
    b = band[sl].astype(np.float32); L = b.mean(-1); G = b[..., 1] - (b[..., 0] + b[..., 2]) / 2
    base = wild & ~wet & ~rivers[sl]
    for kind, sel in (('dry', rain < 400), ('wet', rain >= 400)):
        for lo, hi in ((0, 1.5), (1.5, 2.5), (2.5, 3.5), (3.5, 5.5), (5.5, 8.5), (8.5, 12.5)):
            m = base & sel & (dist > lo) & (dist <= hi)
            k = (kind, lo, hi); s = out.setdefault(k, [0, 0.0, 0.0])
            s[0] += m.sum(); s[1] += L[m].sum(); s[2] += G[m].sum()
for (kind, lo, hi), (n, sl_, sg) in sorted(out.items()):
    print(f'{kind} {lo:4.1f}-{hi:4.1f} px from the belt: n {n:8d}  luminance {sl_ / max(1, n):+.2f}  green {sg / max(1, n):+.2f}')
