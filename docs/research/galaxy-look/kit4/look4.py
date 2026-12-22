# Round 3, second part: one galaxy from above, its layers of light exposed apart (each through the dust), so that any
# balance of them and any camera can be tried without a new exposure.
#   python3 look4.py expose <galaxy> [incl az height]          -> L4_<galaxy>.npz
#   python3 look4.py dev <galaxy> <tag> [old=1 stars=1 hii=1] [camera key=value ...]   -> <tag>.jpg, its ring means
import sys, os, pickle, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
for k in ('kit', 'kit2', 'kit3'): sys.path.insert(0, os.path.join(HERE, '..', k))
import shot3
O = shot3.OUT
GAIN4 = dict(old=0.45, stars=2.0, hii=1.5)      # less smooth old light, more from the stars the history made
DEV4 = dict(knee=0.6, ex=3.2, hl=0.4)            # a steeper curve: gaps go dark; highlights keep their colour
CAM4 = dict(sharp_over=20.0, soft_kpc=0.04)      # more of the stars as a soft mottle, fewer as salt grains
def expose(name, incl=0, az=180, h=36, W=1916, H=1118, target=(0, 0, 0), G=None, suffix=''):
    G = G or pickle.load(open(O + 'G3_%s.pkl' % name, 'rb')); out = {}
    for L in ('old', 'stars', 'hii'):
        lin, pts = shot3.expose(G, incl, az, h, W, H, target, cam=CAM4, layers=(L, 'dust')); out[L] = lin.astype(np.float32); out[L + '_p'] = pts.astype(np.float32)
    np.savez(O + 'L4_%s%s.npz' % (name, suffix), **out); return out
def dev(name, tag, gains={}, cam={}, suffix='', seed=7):
    d = np.load(O + 'L4_%s%s.npz' % (name, suffix)); g = dict(GAIN4); g.update(gains)
    lin = sum(g[k] * d[k] for k in g); pts = sum(g[k] * d[k + '_p'] for k in g)
    im = shot3.develop(lin, pts, seed, {**shot3.CAM, **DEV4, **cam}); Image.fromarray(im).save(O + tag + '.jpg', quality=92); return im, lin + pts
def rings(im):
    H, W = im.shape[:2]; yy, xx = np.mgrid[0:H, 0:W]; r = np.hypot(xx - W / 2, yy - H / 2) / (440.0 * W / 1916)
    return '; '.join('%s' % '/'.join(str(int(v)) for v in np.round(im[(r >= a) & (r < b)].mean(0))) for a, b in ((0, 0.12), (0.25, 0.5), (0.6, 0.85), (1.0, 1.2)))
if __name__ == '__main__':
    a = sys.argv
    if a[1] == 'expose': expose(a[2], *[float(v) for v in a[3:6]])
    else:
        gains = {}; cam = {}
        for kv in a[4:]:
            k, v = kv.split('=', 1); (gains if k in ('old', 'stars', 'hii') else cam)[k] = eval(v)
        im, I = dev(a[2], a[3], gains, cam); print(a[3], rings(im), 'white %.4f' % (im.min(2) > 250).mean())
