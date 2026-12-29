# The trial's dresser, second form. As dress.py, with three ways to bring a real piece to the map's broad shape:
#   'add'    the piece's detail on the map's broad shape (the first trials)
#   'anchor' the same, but near sea level the piece keeps its own heights, so its real shores and plains stay whole
#   'scale'  the piece's own heights, made higher or lower by a smooth factor (sea level and every shore stay the piece's)
import numpy as np
from scipy.ndimage import gaussian_filter
def t(h): return np.sign(h) * np.sqrt(np.abs(h))
def blockmean(a, c): return a[:a.shape[0] // c * c, :a.shape[1] // c * c].reshape(a.shape[0] // c, c, a.shape[1] // c, c).mean((1, 3))
ORI = [(k, f) for f in (False, True) for k in range(4)]
def turn(a, o):
    k, f = o; a = np.rot90(a, k, axes=(-2, -1))
    return a[..., ::-1] if f else a
def smoothstep(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
def rugged(D, C): return np.sqrt(np.sqrt(blockmean(D * D, C)))

def library(sources, SIG, B, C, H0=250.0, soft=2.0):
    M = 2 * SIG; n = B // C; srcs, feats, rugs, where = [], [], [], []
    for name, S in sources:
        S = S.astype(np.float32); L = gaussian_filter(S, SIG, mode='nearest'); D = S - L
        A = smoothstep(np.abs(gaussian_filter(S, soft, mode='nearest')) / H0).astype(np.float32)     # 0 near sea level, 1 on high ground and deep sea
        Tm = blockmean(t(L)[M:S.shape[0] - M, M:S.shape[1] - M], C)
        w = np.lib.stride_tricks.sliding_window_view(Tm, (n, n)); ny, nx = w.shape[:2]; w = w.reshape(-1, n, n)
        r = np.lib.stride_tricks.sliding_window_view(rugged(D[M:S.shape[0] - M, M:S.shape[1] - M], C), (n, n)).reshape(-1, n, n)
        yy, xx = np.divmod(np.arange(ny * nx), nx)
        for oi, o in enumerate(ORI):
            feats.append(turn(w, o).reshape(len(w), -1).astype(np.float32)); rugs.append(turn(r, o).reshape(len(r), -1).astype(np.float32))
            where.append(np.stack([np.full(len(w), len(srcs)), M + yy * C, M + xx * C, np.full(len(w), oi)], 1))
        srcs.append((name, D, L, A))
    return srcs, np.concatenate(feats), np.concatenate(where), np.concatenate(rugs)

def seam_mask(e):
    h, w = e.shape; c = e.astype(np.float64).copy()
    for j in range(1, h):
        p = c[j - 1]; c[j] += np.minimum(p, np.minimum(np.r_[p[1:], np.inf], np.r_[np.inf, p[:-1]]))
    m = np.zeros((h, w), bool); i = int(np.argmin(c[-1]))
    for j in range(h - 1, -1, -1):
        m[j, i:] = True
        if j:
            lo, hi = max(0, i - 1), min(w, i + 2); i = lo + int(np.argmin(c[j - 1, lo:hi]))
    return m

def piece(src, wk, B, Gb, mode, cc=150.0):
    """A real piece brought to the map's broad shape there (Gb): what it adds to that broad shape."""
    _, D, L, A = src; y, x, o = int(wk[1]), int(wk[2]), ORI[int(wk[3])]
    d = turn(D[y:y + B, x:x + B], o)
    if mode == 'add': return d
    l = turn(L[y:y + B, x:x + B], o)
    if mode == 'anchor': return d + (1 - turn(A[y:y + B, x:x + B], o)) * (l - Gb)
    g = np.clip((np.abs(Gb) + cc) / (np.abs(l) + cc), 0.4, 2.5)                 # 'scale'
    return (d + l) * g - Gb

def dress(P, lib, SIG, B, O, C, K=40, lam=1.0, seed=1, feather=1.2, picks=None, rug=None, wr=1.0, mode='add', G=None, keep=None):
    """P: the rough land (or G: its broad shape, given). keep: a list that gets each block's weights, for laying finer cells later."""
    srcs, F, W, FR = lib; rng = np.random.default_rng(seed); n = B // C; step = B - O
    if G is None: G = gaussian_filter(P.astype(np.float32), SIG, mode='nearest')
    Tg = blockmean(t(G), C); H, Wd = G.shape
    Eout = np.zeros(G.shape, np.float32); Ssel = np.zeros(G.shape, np.float32); done = np.zeros(G.shape, bool); scale = None
    for by in range(0, H - B + 1, step):
        for bx in range(0, Wd - B + 1, step):
            f = Tg[by // C:by // C + n, bx // C:bx // C + n].reshape(-1)
            g = ((F - f) ** 2).mean(1)
            if rug is not None: g = g + wr * ((FR - rug[by // C:by // C + n, bx // C:bx // C + n].reshape(-1)) ** 2).mean(1)
            top = np.argpartition(g, K)[:K]; g0 = g[top].min() + 1e-3
            had = done[by:by + B, bx:bx + B]; cur = Eout[by:by + B, bx:bx + B]; Gb = G[by:by + B, bx:bx + B]
            sel = 'add' if mode == 'mix' else mode                       # 'mix': chosen and cut as 'add', laid as 'scale'
            cands = [piece(srcs[W[k][0]], W[k], B, Gb, sel) for k in top]
            cur = (Ssel if mode == 'mix' else Eout)[by:by + B, bx:bx + B]
            ov = np.array([((d - cur) ** 2)[had].mean() if had.any() else 0.0 for d in cands])
            if scale is None and had.any(): scale = np.median(ov) + 1e-6
            cost = g[top] / g0 + (lam * ov / scale if scale else 0.0) + 0.05 * rng.random(K)
            j = int(np.argmin(cost)); cand = cands[j]; m = np.ones((B, B), bool)
            if bx > 0:
                mm = np.ones((B, B), bool); mm[:, :O] = seam_mask((cand[:, :O] - cur[:, :O]) ** 2); m &= mm
            if by > 0:
                mm = np.ones((B, B), bool); mm[:O, :] = seam_mask(((cand[:O, :] - cur[:O, :]) ** 2).T).T; m &= mm
            w = m.astype(np.float32)
            if feather and had.any(): w = gaussian_filter(w, feather, mode='nearest')
            w = np.where(had, w, 1.0).astype(np.float32)
            if mode == 'mix':
                Ssel[by:by + B, bx:bx + B] = cur * (1 - w) + cand * w; cur = Eout[by:by + B, bx:bx + B]; cand = piece(srcs[W[top[j]][0]], W[top[j]], B, Gb, 'scale')
            Eout[by:by + B, bx:bx + B] = cur * (1 - w) + cand * w; done[by:by + B, bx:bx + B] = True
            if picks is not None: picks.append((by, bx, srcs[W[top[j]][0]][0], int(W[top[j]][1]), int(W[top[j]][2]), int(W[top[j]][3]), float(g[top[j]])))
            if keep is not None: keep.append(w)
    n2 = (H - O) // step * step + O; m2 = (Wd - O) // step * step + O
    return (G + Eout)[:n2, :m2], G[:n2, :m2]

def slopes(h, cell_km=1.0):
    gy, gx = np.gradient(h, cell_km * 1000.0); s = np.hypot(gx, gy)[h > 0]
    return (round(float(np.degrees(np.arctan(np.median(s)))), 2), round(float(np.degrees(np.arctan(np.quantile(s, 0.9)))), 2)) if s.size else (0, 0)
def coast(h):
    l = h > 0; return int((l[1:] != l[:-1]).sum() + (l[:, 1:] != l[:, :-1]).sum())
def islands(h, small=400):
    from scipy.ndimage import label
    lab, k = label(h > 0); return int((np.bincount(lab.ravel())[1:] < small).sum())
def pools(h, cell_km, small_km2=3000.0):
    """Small water below sea level shut in by land (under 3,000 square km each): how many, and their share of the land (per cent)."""
    from scipy.ndimage import label
    lab, k = label(h <= 0)
    if k == 0: return 0, 0.0
    edge = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]).tolist()); sizes = np.bincount(lab.ravel()); lim = small_km2 / (cell_km * cell_km)
    shut = [i for i in range(1, k + 1) if i not in edge and sizes[i] <= lim]
    return len(shut), round(100.0 * sum(int(sizes[i]) for i in shut) / max(1, int((h > 0).sum())), 3)
