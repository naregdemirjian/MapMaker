# The rough trials' dresser (outside the app). A rough land keeps its own shape above the handover (a smoothing of SIG
# cells); everything finer comes from whole blocks of real land (B cells, overlapping by O), each chosen for how its own
# coarse shape fits the rough land's there and for how it joins the blocks already laid, and cut in along the line where
# the two agree best. domain 't': heights are split and joined as signed square roots, so land near sea level keeps its
# coast.
import numpy as np
from scipy.ndimage import gaussian_filter
def t(h): return np.sign(h) * np.sqrt(np.abs(h))
def ti(T): return T * np.abs(T)
def blockmean(a, c): return a[:a.shape[0] // c * c, :a.shape[1] // c * c].reshape(a.shape[0] // c, c, a.shape[1] // c, c).mean((1, 3))
ORI = [(k, f) for f in (False, True) for k in range(4)]
def turn(a, o):
    k, f = o; a = np.rot90(a, k, axes=(-2, -1))
    return a[..., ::-1] if f else a

def split(S, SIG, domain):
    X = t(S) if domain == 't' else S
    L = gaussian_filter(X, SIG, mode='nearest')
    return (L if domain == 't' else t(L)), X - L          # the guide (always as square roots), the detail

def rugged(D, C):
    """How rough the land is, block by block of C cells: the square root of its ups and downs (as a root, so plains count too)."""
    return np.sqrt(np.sqrt(blockmean(D * D, C)))

def library(sources, SIG, B, C, domain='lin'):
    """Every window of B cells of every real region, in eight turnings: its coarse shape as (B/C)^2 numbers."""
    M = 2 * SIG; n = B // C; srcs, feats, rugs, where = [], [], [], []
    for name, S in sources:
        Lt, D = split(S.astype(np.float32), SIG, domain)
        Tm = blockmean(Lt[M:S.shape[0] - M, M:S.shape[1] - M], C)
        w = np.lib.stride_tricks.sliding_window_view(Tm, (n, n)); ny, nx = w.shape[:2]; w = w.reshape(-1, n, n)
        r = np.lib.stride_tricks.sliding_window_view(rugged(D[M:S.shape[0] - M, M:S.shape[1] - M], C), (n, n)).reshape(-1, n, n)
        yy, xx = np.divmod(np.arange(ny * nx), nx)
        for oi, o in enumerate(ORI):
            feats.append(turn(w, o).reshape(len(w), -1).astype(np.float32)); rugs.append(turn(r, o).reshape(len(r), -1).astype(np.float32))
            where.append(np.stack([np.full(len(w), len(srcs)), M + yy * C, M + xx * C, np.full(len(w), oi)], 1))
        srcs.append((name, D.astype(np.float32)))
    return srcs, np.concatenate(feats), np.concatenate(where), np.concatenate(rugs)

def seam_mask(e):
    """Along a strip (rows down, width across): the cheapest path from top to bottom; True right of it."""
    h, w = e.shape; c = e.astype(np.float64).copy()
    for j in range(1, h):
        p = c[j - 1]; c[j] += np.minimum(p, np.minimum(np.r_[p[1:], np.inf], np.r_[np.inf, p[:-1]]))
    m = np.zeros((h, w), bool); i = int(np.argmin(c[-1]))
    for j in range(h - 1, -1, -1):
        m[j, i:] = True
        if j:
            lo, hi = max(0, i - 1), min(w, i + 2); i = lo + int(np.argmin(c[j - 1, lo:hi]))
    return m

def dress(P, lib, SIG, B, O, C, K=40, lam=1.0, domain='lin', seed=1, feather=1.2, picks=None, rug=None, wr=1.0):
    """rug: the roughness wanted, block by block of C cells (as `rugged` gives it), or None for shape alone."""
    srcs, F, W, FR = lib; rng = np.random.default_rng(seed); n = B // C; step = B - O
    Gt, _ = split(P.astype(np.float32), SIG, domain)
    G = Gt if domain == 't' else gaussian_filter(P.astype(np.float32), SIG, mode='nearest')
    Tg = blockmean(Gt, C); H, Wd = P.shape
    Dout = np.zeros(P.shape, np.float32); done = np.zeros(P.shape, bool); scale = None
    for by in range(0, H - B + 1, step):
        for bx in range(0, Wd - B + 1, step):
            f = Tg[by // C:by // C + n, bx // C:bx // C + n].reshape(-1)
            g = ((F - f) ** 2).mean(1)
            if rug is not None: g = g + wr * ((FR - rug[by // C:by // C + n, bx // C:bx // C + n].reshape(-1)) ** 2).mean(1)
            top = np.argpartition(g, K)[:K]; g0 = g[top].min() + 1e-3
            had = done[by:by + B, bx:bx + B]; cur = Dout[by:by + B, bx:bx + B]
            cands = [turn(srcs[W[k][0]][1][W[k][1]:W[k][1] + B, W[k][2]:W[k][2] + B], ORI[W[k][3]]) for k in top]
            ov = np.array([((d - cur) ** 2)[had].mean() if had.any() else 0.0 for d in cands])
            if scale is None and had.any(): scale = np.median(ov) + 1e-6
            cost = g[top] / g0 + (lam * ov / scale if scale else 0.0) + 0.05 * rng.random(K)
            j = int(np.argmin(cost)); cand = cands[j]; m = np.ones((B, B), bool)
            if bx > 0:
                mm = np.ones((B, B), bool); mm[:, :O] = seam_mask((cand[:, :O] - cur[:, :O]) ** 2); m &= mm
            if by > 0:
                mm = np.ones((B, B), bool); mm[:O, :] = seam_mask(((cand[:O, :] - cur[:O, :]) ** 2).T).T; m &= mm
            w = m.astype(np.float32)
            if feather and had.any():
                w = gaussian_filter(w, feather, mode='nearest')
            w = np.where(had, w, 1.0)
            Dout[by:by + B, bx:bx + B] = cur * (1 - w) + cand * w; done[by:by + B, bx:bx + B] = True
            if picks is not None: picks.append((by, bx, srcs[W[top[j]][0]][0], int(W[top[j]][1]), int(W[top[j]][2]), int(W[top[j]][3]), float(g[top[j]])))
    X = G + Dout
    n2 = (H - O) // step * step + O; m2 = (Wd - O) // step * step + O
    out = ti(X) if domain == 't' else X
    return out[:n2, :m2], (ti(G) if domain == 't' else G)[:n2, :m2]

def slopes(h, cell_km=1.0):
    gy, gx = np.gradient(h, cell_km * 1000.0); s = np.hypot(gx, gy)[h > 0]
    return (round(float(np.degrees(np.arctan(np.median(s)))), 2), round(float(np.degrees(np.arctan(np.quantile(s, 0.9)))), 2)) if s.size else (0, 0)
