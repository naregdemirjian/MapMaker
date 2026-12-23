# How the pink's light is shared among its clouds: many small, few great?   (LOG.md section 12, "What is left")
#   python3 pinklaw.py                 the laws alone, on numbers: strength by mass, how rich the richest group of clusters
#   python3 pinklaw.py <galaxy> ...    measured in a kept galaxy, from above
import sys, numpy as np; from scipy import ndimage as ndi


def shares(F): F = np.sort(F[F > 0])[::-1]; F = F / F.sum(); k = np.arange(1, F.size + 1); m = (F < F[0] / 3) & (F > F[0] / 100); return 100 * F[0], 100 * F[:10].sum(), 100 * F[:100].sum(), np.polyfit(np.log(F[m]), np.log(k[m]), 1)[0]


def law(steep, most, n=48600, reps=40):
    """A cloud = the clusters under 8 million years round one parent. Light = strength (mass^steep) times area (mass^0.84); masses by a law of power -2 up to 300, as make6 draws them; groups as make7.clusters7 draws them."""
    r = np.random.default_rng(3); o = []; q = []
    for _ in range(reps):
        m = 1 / (1 - r.random(n) * (1 - 1 / 300.0)); a = 15 * r.random(n); w = (1 - r.random(n) * (1 - most ** -0.9)) ** (-1 / 0.9); g = np.arange(n); k = r.random(n) < 0.8; g[k] = r.choice(n, k.sum(), p=w / w.sum())
        o.append(shares(np.bincount(g, np.where(a < 8, np.clip(1 - a / 8, 0, 1) ** 0.6 * m ** (steep + 0.84) * (0.5 + a / 8) ** 2, 0), n))); q.append(np.bincount(g[a < 8], minlength=n).max())
    return *np.median(o, 0), int(np.median(q))


if __name__ == '__main__':
    say = 'the brightest cloud, the first ten, the first hundred hold %4.1f %3.0f %3.0f %%; clouds brighter than L go as L to the power %.2f'
    for name in sys.argv[1:]:
        import flat8; G = flat8.ready(name); g = flat8.picture(G, G['dust'], G['hii'], (0, 0, 20.0))[0][..., 3].astype(np.float64); c = 40000 / g.shape[0] * G['K'].get('unit', 1.0)
        s = ndi.gaussian_filter(g, 20 / c); t = np.sort(s.ravel())[::-1]; lab, n = ndi.label(s > t[np.searchsorted(np.cumsum(t), 0.8 * t.sum())]); print(name, '%d clouds;' % n, say % shares(ndi.sum_labels(g, lab, np.arange(1, n + 1))))
    if len(sys.argv) < 2:
        for s, w in ((1.0, 120), (0.16, 120), (1.0, 15000), (0.16, 3000), (0.16, 15000)): print('pk_steep %.2f, cx_most %5d:' % (s, w), say % law(s, w)[:4], '; clusters in the richest group %d' % law(s, w, reps=9)[4])
        k = np.arange(1, 100001); S = 1 / (1 + k / 6.1); print('the Milky Way, McKee and Williams 1997 (N(>S) = 6.1 (Su/S - 1)):', say % shares(S[S > 1 / 3000]))
