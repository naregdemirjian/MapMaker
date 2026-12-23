# What the light of the stars is like, by measure: ours beside the reference and four photographs at the whole view's own scale (round 6).
#   python3 grain7.py <tag> ...        (whole views <tag>.jpg in GLX_OUT; the photographs in GLX_PHOTOS)
# grain   how much the light differs from pixel to pixel, bright points left out, in %: middle | between the arms | arms
# width   of a lone star point at half its height, in pixels: between the arms / in the arms (photographs 1.24 to 1.50)
# gathered  the scatter of the points' number in cells of 12/24/48 pixels against pure chance (1: strewn evenly)
# lines   how like itself the dust's darkness is 4/8/12/20/30 pixels further along its lines (long lanes: high)
import os, sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS = None
O = os.environ['GLX_OUT']; PH = os.environ['GLX_PHOTOS']; REF = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'reference', 'the-users-reference.jpg')
G = lambda a, s: ndi.gaussian_filter(a, s); y, x = np.mgrid[:1118, :1118]; R0 = np.hypot(x - 559, y - 557) * 36 / 1118
def whole(p):
    im = Image.open(p).convert('RGB'); W, H = im.size; s = min(W, H); return np.asarray(im.crop(((W - s) // 2, (H - s) // 2, (W - s) // 2 + s, (H - s) // 2 + s)).resize((1118, 1118), Image.LANCZOS), np.float32).mean(2)
def photo(f, pc, to=32.2):
    im = Image.open(PH + f).convert('RGB'); return np.asarray(im.resize((int(im.width * pc / to), int(im.height * pc / to)), Image.LANCZOS), np.float32).mean(2)
def places(a, R):
    """Where the light stands above its neighbourhood (arms) and below (between them)."""
    s = G(a, 14)
    if R is None: k = ndi.uniform_filter(a, 61) > 38; t = s / np.maximum(G(np.where(k, a, 0), 90) / np.maximum(G(k.astype(np.float32), 90), 1e-3), 1); m = k & (s > np.percentile(s[k], 93)) & (a < 250)
    else: k = (R > 4) & (R < 13); b = (R / 0.5).astype(int).ravel(); r = np.bincount(b, s.ravel()) / np.maximum(np.bincount(b), 1); t = s / np.maximum(r[b].reshape(a.shape), 1); m = (R < 2.5) & (a < 250)
    q = np.percentile(t[k], [50, 65]); return k, m, k & (t < q[0]), k & (t > q[1])
def grain(a, w):
    l = np.log(np.maximum(a, 4)); d = l - G(l, 0.8); o = []
    for v in w: p = np.percentile(d[v], [16, 84]); o.append('%.1f' % (50 * (p[1] - p[0])))
    return ' | '.join(o)
def width(a, w):
    med = ndi.median_filter(a, 9); h = (a - med) / np.maximum(med, 8); pk = (h == ndi.maximum_filter(h, 9)) & (h > 0.2) & (a < 235); pk[:8] = pk[-8:] = False; pk[:, :8] = pk[:, -8:] = False; o = []; D = [(v, u, int(round(np.hypot(u, v)))) for v in range(-4, 5) for u in range(-4, 5)]
    for v in w:
        P = np.argwhere(pk & v); P = P[np.random.default_rng(0).permutation(len(P))[:4000]]; r = np.zeros(5); n = np.zeros(5)
        for dy, dx, i in D:
            if i < 5: r[i] += h[P[:, 0] + dy, P[:, 1] + dx].mean(); n[i] += 1
        r = r / n; o.append('%.2f' % (2 * np.interp(0.5, (r / r[0])[::-1], np.arange(5)[::-1])))
    return '/'.join(o)
def gathered(a, k):
    med = ndi.median_filter(a, 7); h = a - med; p = (h == ndi.maximum_filter(h, 3)) & (h / np.maximum(med, 8) > 0.15) & k; o = []
    for c in (12, 24, 48): H, W = (n - n % c for n in a.shape); f = lambda q: q[:H, :W].reshape(H // c, c, W // c, c); v = f(p).sum((1, 3))[f(k).mean((1, 3)) > 0.98]; o.append('%.1f' % (v.var() / max(v.mean(), 1e-6)))
    return '/'.join(o)
def lines(a, k):
    l = np.log(np.maximum(G(a, 0.8), 8.0)); m = ndi.zoom(ndi.median_filter(l[::2, ::2], 15), 2, order=1)[:a.shape[0], :a.shape[1]]; m = np.pad(m, ((0, a.shape[0] - m.shape[0]), (0, a.shape[1] - m.shape[1])), mode='edge'); d = np.maximum(m - l, 0); g = G(d, 1.0); gy, gx = np.gradient(g); J = [G(q, 10.0) for q in (gx * gx, gy * gy, gx * gy)]; th = 0.5 * np.arctan2(2 * J[2], J[0] - J[1]) + np.pi / 2; k = k.copy(); k[:20] = k[-20:] = False; k[:, :20] = k[:, -20:] = False
    h = g - ndi.uniform_filter(g, 41); v = (h[k] ** 2).mean(); yy, xx = np.mgrid[:a.shape[0], :a.shape[1]].astype(np.float32); return '/'.join('%.2f' % ((h * ndi.map_coordinates(h, [yy + L * np.sin(th), xx + L * np.cos(th)], order=1, mode='reflect'))[k].mean() / v) for L in (4, 8, 12, 20, 30))
def say(n, a, R=None):
    a = a.astype(np.float32); k, m, gap, arm = places(a, R); print('%-14s grain %-16s  width %s  gathered %-14s  lines %s' % (n, grain(a, (m, gap, arm)), width(a, (gap, arm)), gathered(a, k), lines(a, k)), flush=True)
if __name__ == '__main__':
    say('the reference', whole(REF), R0)
    for n, f, v in (('M51', 'heic0506a.jpg', 2.09), ('M83', 'heic1403a.jpg', 0.89), ('M101', 'heic0602a.jpg', 2.1), ('NGC 1300', 'opo0501a.jpg', 4.5)): say(n, photo(f, v))
    for n in sys.argv[1:]: say(n, whole(O + n + '.jpg'), R0)
