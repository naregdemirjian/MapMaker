# The judging kit's controls (D903; the plan, section 6, "Controls"): plain noise on a disc without any structure,
# which every gating measure must fail. The disc has the twins' mean light by radius (round, a half-light radius of
# about 220 px, the judging scale); its colour is plain grey, or the twins' mean colour by radius. On it:
#   fractal: grey noise whose power falls as the scale's -2.5th power (the twins' own slope), as a factor on the light;
#   grain:   white noise in each colour apart (like a camera's grain), as a factor on the light.
# Each at the strength that gives the twins' fine detail (0.02 of the radius), two seeds each: these decide which
# measures gate. At half and twice it they say how far a gate holds. Made and measured by run.py.
import os, sys
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import measure as M

SIZE = 1200
BETA = 2.5
STRENGTHS = (0.5, 1.0, 2.0)
SEEDS = (1, 2)


def profile(paths):
    """The twins' mean light (above the sky) and colour by radius in the galaxy's plane, in steps of 0.02 radii to 3."""
    edges = np.arange(0, 3.0001, 0.02)
    sums = np.zeros((len(paths), len(edges) - 1, 4))
    for i, p in enumerate(paths):
        a = np.asarray(Image.open(p).convert('RGB')).astype(np.float64) / 255.0
        g = M.geometry(a)
        bw = g['bw']
        sky = [float(np.median(np.concatenate([a[:bw, :, c].ravel(), a[-bw:, :, c].ravel(), a[:, :bw, c].ravel(), a[:, -bw:, c].ravel()]))) for c in range(3)]
        x = g['re'] / g['rh']
        k = np.digitize(x, edges) - 1
        for j in range(len(edges) - 1):
            m = k == j
            if m.sum() > 10:
                sums[i, j, :3] = [float(np.clip(a[..., c][m] - sky[c], 0, None).mean()) for c in range(3)]
                sums[i, j, 3] = 1
    have = sums[..., 3:4]
    mean = (sums[..., :3] * have).sum(0) / np.maximum(have.sum(0), 1)
    # (Past where no twin reaches, the light falls on as it did over the last 0.4 radii.)
    last = int(np.nonzero(have.sum(0)[:, 0] > 0)[0].max())
    for j in range(last + 1, len(edges) - 1):
        mean[j] = mean[j - 1] * (mean[last] / np.maximum(mean[last - 20], 1e-6)) ** (1 / 20)
    return (edges[:-1] + edges[1:]) / 2, mean


def fractal(seed, n=SIZE, beta=BETA):
    rng = np.random.default_rng(seed)
    f = np.fft.fft2(rng.standard_normal((n, n)))
    ky, kx = np.fft.fftfreq(n)[:, None], np.fft.fftfreq(n)[None, :]
    k = np.sqrt(kx * kx + ky * ky)
    k[0, 0] = 1
    field = np.real(np.fft.ifft2(f * k ** (-beta / 2)))
    return (field - field.mean()) / field.std()


def disc(xs, prof, colour, rh=220.0, n=SIZE, sky=0.02):
    yy, xx = np.mgrid[0:n, 0:n]
    r = np.hypot(xx - n / 2 + 0.5, yy - n / 2 + 0.5) / rh
    lum = M.luminance(prof)
    base = np.dstack([np.interp(r, xs, prof[:, c] if colour else lum) for c in range(3)])
    return base, sky


def picture(base, sky, kind, a, seed):
    if kind == 'fractal':
        f = np.exp(a * fractal(seed) - a * a / 2)
        img = base * f[..., None]
    else:
        rng = np.random.default_rng(1000 + seed)
        img = base * np.clip(1 + a * rng.standard_normal(base.shape), 0, None)
    return np.clip(img + sky, 0, 1)


def fine_of(img):
    """Its fine detail as the kit measures it: at the judging scale, through the JPEG."""
    back, _, _ = M.judging(Image.fromarray(np.round(img * 255).astype(np.uint8)))
    return M.measure(np.asarray(back).astype(np.float64) / 255.0)['fine0.02']


def strength(base, sky, kind, aim):
    """The noise's strength that gives the twins' fine detail (seed 1), by halving the interval."""
    lo, hi = 0.0, 3.0 if kind == 'fractal' else 1.5
    for _ in range(10):
        mid = (lo + hi) / 2
        if fine_of(picture(base, sky, kind, mid, 1)) < aim:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2
