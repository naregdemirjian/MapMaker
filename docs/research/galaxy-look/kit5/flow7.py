# Round 6: the dust made by FLOW. Gas is laid smooth (the arms' swell only); every parcel (some hundred million) is carried
# a short way by random flows of every size and by the arms' own flow to their lanes; where flows meet, gas piles up in lines.
#  - The sizes are carried ONE AFTER ANOTHER, the largest first (lead_flow.py added them up in one step): each flow alone
#    hardly ever makes lines cross, so there are no veils. Gas has pressure: a large flow gathers it into a strand with a
#    width, not a hair (fl_width), and the smaller flows net the strand into threads. (fl_small_first=1 turns the order
#    round: crisp nets close in, but combed hairs from far off: LOG.md section 11.)
#  - A flow lives as long as it is large (fl_life, fl_life_pow): the disc's turning draws the large ones out into long trailing
#    strands, as in M51 and M83, and has no time to comb the small ones one way. Not within the bar, where no such turning is.
#  - Two kinds of gas (dust): the cold, which every flow gathers; and a half that is diffuse, which only the larger flows
#    move, further and with more width (WARM): broad smoky strands with the threads in them.
#  - The arms' flow is applied once more after the small ones (lane2): long lanes with the net running through them.
#  - It can be asked at any place and any fineness: a closer view lays finer parcels and adds smaller flows AFTER the
#    others, which stay the same. Parcels keep their height; the flows change slowly with height, so walls stand up
#    through the layer and lean.
#  - column(): where the gas lay when the stars of an age were born: the same large flows, the short-lived ones drawn afresh.
import math, numpy as np, numba as nb
from scipy import ndimage as ndi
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


@nb.njit(parallel=True, fastmath=True, cache=True)
def carry(out, x0, y0, d, marg, sub, zc, dz, Ls, amps, lane_o, rots, offs, tabs, stab, dr, zsc, wand, swirl, wid, BX, BY, seed, sig0, z0m, hzm, act, DX, DY, ext, soft, clump, clL, lane2, lane2_o):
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
                for o in range(no + 1):
                    if o == lane2_o and lane2 > 0:      # the lanes gather their gas once more, before the smallest flows net them: long dark lines with threads in them
                        # but not everywhere alike: here a crisp lane, there a feathered one (gathered whole it was one pen line)
                        q1 = pnd(x / 1.3 + 13.7, y / 1.3 + 4.9, 0.5, seed + 905); lw = lane2 * min(max(0.55 + 0.7 * q1[0], 0.1), 1.0)
                        ax = lw * bl(DX, x, y, ext); ay = lw * bl(DY, x, y, ext); x += ax; y += ay
                    if o == no: break
                    if o == lane_o:
                        ax = bl(DX, x, y, ext); ay = bl(DY, x, y, ext); x += ax; y += ay
                    # where the nets are looked up is bent by a slow field: they never lie combed one way. The field is asked where the
                    # parcel IS, not where it came from: parcels at one place must be carried alike, or every thread is smeared and combed
                    bx = bl(BX, x, y, ext); by = bl(BY, x, y, ext)
                    L = Ls[o]; r = math.sqrt(x * x + y * y) + 1e-6; t = r / dr; it = min(int(t), nt - 2); ft = t - it
                    ph = tabs[o, it] * (1 - ft) + tabs[o, it + 1] * ft; s = stab[o, it]
                    c = math.cos(ph); sn = math.sin(ph); xs = c * (x + bx) + sn * (y + by); ys = -sn * (x + bx) + c * (y + by); pz = zj * zsc[o]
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
                    k = (amps[o, it] * (1 - ft) + amps[o, it + 1] * ft) * L * m / (1 + s * s)
                    dx_ = ex + tx * x; dy_ = ey + tx * y; w3 = swirl if (o & 1) else -swirl; x += k * (dx_ - w3 * dy_); y += k * (dy_ + w3 * dx_)
                    if wid > 0:
                        h2 = hsh(ii + 7919 * o, jj, l, seed + 78); x += wid * L * (((h2 & 1023) + ((h2 >> 10) & 1023)) / 1023.0 - 1.0) * 2.0; h2 = hsh(jj, ii + 7919 * o, l, seed + 79); y += wid * L * (((h2 & 1023) + ((h2 >> 10) & 1023)) / 1023.0 - 1.0) * 2.0
                if lane_o >= no:
                    ax = bl(DX, x, y, ext); ay = bl(DY, x, y, ext); x += ax; y += ay
                if soft > 0:
                    # gas leaves a line on the side it is carried to by the turning: that side is soft, the other sharp. Every
                    # neighbourhood of parcels shares the way out evenly among them, so the softness adds no grain
                    f = ((ii & 1) + 2 * (jj & 1) + 4 * (l & 1) + ((h >> 5) & 1023) / 1024.0) / 8.0
                    v, _a, _b, _c = pnd(x / 0.45 + 17.3, y / 0.45 + 5.1, 0.5, seed + 900)
                    w2 = soft * math.exp(0.8 * v) * -math.log(1.0 - 0.98 * f); r = math.sqrt(x * x + y * y) + 1e-6
                    ax = (0.6 * x + 0.8 * SPIN * -y) / r * w2; ay = (0.6 * y + 0.8 * SPIN * x) / r * w2; x += ax; y += ay
                u = (x - x0) / d - 0.5; v = (y - y0) / d - 0.5
                if u < 0 or v < 0 or u >= N - 1 or v >= N - 1: continue
                if clump > 0:                  # clouds: the lines are uneven along their way, as beads on a string
                    c1 = pnd(x / clL + 5.7, y / clL + 2.3, zj / clL, seed + 920)[0]; c2 = pnd(x / (0.45 * clL) + 1.9, y / (0.45 * clL) + 7.1, zj / (0.45 * clL), seed + 921)[0]
                    c1 = clump * (0.8 * c1 + 0.6 * c2); w *= math.exp(c1 - 0.5 * clump * clump)
                i = int(u); j = int(v); fu = u - i; fv = v - j
                o_[j, i] += w * (1 - fu) * (1 - fv); o_[j, i + 1] += w * fu * (1 - fv); o_[j + 1, i] += w * (1 - fu) * fv; o_[j + 1, i + 1] += w * fu * fv


@nb.njit(parallel=True, fastmath=True, cache=True)
def sheet(X, Y, L, seed):
    """One sheet of the noise, of size L, spread 1."""
    o = np.empty(X.shape, np.float32)
    for j in nb.prange(X.shape[0]):
        for i in range(X.shape[1]): o[j, i] = pnd(X[j, i] / L + 3.3, Y[j, i] / L + 6.1, 0.5, seed)[0]
    return o


def bends(K, n=1024):
    """The slow field that bends where the nets are looked up (kpc)."""
    g = ((np.arange(n) + 0.5) / n * 40.0 - 20.0); X, Y = np.meshgrid(g, g); return [np.float32(K['fl_bend']) * sheet(X + a, Y + b, 1.7, K['seed'] + s) for a, b, s in ((0.0, 0.0, 910), (8.8, -13.3, 911))]


_LAP = None
def lap():
    """The spread of the slope's slope of the noise: so that a strength of 1 means 'squeezed by one'."""
    global _LAP
    if _LAP is None:
        r = np.random.default_rng(0).random((4000, 3)) * 500; e = 1e-3
        a = [sum((pnd(*(p + e * np.eye(3)[k]), 5)[1 + k] - pnd(*(p - e * np.eye(3)[k]), 5)[1 + k]) / (2 * e) for k in range(2)) for p in r]
        _LAP = float(np.std(a))
    return _LAP


def flows(K, cell, seed, age=0.0, group=0, least=0.0):
    """The sizes, largest first; the same size is always the same flow. Asked for gas of an age (Myr), every flow
    whose life is shorter than that is drawn afresh."""
    Ls = []; L = K['fl_max']
    while L >= max(K['fl_cells'] * cell, least): Ls.append(L); L /= K['fl_ratio']
    n = len(Ls); order = np.arange(n)[::-1] if K['fl_small_first'] else np.arange(n); Ls = np.array(Ls)
    amps = K['fl_amp'] * (Ls / 0.1) ** K['fl_slope']; amps = np.minimum(amps, K['fl_most']) / lap()
    rots = np.zeros((n, 3, 3)); offs = np.zeros((n, 3))
    for o in range(n):
        old = K['fl_life'] * (Ls[o] / 0.1) ** K['fl_life_pow'] < age
        rng = np.random.default_rng(seed * 7919 + 31 * o + 40005 + (100003 * (group + 1) if old else 0)); q, _ = np.linalg.qr(rng.standard_normal((3, 3))); rots[o] = q; offs[o] = rng.random(3) * 1000
    dr = 0.02; r = (np.arange(1600) + 0.5) * dr; tabs = np.zeros((n, r.size)); stab = np.zeros((n, r.size)); inner = 1 - sm((r - K['fl_in_r'][0]) / K['fl_in_r'][1]); heart = 1 - sm((r - 2.2) / 2.0)
    # in the old inner disc little stirs the gas: the middle sizes are weak there (each left a short stroke of its own, like
    # fur): broad long shades from the largest, with the finest threads on them, strongest across the bar
    amps = np.stack([a * (1 - K['fl_in'] * inner * sm((L - K['fl_in_L']) / 0.1) * (1 - sm((L - 0.6) / 0.7))) * (1 + K['fl_fine'] * heart * (1 - sm((L - 0.09) / 0.12))) * (1 + (K['fl_crisp'] if L < K['fl_crisp_L'] else 0.0)) for a, L in zip(amps, Ls)])          # the smallest, which only a closer view asks for, squeeze harder: crisp threads there, the whole picture unchanged
    for o in range(n):
        life = K['fl_life'] * (Ls[o] / 0.1) ** K['fl_life_pow']
        stab[o] = -SPIN * np.minimum(life * V0 * r * r / (r * r + RC * RC) ** 1.5, K['fl_strain']) * sm((r - 1.0) / K['fl_wind']); tabs[o] = np.cumsum(stab[o] / r * dr)
    zsc = K['fl_z'] / np.maximum(Ls, K['fl_z_L'])          # the smaller flows are nearly the same at every height: a leaning thread is a smear from above
    lane_o = int((Ls[order] < K['lane_at']).sum()) if K['fl_small_first'] else int((Ls[order] >= K['lane_at']).sum())
    lane2_o = n if K['fl_small_first'] else int((Ls[order] >= K['lane2_at']).sum())
    # each size keeps its own number, so that a finer view changes nothing of the sizes it shares
    return [a[order] for a in (Ls, amps, rots, offs, tabs, stab, zsc)] + [dr, lane_o, lane2_o]


def lay(K, G, cx, cy, half, N, sub, least=0.0, soft=0.0):
    import glx3 as glx
    NZ = K['nz']; dz = 2 * glx.ZH / NZ; zc = (np.arange(NZ) + 0.5) * dz - glx.ZH; d = 2 * half / N; f = np.float32
    Ls, amps, rots, offs, tabs, stab, zsc, dr, lane_o, lane2_o = flows(K, d, K['seed'], least=least)
    out = np.zeros((NZ, N, N), np.float32); marg = 0 if half >= 20 else int(K['fl_marg'] / d)
    carry(out, cx - half, cy - half, d, marg, sub, zc, dz, Ls, amps, lane_o, rots, offs, tabs, stab, dr, zsc, K['fl_wand'], K['fl_swirl'], K['fl_width'], *bends(K), K['seed'],
          G['sig0'].astype(f), G['z0'].astype(f), G['hz'].astype(f), G['act'].astype(f), G['DX'].astype(f), G['DY'].astype(f), 20.0, soft, K['fl_clump'], K['fl_clump_L'], K['lane2'], lane2_o)
    return out, Ls


@nb.njit(parallel=True, fastmath=True, cache=True)
def add_up(out, a, share, share_in, r0, rw, x0, y0, d, X0, Y0, D, cold, share_out):
    """Adds the coarser cloud a (cell D) to out (cell d). Its share: less in the inner disc, more where little cold gas is."""
    NZ, N, _ = out.shape; M = a.shape[1]
    for l in nb.prange(NZ):
        for j in range(N):
            v = min(max((y0 + (j + 0.5) * d - Y0) / D - 0.5, 0.0), M - 1.001); jj = int(v); fv = v - jj
            for i in range(N):
                u = min(max((x0 + (i + 0.5) * d - X0) / D - 0.5, 0.0), M - 1.001); ii = int(u); fu = u - ii
                yy = y0 + (j + 0.5) * d; xx = x0 + (i + 0.5) * d; q = min(max((math.sqrt(xx * xx + yy * yy) - r0) / rw, 0.0), 1.0); q = share_in + (share - share_in) * q * q * (3 - 2 * q); q = q + (max(share_out, q) - q) * (1 - bl(cold, xx, yy, 20.0))
                out[l, j, i] = (1 - q) * out[l, j, i] + q * ((a[l, jj, ii] * (1 - fu) + a[l, jj, ii + 1] * fu) * (1 - fv) + (a[l, jj + 1, ii] * (1 - fu) + a[l, jj + 1, ii + 1] * fu) * fv)


# the diffuse gas: the largest flows first and strongly, each strand as wide as its flow (gas has pressure): bold and smoky
# They live long, so the turning draws them out far, in the inner disc too: the broad dark swirls there
WARM = dict(fl_small_first=0, fl_amp=0.58, fl_slope=0.0, fl_most=0.65, fl_width=0.06, fl_swirl=0.4, lane_at=0.4, fl_wind=2.4, fl_strain=3.5, fl_in=0.8, fl_in_L=-1.0)


def cold(K, G):
    """Where the gas is cold and dense enough to stand in threads (1): the arms, the spurs, the inner disc. Between the arms (0)
    most of it is diffuse: there a photograph shows broad shades and few faint threads, not lines everywhere alike."""
    if G.get('_cold_at') != tuple(K['cold_at']):
        G['_cold_at'] = tuple(K['cold_at'])
        s = ndi.gaussian_filter(G['sig0'].astype(np.float32), 0.16 / 40 * G['sig0'].shape[0])[2::4, 2::4]; n = s.shape[0]; g = (np.arange(n) + 0.5) / n * 40 - 20; R = np.hypot(g[None], g[:, None]); b = (R / 0.25).astype(int).ravel()
        m = ndi.gaussian_filter1d(np.bincount(b, s.ravel()) / np.maximum(np.bincount(b), 1), 2.0); t = s / np.maximum(m[b].reshape(n, n), 1e-6); G['_cold'] = np.maximum(sm((t - K['cold_at'][0]) / K['cold_at'][1]), 1 - sm((R - 3.5) / 2.5)).astype(np.float32)
    return G['_cold']


@nb.njit(parallel=True, fastmath=True)
def heave(out, z0, x0, y0, d, dz, own=0.0, Lh=0.35, Lz=0.06, seed=0):
    """Lifts every column to the height of the sheet at its place. After the flows, not before: they bring gas from places of different
    height together, and every thread stood up as a curtain 250 pc tall. own: how far each height wanders by itself (kpc), so that a
    cloud seen from its side is no wavy line."""
    NZ, N, _ = out.shape; ZH = 0.5 * NZ * dz
    for j in nb.prange(N):
        c = np.empty(NZ, np.float32)
        for i in range(N):
            x = x0 + (i + 0.5) * d; y = y0 + (j + 0.5) * d; s = bl(z0, x, y, 20.0) / dz; k = int(math.floor(s)); f = s - k
            for l in range(NZ): c[l] = out[l, j, i]
            if own > 0:
                for l in range(NZ): out[l, j, i] = 0.0
                for l in range(NZ):
                    if c[l] < 1e-3: continue
                    z = -ZH + (l + 0.5) * dz; a = l + s + own / dz * (pnd(x / Lh, y / Lh, z / Lz, seed + 31)[0] + 0.6 * pnd(x / (0.4 * Lh), y / (0.4 * Lh), z / (0.7 * Lz), seed + 32)[0]); q = int(math.floor(a)); f = a - q
                    if 0 <= q < NZ: out[q, j, i] += (1 - f) * c[l]
                    if 0 <= q + 1 < NZ: out[q + 1, j, i] += f * c[l]
                continue
            for l in range(NZ):
                a = c[l - k] if 0 <= l - k < NZ else 0.0; b = c[l - k - 1] if 0 <= l - k - 1 < NZ else 0.0; out[l, j, i] = (1 - f) * a + f * b


def dust(K, G, box, N, sub=2):
    """The gas of a square part, carried: (24 slices, N, N), solar masses a square parsec a kpc of height. Two kinds of gas:
    the cold, which every flow gathers into lines; and a share that is warm and diffuse, which only the larger flows move:
    the brown veil round the lines."""
    cx, cy, half = box; d = 2 * half / N
    S = G.get('sheet')          # round 7 (make8.py): each kind of gas a thin sheet that heaves; before, one deep layer
    out, Ls = lay(K, dict(G, z0=0 * S['z0c'], hz=S['hzc']) if S else G, cx, cy, half, N, sub, soft=K['fl_soft']); dz = 2 * make5.glx.ZH / K['nz']
    if S: heave(out, S['z0c'], cx - half, cy - half, d, dz, K.get('rip_own', 0.0), seed=K['seed'] * 1000)
    if K['fl_warm'] > 0:
        if S: G = dict(G, z0=0 * S['z0w'], hz=S['hzw'])
        D = max(2 * d, K['fl_warm_cell']); h2 = min(half + 3 * D, 20.0) if half < 20 else half; M = int(round(2 * h2 / D)); D = 2 * h2 / M
        a, _ = lay({**K, **WARM, **({'fl_z_L': K['warm_z_L']} if S and 'warm_z_L' in K else {}), **K.get('warm', {})}, G, cx, cy, h2, M, 2, least=K['fl_warm_L'], soft=0.03)
        if S: heave(a, S['z0w'], cx - h2, cy - h2, D, dz, 1.6 * K.get('rip_own', 0.0), 0.5, 0.09, K['seed'] * 1000 + 50)
        for l in range(a.shape[0]): a[l] = ndi.gaussian_filter(a[l], 0.025 / D)
        add_up(out, a, K['fl_warm'], K['fl_warm_in'], *K['fl_in_r'], cx - half, cy - half, d, cx - h2, cy - h2, D, cold(K, G), K['fl_warm_out'])
    return out, Ls


def column(K, G, N, age, group):
    """Where the gas lay at an earlier time: one thin sheet through the layer's middle, the same composition and arms' flow."""
    d = 40.0 / N; f = np.float32
    Ls, amps, rots, offs, tabs, stab, zsc, dr, lane_o, lane2_o = flows(K, d, K['seed'], age, group)
    out = np.zeros((1, N, N), np.float32); one = np.ones((4, 4), np.float32)
    carry(out, -20.0, -20.0, d, 0, 2, np.zeros(1), 0.0, Ls, amps, lane_o, rots, offs, tabs, stab, dr, zsc, K['fl_wand'], K['fl_swirl'], K['fl_width'], *bends(K), K['seed'],
          G['sig0'].astype(f), 0 * one, one, G['act'].astype(f), G['DX'].astype(f), G['DY'].astype(f), 20.0, K['fl_soft'], 0.0, 1.0, K['lane2'], lane2_o)          # its cloudlets are long gone
    return out[0] * 2.5066
