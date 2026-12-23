# Round 6: make6 with the dust made by flow (flow7.py) in place of the cloud field.
#   python3 make7.py <name> [layout='b'] [key=value ...]   -> G3_<name>.pkl in GLX_OUT
import sys, os, time, math, pickle, numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
import make5, make6, flow7
from make5 import glx, found, found4, make3, make4, sm, EXT, OUT, SPIN

F7 = dict(
    # the flows: the largest (kpc), sizes' ratio, the squeeze of the 100 pc size, more for larger (+) or smaller (-), the most
    fl_max=1.6, fl_ratio=1.45, fl_cells=2.5, fl_amp=0.42, fl_slope=0.2, fl_most=0.65, fl_wand=0.8, fl_z=1.0, fl_z_L=0.5, fl_small_first=0, fl_swirl=0.8, fl_width=0.03, fl_bend=0.06, fl_marg=0.7,
    fl_life=8.0, fl_life_pow=2.0, fl_strain=5.0, fl_wind=6.0,
    # a line's soft side (kpc); the share of the gas that is diffuse, the least flow that moves it, its cell
    fl_soft=0.0, fl_in=0.0, fl_in_L=0.1, fl_in_r=(4.0, 4.0), fl_fine=0.0, fl_crisp=0.0, fl_crisp_L=0.05, fl_warm=0.45, fl_warm_in=0.7, fl_warm_out=0.85, cold_at=(0.55, 1.4), fl_warm_L=0.12, fl_warm_cell=0.02, fl_clump=0.1, fl_clump_L=0.13,
    # the arms' own flow to the lane: how much of the way (gas coming in; gas behind), from how far (kpc)
    lane_c=(0.95, 0.7), lane_w=(0.32, 0.3), lane_at=0.25,
    # the gas before any flow: the arms' swell (and the long shades between them: swirl)
    kappa=0.2,
    # pink: how far a cluster lights the gas (kpc, for a mass of 1), the density that glows well, its strength
    pk_reach=0.009, pk_ref=60.0, pk_gain=0.18, pk_steep=1.0, pk_least=0.4, pk_age=8.0, pk_hollow=0.8, pk_cap=2.5, hz_points=0.12, complexes=0.65, cx_most=120.0, cx_rich=1.0, cx_size=0.07, cx_sub=0.013, cl_rag=1.0, hold_light=2.0, hold_L=0.07, pk_rag=0.35, pk_rag_L=0.14, pk_halo=0.15, pk_warp=0.05, pk_core=1.0, burst=0.4, burst_L=1.3, burst_grain=0.7, stream=0.7, bay=0.42, bar2=3.0,
    lane_in=0.15, lane_share=0.35, lane2=0.9, lane2_at=0.1, floor=0.85,
    # the composition: made once at this size whatever the galaxy's (so a draft is the same galaxy); broken arm pieces and
    # spurs by lot; the gas falling off more slowly outward; the bar's lanes (gas, from how far it is swept)
    mid_disc=0.24, outer=0.28, star_lum=0.52, age_pow=0.88, zgrad=0.035, gen_lum=0.19, gas_cloud=0.25, haze_arm=0.8, haze_mottle=0.45, sf_hold=1.5, vary=0.6, gap=0.3,
    # the light by rings (kpc, how much more than make6's), found by measuring the reference's rings beside ours
    lit_r=(0, 1.4, 2.4, 4.0, 5.6, 6.5, 9, 10.5, 12, 14, 16, 18), haze_k=0.5, lit_m=(1.0, 1.2, 1.9, 1.55, 1.35, 1.0, 1.64, 1.72, 1.86, 2.2, 7.0, 16.0), rim_round=0.9, rim_rag=0.35, act_bar=0.0, bay_gas=0.45, bar_clear=0.7, bar_clear_w=0.22, near_deep=0.7, near_dim=0.4,
    grain=44000, grain_clump=0.0, grain_arm=0.9, grain_law=0.9, grain_top=110.0, grain_far=0.003, grain_old=0.05, grain_pow=1.2, grain_age=20.0, own_k=0.5, own_near=0.8, stream_soft=0.8, stream_pow=0.5, stream_k=1.0, heart=80.0, heart_wide=4.0, heart_r=0.14, mid_bay=0.83, mid_bay_w=0.35, mid_bar=0.65, mid_a=0.95, mid_b=0.11, mid_p=2.0, mid_glow=0.5, mid_glow_r=0.27, bar_k=0.0, comp_n=1024, pieces=14, spurs=16, gas_scale=2.5, swirl=10.0, swirl_n=40, swirl2=8.0, swirl2_n=60, swirl2_w=0.16, bar_gas=2.5, bar_lane=0.3, bar_sweep=0.35, bar_pull=0.35, bar_even=0.55, sf_uneven=1.2, young_col=(0.60, 0.84, 1.0), gen_col=(0.74, 0.88, 1.0), act=0.6, act_arm=0.6, act_wand=0.35)


def laneflow(K, N, seed, F):
    """How far the arms' flow carries gas at every place: to the inner edge of each arm, never past it."""
    strands, bar, rmax = found.mw_strands(); sd = seed * 1000; X, Y = F['X'], F['Y']
    wx = K['wander'] * glx.powerfield(N, 3.4, sd + 11, lmin=0.25, lmax=6.0); wy = K['wander'] * glx.powerfield(N, 3.4, sd + 13, lmin=0.25, lmax=6.0)
    P = np.stack([(X + wx).ravel(), (Y + wy).ravel()], 1); DX = np.zeros(N * N, np.float32); DY = np.zeros(N * N, np.float32); rg = np.random.default_rng(seed + 601)
    for i, s in enumerate(strands):
        p = s['pts']; seg = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; L = seg[-1]; m = max(8, int(L / 0.02)); u = np.linspace(0, L, m)
        q = np.stack([np.interp(u, seg, p[:, 0]), np.interp(u, seg, p[:, 1])], 1); f = u / L; r = np.hypot(q[:, 0], q[:, 1])
        tg = np.stack([ndi.gaussian_filter1d(np.gradient(q[:, k]), 8, mode='nearest') for k in (0, 1)], 1); tg /= np.hypot(tg[:, 0], tg[:, 1])[:, None]
        n = np.stack([-tg[:, 1], tg[:, 0]], 1); n *= np.sign((n * q).sum(1))[:, None]                    # outward
        w = sm(f / s['fade'][0]) * sm((1 - f) / s['fade'][1]) * sm((r - K['arm_from']) / K['arm_rise'])
        if K.get('arm_end') and K['arm_end'][i]: w = w * sm((K['arm_end'][i] - r) / 1.5)
        w = w * np.clip(1.0 + 0.3 * found.noise1(m, 1.5 / 0.02, rg) - 0.1, 0, 1) * min(1.0, 0.55 + 0.45 * K['weights'][i])          # the lane breaks and mends along its way
        dist, idx = Tree(q).query(P, distance_upper_bound=2.0); ok = np.isfinite(dist); I = np.nonzero(ok)[0]; idx = idx[I]
        sg = K['sigma'][i]; t = ((P[I] - q[idx]) * n[idx]).sum(1) + K['lane_off'] * sg
        c = np.where(t < 0, K['lane_c'][0], K['lane_c'][1]) * w[idx]; wd = np.where(t < 0, K['lane_w'][0], K['lane_w'][1]) * (0.6 + 0.5 * sg)
        a = -t * c * np.exp(-np.abs(t) / wd); DX[I] += (a * n[idx, 0]).astype(np.float32); DY[I] += (a * n[idx, 1]).astype(np.float32)
    return DX.reshape(N, N), DY.reshape(N, N)


_F = {}; _comp = make5.composition


_n1 = found.noise1
def noise1(m, L, rng):
    """kit2's wandering number along a course, but safe on a course shorter than the wander (it blew up there)."""
    M = int(max(m, 8 * L)) + 1; return _n1(M, L, rng)[:m] if M > m + 1 else _n1(m, L, rng)
found.noise1 = noise1


class Tree(cKDTree):
    def query(self, x, **k): return cKDTree.query(self, x, workers=-1, **k)
make5.cKDTree = Tree


def more_courses(K, seed):
    """Broken arm pieces and spurs, by lot: a spur leaves a great arm's outer side steeply and bends over to trail; a piece
    is a short faint arm of its own. Added to the layout's courses, with their own casts."""
    st, bar, rmax = found.mw_strands(); st = list(st); K = dict(K); rng = np.random.default_rng(seed + 4242)
    if any(s['name'].startswith('by lot') for s in st): return K, (st, bar, rmax)
    great = [s for s, w in zip(st, K['weights']) if w >= 1]; n0 = len(st); add = []
    for k in range(int(K['spurs'] + K['pieces'])):
        if k < K['spurs']:
            p = great[rng.integers(len(great))]['pts']; q = p[int(len(p) * rng.uniform(0.02, 0.75))]; r0 = math.hypot(*q); th0 = math.atan2(q[1], q[0]); a, b = rng.uniform(32, 48), rng.uniform(9, 16); L = rng.uniform(1.6, 5.0)
            wt = rng.uniform(0.35, 0.8); fade = (0.1, 0.6)
        else:
            r0 = math.sqrt(rng.uniform(4.2 ** 2, 16.5 ** 2)); th0 = rng.uniform(0, 2 * math.pi); a = b = 8 + rng.gamma(4, 2.2); L = rng.uniform(3.0, 9.0); wt = rng.uniform(0.3, 0.75); fade = (0.35, 0.45)
        m = 200; u = np.linspace(0, 1, m); pit = np.radians(a + (b - a) * sm(u * 1.6)) + 0.12 * found.noise1(m, 40, rng); ds = L / m
        r = r0 + np.cumsum(np.sin(pit)) * ds; th = th0 + np.cumsum(np.cos(pit) / r) * ds
        add.append((dict(name='by lot %d' % k, weight=0.3, width=0.3, pts=np.stack([r * np.cos(th), r * np.sin(th)], 1), fade=fade), wt * (0.8 if r0 > 12 else 1.0), rng.uniform(0.18, 0.34)))
    st += [a for a, _, _ in add]
    fill = lambda key, vals: K.__setitem__(key, list(K[key][:n0]) + vals)
    fill('weights', [w for _, w, _ in add]); fill('wold', [0.6 * w for _, w, _ in add]); fill('sigma', [s_ for _, _, s_ in add]); fill('sig_old', [s_ * 1.3 for _, _, s_ in add]); fill('arm_end', [0] * len(add))
    return K, (st, bar, rmax)


def bar_lanes(K, F, DX, DY):
    """The two dust lanes on the bar's leading edges: a broad swell of gas, swept to a line by the bar's own flow."""
    bar = F['bar']; c, s = math.cos(bar['angle']), math.sin(bar['angle']); N = DX.shape[0]; DX = DX.reshape(-1); DY = DY.reshape(-1); P = np.stack([F['X'].ravel(), F['Y'].ravel()], 1); g = np.zeros(N * N, np.float32); rng = np.random.default_rng(K['seed'] + 313)
    for sg in (1, -1):
        tt = np.linspace(0.07, 1.12, 400); y = SPIN * sg * bar['half'] * ((0.16 if sg > 0 else 0.11) * np.sin(np.pi * np.clip(tt, 0, 1)) ** 0.8 * (1 - 0.35 * tt)) + 0.10 * found.noise1(400, 60, rng); x = sg * tt * bar['half']
        q = np.stack([c * x - s * y, s * x + c * y], 1); tg = np.gradient(q, axis=0); tg /= np.hypot(tg[:, 0], tg[:, 1])[:, None]; n = np.stack([-tg[:, 1], tg[:, 0]], 1)
        w = (1.0 if sg > 0 else K['bar_even']) * sm((tt - 0.07) / 0.15) * sm((1.12 - tt) / 0.35) * np.clip(0.9 + 0.2 * found.noise1(400, 45, rng), 0, 1.2)
        dist, idx = Tree(q).query(P, distance_upper_bound=1.6); I = np.nonzero(np.isfinite(dist))[0]; idx = idx[I]; t = ((P[I] - q[idx]) * n[idx]).sum(1); e = np.exp(-0.5 * (dist[I] / K['bar_lane']) ** 2) * w[idx] ** 2          # gas only where the flow gathers it: no blunt horn at the heart
        g[I] += (K['bar_gas'] * e).astype(np.float32); a = -t * K['bar_pull'] * np.minimum(w[idx], 1) * np.exp(-dist[I] / K['bar_sweep'])
        DX[I] += (a * n[idx, 0]).astype(np.float32); DY[I] += (a * n[idx, 1]).astype(np.float32)
    F['sig'] = F['sig'] + g.reshape(N, N)


def swirls(K, F, seed):
    """Broad long shades between the arms and in to the bar, by lot: where gas lies thicker along the turning, with no star
    birth to show for it. Every ring keeps its gas, only shared out anew."""
    N = F['X'].shape[0]; rng = np.random.default_rng(seed + 5151); P = np.stack([F['X'].ravel(), F['Y'].ravel()], 1); g = np.zeros(N * N, np.float32)
    for k in range(int(K['swirl_n'])):
        r0 = rng.uniform(1.3, 6.5); th0 = rng.uniform(0, 2 * math.pi); L = rng.uniform(5.0, 14.0); m = 300; u = np.linspace(0, 1, m); ds = L / m
        pit = np.radians(8 + rng.gamma(4, 1.8)) + 0.16 * found.noise1(m, 60, rng); r = r0 + np.cumsum(np.sin(pit)) * ds; th = th0 + SPIN * -np.cumsum(np.cos(pit) / r) * ds
        q = np.stack([r * np.cos(th), r * np.sin(th)], 1); w = sm(u / 0.35) * sm((1 - u) / 0.45) * np.clip(1 + 0.5 * found.noise1(m, 45, rng), 0.1, 2) * rng.uniform(0.5, 1.2); wd = rng.uniform(0.14, 0.34) * (0.6 + 0.1 * r)
        dist, idx = Tree(q).query(P, distance_upper_bound=2.0); I = np.nonzero(np.isfinite(dist))[0]; idx = idx[I]; g[I] += (w[idx] * np.exp(-0.5 * (dist[I] / wd[idx]) ** 2)).astype(np.float32)
    f = 1 + K['swirl'] * g.reshape(N, N) * sm((F['R'] - 0.8) / 1.2) * (1 - sm((F['R'] - 7.5) / 3.5))
    if K['swirl2'] > 0:                       # further out, thinner ones: feathers that leave the arms and trail between them
        g = np.zeros(N * N, np.float32); rng = np.random.default_rng(seed + 5252)
        for k in range(int(K['swirl2_n'])):
            r0 = 5.5 + 8.5 * rng.random() ** 0.8; th0 = rng.uniform(0, 2 * math.pi); L = rng.uniform(3.0, 8.0); m = 240; u = np.linspace(0, 1, m); ds = L / m
            pit = np.radians(12 + rng.gamma(4, 3.0)) + 0.2 * found.noise1(m, 50, rng); r = r0 + np.cumsum(np.sin(pit)) * ds; th = th0 + SPIN * -np.cumsum(np.cos(pit) / r) * ds
            q = np.stack([r * np.cos(th), r * np.sin(th)], 1); w = sm(u / 0.2) * (1 - u) ** 0.8 * np.clip(1 + 0.6 * found.noise1(m, 40, rng), 0.1, 2) * rng.uniform(0.4, 1.3); wd = K['swirl2_w'] * rng.uniform(0.6, 1.6)
            dist, idx = Tree(q).query(P, distance_upper_bound=1.2); I = np.nonzero(np.isfinite(dist))[0]; idx = idx[I]; g[I] += (w[idx] * np.exp(-0.5 * (dist[I] / wd) ** 2)).astype(np.float32)
        f = f + K['swirl2'] * g.reshape(N, N) * sm((F['R'] - 5.0) / 2.0) * (1 - sm((F['R'] - 12.5) / 3.0))
    b = np.minimum((F['R'] * 10).astype(np.int32), 299); mean = np.bincount(b.ravel(), f.ravel(), 300) / np.maximum(np.bincount(b.ravel(), minlength=300), 1)
    F['sig'] = (F['sig'] * f / np.interp(F['R'], (np.arange(300) + 0.5) / 10, ndi.gaussian_filter1d(mean, 4))).astype(np.float32)


def up(a, N):
    M = a.shape[0]
    if M == N: return a
    c = (np.arange(N) + 0.5) / N * M - 0.5; return ndi.map_coordinates(ndi.spline_filter(a.astype(np.float32), 3, output=np.float32), np.meshgrid(c, c, indexing='ij'), order=3, prefilter=False, mode='nearest', output=np.float32)


def composition7(K, N, seed):
    M = int(K['comp_n']); K2, lay = more_courses(K, seed); found.mw_strands = lambda: lay
    F = _comp(K2, M, seed); f = np.exp(np.minimum(F['Rw'], 22) / F['hR'] * (1 / 1.8 - 1 / K['gas_scale']) - 8.0 / F['hR'] * (1 / 1.8 - 1 / K['gas_scale'])); F['sig'] = F['sig'] * (f * sm((18.5 - np.maximum(F['Rr'], F['Rw'])) / 7.0) * sm((19.0 - F['R']) / 3.0)).astype(np.float32)          # thins out before the map ends
    # the gas lies in complexes, not evenly: here rich, there nearly empty
    F['sig'] = F['sig'] * np.exp(K['gas_cloud'] * (0.8 * glx.grf(M, 1.8, seed * 1000 + 401) + 0.6 * glx.grf(M, 0.7, seed * 1000 + 402)) - 0.5 * K['gas_cloud'] ** 2).astype(np.float32)
    if K['swirl'] > 0: swirls(K, F, seed)
    if K['bar_clear'] > 0:                    # the bar has swept its own path: the net of dust lies beside it, not over it
        b = F['bar']; c, s = math.cos(b['angle']), math.sin(b['angle']); xb = c * F['X'] + s * F['Y']; yb = -s * F['X'] + c * F['Y']
        F['sig'] = F['sig'] * (1 - K['bar_clear'] * np.exp(-(xb / (0.95 * b['half'])) ** 4 - (yb / (K['bar_clear_w'] * b['half'])) ** 2)).astype(np.float32)
    DX, DY = laneflow(K2, M, seed, F); bar_lanes(K, F, DX, DY)
    act = activity(K, F, M, seed * 1000)
    ax = (np.arange(N, dtype=np.float32) + 0.5) / N * 2 * EXT - EXT; X, Y = np.meshgrid(ax, ax)
    for k in ('So', 'Sg', 'sig', 'sfm', 'Rw', 'Rr'): F[k] = np.maximum(up(F[k], N), 0) if k not in ('Rw', 'Rr') else up(F[k], N)
    F.update(X=X, Y=Y, R=np.hypot(X, Y) + 1e-4); _F.clear(); _F.update(F=F, flow=(up(DX, N), up(DY, N)), act=up(act, N)); return F


def activity(K, F, N, sd):
    """How strong the flows are: more by the arms and in the inner disc, less toward the rim, wandering."""
    return np.clip((K['act'] + K['act_arm'] * np.minimum(F['Sg'], 1.0) + K['act_wand'] * glx.grf(N, 2.0, sd + 64)) * (1 - 0.35 * sm((F['R'] - 8) / 8)) * (1 - K['act_bar'] * np.exp(-(F['R'] / (0.9 * F['bar']['half'])) ** 4)), 0.2, 1.4).astype(np.float32)


def dust7(G, box, N, log=print):
    """In place of make5.dust5: the gas carried by the flows, in optical depth a kpc, and its column."""
    K = G['K']; cx, cy, half = box; t0 = time.time(); NZ = K['nz']; dz = 2 * glx.ZH / NZ
    if 'act' not in G: G['DX'], G['DY'] = _F['flow']; G['act'] = _F['act']
    s, Ls = flow7.dust(K, G, box, N, K.get('sub', 2)); col = s.sum(0) * dz
    log('flow %.0f s (%d sizes, %.0f to %.0f pc); column mean %.1f' % (time.time() - t0, Ls.size, Ls[0] * 1000, Ls[-1] * 1000, col.mean()))
    ax = (np.arange(N, dtype=np.float32) + 0.5) / N * 2 * half - half; X, Y = np.meshgrid(ax + cx, ax + cy); R = np.hypot(X, Y)
    rr = G['Rr'] if half >= EXT else make5.samp(G['Rr'], X, Y)
    rich = np.clip(10 ** (-K['zgrad'] * (R - 8.0)), 0.25, 2.2) * sm((K['dust_out'] - rr) / K['dust_fade'])
    hole = make5.holes(G, box, N, col); s *= (hole * rich * K['kappa'])[None].astype(np.float32); col = col * hole
    G['_rich'] = rich
    return s, col


def birth7(K, F, col, g, amid, N):
    """Where the stars of an age were born: in the net of that time. Star birth holds itself in: where much is born the
    gas is blown away, so no stretch of an arm outshines the others by far (without this a white crescent stood there)."""
    if amid < 4.0: b = col.astype(np.float64)
    else:
        M = N // 2; G = dict(sig0=F['sig'], act=_F['act'], DX=_F['flow'][0], DY=_F['flow'][1])
        b = np.repeat(np.repeat(flow7.column(K, G, M, amid, g), 2, 0), 2, 1).astype(np.float64)
    pw = K['sf_pow']; S = ndi.gaussian_filter((b ** pw * F['sfm'])[::4, ::4].astype(np.float32), 0.45 * N / (2 * EXT) / 4); R4 = F['R'][::4, ::4]
    S0 = K['sf_hold'] * np.percentile(S[(R4 > 5) & (R4 < 12)], 80); f = (1 + (S / S0) ** 2) ** (-0.5 / pw)
    return b * up(f, N)


_clusters6 = make6.clusters6
def clusters7(K, F, col, z0, rng):
    """Young clusters come in complexes: half of those under 15 Myr stand round a few heavy ones, within some 100 pc."""
    C, Sm = _clusters6(K, F, col, z0, rng); y = np.nonzero(C['age'] < 15.0)[0]; n = y.size; T = rng.standard_normal((200003, 4)); ci = Sm['ci']
    # a cluster is no round puff: its stars stand in a few loose clumps along a drawn-out, bent patch of the same size as before
    ox = (Sm['x'] - C['x'][ci]).astype(np.float64); oy = (Sm['y'] - C['y'][ci]).astype(np.float64); nm = np.maximum(np.bincount(ci, minlength=C['x'].size), 1); sr = np.sqrt(np.bincount(ci, ox * ox + oy * oy, C['x'].size) / nm / 2)[ci]
    h = (ci.astype(np.int64) * 7919 + np.minimum(rng.geometric(0.3, ci.size), 8) * 104729) % 200003; e = (ci.astype(np.int64) * 31 + 11) % 200003; th = np.pi * T[e, 0]; g = K['cl_rag']
    u = 1.15 * sr * T[h, 0]; v = sr * (0.4 * T[h, 1] + 0.3 * (T[h, 0] ** 2 - 1) * T[e, 2]); Sm['x'] = (C['x'][ci] + (1 - 0.6 * g) * ox + g * (u * np.cos(th) - v * np.sin(th))).astype(np.float32); Sm['y'] = (C['y'][ci] + (1 - 0.6 * g) * oy + g * (u * np.sin(th) + v * np.cos(th))).astype(np.float32)
    # a complex is as rich as its neighbourhood allows (a great one alone at the rim was a round glowing ball) ...
    q = 128; i = np.clip(((C['x'][y] + EXT) / (2 * EXT) * q).astype(int), 0, q - 1); j = np.clip(((C['y'][y] + EXT) / (2 * EXT) * q).astype(int), 0, q - 1)
    H = ndi.gaussian_filter(np.bincount(j * q + i, minlength=q * q).reshape(q, q).astype(np.float64), 1.5)[j, i]; H = H / np.percentile(H, 75)
    w = (1 - rng.random(n) * (1 - K['cx_most'] ** -0.9)) ** (-1 / 0.9) * np.minimum(H, 1.5) ** K['cx_rich']; k = rng.random(n) < K['complexes']; par = y[rng.choice(n, k.sum(), p=w / w.sum())]; me = y[k]
    # ... and ragged: a handful of sub-groups strewn along a crooked, drawn-out patch, not a round cloud
    sub = np.minimum(rng.geometric(0.28, me.size), 9); h = (par * 7919 + sub * 104729) % 200003; e = T[(par * 31 + 5) % 200003]; th = np.pi * e[:, 0]; ax = K['cx_size'] * np.exp(0.5 * e[:, 1])
    u = ax * T[h, 0] + K['cx_sub'] * np.exp(0.4 * T[h, 2]) * rng.standard_normal(me.size); v = 0.38 * ax * T[h, 1] + 0.25 * ax * (T[h, 0] ** 2 - 1) * e[:, 2] + K['cx_sub'] * np.exp(0.4 * T[h, 2]) * rng.standard_normal(me.size)
    dx = np.zeros(C['x'].size, np.float32); dy = dx.copy(); dx[me] = C['x'][par] + u * np.cos(th) - v * np.sin(th) - C['x'][me]; dy[me] = C['y'][par] + u * np.sin(th) + v * np.cos(th) - C['y'][me]
    C['x'] = C['x'] + dx; C['y'] = C['y'] + dy; C['z'][me] = C['z'][par]; Sm['x'] = Sm['x'] + dx[Sm['ci']]; Sm['y'] = Sm['y'] + dy[Sm['ci']]; return C, Sm


def burst(K, x, y):
    """Star birth comes in bursts, stretch by stretch of an arm: how much more or less of the very young is here."""
    s = K['burst']; q = [flow7.sheet(np.asarray(x, np.float32)[None], np.asarray(y, np.float32)[None], L, K['seed'] + 960 + i)[0] for i, L in enumerate((K['burst_L'], 0.4 * K['burst_L']))]
    return np.exp(s * (0.85 * q[0] + 0.55 * q[1]) - 0.5 * s * s)


def pink7(G, sig, box, N, dust=None):
    """Glowing gas in three dimensions: the net's own gas, within the reach of each young cluster's light. The glow goes as
    the density squared, but gas past a certain density is not lit through and stays dark: so the glow lies as rims and
    threads round the dark lines, never as a disc; and a cluster some million years old has swept a hollow round itself."""
    K = G['K']; C = G['C']; dust = G['dust'] if dust is None else dust; cx, cy, half = box; f = EXT / half; pxk = N / (2 * half)
    y = (C['age'] < K['pk_age']) & (C['mass'] > K['pk_least']); a = C['age'][y]; m = C['mass'][y]
    bu = burst(K, C['x'][y], C['y'][y]); rs = K['pk_reach'] * m ** 0.42 * (0.5 + a / 8.0) * bu ** 0.2; I = np.zeros((N, N), np.float32); edges = [0, 0.008, 0.012, 0.018, 0.027, 0.04, 0.06, 0.09, 9]
    def lay(sel, r, amp):
        rr = max(float(np.average(r[sel])) * pxk, 0.5)
        return ndi.gaussian_filter(glx.splat2d(N, (C['x'][y][sel] - cx) * f, (C['y'][y][sel] - cy) * f, (amp[sel] * (r[sel] * pxk) ** 2 * 2 * np.pi).astype(np.float32)), rr)
    p = np.clip(1 - a / K['pk_age'], 0, 1) ** 0.6 * (m / 60.0) ** K['pk_steep']; p = p * bu * (p.sum() / (p * bu).sum()); hol = np.clip(a / 4.0, 0, 1) * K['pk_hollow']
    for lo, hi in zip(edges[:-1], edges[1:]):
        b = (rs >= lo) & (rs < hi)
        if b.any(): I += lay(b, rs, p) - lay(b, 0.55 * rs, p * hol)
    if K['pk_core'] > 0:                       # a bright small heart in each, a faint wide skirt
        for lo, hi in zip(edges[:-1], edges[1:]):
            b = (rs >= lo) & (rs < hi)
            if b.any(): I += K['pk_core'] * lay(b, 0.33 * rs, p)
    if K['pk_warp'] > 0 or K['pk_rag'] > 0:    # light leaks out unevenly: no knot is round, none is smooth
        gx, gy = np.meshgrid((np.arange(N) + 0.5) / N * 2 * half - half + cx, (np.arange(N) + 0.5) / N * 2 * half - half + cy); sd = K['seed']
        q = [flow7.sheet(gx, gy, L, sd + 930 + i) for i, L in enumerate((0.16, 0.16, 0.07, 0.07, K['pk_rag_L'], 0.5 * K['pk_rag_L']))]; w = K['pk_warp'] * pxk
        jj, ii = np.mgrid[:N, :N].astype(np.float32); I = ndi.map_coordinates(I, [jj + w * (0.8 * q[0] + 0.5 * q[2]), ii + w * (0.8 * q[1] + 0.5 * q[3])], order=1, mode='nearest')
        rg = K['pk_rag'] * (0.7 * (1.2 - 2.4 * np.abs(q[4])) + 0.6 * q[5]); I = I * np.exp(rg - 0.5 * K['pk_rag'] ** 2)          # brighter along threads
    I = K['pk_cap'] * (1 - np.exp(-np.maximum(I, 0) / K['pk_cap'])); q = (1.0 / (np.maximum(G['_rich'], 0.05) * K['kappa'] * K['pk_ref'])).astype(np.float32)
    out = np.empty_like(dust); hal = np.zeros((N, N), np.float32)
    if K['pk_halo'] > 0:
        for lo, hi in zip(edges[:-1], edges[1:]):
            b = (rs >= lo) & (rs < hi)
            if b.any(): hal += lay(b, 2.2 * rs, np.minimum(p, 3.0))
        hal = K['pk_halo'] * (1 - np.exp(-hal))
    for l in range(dust.shape[0]): r = dust[l] * q; out[l] = I * r * r * np.exp(-r) + hal * r * np.exp(-0.3 * r)
    return out * np.float32(K['pk_gain'] * 60.0)


def stars7(C, Sm, K, rng, F, Sb, N):
    """The young light. Under some 20 Myr: points in their clusters. Older (to 300 Myr) most of it has run together, as no
    telescope parts it: a smooth blue-white stream, marched through the dust, so the dust cuts it; the rest points. The haze
    of 0.3 to 1 billion years: a smooth map too, its few brightest as points. (All as points it was salt.)"""
    sd = K['seed'] * 1000; ci = Sm['ci']; age = C['age'][ci].astype(np.float32); f32 = np.float32
    L = ((np.maximum(age, K['age_flat']) / K['age_flat']) ** -K['age_pow'] * sm((K['rim_out'] - np.hypot(Sm['x'], Sm['y'])) / K['rim_fade'])).astype(f32)
    L *= K['star_lum'] * 4.6e6 / L.sum(dtype=np.float64); s = (K['stream'] * sm((age - 10.0) / 30.0)).astype(f32)
    m = glx.splat2d(N, Sm['x'], Sm['y'], L * s); a = ndi.gaussian_filter(m, 0.045 * N / (2 * EXT)) * 0.6 + ndi.gaussian_filter(m, 0.12 * N / (2 * EXT)) * 0.4
    _F['stream'] = (a * (1.8e-5 / (2 * EXT / N) ** 2)).astype(f32); L *= 1 - s
    w = L.astype(np.float64) ** 0.7; cnt = rng.multinomial(int(K['npts']), w / w.sum()); mi = np.repeat(np.arange(ci.size, dtype=np.int32), cnt); a = age[mi]; n = mi.size; tot = L.sum(dtype=np.float64)
    lum = L[mi] / np.maximum(cnt[mi], 1) * ((1 - rng.random(n, dtype=f32) * (1 - 3000.0 ** -1.35)) ** (-1 / 1.35)) / 3.3; lum *= tot / lum.sum(dtype=np.float64)
    sr = 0.006 + np.minimum(0.0012 * a, 0.035); sx = Sm['x'][mi] + sr * rng.standard_normal(n, dtype=f32); sy = Sm['y'][mi] + sr * rng.standard_normal(n, dtype=f32)
    sz = C['z'][ci][mi] * np.exp(-a / 120.0) + (0.012 + 0.0006 * a) * rng.standard_normal(n, dtype=f32)
    t = np.clip(np.log10(a + 1.0) / 2.4, 0, 1)[:, None]; col = ((1 - t) * np.array(K['young_col'], f32) + t * np.array([0.90, 0.94, 1.0], f32)).astype(f32); col[rng.random(n) < 0.02] = np.array([1.0, 0.6, 0.35], f32)
    # the haze
    mot = np.exp(K['haze_mottle'] * (0.7 * glx.grf(N, 1.6, sd + 301) + 0.6 * glx.grf(N, 0.5, sd + 302) + 0.4 * glx.grf(N, 0.15, sd + 303)))
    p = np.exp(-F['Rw'] / (K['haze_hR'] * F['hR'])) * sm((23.0 - F['Rw']) / 14.0) * (1 + K['haze_arm'] * np.minimum(Sb, 1.4)) * mot; share = K['hz_points']
    _F['haze'] = (p * (K['gen_lum'] * (1 - share) * 4.6e6 * 1.8e-5 / (p.sum(dtype=np.float64) * (2 * EXT / N) ** 2))).astype(f32)
    n2 = int(K['gen_pts'] * 0.5); q = p.ravel().astype(np.float64); q /= q.sum(); idx = rng.choice(q.size, n2, p=q); cell = 2 * EXT / N
    gx = F['X'].ravel()[idx] + (rng.random(n2) - 0.5) * cell; gy = F['Y'].ravel()[idx] + (rng.random(n2) - 0.5) * cell
    gl = (1 - rng.random(n2, dtype=f32) * (1 - 3000.0 ** -K['gen_slope'])) ** (-1 / K['gen_slope']); gl *= K['gen_lum'] * share * 4.6e6 / gl.sum(dtype=np.float64)
    tw = sm((np.hypot(gx, gy) - K['warm_r0']) / (K['warm_r1'] - K['warm_r0']))[:, None]; gc = (1 - tw) * np.array(K['gen_warm']) + tw * np.array(K['gen_col'])
    cat = lambda *v: np.concatenate(v).astype(f32)
    return dict(x=cat(sx, gx), y=cat(sy, gy), z=cat(sz, 0.09 * rng.standard_normal(n2)), lum=cat(lum, gl), col=cat(col, gc))


def grain7(G, K, h=36.0, box=None):
    """The star grain: the single brightest stars and small clusters that a telescope parts as points. As many as photographs
    have (M101, M83 at the whole view's scale: some 18 a thousand pixels stand out), their number falling as one over their
    brightness; so a nearer view (h, kpc high) must go down to fainter ones, by the square of its nearness, and then shows as
    many again, few bright and many faint, as Hubble's M83 does at every scale. Laid only within the box (kpc) looked at.
    Most drift from the young clusters, some belong to the old disc."""
    rng = np.random.default_rng(K['seed'] * 1000 + 777); C = G['C']; f = np.float32; near = min(1.0, h / 36.0); L0 = 1.2 * near ** (2 + K['near_deep']); pw = K['grain_law']; top = K['grain_top']          # close in, most stars are faint grain, few stand out
    n = K['grain'] * min(1.0, h / 36.0) ** 0.15 * (6.5 / L0) ** pw
    # stars stand gathered: photographs' points scatter twice to thrice as much from place to place as ours strewn by age and mass alone
    M = 1024; gath = np.exp(K['grain_clump'] * (0.75 * glx.grf(M, 0.35, K['seed'] * 1000 + 778) + 0.75 * glx.grf(M, 1.1, K['seed'] * 1000 + 779)))
    if K['grain_arm'] > 0:                    # and they stand where the young light is, few between the arms
        t = G['light']['stream']; t = ndi.gaussian_filter(t, 0.15 / (2 * EXT) * t.shape[0]); t = t[(np.arange(M) + 0.5).astype(int) * t.shape[0] // M][:, (np.arange(M) + 0.5).astype(int) * t.shape[1] // M]; g = (np.arange(M) + 0.5) / M * 2 * EXT - EXT; b = (np.hypot(g[None], g[:, None]) / 0.25).astype(int); r = ndi.gaussian_filter1d(np.bincount(b.ravel(), t.ravel()) / np.maximum(np.bincount(b.ravel()), 1), 3)
        gath = gath * np.clip(t / np.maximum(r[b], 1e-9), 0.03, 5.0) ** K['grain_arm']
    at = lambda x, y: gath[np.clip(((y + EXT) / (2 * EXT) * M).astype(int), 0, M - 1), np.clip(((x + EXT) / (2 * EXT) * M).astype(int), 0, M - 1)]
    w = C['mass'].astype(np.float64) ** K['grain_pow'] * np.exp(-C['age'] / K['grain_age']) * burst(K, C['x'], C['y']) ** K['burst_grain'] * at(C['x'], C['y']); W = w.sum(); hz = G['light']['haze'][::4, ::4]; m = hz.shape[0]; q = (hz * gath[np.arange(m) * M // m][:, np.arange(m) * M // m]).ravel().astype(np.float64); Q = q.sum(); cell = 2 * EXT / m; I = np.arange(w.size); J = np.arange(q.size)
    if box is not None:
        cx, cy, b = box[0], box[1], box[2] + 0.3; I = np.nonzero((np.abs(C['x'] - cx) < b) & (np.abs(C['y'] - cy) < b))[0]; g = (np.arange(m) + 0.5) * cell - EXT; J = np.nonzero(((np.abs(g - cy) < b)[:, None] & (np.abs(g - cx) < b)[None]).ravel())[0]
    n1 = int(n * (1 - K['grain_old']) * w[I].sum() / W); n2 = int(n * K['grain_old'] * q[J].sum() / Q); i = I[rng.choice(I.size, n1, p=w[I] / w[I].sum())]; a = C['age'][i]
    d = 0.015 + K['grain_far'] * a; x = C['x'][i] + d * rng.standard_normal(n1); y = C['y'][i] + d * rng.standard_normal(n1); z = 0.5 * C['z'][i] + 0.03 * rng.standard_normal(n1)
    j = J[rng.choice(J.size, n2, p=q[J] / q[J].sum())]; x2 = ((j % m) + rng.random(n2)) * cell - EXT; y2 = ((j // m) + rng.random(n2)) * cell - EXT
    lum = L0 * (1 - rng.random(n1 + n2) * (1 - (L0 / top) ** pw)) ** (-1 / pw); lum = lum * np.exp(-lum / top) * near ** K['near_dim']
    c1 = np.array([0.66, 0.84, 1.0]) * np.exp(0.10 * rng.standard_normal((n1, 1)) * np.array([1.0, 0.2, -0.8])); c1[rng.random(n1) < 0.13] = (1.0, 0.62, 0.42); c2 = np.array([1.0, 0.92, 0.80]) * np.exp(0.12 * rng.standard_normal((n2, 1)) * np.array([0.4, -0.2, -1.0]))
    return dict(x=np.r_[x, x2].astype(f), y=np.r_[y, y2].astype(f), z=np.r_[z, 0.08 * rng.standard_normal(n2)].astype(f), lum=lum.astype(f), col=np.concatenate([c1, c2]).astype(f))


def middle7(G, K, old, ax):
    """The bar's own old light laid anew, with no edge anywhere: a soft spindle that thins out toward its tips, a round warm
    glow about the heart, shallow bays on both sides. (make4's bar and bays together read as a pale slab with blunt ends.)"""
    d = G['d']; hb = d['bar_len'] / K['bar_reach']; t = math.radians(d['bar_angle']); X, Y = np.meshgrid(ax, ax); R = np.hypot(X, Y); xb = np.abs(math.cos(t) * X + math.sin(t) * Y); yb = np.abs(-math.sin(t) * X + math.cos(t) * Y)
    a2 = K['bar2_a'] * hb; bays = lambda k, w, r, p: 1 - k * np.exp(-(R / (r * hb)) ** p) * (1 - np.exp(-(yb / (w * hb)) ** 2))
    disc = np.maximum(old / K['old_gain'] / bays(K['bay'], K['bay_w'], 0.95, 4) - K['bar2'] * np.exp(-(((xb / a2) ** 2 + (yb / (K['bar2_q'] * a2)) ** 2) ** K['bar2_p'])), 0)
    s = ((xb / (K['mid_a'] * hb)) ** 2 + (yb / (K['mid_b'] * hb)) ** 2) ** 0.5; g = (xb ** 2 / 1.5 + yb ** 2) ** 0.5
    return ((disc * bays(K['mid_bay'], K['mid_bay_w'], 1.0, 2.5) + K['mid_bar'] * np.exp(-s ** K['mid_p']) + K['mid_glow'] * np.exp(-g / K['mid_glow_r'])) * K['old_gain']).astype(np.float32)


def relight(G, K):
    """The smooth lights by rings."""
    L = G['light']; m = (np.interp(L['Rw'], K['lit_r'], K['lit_m']) * sm((22.0 - L['Rw']) / 10.0)).astype(np.float32)
    n = m.shape[0]; ax = (np.arange(n, dtype=np.float32) + 0.5) / n * 2 * EXT - EXT; m = m * sm((19.8 - np.hypot(*np.meshgrid(ax, ax))) / 4.0).astype(np.float32)          # gone before the map ends: no round edge
    o = middle7(G, K, L['old'], ax) * m
    if K['rim_round'] > 0:                    # old stars lie in a smooth round disc: the gas's wavy rim bit a notch out of their light
        R = np.hypot(*np.meshgrid(ax, ax)); b = np.minimum((R * 20).astype(np.int32), 599); p = np.bincount(b.ravel(), o.ravel(), 600) / np.maximum(np.bincount(b.ravel(), minlength=600), 1)
        k = K['rim_round'] * sm((R - 9.0) / 5.0); o = o * (1 - k) + k * np.interp(R, (np.arange(600) + 0.5) / 20, ndi.gaussian_filter1d(p, 6))
    if K['rim_rag'] > 0:                      # and yet no galaxy ends in an even circle: it reaches further on one side (small patches read as smoke, wound ones as grooves)
        X, Y = np.meshgrid(ax, ax); R = np.hypot(X, Y) + 1e-3; th = np.arctan2(Y, X); sd = K['seed'] * 1000;
        f = 0.8 * np.cos(th - 2 * math.pi * np.random.default_rng(sd + 71).random()) + 0.6 * glx.grf(n, 14.0, sd + 72) + 0.2 * glx.grf(n, 5.0, sd + 73)
        f = np.exp(K['rim_rag'] * sm((R - 8.5) / 5.0) * f); b = np.minimum((R * 10).astype(np.int32), 299); q = np.bincount(b.ravel(), f.ravel(), 300) / np.maximum(np.bincount(b.ravel(), minlength=300), 1); f = (f / np.interp(R, (np.arange(300) + 0.5) / 10, ndi.gaussian_filter1d(q, 4))).astype(np.float32); o = o * f; m = m * np.minimum(f, 1)          # the young haze only ever less: more of it lay over the stars as a blue fog
    G['old2d'] = o.astype(np.float32); G['haze'] = L['haze'] * m * np.float32(K['haze_k'])


def stream7(G, K):
    """The light of the young stars of 10 to 300 Myr, run together: star clouds of every size. It follows how thickly the
    clusters lie, not the few heaviest (each of those was a soft round blob of one size), and spreads as they age."""
    C = G['C']; t = G['light']['stream']; N = t.shape[0]; a = C['age']; out = np.zeros((N, N), np.float32); w = C['mass'] ** K['stream_pow'] * sm((a - 8.0) / 25.0) * np.maximum(a, 10.0) ** -K['age_pow'] * sm((K['rim_out'] - np.hypot(C['x'], C['y'])) / K['rim_fade'])
    for lo, hi, s in ((0, 25, 0.03), (25, 70, 0.055), (70, 1e9, 0.11)):
        k = (a >= lo) & (a < hi); out += ndi.gaussian_filter(glx.splat2d(N, C['x'][k], C['y'][k], w[k].astype(np.float32)), s * K['stream_soft'] * N / (2 * EXT))
    return (out * (t.sum(dtype=np.float64) / out.sum(dtype=np.float64)) * K['stream_k']).astype(np.float32)


def hold(G, K, own, stream):
    """Where young light piles up beyond what a crowded stretch of an arm gives, less of it: star clouds stay clouds of stars, not
    white patches (young stars blow the gas away, so no place can go on for ever). A map of the whole, 1 or less."""
    N = stream.shape[0]; T = glx.splat2d(N, own['x'], own['y'], own['lum'].astype(np.float32)) * np.float32(K['own_k']) + stream; T = ndi.gaussian_filter(T, K['hold_L'] * N / (2 * EXT)); q = 8; g = (np.arange(0, N, q) + 0.5) / N * 2 * EXT - EXT; R = np.hypot(g[None], g[:, None])
    T0 = K['hold_light'] * np.percentile(T[::q, ::q][(R > 5) & (R < 12)], 95); return (1 + (T / T0) ** 2) ** -0.5


def restar(G, K, h=36.0, box=None):
    """The stars' light shared anew: the clusters' own points, the smooth stream, and the grain."""
    L = G['light']; own = L.setdefault('stars', G['stars']); L.setdefault('stream', G['stream']); s = dict(own)
    if box is not None: b = box[2] + 0.5; k = (np.abs(own['x'] - box[0]) < b) & (np.abs(own['y'] - box[1]) < b); s = {n: v[k] for n, v in own.items()}
    s['lum'] = s['lum'] * np.float32(K['own_k'] * min(1.0, h / 36.0) ** K['own_near'])          # near, these heavy clusters come apart into their stars
    if K['grain'] > 0: g = grain7(G, K, h, box); s = {k: np.concatenate([s[k], g[k]]) for k in s}
    G['stars'] = s; G['stream'] = stream7(G, K) if K['stream_pow'] > 0 else L['stream']
    if K['hold_light'] > 0:
        f = hold(G, K, own, G['stream']); N = f.shape[0]; G['stream'] = (G['stream'] * f).astype(np.float32); i = np.clip(((s['x'] + EXT) / (2 * EXT) * N).astype(int), 0, N - 1); j = np.clip(((s['y'] + EXT) / (2 * EXT) * N).astype(int), 0, N - 1); s['lum'] = (s['lum'] * f[j, i]).astype(np.float32)


def patch():
    make5.composition = composition7; make5.dust5 = dust7; make6.birth_field = birth7; make5.hii5 = pink7; make6.stars6 = stars7; make6.clusters6 = clusters7


def build(K, log=print):
    patch(); G = make6.build({**F7, 'layout': 'b', **K}, log); G['own'] = dict(K); G['stream'] = _F['stream']; G['light'] = dict(old=G['old2d'], haze=_F['haze'], Rw=_F['F']['Rw'].astype(np.float32), Rr=_F['F']['Rr'].astype(np.float32)); relight(G, G['K']); restar(G, G['K']); G['haze_col'] = tuple(np.array(G['K'][k], np.float32) for k in ('gen_warm', 'gen_col')); return G


def local(G, cx, cy, half, N=2048, log=print):
    """A closer view: the same flows, finer parcels, smaller flows added."""
    patch(); G2 = dict(G); G2['dust'], sig = dust7(G2, (cx, cy, half), N, log); G2['dbox'] = G2['hbox'] = (cx, cy, half)
    G2['hii'] = pink7(G2, sig, (cx, cy, half), N); return G2


if __name__ == '__main__':
    K = {}
    for a in sys.argv[2:]:
        k, v = a.split('=', 1); K[k] = eval(v)
    t = time.time(); G = build(K, log=lambda *a: print(*a, flush=True))
    pickle.dump(G, open(OUT + 'G3_%s.pkl' % sys.argv[1], 'wb'), protocol=4); print(sys.argv[1], 'made in %.0f s' % (time.time() - t), flush=True)
