# Round 3: a kept history -> the made galaxy (dust in physical units, stars from the history's own star members,
# glowing gas by cluster).   python3 make3.py <history name> <galaxy name> [key=value ...]
import sys, os, time, math, pickle, numpy as np, numba as nb
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'kit')); sys.path.insert(0, os.path.join(HERE, '..', 'kit2'))
import glx3 as glx, found, dyn3, found3
OUT = found3.OUT
EXT = 20.0
DEF = dict(N=2048, nz=24, zrms=0.045, puff=0.42, kappa=0.11, zgrad=0.05, kids=4, knn=10, aniso=0.85, across=0.7, nmin=6.0,
           npts=12_000_000, age_pow=0.75, age_flat=6.0, mid_dust_r=2.5, rim_out=14.5, rim_fade=5.0, bay=0.6, old_arm=0.2, mid_disc=0.15, gen_from=80.0, gen_slope=1.35, gen_pts=6_000_000, gen_spread=0.035, gen_time=150.0, gen_groups=400_000, gen_loose=0.35, gen_lum=1.0, gen_col=(0.90, 0.92, 1.0), outer=0.07, nold=2_000_000, old_slope=2.2, old_lum=1.0,
           hii=1.0, hii_least=1.0, hii_pow=1.3, hii_r=0.010, hii_gas=2.6,
           bar_axis=0.2, bar_reach=1.15, bar_light=1.6, bulge=0.15, bulge_r=0.4, bulge_q=0.7, hz_old=0.30, warp=0.3, star_lum=1.0)

def heights(P, K, seed):
    """The parcels' heights as the dust layer: the history's own, scaled to the real layer (about 0.1 kpc thick), uneven."""
    x = P['x']; y = P['y']; z = P['z']
    R = np.hypot(x, y); sel = (R > 3) & (R < 10)
    z = z * (K['zrms'] / (z[sel].std() + 1e-9))
    pf = K['puff']
    rg = np.random.default_rng(seed + 77); g = ndi.gaussian_filter(rg.standard_normal((160, 160)), 5); g /= g.std()
    g2 = ndi.gaussian_filter(rg.standard_normal((160, 160)), 1.6); g2 /= g2.std()
    iu = np.clip(((x + EXT) / (2 * EXT) * 160).astype(int), 0, 159); iv = np.clip(((y + EXT) / (2 * EXT) * 160).astype(int), 0, 159)
    z = z * np.exp(pf * g[iv, iu] + 0.5 * pf * g2[iv, iu]) * (1 + (R / 16.0) ** 2)
    hi = g2[iv, iu] > 1.6
    return np.where(hi, z * 2.2 + 0.05 * g[iv, iu], z).astype(np.float32)

def dust3(P, z, K, box, N=None, kids=None, log=print):
    """The dust cloud of a square part (box: middle x, y, half side in kpc), in optical depth per kpc of visual light:
    one solar mass per square parsec dims by K['kappa'] (more toward the middle, where the gas is richer in dust)."""
    cx, cy, half = box; f = EXT / half; N = N or K['N']; k = kids or K['kids']; t0 = time.time()
    x = P['x']; y = P['y']
    if half < EXT:
        m = (np.abs(x - cx) < half * 1.08) & (np.abs(y - cy) < half * 1.08); x = x[m]; y = y[m]; z = z[m]
    tree = cKDTree(np.stack([x, y], 1), leafsize=24)
    ox = []; oy = []; oz = []
    for a in range(0, x.size, 1_000_000):
        _, idx = tree.query(np.stack([x[a:a + 1_000_000], y[a:a + 1_000_000]], 1), k=K['knn'], workers=-1)
        idx = idx.astype(np.int32)
        # kin() takes the parcel's own row first: shift the rows so that i is local
        cxs, cys, czs = kin_part(x, y, z, idx, a, k, K['aniso'], K['across'], K.get('seed', 7))
        ox.append(cxs); oy.append(cys); oz.append(czs)
    ox = np.concatenate(ox); oy = np.concatenate(oy); oz = np.concatenate(oz)
    log('children %.0f s' % (time.time() - t0))
    NZ = K['nz']; ZH = glx.ZH
    vol = dyn3.splatvol(N, NZ, ZH, ((ox - cx) * f).astype(np.float32), ((oy - cy) * f).astype(np.float32), oz, 4)
    cellpc = 2 * half / N * 1000
    # smoothed by how many children there are: dense threads stay sharp, thin gas is smooth, nowhere grainy
    col0 = vol.sum(0); out = np.zeros_like(vol); left = np.ones_like(col0); nmin = K['nmin']
    sigs = (0.6, 1.2, 2.4, 4.8)
    for i, sg in enumerate(sigs):
        cnt = ndi.gaussian_filter(col0, sg) * (2 * np.pi * sg * sg)
        w = left if i == len(sigs) - 1 else left * np.clip((cnt - 0.5 * nmin) / (0.5 * nmin), 0, 1)
        out += w[None] * ndi.gaussian_filter(vol, (0.5, sg, sg)); left = left - w
    sig = out.sum(0) * (P['mpar'] / k / cellpc ** 2)                         # Msun/pc^2
    ax = (np.arange(N, dtype=np.float32) + 0.5) / N * 2 * half - half
    X, Y = np.meshgrid(ax + cx, ax + cy); R = np.hypot(X, Y)
    rich = np.clip(10 ** (-K['zgrad'] * (R - 8.0)), 0.25, 2.2)
    out *= (P['mpar'] / k / cellpc ** 2 * K['kappa']) / (2 * ZH / NZ) * rich[None]
    out *= (1 - np.exp(-(R / K['mid_dust_r']) ** K.get('mid_dust_p', 4)))[None]               # the gas ring inside the bar (an 'eye') is not drawn
    log('dust %.0f s' % (time.time() - t0))
    return out.astype(np.float32), sig.astype(np.float32)

def kin_part(x, y, z, idx, a, k, s, across, seed):
    xs = x[a:a + idx.shape[0]]; ys = y[a:a + idx.shape[0]]; zs = z[a:a + idx.shape[0]]
    return kin_rows(x, y, xs, ys, zs, idx, k, s, across, seed + a)

@nb.njit(parallel=True, fastmath=True)
def kin_rows(x, y, xs, ys, zs, idx, k, s, across, seed):
    n = idx.shape[0]; kn = idx.shape[1]
    ox = np.empty(n * k, np.float32); oy = np.empty(n * k, np.float32); oz = np.empty(n * k, np.float32)
    for i in nb.prange(n):
        mx = 0.0; my = 0.0
        for j in range(kn): mx += x[idx[i, j]]; my += y[idx[i, j]]
        mx /= kn; my /= kn
        a = 0.0; b = 0.0; c = 0.0
        for j in range(kn):
            dx = x[idx[i, j]] - mx; dy = y[idx[i, j]] - my
            a += dx * dx; b += dx * dy; c += dy * dy
        a /= kn; b /= kn; c /= kn
        tr = a + c; det = a * c - b * b; d = math.sqrt(max(0.0, tr * tr / 4 - det))
        l1 = tr / 2 + d; l2 = max(tr / 2 - d, 1e-9)
        if abs(b) > 1e-12: ex = l1 - c; ey = b
        elif a >= c: ex = 1.0; ey = 0.0
        else: ex = 0.0; ey = 1.0
        nn = math.sqrt(ex * ex + ey * ey) + 1e-12; ex /= nn; ey /= nn
        s1 = s * math.sqrt(l1); s2 = s * across * math.sqrt(l2)
        for q in range(k):
            h = (i * 2654435761 + q * 40503 + seed * 7919) & 0xffffffff
            h ^= h >> 15; h = (h * 2246822519) & 0xffffffff; h ^= h >> 13; h = (h * 3266489917) & 0xffffffff; h ^= h >> 16
            u1 = ((h & 0xffff) + 0.5) / 65536.0; u2 = ((h >> 16) + 0.5) / 65536.0
            h = (h * 668265263 + 374761393) & 0xffffffff; h ^= h >> 15
            u3 = ((h & 0xffff) + 0.5) / 65536.0; u4 = ((h >> 16) + 0.5) / 65536.0
            r = math.sqrt(-2 * math.log(u1)); g1 = r * math.cos(6.2831853 * u2); g2 = r * math.sin(6.2831853 * u2)
            g3 = math.sqrt(-2 * math.log(u3)) * math.cos(6.2831853 * u4)
            ox[i * k + q] = xs[i] + s1 * g1 * ex - s2 * g2 * ey
            oy[i * k + q] = ys[i] + s1 * g1 * ey + s2 * g2 * ex
            oz[i * k + q] = zs[i] + 0.5 * s2 * g3
    return ox, oy, oz

def stars3(C, Sm, K, rng, zc, spin=-1):
    """All the light of stars under 300 Myr, from points: each star member of the history (it has moved freely since
    its birth) is a small loose patch of points, spread and sheared by its age. No band is painted."""
    ci = Sm['ci']; age = C['age'][ci].astype(np.float64); nm = ci.size
    L = (np.maximum(age, K['age_flat']) / K['age_flat']) ** -K['age_pow']       # a member's light: steady at first, then fading with its age
    L = L * found.sm((K['rim_out'] - np.hypot(Sm['x'], Sm['y'])) / K['rim_fade'])      # the outer arms fade and break
    w = L ** 0.7; cnt = rng.multinomial(int(K['npts']), w / w.sum())
    mi = np.repeat(np.arange(nm, dtype=np.int32), cnt); a = age[mi].astype(np.float32); n = mi.size
    lum = (L[mi] / np.maximum(cnt[mi], 1)).astype(np.float32)
    lum *= ((1 - rng.random(n, dtype=np.float32) * (1 - 3000.0 ** -1.35)) ** (-1 / 1.35)) / 3.3       # few bright, many faint (mean 1)
    x0 = Sm['x'][mi]; y0 = Sm['y'][mi]
    rr = np.hypot(x0, y0) + 0.3; ux = x0 / rr; uy = y0 / rr
    sr = 0.006 + np.minimum(0.0012 * a, 0.035)                         # the patch's own spread: small speeds, held radially by the turning
    dr = sr * rng.standard_normal(n, dtype=np.float32); dt_ = sr * rng.standard_normal(n, dtype=np.float32)
    dt_ = dt_ + spin * dr * (0.225 / np.maximum(rr, 1.0)) * np.minimum(a, 200.0)          # outer stars fall behind: a streak
    sx = x0 + dr * ux - dt_ * uy; sy = y0 + dr * uy + dt_ * ux
    sz = zc[ci][mi] * np.exp(-a / 120.0) + (0.012 + 0.0006 * a) * rng.standard_normal(n, dtype=np.float32)
    t = np.clip(np.log10(a + 1.0) / 2.4, 0, 1)[:, None]
    col = (1 - t) * np.array([0.55, 0.74, 1.0], np.float32) + t * np.array([0.92, 0.93, 1.0], np.float32)
    col[rng.random(n) < 0.02] = np.array([1.0, 0.6, 0.35], np.float32)
    lum = lum * (K['star_lum'] * 4.6e6 / lum.sum())
    # the generations before the history's (0.3 to 1 billion years): where the history's oldest members are, as they will
    # lie a few hundred Myr on: spread by their own speeds and drawn out along the turning. Broad mottled bands, from points.
    old = np.flatnonzero(age > K['gen_from']); n2 = int(K['gen_pts']); ng = int(K['gen_groups'])
    par = old[rng.integers(0, old.size, ng)]                          # each group grew from one of the history's old members
    gm = (1 - rng.random(ng) * (1 - 300.0 ** -1.0)) ** (-1.0)          # ten times the stars, ten times fewer groups
    gi = np.repeat(np.arange(ng), rng.multinomial(n2, gm / gm.sum())).astype(np.int32)
    gs = (K['gen_spread'] * gm ** 0.25 * np.exp(0.6 * rng.standard_normal(ng))).astype(np.float32)        # a group's size, kpc
    gt = (K['gen_time'] * rng.random(ng)).astype(np.float32)           # how long it has been drawn out by the turning
    # a wide loose share (the stars that have left their group) and the group itself
    loose = rng.random(n2) < K['gen_loose']
    x0 = Sm['x'][par][gi]; y0 = Sm['y'][par][gi]; rr = np.hypot(x0, y0) + 0.3; ux = x0 / rr; uy = y0 / rr
    sg = np.where(loose, 0.25, gs[gi]).astype(np.float32)
    dr = sg * rng.standard_normal(n2, dtype=np.float32)
    dt2 = sg * rng.standard_normal(n2, dtype=np.float32) + spin * dr * (0.225 / np.maximum(rr, 1.0)) * np.where(loose, 250.0 * rng.random(n2, dtype=np.float32), gt[gi])
    gx = x0 + dr * ux - dt2 * uy; gy = y0 + dr * uy + dt2 * ux
    gz = 0.09 * rng.standard_normal(n2, dtype=np.float32)
    gl = ((1 - rng.random(n2, dtype=np.float32) * (1 - 3000.0 ** -K['gen_slope'])) ** (-1 / K['gen_slope'])); gl *= K['gen_lum'] * 4.6e6 / gl.sum()
    gc = np.tile(np.array(K['gen_col'], np.float32), (n2, 1))
    return dict(x=np.concatenate([sx, gx]).astype(np.float32), y=np.concatenate([sy, gy]).astype(np.float32), z=np.concatenate([sz, gz]).astype(np.float32),
                lum=np.concatenate([lum, gl]).astype(np.float32), col=np.concatenate([col, gc]).astype(np.float32))

def hii3(C, sig, K, box, N):
    """Glowing gas: a cluster glows in its first 8 Myr; ten times brighter, ten times fewer; size grows with power; its
    shape is the gas's own shape within its reach."""
    cx, cy, half = box; f = EXT / half; pxk = N / (2 * half)
    young = C['age'] < 10.0
    ion = np.clip(C['mass'][young] - K['hii_least'], 0, None) ** K['hii_pow'] * np.clip(1.0 - C['age'][young] / 10.0, 0, 1) ** 0.7
    x = (C['x'][young] - cx) * f; y = (C['y'][young] - cy) * f
    rad = K['hii_r'] * np.maximum(ion, 0.01) ** 0.33                 # kpc
    out = np.zeros((N, N), np.float32)
    edges = [0, 0.016, 0.024, 0.036, 0.054, 0.08, 0.12, 9]
    for i in range(7):
        s = (rad >= edges[i]) & (rad < edges[i + 1]) & (ion > 0)
        if not s.any(): continue
        r = float(np.median(rad[s])) * pxk
        sp = glx.splat2d(N, x[s], y[s], ion[s])
        out += ndi.gaussian_filter(sp, max(1.3 * r, 0.45))
    out *= pxk * pxk                                                  # per kpc^2
    fine = sig / (ndi.gaussian_filter(sig, 0.15 * pxk) + 2.0)
    out = out * np.clip(fine, 0.05, 3.0) ** K['hii_gas']        # ragged: the glow is the gas's own shape, not a round ball
    return (K['hii'] * 2.2e-4 * out).astype(np.float32)

def build(H, K, log=print):
    P, C, Sm, K0 = H; K = {**DEF, **{k: v for k, v in {**found3.MW, **K0}.items() if k != 'hist'}, **K}
    N = K['N']; seed = K['seed']; rng = np.random.default_rng(seed)
    F = found3.foundation(K, N); S = F['S']; R = F['R']; Rw = F['Rw']; hR = F['hR']; rm = F['rm']; bar = F['bar']; X = F['X']; Y = F['Y']
    d = glx.design(seed=seed, N=N, hR=hR, rmax=rm, bar=K['bar_light'], bar_len=bar['half'] * K['bar_reach'], bar_axis=K['bar_axis'],
                   bar_angle=math.degrees(bar['angle']), bulge=K['bulge'], bulge_r=K['bulge_r'], bulge_q=K['bulge_q'], hz_old=K['hz_old'], warp=K['warp'])
    G = dict(d=d, N=N, K=K, mpar=P['mpar'])
    # old light: smooth, fading on beyond the arms, with a broad swell along the arms (the old stars feel them too)
    Sb = ndi.gaussian_filter(S, 0.5 * N / (2 * EXT))
    edge = found.sm((rm * 1.3 - Rw) / (1.0 * rm))
    # with it the stars of 0.3 to 2 billion years: long mixed round the disc (they keep only the swell), reaching further out
    G['old2d'] = ((np.exp(-Rw / hR) + K['mid_disc'] * np.exp(-Rw / (1.8 * hR))) * edge * (1 + K['old_arm'] * np.minimum(Sb, 1.4)) + K['outer'] * np.exp(-Rw / (2.2 * hR)) * found.sm((1.3 * rm - Rw) / (0.7 * rm))).astype(np.float32)
    # beside a bar the disc is poor in stars (they are in the bar): dark bays on both sides
    cb, sb = math.cos(bar['angle']), math.sin(bar['angle']); xb = cb * X + sb * Y; yb = -sb * X + cb * Y
    G['old2d'] *= (1 - K['bay'] * np.exp(-(R / (0.95 * bar['half'])) ** 4) * (1 - np.exp(-(yb / (0.3 * bar['half'])) ** 2))).astype(np.float32)
    z = heights(P, K, seed); G['P'] = dict(x=P['x'], y=P['y'], z=z, mpar=P['mpar'])
    G['dust'], G['sig'] = dust3(G['P'], z, K, (0.0, 0.0, EXT), log=log)
    zs = K['zrms'] / (P['z'][(np.hypot(P['x'], P['y']) > 3) & (np.hypot(P['x'], P['y']) < 10)].std() + 1e-9)
    st = stars3(C, Sm, K, rng, C['z'] * zs)
    G['C'] = dict(x=C['x'], y=C['y'], mass=C['mass'], age=C['age']); G['nyoung'] = st['x'].size
    no = int(K['nold'])
    po = (G['old2d'] * (R < 1.4 * rm)).ravel().astype(np.float64); po /= po.sum()
    idx = rng.choice(po.size, no, p=po)
    ox = X.ravel()[idx] + (rng.random(no) - 0.5) * 2 * EXT / N; oy = Y.ravel()[idx] + (rng.random(no) - 0.5) * 2 * EXT / N
    ol = (1 - rng.random(no) * (1 - 3000.0 ** -K['old_slope'])) ** (-1 / K['old_slope']) * 0.07 * K['old_lum']
    oc = np.tile(np.array([1.0, 0.78, 0.55], np.float32), (no, 1)); oc[rng.random(no) < 0.3] = np.array([1.0, 0.9, 0.8], np.float32)
    G['stars'] = dict(x=np.concatenate([st['x'], ox.astype(np.float32)]), y=np.concatenate([st['y'], oy.astype(np.float32)]),
                      z=np.concatenate([st['z'], (0.25 * rng.standard_normal(no)).astype(np.float32)]),
                      lum=np.concatenate([st['lum'], ol.astype(np.float32)]), col=np.concatenate([st['col'], oc]))
    G['hii'] = hii3(C, G['sig'], K, (0.0, 0.0, EXT), N)
    Mz = 256; sd = seed * 1000
    axm = (np.arange(Mz, dtype=np.float32) + 0.5) / Mz * 2 * EXT - EXT; Xm, Ym = np.meshgrid(axm, axm); Rm = np.hypot(Xm, Ym)
    zw = (0.035 * glx.grf(Mz, 5.0, sd + 90) + 0.02 * glx.grf(Mz, 2.0, sd + 91)) * found.sm(Rm / 3.0) \
        + d['warp'] * 0.9 * found.sm((Rm - 0.55 * rm) / (0.8 * rm)) ** 2 * np.sin(np.arctan2(Ym, Xm) - 0.6)
    G['zw'] = zw.astype(np.float32)
    s = G['stars']; s['z'] = (s['z'] + glx.sample(G['zw'], s['x'], s['y'], mode='nearest')).astype(np.float32)
    G['field'] = np.zeros((64, 64), np.float32)
    return G

def local(G, cx, cy, half, N=2048, kids=8, log=print):
    """A finer dust cloud and finer glowing gas for the part in view, from the same parcels."""
    K = G['K']; G2 = dict(G)
    G2['dust'], sig = dust3(G['P'], G['P']['z'], K, (cx, cy, half), N=N, kids=kids, log=log); G2['dbox'] = (cx, cy, half)
    G2['hii'] = hii3(G['C'], sig, K, (cx, cy, half), N); G2['hbox'] = (cx, cy, half)
    return G2

if __name__ == '__main__':
    H = pickle.load(open(OUT + 'H3_%s.pkl' % sys.argv[1], 'rb')); K = {}
    for a in sys.argv[3:]:
        k, v = a.split('=', 1); K[k] = eval(v)
    t = time.time(); G = build(H, K, log=lambda *a: print(*a, flush=True))
    pickle.dump(G, open(OUT + 'G3_%s.pkl' % sys.argv[2], 'wb'), protocol=4); print(sys.argv[2], 'made in %.0f s' % (time.time() - t), flush=True)
