# Round 2 trial: children of the parcels and a sharpening move (the adhesion step cosmologists use for filaments):
# each parcel has k children near it; all move a little down the slope of a potential made from their own density at
# small sizes, so threads draw together and stay sharp. Exactly repeatable (numbered lots).
import numpy as np, math
from scipy import ndimage as ndi
import dyn
EXT = 20.0
def children(P, k=4, jit=0.02, seed=1):
    rng = np.random.default_rng(seed * 31 + 5); n = P['x'].size
    x = np.repeat(P['x'], k) + (jit * rng.standard_normal(n * k)).astype(np.float32)
    y = np.repeat(P['y'], k) + (jit * rng.standard_normal(n * k)).astype(np.float32)
    z = np.repeat(P['z'], k) + (0.5 * jit * rng.standard_normal(n * k)).astype(np.float32)
    return x, y, z
def sharpen(x, y, N=2048, steps=3, amount=0.6, lo=0.03, hi=0.25, box=None):
    """Move points down the slope of the potential of their own density between the sizes lo and hi (kpc)."""
    kx, ky, kk = None, None, None
    for it in range(steps):
        z0 = np.zeros_like(x)
        g = dyn.splat3(N, x, y, z0, z0, 4)[0]
        d = g / (ndi.gaussian_filter(g, hi * N / (2 * EXT)) + 0.2 * g.mean()) 
        f = np.fft.rfft2(np.log1p(d))
        if kk is None:
            k1 = 2 * np.pi * np.fft.fftfreq(N, 2 * EXT / N); kx = k1[None, :N // 2 + 1]; ky = k1[:, None]; kk = np.sqrt(kx * kx + ky * ky) + 1e-9
        band = np.exp(-(kk * lo) ** 2) * (1 - np.exp(-(kk * hi) ** 2)) / (kk * kk)
        gx = np.fft.irfft2(1j * kx * f * band, s=(N, N)).astype(np.float32); gy = np.fft.irfft2(1j * ky * f * band, s=(N, N)).astype(np.float32)
        s = amount / (np.percentile(np.hypot(gx, gy), 99) + 1e-9) * lo        # the strongest moves are about one small size
        u = np.clip(((x + EXT) / (2 * EXT) * N).astype(np.int64), 0, N - 1); v = np.clip(((y + EXT) / (2 * EXT) * N).astype(np.int64), 0, N - 1)
        x = x + s * gx[v, u]; y = y + s * gy[v, u]
    return x, y
