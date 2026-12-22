# Round 3, second part: the Milky Way's foundation with arms as broad waves (kit3's found3 is its parent).
#   python3 found4.py <name> <h in kpc> <parcels> [key=value ...]   -> H3_<name>.pkl, gas3_<name>.jpg, new3_<name>.jpg
# What changed: each arm's well has its own width (the two strong arms broad and smooth, the weak ones narrower and
# shallower); the strong arms have no strength inside the bar's reach; the pull fades to nothing where the pattern
# turns with the stars (gas there would never leave the well); a separate, broader field for the old stars' wave.
import sys, os, time, math, pickle, numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__))
for k in ('kit', 'kit2', 'kit3'): sys.path.insert(0, os.path.join(HERE, '..', k))
import glx2 as glx, found, found3, dyn4
OUT = found3.OUT; EXT = 20.0
sm = found.sm
MW = dict(found3.MW)
MW.update(weights=[1.45, 1.45, 0.5, 0.42, 0.3, 0.5, 0.4], sigma=[0.8, 0.8, 0.4, 0.4, 0.3, 0.4, 0.4], sig_old=[1.1, 1.1, 0.5, 0.5, 0.4, 0.5, 0.5], wold=[1.45, 1.45, 0.9, 0.85, 0.6, 0.8, 0.7],
          strong_from=4.2, strong_rise=1.4, corot=11.0, corot_gap=1.5, vary=0.6, patch=0.9, hist=dict(bar_q=0.25, arm_v=28.0))

def arm_fields4(strands, N, seed, K):
    """Two maps from the same courses: the well that pulls on gas and stars, and the old stars' wave (broader)."""
    rng = np.random.default_rng(seed)
    ax = (np.arange(N, dtype=np.float32) + 0.5) / N * 2 * EXT - EXT
    X, Y = np.meshgrid(ax, ax); P = np.stack([X.ravel(), Y.ravel()], 1)
    S = np.zeros(N * N, np.float32); So = np.zeros(N * N, np.float32)
    for i, s in enumerate(strands):
        p = s['pts']; seg = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; L = seg[-1]
        m = max(8, int(L / 0.05)); u = np.linspace(0, L, m)
        q = np.stack([np.interp(u, seg, p[:, 0]), np.interp(u, seg, p[:, 1])], 1); f = u / L
        r = np.hypot(q[:, 0], q[:, 1])
        w = s['weight'] ** 1.2 * sm(f / s['fade'][0]) * sm((1 - f) / s['fade'][1])
        w = w * np.exp(K['vary'] * (0.8 * found.noise1(m, 5.0 / 0.05, rng) + 0.5 * found.noise1(m, 1.6 / 0.05, rng)))
        if K['patch'] > 0 and s['weight'] < 1: w = w * (1 - K['patch'] * sm((f - 0.55) / 0.4) * sm(0.5 + 1.5 * found.noise1(m, 1.2 / 0.05, rng)))
        if s['weight'] >= 1: w = w * sm((r - K['strong_from']) / K['strong_rise'])        # the strong arms leave the bar's tips
        dist, idx = cKDTree(q).query(P, distance_upper_bound=5.0)
        ok = np.isfinite(dist); idx = np.where(ok, idx, 0)
        for A, sg, ww in ((S, K['sigma'][i], 1.0), (So, K['sig_old'][i], (K['wold'][i] / s['weight']) ** 1.2)):
            a = np.where(ok, ww * w[idx] * np.exp(-0.5 * (dist / sg) ** 2), 0).astype(np.float32)
            A[:] = np.maximum(A, a) * 0.6 + (A + a) * 0.4
    return S.reshape(N, N), So.reshape(N, N), X, Y

def foundation(K, N=2048):
    seed = K['seed']
    strands, bar, rmax = found.mw_strands()
    for i, w in enumerate(K['weights']): strands[i]['weight'] = w
    S, So, X, Y = arm_fields4(strands, N, seed, K)
    R = np.hypot(X, Y) + 1e-4; TH = np.arctan2(Y, X); sd = seed * 1000
    hR = K['hR']; rm = rmax * 0.82
    lop = K['lop']; ph0 = 2 * np.pi * np.random.default_rng(sd + 90).random()
    Rw = R / (1 + lop * np.cos(TH - ph0) + 0.05 * glx.grf(N, 12.0, sd + 91))
    gas0 = np.exp(-Rw / (1.8 * hR)) * sm((rm * 1.3 - Rw) / (0.45 * rm)) * (1 - K['gas_hole'] * np.exp(-(R / K['hole_r']) ** 2))
    gas0 = gas0 * np.exp(K['gas_lumps'] * glx.grf(N, 4.0, sd + 71))
    sig = gas0 * (K['sig_sun'] / gas0[(R > 7.5) & (R < 8.5)].mean())
    sfm = (K['sf_base'] + S) * sm((K['sf_out'] - Rw) / K['sf_fade']) * (1 - np.exp(-(R / K['sf_hole_r']) ** 4))
    gate = 1 - np.exp(-((R - K['corot']) / K['corot_gap']) ** 2) if K['corot_gap'] > 0 else 1.0     # no pull where the pattern turns with the stars
    pull = S * gate * (K['pull_r0'] / np.maximum(R, K['pull_r0'])) ** K['pull_fall']
    return dict(S=S, So=So, pull=pull.astype(np.float32), X=X, Y=Y, R=R, Rw=Rw, TH=TH, sig=sig.astype(np.float32), sfm=sfm.astype(np.float32), bar=bar, rmax=rmax, rm=rm, hR=hR)

def pics(P, C, name):
    from PIL import Image
    found3.gaspic(P, OUT + 'gas3_%s.jpg' % name)
    y = C['age'] < 12; n = 1400; half = 16.0; f = EXT / half
    g = glx.splat2d(n, C['x'][y] * f, C['y'][y] * f, C['mass'][y]); g = ndi.gaussian_filter(g, 0.8)
    Image.fromarray((np.clip(g / np.percentile(g[g > 0], 99.5), 0, 1) ** 0.5 * 255).astype(np.uint8)[::-1, ::-1]).save(OUT + 'new3_%s.jpg' % name, quality=90)

if __name__ == '__main__':
    name = sys.argv[1]; h = float(sys.argv[2]); npar = int(float(sys.argv[3])); K = dict(MW); K['hist'] = dict(K['hist'])
    for a in sys.argv[4:]:
        k, v = a.split('=', 1)
        if k.startswith('h.'): K['hist'][k[2:]] = eval(v)
        else: K[k] = eval(v)
    log = lambda *a: print(*a, flush=True)
    F = foundation(K)
    hk = dict(seed=K['seed'], h=h, npar=npar, bar=F['bar'], log=log, corot=K['corot']); hk.update(K['hist'])
    t = time.time()
    P, C, Sm = dyn4.history(F['pull'], F['sig'][::2, ::2], F['sfm'][::2, ::2], **hk)
    log('history %.0f s' % (time.time() - t))
    pickle.dump((P, C, Sm, K), open(OUT + 'H3_%s.pkl' % name, 'wb'), protocol=4)
    pics(P, C, name); print(name, 'clusters', C['x'].size, 'members', Sm['x'].size, flush=True)
