# The parent session's lead on the burnt middle (23 December): the developing alone, on light already gathered (cam7.py's
# L4_<galaxy>_<tag>.npz); no new galaxy. One curve for the whole picture put all of the bar above it: a blank beam without a
# heart. Hubble's press pictures hold back the broad light of a bright middle and keep its detail. So here:
#   base   the picture's broad light (its logarithm, an edge-keeping mean over `rad` pixels)
#   above the level `b0` the base rises only `s` times as fast; what lies on it (dust, stars, the heart) is left alone.
# b0 stands above the arms' own broad light (their brightest twentieth: 1.9 at 8 to 12 kpc, 3.0 at 5 to 8; the bar 3 to 11, the
# heart 16 to 21; white 9), so the arms keep their light. A camera that sets itself can take b0 from the arms' light by rings.
# In the app it is cheap: the base can come from the small copy it already makes of every picture for its glow.
#   GLX_OUT=... python3 lead_tone.py <galaxy> <tag> out.jpg [seed=7] [s=0.55] [b0=2.0] [rad=60]        (two seconds)
import sys, os, numpy as np
from scipy import ndimage as ndi
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'kit4'))
import look4, sky7
from cam7 import GAINS, CAM7
shot3 = look4.shot3; glx = shot3.glx; glx.front_sky = sky7.front_sky
CAM = {**shot3.CAM, **look4.DEV4, **CAM7}


def guided(L, r, eps):
    """An edge-keeping mean (the guided filter, the picture its own guide), worked out at half size."""
    l = L[::2, ::2]; f = lambda a: ndi.uniform_filter(a, 2 * (r // 2) + 1, mode='nearest')
    m = f(l); v = f(l * l) - m * m; a = v / (v + eps); b = m - a * m; a = f(a); b = f(b)
    up = lambda q: ndi.zoom(q, (L.shape[0] / q.shape[0], L.shape[1] / q.shape[1]), order=1)[:L.shape[0], :L.shape[1]]
    return up(a) * L + up(b)


def held(I, s=0.55, b0=2.0, rad=60, eps=0.25, soft=0.35):
    """How much of its light each pixel keeps."""
    L = np.log(I); B = guided(ndi.gaussian_filter(L, 1.5), rad, eps)
    return np.exp(-(1 - s) * soft * np.logaddexp(0, (B - np.log(b0)) / soft))


def develop(lin, pts, seed, c, **kw):
    """shot3.develop, with the bright broad light held back before its curve (kw empty: exactly as before)."""
    img = lin + ndi.gaussian_filter(pts, (c['psf'], c['psf'], 0)) + glx.front_sky(lin.shape[0], lin.shape[1], seed) * 0.25
    img = 0.90 * img + 0.07 * ndi.gaussian_filter(img, (3.0, 3.0, 0)) + 0.03 * ndi.gaussian_filter(img, (14.0, 14.0, 0))
    img = img * (c['ex'] * np.array(c['wb'], np.float32)) + c['toe'] * np.array([0.5, 0.6, 1.0], np.float32) * 0.2
    I = img.mean(2) + 1e-9
    if kw: k0 = held(I, **kw); img = img * k0[..., None]; I = I * k0
    k, w = c['knee'], c['white']; y = np.arcsinh(I / k) / np.arcsinh(w / k); y = np.where(y > 0.8, 0.8 + 0.2 * np.tanh((y - 0.8) / 0.2), y)
    rgb = img * (y / I)[..., None]; mx = rgb.max(2, keepdims=True); hw = np.clip((mx - 0.55) / 0.6, 0, 1) ** 1.5 * c['hl']
    rgb = rgb * (1 - hw) + np.minimum(mx, 1.0) * hw; mx = rgb.max(2); o = mx > 1; rgb[o] = rgb[o] / mx[o][:, None]
    rng = np.random.default_rng(seed); n = c['noise']; rgb = rgb + n * rng.standard_normal(rgb.shape) * (0.6 + rgb) ** 0.5 + n * 0.5 * rng.standard_normal(rgb.shape[:2])[..., None]
    return (np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8)


if __name__ == '__main__':
    kw = dict(s=0.55, b0=2.0); seed = 7
    for a in sys.argv[4:]:
        k, v = a.split('=', 1); v = eval(v)
        if k == 'seed': seed = v
        else: kw[k] = v
    d = np.load(look4.O + 'L4_%s_%s.npz' % (sys.argv[1], sys.argv[2])); lin = sum(GAINS[k] * d[k] for k in GAINS); pts = sum(GAINS[k] * d[k + '_p'] for k in GAINS)
    Image.fromarray(develop(lin, pts, seed, CAM, **kw)).save(sys.argv[3], quality=92)
