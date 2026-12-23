# The light of the app's stills beside NASA's EPIC pictures of the same moments (after.py calls it).
import sys, json, math
from measure import *
K = 1.2   # EPIC's exposure: Libya 4 (0.47 0.34 0.25 as satellites measure it, the Sun as high as it stood) gives 1.17 to 1.4
def epic(f):
    im = np.asarray(Image.open(f'{S}/refs/epic/{f}.jpg').convert('RGB')).astype(float); g = im.max(2); ys, xs = np.where(g > 12)
    return im, ((xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, (xs.max() - xs.min() + ys.max() - ys.min()) / 4)
def spot(lon, lat, c):   # on a far, nearly parallel view: x right, y up, in the globe's radii
    la0, lo0, la, lo = math.radians(c[1]), math.radians(c[0]), math.radians(lat), math.radians(lon)
    return math.cos(la) * math.sin(lo - lo0), math.cos(la0) * math.sin(la) - math.sin(la0) * math.cos(la) * math.cos(lo - lo0), math.sin(la0) * math.sin(la) + math.cos(la0) * math.cos(la) * math.cos(lo - lo0)
def app_at(a, m, lon, lat, r=6):
    x, y, z = spot(lon, lat, m['shot']['over']); R, D = 6371.0088, 6371.0088 + m['shot']['over'][2]; t = math.tan(math.radians(m['shot']['over'][5]) / 2); w = m['W']
    X, Y = w / 2 + (x * R / (D - z * R)) / t * w / 2, w / 2 - (y * R / (D - z * R)) / t * w / 2; return a[int(Y) - r:int(Y) + r + 1, int(X) - r:int(X) + r + 1].reshape(-1, 3), z
def epic_at(im, d, c, lon, lat, r=7):
    x, y, z = spot(lon, lat, c); X, Y = d[0] + d[2] * x, d[1] - d[2] * y; return im[int(Y) - r:int(Y) + r + 1, int(X) - r:int(X) + r + 1].reshape(-1, 3), z
undo = lambda b: (b / 255) ** (1 / .7) / K; f3 = lambda v: ' '.join('%5.3f' % x for x in v); f0 = lambda v: ' '.join('%3.0f' % x for x in v)
def disc(a, m):
    R, D = 6371.0088, 6371.0088 + m['shot']['over'][2]; t = math.tan(math.radians(m['shot']['over'][5]) / 2); r = math.tan(math.asin(R / D)) / t * m['W'] / 2; yy, xx = np.mgrid[:m['H'], :m['W']]
    return ((xx + .5 - m['W'] / 2) ** 2 + (yy + .5 - m['H'] / 2) ** 2) < (.93 * r) ** 2
