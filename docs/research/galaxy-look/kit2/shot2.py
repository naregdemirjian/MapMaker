# Round 2: photograph a made galaxy.  python3 shot2.py G_name out.jpg incl az height_kpc [W H] [tx ty]
import sys, os, pickle, time, numpy as np
from scipy import ndimage as ndi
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
    rk = {'star_gain': 2.3, 'hii_gain': 1.3, 'old_gain': 1.25, **rk}
    cam = glx.camera(incl=incl, az=az, width_kpc=h * W / H, W=W, H=H, target=target, roll=roll)
    # stars too faint to stand alone at this scale are a soft glow; only the bright are points (as a telescope sees them)
    st = G['stars']; soft = st['lum'] < dk.pop('sharp_over', 30.0)      # each point stands for many stars: only the truly bright are single stars
    Gs = dict(G); Gs['stars'] = {k: v[~soft] for k, v in st.items()}
    lin, pts = glx.render(Gs, cam, **rk)
    Gf = dict(G); Gf['stars'] = {k: v[soft] for k, v in st.items()}; Gf['old2d'] = G['old2d'] * 0; Gf['hii'] = G['hii'] * 0
    dd = dict(G['d']); dd['bulge'] = 0.0; dd['bar'] = 0.0; Gf['d'] = dd
    _, pf = glx.render(Gf, cam, **rk)
    sp = max(0.6, dk.pop('soft_kpc', 0.03) / cam[0][12])
    lin = lin + ndi.gaussian_filter(pf, (sp, sp, 0))
    sd = int(abs(incl * 7 + az * 13 + h * 101 + target[0] * 17 + target[1] * 29) + G['d']['seed'] * 1000) % 1000003
    # a photographer exposes for the picture: seen from the side the light of the whole disc piles up along the line of sight
    si = abs(np.sin(np.radians(incl))); dk.setdefault('ex', 1.9 / (1 + 1.6 * si ** 24))
    return develop(lin, pts, sd, **dk)
if __name__ == '__main__':
    G = pickle.load(open(OUT + sys.argv[1] + '.pkl', 'rb')); a = sys.argv
    W, H = (int(a[6]), int(a[7])) if len(a) > 7 else (958, 559)
    tg = (float(a[8]), float(a[9]), 0) if len(a) > 9 else (0, 0, 0)
    if len(a) > 10:      # a finer dust cloud for the part in view: half side in kpc
        import make2; G = make2.local(G, tg[0], tg[1], float(a[10]))
    t = time.time(); im = shot(G, float(a[3]), float(a[4]), float(a[5]), W, H, tg)
    Image.fromarray(im).save(OUT + a[2], quality=92); print('shot %.0f s' % (time.time() - t))
