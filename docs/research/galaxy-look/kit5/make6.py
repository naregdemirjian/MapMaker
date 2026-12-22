# Round 5: way F mended by its causes. It takes make5 and replaces only what changes:
#   1. stars of an age are born in the gas of that age (make5 bore every age in today's gas and carried it: a smear);
#   2. amounts: the old light's arm wave weak, young light a modest layer, older stars an even haze, not a band;
#   3. arms as arms: a cast of few bright arms on the app's courses (layout a), or a fresh layout drawn by rule (b);
#   4. the middle: faint dust spiralling into the heart, ragged ramps, no outline.
#   python3 make6.py <name> [layout='a'|'b'] [key=value ...]      -> G3_<name>.pkl in GLX_OUT
import sys, os, time, math, pickle, numpy as np
from scipy import ndimage as ndi
import make5
from make5 import glx, found, found4, make3, make4, sm, EXT, V0, RC, SPIN, OUT

AGES = [0, 4, 8, 14, 22, 35, 55, 85, 130, 200, 300]          # the groups by age, Myr
SUN = (-8.18, 0.0)                                           # the Sun's place in the app's Milky Way, kpc

F6 = dict(
    layout='a', old_arm=0.45, v_cross=0.008, star_lum=0.33, gen_lum=0.22, old_gain=0.9, sf_out=20.0, dust_out=19.0,
    haze_arm=0.35, haze_mottle=0.3, haze_hR=1.7, slice_thin=0.13, shear_age=20.0,
    in_dust=0.3, floor=0.18, in_pitch=14.0, in_r=2.6, bar_lane=0.0, rag=0.5, sf_in=3.5, sf_in_w=2.5, hii_gain5=4.0, hii_reach=0.006, hii_gas5=1.3, hii_least=1.5, hii_cap=2.5, hii_steep=0.9, mid_disc=0.35, outer=0.4, kappa=0.3, bar2=2.4, gen_slope=2.6, sf_pow=1.15, young_col=(0.62, 0.8, 1.0), bay=0.2)
# layout a: the app's seven courses, cast as round 4's last trial (few bright arms, widths by the room)
# the ring at 6 to 7 kpc undone: Sagittarius (all but a circle there) faint, Perseus bright only from 7.5 kpc out
CAST_A = dict(weights=[1.1, 1.25, 0.3, 0.65, 0.25, 0.25, 0.25], wold=[1.2, 1.3, 0.3, 0.7, 0.3, 0.3, 0.3], sigma=[0.6, 0.8, 0.3, 0.6, 0.25, 0.25, 0.25],
              sig_old=[0.7, 0.9, 0.35, 0.7, 0.3, 0.3, 0.3], arm_end=[9.5, 0, 0, 0, 0, 0, 0], arm_start=[0, 7.0, 0, 0, 0, 0, 0])


def layout_a(K):
    """The app's own courses; a course may be told to begin further out (its inner part is left to the fainter arms)."""
    st, bar, rmax = found.mw_strands()
    for s, r0 in zip(st, K['arm_start']):
        if r0 > 0:
            keep = np.hypot(s['pts'][:, 0], s['pts'][:, 1]) >= r0; s['pts'] = s['pts'][keep]; s['fade'] = (0.12, s['fade'][1])
    return st, bar, rmax
# layout b: two like great arms from the bar's tips, two lesser between them, a spur at the Sun
CAST_B = dict(weights=[1.25, 1.25, 0.6, 0.6, 0.3], wold=[1.3, 1.3, 0.6, 0.6, 0.3], sigma=[0.8, 0.8, 0.35, 0.35, 0.25], sig_old=[0.9, 0.9, 0.4, 0.4, 0.3],
              arm_end=[0, 0, 0, 0, 0], v_cross=0.014, star_lum=0.33, b_pitch=11.2, b_r0=5.0, b_r1=19.0, b_less=6.6, b_less_r=(3.8, 12.5), b_great_at_sun=10.2)


def layout_b(K, seed):
    """A Milky Way drawn by rule, traced from nothing: the app's bar; two like great arms leaving just beyond the bar's
    tips, a little over one turn; two lesser arms between them; a short spur by the Sun. Every course wanders."""
    _, bar, rmax = found.mw_strands(); rng = np.random.default_rng(seed + 77)
    sun_th = math.atan2(SUN[1], SUN[0]); t = math.tan(math.radians(K['b_pitch'])); out = []
    def course(r_at, th_at, ra, rb, name, fade, wob=0.035, pin=None):
        th = np.linspace(th_at + math.log(ra / r_at) / t, th_at + math.log(rb / r_at) / t, 700)
        w = wob * (0.8 * found.noise1(700, 160, rng) + 0.5 * found.noise1(700, 50, rng)); w = w - w[np.argmin(np.abs(th - (th_at if pin is None else pin)))]          # the wander leaves the arm where the Sun's place needs it
        r = r_at * np.exp((th - th_at) * t + w)
        out.append(dict(name=name, weight=1.0, width=0.7, pts=np.stack([r * np.cos(th), r * np.sin(th)], 1), fade=fade))
    r0 = K['b_r0']
    for k in (0, 1): course(r0, bar['angle'] + k * math.pi, r0, K['b_r1'], 'great %d' % k, (0.05, 0.3), pin=sun_th + 2 * math.pi * k)
    a, b = K['b_less_r']
    for k in (0, 1): course(K['b_less'], sun_th + k * math.pi, a, b * (1.0 if k == 0 else 1.1), 'lesser %d' % k, (0.15, 0.35), 0.05)
    ts = math.tan(math.radians(19.0)); th = np.linspace(-0.22, 0.22, 80) + sun_th; r = (abs(SUN[0]) + 0.45) * np.exp((th - sun_th) * ts)
    out.append(dict(name='spur', weight=1.0, width=0.4, pts=np.stack([r * np.cos(th), r * np.sin(th)], 1), fade=(0.3, 0.3)))
    return out, bar, rmax


def birth_field(K, F, col, g, amid, N):
    """Where stars of one age were born: the same composition, with the gas's detail drawn afresh for every size whose
    life is shorter than that age. Only the column is needed: a thin sheet through the layer's middle."""
    if amid < 4.0: return col.astype(np.float64)
    seed = K['seed']; d = 2 * EXT / N
    Ls, amps, cum, rots, offs, tabs, dr, ridge = make5.octaves(K, d, seed)
    life = K['life0'] * Ls ** K['life_pow']
    for o in range(Ls.size):
        if life[o] < amid:
            rng = np.random.default_rng(seed * 7919 + 31 * o + 5 + 100003 * (g + 1))
            q, _ = np.linalg.qr(rng.standard_normal((3, 3))); rots[o] = q; offs[o] = rng.random(3) * 1000
    amps = amps * np.minimum(1.0, (Ls / K['slice_thin']) ** 0.5)          # a column through the layer evens out the sizes thinner than it
    cum = np.sqrt(np.concatenate([[1e-9], np.cumsum(amps ** 2)[:-1]]))
    out = np.empty((1, N, N), np.float32)
    make5.turb(out, -EXT, -EXT, d, np.array([0.0]), Ls, amps, cum, rots, offs, tabs, dr, K['warp'], ridge, K['gam'], seed)
    return F['sig'].astype(np.float64) * np.exp(out[0].astype(np.float64))


def clusters6(K, F, col, z0, rng):
    """Clusters in groups by age, each group born in the gas of its own time, then carried as make5 carries them."""
    N = col.shape[0]; T = float(AGES[-1]); sd = K['seed'] * 1000; P = {k: [] for k in ('x', 'y', 'age', 'dom')}
    for g, (a0, a1) in enumerate(zip(AGES[:-1], AGES[1:])):
        n = int(round(K['ncl'] * (a1 - a0) / T)); s2 = sd + 2000 + 10 * g
        un = np.exp(K['sf_uneven'] * (0.8 * glx.grf(N, 0.35, s2 + 3) + 0.6 * glx.grf(N, 1.2, s2 + 4)))
        p = (birth_field(K, F, col, g, 0.5 * (a0 + a1), N) ** K['sf_pow'] * F['sfm'] * un).ravel(); p /= p.sum()
        idx = rng.choice(p.size, n, p=p)
        x = F['X'].ravel()[idx] + (rng.random(n) - 0.5) * 2 * EXT / N; y = F['Y'].ravel()[idx] + (rng.random(n) - 0.5) * 2 * EXT / N
        P['x'].append(x); P['y'].append(y); P['age'].append(np.clip(a0 + (a1 - a0) * rng.random(n), 0.05, T))
        P['dom'].append(K['pat_var'] * glx.sample(glx.grf(N, 1.0, s2 + 5), x, y) + 0.001 * rng.standard_normal(n))     # the arms' pattern is no clockwork
    x = np.concatenate(P['x']); y = np.concatenate(P['y']); age = np.concatenate(P['age']); dom = np.concatenate(P['dom']); n = x.size
    mass = (1 - rng.random(n) * (1 - 300.0 ** -1.0)) ** (-1.0)
    r = np.hypot(x, y); om = SPIN * V0 / np.sqrt(r * r + RC * RC); kap = 1.414 * np.abs(om)
    sr = np.minimum(K['cl_v'] * age, K['cl_v'] / kap)
    dr = sr * rng.standard_normal(n); r2 = r + dr
    rel = SPIN * K['v_cross'] / (0.2 * np.maximum(r, 2.0))
    th = np.arctan2(y, x) + (rel + dom) * age + (sr * rng.standard_normal(n) + SPIN * dr * V0 / np.maximum(r, 1.0) * np.minimum(age, K['shear_age'])) / r
    xn = r2 * np.cos(th); yn = r2 * np.sin(th)
    z = glx.sample(z0, xn, yn, mode='nearest') * np.exp(-age / 60.0) + (0.012 + 0.0003 * age) * rng.standard_normal(n)
    C = dict(x=xn.astype(np.float32), y=yn.astype(np.float32), z=z.astype(np.float32), mass=mass.astype(np.float32), age=age.astype(np.float32))
    nm = np.maximum(1, np.round(mass * K['mem_per'])).astype(np.int64); ci = np.repeat(np.arange(n, dtype=np.int32), nm); M = ci.size
    a = age[ci]; rc_ = np.hypot(xn, yn)[ci] + 0.3; ux = xn[ci] / rc_; uy = yn[ci] / rc_
    s = 0.003 * mass[ci] ** 0.3 + np.minimum(K['mem_v'] * a, K['mem_v'] / kap[ci])
    d1 = s * rng.standard_normal(M); d2 = s * rng.standard_normal(M) + SPIN * d1 * (V0 / np.maximum(rc_, 1.0)) * np.minimum(a, K['shear_age'])   # the stars' own circling mixes a streak away
    Sm = dict(x=(xn[ci] + d1 * ux - d2 * uy).astype(np.float32), y=(yn[ci] + d1 * uy + d2 * ux).astype(np.float32), ci=ci)
    return C, Sm


def stars6(C, Sm, K, rng, F, Sb, N):
    """The young light, from points: each cluster's stars a small loose round patch that grows with age (no streak);
    and the stars of 0.3 to 1 billion years as an even blue-cream haze over the whole disc, faintly mottled."""
    ci = Sm['ci']; age = C['age'][ci].astype(np.float64); nm = ci.size; sd = K['seed'] * 1000
    L = (np.maximum(age, K['age_flat']) / K['age_flat']) ** -K['age_pow']
    L = L * sm((K['rim_out'] - np.hypot(Sm['x'], Sm['y'])) / K['rim_fade'])
    w = L ** 0.7; cnt = rng.multinomial(int(K['npts']), w / w.sum())
    mi = np.repeat(np.arange(nm, dtype=np.int32), cnt); a = age[mi].astype(np.float32); n = mi.size
    lum = (L[mi] / np.maximum(cnt[mi], 1)).astype(np.float32)
    lum *= ((1 - rng.random(n, dtype=np.float32) * (1 - 3000.0 ** -1.35)) ** (-1 / 1.35)) / 3.3
    sr = 0.006 + np.minimum(0.0012 * a, 0.035)
    sx = Sm['x'][mi] + sr * rng.standard_normal(n, dtype=np.float32); sy = Sm['y'][mi] + sr * rng.standard_normal(n, dtype=np.float32)
    sz = C['z'][ci][mi] * np.exp(-a / 120.0) + (0.012 + 0.0006 * a) * rng.standard_normal(n, dtype=np.float32)
    t = np.clip(np.log10(a + 1.0) / 2.4, 0, 1)[:, None]
    col = (1 - t) * np.array(K['young_col'], np.float32) + t * np.array([0.92, 0.93, 1.0], np.float32)
    col[rng.random(n) < 0.02] = np.array([1.0, 0.6, 0.35], np.float32)
    lum = lum * (K['star_lum'] * 4.6e6 / lum.sum())
    n2 = int(K['gen_pts']); R = F['R']; Rw = F['Rw']
    mot = np.exp(K['haze_mottle'] * (0.7 * glx.grf(N, 1.6, sd + 301) + 0.6 * glx.grf(N, 0.5, sd + 302) + 0.4 * glx.grf(N, 0.15, sd + 303)))
    p = (np.exp(-Rw / (K['haze_hR'] * F['hR'])) * sm((K['rim_out'] - F['Rr']) / K['rim_fade']) * (1 + K['haze_arm'] * np.minimum(Sb, 1.4)) * mot).ravel().astype(np.float64); p /= p.sum()
    idx = rng.choice(p.size, n2, p=p)
    gx = F['X'].ravel()[idx] + (rng.random(n2) - 0.5) * 2 * EXT / N; gy = F['Y'].ravel()[idx] + (rng.random(n2) - 0.5) * 2 * EXT / N
    gz = 0.09 * rng.standard_normal(n2)
    gl = ((1 - rng.random(n2, dtype=np.float32) * (1 - 3000.0 ** -K['gen_slope'])) ** (-1 / K['gen_slope'])); gl *= K['gen_lum'] * 4.6e6 / gl.sum()
    tw = sm((np.hypot(gx, gy) - K['warm_r0']) / (K['warm_r1'] - K['warm_r0']))[:, None].astype(np.float32)
    gc = (1 - tw) * np.array(K['gen_warm'], np.float32) + tw * np.array(K['gen_col'], np.float32)
    return dict(x=np.concatenate([sx, gx]).astype(np.float32), y=np.concatenate([sy, gy]).astype(np.float32), z=np.concatenate([sz, gz]).astype(np.float32),
                lum=np.concatenate([lum, gl]).astype(np.float32), col=np.concatenate([col, gc]).astype(np.float32))


def hii6(G, sig, box, N):
    """Glowing gas as make5's, but each knot's reach smaller and its shape taken more from the gas round it: many small
    sharp knots of very unequal size; only the few heaviest young clusters make a large one."""
    K = G['K']; C = G['C']; cx, cy, half = box; f = EXT / half; pxk = N / (2 * half)
    y = C['age'] < 10.0; a = C['age'][y]; m = C['mass'][y]
    on = (m > K['hii_least']); fade = np.clip(1.0 - a / 10.0, 0, 1) ** 0.7
    rs = K['hii_reach'] * m ** 0.45 * (0.4 + a / 8.0)                   # kpc: 4 pc for the least, 80 for the heaviest
    out = np.zeros((N, N), np.float32); edges = [0, 0.006, 0.012, 0.024, 0.05, 0.1, 9]
    for lo, hi in zip(edges[:-1], edges[1:]):
        b = (rs >= lo) & (rs < hi) & on
        if not b.any(): continue
        rr = max(float(np.average(rs[b])) * pxk, 0.45)
        flux = (fade[b] * (m[b] / 60.0) ** K['hii_steep'] * (rs[b] * pxk) ** 2 * 2 * np.pi).astype(np.float32)          # a steep law: the few heavy clusters light wide bright knots, the many light ones are all but unseen
        out += ndi.gaussian_filter(glx.splat2d(N, (C['x'][y][b] - cx) * f, (C['y'][y][b] - cy) * f, flux), rr)
    out = K['hii_cap'] * (1 - np.exp(-out / K['hii_cap']))               # where knots overlap the gas is lit once
    tex = sig / (ndi.gaussian_filter(sig, 0.06 * pxk) + 1.0)
    return (K['hii'] * K['hii_gain5'] * out * np.clip(tex, 0.02, 5.0) ** K['hii_gas5']).astype(np.float32)


make5.hii5 = hii6          # close views (make5.local) draw the same glowing gas


def middle(K, F, N, seed):
    """Step 4: faint dust spiralling into the heart (several thin ragged courses by lot, not a wave of one length),
    and the inner edge of star birth a ragged ramp."""
    if K['in_dust'] <= 0: return
    X, Y, R = F['X'], F['Y'], F['R']; rng = np.random.default_rng(seed + 909); t = math.tan(math.radians(K['in_pitch'])); g = np.zeros((N, N), np.float32)
    wx = 0.25 * glx.powerfield(N, 3.2, seed * 1000 + 21, lmin=0.15, lmax=3.0); wy = 0.25 * glx.powerfield(N, 3.2, seed * 1000 + 23, lmin=0.15, lmax=3.0)
    Xw = X + wx; Yw = Y + wy; Rp = np.hypot(Xw, Yw) + 1e-3; TH = np.arctan2(Yw, Xw)
    for k in range(7):
        ph = rng.random() * 2 * np.pi; pk = t * (0.7 + 0.8 * rng.random()); wd = 0.05 + 0.07 * rng.random(); r_in = 0.25 + 0.5 * rng.random(); r_out = 2.5 + 3.0 * rng.random()
        u = (TH - ph - SPIN * (-np.log(Rp / 0.3) / pk)) / (2 * np.pi); du = (u - np.round(u)) * 2 * np.pi * Rp * math.sin(math.atan(pk))        # distance across the course, kpc
        g += (0.5 + rng.random()) * np.exp(-0.5 * (du / (wd * (0.5 + Rp / 3.0))) ** 2) * sm((Rp - r_in) / 0.5) * sm((r_out - Rp) / 2.0)
    F['sig'] = (F['sig'] + K['in_dust'] * g * np.exp(-R / K['in_r']) * K['sig_sun']).astype(np.float32)


def build(K, log=print):
    cast = CAST_B if K.get('layout', 'a') == 'b' else CAST_A
    K = {**make3.DEF, **make4.DEF4, **{k: v for k, v in found4.MW.items() if k != 'hist'}, **make4.LIGHT4, **make5.F5, 'mem_per': 1.0, **F6, **cast, **K}
    if K['N'] < 2048: q = (K['N'] / 2048.0) ** 2; K.update(ncl=K['ncl'] * q, npts=K['npts'] * q, gen_pts=K['gen_pts'] * q, gen_groups=K['gen_groups'] * q, nold=K['nold'] * q)
    N = K['N']; seed = K['seed']; rng = np.random.default_rng(seed); t0 = time.time(); sd = seed * 1000
    if K['layout'] == 'b':
        Lb = layout_b(K, seed); found.mw_strands = lambda: Lb
    else:
        La = layout_a(K); found.mw_strands = lambda: La
    F = make5.composition(K, N, seed); middle(K, F, N, seed); log('composition %.0f s' % (time.time() - t0))
    if K['rag'] > 0:                                           # the inner edge of star birth: a ragged ramp, not a circle
        F['sfm'] = (F['sfm'] * np.exp(K['rag'] * (glx.grf(N, 1.5, sd + 95) + 0.7 * glx.grf(N, 0.5, sd + 96)) * sm((7.0 - F['R']) / 4.0))).astype(np.float32)
    S = F['So']; R = F['R']; Rw = F['Rw']; hR = F['hR']; rm = F['rm']; bar = F['bar']; X = F['X']; Y = F['Y']
    d = glx.design(seed=seed, N=N, hR=hR, rmax=rm, bar=K['bar_light'], bar_len=bar['half'] * K['bar_reach'], bar_axis=K['bar_axis'],
                   bar_angle=math.degrees(bar['angle']), bulge=K['bulge'], bulge_r=K['bulge_r'], bulge_q=K['bulge_q'], hz_old=K['hz_old'], warp=K['warp'])
    G = dict(d=d, N=N, K=K, mpar=1.0, sig0=F['sig'], Rr=F['Rr'].astype(np.float32))
    G['z0'] = (K['z0'] * (glx.grf(N, 1.0, sd + 61) + 0.5 * glx.grf(N, 0.4, sd + 62))).astype(np.float32)
    G['hz'] = (K['zrms'] * np.exp(K['h_var'] * glx.grf(N, 1.5, sd + 63))).astype(np.float32)
    Sb = ndi.gaussian_filter(S, 0.25 * N / (2 * EXT)) * sm((K['arm_out'] - Rw) / K['arm_fade'])
    edge = sm((rm * 1.3 - Rw) / (1.0 * rm))
    G['old2d'] = ((np.exp(-Rw / hR) + K['mid_disc'] * np.exp(-Rw / (1.8 * hR))) * edge * (1 + K['old_arm'] * np.minimum(Sb, 1.4)) + K['outer'] * np.exp(-Rw / (2.2 * hR)) * sm((1.3 * rm - Rw) / (0.7 * rm))).astype(np.float32)
    cb, sb = math.cos(bar['angle']), math.sin(bar['angle']); xb = cb * X + sb * Y; yb = -sb * X + cb * Y
    a2 = K['bar2_a'] * bar['half']
    G['old2d'] += (K['bar2'] * np.exp(-((np.abs(xb) / a2) ** 2 + (np.abs(yb) / (K['bar2_q'] * a2)) ** 2) ** K['bar2_p'])).astype(np.float32)
    G['old2d'] += (K['lens'] * np.exp(-((np.abs(xb) / (K['lens_a'] * bar['half'])) ** 2 + (np.abs(yb) / (K['lens_b'] * bar['half'])) ** 2) ** 0.75)).astype(np.float32)
    G['old2d'] *= (1 - K['bay'] * np.exp(-(R / (0.95 * bar['half'])) ** 4) * (1 - np.exp(-(yb / (K['bay_w'] * bar['half'])) ** 2))).astype(np.float32)
    G['old2d'] *= np.float32(K['old_gain'])
    hole0 = K['hole']; K['hole'] = 0.0
    dust, col = make5.dust5(G, (0.0, 0.0, EXT), N, log); K['hole'] = hole0
    C, Sm = clusters6(K, F, col, G['z0'], rng); G['C'] = C; log('clusters %.0f s: %d, %d stars of theirs' % (time.time() - t0, C['x'].size, Sm['ci'].size))
    hl = make5.holes(G, (0.0, 0.0, EXT), N, col); dust *= hl[None]; col *= hl
    G['dust'] = dust; G['sig'] = col
    st = stars6(C, Sm, K, rng, F, Sb, N)
    yy = C['age'][Sm['ci']] < 10.0; G['Sy'] = dict(x=Sm['x'][yy], y=Sm['y'][yy], ci=Sm['ci'][yy]); G['nyoung'] = st['x'].size
    no = int(K['nold'])
    po = (G['old2d'] * (R < 1.4 * rm)).ravel().astype(np.float64); po /= po.sum()
    idx = rng.choice(po.size, no, p=po)
    ox = X.ravel()[idx] + (rng.random(no) - 0.5) * 2 * EXT / N; oy = Y.ravel()[idx] + (rng.random(no) - 0.5) * 2 * EXT / N
    ol = (1 - rng.random(no) * (1 - 3000.0 ** -K['old_slope'])) ** (-1 / K['old_slope']) * 0.07 * K['old_lum'] * K['old_gain']
    oc = np.tile(np.array([1.0, 0.78, 0.55], np.float32), (no, 1)); oc[rng.random(no) < 0.3] = np.array([1.0, 0.9, 0.8], np.float32)
    G['stars'] = dict(x=np.concatenate([st['x'], ox.astype(np.float32)]), y=np.concatenate([st['y'], oy.astype(np.float32)]),
                      z=np.concatenate([st['z'], (0.25 * rng.standard_normal(no)).astype(np.float32)]),
                      lum=np.concatenate([st['lum'], ol.astype(np.float32)]), col=np.concatenate([st['col'], oc]))
    G['hii'] = make5.hii5(G, G['sig'], (0.0, 0.0, EXT), N)
    Mz = 256
    axm = (np.arange(Mz, dtype=np.float32) + 0.5) / Mz * 2 * EXT - EXT; Xm, Ym = np.meshgrid(axm, axm); Rm = np.hypot(Xm, Ym)
    zw = (0.035 * glx.grf(Mz, 5.0, sd + 90) + 0.02 * glx.grf(Mz, 2.0, sd + 91)) * sm(Rm / 3.0) \
        + d['warp'] * 0.9 * sm((Rm - 0.55 * rm) / (0.8 * rm)) ** 2 * np.sin(np.arctan2(Ym, Xm) - 0.6)
    G['zw'] = zw.astype(np.float32)
    s = G['stars']; s['z'] = (s['z'] + glx.sample(G['zw'], s['x'], s['y'], mode='nearest')).astype(np.float32)
    G['field'] = np.zeros((64, 64), np.float32)
    log('made %.0f s' % (time.time() - t0))
    return G


if __name__ == '__main__':
    K = {}
    for a in sys.argv[2:]:
        k, v = a.split('=', 1); K[k] = eval(v)
    t = time.time(); G = build(K, log=lambda *a: print(*a, flush=True))
    pickle.dump(G, open(OUT + 'G3_%s.pkl' % sys.argv[1], 'wb'), protocol=4); print(sys.argv[1], 'made in %.0f s' % (time.time() - t), flush=True)
