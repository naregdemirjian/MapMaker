# Round 7: the app's own camera (src/space/space-view.ts): the eye stands three radii off (radius 60,000 light-years), at a longitude
# and a latitude above the plane; the wheel narrows its field. True perspective. Every star is drawn from stars8's one catalogue,
# in its own place; the sky behind is fixed on the sphere. Nothing is drawn by lot for a picture.
#   python3 cam8.py <galaxy> <tag> [lat=28 lon=-60 zoom=0 tx=0 ty=0 tz=0 half=0 N=2048 layers=0 W= H=] [key=value ...]
#   half > 0: finer dust and pink for that much of the galaxy round the target (kpc); further off the whole galaxy's
import sys, os, math, pickle, time, numpy as np, numba as nb
from scipy import ndimage as ndi
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'kit4'))
import look4, make7, make8, stars8, sky8, light8, tone8, tone9
from make5 import glx
from stars8 import key, uni
from PIL import Image
shot3 = look4.shot3; dustat = glx.dustat; bil = glx.bil; O = look4.O

RAD = 60000 * 0.000306601                               # 60,000 light-years in kpc
SB = 45.3                                                # what shows as light 1: 45 Suns a square parsec
KAP8 = np.array([0.594, 1.0, 1.335], np.float32)          # dust's own reddening (Cardelli and others 1989); ten photographs' dark threads dim red 0.66 and blue 1.25 times as much as green, ours 0.62 and 1.15
P_ = {k: stars8.shown(*v) for k, v in stars8.POP.items()}
# the glow of hydrogen: its red line (with nitrogen's), against its blue-green one with oxygen's, and its two blue ones: 3.9 : 2.1 : 1.3, the red line laid on three times
# over as photographers do; shown by the same rule as the stars (a half power); a little of its stars' own light comes with it. Thin gas glows redder.
HIIB = np.array([1.0, 0.53, 0.56], np.float32); HIIA = np.array([1.0, 0.45, 0.49], np.float32)
if stars8.SAT == 1.0: HIIB = np.array([1.0, 0.28, 0.31], np.float32); HIIA = np.array([1.0, 0.21, 0.23], np.float32)          # true colours (tone9): the lines' own ratio, a little of the stars' light with it
GAINS = dict(stars=2.4, hii=2.2)
# The camera takes hydrogen's red line through a narrow filter of its own and lays it into the red, as Hubble's press pictures do: with it M51, M83, NGC 1300 and NGC 2841 are pink over
# 2.2, 1.3, 0.6 and 0.4 % of their discs, without it M101, NGC 4414, NGC 7038 and IC 1954 over 0.0 to 0.15 %. LINE: Suns of red light for one Sun of stars born a year (Kennicutt 1998, nitrogen's line beside
# it) through a filter 121 A wide (Hubble's present one). SEEN: what is not hidden (1.3 magnitudes). THIN: the share (six parts in ten) that comes not from knots but from thin gas along the arms: over blue starlight it is lavender.
LINE = 1.26e41 * 1.4 / 121 / 4.3e29; SEEN = 0.30; THIN = 0.6; THIN_L = (0.25, 0.75); THIN_H = 0.12; THIN_FULL = 0.5
CAM8 = dict(wb=(1.0, 1.0, 1.0), toe=0.45, hl=0.75, psf=0.45, knee=0.6, ex=0.0, arms=1.27, hold=0.33, hold_b0=2.0, hold_rad=60, pure=(0.35, 0.2), vivid=-1.0)          # ex=0: the camera sets itself, so that the arms' broad light comes to `arms`; vivid: how much more strongly than the broad light single stars show their own colours (-1: by how near the eye is)
A = dict(lat=28.0, lon=-60.0, zoom=0.0, tx=0.0, ty=0.0, tz=0.0, half=0.0, N=2048, layers=0, fine=1.0, W=1916, H=1118, crop=None, dist=15.0)
F8 = dict(old_deep=-2.6, mid_deep=-2.6, v_deep=-2.0, deeper=0.0, w_old=1.0, w_mid=1.0, w_young=2.2, young_out=(19.5, 8.0), scat=0.5, scat_L=(0.03, 0.11), scat_ref=1.0)          # scat: the share of the young stars' light that dust near them throws about: a glow round them, as far as scat_L (kpc), most where gas is


def camera(lat, lon, zoom, target=(0, 0, 0), W=1916, H=1118, crop=None, dist=15.0):
    """dist: how many radii off the eye stands (15, a long lens, settled by the parent session; the app now has 3; the size at the middle stays). crop: (x, y) of a smaller window's corner in the whole picture; its size is asked for where the light is gathered."""
    p, y = math.radians(lat), math.radians(lon); toc = np.array([math.cos(p) * math.cos(y), math.cos(p) * math.sin(y), math.sin(p)]); fwd = -toc
    right = np.array([-math.sin(y), math.cos(y), 0.0]); up = np.cross(right, fwd); D = dist * RAD; focal = min(W, H) * 0.46 / RAD * 2 ** zoom * D
    return np.concatenate([np.array(target, float) + toc * D, right, up, fwd, [focal, D / focal, W / 2 - (crop[0] if crop else 0), H / 2 - (crop[1] if crop else 0)]]).astype(np.float64)


@nb.njit(inline='always')
def two(fine, whole, x, y, z, b, on):
    """The dust (or glow) at a place: the finer box where there is one, the whole galaxy's elsewhere. on: the finer box is asked, z is then the height over its sheet."""
    if on: return sheetat(fine, x - b[0], y - b[1], z, b[2])
    return dustat(whole, x, y, z, 20.0)


@nb.njit(inline='always')
def inside(x, y, b): return abs(x - b[0]) < 0.985 * b[2] and abs(y - b[1]) < 0.985 * b[2]


ZA = 0.006; ZT = 0.40; ASH = math.asinh(ZT / ZA)
@nb.njit(inline='always')
def sheetat(vol, x, y, z, ext):
    """A close view's gas: its slices follow the sheet and are thin in its middle (make8.slices)."""
    NZ = vol.shape[0]; N = vol.shape[1]; u = (x + ext) / (2 * ext) * N - 0.5; v = (y + ext) / (2 * ext) * N - 0.5; t = (math.asinh(z / ZA) / ASH + 1.0) * 0.5 * NZ - 0.5
    if u < 0 or v < 0 or t < 0 or u >= N - 1 or v >= N - 1 or t >= NZ - 1: return 0.0
    i = int(u); j = int(v); l = int(t); fu = u - i; fv = v - j; ft = t - l; a = vol[l]; b = vol[l + 1]
    return (1 - ft) * ((a[j, i] * (1 - fu) + a[j, i + 1] * fu) * (1 - fv) + (a[j + 1, i] * (1 - fu) + a[j + 1, i + 1] * fu) * fv) + ft * ((b[j, i] * (1 - fu) + b[j, i + 1] * fu) * (1 - fv) + (b[j + 1, i] * (1 - fu) + b[j + 1, i + 1] * fu) * fv)


@nb.njit(inline='always')
def lifted(vol, x, y, z):
    """The gas lifted above the layer, in its own taller box (make8.wisps)."""
    NZ = vol.shape[0]; N = vol.shape[1]; u = (x + 20.0) / 40.0 * N - 0.5; v = (y + 20.0) / 40.0 * N - 0.5; t = (z + 0.96) / 1.92 * NZ - 0.5
    if u < 0 or v < 0 or t < 0 or u >= N - 1 or v >= N - 1 or t >= NZ - 1: return 0.0
    i = int(u); j = int(v); l = int(t); fu = u - i; fv = v - j; ft = t - l; a = vol[l]; b = vol[l + 1]
    return (1 - ft) * ((a[j, i] * (1 - fu) + a[j, i + 1] * fu) * (1 - fv) + (a[j + 1, i] * (1 - fu) + a[j + 1, i + 1] * fu) * fv) + ft * ((b[j, i] * (1 - fu) + b[j, i + 1] * fu) * (1 - fv) + (b[j + 1, i] * (1 - fu) + b[j + 1, i + 1] * fu) * fv)


@nb.njit(parallel=True, fastmath=True)
def march8(W, H, cam, zw, old2d, mid2d, midh, dust, hii, wisp, dustf, hiif, fmid, on, box, haze, stream, thin, thinh, hcol, scol, P, oldcol, oldout, bulgecol, hiia, hiib, KAP, ko, km, kh, ky, fine):
    out = np.zeros((H, W, 4, 3), np.float32); ext = 20.0
    hzo, Ln, rn, r0, r1 = P; F = cam[12]; q = 0.75; s0 = min(max(0.0008, 0.35 * cam[13]), 0.003)
    for j in nb.prange(H):
        for i in range(W):
            px = i - cam[14] + 0.5; py = cam[15] - j - 0.5
            dx = cam[9] * F + px * cam[3] + py * cam[6]; dy = cam[10] * F + px * cam[4] + py * cam[7]; dz = cam[11] * F + px * cam[5] + py * cam[8]
            nn = 1.0 / math.sqrt(dx * dx + dy * dy + dz * dz); dx *= nn; dy *= nn; dz *= nn; ox = cam[0]; oy = cam[1]; oz = cam[2]
            b = ox * dx + oy * dy + oz * dz; c = ox * ox + oy * oy + oz * oz - 26.0 * 26.0; disc = b * b - c
            out[j, i, 3, 0] = 1.0; out[j, i, 3, 1] = 1.0; out[j, i, 3, 2] = 1.0
            if disc <= 0: continue
            sq = math.sqrt(disc); t = max(-b - sq, 0.0); t1 = -b + sq
            h = (i * 374761393 + j * 668265263) & 0x7fffffff; h = (h ^ (h >> 13)) * 1274126177 & 0x7fffffff; jit = (h & 0xffff) / 65536.0
            T0 = 1.0; T1 = 1.0; T2 = 1.0; first = True
            L0 = 0.0; L1 = 0.0; L2 = 0.0; M0 = 0.0; M1 = 0.0; M2 = 0.0; N0 = 0.0; N1 = 0.0; N2 = 0.0
            while t < t1:
                x = ox + t * dx; y = oy + t * dy; z = oz + t * dz; R2 = x * x + y * y; az = abs(z); m = math.sqrt(R2 + z * z / (q * q))
                if az < 1.0: ds = min(0.012 / (abs(dz) + 0.08), 0.09) * fine
                else: ds = max(0.03, 0.3 * (az - 0.95) / (abs(dz) + 1e-3)); ds = min(ds, 1.0)
                ds = min(ds, 0.12 * m + 0.02); f1 = on and az < 0.8 and inside(x, y, box)
                if f1: ds = min(ds, (0.3 * abs(z - bil(zw, x, y, ext) - bil(fmid, x - box[0], y - box[1], box[2])) + s0) / (abs(dz) + 0.25))
                if first: t += ds * jit; first = False; x = ox + t * dx; y = oy + t * dy; z = oz + t * dz; R2 = x * x + y * y; m = math.sqrt(R2 + z * z / (q * q)); az = abs(z)
                e = 0.0; zl = z
                if az < 5.0 and R2 < ext * ext:
                    zl = z - bil(zw, x, y, ext)
                    sz = 1.0 / math.cosh(zl / hzo); s2z = 1.0 / math.cosh(zl / 0.9)
                    e = bil(old2d, x, y, ext) * (0.78 * sz * sz / (2 * hzo) + 0.22 * s2z * s2z / 1.8)
                eb = 0.0; en = Ln * math.exp(-min(m / rn, 60.0))
                if R2 < 196.0 and az < 4.0:                            # the bar's and the bulge's body
                    eb = bil(mid2d, x, y, ext)
                    if eb > 1e-4: hb = bil(midh, x, y, ext); cz = 1.0 / math.cosh(z / hb); eb = eb * cz * cz / (2 * hb)
                wo = min(max((math.sqrt(R2) - r0) / r1, 0.0), 1.0)
                j0 = e * ko[0] * (oldcol[0] * (1 - wo) + oldout[0] * wo) + eb * km[0] * bulgecol[0]; j1 = e * ko[1] * (oldcol[1] * (1 - wo) + oldout[1] * wo) + eb * km[1] * bulgecol[1]; j2 = e * ko[2] * (oldcol[2] * (1 - wo) + oldout[2] * wo) + eb * km[2] * bulgecol[2]
                j0 += en * bulgecol[0]; j1 += en * bulgecol[1]; j2 += en * bulgecol[2]
                rho = 0.0; g = 0.0
                if abs(zl) < 0.42 and R2 < ext * ext:
                    f1 = on and inside(x, y, box); zf = zl - bil(fmid, x - box[0], y - box[1], box[2]) if f1 else zl; rho = two(dustf, dust, x, y, zf, box, f1); g = two(hiif, hii, x, y, zf, box, f1)
                if g > 0: rho *= 1.0 - 0.75 * g / (g + 6.0)          # where gas glows, its stars' light and wind have cleared most of the dust
                if abs(zl) < 0.96 and R2 < ext * ext: rho += lifted(wisp, x, y, zl)
                a0 = math.exp(-rho * KAP[0] * ds); a1 = math.exp(-rho * KAP[1] * ds); a2 = math.exp(-rho * KAP[2] * ds)
                w0 = T0 * ds * (0.5 + 0.5 * a0); w1 = T1 * ds * (0.5 + 0.5 * a1); w2 = T2 * ds * (0.5 + 0.5 * a2)
                L0 += w0 * j0; L1 += w1 * j1; L2 += w2 * j2
                if abs(zl) < 0.36 and R2 < ext * ext:                 # the haze of stars of 0.3 to 1 billion years, 90 pc thick; the young stars too faint to part, 35 pc (at 60 every cluster's rest stood up as a hair)
                    n = bil(haze, x, y, ext) * math.exp(-0.5 * (zl / 0.09) ** 2) / 0.2256; b2 = 2.4 * ky * bil(stream, x, y, ext) * math.exp(-0.5 * (zl / 0.035) ** 2) / 0.08773
                    N0 += w0 * (kh[0] * n * hcol[0] + b2 * scol[0]); N1 += w1 * (kh[1] * n * hcol[1] + b2 * scol[1]); N2 += w2 * (kh[2] * n * hcol[2] + b2 * scol[2])
                if abs(zl) < 4 * thinh and R2 < ext * ext:            # hydrogen's thin glow along the arms
                    n = bil(thin, x, y, ext) * math.exp(-0.5 * (zl / thinh) ** 2) / (2.5066 * thinh); M0 += w0 * n * hiia[0]; M1 += w1 * n * hiia[1]; M2 += w2 * n * hiia[2]
                if g > 0:                      # thin glow rose, dense glow salmon
                    f = g / (g + 25.0)
                    M0 += w0 * g * (hiia[0] * (1 - f) + hiib[0] * f); M1 += w1 * g * (hiia[1] * (1 - f) + hiib[1] * f); M2 += w2 * g * (hiia[2] * (1 - f) + hiib[2] * f)
                T0 *= a0; T1 *= a1; T2 *= a2; t += ds
                if T1 < 1e-4 and T0 < 1e-4: break
            out[j, i, 0, 0] = L0; out[j, i, 0, 1] = L1; out[j, i, 0, 2] = L2; out[j, i, 1, 0] = N0; out[j, i, 1, 1] = N1; out[j, i, 1, 2] = N2; out[j, i, 2, 0] = M0; out[j, i, 2, 1] = M1; out[j, i, 2, 2] = M2
            out[j, i, 3, 0] = T0; out[j, i, 3, 1] = T1; out[j, i, 3, 2] = T2
    return out


@nb.njit(parallel=True, fastmath=True)
def project(W, H, cam, zw, sx, sy, sz, dust, wisp, dustf, fmid, on, box, KAP, warp, us, vs, wt, att, fine):
    """Each star's place in the picture, how strongly it shines there (as one over the square of its distance), what the dust before it leaves."""
    ext = 20.0; F = cam[12]; s0 = min(max(0.0008, 0.35 * cam[13]), 0.003)
    for k in nb.prange(sx.shape[0]):
        x = sx[k]; y = sy[k]; z = sz[k]
        if warp: z += bil(zw, x, y, ext)
        rx = x - cam[0]; ry = y - cam[1]; rz = z - cam[2]; d = rx * cam[9] + ry * cam[10] + rz * cam[11]; s = F / d
        us[k] = cam[14] + s * (rx * cam[3] + ry * cam[4] + rz * cam[5]) - 0.5; vs[k] = cam[15] - s * (rx * cam[6] + ry * cam[7] + rz * cam[8]) - 0.5; wt[k] = s * s
        if d < 1.0 or us[k] < 1 or vs[k] < 1 or us[k] >= W - 2 or vs[k] >= H - 2: wt[k] = 0.0; continue
        nn = 1.0 / math.sqrt(rx * rx + ry * ry + rz * rz); dx = -rx * nn; dy = -ry * nn; dz = -rz * nn          # toward the eye
        tau = 0.0; d0 = min(0.012 / (abs(dz) + 0.08), 0.09) * fine; ju = uni(key(7, k, 0, 0), 0); t = 0.0; first = True
        while True:
            xx = x + t * dx; yy = y + t * dy; zz = z + t * dz
            if xx * xx + yy * yy > ext * ext or (abs(zz) > 1.4 and zz * dz > 0): break
            zl = zz - bil(zw, xx, yy, ext); f1 = on and inside(xx, yy, box); zf = zl - bil(fmid, xx - box[0], yy - box[1], box[2]) if f1 else zl; ds = min(d0, (0.3 * abs(zf) + s0) / (abs(dz) + 0.25)) if f1 else d0
            if first: first = False; t = ds * ju; continue
            if abs(zl) < 0.42: tau += two(dustf, dust, xx, yy, zf, box, f1) * ds
            if abs(zl) < 0.96: tau += lifted(wisp, xx, yy, zl) * ds
            t += ds
            if tau > 14: break
        att[k, 0] = math.exp(-tau * KAP[0]); att[k, 1] = math.exp(-tau * KAP[1]); att[k, 2] = math.exp(-tau * KAP[2])


@nb.njit(inline='always')
def cub(t):
    t = abs(t); return 1 + t * t * (1.5 * t - 2.5) if t < 1 else 2 + t * (-4 + t * (2.5 - 0.5 * t)) if t < 2 else 0.0


@nb.njit(fastmath=True)
def splat(us, vs, wt, lum, col, att, out):
    """Each star on the picture as a finer picture of it, made smaller, would show it: crisp (a cubic with faint shoulders)."""
    H, W, _ = out.shape; a = np.empty(4); b = np.empty(4)
    for k in range(us.shape[0]):
        if wt[k] <= 0: continue
        i = int(us[k]); j = int(vs[k]); fu = us[k] - i; fv = vs[k] - j; l = lum[k] * wt[k]
        if i < 1 or j < 1 or i > W - 3 or j > H - 3: continue
        for q in range(4): a[q] = cub(fu + 1 - q); b[q] = cub(fv + 1 - q)
        c0 = l * col[k, 0] * att[k, 0]; c1 = l * col[k, 1] * att[k, 1]; c2 = l * col[k, 2] * att[k, 2]
        for q in range(4):
            for p in range(4): w = a[p] * b[q]; out[j + q - 1, i + p - 1, 0] += w * c0; out[j + q - 1, i + p - 1, 1] += w * c1; out[j + q - 1, i + p - 1, 2] += w * c2


def footprint(cam, W, H, pad=0.8):
    """The part of the galaxy's plane in the picture, as a box (kpc), or None for all of it."""
    P = []
    for u in np.linspace(0, W, 9):
        for v in np.linspace(0, H, 9):
            d = cam[9:12] * cam[12] + (u - cam[14]) * cam[3:6] + (cam[15] - v) * cam[6:9]
            for z in (-0.5, 0.5):
                t = (z - cam[2]) / d[2] if abs(d[2]) > 1e-9 else -1
                if t <= 0: return None
                P.append((cam[0] + t * d[0], cam[1] + t * d[1]))
    P = np.array(P); return (P[:, 0].min() - pad, P[:, 0].max() + pad, P[:, 1].min() - pad, P[:, 1].max() + pad)


def tint_old(x, y, d):
    """The old light's own colour, from the middle outward (older and richer in metals within), as march8 has it."""
    wo = np.clip((np.hypot(x, y) - 0.3 * d['hR']) / (3.3 * d['hR']), 0, 1)[:, None]; return (P_['old_in'][None] * (1 - wo) + P_['old_out'][None] * wo).astype(np.float32)


def depths(K, pc):
    """How faint a star each kind is drawn, for a pixel of so many parsecs: where it is a seventh of what shines behind it in a pixel; from afar as far as it makes grain."""
    d = K['deeper']; return max(K['old_deep'], 2.78 - 5 * math.log10(pc)) + d, max(K['mid_deep'], 2.78 - 5 * math.log10(pc)) + d, max(K['v_deep'], 3.64 - 5 * math.log10(pc)) + d


def stars(G, K, deep, box=None):
    """The catalogue's stars down to these depths, and the light that is left over as haze (the same for every view that asks as deep)."""
    d = G['d']; N = G['old2d'].shape[0]; un = K.get('unit', 1.0); cell2 = (2 * 20.0 / N * 1000 * un) ** 2; od, md, vd = deep;          # un: true kpc to a unit of the plan (kinds8): a small galaxy has fewer stars, each brighter against it
    f32 = np.float32; pops = {}; C = G['C']; ro, rf = K['young_out']; w = make7.sm((ro - np.hypot(C['x'], C['y'])) / rf) * K['w_young']
    s, so = stars8.field(G, (G['old2d'] * (cell2 * K['w_old'])).astype(f32), 1, stars8.OLD, stars8.old_count, od, (1, 1, 1), box, (d['hz_old'], 0.9, 0.22)); s['col'] *= tint_old(s['x'], s['y'], d); pops['old'] = (s, True)
    s, sb = stars8.field(G, (G['mid2d'] * (cell2 * K['w_old'])).astype(f32), 3, stars8.OLD, stars8.old_count, od, P_['bulge'], box, (0.0, 0.0, 0.0), G['midh']); pops['body'] = (s, False)
    s, sm = stars8.field(G, (G['haze'] * (cell2 * K['w_mid'])).astype(f32), 2, stars8.MID, stars8.mid_count, md, P_['mid'], box, (-0.09, -0.09, 0.0)); pops['mid'] = (s, True)
    pops['young'] = (stars8.young(G, vd, box, w), True); s, took = stars8.bound(G, vd, w); pops['bound'] = (s, True); rest = stars8.rest(G, vd, w * (1 - took)); sc = K['scat']
    if sc > 0:                               # what the drawn stars lose to the dust about them comes back as a glow (all of the galaxy's stars, whatever the view asks for)
        a = pops['young'][0] if box is None else stars8.young(G, vd, None, w); M = rest.shape[0]; c = 40.0 / M; g = glx.splat2d(M, a['x'], a['y'], a['lum']) * (1.8e-5 / c ** 2); q = sum(ndi.gaussian_filter(g, l / c) for l in K['scat_L']) / len(K['scat_L'])
        s = G['sig']; s = s.reshape(M, s.shape[0] // M, M, s.shape[1] // M).mean((1, 3)) if s.shape[0] >= M else ndi.zoom(s, M / s.shape[0], order=1); s = ndi.gaussian_filter(s, 0.02 / c); m = np.median(s[q > np.percentile(q, 80)]) * K['scat_ref']; q *= s / (s + m)
        rest = rest + (q * (sc * g.sum() / max(q.sum(), 1e-9))).astype(f32); pops['young'][0]['lum'] *= f32(1 - sc)
    rest = ndi.gaussian_filter(rest, 0.025 * rest.shape[0] / 40.0)
    if un != 1:
        rest = rest / f32(un * un)
        for s, _ in pops.values(): s['lum'] /= f32(un * un)
    return pops, (1 - so * K['w_old'], 1 - sb * K['w_old'], (1 - sm * K['w_mid']) / SB), rest


def expose(G, cam, W, H, log=lambda *a: None, fine=1.0, keep=None):
    """keep: a dict in which the stars are kept for the next view (then all of the galaxy's, not only those in sight)."""
    t = time.time(); d = G['d']; K = {**F8, **G['K']}; pc = cam[13] * 1000 * K.get('unit', 1.0); deep = depths(K, pc); one = 1.8e-5 * GAINS['stars']                             # a point of lum 1, seen at one kpc a pixel: this much light
    zw = G['zw'].astype(np.float32); on = 'dbox' in G; b = np.array(G.get('dbox', (0, 0, 20.0)), np.float32); df = G['dust'] if on else np.zeros((2, 4, 4), np.float32); hf = G['hii'] if on else df; dw = G['dust0'] if on else G['dust']; hw = G['hii0'] if on else G['hii']; wi = G.get('wisp', np.zeros((2, 4, 4), np.float32)); fm = G['dmid'] if on else np.zeros((4, 4), np.float32)
    if keep is None: S = stars(G, K, deep, footprint(cam, W, H))
    else: S = keep[deep] if deep in keep else keep.setdefault(deep, stars(G, K, deep))
    pops, left, rest = S; log('stars: old %d body %d mid %d young %d, down to %.1f %.1f %.1f; %.0f s' % (*[pops[k][0]['x'].size for k in ('old', 'body', 'mid', 'young')], *deep, time.time() - t)); t = time.time()
    rn = K['heart_len']; P = np.array([d['hz_old'], K['heart_lum'] / 1e6 * d['bulge'] / 0.12 / (8 * math.pi * rn ** 3 * 0.75), rn, 0.3 * d['hR'], 3.3 * d['hR']], np.float64)          # the heart: so many Suns, in an egg-shaped exponential
    m = march8(W, H, cam, zw, G['old2d'], G['mid2d'], G['midh'], dw, hw, wi, df, hf, fm, on, b, G['haze'], rest, (G['thin'] / np.float32(max(G['pink_k'], 1e-9))) if 'thin' in G else np.zeros((4, 4), np.float32), THIN_H / K.get('unit', 1.0), P_['mid'], P_['young'], P, P_['old_in'], P_['old_out'], P_['bulge'], HIIA, HIIB, KAP8, *left, 1.0, fine); log('march %.0f s' % (time.time() - t)); t = time.time()
    L = dict(old=m[:, :, 0] / np.float32(SB), young=m[:, :, 1], pink=m[:, :, 2] * (G['pink_k'] if 'pink_k' in G else GAINS['hii']), through=m[:, :, 3], pc=pc)
    for k, (s, warp) in pops.items():
        n = s['x'].size; us, vs, wt = (np.empty(n, np.float32) for _ in range(3)); att = np.zeros((n, 3), np.float32); project(W, H, cam, zw, s['x'], s['y'], s['z'], dw, wi, df, fm, on, b, KAP8, warp, us, vs, wt, att, min(fine, 1.0))
        a = np.zeros((H, W, 3), np.float32); splat(us, vs, wt, s['lum'] * np.float32(one), s['col'], att, a); L[k + '_p'] = a
    log('points %.0f s' % (time.time() - t)); return L


def develop(L, cam, c, seed, front=True, only=None):
    """The picture from the light: the stars' blur, the sky, then the tone curve of round 3 with the bright middle held back (tone8)."""
    use = only or [k for k in ('old', 'young', 'pink', 'old_p', 'body_p', 'mid_p', 'young_p', 'bound_p') if k in L]; z = np.zeros_like(L['old']); lin = sum((L[k] for k in use if k[-2:] != '_p'), z); pts = sum((L[k] for k in use if k[-2:] == '_p'), z)
    own = c.pop('own', 1) if c else 1; c0 = dict(c); c = {**shot3.CAM, **look4.DEV4, **CAM8, **c}; H, W = z.shape[:2]
    if front:
        if 'sky' not in L: L['sky'] = sky8.sky(cam, W, H, seed, L['through'])
        pts = pts + L['sky']
    if own:
        lv = tone8.arms(sum(L[k] for k in L if k not in ('through', 'sky', 'pc')).mean(2), (L['young'] + L['young_p'] + L['pink']).mean(2)); im = tone9.develop(lin, pts, seed, c0, lv); print('held back above the arms: %.2f' % tone9.develop.s); return im
    if c['ex'] == 0: c['ex'] = c['arms'] / tone8.arms(sum(L[k] for k in L if k not in ('through', 'sky', 'pc')).mean(2), (L['young'] + L['young_p'] + L['pink']).mean(2))
    if c['vivid'] < 0: c['vivid'] = 0.8 * min(max(math.log2(16.0 / float(L.get('pc', cam[13] * 1000))) / 3, 0), 1)
    return tone8.develop(lin, pts, seed, c)


def pink_law(G):
    """The pink's strength by law, for every kind of galaxy: for one sun's worth of stars born a year hydrogen's red line gives 1.26e41 erg a second (Kennicutt 1998),
    nitrogen's beside it four tenths more. Half of what is seen comes from the knots, half from thin gas as far as their light reaches (THIN_L, kpc), most where gas is."""
    K = G['K']; u = K.get('unit', 1.0); C = G['C']; h = G['hii']; NZ, N, _ = h.shape; ws = make8.slices(NZ)[1] if 'dbox' in G else np.full(NZ, 2 * glx.ZH / NZ); cell = 2000.0 * (G['dbox'][2] if 'dbox' in G else 20.0) / N * u; ro, rf = K.get('young_out', F8['young_out']); w = make7.sm((ro - np.hypot(C['x'], C['y'])) / rf) * K.get('w_young', F8['w_young'])
    born = float((C['mass'] * w)[C['age'] < 10].sum() * stars8.MSUN / 1e7); have = sum(float(h[l].sum(dtype=np.float64)) * ws[l] for l in range(NZ)) * SB * cell ** 2; light = LINE * SEEN * born; G['pink_k'] = (1 - THIN) * light / max(have, 1e-9)
    if 'dbox' in G and (G['dbox'][2] < 20 or 'dust0' not in G): return born
    n = 2; M = N // n; c = 40.0 / M; few = lambda v: sum(v[l].astype(np.float32) * np.float32(ws[l]) for l in range(NZ)).reshape(M, n, M, n).mean((1, 3)); q = few(h); s = few(G['dust']); q = sum(ndi.gaussian_filter(q, l / u / c) for l in THIN_L) / len(THIN_L)          # the light that reaches a place
    on = q > np.percentile(q, 85); q = q / (q + THIN_FULL * np.median(q[on])) * s / (s + np.median(s[on]));          # thin gas takes up only so much of it, and glows where there is gas: along the arms, in the gas's own threads
    G['thin'] = (q * (THIN * light / (max(float(q.sum()), 1e-9) * SB * (1000.0 * c * u) ** 2))).astype(np.float32); return born


def whole(G, N=3072):
    """The whole galaxy's gas and glow laid the way a close view's are: one thin waving sheet, in cells of 13 pc. Then it is packed small for keeping."""
    G['K'] = {**G['K'], **G.get('own', {}), 'leaf_sub': 2}; G = near(G, 0.0, 0.0, 20.0, N); G['K']['leaf_sub'] = 3; G.pop('_maps', None); G.pop('hbox', None)
    for k in ('dust', 'hii', 'dust0', 'hii0'): G[k] = G[k].astype(np.float16)
    G['own'] = {**G['own'], 'pk_ref': G['K']['pk_ref'], 'pk_gain': G['K']['pk_gain']}; G.pop('_rich', None); return G


def load(name):
    G = pickle.load(open(O + 'G3_%s.pkl' % name, 'rb'))
    for k in ('dust', 'hii', 'dust0', 'hii0'):
        if k in G and G[k].dtype == np.float16: G[k] = G[k].astype(np.float32)
    return G


def near(G, x, y, half, N):
    """A closer view: finer gas for this part. Its slices are thinner, so its gas is denser: the pink, which goes with the density squared, is told so."""
    make7.patch(); K = {**make8.F9, **G['K']}; dw, hw = (G['dust0'], G['hii0']) if 'dust0' in G else (G['dust'], G['hii']); G = dict(G); G['K'] = K; K['leafy'] = 1; v, sig = make8.dust8(G, (x, y, half), N); M = dw.shape[1]; g = lambda q: int(np.clip((q + 20.0) / 40.0 * M, 0, M)); old = dw[:, g(y - half):g(y + half), g(x - half):g(x + half)]
    ws = make8.slices(v.shape[0])[1].astype(np.float32); f = float(np.tensordot(ws, v * v, 1).sum(dtype=np.float64) / np.tensordot(ws, v, 1).sum(dtype=np.float64)) / float((old.astype(np.float64) ** 2).sum() / old.sum(dtype=np.float64)); K['pk_ref'] = K['pk_ref'] * f; K['pk_gain'] = K['pk_gain'] * f; print('the finer gas is %.1f times as dense where it is' % f, flush=True)
    G['dust'] = v; G['hii'] = make7.pink7(G, sig, (x, y, half), N); G['dbox'] = G['hbox'] = (x, y, half); G['dust0'], G['hii0'] = dw, hw; return G


def main(name, tag, kv):
    a = dict(A); c = {}; gk = {}
    for s in kv:
        k, v = s.split('=', 1); v = eval(v); (a if k in a else gk if k in make7.F7 or k in F8 or k in light8.L8 else c)[k] = v
    G = load(name); G['K'] = {**G['K'], **make7.F7, **F8, **light8.L8, **G.get('own', {}), **gk}; light8.light8(G, G['K']); born = pink_law(G); print('%.2f suns of stars born a year; pink as the law gives, %.2f times as laid' % (born, G['pink_k']))
    if a['half'] > 0: G = near(G, a['tx'], a['ty'], a['half'], a['N'])
    cam = camera(a['lat'], a['lon'], a['zoom'], (a['tx'], a['ty'], a['tz']), a['W'], a['H'], a['crop'], a['dist']); log = lambda *x: print(*x, flush=True)
    if a['crop']: a['W'], a['H'] = a['crop'][2:]          # a window of the whole picture, for quick trials
    L = expose(G, cam, a['W'], a['H'], log, a['fine']); np.savez(O + 'L8_%s_%s.npz' % (name, tag), cam=cam, **L); im = develop(L, cam, c, G['K']['seed']); Image.fromarray(im).save(O + tag + '.jpg', quality=92); return im, L, cam, c, a, G


if __name__ == '__main__':
    t = time.time(); name, tag = sys.argv[1:3]; im, L, cam, c, a, G = main(name, tag, sys.argv[3:])
    if a['layers']:
        for n, only in (('old', ('old', 'old_p', 'body_p')), ('young', ('young', 'pink', 'mid_p', 'young_p'))): Image.fromarray(develop(L, cam, c, 7, only=only)).save(O + tag + '_' + n + '.jpg', quality=92)
    if a['lat'] == 90 and a['half'] == 0:
        import look6; print(look6.amounts(im))
    print(tag, 'photographed in %.0f s' % (time.time() - t))
