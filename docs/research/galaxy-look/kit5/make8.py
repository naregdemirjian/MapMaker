# Round 7: the galaxy made to be seen from every side. make7 with these changes:
#   sheets   the gas stands in space. Round 6 laid it as one layer 75 pc deep, the same at every height: from above nothing was wrong
#            with that, tilted every thread was a wall and rows of walls looked like combed tassels. Here each kind of gas is a thin
#            sheet that heaves, as real gas does (the Milky Way's nearest wave of clouds rises and falls by 160 pc): a thread lies at
#            its own height, and from above nothing changes.
#   wisps    a little gas lifted some hundreds of parsecs above the places where stars are born, in loops and standing threads
#   the rim  ragged by a tenth, not a third: the wandering edge had cut the outer gas into round islands
#   no points: the stars are stars8's catalogue
#   python3 make8.py <name> [key=value ...]          a whole galaxy (some 3 minutes) -> G3_<name>.pkl in GLX_OUT
#   python3 make8.py <name> from=<kept> [key=value]  its dust and pink laid anew in a kept galaxy (90 s)
import sys, os, time, math, pickle, numpy as np, numba as nb
from scipy import ndimage as ndi
import make7, make6, make5, flow7
from make5 import glx, sm, hsh, EXT
from flow7 import pnd, bl

F9 = dict(rim_rag=0.10, npts=1000, nold=1000, gen_pts=1000, grain=0,
          core=0.9, core_r=0.35, rip=0.030, rip_cold=0.018, rip_warm=0.045, rip_flare=0.8, rip_own=0.010, warm_z_L=0.2, floor=0.55, bits=46, bit_len=(1.0, 4.5), bit_r=(5.0, 17.0), kappa=0.15, fl_warm=0.2, fl_warm_in=0.35, fl_warm_out=0.6, bay_gas=0.65, swirl=6.0, thread=0.9,                  # how far the sheets heave (rms, kpc), how deep each is (rms), how much more so at the rim, how far each height wanders by itself; over what height the diffuse gas changes its pattern; the gas between the arms (0.85 in round 6); short broken pieces of arm outside the bar: how many, how long, where (kpc); how much dust a gas has, and how much of it is diffuse; how wide the finest threads are (of a cell)
          wisp=0.09, wisp_h=0.22, wisp_L=0.5, wisp_thin=0.14, wisp_patch=1.0, wisp_up=1.5, wisp_smoke=0.4)       # the lifted gas: its share, its height (kpc), its loops' size, how thin the threads (of their size), how unevenly spread, how drawn out upward, the share that is smoke
WZ = 0.96; WN = 48; WM = 1024                         # the lifted gas's own box: 0.96 kpc to each side in 48 slices, cells of 39 pc
_dust7 = make7.dust7


def sheets(G, K):
    """Where the middle of each kind of gas lies and how deep it is; the young clusters keep to the cold gas they were born in."""
    N = G['hz'].shape[0]; s = K['seed'] * 1000; g = lambda L, k: glx.grf(N, L, s + k); f = np.float32; ax = (np.arange(N) + 0.5) / N * 2 * EXT - EXT; X, Y = np.meshgrid(ax, ax); fl = 1 + K['rip_flare'] * sm((np.hypot(X, Y) - 8.0) / 8.0)
    a = 0.88 * g(1.5, 81) + 0.45 * g(0.6, 82) + 0.15 * g(0.25, 83); b = 0.88 * g(1.2, 84) + 0.45 * g(0.5, 85) + 0.15 * g(0.22, 86); h = G['hz'] / G['hz'].mean()
    G['sheet'] = dict(z0c=(K['rip'] * fl * a).astype(f), hzc=(K['rip_cold'] * fl * h).astype(f), z0w=(K['rip'] * fl * (0.5 * a + 0.87 * b)).astype(f), hzw=(K['rip_warm'] * fl * h).astype(f))
    if 'C' not in G: G['z0'] = G['sheet']['z0c']; return G          # a new galaxy: its clusters are still to be born, in these sheets
    C = G['C']; q = lambda m: glx.sample(m, C['x'], C['y'], mode='nearest')
    if 'z_was' not in C: C['z_was'] = C['z'] - q(G['z0'])
    C['z'] = (C['z_was'] + q(G['sheet']['z0c'])).astype(f); return G


def dust8(G, box, N, log=print):
    if 'sheet' not in G: sheets(G, G['K'])
    s, col = _dust7(G, box, N, log); cx, cy, half = box; q = G['K'].get('thread', 0.0)
    if q > 0:                                # the parcels gather in lines one cell wide, which broke into dashes: as wide as a cell each
        for l in range(s.shape[0]): s[l] = ndi.gaussian_filter(s[l], q)
    ax = (np.arange(N, dtype=np.float32) + 0.5) / N * 2 * half - half; r2 = (ax[None] + cx) ** 2 + (ax[:, None] + cy) ** 2
    f = 1 - G['K']['core'] * np.exp(-r2 / G['K']['core_r'] ** 2); s *= f[None].astype(np.float32); return s, col * f          # the nucleus has swept its nearest gas: it shows as a small bright point


@nb.njit(parallel=True, fastmath=True)
def lift(out, w, ext, zh, h, L0, thin, up, smoke, seed):
    """The lifted gas over the map w (its column): threads along the curves where two slow fields are both nought, drawn out upward, bent and
    ragged; and a thin smoke of the same gas about them."""
    NZ, M, _ = out.shape; d = 2 * ext / M; dz = 2 * zh / NZ
    for n in nb.prange(NZ):
        z = -zh + (n + 0.5) * dz; e = math.exp(-abs(z) / h) / (2 * h)
        for j in range(M):
            y = -ext + (j + 0.5) * d
            for i in range(M):
                c = w[j, i] * e
                if c < 1e-4: continue
                x = -ext + (i + 0.5) * d; b, bx, by, bz = pnd(x / 0.35 + 3.3, y / 0.35 + 9.1, z / 0.35 + 4.7, seed + 1); xx = x + 0.035 * bx; yy = y + 0.035 * by; zz = z + 0.035 * bz; f = 0.0
                for o in range(2):
                    L = L0 / (1.0 + 1.1 * o); p = pnd(xx / L + 7.7 * o, yy / L + 3.1, zz / (up * L) + 5.3, seed + 11 + 2 * o)[0]; q = pnd(xx / L + 1.9, yy / L + 8.4 * o, zz / (up * L) + 2.6, seed + 12 + 2 * o)[0]
                    f += (1.0 - 0.4 * o) * math.exp(-(p * p + q * q) / (2 * thin * thin))
                out[n, j, i] = c * (smoke + (1 - smoke) * f / (6.0 * thin * thin) * math.exp(0.7 * b - 0.25))          # a thread's share of space goes with its width squared: the gas in them stays what it is


def wisps(G, K, log=print):
    """Gas lifted by the young stars' winds and blasts: optical depth a kpc in a taller, coarser box of its own."""
    t = time.time(); C = G['C']; M = WM; pk = M / (2 * EXT); a = C['age']; y = (a > 3) & (a < 60); s = K['seed'] * 1000
    b = ndi.gaussian_filter(glx.splat2d(M, C['x'][y], C['y'][y], C['mass'][y].astype(np.float32)), 0.22 * pk); r = np.hypot(*np.meshgrid(*[(np.arange(M) + 0.5) / pk - EXT] * 2)); b = b / np.percentile(b[(r > 4) & (r < 9)], 80); b = b / (1 + b)          # where stars were born of late
    k = G['dust'].shape[1] // M; col = (G['dust'].sum(0) * (2 * glx.ZH / G['dust'].shape[0])).reshape(M, k, M, k).mean((1, 3)); col = ndi.gaussian_filter(col, 0.3 * pk)
    p = K['wisp_patch'] * (0.75 * glx.grf(M, 0.9, s + 87) + 0.66 * glx.grf(M, 0.35, s + 88)); w = (K['wisp'] * col * (0.25 + 1.5 * b) * np.exp(p - 0.5 * K['wisp_patch'] ** 2)).astype(np.float32)
    out = np.zeros((WN, M, M), np.float32); lift(out, w, EXT, WZ, K['wisp_h'], K['wisp_L'], K['wisp_thin'], K['wisp_up'], K['wisp_smoke'], s + 700)
    G['wisp'] = out; log('lifted gas %.0f s: %.1f %% of the dust, densest %.1f a kpc' % (time.time() - t, 100 * out.sum() * (2 * WZ / WN) / col.sum(), out.max())); return G


def warp(G, K):
    """The disc's slow warp alone, which stars and gas share. (Round 6 let everything heave by some 40 pc: aslant, a thin sheet of
    light that ripples brightens and dims by a seventh: streaks as if brushed on. Only the gas heaves now, in its sheets.)"""
    n = 256; ax = (np.arange(n, dtype=np.float32) + 0.5) / n * 2 * EXT - EXT; X, Y = np.meshgrid(ax, ax); R = np.hypot(X, Y); rm = 0.82 * G['d']['rmax']
    G['zw'] = (0.9 * G['d']['warp'] * sm((R - 0.55 * rm) / (0.8 * rm)) ** 2 * np.sin(np.arctan2(Y, X) - 0.6)).astype(np.float32); return G


_more = make7.more_courses
def courses(K, seed):
    """The outer disc of real spirals is no even shade but short broken pieces of arm of many sizes with gaps between them (M81): more courses by lot."""
    was = any(s['name'].startswith('by lot') for s in make7.found.mw_strands()[0]); K, (st, bar, rmax) = _more(K, seed); n = int(K['bits'])
    if was or n == 0: return K, (st, bar, rmax)
    rng = np.random.default_rng(seed + 9191); add = []; a, b = K['bit_r']
    for k in range(n):
        r0 = math.sqrt(rng.uniform(a * a, b * b)); th0 = rng.uniform(0, 2 * math.pi); u0 = rng.random(); L = K['bit_len'][0] * (K['bit_len'][1] / K['bit_len'][0]) ** u0; m = 120; pit = np.radians(7 + rng.gamma(4, 2.6)) + 0.18 * make7.found.noise1(m, 40, rng); ds = L / m
        r = r0 + np.cumsum(np.sin(pit)) * ds; th = th0 + np.cumsum(np.cos(pit) / r) * ds; w = rng.uniform(0.8, 2.2)
        add.append((dict(name='by lot b%d' % k, weight=0.3, width=0.3, pts=np.stack([r * np.cos(th), r * np.sin(th)], 1), fade=(0.35, 0.45)), w, rng.uniform(0.10, 0.24)))
    st = list(st) + [s for s, _, _ in add]; K = dict(K); K['weights'] = list(K['weights']) + [w for _, w, _ in add]; K['wold'] = list(K['wold']) + [0.4 * w for _, w, _ in add]; K['sigma'] = list(K['sigma']) + [s for _, _, s in add]; K['sig_old'] = list(K['sig_old']) + [1.3 * s for _, _, s in add]; K['arm_end'] = list(K['arm_end']) + [0] * n
    return K, (st, bar, rmax)


def build(K, log=print):
    """A whole galaxy: the plan, the gas in its sheets, the stars' birthplaces, the pink, the lifted gas."""
    make7.F7.update({k: v for k, v in F9.items() if k in make7.F7}); make7.patch(); make5.dust5 = dust8; make7.dust7 = dust8; make6.F6.update({k: v for k, v in F9.items() if k not in make7.F7})
    make7.more_courses = courses; make7.relight = make7.restar = lambda G, K, *a: None
    G = make7.build(K, log); G['light']['So'] = make7._F['F']['So'].astype(np.float32); G['light']['Sg'] = make7._F['F']['Sg'].astype(np.float32); G['own'] = {**F9, **K}
    for k in ('stars', 'stream'): G.pop(k, None)
    return wisps(warp(G, G['K']), G['K'], log)


if __name__ == '__main__':
    O = os.environ['GLX_OUT']; t = time.time(); log = lambda *a: print(*a, flush=True); src = None; gk = {}
    for a in sys.argv[2:]:
        k, v = a.split('=', 1)
        if k == 'from': src = v
        else: gk[k] = eval(v)
    if src:
        G = pickle.load(open(O + 'G3_%s.pkl' % src, 'rb')); G['K'] = {**G['K'], **F9, **G.get('own', {}), **gk}; G['own'] = {**F9, **G.get('own', {}), **gk}; make7.patch()
        if all(k.startswith('wisp') for k in gk): warp(G, G['K']); wisps(G, G['K'], log)
    if src and not all(k.startswith('wisp') for k in gk):
        sheets(G, G['K'])
        G['dust'], sig = dust8(G, (0.0, 0.0, EXT), 2048, log); G['sig'] = sig; G['hii'] = make7.pink7(G, sig, (0.0, 0.0, EXT), 2048); G.pop('stars', None); G['light'].pop('stars', None); warp(G, G['K']); wisps(G, G['K'], log)
    if not src: G = build(gk, log)
    pickle.dump(G, open(O + 'G3_%s.pkl' % sys.argv[1], 'wb'), protocol=4); log('%s made in %.0f s' % (sys.argv[1], time.time() - t))
