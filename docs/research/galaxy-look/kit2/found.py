# Round 2. The foundation: the design's arms (the app's own courses, mw-arms.json or log spirals) as soft maps.
#   arm field S (0..about 1): a ridge along each course, its strength changing along its length; the bar; sizes in kpc.
import json, math, os, numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
EXT = 20.0
LY = 3261.56
HERE = os.path.dirname(os.path.abspath(__file__))

def noise1(n, L, rng):
    """A smooth random line of n points with features about L points long, unit spread."""
    a = ndi.gaussian_filter1d(rng.standard_normal(n + 8 * int(L) + 8), L, mode='wrap')
    a = a[4 * int(L): 4 * int(L) + n]; return a / (a.std() + 1e-9)

def spiral_strands(m=2, pitch=18.0, r0=2.0, r1=14.0, phase=0.0, weights=None, width=0.75, spin=-1):
    """Plain log-spiral courses for invented galaxies: as the app's arms (trailing for a turning of sign spin)."""
    out = []; t = math.tan(math.radians(pitch))
    for k in range(m):
        th = np.linspace(0, math.log(r1 / r0) / t, 500)
        r = r0 * np.exp(th * t); a = phase + 2 * math.pi * k / m - spin * th
        out.append(dict(name='arm %d' % k, weight=(weights[k] if weights else 1.0), width=width, pts=np.stack([r * np.cos(a), r * np.sin(a)], 1), fade=(0.06, 0.25)))
    return out

def mw_strands():
    d = json.load(open(os.path.join(HERE, 'mw-arms.json')))
    out = []
    for s in d['strands']:
        p = np.array(s['pts'])[:, :2] / LY
        out.append(dict(name=s['name'], weight=s['weight'], width=s['width'] / LY, pts=p[::-1].copy(), fade=(25 / (s['to'] - s['from'] + 50) * 1.6, 70 / (s['to'] - s['from'] + 50))))   # inner end first
    bar = dict(half=d['bar']['half'] / LY, width=d['bar']['width'] / LY, angle=math.pi - math.radians(d['bar']['angle']))
    return out, bar, d['radiusLy'] / LY

def sm(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)

def arm_fields(strands, N, seed, rmax, vary=0.45, wscale=1.0, patch=0.0):
    """S: the arms' ridge field (for the pull on gas and the old stars' wave). Each course's strength wanders along its
    length (by lot), fades at both ends; toward its outer end it may break into patches."""
    rng = np.random.default_rng(seed)
    ax = (np.arange(N, dtype=np.float32) + 0.5) / N * 2 * EXT - EXT
    X, Y = np.meshgrid(ax, ax); P = np.stack([X.ravel(), Y.ravel()], 1)
    S = np.zeros(N * N, np.float32); own = []
    for s in strands:
        p = s['pts']; n = len(p)
        seg = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; L = seg[-1]
        # resample evenly (every 50 pc)
        m = max(8, int(L / 0.05)); u = np.linspace(0, L, m)
        q = np.stack([np.interp(u, seg, p[:, 0]), np.interp(u, seg, p[:, 1])], 1)
        f = u / L
        w = s['weight'] ** 1.2 * sm(f / s['fade'][0]) * sm((1 - f) / s['fade'][1])
        w = w * np.exp(vary * (0.8 * noise1(m, 5.0 / 0.05, rng) + 0.5 * noise1(m, 1.6 / 0.05, rng)))
        if patch > 0: w = w * (1 - patch * sm((f - 0.55) / 0.4) * sm(0.5 + 1.5 * noise1(m, 1.2 / 0.05, rng)))
        r = np.hypot(q[:, 0], q[:, 1])
        sig = wscale * s['width'] * 0.75 * (0.6 + 0.5 * np.minimum(1, r / (rmax * 0.5)))
        dist, idx = cKDTree(q).query(P, distance_upper_bound=4.0)
        ok = np.isfinite(dist); idx = np.where(ok, idx, 0)
        a = np.where(ok, w[idx] * np.exp(-0.5 * (dist / sig[idx]) ** 2), 0).astype(np.float32)
        own.append(a.reshape(N, N)); S = np.maximum(S, a) * 0.6 + (S + a) * 0.4
    return S.reshape(N, N), own, X, Y
