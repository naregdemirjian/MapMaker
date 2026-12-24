# How true "Your map" on the globe is to the map's own colours (own-shots.mjs with MAPLOOK=1 TOD=1200, the Earth-like planet; LON: the longitude under the globe's middle, 12 if not given, -75 in those pictures):
# python3 map-colours.py <flat.png> <globe.png>...   The flat map's place in the window: 376..1538 across, 264..844 down.
import sys, numpy as np; from PIL import Image, ImageFilter
read = lambda f: np.asarray(Image.open(f).convert('RGB').filter(ImageFilter.GaussianBlur(2))).astype(float)
fl, (X0, X1, Y0, Y1) = read(sys.argv[1]), (376, 1538, 264, 844)
la, lo = np.meshgrid(np.arange(-20, 56, 1.), np.arange(-30, 55, 1.) + float(__import__("os").environ.get("LON","12")) - 12); a, o = np.radians(la), np.radians(lo); la0, lo0, D = np.radians(18), np.radians(float(__import__("os").environ.get("LON","12"))), (6371 + 16565) / 6371
p = np.stack([np.cos(a) * np.cos(o), np.cos(a) * np.sin(o), np.sin(a)], -1); up = np.array([np.cos(la0) * np.cos(lo0), np.cos(la0) * np.sin(lo0), np.sin(la0)]); east = np.array([-np.sin(lo0), np.cos(lo0), 0]); north = np.cross(up, east)
c = p @ up; on = c > np.cos(np.radians(42)); at = lambda im, x, y: im[np.clip(y.round().astype(int), 0, im.shape[0] - 1), np.clip(x.round().astype(int), 0, im.shape[1] - 1)][on]
F = at(fl, X0 + (lo / 360 + .5) * (X1 - X0), Y0 + (.5 - la / 180) * (Y1 - Y0)); sea = (F[:, 2] > F[:, 0] + 15) & (F.sum(1) < 160)
for f in sys.argv[2:]:
    g = read(f); H, W = g.shape[:2]; m = g.max(2) > 45; xs, ys = np.where(m[H // 2, 60:W - 60])[0] + 60, np.where(m[110:H - 60, W // 2])[0] + 110
    cx, cy, R = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, (np.ptp(xs) + np.ptp(ys)) / 4; k = R / np.tan(np.arcsin(1 / D)) / (D - c); G = at(g, cx + k * (p @ east), cy - k * (p @ north)); md = lambda v: np.median(v, 0).round().astype(int)
    print(f.split('/')[-1], '| sea: map', md(F[sea]), 'globe', md(G[sea]), '| land: map', md(F[~sea]), 'globe', md(G[~sea]), '| off by %.0f of 255' % np.abs(G - F).mean())
