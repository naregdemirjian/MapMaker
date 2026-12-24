# earth-map.py <flat-map.png> <globe map.png>... : a new Earth map's colours on the plain flat map and on the globe (earth-map.mjs; over 0°, 0° from 16,500 km), at the same places
import sys, math, numpy as np; from PIL import Image, ImageFilter
rd = lambda f: np.asarray(Image.open(f).convert('RGB').filter(ImageFilter.GaussianBlur(2))).astype(float)
fl = rd(sys.argv[1]); PTS = {'sea': [(-20, 0), (-25, -20), (5, -15), (-30, 20)], 'land': [(20, 10), (25, -5), (0, 20), (20, 25), (30, -20), (-5, 10)]}
def flat(lon, lat): return fl[int(116 + (90 - lat) / 180 * 600), int(376 + (lon + 180) / 360 * 1200)]
def disc(a):
    from PIL import Image as I
    m = np.asarray(I.fromarray((a.sum(2) > 75).astype('uint8') * 255).filter(ImageFilter.MedianFilter(9))) > 0; m[:, :360] = False; m[:, 1555:] = False; m[:95] = False; m[735:] = False
    xs = np.nonzero(m.sum(0) > 40)[0]; r = (xs.max() - xs.min()) / 2; cx = (xs.max() + xs.min()) / 2; ys = np.nonzero(m[:, int(cx) - 5:int(cx) + 5].sum(1) > 5)[0]; return cx, ys.max() - r, r
for f in sys.argv[2:]:
    g = rd(f); cx, cy, r = disc(g); D = (6371 + 16500) / 6371; out = [f.split('/')[-3] + '/' + f.split('/')[-1]]; tot = []
    for k, pts in PTS.items():
        A, B = [], []
        for lon, lat in pts:
            lo, la = math.radians(lon), math.radians(lat); x, y, z = math.cos(la) * math.sin(lo), math.sin(la), math.cos(la) * math.cos(lo)
            s = math.sqrt(D * D - 1) / (D - z); A.append(flat(lon, lat)); B.append(g[int(cy - y * s * r), int(cx + x * s * r)])
        A, B = np.mean(A, 0), np.mean(B, 0); out.append(f'{k}: map {A.round()} globe {B.round()}'); tot.append(np.abs(A - B).mean())
    print(' | '.join(out), '| off by %.0f of 255' % np.mean(tot))
