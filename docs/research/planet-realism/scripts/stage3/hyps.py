# (D350) Share of the land above given heights (within 60 degrees and everywhere), for whole pictures of heights
# (4,096 x 2,048, int16 or float32).   hyps.py name=file ...
import sys, numpy as np
T = [2000, 3000, 4000, 5000, 6000, 7000, 8000]
def load(f):
    if f.endswith('.f32'): return np.fromfile(f, '<f4').reshape(2048, 4096)
    return np.fromfile(f, '<i2').reshape(2048, 4096).astype(np.float32)
lat = (0.5 - (np.arange(2048) + 0.5) / 2048) * np.pi
w = np.repeat(np.cos(lat)[:, None], 4096, 1)
for a in sys.argv[1:]:
    name, f = a.split('=')
    h = load(f); land = h > 0
    for zone, m in (('<60', np.abs(lat)[:, None] < np.pi / 3), ('all', np.ones((2048, 1), bool))):
        L = land & m; tot = w[L].sum()
        print(f'{name:10s} {zone}: ' + '  '.join(f'>{t//1000}km {100 * w[L & (h > t)].sum() / tot:6.3f}%' for t in T) + f'  highest {h[L].max():.0f}  mean {np.average(h[L], weights=w[L]):.0f}')
