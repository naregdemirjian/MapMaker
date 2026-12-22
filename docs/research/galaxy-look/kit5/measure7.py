# How our whole picture from above stands beside the reference, by the same measures (round 6).
#   python3 measure7.py <galaxy> <tag>       (needs <tag>.jpg and L4_<galaxy>_<tag>.npz in GLX_OUT, from cam7.py)
# rings: the middle colour of every ring, and how much more light ours needs there; pink: its share, knots, tones;
# points: sharp points a thousand pixels standing 15, 30, 60, 100 above their surroundings; bands: contrast size by size
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as ndi
from bands7 import bands, points
HERE = os.path.dirname(os.path.abspath(__file__)); O = os.environ['GLX_OUT']; name, tag = sys.argv[1:3]; G = dict(old=0.45, stars=2.4, hii=1.6)
def crop(a): H, W = a.shape[:2]; return a[:, (W - H) // 2:(W + H) // 2]
def rings(a):
    n = a.shape[0]; yy, xx = np.mgrid[:n, :n]; r = np.hypot(xx - n / 2, yy - n / 2) / (n / 2); return [a[(r >= k * .05) & (r < (k + 1) * .05)] for k in range(20)]
def pink(n, a):
    a = a.astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]; p = (r - g > 30) & (r - b > 5) & (r > 110) & (b > g); lab, _ = ndi.label(p); sz = np.bincount(lab.ravel())[1:]; sz = np.sort(sz[sz >= 3])[::-1]
    q = a[p]; o = np.argsort(q.mean(1)); f = lambda t: '/'.join('%d' % v for v in t); print('%-10s pink %.2f %%, %d knots, largest %s px | dim %s middle %s bright %s' % (n, 100 * p.mean(), len(sz), sz[:5], f(q[o[:len(o) // 4]].mean(0)), f(q.mean(0)), f(q[o[-len(o) // 10:]].mean(0))))
rf = np.asarray(Image.open(HERE + '/../reference/the-users-reference.jpg').convert('RGB').resize((1118, 1118), Image.LANCZOS)); im = crop(np.asarray(Image.open(O + tag + '.jpg').convert('RGB'))); d = np.load(O + 'L4_%s_%s.npz' % (name, tag))
lin = {k: crop(G[k] * (d[k] + d[k + '_p'])) for k in G}; tot = sum(lin.values()); I = ndi.gaussian_filter(tot.mean(2), 2).ravel()[::7]; V = ndi.gaussian_filter(im.astype(np.float32).mean(2), 2).ravel()[::7]
e = np.quantile(I, np.linspace(.02, .999, 60)); m = np.maximum.accumulate(np.array([np.median(V[(I >= a) & (I <= b)]) for a, b in zip(e[:-1], e[1:])]) + np.arange(59) * 1e-4); c = .5 * (e[1:] + e[:-1])          # the tone curve, from the picture itself
print(' kpc   reference    ours         needs | share of old light, young and haze, pink')
for k, (a, b, t, x, y, z) in enumerate(zip(rings(rf), rings(im), rings(tot), *[rings(lin[q]) for q in ('old', 'stars', 'hii')])):
    ma, mb = np.median(a, 0), np.median(b, 0); s = t.mean()
    if k % 2 == 0 or k == 1: print('%4.1f  %s  %s  %.2f  | %.2f %.2f %.2f' % ((k + .5) * .9, '/'.join('%3d' % q for q in ma), '/'.join('%3d' % q for q in mb), np.interp(ma.mean(), m, c) / max(np.interp(mb.mean(), m, c), 1e-9), x.mean() / s, y.mean() / s, z.mean() / s))
for n, a in (('reference', rf), (tag, im)):
    pink(n, a); print('%-10s points %s | bands %s' % ('', points(a), ' '.join('%.2f/%.2f' % p for p in bands(a[200:918, 200:918]))))
b = np.asarray(im, float)[553:565, 553:565].mean((0, 1)); r = np.asarray(rf, float)[553:565, 553:565].mean((0, 1)); print('the very middle: reference %d/%d/%d, ours %d/%d/%d; sky: reference %d/%d/%d, ours %d/%d/%d' % (*r, *b, *np.median(rf[:40, :40], (0, 1)), *np.median(im[:40, :40], (0, 1))))
