# Round 6: make6 with the dust made by flow (flow7.py) in place of the cloud field.
#   python3 make7.py <name> [layout='b'] [key=value ...]   -> G3_<name>.pkl in GLX_OUT
import sys, os, time, math, pickle, numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
import make5, make6, flow7
from make5 import glx, found, found4, make3, make4, sm, EXT, OUT

F7 = dict(
    # the flows: the largest (kpc), sizes' ratio, the squeeze of the 100 pc size, more for larger (+) or smaller (-), the most
    fl_max=0.9, fl_ratio=1.7, fl_cells=2.5, fl_amp=0.52, fl_slope=-0.3, fl_most=0.75, fl_wand=0.55, fl_z=1.0, fl_marg=0.7,
    fl_life=22.0, fl_life_pow=0.5, fl_strain=0.8,
    # the arms' own flow to the lane: how much of the way (gas coming in; gas behind), from how far (kpc)
    lane_c=(0.9, 0.55), lane_w=(0.32, 0.3), lane_at=0.2,
    # the gas before any flow: the arms' swell only
    lane_in=0.3, lane_share=0.0, floor=0.35, act_arm=0.35, act_wand=0.25)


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
        w = w * np.clip(1.0 + 0.35 * found.noise1(m, 1.5 / 0.02, rg) - 0.2, 0, 1) * min(1.0, 0.55 + 0.45 * K['weights'][i])          # the lane breaks and mends along its way
        dist, idx = cKDTree(q).query(P, distance_upper_bound=2.0); ok = np.isfinite(dist); I = np.nonzero(ok)[0]; idx = idx[I]
        sg = K['sigma'][i]; t = ((P[I] - q[idx]) * n[idx]).sum(1) + K['lane_off'] * sg
        c = np.where(t < 0, K['lane_c'][0], K['lane_c'][1]) * w[idx]; wd = np.where(t < 0, K['lane_w'][0], K['lane_w'][1]) * (0.6 + 0.5 * sg)
        a = -t * c * np.exp(-np.abs(t) / wd); DX[I] += (a * n[idx, 0]).astype(np.float32); DY[I] += (a * n[idx, 1]).astype(np.float32)
    return DX.reshape(N, N), DY.reshape(N, N)


def ground(K):
    """Everything the flow needs, before any parcel is carried."""
    cast = make6.CAST_B if K.get('layout', 'b') == 'b' else make6.CAST_A
    K = {**make3.DEF, **make4.DEF4, **{k: v for k, v in found4.MW.items() if k != 'hist'}, **make4.LIGHT4, **make5.F5, 'mem_per': 1.0, **make6.F6, **cast, **F7, 'layout': 'b', **K}
    N = K['N']; seed = K['seed']; sd = seed * 1000
    lay = make6.layout_b(K, seed) if K['layout'] == 'b' else make6.layout_a(K); found.mw_strands = lambda: lay
    F = make5.composition(K, N, seed); make6.middle(K, F, N, seed)
    G = dict(K=K, N=N, sig0=F['sig'], Rr=F['Rr'].astype(np.float32))
    G['z0'] = (K['z0'] * (glx.grf(N, 1.0, sd + 61) + 0.5 * glx.grf(N, 0.4, sd + 62))).astype(np.float32)
    G['hz'] = (K['zrms'] * np.exp(K['h_var'] * glx.grf(N, 1.5, sd + 63))).astype(np.float32)
    G['DX'], G['DY'] = laneflow(K, N, seed, F)
    # how strong the flows are: more by the arms and in the inner disc, less toward the rim, wandering
    G['act'] = np.clip((0.8 + K['act_arm'] * np.minimum(F['Sg'], 1.0) + K['act_wand'] * glx.grf(N, 2.0, sd + 64)) * (1 - 0.35 * sm((F['R'] - 8) / 8)), 0.2, 1.4).astype(np.float32)
    return K, F, G
