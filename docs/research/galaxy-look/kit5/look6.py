# Round 5: one galaxy from above by kit4's camera (unchanged), with its layers apart and the amounts measured.
#   python3 look6.py <galaxy> <tag> [W H] [key=value gains: old= stars= hii=]
#   -> <tag>.jpg (all), <tag>_old.jpg (old light through the dust), <tag>_young.jpg (young stars and glowing gas alone)
import sys, os, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'kit4'))
import look4
GAINS = dict(hii=1.6)


def amounts(im):
    """Mean colours in rings from the middle outward (the reference: 221/194/176, 134/118/123, 76/75/93), the share of
    the disc's pixels near white, and the gaps against the arms (the 15th and 85th hundredths of brightness, 5 to 12 kpc)."""
    H, W = im.shape[:2]; yy, xx = np.mgrid[0:H, 0:W]; r = np.hypot(xx - W / 2, yy - H / 2) / (440.0 * W / 1916) * 18.4          # kpc
    v = im.min(2); disc = r < 16
    b = ndi_blur(im.mean(2), 0.25 / (18.4 / (440.0 * W / 1916)))
    m = (r > 5) & (r < 12); lo, hi = np.percentile(b[m], [15, 85])
    return 'rings %s | white (all three colours over 235): %.2f %% of the disc | gaps %.0f, arms %.0f (%.2f)' % (look4.rings(im), 100 * (v[disc] > 235).mean(), lo, hi, lo / hi)


def ndi_blur(a, s):
    from scipy import ndimage as ndi
    return ndi.gaussian_filter(a.astype(np.float32), s)


if __name__ == '__main__':
    g, tag = sys.argv[1], sys.argv[2]; rest = sys.argv[3:]
    W, H = (int(rest[0]), int(rest[1])) if len(rest) > 1 and '=' not in rest[0] else (1916, 1118)
    gains = dict(GAINS)
    for kv in rest:
        if '=' in kv: k, v = kv.split('=', 1); gains[k] = eval(v)
    look4.expose(g, W=W, H=H)
    im, I = look4.dev(g, tag, gains); print(tag, amounts(im), flush=True)
    look4.dev(g, tag + '_old', {**gains, 'stars': 0, 'hii': 0}); look4.dev(g, tag + '_young', {**gains, 'old': 0})
