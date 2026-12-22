# How the Earth's photographed clouds (the app's own picture) are made up: how much is thin and thick, how wide clouds
# are (east to west, north to south), how rough at each size, how stretched along the parallels, by latitude.
# python3 -I shapes.py <a one-channel picture, whole world, plate carree> [threshold]     (the Earth's: data/globe/earth-clouds-8k.webp)
import sys, json, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
p = sys.argv[1]; T = float(sys.argv[2]) if len(sys.argv) > 2 else 0.3
raw = np.asarray(Image.open(p).convert('L'), dtype=np.float32) / 255
if raw.shape[1] > 4096:
    k = raw.shape[1] // 4096; raw = raw[:raw.shape[0] // k * k, :].reshape(raw.shape[0] // k, k, -1, k).mean((1, 3))
gain = 'earth-clouds' in p
a = np.clip((raw - 0.06) * 1.15, 0, 1) if gain else raw
H, W = a.shape; lat = 90 - (np.arange(H) + 0.5) * 180 / H; w = np.cos(np.radians(lat)); km = 20015.1 / H
out = {'size': [W, H], 'km a dot at the equator': round(km, 2)}
wm = w[:, None] * np.ones((1, W)); wm /= wm.sum()
out['mean'] = round(float((a * wm).sum()), 3)
out['share of the area thicker than'] = {str(t): round(float(((a > t) * wm).sum()), 3) for t in (0.05, 0.1, 0.2, 0.3, 0.5, 0.7, 0.9)}
bands = [(-90, -60), (-60, -40), (-40, -20), (-20, 0), (0, 20), (20, 40), (40, 60), (60, 90)]
def slope(x, y): A = np.vstack([np.log(x), np.ones(len(x))]).T; return float(np.linalg.lstsq(A, np.log(y), rcond=None)[0][0])
def chords(runs, lo=40, hi=1500, n=12):
    e = np.geomspace(lo, hi, n + 1); c, _ = np.histogram(runs, e); d = c / np.diff(e); m = np.sqrt(e[1:] * e[:-1]); ok = c > 5
    return round(-slope(m[ok], d[ok]), 2) if ok.sum() > 4 else None
def runs_of(b, step):  # lengths of the runs of True along the last axis (km)
    r = []
    for i, row in enumerate(b):
        d = np.diff(np.concatenate([[0], row.astype(np.int8), [0]])); s = np.flatnonzero(d == 1); e = np.flatnonzero(d == -1); r.append((e - s) * (step[i] if np.ndim(step) else step))
    return np.concatenate(r)
b = a > T; mid = np.abs(lat) < 70
out['widths east to west (power of the law, 40 to 1500 km)'] = chords(runs_of(b[mid], km * w[mid]))
out['widths north to south'] = chords(runs_of(b[mid].T, km))
for name, lo, hi in [(f'{x} to {y}', x, y) for x, y in bands]:
    s = (lat >= lo) & (lat < hi); A = a[s]; ww = w[s]
    o = {'mean': round(float((A.mean(1) * ww).sum() / ww.sum()), 3), 'over 0.3': round(float(((A > T).mean(1) * ww).sum() / ww.sum()), 3)}
    if abs(lo + hi) < 130:
        # roughness: the spectrum along the parallels between 40 and 1000 km (power against wavenumber)
        P = []; g = np.geomspace(1 / 1000, 1 / 40, 14)
        for row, c in zip(A, ww):
            f = np.fft.rfftfreq(W, km * c); q = np.abs(np.fft.rfft(row - row.mean())) ** 2 * km * c; P.append(np.histogram(f, g, weights=q)[0] / np.maximum(1, np.histogram(f, g)[0]))
        o['roughness (power)'] = round(-slope(np.sqrt(g[1:] * g[:-1]), np.mean(P, 0)), 2)
        # stretch: how far one goes east for the change met in 100 km northward
        n = max(1, round(100 / km)); north = float(((A[n:] - A[:-n]) ** 2).mean()); D = []; L = [25, 50, 100, 150, 200, 300, 400, 600]
        for l in L:
            v = []
            for row, c in zip(A, ww): k = max(1, round(l / (km * c))); v.append(((row - np.roll(row, k)) ** 2).mean())
            D.append(np.mean(v))
        o['stretch along the parallel at 100 km'] = round(float(np.interp(north, D, L)) / (n * km), 2)
        o['sharpest edges: share of dots changing over 0.3 in 20 km'] = round(float((np.abs(A[:, 2:] - A[:, :-2]) > 0.3).mean()), 3)
    out[name] = o
print(json.dumps(out, indent=1))
