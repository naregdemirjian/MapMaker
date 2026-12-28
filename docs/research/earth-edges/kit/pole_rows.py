"""The rows by the North Pole of the 10 km grid meaned along the ring over as much ground as a row is high (a cell there is far narrower
than high: detail finer round the pole than towards it shows as rays on the ball). Sea alone; in from 82 N, in full from 84.5 N."""
import sys
import numpy as np
src, out = sys.argv[1:3]; W, H = 4096, 2048
a = np.fromfile(src, dtype='<i2').reshape(H, W).astype(np.float64); old = a.copy()
ss = lambda x, lo, hi: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - lo) / (hi - lo))))
f = np.minimum(np.arange(W), W - np.arange(W)).astype(np.float64)              # columns away, round the ring
for j in range(H):
    lat = 90 - (j + 0.5) * 180 / H; k = ss(lat, 82, 84.5)
    if k <= 0: break
    n = 1 / np.cos(np.radians(lat)); g = np.exp(-0.5 * (f / (0.45 * n)) ** 2); g /= g.sum(); G = np.fft.rfft(g)
    sea = (a[j] < 0).astype(np.float64); num = np.fft.irfft(np.fft.rfft(a[j] * sea) * G, W); den = np.fft.irfft(np.fft.rfft(sea) * G, W)
    a[j] = np.where(sea > 0, a[j] * (1 - k) + np.minimum(num / np.maximum(den, 1e-6), -1) * k, a[j])
a = np.round(a); a.astype('<i2').tofile(out); d = np.abs(a - old); print('rows', int((d.max(1) > 0).sum()), 'largest change', d.max(), 'mean change in the last row', round(d[0].mean(), 1), 'spread of the last row before, after', round(old[0].std(), 1), round(a[0].std(), 1))
