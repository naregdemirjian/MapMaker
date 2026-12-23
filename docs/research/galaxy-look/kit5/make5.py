# Round 4, way F: the galaxy without a history. The design sets the composition (where the arms, the lanes, the bar
# and the rim are); shaped random fields in three dimensions give the detail; stars are born where the gas is dense
# and carried by the disc's turning. It hands kit4's photograph the same things make4 does.
#   python3 make5.py <galaxy name> [key=value ...]      -> G3_<name>.pkl in GLX_OUT (seconds, not minutes)
import sys, os, time, math, pickle, numpy as np, numba as nb
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__))
for k in ('kit', 'kit2', 'kit3', 'kit4'): sys.path.insert(0, os.path.join(HERE, '..', k))
import glx3 as glx, found, found3, found4, make3, make4
OUT = found3.OUT; EXT = 20.0; sm = found.sm
V0 = 0.225; RC = 0.5; SPIN = -1          # the disc's turning as in the history's kit: kpc a Myr, the soft middle, its sense

F5 = dict(
    # the composition: the app's own courses and weights, the two great arms a little stronger
    weights=[1.25, 1.25, 0.7, 0.55, 0.5, 0.7, 0.6], wold=[1.3, 1.3, 0.9, 0.85, 0.6, 0.85, 0.75],
    arm_from=3.7, arm_rise=1.0, lane_off=0.35, lane_in=0.07, lane_fall=1.1, arm_gain=5.0, floor=0.07, lane_share=0.45, gap=0.75,
    wander=0.16, bar_lane=4.5, bar_lane_w=0.26, bar_bow=0.13, ring_r=0.38, ring_w=0.10, ring=0.0, bay_gas=0.92,
    rim_rag=0.13, sf_pow=1.3, sig_sun=8.0, sf_uneven=0.6, sf_in=4.6, sf_in_w=4.5, bay=0.35,
    # the detail: random fields of many sizes, in three dimensions, multiplied
    L0=1.5, ratio=1.7, a0=0.6, slope=0.55, gam=0.55, warp=0.35, ridge=0.3, life0=35.0, life_pow=0.65, strain_max=1.8,
    z0=0.03, h_var=0.3,
    # stars by process
    ncl=1_400_000, t_stars=300.0, corot=11.0, drift=0.6, drift_least=0.003, v_cross=0.012, star_lum=0.4, gen_lum=0.6, wave_pow=0.3, gen_wave=0.4, old_arm=1.1, mem_v=0.0025, hii_gas5=1.0, hii_gain5=0.6, kappa=0.2, ep_small=0.08, ep_big=0.3,
    hole=0.15, hole_age=30.0, hole_r=0.012, pat_var=0.0035, cl_v=0.007)


# ---------- a random field that can be asked at any place, at any fineness (no grid, no tile, never repeats) ----------
@nb.njit(inline='always')
def hsh(i, j, k, s):
    h = ((i & 0xFFFFFFFF) * 374761393) & 0xFFFFFFFF
    h = (h + (j & 0xFFFFFFFF) * 668265263) & 0xFFFFFFFF
    h = (h + (k & 0xFFFFFFFF) * 83492791) & 0xFFFFFFFF
    h = (h + s * 1274126177) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    h = ((h ^ (h >> 16)) * 1103515245) & 0xFFFFFFFF
    return h ^ (h >> 15)


@nb.njit(inline='always')
def gr(h, x, y, z):
    return ((h & 1023) - 511.5) * x + (((h >> 10) & 1023) - 511.5) * y + (((h >> 20) & 1023) - 511.5) * z


@nb.njit(inline='always')
def pn(x, y, z, s):
    """Gradient noise, unit spread, features about one unit across."""
    xf = math.floor(x); yf = math.floor(y); zf = math.floor(z)
    i = int(xf); j = int(yf); k = int(zf); fx = x - xf; fy = y - yf; fz = z - zf
    u = fx * fx * fx * (fx * (fx * 6 - 15) + 10); v = fy * fy * fy * (fy * (fy * 6 - 15) + 10); w = fz * fz * fz * (fz * (fz * 6 - 15) + 10)
    a = gr(hsh(i, j, k, s), fx, fy, fz); b = gr(hsh(i + 1, j, k, s), fx - 1, fy, fz)
    c = gr(hsh(i, j + 1, k, s), fx, fy - 1, fz); d = gr(hsh(i + 1, j + 1, k, s), fx - 1, fy - 1, fz)
    e = gr(hsh(i, j, k + 1, s), fx, fy, fz - 1); f = gr(hsh(i + 1, j, k + 1, s), fx - 1, fy, fz - 1)
    g = gr(hsh(i, j + 1, k + 1, s), fx, fy - 1, fz - 1); q = gr(hsh(i + 1, j + 1, k + 1, s), fx - 1, fy - 1, fz - 1)
    lo = (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v
    hi = (e + (f - e) * u) + ((g + (q - g) * u) - (e + (f - e) * u)) * v
    return (lo + (hi - lo) * w) * PNORM


PNORM = 1.0 / (511.5 * 0.191)


@nb.njit(parallel=True, fastmath=True)
def turb(out, x0, y0, d, zc, Ls, amps, cum, rots, offs, tabs, tab_dr, warp, ridge, gam, seed):
    """The sum of the fields at every cell of a cloud (log of the density's detail). Each size: turned back by the
    disc's turning for its own short life (tabs: the angle by radius), its own coordinates swirled a little, a share
    of it ridged (sheets); finer sizes stronger where the coarser ones are dense."""
    NZ, NY, NX = out.shape; no = Ls.size; nt = tabs.shape[1]
    for j in nb.prange(NY):
        y = y0 + (j + 0.5) * d
        xs = np.empty(no); ys = np.empty(no)
        for i in range(NX):
            x = x0 + (i + 0.5) * d
            r = math.sqrt(x * x + y * y); t = r / tab_dr; it = int(t)
            if it > nt - 2: it = nt - 2
            ft = t - it
            for o in range(no):
                ph = tabs[o, it] * (1 - ft) + tabs[o, it + 1] * ft
                c = math.cos(ph); s_ = math.sin(ph)
                xs[o] = c * x + s_ * y; ys[o] = -s_ * x + c * y
            for l in range(NZ):
                z = zc[l]; s = 0.0
                for o in range(no):
                    L = Ls[o]; px = xs[o]; py = ys[o]; pz = z
                    if warp > 0:
                        q = 1.0 / (2.2 * L); sd = seed + 1000 + 3 * o
                        wx = pn(px * q + offs[o, 1], py * q + offs[o, 2], pz * q + offs[o, 0], sd)
                        wy = pn(px * q + offs[o, 2], py * q + offs[o, 0], pz * q + offs[o, 1], sd + 1)
                        wz = pn(px * q + offs[o, 0], py * q + offs[o, 1], pz * q + offs[o, 2], sd + 2)
                        px += warp * L * wx; py += warp * L * wy; pz += warp * L * wz
                    iL = 1.0 / L
                    a = (rots[o, 0, 0] * px + rots[o, 0, 1] * py + rots[o, 0, 2] * pz) * iL + offs[o, 0]
                    b = (rots[o, 1, 0] * px + rots[o, 1, 1] * py + rots[o, 1, 2] * pz) * iL + offs[o, 1]
                    c2 = (rots[o, 2, 0] * px + rots[o, 2, 1] * py + rots[o, 2, 2] * pz) * iL + offs[o, 2]
                    n = pn(a, b, c2, seed + o)
                    if ridge[o] > 0: n = (1 - ridge[o]) * n + ridge[o] * (0.8 - abs(n)) / 0.6
                    g = amps[o]
                    if o > 0:
                        m = 1 + gam * s / cum[o]
                        if m < 0.35: m = 0.35
                        if m > 2.5: m = 2.5
                        g *= m
                    s += g * n
                out[l, j, i] = s


def octaves(K, cell, seed):
    """The sizes drawn for a cloud whose cell is 'cell' kpc: from L0 down to under two cells; always the same fields
    for the same size, so a finer cloud only adds sizes below."""
    Ls = []; L = K['L0']
    while L >= 1.8 * cell: Ls.append(L); L /= K['ratio']
    Ls = np.array(Ls); no = Ls.size; i = np.arange(no)
    amps = K['a0'] * (Ls / K['L0']) ** K['slope']
    cum = np.sqrt(np.concatenate([[1e-9], np.cumsum(amps ** 2)[:-1]]))
    rots = np.zeros((no, 3, 3)); offs = np.zeros((no, 3)); ridge = np.zeros(no)
    for o in range(no):
        rng = np.random.default_rng(seed * 7919 + 31 * o + 5)
        q, _ = np.linalg.qr(rng.standard_normal((3, 3))); rots[o] = q; offs[o] = rng.random(3) * 1000
        ridge[o] = K['ridge'] if o >= 1 else 0.0
    # shear by age: the angle a shape of this size has been turned back by, by radius; never wound past strain_max
    dr = 0.02; r = (np.arange(1600) + 0.5) * dr; tabs = np.zeros((no, r.size))
    for o in range(no):
        life = K['life0'] * Ls[o] ** K['life_pow']
        strain = np.minimum(life * V0 * r * r / (r * r + RC * RC) ** 1.5, K['strain_max'])
        tabs[o] = -SPIN * np.cumsum(strain / r * dr)
    return Ls, amps, cum, rots, offs, tabs, dr, ridge


def cloud(K, cx, cy, half, N, NZ, seed):
    zc = (np.arange(NZ) + 0.5) / NZ * 2 * glx.ZH - glx.ZH
    out = np.empty((NZ, N, N), np.float32); d = 2 * half / N
    Ls, amps, cum, rots, offs, tabs, dr, ridge = octaves(K, d, seed)
    turb(out, cx - half, cy - half, d, zc, Ls, amps, cum, rots, offs, tabs, dr, K['warp'], ridge, K['gam'], seed)
    return out, zc, Ls, amps


# ---------- the composition, from the design ----------
def composition(K, N, seed):
    """Maps from the app's own arm courses: the gas before its detail (solar masses a square parsec), where stars may
    be born, the old stars' wave (kit4's), and the rest of kit4's foundation."""
    strands, bar, rmax = found.mw_strands()
    rng = np.random.default_rng(seed); rg = np.random.default_rng(seed + 501); sd = seed * 1000
    ax = (np.arange(N, dtype=np.float32) + 0.5) / N * 2 * EXT - EXT
    X, Y = np.meshgrid(ax, ax); R = np.hypot(X, Y) + 1e-4; TH = np.arctan2(Y, X)
    # the lanes do not follow the courses to the letter: the places are pushed about a little, as by great eddies
    wx = K['wander'] * glx.powerfield(N, 3.4, sd + 11, lmin=0.25, lmax=6.0); wy = K['wander'] * glx.powerfield(N, 3.4, sd + 13, lmin=0.25, lmax=6.0)     # of every size: no wave of one length
    P = np.stack([X.ravel(), Y.ravel()], 1); Pw = np.stack([(X + wx).ravel(), (Y + wy).ravel()], 1); Rp = np.hypot(Pw[:, 0], Pw[:, 1])
    So = np.zeros(N * N, np.float32); Sg = np.zeros(N * N, np.float32)
    for i, s in enumerate(strands):
        wt = K['weights'][i]
        p = s['pts']; seg = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; L = seg[-1]
        m = max(8, int(L / 0.05)); u = np.linspace(0, L, m)
        q = np.stack([np.interp(u, seg, p[:, 0]), np.interp(u, seg, p[:, 1])], 1); f = u / L; r = np.hypot(q[:, 0], q[:, 1])
        w = sm(f / s['fade'][0]) * sm((1 - f) / s['fade'][1])
        if K.get('arm_end') and K['arm_end'][i]: w = w * sm((K['arm_end'][i] - r) / 1.5)          # a cast of arms: this one fades before it nears the next bright one
        w = w * np.exp(K['vary'] * (0.8 * found.noise1(m, 5.0 / 0.05, rng) + 0.5 * found.noise1(m, 1.6 / 0.05, rng)))
        if K['patch'] > 0 and wt < 1: w = w * (1 - K['patch'] * sm((f - 0.55) / 0.4) * sm(0.5 + 1.5 * found.noise1(m, 1.2 / 0.05, rng)))
        # the old stars' wave, as kit4 draws it
        wo = K['wold'][i] ** 1.2 * w * (sm((r - K['strong_from']) / K['strong_rise']) if wt >= 1 else 1.0)
        dist, idx = cKDTree(q).query(P, distance_upper_bound=5.0); ok = np.isfinite(dist); idx = np.where(ok, idx, 0)
        a = np.where(ok, wo[idx] * np.exp(-0.5 * (dist / K['sig_old'][i]) ** 2), 0).astype(np.float32)
        So[:] = np.maximum(So, a) * 0.6 + (So + a) * 0.4
        # the gas: a sharp rise on the side the gas comes in from (the lane), a slow fall behind it; gaps along the arm
        wg = wt * w * sm((r - K['arm_from']) / K['arm_rise']) * (1 - K['gap'] * sm(1.4 * found.noise1(m, 2.2 / 0.05, rg) - 0.9))
        dist, idx = cKDTree(q).query(Pw, distance_upper_bound=5.0); ok = np.isfinite(dist); idx = np.where(ok, idx, 0)
        side = np.ones(idx.size)                      # past where the pattern turns with the stars the lane changes sides
        sg = K['sigma'][i]
        t = (np.sign(Rp - r[idx]) * dist + K['lane_off'] * sg * side) * np.sign(side)      # how far behind the lane, kpc
        ein = K['lane_in'] + 0.06 * sg
        prof = np.where(t < 0, np.exp(-0.5 * (t / ein) ** 2), K['lane_share'] * np.exp(-t / (0.2 * K['lane_fall'] * sg)) + (1 - K['lane_share']) * np.exp(-t / (K['lane_fall'] * sg)))
        a = np.where(ok, wg[idx] * prof, 0).astype(np.float32)
        Sg[:] = np.maximum(Sg, a) * 0.6 + (Sg + a) * 0.4
    So = So.reshape(N, N); Sg = Sg.reshape(N, N)
    hR = K['hR']; rm = rmax * 0.82
    ph0 = 2 * np.pi * np.random.default_rng(sd + 90).random()
    Rw = R / (1 + K['lop'] * np.cos(TH - ph0) + 0.05 * glx.grf(N, 12.0, sd + 91))
    Rr = Rw * (1 + K['rim_rag'] * (glx.grf(N, 3.0, sd + 92) + 0.15 * glx.grf(N, 1.0, sd + 93)))           # the rim is ragged
    gas0 = np.exp(-Rw / (1.8 * hR)) * sm((rm * 1.3 - Rr) / (0.45 * rm)) * (1 - K['gas_hole'] * np.exp(-(R / K['hole_r']) ** 2))
    gas0 = gas0 * np.exp(K['gas_lumps'] * glx.grf(N, 4.0, sd + 71))
    cb, sb = math.cos(bar['angle']), math.sin(bar['angle']); xb = cb * (X + wx * 0.5) + sb * (Y + wy * 0.5); yb = -sb * (X + wx * 0.5) + cb * (Y + wy * 0.5)
    inbar = np.exp(-(R / (0.95 * bar['half'])) ** 4)
    sig = gas0 * (K['floor'] * (1 - K['bay_gas'] * inbar) + K['arm_gain'] * Sg)
    sig = sig * (K['sig_sun'] / sig[(R > 7.5) & (R < 8.5)].mean())
    # the bar: two thin lanes on its leading edges, from a small ring at the heart out to its tips
    tt = np.clip(np.abs(xb) / bar['half'], 0, 1.3); lead = SPIN * np.sign(xb)
    yl = lead * K['bar_bow'] * bar['half'] * np.clip(np.sin(np.pi * np.clip(tt, 0, 1)), 0, 1) ** 0.7 * (1 - 0.35 * tt)
    lane = np.exp(-0.5 * ((yb - yl) / (K['bar_lane_w'] * (0.6 + 0.8 * tt))) ** 2) * sm((tt - 0.06) / 0.08) * sm((1.12 - tt) / 0.25) * (0.55 + 0.45 * tt)
    ring = np.exp(-0.5 * ((np.hypot(xb, yb / 0.8) - K['ring_r']) / K['ring_w']) ** 2)
    sig = sig + K['bar_lane'] * lane + K['ring'] * ring
    sfm = sm((K['sf_out'] - Rr) / K['sf_fade']) * sm((Rr - K['sf_in'] + 0.5 * K['sf_in_w']) / K['sf_in_w']) ** 2 * (0.15 + Sg / (0.3 + Sg))      # stars are born in the arms, few between them; none in a ring round the bar
    return dict(So=So, Sg=Sg, sig=sig.astype(np.float32), sfm=sfm.astype(np.float32), X=X, Y=Y, R=R, Rw=Rw, Rr=Rr, bar=bar, rmax=rmax, rm=rm, hR=hR)


def samp(a, X, Y):
    return glx.sample(a, X, Y, mode='nearest')


def dust5(G, box, N, log=print):
    """The dust cloud of a square part: the composition times the detail, in optical depth a kpc of visual light; and
    its column (solar masses a square parsec). The same fields at any fineness."""
    K = G['K']; cx, cy, half = box; t0 = time.time(); NZ = K['nz']
    s, zc, Ls, amps = cloud(K, cx, cy, half, N, NZ, K['seed'])
    log('fields %.0f s (%d sizes, %.0f to %.0f pc)' % (time.time() - t0, Ls.size, Ls[0] * 1000, Ls[-1] * 1000))
    extra = 0.5 * float((amps[G['nglob']:] ** 2).sum()) if 'nglob' in G else 0.0
    if 'lognorm' not in G: G['lognorm'] = float(np.log(np.exp(s[NZ // 2, ::4, ::4].astype(np.float64)).mean())); G['nglob'] = Ls.size
    ax = (np.arange(N, dtype=np.float32) + 0.5) / N * 2 * half - half; X, Y = np.meshgrid(ax + cx, ax + cy); R = np.hypot(X, Y)
    whole = half >= EXT
    g = (lambda a: a) if whole else (lambda a: samp(a, X, Y))
    sig0 = g(G['sig0']); z0 = g(G['z0']); h = g(G['hz'])
    rich = np.clip(10 ** (-K['zgrad'] * (R - 8.0)), 0.25, 2.2) * sm((K['dust_out'] - g(G['Rr'])) / K['dust_fade'])
    dz = 2 * glx.ZH / NZ; col = np.zeros((N, N), np.float32)
    for l in range(NZ):
        prof = np.exp(-0.5 * ((zc[l] - z0) / h) ** 2) / (h * 2.5066)
        s[l] = np.exp(s[l] - (G['lognorm'] + extra)) * sig0 * prof; col += s[l] * dz
    hole = holes(G, box, N, col)
    s *= (hole * rich * K['kappa'])[None]; col *= hole
    log('dust %.0f s' % (time.time() - t0))
    return s, col


def holes(G, box, N, col):
    """Young clusters open ragged holes in the dust round them: larger with age and mass; dense gas gives way last,
    so the edges follow the dust's own texture."""
    K = G['K']; C = G.get('C')
    if C is None or K['hole'] <= 0: return np.ones_like(col)
    cx, cy, half = box; pxk = N / (2 * half); f = EXT / half
    y = C['age'] < K['hole_age']; a = C['age'][y]; m = C['mass'][y]
    rh = K['hole_r'] * m ** 0.3 * np.sqrt(np.maximum(a, 1.0) / 5.0)                  # kpc
    pk = np.clip((a - 2.0) / 8.0, 0, 1.3) * m ** 0.25
    E = np.zeros_like(col); edges = [e / K.get('unit', 1.0) for e in (0, 0.03, 0.06, 0.12, 0.25, 9)]
    for lo, hi in zip(edges[:-1], edges[1:]):
        b = (rh >= lo) & (rh < hi)
        if not b.any(): continue
        rr = max(float(np.average(rh[b], weights=pk[b] + 1e-9)) * pxk, 0.6)
        sp = glx.splat2d(N, (C['x'][y][b] - cx) * f, (C['y'][y][b] - cy) * f, (pk[b] * 2 * np.pi * rr * rr).astype(np.float32))
        E += ndi.gaussian_filter(sp, rr)
    rel = col / (ndi.gaussian_filter(col, 0.15 * pxk) + 0.5)
    return np.exp(-K['hole'] * E / np.maximum(rel, 0.15) ** 0.7).astype(np.float32)


def hii5(G, sig, box, N):
    """Glowing gas: each young cluster lights the gas round it, out to a reach that grows with its mass and age; the
    glow takes the gas's own shape there (rims, threads), so no two are alike and none is a ball."""
    K = G['K']; C = G['C']; cx, cy, half = box; f = EXT / half; pxk = N / (2 * half)
    y = C['age'] < 10.0; a = C['age'][y]; m = C['mass'][y]
    ion = np.clip(m - K['hii_least'], 0, None) ** K['hii_pow'] * np.clip(1.0 - a / 10.0, 0, 1) ** 0.7
    rs = 0.008 * m ** 0.33 * (0.5 + a / 5.0); out = np.zeros((N, N), np.float32); edges = [0, 0.02, 0.04, 0.08, 0.16, 9]
    for lo, hi in zip(edges[:-1], edges[1:]):
        b = (rs >= lo) & (rs < hi) & (ion > 0)
        if not b.any(): continue
        rr = max(float(np.average(rs[b], weights=ion[b])) * pxk, 0.6)
        out += ndi.gaussian_filter(glx.splat2d(N, (C['x'][y][b] - cx) * f, (C['y'][y][b] - cy) * f, ion[b].astype(np.float32)), rr)
    tex = sig / (ndi.gaussian_filter(sig, 0.06 * pxk) + 1.0)
    return (K['hii'] * K['hii_gain5'] * 2.2e-4 * out * pxk * pxk * np.clip(tex, 0.03, 4.0) ** K['hii_gas5']).astype(np.float32)


def cellhash(ix, iy, s):
    h = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + s * 1274126177) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFFFF) / float(0x1000000)


def clusters(K, F, col, z0, rng):
    """Clusters born where the gas is dense (a steep law), ten times fewer for ten times heavier, over the last 300 Myr;
    a cloud complex bears its clusters within a few Myr of each other. Each has been carried by the disc's turning
    since, while the arms' pattern moved on: so the young lie just behind the lane, the older fill the band."""
    N = col.shape[0]; n = int(K['ncl'])
    un = np.exp(K['sf_uneven'] * (0.8 * glx.grf(N, 0.35, K['seed'] * 1000 + 83) + 0.6 * glx.grf(N, 1.2, K['seed'] * 1000 + 84)))      # some complexes bear far more than others
    p = (col.astype(np.float64) ** K['sf_pow'] * F['sfm'] * un).ravel(); p /= p.sum()
    idx = rng.choice(p.size, n, p=p)
    x = F['X'].ravel()[idx] + (rng.random(n) - 0.5) * 2 * EXT / N; y = F['Y'].ravel()[idx] + (rng.random(n) - 0.5) * 2 * EXT / N
    mass = (1 - rng.random(n) * (1 - 300.0 ** -1.0)) ** (-1.0)
    T = K['t_stars']; u = rng.random(n); big = (u < 0.4).astype(np.int64) + (u < 0.7); ep = np.choose(big, [K['ep_small'], 0.18, K['ep_big'] * 1.5])
    jx = 0.35 * glx.sample(F['jit'][0], x, y); jy = 0.35 * glx.sample(F['jit'][1], x, y)          # the complexes' bounds are not squares
    kx = np.floor(x / ep + jx * (0.3 / ep)); ky = np.floor(y / ep + jy * (0.3 / ep)); ks = big + 1 + K['seed']
    a0 = T * cellhash(kx, ky, ks)
    # the arms' pattern is no clockwork: each complex has met it a little sooner or later
    dom = K['pat_var'] * 1.7 * (cellhash(kx, ky, ks + 10) + cellhash(kx, ky, ks + 20) - 1.0) / 0.41 * 0.5 + 0.001 * rng.standard_normal(n)
    age = np.clip(a0 + (3.0 + 0.06 * a0) * rng.standard_normal(n), 0.05, T)
    r = np.hypot(x, y); om = SPIN * V0 / np.sqrt(r * r + RC * RC); omp = SPIN * V0 / K['corot']
    kap = 1.414 * np.abs(om)
    sr = np.minimum(K['cl_v'] * age, K['cl_v'] / kap)                        # a cluster's own small speed, held in by the turning
    dr = sr * rng.standard_normal(n); r2 = r + dr
    rel = SPIN * K['v_cross'] / (0.2 * np.maximum(r, 2.0))          # stars leave the lane at one speed across the arm everywhere: no place where all ages pile up
    th = np.arctan2(y, x) + (rel + dom) * age + (sr * rng.standard_normal(n) + SPIN * dr * V0 / np.maximum(r, 1.0) * age) / r
    xn = r2 * np.cos(th); yn = r2 * np.sin(th)
    z = glx.sample(z0, xn, yn, mode='nearest') * np.exp(-age / 60.0) + (0.012 + 0.0003 * age) * rng.standard_normal(n)
    C = dict(x=xn.astype(np.float32), y=yn.astype(np.float32), z=z.astype(np.float32), mass=mass.astype(np.float32), age=age.astype(np.float32))
    # its stars: each with a small speed of its own; they spread, and the turning draws the spread into a streak
    nm = np.maximum(1, np.round(mass * K['mem_per'])).astype(np.int64); ci = np.repeat(np.arange(n, dtype=np.int32), nm); M = ci.size
    a = age[ci]; rc_ = np.hypot(xn, yn)[ci] + 0.3; ux = xn[ci] / rc_; uy = yn[ci] / rc_
    s = 0.003 * mass[ci] ** 0.3 + np.minimum(K['mem_v'] * a, K['mem_v'] / kap[ci])
    d1 = s * rng.standard_normal(M); d2 = s * rng.standard_normal(M) + SPIN * d1 * (V0 / np.maximum(rc_, 1.0)) * np.minimum(a, 60.0)     # after some 60 Myr a star's own circling has mixed the streak away
    Sm = dict(x=(xn[ci] + d1 * ux - d2 * uy).astype(np.float32), y=(yn[ci] + d1 * uy + d2 * ux).astype(np.float32), ci=ci)
    return C, Sm


def build(K, log=print):
    K = {**make3.DEF, **make4.DEF4, **{k: v for k, v in found4.MW.items() if k != 'hist'}, **make4.LIGHT4, **F5, 'mem_per': 1.0, **K}
    if K['N'] < 2048: q = (K['N'] / 2048.0) ** 2; K.update(ncl=K['ncl'] * q, npts=K['npts'] * q, gen_pts=K['gen_pts'] * q, gen_groups=K['gen_groups'] * q, nold=K['nold'] * q)     # a draft
    N = K['N']; seed = K['seed']; rng = np.random.default_rng(seed); t0 = time.time(); sd = seed * 1000
    F = composition(K, N, seed); log('composition %.0f s' % (time.time() - t0))
    S = F['So']; R = F['R']; Rw = F['Rw']; hR = F['hR']; rm = F['rm']; bar = F['bar']; X = F['X']; Y = F['Y']
    d = glx.design(seed=seed, N=N, hR=hR, rmax=rm, bar=K['bar_light'], bar_len=bar['half'] * K['bar_reach'], bar_axis=K['bar_axis'],
                   bar_angle=math.degrees(bar['angle']), bulge=K['bulge'], bulge_r=K['bulge_r'], bulge_q=K['bulge_q'], hz_old=K['hz_old'], warp=K['warp'])
    G = dict(d=d, N=N, K=K, mpar=1.0, sig0=F['sig'], Rr=F['Rr'].astype(np.float32))
    G['z0'] = (K['z0'] * (glx.grf(N, 1.0, sd + 61) + 0.5 * glx.grf(N, 0.4, sd + 62))).astype(np.float32)        # the layer's middle heaves a little
    G['hz'] = (K['zrms'] * np.exp(K['h_var'] * glx.grf(N, 1.5, sd + 63))).astype(np.float32)
    # old light, as kit4: smooth, a broad swell along the arms, a thin long bar in a fainter oval, dim bays
    Sb = ndi.gaussian_filter(S, 0.25 * N / (2 * EXT)) * sm((K['arm_out'] - Rw) / K['arm_fade'])
    edge = sm((rm * 1.3 - Rw) / (1.0 * rm))
    G['old2d'] = ((np.exp(-Rw / hR) + K['mid_disc'] * np.exp(-Rw / (1.8 * hR))) * edge * (1 + K['old_arm'] * np.minimum(Sb, 1.4)) + K['outer'] * np.exp(-Rw / (2.2 * hR)) * sm((1.3 * rm - Rw) / (0.7 * rm))).astype(np.float32)
    cb, sb = math.cos(bar['angle']), math.sin(bar['angle']); xb = cb * X + sb * Y; yb = -sb * X + cb * Y
    a2 = K['bar2_a'] * bar['half']
    G['old2d'] += (K['bar2'] * np.exp(-((np.abs(xb) / a2) ** 2 + (np.abs(yb) / (K['bar2_q'] * a2)) ** 2) ** K['bar2_p'])).astype(np.float32)
    G['old2d'] += (K['lens'] * np.exp(-((np.abs(xb) / (K['lens_a'] * bar['half'])) ** 2 + (np.abs(yb) / (K['lens_b'] * bar['half'])) ** 2) ** 0.75)).astype(np.float32)
    G['old2d'] *= (1 - K['bay'] * np.exp(-(R / (0.95 * bar['half'])) ** 4) * (1 - np.exp(-(yb / (K['bay_w'] * bar['half'])) ** 2))).astype(np.float32)
    # the gas with its detail, before any star: where stars are born
    hole0 = K['hole']; K['hole'] = 0.0
    dust, col = dust5(G, (0.0, 0.0, EXT), N, log); K['hole'] = hole0
    F['jit'] = (glx.grf(N, 0.5, sd + 81), glx.grf(N, 0.5, sd + 82))
    C, Sm = clusters(K, F, col, G['z0'], rng); G['C'] = C; log('clusters %.0f s: %d, %d stars of theirs' % (time.time() - t0, C['x'].size, Sm['ci'].size))
    hl = holes(G, (0.0, 0.0, EXT), N, col); dust *= hl[None]; col *= hl
    G['dust'] = dust; G['sig'] = col
    Sr = Sb * np.exp(K['wave_rag'] * (glx.grf(N, 2.0, sd + 41) + 0.7 * glx.grf(N, 0.6, sd + 42)))
    st = make4.stars3(C, Sm, K, rng, C['z'], lambda x, y: glx.sample(Sr, x, y, mode='nearest'))
    yy = C['age'][Sm['ci']] < 10.0; G['Sy'] = dict(x=Sm['x'][yy], y=Sm['y'][yy], ci=Sm['ci'][yy]); G['nyoung'] = st['x'].size
    no = int(K['nold'])
    po = (G['old2d'] * (R < 1.4 * rm)).ravel().astype(np.float64); po /= po.sum()
    idx = rng.choice(po.size, no, p=po)
    ox = X.ravel()[idx] + (rng.random(no) - 0.5) * 2 * EXT / N; oy = Y.ravel()[idx] + (rng.random(no) - 0.5) * 2 * EXT / N
    ol = (1 - rng.random(no) * (1 - 3000.0 ** -K['old_slope'])) ** (-1 / K['old_slope']) * 0.07 * K['old_lum']
    oc = np.tile(np.array([1.0, 0.78, 0.55], np.float32), (no, 1)); oc[rng.random(no) < 0.3] = np.array([1.0, 0.9, 0.8], np.float32)
    G['stars'] = dict(x=np.concatenate([st['x'], ox.astype(np.float32)]), y=np.concatenate([st['y'], oy.astype(np.float32)]),
                      z=np.concatenate([st['z'], (0.25 * rng.standard_normal(no)).astype(np.float32)]),
                      lum=np.concatenate([st['lum'], ol.astype(np.float32)]), col=np.concatenate([st['col'], oc]))
    G['hii'] = hii5(G, G['sig'], (0.0, 0.0, EXT), N)
    Mz = 256
    axm = (np.arange(Mz, dtype=np.float32) + 0.5) / Mz * 2 * EXT - EXT; Xm, Ym = np.meshgrid(axm, axm); Rm = np.hypot(Xm, Ym)
    zw = (0.035 * glx.grf(Mz, 5.0, sd + 90) + 0.02 * glx.grf(Mz, 2.0, sd + 91)) * sm(Rm / 3.0) \
        + d['warp'] * 0.9 * sm((Rm - 0.55 * rm) / (0.8 * rm)) ** 2 * np.sin(np.arctan2(Ym, Xm) - 0.6)
    G['zw'] = zw.astype(np.float32)
    s = G['stars']; s['z'] = (s['z'] + glx.sample(G['zw'], s['x'], s['y'], mode='nearest')).astype(np.float32)
    G['field'] = np.zeros((64, 64), np.float32)
    log('made %.0f s' % (time.time() - t0))
    return G


def local(G, cx, cy, half, N=2048, log=print):
    """A finer dust cloud and finer glowing gas for the part in view: the same fields drawn finer, more sizes below."""
    G2 = dict(G)
    G2['dust'], sig = dust5(G, (cx, cy, half), N, log); G2['dbox'] = (cx, cy, half)
    G2['hii'] = hii5(G, sig, (cx, cy, half), N); G2['hbox'] = (cx, cy, half)
    return G2


if __name__ == '__main__':
    K = {}
    for a in sys.argv[2:]:
        k, v = a.split('=', 1); K[k] = eval(v)
    t = time.time(); G = build(K, log=lambda *a: print(*a, flush=True))
    from PIL import Image
    def pic(a, path, top): Image.fromarray((np.clip(np.sqrt(a[::-1] / top), 0, 1) * 255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS).save(path, quality=90)
    pic(G['sig0'], OUT + 'comp5_%s.jpg' % sys.argv[1], 80.0); pic(G['sig'], OUT + 'gas5_%s.jpg' % sys.argv[1], 120.0)
    C = G['C']; yv = C['age'] < 15; hh = np.histogram2d(C['y'][yv], C['x'][yv], bins=1024, range=[[-20, 20], [-20, 20]], weights=C['mass'][yv])[0]; pic(hh, OUT + 'new5_%s.jpg' % sys.argv[1], 30.0)
    pickle.dump(G, open(OUT + 'G3_%s.pkl' % sys.argv[1], 'wb'), protocol=4); print(sys.argv[1], 'made in %.0f s' % (time.time() - t), flush=True)
