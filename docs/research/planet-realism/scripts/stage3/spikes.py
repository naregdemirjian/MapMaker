# (D350) Land above the mean of the 240 km round it, and a picture's highest peaks with the row of heights through
# each (km), for whole pictures of heights (4,096 x 2,048, int16).   spikes.py <heights.i16>
import sys, numpy as np
from scipy import ndimage as ndi
h = np.fromfile(sys.argv[1], '<i2').reshape(2048, 4096).astype(np.float32)
lat = (0.5 - (np.arange(2048) + 0.5) / 2048) * 180
# The mean of about 240 km round each pixel (24 pixels; wider in longitude by 1/cos lat is skipped: within 60 deg only).
m = ndi.uniform_filter(np.maximum(h, 0), 24, mode='wrap')
ok = (h > 0) & (np.abs(lat)[:, None] < 60)
d = h - m
for t in (5000, 6000, 7000, 8000):
    s = ok & (h > t)
    if s.sum(): print(f'above {t}: {s.sum()} pixels; their 240 km mean: median {np.median(m[s]):.0f}, they stand above it by median {np.median(d[s]):.0f}, most {d[s].max():.0f}')
# How far above its surroundings: centiles of d on land whose surroundings' mean is above 3 km.
s = ok & (m > 3000)
print('land whose surroundings stand above 3 km: above them by (centiles 50, 90, 99, 99.9, max):', np.percentile(d[s], [50, 90, 99, 99.9, 100]).round(0))
s = ok & (m > 1000) & (m < 3000)
print('surroundings 1 to 3 km:', np.percentile(d[s], [50, 90, 99, 99.9, 100]).round(0))
# the highest peaks: place and window
lab, k = ndi.label(ok & (h > 9000))
print('separate places above 9 km:', k)
idx = np.argsort(h.ravel())[::-1]
seen = []
for i in idx[:4000]:
    y, x = divmod(i, 4096)
    if any(abs(y - a) < 30 and abs(x - b) < 30 for a, b in seen): continue
    seen.append((y, x))
    print(f'peak {h[y, x]:.0f} at lon {x / 4096 * 360 - 180:.1f} lat {lat[y]:.1f}; mean round {m[y, x]:.0f}; row:', ' '.join(f'{v / 1000:.1f}' for v in h[y, x - 8:x + 9]))
    if len(seen) >= 8: break
