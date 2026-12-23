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
          core=0.9, core_r=0.35, rip=0.030, rip_cold=0.018, rip_warm=0.045, rip_flare=0.8, rip_own=0.010, warm_z_L=0.2, floor=0.55, bits=46, bit_len=(1.0, 4.5), bit_r=(5.0, 17.0), kappa=0.15, fl_warm=0.2, fl_warm_in=0.7, fl_warm_out=0.6, bay_gas=0.65, swirl=6.0, thread=0.9, leafy=0, leaf_sub=3, nz_near=64, cloud_deep=0.00012, cloud_min=0.0015, cloud_max=0.012, unit=1.0, bit_pitch=(7.0, 2.6), bit_wide=1.0, middle_off=(0.0, 0.0), cloud_soft=0.7, thread_near=2.2, wing=(0.5, 0.020), web_pow=1.0, web_over=0.30, pk_ball=0.0, wave=(1.0, 0.25, 0.08),                  # how far the sheets heave (rms, kpc), how deep each is (rms), how much more so at the rim, how far each height wanders by itself; over what height the diffuse gas changes its pattern; the gas between the arms (0.85 in round 6); short broken pieces of arm outside the bar: how many, how long, where (kpc); how much dust a gas has, and how much of it is diffuse; how wide the finest threads are (of a cell); a closer view's gas (dust9): parcels a cell, slices, how deep a cloud is for its column, at least, at most (kpc), its edge as soft as so much of that, the least width in cells, the share of it in wings and how wide they are
          wisp=0.09, wisp_h=0.22, wisp_L=0.5, wisp_thin=0.14, wisp_patch=1.0, wisp_up=1.5, wisp_smoke=0.4)       # the lifted gas: its share, its height (kpc), its loops' size, how thin the threads (of their size), how unevenly spread, how drawn out upward, the share that is smoke
# Three judges of four kinds all said it: loose scraps on an airbrushed disc, where photographs have ONE net of fine threads over everything. The cause was the winding
# (5 times: it combed the net into strands) and the smooth share (60 to 70 % of the gas outside the arms). Now every size of flow squeezes alike, hardly wound, and nearly all gas is in the net.
F9.update(fl_strain=1.0, fl_wand=1.3, wave=(0.5, 0.12, 0.04), fl_slope=0.0, fl_max=0.9, fl_most=0.9, fl_width=0.02, fl_wind=3.0, fl_warm=0.15, fl_warm_in=0.25, fl_warm_out=0.2, thread_near=1.3, wing=(0.3, 0.020), web_pow=0.6, web_over=0.30, pk_ball=0.3, complexes=0.8)
# With the net the gas can stand between the arms and within the bar's reach again (round 6 had twice as much there, as smooth veils); knots without a halo of their own: the thin glow is laid by law (cam8.pink_law)
F9.update(floor=0.75, bay_gas=0.45, fl_warm_in=0.4, pk_halo=0.0, pk_reach=0.0075, pk_rag=0.6, pk_cap=4.0)
# the bar's two lanes as heavy as real ones (20 to 40 Suns a square parsec; they had held 3 to 10); the arms' lanes no longer drawn to a line one cell wide, which broke into beads
F9.update(bar_gas=16.0, bar_lane=0.20, bar_even=1.0, bar_pull=0.6, bar_reach=1.25, bar_clear=0.92, lane_c=(0.92, 0.65))
# Four judges of four: the net alone, seen from above, was "short flecks that do not flow". A swirl lives about as long as gas needs to cross it (at 10 km/s: 10 million years at 100 pc, 90 at 900), and all that while the
# turning winds it: large swirls lie in long lanes that curl inward, small ones are hardly wound. (Before: life by the size's square, cut at one winding for all, or at five.)
F9.update(fl_life=10.0, fl_life_pow=1.0, fl_strain=5.0, fl_max=1.6, pk_reach=0.006, pk_cap=3.0)
# In the old inner disc, where the turning winds fastest, the middle sizes lay as combed ripples: little stirs the gas there, so they are weaker (fl_in). The lanes gather their gas a second time before the smallest flows, and harder:
# long lanes with threads in them, not broken ones.
F9.update(fl_in=0.6, lane2=1.3, lane2_at=0.15)
# How deep the whole galaxy's threads stand: 35 pc (their column stays). A cell of 13 pc holds several clouds at unequal heights; at 17 pc the smooth sheet folded into dark wavy wires, edge on and as short level strokes aslant;
# at 50 the threads stood up as teeth. A finer map shows each cloud by itself: from cells of 4 pc down nothing is added.
F9.update(tall=2.0, tall_d=(0.004, 0.012))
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


def leaves(K, G, box, N, sub, zc, dz, least=0.0, soft=0.0):
    """The gas carried by the flows, as they are at these few heights, as columns (solar masses a square parsec): one map for each height."""
    cx, cy, half = box; d = 2 * half / N; f = np.float32; Ls, amps, rots, offs, tabs, stab, zsc, dr, lane_o, lane2_o = flow7.flows(K, d, K['seed'], least=least); out = np.zeros((len(zc), N, N), f); one = np.ones((4, 4), f)
    flow7.carry(out, cx - half, cy - half, d, 0 if half >= 20 else int(K['fl_marg'] / d), sub, np.asarray(zc, float), dz, Ls, amps, lane_o, rots, offs, tabs, stab, dr, zsc, K['fl_wand'], K['fl_swirl'], K['fl_width'], *flow7.bends(K), K['seed'],
                G['sig0'].astype(f), 0 * one, one, G['act'].astype(f), G['DX'].astype(f), G['DY'].astype(f), 20.0, soft, K['fl_clump'], K['fl_clump_L'], K['lane2'], lane2_o)
    out *= f(math.sqrt(2 * math.pi) / len(zc)); return out, Ls


ZA = 0.006; ZT = 0.40                    # a close view's slices follow the sheet of cold gas: 1 pc thick in its middle, wider and wider outward, to 400 pc
def slices(NZ):
    """The slices' middles and thicknesses (kpc from the sheet's middle)."""
    e = ZA * np.sinh(np.linspace(-1, 1, NZ + 1) * math.asinh(ZT / ZA)); return ZA * np.sinh((np.arange(NZ) + 0.5 - NZ / 2) / (NZ / 2) * math.asinh(ZT / ZA)), np.diff(e)


@nb.njit(parallel=True, fastmath=True)
def stack(out, mid, deepc, cold, warm, z0c, hzc, z0w, hzw, x0, y0, X0, Y0, D, d, zs, ws, qw, share, share_in, r0, rw, share_out, coldat, seed, wave):
    """Stands the maps in space: the cold gas as one sheet that waves up and down as deep as its layer is, each cloud as deep as it is dense
    (clouds of a like density are: a thread is a strand, not a wall); the diffuse gas as a few soft leaves."""
    NZ, N, _ = out.shape; M = warm.shape[1]; nw = warm.shape[0]
    for j in nb.prange(N):
        y = y0 + (j + 0.5) * d; v = min(max((y - Y0) / D - 0.5, 0.0), M - 1.001); jj = int(v); fv = v - jj
        for i in range(N):
            x = x0 + (i + 0.5) * d; u = min(max((x - X0) / D - 0.5, 0.0), M - 1.001); ii = int(u); fu = u - ii; r = math.sqrt(x * x + y * y)
            q = min(max((r - r0) / rw, 0.0), 1.0); q = share_in + (share - share_in) * q * q * (3 - 2 * q); q = q + (max(share_out, q) - q) * (1 - bl(coldat, x, y, 20.0)); c = cold[j, i] * (1 - q)
            if True:
                h = bl(hzc, x, y, 20.0); w = wave[0] * pnd(x / 0.30, y / 0.30, 0.5, seed + 41)[0] + wave[1] * pnd(x / 0.13, y / 0.13, 0.5, seed + 42)[0] + wave[2] * pnd(x / 0.055, y / 0.055, 0.5, seed + 43)[0]
                mid[j, i] = bl(z0c, x, y, 20.0) + 0.85 * h * w; t = deepc[j, i]; s = 0.0
                if c > 1e-3:
                    for l in range(NZ): s += ws[l] * math.exp(-0.5 * (zs[l] / t) ** 2)
                    for l in range(NZ): out[l, j, i] += c * math.exp(-0.5 * (zs[l] / t) ** 2) / s
            hw = bl(hzw, x, y, 20.0); zw = bl(z0w, x, y, 20.0)
            for k in range(nw):
                c = q * ((warm[k, jj, ii] * (1 - fu) + warm[k, jj, ii + 1] * fu) * (1 - fv) + (warm[k, jj + 1, ii] * (1 - fu) + warm[k, jj + 1, ii + 1] * fu) * fv)
                if c < 1e-3: continue
                z = zw + hw * (qw[k] + 0.35 * pnd(x / 0.5, y / 0.5, 3.7 * k, seed + 51)[0]) - mid[j, i]; t = max(0.42 * hw, 0.008); s = 0.0
                for l in range(NZ): s += ws[l] * math.exp(-0.5 * ((zs[l] - z) / t) ** 2)
                if s > 1e-9:
                    for l in range(NZ): out[l, j, i] += c * math.exp(-0.5 * ((zs[l] - z) / t) ** 2) / s


def rounded(a, d, K):
    """A cloud is as soft at its edge as it is deep, and has thin wings: how deep it is follows from how much gas lies about it. -> its column, its depth (kpc)."""
    q, w = K['wing']; g = lambda s: ndi.gaussian_filter(a, s / d) if s > 0.15 * d else a; lo = max(K['cloud_min'], K['thread_near'] * d)
    t = np.clip(K['cloud_deep'] * g(0.006), lo, max(K['cloud_max'], lo)); s = K['cloud_soft'] * t; S = [0.5 * lo * 2 ** n for n in range(7)]; S = [x for x in S if x < 1.5 * s.max()]; B = [g(x) for x in S]; i = np.clip(np.log2(s / S[0]), 0, len(S) - 1.001); k = i.astype(int); f = i - k; out = np.zeros_like(a)
    for n in range(len(S)): out += B[n] * (np.where(k == n, 1 - f, 0) + np.where(k == n - 1, f, 0))
    return ((1 - q) * out + q * g(w)).astype(np.float32), t.astype(np.float32)


def even(a, d, p, over):
    """The gas's contrast within `over` (kpc) raised to the power p, its broad amount as it was: the flows alone gather nearly everything into threads
    (spread of the logarithm 1.6 to 1.8); measured at 25 to 40 pc real gas has 0.5 to 1, with much between thread and void."""
    if p == 1: return a
    k = max(int(0.25 * over / d), 1); g = lambda q: ndi.zoom(ndi.gaussian_filter(q[:q.shape[0] // k * k, :q.shape[1] // k * k].reshape(q.shape[0] // k, k, -1, k).mean((1, 3)), over / d / k, mode='nearest'), k, order=1, mode='nearest', grid_mode=True) if k > 1 else ndi.gaussian_filter(q, over / d)
    m = g(a); m = np.pad(m, [(0, a.shape[i] - m.shape[i]) for i in range(2)], mode='edge'); q = (a / np.maximum(m, 1e-4)) ** np.float32(p); n = g(q); n = np.pad(n, [(0, a.shape[i] - n.shape[i]) for i in range(2)], mode='edge'); return (m * q / np.maximum(n, 1e-4)).astype(np.float32)


def dust9(G, box, N, log=print):
    """The gas of a square part as thin sheets standing in space: optical depth a kpc, and its column. A closer view has finer slices."""
    t0 = time.time(); K = G['K']; cx, cy, half = box; d = 2 * half / N; S = G['sheet'] if 'sheet' in G else sheets(G, K)['sheet']; NZ = K['nz'] if half >= 20 else int(K['nz_near']); f = np.float32
    if 'act' not in G: G['DX'], G['DY'] = make7._F['flow']; G['act'] = make7._F['act']
    kept = G.get('_maps')          # the slow step, kept for trials that only stand it up anew
    if kept is None or kept[0] != (box, N):
        a, Ls = leaves(K, G, box, N, int(K['leaf_sub']), [0.0], 0.0, soft=K['fl_soft']); a = a[0]
    else: a, Ls, b = kept[1:]
    D = max(2 * d, K['fl_warm_cell']); h2 = min(half + 3 * D, 20.0) if half < 20 else half; M = int(round(2 * h2 / D)); D = 2 * h2 / M; qw = np.array([-1.05, 0.0, 1.05]); W = {**K, **flow7.WARM, 'fl_z_L': K['warm_z_L'], **K.get('warm', {})}
    if kept is None or kept[0] != (box, N):
        b, _ = leaves(W, G, (cx, cy, h2), M, 2, qw * K['rip_warm'], K['rip_warm'], least=K['fl_warm_L'], soft=0.03)
        for l in range(b.shape[0]): b[l] = ndi.gaussian_filter(b[l], 0.025 / D)
        G['_maps'] = ((box, N), a, Ls, b)
    a, deepc = rounded(a, d, K); a = even(a, d, K['web_pow'], K['web_over']); zs, ws = slices(NZ); mid = np.zeros((N, N), f)
    out = np.zeros((NZ, N, N), f); stack(out, mid, deepc * f(1 + (K['tall'] - 1) * min(max((d - K['tall_d'][0]) / (K['tall_d'][1] - K['tall_d'][0]), 0.0), 1.0)), a, b, *[S[k].astype(f) for k in ('z0c', 'hzc', 'z0w', 'hzw')], cx - half, cy - half, cx - h2, cy - h2, D, d, zs, ws, qw, K['fl_warm'], K['fl_warm_in'], *K['fl_in_r'], K['fl_warm_out'], flow7.cold(K, G), K['seed'] * 1000, np.array(K['wave'], float))
    col = np.tensordot(ws.astype(f), out, 1); G['dmid'] = mid; log('sheets %.0f s (%d sizes, %.0f to %.0f pc); column mean %.1f' % (time.time() - t0, Ls.size, Ls[0] * 1000, Ls[-1] * 1000, col.mean()))
    ax = (np.arange(N, dtype=f) + 0.5) / N * 2 * half - half; X, Y = np.meshgrid(ax + cx, ax + cy); R = np.hypot(X, Y); rr = G['Rr'] if half >= EXT and N == G['Rr'].shape[0] else make5.samp(G['Rr'], X, Y); rich = np.clip(10 ** (-K['zgrad'] * (R - 8.0)), 0.25, 2.2) * sm((K['dust_out'] - rr) / K['dust_fade'])
    hole = make5.holes(G, box, N, col) * (1 - K['core'] * np.exp(-R ** 2 / K['core_r'] ** 2)); g = (hole * rich * K['kappa']).astype(f)
    for l in range(NZ): out[l] *= g
    G['_rich'] = rich; return out, (col * hole).astype(f)


def dust8(G, box, N, log=print):
    if G['K'].get('leafy', 0): return dust9(G, box, N, log)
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
        r0 = math.sqrt(rng.uniform(a * a, b * b)); th0 = rng.uniform(0, 2 * math.pi); u0 = rng.random(); L = K['bit_len'][0] * (K['bit_len'][1] / K['bit_len'][0]) ** u0; m = 120; pit = np.radians(K['bit_pitch'][0] + rng.gamma(4, K['bit_pitch'][1])) + 0.18 * make7.found.noise1(m, 40, rng); ds = L / m
        r = r0 + np.cumsum(np.sin(pit)) * ds; th = th0 + np.cumsum(np.cos(pit) / r) * ds; w = rng.uniform(0.8, 2.2)
        add.append((dict(name='by lot b%d' % k, weight=0.3, width=0.3, pts=np.stack([r * np.cos(th), r * np.sin(th)], 1), fade=(0.35, 0.45)), w, K['bit_wide'] * rng.uniform(0.10, 0.24)))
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
