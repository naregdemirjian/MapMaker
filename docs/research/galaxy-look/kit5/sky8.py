# The sky behind, fixed on the sphere: each far galaxy and each star in front has its direction, size and light once and for all.
# Turning the view slides them as it should. Far galaxies shine through the disc, dimmed by its dust. (The stamps are sky7's.)
# How many and how bright, by the real sky's counts for a galaxy 60 million parsecs off (a pixel of 0.12 seconds of arc, light 1 = 22.3 magnitudes a
# square second): in the first view some sixty stars of 19th to 26th magnitude, few faint for each bright one, and some hundreds of galaxies,
# whose discs shine at their middles as ours does, dimmed by their distance.
import math, numpy as np

SLANT = (math.cos(0.62), math.sin(0.62))                  # how the telescope was turned

GAL = 16000; STARS = 840                                  # over the whole sphere, seen from 3 radii off: some 800 (most of them mere specks) and 60 in the first view


def sky(cam, W, H, seed, through=None):
    far = round(float(np.linalg.norm(cam[:3])) / (3 * 18.396), 1) ** 2; ng, ns = int(GAL * far), int(STARS * far)          # an eye further off sees less of the sky: as many in the picture all the same
    rng = np.random.default_rng(seed + 4242); out = np.zeros((H, W, 3), np.float32); M = 90; yy, xx = np.mgrid[-M:M + 1, -M:M + 1].astype(np.float32)
    R, U, F, f = cam[3:6], cam[6:9], cam[9:12], cam[12]
    def places(n):
        z = 2 * rng.random(n) - 1; a = 2 * math.pi * rng.random(n); s = np.sqrt(1 - z * z); D = np.stack([s * np.cos(a), s * np.sin(a), z], 1); d = D @ F; ok = d > 0.2; d = np.where(ok, d, 1)
        return cam[14] + f * (D @ R) / d - 0.5, cam[15] - f * (D @ U) / d - 0.5, ok
    def lay(x, y, a, col, T):                  # a stamp, cut at the picture's edge
        i0, i1, j0, j1 = max(0, x - M), min(W, x + M + 1), max(0, y - M), min(H, y + M + 1)
        if i0 < i1 and j0 < j1:
            s = a[j0 - y + M:j1 - y + M, i0 - x + M:i1 - x + M, None] * np.asarray(col, np.float32); out[j0:j1, i0:i1] += s * through[j0:j1, i0:i1] if T and through is not None else s
    x, y, ok = places(ng); size = 0.40 * (1 - rng.random(ng) * (1 - (8.0 / 0.40) ** -1.9)) ** (-1 / 1.9); Q = rng.random((ng, 12)); g = rng.standard_normal((ng, 11))
    for n in np.nonzero(ok & (x > -M) & (x < W + M) & (y > -M) & (y < H + M))[0]:
        a = size[n]; q_ = Q[n]; X, Y = int(math.floor(x[n])), int(math.floor(y[n])); fx, fy = x[n] - X, y[n] - Y; kind = q_[0]; th = np.pi * q_[1]; q = max(0.13, q_[2]) if kind > 0.3 else 0.6 + 0.4 * q_[2]
        c, s = np.cos(th), np.sin(th); u = ((xx - fx) * c + (yy - fy) * s) / a; v = (-(xx - fx) * s + (yy - fy) * c) / (a * q); r = np.hypot(u, v); far = q_[3] ** (0.6 if a < 1.5 else 1.8)
        warm = np.array([1.0, 0.78 - 0.34 * far, 0.55 - 0.38 * far]); sb = 1.4 * np.exp(0.55 * g[n, 0]) * (1.0 if a > 1.2 else 1.6)
        if kind < 0.3: lay(X, Y, sb * 1.5 * np.exp(-1.7 * r ** 0.65), warm, True)
        elif kind < 0.84:
            d = np.exp(-1.3 * r)
            if a > 2.0 and q > 0.3: ph = np.arctan2(v, u); d = d * np.clip(0.75 + 0.75 * np.cos(2 * ph - (1 if q_[4] < 0.5 else -1) * 4.2 * np.log(r + 0.25) + 6.28 * q_[5]) * np.clip(r / 0.5, 0, 1), 0.1, 2)
            lay(X, Y, 0.55 * sb * d, np.array([0.62, 0.78, 1.0]) * (1 - far) + np.array([1.0, 0.74, 0.5]) * far, True); lay(X, Y, 0.8 * sb * np.exp(-(r / 0.3) ** 1.2), warm, True)
        else:
            for m in range(2 + int(4 * q_[6])): ox, oy = 0.8 * a * g[n, 1 + 2 * m:3 + 2 * m]; w = a * (0.25 + 0.4 * q_[7 + m % 5]); lay(X, Y, 0.5 * sb * q_[11 - m % 5] * np.exp(-((xx - ox) ** 2 + (yy - oy) ** 2) / (2 * w * w + 0.3)), [0.55, 0.78, 1.0], True)
    x, y, ok = places(ns); b = (1 - rng.random(ns) * (1 - 800.0 ** -0.42)) ** (-1 / 0.42) * 1.5; Q = rng.random((ns, 2))
    for n in np.nonzero(ok & (x > -M) & (x < W + M) & (y > -M) & (y < H + M))[0]:
        X, Y = int(math.floor(x[n])), int(math.floor(y[n])); dx = xx - (x[n] - X); dy = yy - (y[n] - Y); t, g_ = Q[n]; L0 = b[n]
        col = [1.0, 0.70 + 0.30 * t, 0.36 + 0.72 * t] if g_ < 0.55 else [1.0, 0.56 + 0.1 * t, 0.24 + 0.14 * t] if g_ < 0.72 else [0.66 + 0.22 * t, 0.82 + 0.1 * t, 1.0]
        r2 = dx * dx + dy * dy; ax = np.abs(SLANT[0] * dx + SLANT[1] * dy); ay = np.abs(-SLANT[1] * dx + SLANT[0] * dy); core = np.exp(-r2 / 0.9) + 0.022 / (1 + r2 / 3.0) ** 1.4; end = np.clip(1 - np.sqrt(r2) / M, 0, 1) ** 1.5
        for q, r0 in enumerate((1.75, 1.5, 1.25)):          # the telescope's four rays, aslant, falling off as the square: as long as the star is bright, longer in red than in blue
            spike = 0.018 * (np.exp(-ay * ay / 0.34) / (1 + (ax / (2 * r0)) ** 1.7) + np.exp(-ax * ax / 0.34) / (1 + (ay / (2 * r0)) ** 1.7)) * end; lay(X, Y, L0 * (core + spike), [col[q] if p == q else 0.0 for p in range(3)], False)
    return out
