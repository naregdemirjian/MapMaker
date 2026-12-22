# Round 2: try camera and light settings on a made galaxy without making it again.
import sys, pickle, numpy as np
from PIL import Image
from scipy import ndimage as ndi
import shot2, glx2 as glx
G = pickle.load(open(shot2.OUT + 'G_%s.pkl' % sys.argv[1], 'rb'))
def go(tag, dust=1.0, hii=1.0, env=0.0, envs=6.0, hz=None, kap=None, incl=0, az=30, h=32, W=958, H=559, **kw):
    G2 = dict(G)
    D = G['dust']
    if env > 0: D = (1 - env) * D + env * ndi.gaussian_filter(D, (0.0, envs, envs))
    G2['dust'] = D * dust; G2['hii'] = G['hii'] * hii
    if hz: G2['d'] = dict(G['d'], hz_old=hz)
    old = glx.KAPPA.copy()
    if kap is not None: glx.KAPPA[:] = kap
    im = shot2.shot(G2, incl, az, h, W, H, **kw); glx.KAPPA[:] = old
    Image.fromarray(im).save(shot2.OUT + tag + '.jpg', quality=92); return im
if __name__ == '__main__':
    a = go('rl_a', dust=2.5, hii=0.3, env=0.5); b = go('rl_b', dust=3.5, hii=0.3, env=0.6, envs=8.0, hz=0.2, kap=(0.8, 1.0, 1.25))
    Image.fromarray(np.hstack([a[:, 150:808], b[:, 150:808]])).save(shot2.OUT + 'cmp.jpg', quality=90)
