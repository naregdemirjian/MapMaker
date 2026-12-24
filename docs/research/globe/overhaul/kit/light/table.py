# The table of the brief's section 0, for any folders of stills by light-dump.mjs with shots-epic.json, beside NASA's picture of
# the same minute: python3 table.py <refs with epic/20151022100451.jpg> <folder>...
import sys, json, math, numpy as np; from PIL import Image
LUM = np.array([0.2126, 0.7152, 0.0722]); R = sys.argv[1]
def spot(lon, lat, c):
    la0, lo0, la, lo = map(math.radians, (c[1], c[0], lat, lon))
    return math.cos(la) * math.sin(lo - lo0), math.cos(la0) * math.sin(la) - math.sin(la0) * math.cos(la) * math.cos(lo - lo0), math.sin(la0) * math.sin(la) + math.cos(la0) * math.cos(la) * math.cos(lo - lo0)
def rows(im, on, at):
    l = im @ LUM; d = l[on]; f = lambda v: ' '.join('%3.0f' % x for x in v)
    return f(im[on][d <= np.percentile(d, 5)].mean(0)), f(at.mean(0)), f(im[on][d >= np.percentile(d, 95)].mean(0)), '%3.0f' % np.median(d)
OVER = [17.131, -2.996, 100000, 0, -90, 7.6]
def app(folder):
    def read(n): return np.asarray(Image.open(f'{folder}/{n}.png').convert('RGB')).astype(float)
    a, clear = read('epic-africa'), read('epic-africa-clear'); H, W = a.shape[:2]; Re, D = 6371.0088, 6371.0088 + OVER[2]; t = math.tan(math.radians(OVER[5]) / 2)
    r = math.tan(math.asin(Re / D)) / t * W / 2; yy, xx = np.mgrid[:H, :W]; on = ((xx + .5 - W / 2) ** 2 + (yy + .5 - H / 2) ** 2) < (.93 * r) ** 2
    x, y, z = spot(23.4, 28.5, OVER); X, Y = W / 2 + (x * Re / (D - z * Re)) / t * W / 2, W / 2 - (y * Re / (D - z * Re)) / t * W / 2
    return rows(a, on, clear[int(Y) - 6:int(Y) + 7, int(X) - 6:int(X) + 7].reshape(-1, 3))
def nasa():
    im = np.asarray(Image.open(f'{R}/epic/20151022100451.jpg').convert('RGB')).astype(float); g = im.max(2); ys, xs = np.where(g > 12)
    cx, cy, r = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, (np.ptp(xs) + np.ptp(ys)) / 4; yy, xx = np.mgrid[:im.shape[0], :im.shape[1]]; on = ((xx - cx) ** 2 + (yy - cy) ** 2) < (.93 * r) ** 2
    x, y, z = spot(23.4, 28.5, OVER); X, Y = cx + r * x, cy - r * y; e = im[int(Y) - 7:int(Y) + 8, int(X) - 7:int(X) + 8].reshape(-1, 3); l = e @ LUM
    return rows(im, on, e[l <= np.quantile(l, .5)])
print('%-34s %-13s %-13s %-13s %s' % ('', 'clear sea', 'Libya', 'cloud', 'middle'))
for name, r in [(f.rstrip('/').split('/')[-2] if f.rstrip('/').endswith('light') else f.rstrip('/').split('/')[-1], app(f)) for f in sys.argv[2:]] + [('NASA', nasa())]: print('%-34s %-13s %-13s %-13s %s' % (name, *r))
