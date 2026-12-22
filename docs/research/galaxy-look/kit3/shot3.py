# Round 3: photograph a made galaxy.  python3 shot3.py G3_name out.jpg incl az height_kpc [W H] [tx ty] [half side of finer dust]
import sys, os, pickle, time, numpy as np
from scipy import ndimage as ndi
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'kit')); sys.path.insert(0, os.path.join(HERE, '..', 'kit2'))
import glx3 as glx, found3
glx.KAPPA[:] = (0.78, 1.0, 1.30)
glx.HIICOL[:] = (1.0, 0.28, 0.50)
glx.OLDCOL[:] = (1.0, 0.88, 0.72)
glx.BULGECOL[:] = (1.0, 0.80, 0.55)
OUT = found3.OUT
CAM = dict(ex=2.0, wb=(0.98, 0.94, 1.10), knee=0.15, white=9.0, toe=0.012, sat=1.0, hl=0.75, noise=0.006, psf=0.7, front=True,
           star_gain=1.0, hii_gain=1.0, old_gain=1.6, sharp_over=6.0, soft_kpc=0.03)

def develop(lin, pts, seed, c):
    """The camera. The telescope's blur and glow; a tone curve that rolls off (only the very heart may reach white);
    highlights lose colour toward white; the sensor's grain."""
    img = lin + ndi.gaussian_filter(pts, (c['psf'], c['psf'], 0))
    if c['front']: img = img + glx.front_sky(img.shape[0], img.shape[1], seed) * 0.25
    img = 0.90 * img + 0.07 * ndi.gaussian_filter(img, (3.0, 3.0, 0)) + 0.03 * ndi.gaussian_filter(img, (14.0, 14.0, 0))
    img = img * (c['ex'] * np.array(c['wb'], np.float32)) + c['toe'] * np.array([0.5, 0.6, 1.0], np.float32) * 0.2
    I = img.mean(2) + 1e-9
    k = c['knee']; w = c['white']
    y = np.arcsinh(I / k) / np.arcsinh(w / k)                    # straight in the shadows, a long soft shoulder
    y = np.where(y > 0.8, 0.8 + 0.2 * np.tanh((y - 0.8) / 0.2), y)
    rgb = img * (y / I)[..., None]
    g = rgb.mean(2, keepdims=True); rgb = g + (rgb - g) * c['sat']
    mx = rgb.max(2, keepdims=True); hw = np.clip((mx - 0.55) / 0.6, 0, 1) ** 1.5 * c['hl']
    rgb = rgb * (1 - hw) + np.minimum(mx, 1.0) * hw
    mx = rgb.max(2); over = mx > 1; rgb[over] = rgb[over] / mx[over][:, None]
    rng = np.random.default_rng(seed); n = c['noise']
    rgb = rgb + n * rng.standard_normal(rgb.shape) * (0.6 + rgb) ** 0.5 + n * 0.5 * rng.standard_normal(rgb.shape[:2])[..., None]
    return (np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8)

def expose(G, incl=0, az=180, h=36, W=1916, H=1118, target=(0, 0, 0), cam={}, layers=None):
    """The light before the camera's tone curve: (lin, pts). layers: which of 'old', 'stars', 'hii', 'dust' are in."""
    c = {**CAM, **cam}; L = layers or ('old', 'stars', 'hii', 'dust')
    camv = glx.camera(incl=incl, az=az, width_kpc=h * W / H, W=W, H=H, target=target)
    G = dict(G)
    if 'dust' not in L: G['dust'] = np.zeros((2, 4, 4), np.float32); G.pop('dbox', None)
    rk = dict(star_gain=c['star_gain'] if 'stars' in L else 0.0, hii_gain=c['hii_gain'] if 'hii' in L else 0.0, old_gain=c['old_gain'] if 'old' in L else 0.0)
    if 'old' not in L: G['d'] = dict(G['d'], bulge=0.0, bar=0.0)
    st = G['stars']; soft = st['lum'] < c['sharp_over']
    Gs = dict(G); Gs['stars'] = {k: v[~soft] for k, v in st.items()}
    lin, pts = glx.render(Gs, camv, **rk)
    if 'stars' in L:
        Gf = dict(G); Gf['stars'] = {k: v[soft] for k, v in st.items()}
        pf = np.zeros((H, W, 3), np.float32)
        s = Gf['stars']; scale = camv[0][12]
        glx.points(W, H, camv[0], G['zw'], s['x'], s['y'], s['z'], s['lum'] * (rk['star_gain'] * 1.8e-5 / (scale * scale)), s['col'], G['dust'], 1.0, glx.KAPPA, pf, np.array(G.get('dbox', (0, 0, 20.0)), np.float32))
        sp = max(0.5, c['soft_kpc'] / camv[0][12])
        lin = lin + ndi.gaussian_filter(pf, (sp, sp, 0))
    return lin, pts

def shot(G, incl=0, az=180, h=36, W=1916, H=1118, target=(0, 0, 0), cam={}, layers=None):
    c = {**CAM, **cam}
    lin, pts = expose(G, incl, az, h, W, H, target, cam, layers)
    sd = int(abs(incl * 7 + az * 13 + h * 101 + target[0] * 17 + target[1] * 29) + G['d']['seed'] * 1000) % 1000003
    si = abs(np.sin(np.radians(incl))); c['ex'] = c['ex'] / (1 + 1.6 * si ** 24)
    return develop(lin, pts, sd, c)

if __name__ == '__main__':
    G = pickle.load(open(OUT + sys.argv[1] + '.pkl', 'rb')); a = sys.argv
    W, H = (int(a[6]), int(a[7])) if len(a) > 7 else (958, 559)
    tg = (float(a[8]), float(a[9]), 0) if len(a) > 9 else (0, 0, 0)
    if len(a) > 10:
        import make3; G = make3.local(G, tg[0], tg[1], float(a[10]))
    t = time.time(); im = shot(G, float(a[3]), float(a[4]), float(a[5]), W, H, tg)
    Image.fromarray(im).save(OUT + a[2], quality=92); print('shot %.0f s' % (time.time() - t))
