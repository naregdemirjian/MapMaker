# Round 6's fast loop: one piece of the galaxy (4 kpc at 8 pc a pixel), old light through the flow's dust alone, seen
# from above, beside M51 and M83 at the same scale.  python3 piece7.py <out.jpg> [x= y= half= key=value ...]
import sys, os, time, pickle, numpy as np
from scipy import ndimage as ndi
from PIL import Image
import make5, make7, flow7
Image.MAX_IMAGE_PIXELS = None; PH = os.environ['GLX_PHOTOS']; O = make5.OUT
A = dict(x=-7.0, y=6.0, half=2.048, tau=0.05, sub=2); K = {}
for a in sys.argv[2:]:
    k, v = a.split('=', 1); (A if k in A else K)[k] = eval(v)
t = time.time(); gk = ('layout', 'seed', 'lane_c', 'lane_w', 'lane_in', 'lane_share', 'act_arm', 'act_wand', 'lane_off', 'wander', 'floor', 'arm_gain')
c = O + 'ground_%s.pkl' % abs(hash(tuple(sorted((k, str(K[k])) for k in K if k in gk)))) if 0 else O + 'ground_' + '_'.join('%s%s' % (k, K[k]) for k in sorted(K) if k in gk).replace(' ', '') + '.pkl'
if os.path.exists(c): K0, G = pickle.load(open(c, 'rb'))
else:
    K0, F, G = make7.ground(K); pickle.dump((K0, G), open(c, 'wb'))
K = {**K0, **make7.F7, **K}; t1 = time.time(); N = 512
vol, Ls = flow7.dust(K, G, (A['x'], A['y'], A['half']), N, A['sub']); col = vol.sum(0) * 0.8 / K['nz']; np.save(O + 'col.npy', col)
print('ground %.0f s, flow %.0f s; column mean %.1f median %.1f 99th %.1f; sizes %s' % (t1 - t, time.time() - t1, col.mean(), np.median(col), np.percentile(col, 99), np.round(Ls * 1000)))
def light(col, tau):
    # stars lie among the dust: part of the light is in front of it
    out = np.stack([cr * (0.22 + 0.78 * np.exp(-tau * kc * col)) for kc, cr in ((0.62, 1.0), (1.0, 0.87), (1.45, 0.70))], -1)
    out *= 1 + 0.03 * np.random.default_rng(1).standard_normal((N, N, 1)); return (np.clip(out, 0, 1) ** (1 / 1.7) * 245).astype(np.uint8)[::-1]
def ref(f, pc, cx, cy):
    im = Image.open(PH + f); s = 8.0 / pc * N; W, H = im.size; x = cx * W - s / 2; y = cy * H - s / 2
    return np.asarray(im.crop((int(x), int(y), int(x + s), int(y + s))).convert('RGB').resize((N, N), Image.LANCZOS))
r = O + 'refs7.npy'
if not os.path.exists(r): np.save(r, np.stack([ref('heic0506a.jpg', 2.09, 0.42, 0.45), ref('heic1403a.jpg', 0.89, 0.5, 0.5)]))
g = np.zeros((N, 8, 3), np.uint8); a, b = np.load(r); Image.fromarray(np.concatenate([light(col, A['tau']), g, a, g, b], 1)).save(sys.argv[1], quality=90)
