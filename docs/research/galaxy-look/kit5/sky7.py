# The sky of a telescope's picture, in place of glx3.front_sky: a few stars of our own galaxy in front, and behind the galaxy
# the far galaxies every deep photograph holds: very many small ones, few large; warm round ones, tilted discs with a warm
# middle and a bluer rim (the larger with arms), ragged blue ones, thin streaks seen edge on. All by lot, own code.
import numpy as np


def front_sky(H, W, seed, many=300, stars=150):
    rng = np.random.default_rng(seed + 4242); out = np.zeros((H, W, 3), np.float32); k = H * W / (1916 * 1118.0); M = 40
    yy, xx = np.mgrid[-M:M + 1, -M:M + 1].astype(np.float32)
    def lay(x, y, a, col):                     # a stamp, cut at the picture's edge
        i0, i1, j0, j1 = max(0, x - M), min(W, x + M + 1), max(0, y - M), min(H, y + M + 1)
        if i0 < i1 and j0 < j1: out[j0:j1, i0:i1] += a[j0 - y + M:j1 - y + M, i0 - x + M:i1 - x + M, None] * np.asarray(col, np.float32)
    n = int(many * k) + 3; size = 0.55 * (1 - rng.random(n) * (1 - (8.0 / 0.55) ** -1.9)) ** (-1 / 1.9)           # half-light sizes in pixels: a power law
    for a in size:
        x, y = int(rng.integers(0, W)), int(rng.integers(0, H)); fx, fy = rng.random(2) - 0.5; kind = rng.random(); th = np.pi * rng.random(); q = max(0.13, rng.random()) if kind > 0.3 else 0.6 + 0.4 * rng.random()
        c, s = np.cos(th), np.sin(th); u = ((xx - fx) * c + (yy - fy) * s) / a; v = (-(xx - fx) * s + (yy - fy) * c) / (a * q); r = np.hypot(u, v)
        far = rng.random() ** (0.6 if a < 1.5 else 1.8)                      # the farther, the redder
        warm = np.array([1.0, 0.78 - 0.34 * far, 0.55 - 0.38 * far]); sb = 0.55 * np.exp(0.55 * rng.standard_normal()) * (1.0 if a > 1.2 else 1.6)
        if kind < 0.3: lay(x, y, sb * 1.5 * np.exp(-1.7 * r ** 0.65), warm)                                            # a round old one
        elif kind < 0.84:                                                                                              # a disc
            d = np.exp(-1.3 * r)
            if a > 2.0 and q > 0.3:
                ph = np.arctan2(v, u); d = d * np.clip(0.75 + 0.75 * np.cos(2 * ph - rng.choice((-1, 1)) * 4.2 * np.log(r + 0.25) + 6.28 * rng.random()) * np.clip(r / 0.5, 0, 1), 0.1, 2)
            blue = np.array([0.62, 0.78, 1.0]) * (1 - far) + np.array([1.0, 0.74, 0.5]) * far; lay(x, y, 0.55 * sb * d, blue); lay(x, y, 0.8 * sb * np.exp(-(r / 0.3) ** 1.2), warm)
        else:                                                                                                          # a ragged blue one
            for _ in range(int(rng.integers(2, 6))): ox, oy = 0.8 * a * rng.standard_normal(2); w = a * (0.25 + 0.4 * rng.random()); lay(x, y, 0.5 * sb * rng.random() * np.exp(-((xx - ox) ** 2 + (yy - oy) ** 2) / (2 * w * w + 0.3)), [0.55, 0.78, 1.0])
    b = (1 - rng.random(int(stars * k) + 4) * (1 - 500.0 ** -0.9)) ** (-1 / 0.9) * 0.9                                   # the front stars: few bright
    for L0 in b:
        x, y = int(rng.integers(0, W)), int(rng.integers(0, H)); fx, fy = rng.random(2) - 0.5; t = rng.random(); g = rng.random()
        col = [1.0, 0.72 + 0.25 * t, 0.4 + 0.75 * t] if g < 0.7 else [1.0, 0.6, 0.3] if g < 0.8 else [0.78, 0.89, 1.0]
        X = xx - fx; Y = yy - fy; r2 = X * X + Y * Y; core = np.exp(-r2 / 1.3) + 0.012 / (1 + r2 / 4.0) ** 1.4; L = min(30.0, 1.3 * L0 ** 0.45); ax = np.abs(X); ay = np.abs(Y)
        spike = (np.exp(-ay * ay / 0.5) * np.exp(-ax / (L / 3 + 0.3)) + np.exp(-ax * ax / 0.5) * np.exp(-ay / (L / 3 + 0.3))) * 0.035 * (L0 > 25); lay(x, y, L0 * (core + spike), col)
    return out
