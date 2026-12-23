# The picture as an app could afford it:  python3 cheap.py <galaxy>
#   the gas as four numbers a cell (column, height, depth, the glow's column) in place of the volume; a ray's steps placed by where the sheet lies, each step's dust and light in closed form; each star's dust the same way; no gas lifted above the layer.
import sys, time, math, numpy as np, numba as nb; from PIL import Image
import cam8, make7, make8, light8
from cam8 import bil
R2 = 2 ** 0.5
@nb.njit(inline='always')
def gm(a, b, s):          # the mean of a bell of depth s (area one) between two heights
    d = b - a
    if abs(d) < 0.02 * s: u = 0.5 * (a + b) / s; return math.exp(-0.5 * u * u) / (2.5066 * s)
    return 0.5 * (math.erf(b / (s * 1.41421)) - math.erf(a / (s * 1.41421))) / d
@nb.njit(inline='always')
def sm2(a, b, h):         # the same for the stars' law (sech squared, area 2h taken out)
    d = b - a
    if abs(d) < 0.02 * h: c = 1 / math.cosh(0.5 * (a + b) / h); return c * c / (2 * h)
    return 0.5 * (math.tanh(b / h) - math.tanh(a / h)) / d
@nb.njit(parallel=True, fastmath=True)
def march(W, H, cam, zw, old2d, mid2d, midh, haze, stream, thin, thinh, hcol, scol, P, oldcol, oldout, bulgecol, hiia, hiib, KAP, ko, km, kh, ky, C, Z, S, CG, A, s0, cnt, cap, wisp, lift):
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
            x = ox + t * dx; y = oy + t * dy; z = oz + t * dz; w = bil(zw, x, y, ext); g0 = z - bil(Z, x, y, ext); first = True; n = 0
            while t < t1:
                m = math.sqrt(x * x + y * y + z * z / (q * q)); ds = min((A * abs(g0) + s0) / (abs(dz) + 0.05), 0.25 * m + 0.03, 2.0, cap + 6.0 * max(abs(g0) - 0.25, 0.0))
                if first: ds *= 0.3 + 0.7 * jit; first = False
                x2 = x + ds * dx; y2 = y + ds * dy; z2 = z + ds * dz; w2 = bil(zw, x2, y2, ext); g2 = z2 - bil(Z, x2, y2, ext); xm = 0.5 * (x + x2); ym = 0.5 * (y + y2); zm = 0.5 * (z + z2); RR = xm * xm + ym * ym; m = math.sqrt(RR + zm * zm / (q * q)); n += 1
                a = z - w; b1 = z2 - w2; e = bil(old2d, xm, ym, ext) * (0.78 * sm2(a, b1, hzo) + 0.22 * sm2(a, b1, 0.9)); eb = 0.0; en = Ln * math.exp(-min(m / rn, 60.0))
                if RR < 196.0:
                    eb = bil(mid2d, xm, ym, ext)
                    if eb > 1e-4: eb *= sm2(z, z2, bil(midh, xm, ym, ext))
                wo = min(max((math.sqrt(RR) - r0) / r1, 0.0), 1.0)
                j0 = e * ko[0] * (oldcol[0] * (1 - wo) + oldout[0] * wo) + eb * km[0] * bulgecol[0] + en * bulgecol[0]; j1 = e * ko[1] * (oldcol[1] * (1 - wo) + oldout[1] * wo) + eb * km[1] * bulgecol[1] + en * bulgecol[1]; j2 = e * ko[2] * (oldcol[2] * (1 - wo) + oldout[2] * wo) + eb * km[2] * bulgecol[2] + en * bulgecol[2]
                rho = 0.0; g = 0.0; sd = bil(S, xm, ym, ext)
                if min(abs(g0), abs(g2)) < 4.5 * sd or g0 * g2 < 0:
                    rho = bil(C, xm, ym, ext) * gm(g0, g2, sd); g = bil(CG, xm, ym, ext) * gm(g0, g2, sd * 0.70711)
                    if g > 0: rho *= 1.0 - 0.75 * g / (g + 6.0)
                if lift and abs(0.5 * (a + b1)) < 0.96 and RR < 400: rho += cam8.lifted(wisp, xm, ym, 0.5 * (a + b1))
                a0 = math.exp(-rho * KAP[0] * ds); a1 = math.exp(-rho * KAP[1] * ds); a2 = math.exp(-rho * KAP[2] * ds)
                w0 = T0 * ds * (0.5 + 0.5 * a0); w1 = T1 * ds * (0.5 + 0.5 * a1); wb = T2 * ds * (0.5 + 0.5 * a2)
                L0 += w0 * j0; L1 += w1 * j1; L2 += wb * j2
                if min(abs(a), abs(b1)) < 0.4 or a * b1 < 0:
                    v = bil(haze, xm, ym, ext) * gm(a, b1, 0.09); b2 = 2.4 * ky * bil(stream, xm, ym, ext) * gm(a, b1, 0.035)
                    N0 += w0 * (kh[0] * v * hcol[0] + b2 * scol[0]); N1 += w1 * (kh[1] * v * hcol[1] + b2 * scol[1]); N2 += wb * (kh[2] * v * hcol[2] + b2 * scol[2])
                    v = bil(thin, xm, ym, ext) * gm(a, b1, thinh); M0 += w0 * v * hiia[0]; M1 += w1 * v * hiia[1]; M2 += wb * v * hiia[2]
                if g > 0: f = g / (g + 25.0); M0 += w0 * g * (hiia[0] * (1 - f) + hiib[0] * f); M1 += w1 * g * (hiia[1] * (1 - f) + hiib[1] * f); M2 += wb * g * (hiia[2] * (1 - f) + hiib[2] * f)
                T0 *= a0; T1 *= a1; T2 *= a2; t += ds; x = x2; y = y2; z = z2; w = w2; g0 = g2
                if T1 < 1e-4 and T0 < 1e-4: break
            cnt[j, i] = n
            out[j, i, 0, 0] = L0; out[j, i, 0, 1] = L1; out[j, i, 0, 2] = L2; out[j, i, 1, 0] = N0; out[j, i, 1, 1] = N1; out[j, i, 1, 2] = N2; out[j, i, 2, 0] = M0; out[j, i, 2, 1] = M1; out[j, i, 2, 2] = M2; out[j, i, 3, 0] = T0; out[j, i, 3, 1] = T1; out[j, i, 3, 2] = T2
    return out
@nb.njit(parallel=True, fastmath=True)
def project(W, H, cam, zw, sx, sy, sz, KAP, warp, us, vs, wt, att, C, Z, S, A, s0, cnt, cap, wisp, lift):
    ext = 20.0; F = cam[12]
    for k in nb.prange(sx.shape[0]):
        x = sx[k]; y = sy[k]; z = sz[k]
        if warp: z += bil(zw, x, y, ext)
        rx = x - cam[0]; ry = y - cam[1]; rz = z - cam[2]; d = rx * cam[9] + ry * cam[10] + rz * cam[11]; s = F / d
        us[k] = cam[14] + s * (rx * cam[3] + ry * cam[4] + rz * cam[5]) - 0.5; vs[k] = cam[15] - s * (rx * cam[6] + ry * cam[7] + rz * cam[8]) - 0.5; wt[k] = s * s; cnt[k] = 0
        if d < 1.0 or us[k] < 1 or vs[k] < 1 or us[k] >= W - 2 or vs[k] >= H - 2: wt[k] = 0.0; continue
        nn = 1.0 / math.sqrt(rx * rx + ry * ry + rz * rz); dx = -rx * nn; dy = -ry * nn; dz = -rz * nn; tau = 0.0; g0 = z - bil(Z, x, y, ext); n = 0
        while True:
            if x * x + y * y > 384.0 or (abs(z) > (1.0 if lift else 0.35) and z * dz > 0): break
            ds = min((A * abs(g0) + s0) / (abs(dz) + 0.05), 2.0, cap + 6.0 * max(abs(g0) - 0.25, 0.0)); x2 = x + ds * dx; y2 = y + ds * dy; z2 = z + ds * dz; g2 = z2 - bil(Z, x2, y2, ext); xm = 0.5 * (x + x2); ym = 0.5 * (y + y2); sd = bil(S, xm, ym, ext); n += 1
            if min(abs(g0), abs(g2)) < 4.5 * sd or g0 * g2 < 0: tau += bil(C, xm, ym, ext) * gm(g0, g2, sd) * ds
            if lift: tau += cam8.lifted(wisp, xm, ym, 0.5 * (z + z2) - bil(zw, xm, ym, ext)) * ds
            x = x2; y = y2; z = z2
            if tau > 14 or (g2 * dz > 0 and abs(g2) > 3.5 * sd and not lift) or (lift and z2 * dz > 0 and abs(z2) > 1.0): break
            g0 = g2
        cnt[k] = n; att[k, 0] = math.exp(-tau * KAP[0]); att[k, 1] = math.exp(-tau * KAP[1]); att[k, 2] = math.exp(-tau * KAP[2])
if __name__ == '__main__':
    g = sys.argv[1]; G = cam8.load(g); G['K'] = {**G['K'], **make7.F7, **cam8.F8, **light8.L8, **G.get('own', {})}; light8.light8(G, G['K']); cam8.pink_law(G); keep = {}
    zs, ws = make8.slices(G['dust'].shape[0]); zs = zs.astype(np.float32); ws = ws.astype(np.float32); v = G['dust']; C = np.tensordot(ws, v, 1); q = np.maximum(C, 1e-6); m = np.tensordot(ws * zs, v, 1) / q; S = np.sqrt(np.maximum(np.tensordot(ws * zs * zs, v, 1) / q - m * m, 1e-5)).astype(np.float32); CG = np.tensordot(ws, G['hii'], 1).astype(np.float32); C = C.astype(np.float32)
    N = C.shape[0]; ax = (np.arange(N) + 0.5) / N * 40 - 20; import glx; X, Y = np.meshgrid(ax, ax); Z = m + G['dmid'] + glx.sample(G['zw'].astype(np.float32), X, Y, mode='nearest'); Z = Z.astype(np.float32); X = Y = None; print('four numbers a cell, %d cells a side; depth %.0f pc, height %.0f to %.0f pc'%(N, 1000 * np.median(S[C > 0.3 * np.median(C)]), *(1000 * np.percentile(Z[C > 0.3 * np.median(C)], [5, 95]))), flush=True)
    m8, p8 = cam8.march8, cam8.project; how = {}; seen = {}
    def march_(W, H, cam, zw, old2d, mid2d, midh, dust, hii, wisp, dustf, hiif, fmid, on, box, haze, stream, thin, thinh, hcol, scol, P, oldcol, oldout, bulgecol, hiia, hiib, KAP, ko, km, kh, ky, fine):
        cnt = np.zeros((H, W), np.int32); t = time.time(); o = march(W, H, cam, zw, old2d, mid2d, midh, haze, stream, thin, thinh, hcol, scol, P, oldcol, oldout, bulgecol, hiia, hiib, KAP, ko, km, kh, ky, C, Z, S, CG, how['A'], how['s0'], cnt, how['cap'], wisp, how['lift']); seen['ray'] = cnt; seen['t_ray'] = time.time() - t; return o
    def project_(W, H, cam, zw, sx, sy, sz, dust, wisp, dustf, fmid, on, box, KAP, warp, us, vs, wt, att, fine):
        cnt = np.zeros(sx.shape[0], np.int32); t = time.time(); project(W, H, cam, zw, sx, sy, sz, KAP, warp, us, vs, wt, att, C, Z, S, how['B'], how['s1'], cnt, how['cap'], wisp, how['lift']); seen.setdefault('star', []).append(cnt[cnt > 0]); seen['t_star'] = seen.get('t_star', 0) + time.time() - t
    base = {}
    for A, s0, B, s1, cap, lift in (None,) * 6, (0.35, 0.010, 0.35, 0.010, 0.10, True), (0.35, 0.010, 0.35, 0.010, 0.10, False), (0.6, 0.020, 0.6, 0.020, 0.15, False), (0.6, 0.020, 1.0, 0.040, 0.20, True):
        for n, lat in (('first view', 28), ('edge on', 2), ('from above', 90)):
            cam = cam8.camera(lat, -60 if lat < 90 else 180, 0.0 if lat < 90 else 0.153); seen.clear(); how.update(A=A, s0=s0, B=B, s1=s1, cap=cap, lift=lift); cam8.march8, cam8.project = (m8, p8) if A is None else (march_, project_); L = cam8.expose(G, cam, 1916, 1118, lambda *a: None, 1.0, keep); im = cam8.develop(L, cam, {}, 7); f = im.astype(float); tag = 'full' if A is None else '%g_%g_%d' % (A, cap, lift)
            Image.fromarray(im).save(cam8.O + 'cheap_%s_%s.png' % (n.replace(' ', '-'), tag))
            if A is None: base[n] = f; continue
            on = base[n].mean(2) > 25; d = np.abs(f - base[n]).mean(2); r = seen['ray']; r = r[r > 0]; s = np.concatenate(seen['star'])
            print('A %g, first %.0f pc, none over %.0f pc, %s lifted gas; %s: a ray takes %.0f (nine in ten under %.0f, most %d), %.0f million in all, %.1f s; a star %.1f readings (nine in ten under %.0f, most %d), %.0f million, %.1f s; difference on the galaxy mean %.2f, ninety-ninth hundredth %.1f; light %.1f against %.1f' % (A, 1000 * s0, 1000 * cap, 'with' if lift else 'without', n, np.median(r), np.percentile(r, 90), r.max(), r.sum() / 1e6, seen['t_ray'], s.mean(), np.percentile(s, 90), s.max(), s.sum() / 1e6, seen['t_star'], d[on].mean(), np.percentile(d[on], 99), f[on].mean(), base[n][on].mean()), flush=True)
