# Round 6: the dust made by FLOW. Gas is laid smooth (the arms' swell only); every parcel is carried a short way by
# random flows of every size and by the arms' own flow to their lanes; where flows meet the gas piles up in lines.
# The sizes are carried ONE AFTER ANOTHER, the smallest first (lead_flow.py added them up in one step): each flow alone
# hardly ever makes lines cross, and the small net is then gathered into the strands of the larger one, so there are
# fine threads and thick strands with no veils. It can be asked at any place and any fineness: a closer view lays finer
# parcels and adds smaller flows BEFORE the others, which stay the same. Parcels keep their height; the flows change
# slowly with height, so walls stand up through the layer and lean.
import math, numpy as np, numba as nb
import make5
from make5 import hsh, sm, SPIN, V0, RC


@nb.njit(inline='always')
def gc(h, k): return (((h >> (10 * k)) & 1023) - 511.5)


@nb.njit(fastmath=True)
def pnd(x, y, z, s):
    """Gradient noise and its slope."""
    xf = math.floor(x); yf = math.floor(y); zf = math.floor(z); i = int(xf); j = int(yf); k = int(zf); fx = x - xf; fy = y - yf; fz = z - zf
    ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10); uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10); uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10)
    dx_ = 30 * fx * fx * (fx - 1) ** 2; dy_ = 30 * fy * fy * (fy - 1) ** 2; dz_ = 30 * fz * fz * (fz - 1) ** 2
    v = 0.0; gx = 0.0; gy = 0.0; gz = 0.0
    for a in range(2):
        wx = ux if a else 1 - ux; ex = dx_ if a else -dx_
        for b in range(2):
            wy = uy if b else 1 - uy; ey = dy_ if b else -dy_
            for c in range(2):
                wz = uz if c else 1 - uz; ez = dz_ if c else -dz_
                h = hsh(i + a, j + b, k + c, s); p = gc(h, 0); q = gc(h, 1); r = gc(h, 2)
                d = p * (fx - a) + q * (fy - b) + r * (fz - c)
                v += wx * wy * wz * d
                gx += wx * wy * wz * p + ex * wy * wz * d; gy += wx * wy * wz * q + wx * ey * wz * d; gz += wx * wy * wz * r + wx * wy * ez * d
    return v * make5.PNORM, gx * make5.PNORM, gy * make5.PNORM, gz * make5.PNORM


@nb.njit(inline='always')
def bl(a, x, y, ext):
    N = a.shape[0]; u = (x + ext) / (2 * ext) * N - 0.5; v = (y + ext) / (2 * ext) * N - 0.5
    if u < 0: u = 0.0
    if v < 0: v = 0.0
    if u > N - 1.001: u = N - 1.001
    if v > N - 1.001: v = N - 1.001
    i = int(u); j = int(v); fu = u - i; fv = v - j
    return (a[j, i] * (1 - fu) + a[j, i + 1] * fu) * (1 - fv) + (a[j + 1, i] * (1 - fu) + a[j + 1, i + 1] * fu) * fv


@nb.njit(parallel=True, fastmath=True)
def carry(out, x0, y0, d, marg, sub, zc, dz, Ls, amps, lane_o, rots, offs, tabs, stab, dr, zsc, wand, seed, sig0, z0m, hzm, act, DX, DY, ext):
    """Lays the parcels of every slice, carries them, and gathers them: out[slice, y, x] in solar masses a cubic unit."""
    NZ, N, _ = out.shape; no = Ls.size; M = int((N + 2 * marg)); nt = tabs.shape[1]
    for l in nb.prange(NZ):
        z = zc[l]; sb = sub if abs(z) < 0.1 else max(1, sub - 1); ns = M * sb; q = d / sb; inv = 1.0 / (sb * sb); o_ = out[l]
        for jj in range(ns):
            for ii in range(ns):
                h = hsh(ii, jj, l, seed + 77)
                x = x0 - marg * d + (ii + ((h & 1023) / 1023.0)) * q; y = y0 - marg * d + (jj + (((h >> 10) & 1023) / 1023.0)) * q
                if x * x + y * y > 380.0: continue
                zj = z + ((((h >> 20) & 1023) / 1023.0) - 0.5) * dz       # anywhere within the slice: no comb of lines, one for each slice
                hh = bl(hzm, x, y, ext); e = (z - bl(z0m, x, y, ext)) / hh; e = 0.5 * e * e
                if e > 7: continue
                w = bl(sig0, x, y, ext) * math.exp(-e) / (hh * 2.5066) * inv
                if w < 1e-4: continue
                st = bl(act, x, y, ext)
                for o in range(no):
                    if o == lane_o:
                        ax = bl(DX, x, y, ext); ay = bl(DY, x, y, ext); x += ax; y += ay
                    L = Ls[o]; r = math.sqrt(x * x + y * y) + 1e-6; t = r / dr; it = min(int(t), nt - 2); ft = t - it
                    ph = tabs[o, it] * (1 - ft) + tabs[o, it + 1] * ft; s = stab[o, it]
                    c = math.cos(ph); sn = math.sin(ph); xs = c * x + sn * y; ys = -sn * x + c * y; pz = zj * zsc[o]
                    iL = 1.0 / L; R = rots[o]
                    a = (R[0, 0] * xs + R[0, 1] * ys) * iL + R[0, 2] * pz + offs[o, 0]
                    b = (R[1, 0] * xs + R[1, 1] * ys) * iL + R[1, 2] * pz + offs[o, 1]
                    g = (R[2, 0] * xs + R[2, 1] * ys) * iL + R[2, 2] * pz + offs[o, 2]
                    v, ga, gb, gg = pnd(a, b, g, seed + o)
                    # this size's strength wanders by its own slow field: here a net of large cells, there of small ones
                    lw = max(5.0 * L, 0.35); m, _a, _b, _c = pnd(xs / lw + offs[o, 1], ys / lw + offs[o, 2], 0.5 + offs[o, 0], seed + 500 + o)
                    m = st * max(0.0, 1 + wand * m)
                    gx = R[0, 0] * ga + R[1, 0] * gb + R[2, 0] * gg; gy = R[0, 1] * ga + R[1, 1] * gb + R[2, 1] * gg      # the slope in the turned-back place
                    tx = (gx * ys - gy * xs) * s / (r * r)                    # the shear's share, along the radius
                    ex = c * gx - sn * gy; ey = sn * gx + c * gy
                    k = amps[o] * L * m / (1 + s * s)
                    x2 = x + k * (ex + tx * x); y += k * (ey + tx * y); x = x2
                if lane_o >= no:
                    ax = bl(DX, x, y, ext); ay = bl(DY, x, y, ext); x += ax; y += ay
                u = (x - x0) / d - 0.5; v = (y - y0) / d - 0.5
                if u < 0 or v < 0 or u >= N - 1 or v >= N - 1: continue
                i = int(u); j = int(v); fu = u - i; fv = v - j
                o_[j, i] += w * (1 - fu) * (1 - fv); o_[j, i + 1] += w * fu * (1 - fv); o_[j + 1, i] += w * (1 - fu) * fv; o_[j + 1, i + 1] += w * fu * fv


_LAP = None
def lap():
    """The spread of the slope's slope of the noise: so that a strength of 1 means 'squeezed by one'."""
    global _LAP
    if _LAP is None:
        r = np.random.default_rng(0).random((4000, 3)) * 500; e = 1e-3
        a = [sum((pnd(*(p + e * np.eye(3)[k]), 5)[1 + k] - pnd(*(p - e * np.eye(3)[k]), 5)[1 + k]) / (2 * e) for k in range(2)) for p in r]
        _LAP = float(np.std(a))
    return _LAP


def flows(K, cell, seed):
    """The sizes, smallest first; the same size is always the same flow."""
    Ls = []; L = K['fl_max']
    while L >= K['fl_cells'] * cell: Ls.append(L); L /= K['fl_ratio']
    n = len(Ls); order = np.arange(n)[::-1]; Ls = np.array(Ls)
    amps = K['fl_amp'] * (Ls / 0.1) ** K['fl_slope']; amps = np.minimum(amps, K['fl_most']) / lap()
    rots = np.zeros((n, 3, 3)); offs = np.zeros((n, 3))
    for o in range(n):
        rng = np.random.default_rng(seed * 7919 + 31 * o + 40005); q, _ = np.linalg.qr(rng.standard_normal((3, 3))); rots[o] = q; offs[o] = rng.random(3) * 1000
    dr = 0.02; r = (np.arange(1600) + 0.5) * dr; tabs = np.zeros((n, r.size)); stab = np.zeros((n, r.size))
    for o in range(n):
        life = K['fl_life'] * (Ls[o] / 0.1) ** K['fl_life_pow']
        stab[o] = -SPIN * np.minimum(life * V0 * r * r / (r * r + RC * RC) ** 1.5, K['fl_strain']); tabs[o] = np.cumsum(stab[o] / r * dr)
    zsc = K['fl_z'] / np.maximum(Ls, 0.12)
    lane_o = int((Ls[order] < K['lane_at']).sum())
    # each size keeps its own number, so that a finer view changes nothing of the sizes it shares
    return [a[order] for a in (Ls, amps, rots, offs, tabs, stab, zsc)] + [dr, lane_o]


def dust(K, G, box, N, sub=2):
    """The gas of a square part, carried: (24 slices, N, N), solar masses a square parsec a kpc of height."""
    import glx3 as glx
    cx, cy, half = box; NZ = K['nz']; zc = (np.arange(NZ) + 0.5) / NZ * 2 * glx.ZH - glx.ZH; d = 2 * half / N
    Ls, amps, rots, offs, tabs, stab, zsc, dr, lane_o = flows(K, d, K['seed'])
    out = np.zeros((NZ, N, N), np.float32); marg = 0 if half >= 20 else int(K['fl_marg'] / d)
    f = np.float32
    carry(out, cx - half, cy - half, d, marg, sub, zc, 2 * glx.ZH / NZ, Ls, amps, lane_o, rots, offs, tabs, stab, dr, zsc, K['fl_wand'], K['seed'],
          G['sig0'].astype(f), G['z0'].astype(f), G['hz'].astype(f), G['act'].astype(f), G['DX'].astype(f), G['DY'].astype(f), 20.0)
    return out, Ls[::-1]
