# Round 2: photograph a made galaxy.  python3 shot2.py G_name out.jpg incl az height_kpc [W H] [tx ty]
import sys, os, pickle, time, numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kit'))
import glx2 as glx
glx.KAPPA[:] = (0.8, 1.0, 1.25)       # a greyer dust law than round 1's: dust finer than the cells dims all colours more alike
glx.HIICOL[:] = (1.0, 0.33, 0.52)
OUT = os.environ.get('GLX_OUT', '/tmp/claude-0/s/875860600972/scratchpad/out/')
WB = np.array([0.90, 0.98, 1.12], np.float32)
def develop(lin, pts, seed, ex=1.9, sat=0.55, **dk):
    """Trial C's camera: highlights lose colour toward white."""
    im = glx.develop(lin * ex * WB, pts * ex * WB, seed=seed, **dk).astype(np.float32) / 255
    I = im.max(2, keepdims=True); w = np.clip((I - 0.45) / 0.5, 0, 1) ** 1.5 * sat
    return (np.clip(im * (1 - w) + I * w, 0, 1) * 255 + 0.5).astype(np.uint8)
def shot(G, incl=0, az=30, h=32, W=1916, H=1118, target=(0, 0, 0), rk={}, dk={}, roll=0.0):
    rk = {'star_gain': 3.0, 'hii_gain': 1.3, 'old_gain': 0.8, **rk}
    lin, pts = glx.render(G, glx.camera(incl=incl, az=az, width_kpc=h * W / H, W=W, H=H, target=target, roll=roll), **rk)
    sd = int(abs(incl * 7 + az * 13 + h * 101 + target[0] * 17 + target[1] * 29) + G['d']['seed'] * 1000) % 1000003
    return develop(lin, pts, sd, **dk)
if __name__ == '__main__':
    G = pickle.load(open(OUT + sys.argv[1] + '.pkl', 'rb')); a = sys.argv
    W, H = (int(a[6]), int(a[7])) if len(a) > 7 else (958, 559)
    tg = (float(a[8]), float(a[9]), 0) if len(a) > 9 else (0, 0, 0)
    t = time.time(); im = shot(G, float(a[3]), float(a[4]), float(a[5]), W, H, tg)
    Image.fromarray(im).save(OUT + a[2], quality=92); print('shot %.0f s' % (time.time() - t))
