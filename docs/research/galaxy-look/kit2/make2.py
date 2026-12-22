# Round 2: a design -> the made galaxy (dust cloud, stars, glowing gas), kept as a pickle.  python3 make2.py name [quality]
import sys, os, time, math, pickle, numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kit'))
import glx2 as glx, hist, found, dyn
OUT = os.environ.get('GLX_OUT', '/tmp/claude-0/s/875860600972/scratchpad/out/')
EXT = 20.0
QUAL = dict(mid=dict(npar=2_000_000, M=1024, dt=1.0, N=2048, nst=3_000_000), quick=dict(npar=1_000_000, M=768, dt=1.0, N=1024, nst=1_200_000), work=dict(npar=3_000_000, M=1024, dt=0.5, N=2048, nst=3_000_000),
            fine=dict(npar=8_000_000, M=1536, dt=0.5, N=2048, nst=5_000_000))

def stars2(clusters, d, rng, K):
    """The history's clusters become stars: points. A young cluster is tight and bright; an old one has spread a
    little, sheared into a streak and faded; it never melts into an even haze (round 2: the spread stops growing)."""
    cx = clusters['x'].astype(np.float64); cy = clusters['y'].astype(np.float64); mass = clusters['mass'].astype(np.float64)
    age = clusters['age'].astype(np.float64); nc = cx.size
    ns = int(d['nstars'])
    w = mass ** K.get('mass_share', 0.4) * (age + 4.0) ** -K.get('age_share', 0.6)
    cnt = rng.multinomial(ns, w / w.sum()); ci = np.repeat(np.arange(nc), cnt); a = age[ci]
    grow = np.minimum(a, 40.0) + K.get('late_spread', 0.45) * np.maximum(a - 40.0, 0)
    spread = (K.get('assoc', 0.045) * mass[ci] ** 0.33 + 0.0045 * grow * (0.4 + 1.2 * rng.random(ns))) * np.exp(0.7 * rng.standard_normal(ns))
    sub = rng.integers(0, 5, ns)
    subdx = rng.standard_normal((nc, 5)).astype(np.float32); subdy = rng.standard_normal((nc, 5)).astype(np.float32)
    # a loose, lopsided group: five sub-groups, the whole stretched one way by lot (never a round blob)
    el = np.exp(0.5 * rng.standard_normal(nc)); ea = np.pi * rng.random(nc)
    ox = spread * (1.3 * subdx[ci, sub] + 0.55 * rng.standard_normal(ns)) * el[ci]; oy = spread * (1.3 * subdy[ci, sub] + 0.55 * rng.standard_normal(ns)) / el[ci]
    ox, oy = np.cos(ea[ci]) * ox - np.sin(ea[ci]) * oy, np.sin(ea[ci]) * ox + np.cos(ea[ci]) * oy
    rr = np.hypot(cx[ci], cy[ci]) + 0.3; ux = cx[ci] / rr; uy = cy[ci] / rr
    dr = ox * ux + oy * uy; dt_ = -ox * uy + oy * ux
    dt_ = dt_ + K.get('spin', -1) * dr * (0.225 / np.maximum(rr, 1.0)) * np.minimum(a, 150.0) * 0.5      # outer stars fall behind: a streak
    sx = cx[ci] + dr * ux - dt_ * uy; sy = cy[ci] + dr * uy + dt_ * ux
    sz = 0.6 * clusters['z'][ci] + (0.012 + 0.0006 * a) * rng.standard_normal(ns)       # born inside their cloud, at its height
    lum = (1 - rng.random(ns) * (1 - 1000.0 ** -1.6)) ** (-1 / 1.6) * (a + 3.0) ** -0.9 * 11.0
    t = np.clip(np.log10(a + 1.0) / 2.4, 0, 1)[:, None]
    col = (1 - t) * np.array([0.55, 0.74, 1.0]) + t * np.array([0.90, 0.93, 1.0])
    col[rng.random(ns) < 0.03] = np.array([1.0, 0.6, 0.35])
    ion = np.clip(mass[ci] - K.get('hii_least', 4.0), 0, 300.0) ** K.get('hii_mass', 0.5) * np.clip(1.1 - a / 8.0, 0, 1)       # each newborn star's share of its cluster's ionising light
    return dict(clusters=clusters, ion=ion.astype(np.float32), stars=dict(x=sx.astype(np.float32), y=sy.astype(np.float32), z=sz.astype(np.float32), lum=lum.astype(np.float32), col=col.astype(np.float32)))

def dust_cloud(x, y, z, N, K, seed, box, norm, R=None, rm=None, kids=None):
    """The dust cloud of a square part (box: middle x, y and half side, kpc) from the parcels in it. For a part smaller
    than the whole, every parcel has children near it and all draw together a little (sharp.py), so a closer look
    finds finer threads; the amounts stay those of the whole (norm)."""
    cx, cy, half = box; f = EXT / half
    # the layer is not even: puffed where young stars stir it, thicker outward, and a few wisps thrown high (seen edge on)
    pf = K.get('puff', 0.42)
    if pf > 0:
        rg = np.random.default_rng(seed + 77); g = ndi.gaussian_filter(rg.standard_normal((160, 160)), 5); g /= g.std()
        g2 = ndi.gaussian_filter(rg.standard_normal((160, 160)), 1.6); g2 /= g2.std()
        iu = np.clip(((x + EXT) / (2 * EXT) * 160).astype(int), 0, 159); iv = np.clip(((y + EXT) / (2 * EXT) * 160).astype(int), 0, 159)
        Rr = np.hypot(x, y)
        z = K.get('zscale', 0.6) * z * np.exp(pf * g[iv, iu] + 0.5 * pf * g2[iv, iu]) * (1 + (Rr / 16.0) ** 2)
        hi = g2[iv, iu] > 1.6; z = np.where(hi, z * 2.2 + 0.05 * g[iv, iu], z)
    k = kids if kids is not None else K.get('kids', 0)
    if half < EXT:
        m = (np.abs(x - cx) < half * 1.05) & (np.abs(y - cy) < half * 1.05); x = x[m]; y = y[m]; z = z[m]
    xs = (x - cx) * f; ys = (y - cy) * f                      # the part stretched to the maps' full size
    if k > 0:
        import sharp
        xs, ys, z = sharp.children(dict(x=xs, y=ys, z=z), k, K.get('kid_jit', 0.012) * f, seed)
        z = z / 1.0
        xs, ys = sharp.sharpen(xs, ys, N, K.get('sharp_steps', 3), K.get('sharp', 0.6), lo=0.03 * max(1.0, f / 4), hi=0.25 * max(1.0, f / 4))
    NZ = K.get('nz', 24); ZH = glx.ZH
    vol = dyn.splatvol(N, NZ, ZH, xs.astype(np.float32), ys.astype(np.float32), z.astype(np.float32), 4)
    vol /= max(k, 1) / (f * f)                                 # parcels a cell, as in the whole's map
    # smoothed by how many parcels there are: dense threads stay sharp, thin gas is smooth, nowhere grainy
    col0 = vol.sum(0); out = np.zeros_like(vol); left = np.ones_like(col0); nmin = K.get('nmin', 10.0)
    sigs = (0.7, 1.4, 2.8, 5.6)
    for i, sg in enumerate(sigs):
        cnt = ndi.gaussian_filter(col0, sg) * (2 * np.pi * sg * sg)
        w = left if i == len(sigs) - 1 else left * np.clip((cnt - 0.5 * nmin) / (0.5 * nmin), 0, 1)
        out += w[None] * ndi.gaussian_filter(vol, (0.6, sg, sg)); left = left - w
    vol = out
    env = K.get('dust_env', 0.35); es = 0.10 * N / (2 * EXT) * f
    if env > 0: vol = (1 - env) * vol + env * ndi.gaussian_filter(vol, (0.0, es, es))
    gas = vol.sum(0)
    if norm is None: norm = 1.8 / gas[(R > 0.2 * rm) & (R < 0.6 * rm)].mean()
    vol *= norm / (2 * ZH / vol.shape[0])
    col = vol.sum(0) * (2 * ZH / vol.shape[0]) + 1e-6
    la, lp, lc = K.get('dlaw', (1.3, 0.8, 9.0))
    vol *= (K.get('dust', 1.0) * (col / la) ** lp / (1 + col / lc))[None]
    return vol, gas, norm

def local(G, cx, cy, half, kids=12, N=2048):
    """The made galaxy with a finer dust cloud and finer glowing gas for the part in view (children on demand)."""
    K = G['K']; P = G['P']; seed = K.get('seed', 7); f = EXT / half
    vol, gas, _ = dust_cloud(P['x'], P['y'], P['z'], N, K, seed, (cx, cy, half), G['gnorm'], kids=kids)
    ax = (np.arange(N, dtype=np.float32) + 0.5) / N * 2 * half - half
    X, Y = np.meshgrid(ax + cx, ax + cy); R = np.hypot(X, Y)
    md = K.get('mid_dust', 0.35)
    vol *= (md + (1 - md) * (1 - np.exp(-(R / K.get('mid_dust_r', 1.8)) ** 4)))[None]
    st = G['stars']; ion = G['ion']; sel = ion > 0
    sx = (st['x'][:ion.size][sel] - cx) * f; sy = (st['y'][:ion.size][sel] - cy) * f
    pxk = N / (2 * EXT) * f
    sp = glx.splat2d(N, sx, sy, ion[sel]) * f * f
    glow = (ndi.gaussian_filter(sp, 0.03 * pxk) + 0.6 * ndi.gaussian_filter(sp, 0.08 * pxk)) * G['glow_norm']
    vol *= (1 / (1 + K.get('clear', 1.5) * ndi.gaussian_filter(glow, 1.0) / 0.5))[None]
    finegas = ndi.gaussian_filter(gas, 0.6) / (ndi.gaussian_filter(gas, 0.25 * pxk) + 0.3 * G['gas_mean'])
    hraw = K.get('hii', 1.0) * 0.25 * glow * np.clip(finegas, 0, 5.0) ** K.get('hii_pow', 2.0)
    hraw = hraw * gas / (gas + G['gas_mean']); cap = K.get('hii_cap', 1.2)
    G2 = dict(G); G2['dust'] = vol.astype(np.float32); G2['dbox'] = (cx, cy, half)
    G2['hii'] = (cap * (1 - np.exp(-hraw / cap))).astype(np.float32); G2['hbox'] = (cx, cy, half)
    return G2

def build(K, qual='quick', log=print):
    Q = QUAL[qual]; N = Q['N']; seed = K.get('seed', 7)
    if K.get('mw'):
        strands, bar, rmax = found.mw_strands()
    else:
        strands = found.spiral_strands(**K['spiral']) if K.get('spiral') else []
        bar = K.get('bar'); rmax = K.get('rmax', 15.0)
    for i, w in enumerate(K.get('weights', [])): strands[i]['weight'] = w
    if strands:
        S, own, X, Y = found.arm_fields(strands, N, seed, rmax, vary=K.get('vary', 0.45), patch=K.get('patch', 0.5), wscale=K.get('wscale', 1.0))
    else:
        ax = (np.arange(N, dtype=np.float32) + 0.5) / N * 2 * EXT - EXT; X, Y = np.meshgrid(ax, ax); S = np.zeros((N, N), np.float32)
    R = np.hypot(X, Y) + 1e-4; TH = np.arctan2(Y, X); sd = seed * 1000
    hR = K.get('hR', 3.3); rm = K.get('rmax', rmax * 0.82)
    # lopsided, wandering edge (round 1's lesson: tidy is the first tell)
    lop = K.get('lop', 0.12); ph0 = 2 * np.pi * np.random.default_rng(sd + 90).random()
    Rw = R / (1 + lop * np.cos(TH - ph0) + 0.05 * glx.grf(N, 12.0, sd + 91))
    edge = found.sm((rm * 1.25 - Rw) / (0.8 * rm))
    gas0 = np.exp(-Rw / (1.8 * hR)) * found.sm((rm * 1.3 - Rw) / (0.45 * rm)) * (1 - K.get('gas_hole', 0.6) * np.exp(-(R / K.get('hole_r', 2.2)) ** 2))
    gas0 = gas0 * np.exp(K.get('gas_lumps', 0.25) * glx.grf(N, 4.0, sd + 71))
    if 'gas_r' in K: gas0 = np.exp(-((R - K['gas_r']) / (0.3 * K['gas_r'])) ** 2)
    sfm = (K.get('sf_base', 0.25) + S) * found.sm((rm * 1.25 - Rw) / (0.5 * rm)) * (1 - K.get('sf_hole', 1.0) * np.exp(-(R / K.get('sf_hole_r', 3.0)) ** 4))
    t = time.time()
    hk = dict(seed=seed, M=Q['M'], npar=Q['npar'], dt=Q['dt'], bar=bar, nclusters=int(K.get('young', 1.0) * 120000), log=log)
    hk.update(K.get('hist', {}))
    r0 = K.get('pull_r0', 6.0)
    hfile = OUT + 'H_%s.pkl' % K.get('hname', 'x')
    if K.get('reuse') and os.path.exists(hfile): P, C = pickle.load(open(hfile, 'rb'))
    else: P, C = dyn.history(S * (r0 / np.maximum(R, r0)) ** K.get('pull_fall', 1.0), gas0[::2, ::2], sfm[::2, ::2].astype(np.float32), **hk)
    if not K.get('reuse'): pickle.dump((P, C), open(hfile, 'wb'), protocol=4)
    log('history %.0f s' % (time.time() - t))
    d = glx.design(seed=seed, N=N, hR=hR, rmax=rm, bar=K.get('bar_light', 1.0 if bar else 0.0), bar_len=(bar['half'] * K.get('bar_reach', 0.9) if bar else 3.0),
                   bar_axis=K.get('bar_axis', 0.30), bar_angle=(math.degrees(bar['angle']) if bar else 0.0), bulge=K.get('bulge', 1.0), bulge_r=K.get('bulge_r', 0.55),
                   bulge_q=K.get('bulge_q', 0.7), hz_old=K.get('hz_old', 0.20), young=K.get('young', 1.0), nstars=Q['nst'], warp=K.get('warp', 0.3))
    G = dict(d=d, N=N, K=K, S=S)
    if os.environ.get('GLX_GASPIC'):
        from PIL import Image
        g = glx.splat2d(1400, P['x'] * 1.25, P['y'] * 1.25, np.ones(P['x'].size, np.float32)); g = ndi.gaussian_filter(g, 0.7); g /= g[g > 0].mean()
        Image.fromarray((np.clip(np.log1p(g * 0.6) / np.log1p(12), 0, 1) * 255).astype(np.uint8)[::-1]).save(OUT + 'gas_' + os.environ['GLX_GASPIC'] + '.jpg', quality=88)
    # old light: the smooth cream ground, with the old stars' own broad weak wave under each arm
    Sb = ndi.gaussian_filter(S, 0.5 * N / (2 * EXT))
    disc = np.exp(-Rw / hR) * edge
    G['old2d'] = (disc * (1 + K.get('old_arm', 1.2) * (Sb - 0.2)) + K.get('outer', 0.03) * np.exp(-Rw / (2.2 * hR)) * found.sm((1.5 * rm - Rw) / (0.6 * rm))).clip(0).astype(np.float32)
    rng = np.random.default_rng(seed)
    # the dust cloud from the parcels
    NZ = K.get('nz', 24); ZH = glx.ZH
    G['P'] = dict(x=P['x'], y=P['y'], z=P['z']); G['Rw_edge'] = (rm, hR)
    vol, gas, norm = dust_cloud(P['x'], P['y'], P['z'], N, K, seed, (0.0, 0.0, EXT), None, R, rm)
    G['gnorm'] = norm; G['gas2d'] = gas.astype(np.float32); G['vol0'] = vol; G['gas_mean'] = float(gas.mean())
    # stars from the history's clusters
    G.update(stars2(dict(x=C['x'], y=C['y'], z=C['z'] * np.exp(-C['age'] / 120.0), mass=C['mass'], age=C['age']), d, rng, K))
    G['stars']['lum'] *= K.get('star_lum', 1.0)      # a kind with few young stars has fainter ones, not fewer points
    # middle-aged stars (0.2 to 1 billion years): a broad pale band along each arm, as fine grain
    nm = int(K.get('mid', 1.0) * Q['nst'] * 0.8)
    Sm = ndi.gaussian_filter(S, 0.3 * N / (2 * EXT))
    pm = (np.exp(0.45 * glx.grf(N, 1.4, sd + 61) + 0.35 * glx.grf(N, 0.45, sd + 62)) * np.exp(-Rw / (1.25 * hR)) * edge * (K.get('mid_base', 0.06) + Sm + 0.3 * ndi.gaussian_filter(S, 1.5 * N / (2 * EXT))) ** K.get('mid_pow', 1.8) * (1 - np.exp(-(R / K.get('hole_r', 2.2)) ** 2))).ravel().astype(np.float64); pm /= pm.sum()
    idx = rng.choice(pm.size, nm, p=pm)
    mx = X.ravel()[idx] + (rng.random(nm) - 0.5) * 2 * EXT / N; my = Y.ravel()[idx] + (rng.random(nm) - 0.5) * 2 * EXT / N
    ml = (1 - rng.random(nm) * (1 - 2000.0 ** -K.get('mid_slope', 1.5))) ** (-1 / K.get('mid_slope', 1.5)) * 0.10 * K.get('mid_lum', 1.0)
    mc = np.tile(np.array([0.86, 0.92, 1.0], np.float32), (nm, 1))
    # old grain
    no = int(Q['nst'] * 0.5)
    po = (G['old2d'] * (R < 1.4 * rm)).ravel().astype(np.float64); po /= po.sum()
    idx = rng.choice(po.size, no, p=po)
    ox = X.ravel()[idx] + (rng.random(no) - 0.5) * 2 * EXT / N; oy = Y.ravel()[idx] + (rng.random(no) - 0.5) * 2 * EXT / N
    ol = (1 - rng.random(no) * (1 - 3000.0 ** -K.get('old_slope', 1.35))) ** (-1 / K.get('old_slope', 1.35)) * 0.07 * K.get('old_lum', 1.0)
    oc = np.tile(np.array([1.0, 0.78, 0.55], np.float32), (no, 1)); oc[rng.random(no) < 0.3] = np.array([1.0, 0.9, 0.8], np.float32)
    st = G['stars']
    G['stars'] = dict(x=np.concatenate([st['x'], mx.astype(np.float32), ox.astype(np.float32)]), y=np.concatenate([st['y'], my.astype(np.float32), oy.astype(np.float32)]),
                      z=np.concatenate([st['z'], (0.12 * rng.standard_normal(nm)).astype(np.float32), (0.25 * rng.standard_normal(no)).astype(np.float32)]),
                      lum=np.concatenate([st['lum'], ml.astype(np.float32), ol.astype(np.float32)]), col=np.concatenate([st['col'], mc, oc]))
    # glowing gas: the gas itself, lit where it is dense near a newborn cluster; each cluster's reach by its power
    st0 = G['stars']; ion = G['ion']; sel = ion > 0; vol = G.pop('vol0')
    pxk = N / (2 * EXT)
    sp = glx.splat2d(N, st0['x'][:ion.size][sel], st0['y'][:ion.size][sel], ion[sel])
    glow = ndi.gaussian_filter(sp, 0.03 * pxk) + 0.6 * ndi.gaussian_filter(sp, 0.08 * pxk)
    G['glow_norm'] = float(1.0 / (np.percentile(glow[glow > 0], 99.5) + 1e-9)); glow *= G['glow_norm']
    finegas = ndi.gaussian_filter(gas, 0.6) / (ndi.gaussian_filter(gas, 0.25 * pxk) + 0.3 * gas.mean())
    vol *= (K.get('mid_dust', 0.35) + (1 - K.get('mid_dust', 0.35)) * (1 - np.exp(-(R / K.get('mid_dust_r', 1.8)) ** 4)))[None]
    # the newborn clear the dust round them: glowing gas is seen through a hole, not through its own cloud
    g0 = 0.5
    vol *= (1 / (1 + K.get('clear', 1.5) * ndi.gaussian_filter(glow, 1.0) / g0))[None]
    G['dust'] = vol.astype(np.float32)
    hraw = K.get('hii', 1.0) * 0.25 * glow * np.clip(finegas, 0, 5.0) ** K.get('hii_pow', 2.0)
    hraw = hraw * gas / (gas + gas.mean())
    cap = K.get('hii_cap', 1.2); G['hii'] = (cap * (1 - np.exp(-hraw / cap))).astype(np.float32)
    Mz = 256
    axm = (np.arange(Mz, dtype=np.float32) + 0.5) / Mz * 2 * EXT - EXT; Xm, Ym = np.meshgrid(axm, axm); Rm = np.hypot(Xm, Ym)
    zw = (0.035 * glx.grf(Mz, 5.0, sd + 90) + 0.02 * glx.grf(Mz, 2.0, sd + 91)) * found.sm(Rm / 3.0) \
        + d['warp'] * 0.9 * found.sm((Rm - 0.55 * rm) / (0.8 * rm)) ** 2 * np.sin(np.arctan2(Ym, Xm) - 0.6)
    G['zw'] = zw.astype(np.float32)
    st = G['stars']; st['z'] = (st['z'] + glx.sample(G['zw'], st['x'], st['y'], mode='nearest')).astype(np.float32)
    G['field'] = ndi.gaussian_filter(glx.splat2d(512, st['x'], st['y'], st['lum']), 3.0).astype(np.float32)
    return G

KINDS = dict(
    mw=dict(mw=True, seed=7, dlaw=(1.0, 0.5, 9.0), dust=2.2, hii=5.0, hii_cap=2.5, clear=0.3, old_slope=2.2, mid_slope=2.2, pull_fall=0.6, mid_dust=0.0, mid_dust_r=2.3, patch=0.9, vary=0.6, old_arm=1.8, mid=1.0, mid_base=0.02, mid_pow=2.2, mid_lum=2.0, bar_axis=0.24, bar_reach=1.0, bar_light=3.0, bulge=0.4, sf_base=0.1, young=2.0, hist=dict(bar_q=0.25, feedback=0.3, grav=0.4, arm_v=28.0, stir=0.3, sf_from=0.1, zh=0.07, fertile=1.0)),
)
def _k(**over):
    """Another kind: the Milky Way's settings with what differs (each a studio design's dials, not a new method)."""
    K = dict(KINDS['mw']); K.pop('mw'); h = dict(K['hist']); h.update(over.pop('hist', {})); K.update(over); K['hist'] = h; return K
KINDS.update(
    # two bold arms from the middle to the rim (M51's kind): strong pull, no bar
    grand=_k(seed=11, spiral=dict(m=2, pitch=17.0, r0=1.2, r1=15.0, width=0.9), rmax=13.0, bar_light=0.0, bulge=0.9, vary=0.35, patch=0.3,
             sf_base=0.04, old_arm=2.2, hist=dict(arm_v=40.0, bar_q=0.0)),
    # a long bar, two arms from its ends, lanes along the bar, a ring at its heart (NGC 1300's kind)
    barred=_k(seed=12, spiral=dict(m=2, pitch=13.0, r0=5.2, r1=15.0, phase=0.5, width=0.9), bar=dict(half=5.6, width=1.5, angle=0.5), rmax=13.0,
              bar_light=3.2, bar_axis=0.22, bulge=0.5, vary=0.4, patch=0.5, sf_base=0.03, gas_hole=0.2, sf_hole_r=1.0, mid_dust=1.0,
              hist=dict(arm_v=34.0, bar_q=0.4, corot=7.5)),
    # fleecy: no arms laid down at all; the gas's own gravity and the turning make short sheared pieces (NGC 2841's kind)
    fleecy=_k(seed=13, rmax=13.0, bar_light=0.0, bulge=1.6, bulge_r=0.8, sf_base=1.0, mid_base=1.0, hii=3.0,
              hist=dict(arm_v=0.0, bar_q=0.0, grav=0.9, stir=0.45)),
    # lens-shaped: old light, hardly a young star, a few thin rings of dust (NGC 7049's kind)
    lens=_k(seed=14, rmax=9.0, hR=2.2, bar_light=0.0, bulge=3.0, bulge_r=1.0, bulge_q=0.6, young=0.4, star_lum=0.012, mid=0.0, hii=0.0, gas_r=3.2, sf_base=0.2,
            dust=1.4, hist=dict(arm_v=0.0, bar_q=0.0, grav=0.5, stir=0.5)),
    # ragged: small, no order, stirred hard, star birth in a few great knots (NGC 4449's kind)
    ragged=_k(seed=15, rmax=4.5, hR=1.3, lop=0.4, gas_lumps=0.9, gas_hole=0.0, bar_light=0.0, bulge=0.05, sf_base=1.0, sf_hole=0.0, mid_base=1.0, young=1.0, star_lum=0.22, mid=0.3,
              hii=7.0, clear=0.0, hist=dict(arm_v=0.0, bar_q=0.0, grav=0.9, stir=0.6, feedback=0.3)),
)
if __name__ == '__main__':
    name = sys.argv[1]; qual = sys.argv[2] if len(sys.argv) > 2 else 'quick'
    K = dict(KINDS[name.split('@')[0]]); K['hname'] = name
    for a in sys.argv[3:]:
        k, v = a.split('=', 1)
        if k.startswith('h.'): K['hist'] = {**K.get('hist', {}), k[2:]: eval(v)}
        else: K[k] = eval(v)
    t = time.time(); G = build(K, qual, log=lambda *a: None)
    pickle.dump(G, open(OUT + 'G_%s.pkl' % name, 'wb'), protocol=4); print(name, qual, 'made in %.0f s' % (time.time() - t), flush=True)
