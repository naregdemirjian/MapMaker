# The galaxy as an app can hold it: its gas in flat pictures of four numbers a cell, its pink clouds as soft points with a height of their own.   (LOG.md section 13)
#   python3 flat8.py <galaxy> <tag> [views=first,side,above] [glow=1] [png=0] ... writes out/<tag>_<view>.jpg          close in: close8.py
#   A sheet of gas: how much lies there (column), how high its middle stands, how deep it is. The glow: its column, laid in the same picture.
#   glow=0: the glow at the dust's own height, as deep as the dust over the root of two (it went with the density squared). Aslant each cell stands as a little curtain: flat clouds with teeth.
#   glow=1: each glowing cell has a height of its own, up and down as far as its cloud is wide: one slow map (how wide the cloud is here) and a noise worked out from a key; the clusters in a cloud rise and sink with it.
import sys, os, math, time, pickle, numpy as np, numba as nb
from scipy import ndimage as ndi
from PIL import Image
import cam8, make7, make8, light8, stars8
from cam8 import bil, lifted, glx, SB, KAP8, HIIA, HIIB, THIN_H, GAINS
from flow7 import pnd
P_ = cam8.P_
GL = dict(gl_h=0.36, gl_p=0.6, gl_top=1.8, gl_cap=0.16, gl_d=0.005, gl_n=2, gl_stars=1, gl_long=0.48, gl_keep=0.995, gl_sheets=4)
# gl_h: how high, against the cloud's half-width; gl_p: how much of it the smaller folds keep; gl_cap: no cloud taken for wider than this (kpc); gl_d: how deep a cell of glow is (kpc); gl_n: points a cell's side; gl_sheets: a cell's points belong to so many crumpled sheets, each with folds of its own


@nb.njit(inline='always')
def gm(a, b, s):          # the mean of a bell of depth s (area one) between two heights
    d = b - a
    if abs(d) < 0.02 * s: u = 0.5 * (a + b) / s; return math.exp(-0.5 * u * u) / (2.5066 * s)
    return 0.5 * (math.erf(b / (s * 1.41421)) - math.erf(a / (s * 1.41421))) / d


@nb.njit(inline='always')
def sm2(a, b, h):         # the same for the stars' law
    d = b - a
    if abs(d) < 0.02 * h: c = 1 / math.cosh(0.5 * (a + b) / h); return c * c / (2 * h)
    return 0.5 * (math.tanh(b / h) - math.tanh(a / h)) / d


@nb.njit(inline='always')
def rd(P, x, y, cx, cy, h):
    """Four numbers at a place of a flat picture."""
    N = P.shape[0]; u = (x - cx + h) / (2 * h) * N - 0.5; v = (y - cy + h) / (2 * h) * N - 0.5
    if u < 0 or v < 0 or u >= N - 1 or v >= N - 1: return 0.0, 0.0, 0.04, 0.0
    i = int(u); j = int(v); fu = u - i; fv = v - j; a = (1 - fu) * (1 - fv); b = fu * (1 - fv); c = (1 - fu) * fv; d = fu * fv; p = P[j, i]; q = P[j, i + 1]; r = P[j + 1, i]; s = P[j + 1, i + 1]
    return a * p[0] + b * q[0] + c * r[0] + d * s[0], a * p[1] + b * q[1] + c * r[1] + d * s[1], a * p[2] + b * q[2] + c * r[2] + d * s[2], a * p[3] + b * q[3] + c * r[3] + d * s[3]


@nb.njit(inline='always')
def gas(A, F, W, box, on, two, x, y):
    if on and abs(x - box[0]) < 0.985 * box[2] and abs(y - box[1]) < 0.985 * box[2]:
        c, z, s, g = rd(F, x, y, box[0], box[1], box[2])
        if two: c2, z2, s2, _ = rd(W, x, y, box[0], box[1], box[2]); return c, z, s, g, c2, z2, s2
        return c, z, s, g, 0.0, z, s
    c, z, s, g = rd(A, x, y, 0.0, 0.0, 20.0); return c, z, s, g, 0.0, z, s


@nb.njit(parallel=True, fastmath=True)
def march(W, H, cam, zw, old2d, mid2d, midh, haze, stream, thin, thinh, hcol, scol, P, oldcol, oldout, bulgecol, hiia, hiib, KAP, ko, km, kh, ky, A, Fi, Wa, box, on, two, mg, st, wisp, lift, cnt):
    """Every pixel's ray. st: how long a step is against the height over the sheet; against the sheet's depth; the longest near the layer (kpc)."""
    out = np.zeros((H, W, 4, 3), np.float32); ext = 20.0; hzo, Ln, rn, r0, r1 = P; F = cam[12]; q = 0.75; TOP = 4.0
    for j in nb.prange(H):
        for i in range(W):
            px = i - cam[14] + 0.5; py = cam[15] - j - 0.5; dx = cam[9] * F + px * cam[3] + py * cam[6]; dy = cam[10] * F + px * cam[4] + py * cam[7]; dz = cam[11] * F + px * cam[5] + py * cam[8]
            nn = 1.0 / math.sqrt(dx * dx + dy * dy + dz * dz); dx *= nn; dy *= nn; dz *= nn; ox = cam[0]; oy = cam[1]; oz = cam[2]
            b = ox * dx + oy * dy + oz * dz; c = ox * ox + oy * oy + oz * oz - 22.0 * 22.0; disc = b * b - c; out[j, i, 3, :] = 1.0
            if disc <= 0: continue
            sq = math.sqrt(disc); t = max(-b - sq, 0.0); t1 = -b + sq
            if abs(dz) > 1e-6:                    # only the slab in which there is light
                ta = (TOP - oz) / dz; tb = (-TOP - oz) / dz; t = max(t, min(ta, tb)); t1 = min(t1, max(ta, tb))
            if t >= t1: continue
            h = (i * 374761393 + j * 668265263) & 0x7fffffff; h = (h ^ (h >> 13)) * 1274126177 & 0x7fffffff; jit = (h & 0xffff) / 65536.0
            T0 = 1.0; T1 = 1.0; T2 = 1.0; L0 = 0.0; L1 = 0.0; L2 = 0.0; M0 = 0.0; M1 = 0.0; M2 = 0.0; N0 = 0.0; N1 = 0.0; N2 = 0.0
            x = ox + t * dx; y = oy + t * dy; z = oz + t * dz; w = bil(zw, x, y, ext); c1, z1, s1, g1, c2, z2_, s2 = gas(A, Fi, Wa, box, on, two, x, y); e1 = z - z1; e2 = z - z2_; first = True; n = 0
            while t < t1:
                m = math.sqrt(x * x + y * y + z * z / (q * q)); near = st[0] * abs(e1) + st[1] * max(s1, st[3])
                if two: near = min(near, st[0] * abs(e2) + st[1] * max(s2, st[3]))
                ds = min(near / (abs(dz) + 0.05), 0.25 * m + 0.03, 2.0, st[2] + 6.0 * max(abs(e1) - 0.25, 0.0))
                if first: ds *= 0.3 + 0.7 * jit; first = False
                xb = x + ds * dx; yb = y + ds * dy; zb = z + ds * dz; wb = bil(zw, xb, yb, ext); b1, y1, u1, h1, b2, y2, u2 = gas(A, Fi, Wa, box, on, two, xb, yb); f1 = zb - y1; f2 = zb - y2; n += 1
                xm = 0.5 * (x + xb); ym = 0.5 * (y + yb); zm = 0.5 * (z + zb); RR = xm * xm + ym * ym; m = math.sqrt(RR + zm * zm / (q * q))
                a = z - w; bb = zb - wb; e = bil(old2d, xm, ym, ext) * (0.78 * sm2(a, bb, hzo) + 0.22 * sm2(a, bb, 0.9)); eb = 0.0; en = Ln * math.exp(-min(m / rn, 60.0))
                if RR < 196.0:
                    eb = bil(mid2d, xm, ym, ext)
                    if eb > 1e-4: eb *= sm2(z, zb, bil(midh, xm, ym, ext))
                wo = min(max((math.sqrt(RR) - r0) / r1, 0.0), 1.0)
                j0 = e * ko[0] * (oldcol[0] * (1 - wo) + oldout[0] * wo) + eb * km[0] * bulgecol[0] + en * bulgecol[0]; j1 = e * ko[1] * (oldcol[1] * (1 - wo) + oldout[1] * wo) + eb * km[1] * bulgecol[1] + en * bulgecol[1]; j2 = e * ko[2] * (oldcol[2] * (1 - wo) + oldout[2] * wo) + eb * km[2] * bulgecol[2] + en * bulgecol[2]
                rho = 0.0; g = 0.0; sd = 0.5 * (s1 + u1)
                if min(abs(e1), abs(f1)) < 4.5 * sd or e1 * f1 < 0:
                    rho = 0.5 * (c1 + b1) * gm(e1, f1, sd)
                    if mg: g = 0.5 * (g1 + h1) * gm(e1, f1, sd * 0.70711)
                if two:
                    sd = 0.5 * (s2 + u2)
                    if min(abs(e2), abs(f2)) < 4.5 * sd or e2 * f2 < 0: rho += 0.5 * (c2 + b2) * gm(e2, f2, sd)
                if lift and abs(0.5 * (a + bb)) < 0.96 and RR < 400: rho += lifted(wisp, xm, ym, 0.5 * (a + bb))
                a0 = math.exp(-rho * KAP[0] * ds); a1 = math.exp(-rho * KAP[1] * ds); a2 = math.exp(-rho * KAP[2] * ds); w0 = T0 * ds * (0.5 + 0.5 * a0); w1 = T1 * ds * (0.5 + 0.5 * a1); w2 = T2 * ds * (0.5 + 0.5 * a2)
                L0 += w0 * j0; L1 += w1 * j1; L2 += w2 * j2
                if min(abs(a), abs(bb)) < 0.4 or a * bb < 0:
                    v = bil(haze, xm, ym, ext) * gm(a, bb, 0.09); o = 2.4 * ky * bil(stream, xm, ym, ext) * gm(a, bb, 0.035)
                    N0 += w0 * (kh[0] * v * hcol[0] + o * scol[0]); N1 += w1 * (kh[1] * v * hcol[1] + o * scol[1]); N2 += w2 * (kh[2] * v * hcol[2] + o * scol[2])
                    v = bil(thin, xm, ym, ext) * gm(a, bb, thinh); M0 += w0 * v * hiia[0]; M1 += w1 * v * hiia[1]; M2 += w2 * v * hiia[2]
                if g > 0: f = g / (g + 25.0); M0 += w0 * g * (hiia[0] * (1 - f) + hiib[0] * f); M1 += w1 * g * (hiia[1] * (1 - f) + hiib[1] * f); M2 += w2 * g * (hiia[2] * (1 - f) + hiib[2] * f)
                T0 *= a0; T1 *= a1; T2 *= a2; t += ds; x = xb; y = yb; z = zb; w = wb; e1 = f1; e2 = f2; c1 = b1; s1 = u1; g1 = h1; c2 = b2; s2 = u2
                if T1 < 1e-4 and T0 < 1e-4: break
            cnt[j, i] = n
            out[j, i, 0, 0] = L0; out[j, i, 0, 1] = L1; out[j, i, 0, 2] = L2; out[j, i, 1, 0] = N0; out[j, i, 1, 1] = N1; out[j, i, 1, 2] = N2; out[j, i, 2, 0] = M0; out[j, i, 2, 1] = M1; out[j, i, 2, 2] = M2; out[j, i, 3, 0] = T0; out[j, i, 3, 1] = T1; out[j, i, 3, 2] = T2
    return out


@nb.njit(parallel=True, fastmath=True)
def project(W, H, cam, zw, sx, sy, sz, KAP, warp, us, vs, wt, att, A, Fi, Wa, box, on, two, st, wisp, lift, cnt):
    """Each star's (or glowing point's) place in the picture and what the dust before it leaves."""
    ext = 20.0; F = cam[12]
    for k in nb.prange(sx.shape[0]):
        x = sx[k]; y = sy[k]; z = sz[k]
        if warp: z += bil(zw, x, y, ext)
        rx = x - cam[0]; ry = y - cam[1]; rz = z - cam[2]; d = rx * cam[9] + ry * cam[10] + rz * cam[11]; s = F / d; cnt[k] = 0
        us[k] = cam[14] + s * (rx * cam[3] + ry * cam[4] + rz * cam[5]) - 0.5; vs[k] = cam[15] - s * (rx * cam[6] + ry * cam[7] + rz * cam[8]) - 0.5; wt[k] = s * s
        if d < 1.0 or us[k] < 1 or vs[k] < 1 or us[k] >= W - 2 or vs[k] >= H - 2: wt[k] = 0.0; continue
        nn = 1.0 / math.sqrt(rx * rx + ry * ry + rz * rz); dx = -rx * nn; dy = -ry * nn; dz = -rz * nn; tau = 0.0; n = 0; c1, z1, s1, _, c2, z2, s2 = gas(A, Fi, Wa, box, on, two, x, y); e1 = z - z1; e2 = z - z2; top = 1.0 if lift else 0.4
        while True:
            if x * x + y * y > 384.0 or (abs(z) > top and z * dz > 0) or (dz == 0 and n > 400): break
            near = st[0] * abs(e1) + st[1] * max(s1, st[3])
            if two: near = min(near, st[0] * abs(e2) + st[1] * max(s2, st[3]))
            ds = min(near / (abs(dz) + 0.05), 2.0, st[2] + 6.0 * max(abs(e1) - 0.25, 0.0)); xb = x + ds * dx; yb = y + ds * dy; zb = z + ds * dz; b1, y1, u1, _, b2, y2, u2 = gas(A, Fi, Wa, box, on, two, xb, yb); f1 = zb - y1; f2 = zb - y2; n += 1; sd = 0.5 * (s1 + u1)
            if min(abs(e1), abs(f1)) < 4.5 * sd or e1 * f1 < 0: tau += 0.5 * (c1 + b1) * gm(e1, f1, sd) * ds
            if two:
                sd = 0.5 * (s2 + u2)
                if min(abs(e2), abs(f2)) < 4.5 * sd or e2 * f2 < 0: tau += 0.5 * (c2 + b2) * gm(e2, f2, sd) * ds
            if lift: tau += lifted(wisp, 0.5 * (x + xb), 0.5 * (y + yb), 0.5 * (z + zb) - bil(zw, xb, yb, ext)) * ds
            x = xb; y = yb; z = zb; e1 = f1; e2 = f2; c1 = b1; s1 = u1; c2 = b2; s2 = u2
            if tau > 14: break
        cnt[k] = n; att[k, 0] = math.exp(-tau * KAP[0]); att[k, 1] = math.exp(-tau * KAP[1]); att[k, 2] = math.exp(-tau * KAP[2])


def three(v, zs, ws):
    c = np.tensordot(ws, v, 1); q = np.maximum(c, 1e-6); m = np.tensordot(ws * zs, v, 1) / q; s = np.sqrt(np.maximum(np.tensordot(ws * zs * zs, v, 1) / q - m * m, 2e-6)); return c.astype(np.float32), m.astype(np.float32), s.astype(np.float32)


def cleared(c, s, g):
    """Where gas glows, its stars' light and wind have cleared most of the dust: done once, in the picture."""
    p = g / (2.5066 * s * 0.70711); k = 0.0
    for u, w in ((-1.5, 0.12), (-0.75, 0.23), (0, 0.30), (0.75, 0.23), (1.5, 0.12)): q = p * math.exp(-u * u); k = k + w * 0.75 * q / (q + 6.0)
    return (c * (1 - k)).astype(np.float32), p


def picture(G, v, hii, box):
    """A volume whose slices follow the sheet -> its flat picture (column, height over the plane, depth, the glow's column), and how dense the glow was."""
    zs, ws = make8.slices(v.shape[0]); zs = zs.astype(np.float32); ws = ws.astype(np.float32); c, m, s = three(v, zs, ws); g = np.tensordot(ws, hii, 1).astype(np.float32); N = c.shape[0]; c, p = cleared(c, s, g); ax = (np.arange(N, dtype=np.float32) + 0.5) / N * 2 * box[2] - box[2]
    zw = np.empty_like(c); warp(G['zw'].astype(np.float32), ax + box[0], ax + box[1], zw); return np.stack([c, m + G['dmid'] + zw, s, g], -1), p, zw


@nb.njit(parallel=True)
def warp(z, xs, ys, out):
    for j in nb.prange(ys.size):
        for i in range(xs.size): out[j, i] = bil(z, xs[i], ys[j], 20.0)


def widths(g, cell, u, K):
    """How wide the cloud is in which a cell glows (its half-width, kpc), from the glow's own picture: a slow map, kept coarse."""
    n = 4; M = g.shape[0] // n; g = g.reshape(M, n, M, n).mean((1, 3)); d = cell * n; ls = np.array([0.04, 0.08, 0.16, 0.32]) / u; b = [ndi.gaussian_filter(g, l / d) for l in ls]; r = [np.clip(q / np.maximum(b[0], 1e-9), 0, 1) for q in b]
    R = ls[0] + sum(0.5 * (r[i] + r[i + 1]) * (ls[i + 1] - ls[i]) for i in range(3)); R = np.minimum(0.8 * R, K['gl_cap'] / u); s = np.sort(g.ravel())[::-1]; t = s[np.searchsorted(np.cumsum(s), 0.97 * s.sum())]; return ndi.gaussian_filter((R * b[0] / (b[0] + 0.3 * t)).astype(np.float32), 0.03 / u / d)


@nb.njit(parallel=True)
def rise(x, y, R, Ls, h, p, top, seed, sheet):
    """How high a place of a cloud stands over the sheet: a noise as wide as the cloud, crumpled by smaller ones."""
    out = np.zeros(x.size, np.float32)
    for k in nb.prange(x.size):
        r = bil(R, x[k], y[k], 20.0)
        if r < 1e-4: continue
        z = 0.0
        for o in range(Ls.size):
            q = Ls[o] / (top * r); a = r * (q ** p if q <= 1 else math.exp(-2.0 * (q - 1.0)))
            if a > 1e-4: z += a * pnd(x[k] / Ls[o] + 3.1 * o, y[k] / Ls[o] + 7.3 * o, 0.5 + 3.0 * sheet[k], seed + o)[0]
        out[k] = h * z
    return out


def octaves(cell, u, K):
    L = K['gl_long'] / u; o = []
    while L > 2 * cell: o.append(L); L *= 0.5
    return np.array(o)


def points(pic, dense, zw, box, R, u, K, seed):
    """The glowing cells as soft points: a few to a cell, each at its own height."""
    N = pic.shape[0]; cell = 2 * box[2] / N; g = pic[..., 3]; s = np.sort(g.ravel())[::-1]; t = s[min(np.searchsorted(np.cumsum(s, dtype=np.float64), K['gl_keep'] * s.sum(dtype=np.float64)), s.size - 1)]; j, i = np.nonzero(g > t); n = K['gl_n']; rng = np.random.default_rng(seed + 77); m = i.size; f = np.float32; o = []
    for a in range(n):
        for b in range(n): o.append(((i + (a + rng.random(m)) / n) * cell - box[2] + box[0], (j + (b + rng.random(m)) / n) * cell - box[2] + box[1]))
    x = np.concatenate([q[0] for q in o]).astype(f); y = np.concatenate([q[1] for q in o]).astype(f); k = np.tile(np.arange(m), n * n); up = rise(x, y, R, octaves(cell, u, K), K['gl_h'], K['gl_p'], K['gl_top'], seed + 700, (np.repeat(np.arange(n * n), m) + np.tile(i + 2 * j, n * n)) % K['gl_sheets'])
    z = pic[j, i, 1][k] - 0.0 + up + ((K['gl_d'] / u + 0.3 * cell) * rng.standard_normal(x.size)).astype(f); q = 0.7 * dense[j, i][k]; w = (q / (q + 25.0))[:, None]
    return dict(x=x, y=y, z=z.astype(f), lum=(g[j, i][k] * (cell * cell / (n * n))).astype(f), col=(HIIA[None] * (1 - w) + HIIB[None] * w).astype(f)), m


def expose(G, cam, W, H, A, near=None, two=0, glow=1, st=(0.35, 0.25, 0.10), lift=True, keep=None, log=print, gl=GL):
    """near: (box, the finer picture, that of the diffuse gas, how dense its glow is, the plane's warp there)."""
    t = time.time(); d = G['d']; K = {**cam8.F8, **G['K']}; u = K.get('unit', 1.0); pc = cam[13] * 1000 * u; deep = cam8.depths(K, pc); one = 1.8e-5 * GAINS['stars']; zw = G['zw'].astype(np.float32); f = np.float32; info = {}
    pic, dense, zwp = A; on = near is not None; box = np.array(near[0] if on else (0, 0, 20.0), f); Fi = near[1] if on else pic[:4, :4]; Wa = near[2] if on and two else Fi; R = None
    if glow:
        if 'glow_R' not in G: G['glow_R'] = widths(pic[..., 3], 40.0 / pic.shape[0], u, gl)
        R = G['glow_R']
        if gl['gl_stars'] and 'C_flat' not in G:
            C = dict(G['C']); up = rise(C['x'].astype(f), C['y'].astype(f), R, octaves(40.0 / pic.shape[0], u, gl), gl['gl_h'], gl['gl_p'], gl['gl_top'], K['seed'] * 1000 + 700, np.arange(C['x'].size) % gl['gl_sheets']); C['z'] = (C['z'] + up * np.clip((14.0 - C['age']) / 6.0, 0, 1)).astype(C['z'].dtype); G['C_flat'] = C
    G2 = dict(G, C=G['C_flat']) if glow and gl['gl_stars'] else G; key = (deep, glow)
    if keep is None: S = cam8.stars(G2, K, deep, cam8.footprint(cam, W, H))
    else: S = keep[key] if key in keep else keep.setdefault(key, cam8.stars(G2, K, deep, cam8.footprint(cam, W, H) if on else None))          # close in only the stars in sight: the whole galaxy's do not fit in the memory
    pops, left, rest = S; info['stars'] = {k: s['x'].size for k, (s, _) in pops.items()}; rn = K['heart_len']; P = np.array([d['hz_old'], K['heart_lum'] / 1e6 * d['bulge'] / 0.12 / (8 * math.pi * rn ** 3 * 0.75), rn, 0.3 * d['hR'], 3.3 * d['hR']], np.float64); cnt = np.zeros((H, W), np.int32); wi = G.get('wisp', np.zeros((2, 4, 4), f)); lift = lift and 'wisp' in G; st = np.array((*st, 0.5 * cam[13]), float); t = time.time()
    m = march(W, H, cam, zw, G['old2d'], G['mid2d'], G['midh'], G['haze'], rest, (G['thin'] / f(max(G['pink_k'], 1e-9))) if 'thin' in G else np.zeros((4, 4), f), THIN_H / u, P_['mid'], P_['young'], P, P_['old_in'], P_['old_out'], P_['bulge'], HIIA, HIIB, KAP8, *left, 1.0, pic, Fi, Wa, box, on, bool(two), not glow, st, wi, lift, cnt); info['ray'] = cnt; info['march'] = time.time() - t; t = time.time(); L = dict(old=m[:, :, 0] / f(SB), young=m[:, :, 1], through=m[:, :, 3], pc=pc); pink = m[:, :, 2]; read = []
    def lay(s, wp, k):
        n = s['x'].size; us, vs, wt = (np.empty(n, f) for _ in range(3)); att = np.zeros((n, 3), f); c = np.zeros(n, np.int32); project(W, H, cam, zw, s['x'], s['y'], s['z'], KAP8, wp, us, vs, wt, att, pic, Fi, Wa, box, on, bool(two), st, wi, lift, c); a = np.zeros((H, W, 3), f); cam8.splat(us, vs, wt, s['lum'] * f(k), s['col'], att, a); read.append(c[c > 0]); return a
    for k, (s, wp) in pops.items(): L[k + '_p'] = lay(s, wp, one)
    if glow:
        n = 0
        if on:          # the finer cells within the box, the whole galaxy's outside it
            a, m1 = points(near[1], near[3], near[4], near[0], R, u, gl, K['seed'] * 1000); b, m2 = points(pic, dense, zwp, (0, 0, 20.0), R, u, gl, K['seed'] * 1000); out = ~((np.abs(b['x'] - box[0]) < box[2]) & (np.abs(b['y'] - box[1]) < box[2])); sets = [(a, 2 * box[2] / near[1].shape[0]), ({k: v[out] for k, v in b.items()}, 40.0 / pic.shape[0])]
        else: a, m1 = points(pic, dense, zwp, (0, 0, 20.0), R, u, gl, K['seed'] * 1000); sets = [(a, 40.0 / pic.shape[0])]
        for s, cell in sets:
            q = np.maximum(lay(s, False, 1.0), 0); pink = pink + np.stack([ndi.gaussian_filter(q[..., k], 0.45 * cell / cam[13]) for k in range(3)], -1); n += s['x'].size          # a point is as soft as a cell is wide
        info['glow'] = n, m1
    L['pink'] = pink * (G['pink_k'] if 'pink_k' in G else GAINS['hii']); info['points'] = time.time() - t; info['read'] = np.concatenate(read); return L, info


def ready(name, more={}):
    G = cam8.load(name); G['K'] = {**G['K'], **make7.F7, **cam8.F8, **light8.L8, **G.get('own', {}), **more}; light8.light8(G, G['K']); cam8.pink_law(G); return G


VIEWS = dict(first=(28, -60, 0.0), side=(2, -60, 0.0), above=(90, 180, 0.153))
if __name__ == '__main__':
    name, tag = sys.argv[1:3]; a = dict(views='first', glow=1, lift=1, png=0, st=(0.35, 0.25, 0.10)); gl = dict(GL)
    for s in sys.argv[3:]:
        k, v = s.split('=', 1); d = gl if k in gl else a; d[k] = v if k == 'views' else eval(v)
    t = time.time(); G = ready(name); A = picture(G, G['dust'], G['hii'], (0, 0, 20.0)); keep = {}; print(name, 'as flat pictures in %.0f s' % (time.time() - t), flush=True)
    for v in a['views'].split(','):
        t = time.time(); cam = cam8.camera(*VIEWS[v]); L, i = expose(G, cam, 1916, 1118, A, None, 0, a['glow'], a['st'], a['lift'], keep, gl=gl); im = Image.fromarray(cam8.develop(L, cam, {}, G['K']['seed'])); im.save(cam8.O + '%s_%s.jpg' % (tag, v), quality=92)
        if a['png']: im.save(cam8.O + '%s_%s.png' % (tag, v))          # a JPEG keeps colour at half the size: it hides most of the finest colour grain, a screen does not
        r = i['ray'][i['ray'] > 0]; q = i['read']
        print('%s: a ray takes %.0f steps (nine in ten under %.0f, most %d), a star %.1f readings; %s; march %.1f s, points %.1f s, in all %.0f s' % (v, np.median(r), np.percentile(r, 90), r.max(), q.mean(), 'glowing cells %d, as %d points' % i['glow'][::-1] if 'glow' in i else 'glow on the sheet', i['march'], i['points'], time.time() - t), flush=True)
