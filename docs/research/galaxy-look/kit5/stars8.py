# Round 7: the stars, drawn once for the galaxy: each has its place in space, its light and its colour, whatever the view.
# Every number of chance comes from a key (the galaxy's lot, a cell of its map or one of its clusters, a kind of star), so
# any part can be asked for alone and gives the same stars. A view only says how faint a star it still parts from the
# haze; the light of the stars it draws is taken out of the haze, so nothing is added.
# The laws are those of real stars, none fitted to a picture:
#   young: a cluster's stars by the usual law of masses (Kroupa: one in a hundred suns' worth is heavier than 8 suns); a
#          star's light and colour from its mass and its cluster's age; the heavy ones swell and die in their time.
#   old:   red giants by the pace at which they climb (half as many again a third of a magnitude down, from a sharp upper
#          limit), clump stars, then the Sun's neighbours; how many for the old light: from how grainy real old galaxies are.
# Light is in Suns (visual). LSUN = one unit of the kit's points (its 'lum') in Suns: by it the whole galaxy shines as the
# Milky Way does, some 2e10 Suns.
import os, math, numpy as np, numba as nb

LSUN = 1960.0; MSUN = 64.0                                # a cluster of mass 1 in the kit: 64 suns' worth, so that 1.7 suns a year are born
EXT = 20.0
G0 = np.uint64(0x9E3779B97F4A7C15); M1 = np.uint64(0xBF58476D1CE4E5B9); M2 = np.uint64(0x94D049BB133111EB)


@nb.njit(inline='always')
def mix(a):
    a = (a ^ (a >> np.uint64(30))) * M1; a = (a ^ (a >> np.uint64(27))) * M2; return a ^ (a >> np.uint64(31))


@nb.njit(inline='always')
def key(a, b, c, d): return mix(mix(mix(mix(np.uint64(a) + G0) + np.uint64(b)) + np.uint64(c) * G0) + np.uint64(d) * M1)


@nb.njit(inline='always')
def uni(k, n): return (mix(k + np.uint64(n + 1) * G0) >> np.uint64(11)) * 1.1102230246251565e-16          # the n-th number of a key, 0 to 1


@nb.njit(inline='always')
def gauss(k, n): return math.sqrt(-2.0 * math.log(uni(k, n) + 1e-300)) * math.cos(6.283185307179586 * uni(k, n + 1))


@nb.njit(inline='always')
def poisson(m, u, g):
    if m > 40.0: return max(0, int(m + math.sqrt(m) * g + 0.5))
    p = math.exp(-m); s = p; n = 0
    while u > s and n < 200: n += 1; p *= m / n; s += p
    return n


# --- colours: a star's own B-V and V-I, shown as the camera shows the galaxy's: the strength of colour is one number ---
SAT = float(os.environ.get('GLX_SAT', 1.0)); BV0 = 0.55; VI0 = 0.90                          # what shows as white. True colours (1); 0.60 with round 3's curve (cam8 own=0), as every picture before R7-18


def shown(bv, vi):
    """Light of this colour (B-V, V-I) as the camera shows it: red, green, blue for green 1. The one rule for all colours: stars and smooth light."""
    return np.array([10 ** (0.4 * SAT * (vi - VI0)), 1.0, 10 ** (-0.4 * SAT * (bv - BV0))], np.float32)


# the mixed light of whole populations, as measured in real galaxies (B-V, V-I)
POP = dict(bulge=(0.98, 1.22), old_in=(0.92, 1.15), old_out=(0.70, 0.95), mid=(0.30, 0.50), young=(0.0, 0.10))


# old light (over 2 billion years): by I magnitude: how many stars brighter, for one sun of the old light; V-I; B-V
A_RGB = 1.7e-4                                          # so that the grain is as real discs of this colour have it (Tonry and others 2001: at V-I 1.05 its I magnitude is -2.2)
def old_count(m):
    m = np.asarray(m, float); d = np.clip(m + 4.05, 0, 6.6)
    rgb = A_RGB * (10 ** (0.333 * d) - 1); clump = 6e-3 * 0.5 * (1 + np.vectorize(math.erf)((m + 0.25) / 0.3))
    ms = np.interp(m, [1.5, 2.2, 3.0, 4.0, 5.0], [0, 0.004, 0.028, 0.075, 0.14]); return rgb + clump + ms
OLD = dict(edges=np.arange(-4.05, 5.0, 0.5), vi=([-4.05, -3.5, -3, -2, -1, 0, 1, 2.5, 3.2, 5], [2.05, 1.8, 1.62, 1.38, 1.22, 1.05, 1.0, 0.92, 0.75, 0.75]), bv=([-4.05, -3, -2, -1, 0, 1, 2.5, 3.2, 5], [1.6, 1.48, 1.32, 1.2, 1.05, 1.0, 0.9, 0.62, 0.65]), dvi=0.22, vi_all=1.05, bv_all=0.86)
# stars of 0.3 to 1 billion years: a few very red bright ones (carbon stars), orange giants, many white ones
def mid_count(m):
    m = np.asarray(m, float); agb = 9e-5 * np.clip((m + 5.0) / 1.6, 0, 1); he = 1.5e-3 * 0.5 * (1 + np.vectorize(math.erf)((m + 0.9) / 0.5)); a = np.interp(m, [-0.6, 0.2, 1.0, 2.0, 3.0, 5.0], [0, 0.0015, 0.007, 0.02, 0.05, 0.13]); return agb + he + a
MID = dict(edges=np.arange(-5.0, 5.0, 0.5), vi=([-5, -4, -3.4, -2, -1, -0.5, 0.2, 1, 3, 5], [2.5, 2.1, 1.8, 1.0, 0.85, 0.7, 0.1, 0.15, 0.4, 0.7]), bv=([-5, -4, -3.4, -2, -1, -0.5, 0.2, 1, 3, 5], [2.3, 1.8, 1.5, 0.95, 0.8, 0.6, 0.02, 0.1, 0.35, 0.65]), dvi=0.25, vi_all=0.55, bv_all=0.35)


def shares(T, count, deep):
    """What share of a population's light, in red, green and blue, is drawn as stars down to this I magnitude."""
    e = T['edges']; m = np.arange(e[0], e[-1], 0.02) + 0.01; n = np.maximum(count(m + 0.01) - count(m - 0.01), 0); vi = np.interp(m, *T['vi']); bv = np.interp(m, *T['bv'])
    lv = 10 ** (-0.4 * (m + vi - 4.83)); w = 1.0 / (1.0 + np.exp((m - deep) / 0.05)); return np.array([(n * w * lv * f).sum() for f in rgb_rel(vi - T['vi_all'], bv - T['bv_all'])])


def rgb_rel(dvi, dbv):
    """A star's red, green and blue against its population's mean light: as strong in each colour as it truly is."""
    return 10 ** (0.4 * dvi), np.ones_like(np.asarray(dvi, float)), 10 ** (-0.4 * dbv)


@nb.njit(parallel=True)
def _count(L, seed, kind, nb_, j0, j1, i0, i1, need):
    """How many stars each row of cells holds. need: the faintest bin each cell is asked for (0: none)."""
    out = np.zeros(j1 - j0 + 1, np.int64)
    for j in nb.prange(j0, j1):
        s = 0
        for i in range(i0, i1):
            l = L[j, i]
            if l <= 0: continue
            for b in range(min(need, nb_.size)):
                m = l * nb_[b]
                if m <= 0: continue
                k = key(seed, kind * 100 + b, j, i); s += poisson(m, uni(k, 0), gauss(k, 1))
        out[j - j0 + 1] = s
    return out


@nb.njit(parallel=True)
def _fill(L, seed, kind, nb_, eb, vi_, bv_, dvi, via, bva, sat, j0, j1, i0, i1, need, start, h1, h2, f2, hm, x, y, z, lum, col):
    N = L.shape[0]; c = 2 * EXT / N
    for j in nb.prange(j0, j1):
        q = start[j - j0]
        for i in range(i0, i1):
            l = L[j, i]
            if l <= 0: continue
            for b in range(min(need, nb_.size)):
                m = l * nb_[b]
                if m <= 0: continue
                k = key(seed, kind * 100 + b, j, i)
                for a in range(poisson(m, uni(k, 0), gauss(k, 1))):
                    n = 3 + 12 * a
                    x[q] = (i + uni(k, n) + uni(k, n + 1) - 0.5) * c - EXT; y[q] = (j + uni(k, n + 2) + uni(k, n + 3) - 0.5) * c - EXT          # spread to the next cell's middle: no cell shows
                    u = min(max(uni(k, n + 4), 1e-6), 1 - 1e-6); h = h2 if uni(k, n + 5) < f2 else h1
                    if h1 == 0: h = hm[j, i]
                    z[q] = h * math.atanh(2 * u - 1) if h > 0 else -h * gauss(k, n + 8)
                    t = uni(k, n + 6); M = eb[b] + 0.5 * t; vi = vi_[b] * (1 - t) + vi_[b + 1] * t; bv = bv_[b] * (1 - t) + bv_[b + 1] * t; g = gauss(k, n + 10)
                    lv = 10 ** (-0.4 * (M + vi - 4.83)); lum[q] = lv / LSUN
                    col[q, 0] = 10 ** (0.4 * sat * (vi + dvi * g - via)); col[q, 1] = 10 ** (-0.4 * 0.35 * sat * dvi * g); col[q, 2] = 10 ** (-0.4 * sat * (bv + 1.1 * dvi * g - bva)); q += 1


def field(G, L, kind, T, count, deep, tint, box=None, h=(0.3, 0.9, 0.22), hz=None):
    """The stars of a smooth light: L, in Suns a cell; down to the I magnitude 'deep'; tint: the light's own colour (3). Within the box (kpc)."""
    N = L.shape[0]; e = T['edges']; n = np.maximum(np.diff(count(e)), 0); need = int(np.clip(math.ceil((deep - e[0]) / 0.5 - 1e-6), 0, n.size)); f32 = np.float32
    j0 = i0 = 0; j1 = i1 = N
    if box is not None:
        g = lambda v: int(np.clip((v + EXT) / (2 * EXT) * N, 0, N)); i0, i1, j0, j1 = g(box[0]), g(box[1]) + 1, g(box[2]), g(box[3]) + 1; i1 = min(i1, N); j1 = min(j1, N)
    seed = G['K']['seed'] * 1000 + 4000; cnt = np.cumsum(_count(L, seed, kind, n, j0, j1, i0, i1, need)); M = int(cnt[-1])
    x, y, z, lum = (np.empty(M, f32) for _ in range(4)); col = np.empty((M, 3), f32)
    _fill(L, seed, kind, n, e, np.interp(e, *T['vi']), np.interp(e, *T['bv']), T['dvi'], T['vi_all'], T['bv_all'], 1.0, j0, j1, i0, i1, need, cnt, h[0], h[1], h[2], np.zeros((1, 1), f32) if hz is None else hz, x, y, z, lum, col)
    col *= np.asarray(tint, f32)[None]; return dict(x=x, y=y, z=z, lum=lum, col=col), shares(T, count, e[need] if need < e.size else e[-1])


# --- the young: star by star from each cluster ---
MB = np.array([2.0, 2.4, 3.0, 3.7, 4.6, 5.8, 7.2, 9.0, 11.5, 14.5, 18.5, 24.0, 32.0, 45.0, 65.0, 110.0])          # bins of mass, suns
_m = np.log([2, 2.5, 3, 4, 5, 7, 10, 15, 20, 30, 40, 60, 110]); _t = np.log([1150, 600, 370, 165, 95, 45, 22, 12, 8.5, 5.8, 4.6, 3.6, 3.0]); _v = np.array([1.8, 1.1, 0.5, -0.4, -1.0, -1.9, -2.7, -3.7, -4.3, -4.9, -5.2, -5.6, -6.1])


@nb.njit(inline='always')
def lin(x, xs, ys):
    if x <= xs[0]: return ys[0]
    for i in range(1, xs.size):
        if x < xs[i]: t = (x - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[i - 1] * (1 - t) + ys[i] * t
    return ys[-1]


@nb.njit
def star(m, age, u, g, mm, mt, mv):
    """A star of m suns in a cluster of this age: (V magnitude, V-I, B-V), or magnitude 99 when it has died."""
    lm = math.log(m); T = math.exp(lin(lm, mm, mt)); v = lin(lm, mm, mv)
    if age < T: bv = -0.31 + 0.10 * max(0.0, 2.3 - lm) + 0.12 * max(0.0, 1.2 - lm); return v - 0.9 * (age / T) ** 3, bv * 1.05 + 0.02, bv
    if age > 1.10 * T: return 99.0, 0.0, 0.0
    if m > 25.0 and u > 0.35: return -4.6 + 0.5 * g, -0.1, -0.1          # the heaviest lose their coats: small, hot, faint to the eye
    if m > 25.0 or u < (0.55 if m > 8 else 0.35):           # swollen, still white or blue-white
        return max(v - 1.2 - 1.1 * min(m, 20.0) / 12.0 + 0.5 * g, -9.3), 0.05 + 0.12 * g, 0.03 + 0.1 * g
    r = min(m, 22.0); return -1.0 - 3.6 * math.log(r / 3.3) / math.log(6.0) + 0.45 * g, 2.0 + 0.3 * g, 1.7 + 0.12 * g          # a red giant or supergiant


@nb.njit(inline='always')
def spread(age): return min(0.026 + 0.0015 * age, 0.30)          # how far a loose group's stars stand from its middle (kpc): some 80 pc across when born; at 1.5 km/s they drift apart, until nothing of the group is left


@nb.njit(inline='always')
def veil(age): return 0.35 + 0.65 * min(age / 4.0, 1.0)          # the youngest still shine through the dust they were born in


@nb.njit(parallel=True)
def _young(phase, cx, cy, cz, mass, age, w, seed, vmax, mb, mm, mt, mv, sat, vi0, bv0, core, tight, inv, start, x, y, z, lum, col):
    """phase 0: count; 1: fill. vmax: the faintest V magnitude asked for."""
    n = cx.size; ch = 256; out = np.zeros(n // ch + 2, np.int64); nbin = mb.size - 1
    for q0 in nb.prange(n // ch + 1):
        q = start[q0] if phase else 0; s = 0
        for c in range(q0 * ch, min(n, (q0 + 1) * ch)):
            for b in range(nbin - 1, -1, -1):
                if age[c] > 1.10 * math.exp(lin(math.log(mb[b]), mm, mt)): continue          # all dead
                if lin(math.log(mb[b + 1]), mm, mv) - 3.2 > vmax: break
                e = mass[c] * w[c] * MSUN * 0.01 * ((mb[b] / 8) ** -1.35 - (mb[b + 1] / 8) ** -1.35)
                k = key(seed, 7000 + b, c, 1)
                for a in range(poisson(e, uni(k, 0), gauss(k, 1))):
                    n0 = 3 + 24 * a; p = mb[b] ** -1.35; r = mb[b + 1] ** -1.35; m = (p + (r - p) * uni(k, n0)) ** (-1 / 1.35)
                    V, vi, bv = star(m, age[c], uni(k, n0 + 1), min(max(gauss(k, n0 + 2), -2.0), 2.0), mm, mt, mv)
                    if V > vmax: continue
                    if not phase: s += 1; continue
                    # its place: half of a cluster stands close together, half has spread, in clumps within clumps, more with age
                    sc = core * (0.6 + 0.12 * min(mass[c], 60.0) ** 0.5); wide = inv * spread(age[c]); inn = uni(k, n0 + 4) < (0.6 if uni(key(seed, 7050, c, 0), 0) < tight else 0.04) * math.exp(-age[c] / 60.0)
                    if inn: rr = sc * math.exp(0.5 * gauss(k, n0 + 5)); dx = rr * gauss(k, n0 + 7); dy = rr * gauss(k, n0 + 9); dz = rr * gauss(k, n0 + 11)
                    else:
                        g1 = key(seed, 7100, c, int(6 * uni(k, n0 + 5))); g2 = key(seed, 7200, c, int(24 * uni(k, n0 + 6)))
                        dx = wide * (0.75 * gauss(g1, 0) + 0.45 * gauss(g2, 0) + 0.40 * gauss(k, n0 + 7)); dy = wide * (0.75 * gauss(g1, 2) + 0.45 * gauss(g2, 2) + 0.40 * gauss(k, n0 + 9)); dz = 0.5 * min(wide, 0.05 * inv) * (gauss(g1, 4) + gauss(k, n0 + 11))
                    x[q] = cx[c] + dx; y[q] = cy[c] + dy; z[q] = cz[c] + dz; lum[q] = 10 ** (-0.4 * (V - 4.83)) / LSUN * veil(age[c])
                    col[q, 0] = 10 ** (0.4 * sat * (vi - vi0)); col[q, 1] = 1.0; col[q, 2] = 10 ** (-0.4 * sat * (bv - bv0)); q += 1
        out[q0 + 1] = s
    return out


def young(G, vmax, box=None, weight=None, core=0.0022, tight=0.12):
    """The young stars down to the V magnitude vmax, within the box (kpc)."""
    C = G['C']; f32 = np.float32; ids = None; w = np.ones(C['x'].size, f32) if weight is None else weight.astype(f32); w = w.copy()
    if box is not None: w[~((C['x'] > box[0] - 0.9) & (C['x'] < box[1] + 0.9) & (C['y'] > box[2] - 0.9) & (C['y'] < box[3] + 0.9))] = 0
    a = (C['x'], C['y'], C['z'], C['mass'], C['age'], w, G['K']['seed'] * 1000 + 5000, vmax, MB, _m, _t, _v, SAT, VI0, BV0, core / G['K'].get('unit', 1.0), tight, 1.0 / G['K'].get('unit', 1.0)); e = np.empty(0, f32); e3 = np.empty((0, 3), f32)
    st = np.cumsum(_young(0, *a, np.zeros(1, np.int64), e, e, e, e, e3)); M = int(st[-1]); x, y, z, lum = (np.empty(M, f32) for _ in range(4)); col = np.empty((M, 3), f32); _young(1, *a, st, x, y, z, lum, col)
    return dict(x=x, y=y, z=z, lum=lum, col=col)


def young_colour(age):
    """A cluster's mixed light by its age (million years): B-V, V-I (as measured in real clusters and computed for a mass law of Kroupa's)."""
    a = np.log10(np.maximum(age, 1.0)); return np.interp(a, [0.0, 0.7, 1.0, 1.5, 2.0, 2.5], [-0.22, -0.18, 0.0, -0.02, 0.10, 0.22]), np.interp(a, [0.0, 0.7, 1.0, 1.5, 2.0, 2.5], [-0.20, -0.12, 0.30, 0.20, 0.25, 0.42])


def bound(G, vmax, weight, tight=0.12, keep=0.5, life=250.0, least=300.0):
    """One cluster in eight stays together for some hundred million years: what of its light is not drawn star by star shines as one point, at its place.
    These are the many faint and few bright dots strewn between the arms of every near spiral. -> the points and, for every cluster, the share of its undrawn light they took."""
    C = G['C']; n = C['x'].size; a, tot, sh = young_shares(vmax); s = _tight(n, G['K']['seed'] * 1000 + 5000, tight); f = s * keep * np.exp(-C['age'] / life); l = C['mass'] * weight * MSUN * np.interp(C['age'], a, tot * (1 - sh)) * f
    k = np.nonzero(l > least)[0]; f = np.where(l > least, f, 0).astype(np.float32); bv, vi = young_colour(C['age'][k]); f32 = np.float32
    return dict(x=C['x'][k].astype(f32), y=C['y'][k].astype(f32), z=C['z'][k].astype(f32), lum=(l[k] / LSUN).astype(f32), col=np.stack([10 ** (0.4 * SAT * (vi - VI0)), np.ones_like(bv), 10 ** (-0.4 * SAT * (bv - BV0))], 1).astype(f32)), f


@nb.njit(parallel=True)
def _tight(n, seed, tight):
    out = np.zeros(n, np.float32)
    for c in nb.prange(n): out[c] = 1.0 if uni(key(seed, 7050, c, 0), 0) < tight else 0.0
    return out


def young_shares(vmax, ages=(0.5, 2, 4, 6, 8, 11, 15, 20, 28, 40, 60, 90, 130, 200, 300)):
    """For each age: a cluster's whole light a sun of its mass, and the share of it in stars brighter than vmax."""
    m = np.exp(np.linspace(math.log(0.2), math.log(110), 6000)); dn = 0.01 * 1.35 / 8 * (m / 8) ** -2.35 * np.gradient(m); dn = np.where(m < 0.5, dn * (m / 0.5), dn); tot = []; sh = []
    for t in ages:
        L = np.zeros(m.size); D = np.zeros(m.size)
        for i, mi in enumerate(m):
            if mi < 2: l = 10 ** (-0.4 * (np.interp(mi, [0.2, 0.5, 1, 1.5, 2], [11.5, 9.0, 4.8, 3.0, 1.8]) - 4.83)); L[i] = l; continue
            for u in (0.2, 0.45, 0.8):
                for g in (-1.0, 0.0, 1.0): V, _, _ = star(mi, t, u, g, _m, _t, _v); l = 10 ** (-0.4 * (V - 4.83)) / 9 if V < 90 else 0.0; L[i] += l; D[i] += l * (V < vmax)
        tot.append((L * dn).sum()); sh.append((D * dn).sum() / max((L * dn).sum(), 1e-12))
    return np.array(ages, float), np.array(tot), np.array(sh)


@nb.njit(parallel=True)
def _rest(cx, cy, mass, age, w, seed, ta, tl, ext, x0, y0, half, N, inv, out):
    """The light of a cluster's stars that are not drawn: a few parcels, strewn in the same clumps as its stars."""
    nt = out.shape[0]
    for t in nb.prange(nt):
        for c in range(t, cx.size, nt):
            if w[c] <= 0: continue
            n = min(24, 3 + int(2.0 * mass[c] ** 0.5)); l = mass[c] * w[c] * MSUN * lin(age[c], ta, tl) / n / LSUN * veil(age[c])
            wide = inv * spread(age[c])
            for a in range(n):
                k = key(seed, 7300, c, a); g1 = key(seed, 7100, c, int(6 * uni(k, 0))); g2 = key(seed, 7200, c, int(24 * uni(k, 1)))
                x = cx[c] + wide * (0.75 * gauss(g1, 0) + 0.45 * gauss(g2, 0) + 0.40 * gauss(k, 2)); y = cy[c] + wide * (0.75 * gauss(g1, 2) + 0.45 * gauss(g2, 2) + 0.40 * gauss(k, 4))
                u = (x - x0 + half) / (2 * half) * N - 0.5; v = (y - y0 + half) / (2 * half) * N - 0.5
                if u < 0 or v < 0 or u >= N - 1 or v >= N - 1: continue
                i = int(u); j = int(v); fu = u - i; fv = v - j; out[t, j, i] += l * (1 - fu) * (1 - fv); out[t, j, i + 1] += l * fu * (1 - fv); out[t, j + 1, i] += l * (1 - fu) * fv; out[t, j + 1, i + 1] += l * fu * fv


def rest(G, vmax, weight, box=(0, 0, EXT), N=2048, soft=0.02):
    """The young light not drawn as stars, as a map (light a pixel of the map, in the kit's points a square kpc x 1.8e-5)."""
    C = G['C']; a, tot, sh = young_shares(vmax); out = np.zeros((4, N, N), np.float32)
    _rest(C['x'], C['y'], C['mass'], C['age'], weight.astype(np.float32), G['K']['seed'] * 1000 + 5000, a, tot * (1 - sh), EXT, box[0], box[1], box[2], N, 1.0 / G['K'].get('unit', 1.0), out)
    from scipy import ndimage as ndi
    return (ndi.gaussian_filter(out.sum(0), soft / (2 * box[2]) * N) * (1.8e-5 / (2 * box[2] / N) ** 2)).astype(np.float32)
