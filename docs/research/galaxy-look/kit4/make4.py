# Round 3, second part: a kept history -> the made galaxy (kit3's make3 is its parent; only build() differs).
#   python3 make4.py <history name> <galaxy name> [key=value ...]
# What changed: the old stars' wave is bold on the two strong arms (their own broader field), a fainter wider oval
# round a thin long bar.
import sys, os, time, math, pickle, numpy as np
from scipy import ndimage as ndi
HERE = os.path.dirname(os.path.abspath(__file__))
for k in ('kit', 'kit2', 'kit3'): sys.path.insert(0, os.path.join(HERE, '..', k))
import glx3 as glx, found, dyn3, found3, make3, found4
OUT = found3.OUT; EXT = 20.0
DEF4 = dict(old_arm=1.5, arm_out=13.0, arm_fade=6.0, wave_floor=0.2, wave_pow=1.0, wave_age0=20.0, wave_age1=60.0, gen_wave=1.5, mid_dust_r=1.8, bar2=1.2, bar2_a=0.62, bar2_q=0.3, lens=0.6, lens_a=0.8, lens_b=0.42, bar_light=0.25, bulge=0.08, bulge_r=0.3, bar_axis=0.28, bar_reach=1.0)

def stars3(C, Sm, K, rng, zc, wave, spin=-1):
    """All the light of stars under 300 Myr, from points: each star member of the history (it has moved freely since
    its birth) is a small loose patch of points, spread and sheared by its age. No band is painted."""
    ci = Sm['ci']; age = C['age'][ci].astype(np.float64); nm = ci.size
    L = (np.maximum(age, K['age_flat']) / K['age_flat']) ** -K['age_pow']       # a member's light: steady at first, then fading with its age
    L = L * found.sm((K['rim_out'] - np.hypot(Sm['x'], Sm['y'])) / K['rim_fade'])      # the outer arms fade and break
    # round 3, second part: stars past their first youth are gathered by the arms' broad wave as the old stars are
    wv = (K['wave_floor'] + wave(Sm['x'], Sm['y'])) / (K['wave_floor'] + 0.5)
    L = L * (1 + (wv ** K['wave_pow'] - 1) * found.sm((age - K['wave_age0']) / K['wave_age1']))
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
    pw = ((K['wave_floor'] + wave(Sm['x'][old], Sm['y'][old])) ** K['gen_wave']).astype(np.float64)
    par = old[rng.choice(old.size, ng, p=pw / pw.sum())]                          # each group grew from one of the history's old members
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

def build(H, K, log=print):
    P, C, Sm, K0 = H; K = {**make3.DEF, **DEF4, **{k: v for k, v in {**found4.MW, **K0}.items() if k != 'hist'}, **K}
    N = K['N']; seed = K['seed']; rng = np.random.default_rng(seed)
    F = found4.foundation(K, N); S = F['So']; R = F['R']; Rw = F['Rw']; hR = F['hR']; rm = F['rm']; bar = F['bar']; X = F['X']; Y = F['Y']
    d = glx.design(seed=seed, N=N, hR=hR, rmax=rm, bar=K['bar_light'], bar_len=bar['half'] * K['bar_reach'], bar_axis=K['bar_axis'],
                   bar_angle=math.degrees(bar['angle']), bulge=K['bulge'], bulge_r=K['bulge_r'], bulge_q=K['bulge_q'], hz_old=K['hz_old'], warp=K['warp'])
    G = dict(d=d, N=N, K=K, mpar=P['mpar'])
    # old light: smooth, fading on beyond the arms, with a broad swell along the arms (the old stars feel them too)
    Sb = ndi.gaussian_filter(S, 0.25 * N / (2 * EXT)) * found.sm((K['arm_out'] - Rw) / K['arm_fade'])       # the outer arms fade in the old light
    edge = found.sm((rm * 1.3 - Rw) / (1.0 * rm))
    # with it the stars of 0.3 to 2 billion years: long mixed round the disc (they keep only the swell), reaching further out
    G['old2d'] = ((np.exp(-Rw / hR) + K['mid_disc'] * np.exp(-Rw / (1.8 * hR))) * edge * (1 + K['old_arm'] * np.minimum(Sb, 1.4)) + K['outer'] * np.exp(-Rw / (2.2 * hR)) * found.sm((1.3 * rm - Rw) / (0.7 * rm))).astype(np.float32)
    # beside a bar the disc is poor in stars (they are in the bar): dark bays on both sides
    cb, sb = math.cos(bar['angle']), math.sin(bar['angle']); xb = cb * X + sb * Y; yb = -sb * X + cb * Y
    # round 3, second part: a fainter, wider oval round the thin bar (the bar's own old stars seen from above), no outline
    a2 = K['bar2_a'] * bar['half']
    G['old2d'] += (K['bar2'] * np.exp(-((np.abs(xb) / a2) ** 2 + (np.abs(yb) / (K['bar2_q'] * a2)) ** 2) ** 0.8)).astype(np.float32)      # the long thin bar, a smooth climb
    G['old2d'] += (K['lens'] * np.exp(-((np.abs(xb) / (K['lens_a'] * bar['half'])) ** 2 + (np.abs(yb) / (K['lens_b'] * bar['half'])) ** 2) ** 0.75)).astype(np.float32)
    G['old2d'] *= (1 - K['bay'] * np.exp(-(R / (0.95 * bar['half'])) ** 4) * (1 - np.exp(-(yb / (0.3 * bar['half'])) ** 2))).astype(np.float32)
    z = make3.heights(P, K, seed); G['P'] = dict(x=P['x'], y=P['y'], z=z, mpar=P['mpar'])
    G['dust'], G['sig'] = make3.dust3(G['P'], z, K, (0.0, 0.0, EXT), log=log)
    zs = K['zrms'] / (P['z'][(np.hypot(P['x'], P['y']) > 3) & (np.hypot(P['x'], P['y']) < 10)].std() + 1e-9)
    st = stars3(C, Sm, K, rng, C['z'] * zs, lambda x, y: glx.sample(Sb, x, y, mode='nearest'))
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
    G['hii'] = make3.hii3(C, G['sig'], K, (0.0, 0.0, EXT), N)
    Mz = 256; sd = seed * 1000
    axm = (np.arange(Mz, dtype=np.float32) + 0.5) / Mz * 2 * EXT - EXT; Xm, Ym = np.meshgrid(axm, axm); Rm = np.hypot(Xm, Ym)
    zw = (0.035 * glx.grf(Mz, 5.0, sd + 90) + 0.02 * glx.grf(Mz, 2.0, sd + 91)) * found.sm(Rm / 3.0) \
        + d['warp'] * 0.9 * found.sm((Rm - 0.55 * rm) / (0.8 * rm)) ** 2 * np.sin(np.arctan2(Ym, Xm) - 0.6)
    G['zw'] = zw.astype(np.float32)
    s = G['stars']; s['z'] = (s['z'] + glx.sample(G['zw'], s['x'], s['y'], mode='nearest')).astype(np.float32)
    G['field'] = np.zeros((64, 64), np.float32)
    return G


if __name__ == '__main__':
    H = pickle.load(open(OUT + 'H3_%s.pkl' % sys.argv[1], 'rb')); K = {}
    for a in sys.argv[3:]:
        k, v = a.split('=', 1); K[k] = eval(v)
    t = time.time(); G = build(H, K, log=lambda *a: print(*a, flush=True))
    pickle.dump(G, open(OUT + 'G3_%s.pkl' % sys.argv[2], 'wb'), protocol=4); print(sys.argv[2], 'made in %.0f s' % (time.time() - t), flush=True)
