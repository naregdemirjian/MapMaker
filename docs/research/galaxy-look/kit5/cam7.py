# Round 6: kit3's camera (glx3.march, shot3.expose) with two changes: the glowing gas is a cloud in three dimensions,
# marched with the dust (it was a flat blurred map: discs from above, drips when tilted); and old light and glowing gas
# are gathered apart in ONE march (kit4 marched three times). The tone curve is look4's, unchanged.
#   python3 cam7.py <galaxy> <tag> [incl=0 az=180 h=36 tx=0 ty=0 half=0 N=2048 layers=0 W= H=] [old= stars= hii= gains] [camera key=value]
#   half > 0: finer parcels and smaller flows for that much of the galaxy round the target (kpc)
import sys, os, math, pickle, time, numpy as np, numba as nb
from scipy import ndimage as ndi
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'kit4'))
import look4, make7, sky7
from make5 import glx
shot3 = look4.shot3; shot3.glx.front_sky = sky7.front_sky; dustat = glx.dustat; bil = glx.bil


@nb.njit(parallel=True, fastmath=True)
def march7(W, H, cam, zw, old2d, dust, hii, haze, stream, hcw, hcb, P, oldcol, bulgecol, hiia, hiib, KAP, dbox, hbox):
    out = np.zeros((H, W, 3), np.float32); pink = np.zeros((H, W, 3), np.float32); hz = np.zeros((H, W, 3), np.float32); ext = 20.0
    hzo, Lb, rb, q, Ld, Lbar, bl, bax, cb, sb, Ln, rn, bz = P
    for j in nb.prange(H):
        for i in range(W):
            px = (i - W / 2 + 0.5) * cam[12]; py = (H / 2 - j - 0.5) * cam[12]
            ox = cam[0] + px * cam[3] + py * cam[6]; oy = cam[1] + px * cam[4] + py * cam[7]; oz = cam[2] + px * cam[5] + py * cam[8]
            dx, dy, dz = cam[9], cam[10], cam[11]
            b = ox * dx + oy * dy + oz * dz; c = ox * ox + oy * oy + oz * oz - 26.0 * 26.0; disc = b * b - c
            if disc <= 0: continue
            sq = math.sqrt(disc); t = -b - sq; t1 = -b + sq
            h = (i * 374761393 + j * 668265263) & 0x7fffffff; h = (h ^ (h >> 13)) * 1274126177 & 0x7fffffff; jit = (h & 0xffff) / 65536.0
            T0 = 1.0; T1 = 1.0; T2 = 1.0; first = True
            L0 = 0.0; L1 = 0.0; L2 = 0.0; M0 = 0.0; M1 = 0.0; M2 = 0.0; N0 = 0.0; N1 = 0.0; N2 = 0.0
            while t < t1:
                x = ox + t * dx; y = oy + t * dy; z = oz + t * dz; R2 = x * x + y * y; az = abs(z); m = math.sqrt(R2 + z * z / (q * q))
                if az < 1.3: ds = min(0.012 / (abs(dz) + 0.08), 0.09)
                else: ds = max(0.03, 0.3 * (az - 1.25) / (abs(dz) + 1e-3)); ds = min(ds, 1.0)
                ds = min(ds, 0.12 * m + 0.02)
                if first: t += ds * jit; first = False; x = ox + t * dx; y = oy + t * dy; z = oz + t * dz; R2 = x * x + y * y; m = math.sqrt(R2 + z * z / (q * q)); az = abs(z)
                e = 0.0; zl = z
                if az < 5.0 and R2 < ext * ext:
                    zl = z - bil(zw, x, y, ext)
                    sz = 1.0 / math.cosh(zl / hzo); s2z = 1.0 / math.cosh(zl / 0.9)
                    e = Ld * bil(old2d, x, y, ext) * (0.78 * sz * sz / (2 * hzo) + 0.22 * s2z * s2z / 1.8)
                eb = Lb * (1.0 + (m / rb) ** 2) ** -1.6 * math.exp(-(m / (9 * rb)) ** 2); en = Ln * (1.0 + (m / rn) ** 2) ** -1.5
                if Lbar > 0:
                    xb = cb * x + sb * y; yb = -sb * x + cb * y; s2 = (abs(xb) / bl) ** 2.4 + (abs(yb) / (bl * bax)) ** 2
                    if s2 < 60:
                        hb = bz * (0.5 + 0.7 * math.exp(-(xb / (0.4 * bl)) ** 2)); cz = 1.0 / math.cosh(z / hb)
                        eb += Lbar * 1.9 * math.exp(-2.1 * s2 ** 0.45) * cz * cz * 0.2 / hb
                wo = 0.7 * min(max((math.sqrt(R2) - 2.5) / 9.0, 0.0), 1.0)
                j0 = e * (oldcol[0] * (1 - wo) + 0.74 * wo) + eb * bulgecol[0]; j1 = e * (oldcol[1] * (1 - wo) + 0.87 * wo) + eb * bulgecol[1]; j2 = e * (oldcol[2] * (1 - wo) + 1.0 * wo) + eb * bulgecol[2]
                gold = math.exp(-R2 / 9.0); j1 *= 1 + 0.03 * gold; j2 *= 1 - 0.14 * gold; j0 += en; j1 += 0.95 * en; j2 += 0.87 * en          # the heart is whiter than the bulge round it
                rho = 0.0; g = 0.0
                if abs(zl) < 0.42 and R2 < ext * ext:
                    rho = dustat(dust, x - dbox[0], y - dbox[1], zl, dbox[2]); g = dustat(hii, x - hbox[0], y - hbox[1], zl, hbox[2])
                a0 = math.exp(-rho * KAP[0] * ds); a1 = math.exp(-rho * KAP[1] * ds); a2 = math.exp(-rho * KAP[2] * ds)
                w0 = T0 * ds * (0.5 + 0.5 * a0); w1 = T1 * ds * (0.5 + 0.5 * a1); w2 = T2 * ds * (0.5 + 0.5 * a2)
                L0 += w0 * j0; L1 += w1 * j1; L2 += w2 * j2
                if abs(zl) < 0.36 and R2 < ext * ext:                 # the haze of older stars, 90 pc thick
                    n = bil(haze, x, y, ext) * math.exp(-0.5 * (zl / 0.09) ** 2) / 0.2256; b2 = bil(stream, x, y, ext) * math.exp(-0.5 * (zl / 0.06) ** 2) / 0.1504
                    k = min(max((math.sqrt(R2) - 3.0) / 6.0, 0.0), 1.0); k = k * k * (3 - 2 * k)
                    N0 += w0 * n * (hcw[0] * (1 - k) + hcb[0] * k) + w0 * b2 * 0.74; N1 += w1 * n * (hcw[1] * (1 - k) + hcb[1] * k) + w1 * b2 * 0.88; N2 += w2 * n * (hcw[2] * (1 - k) + hcb[2] * k) + w2 * b2
                if g > 0:                      # thin glow rose, dense glow salmon
                    f = g / (g + 25.0)
                    M0 += w0 * g * (hiia[0] * (1 - f) + hiib[0] * f); M1 += w1 * g * (hiia[1] * (1 - f) + hiib[1] * f); M2 += w2 * g * (hiia[2] * (1 - f) + hiib[2] * f)
                T0 *= a0; T1 *= a1; T2 *= a2; t += ds
                if T1 < 1e-4 and T0 < 1e-4: break
            out[j, i, 0] = L0; out[j, i, 1] = L1; out[j, i, 2] = L2; pink[j, i, 0] = M0; pink[j, i, 1] = M1; pink[j, i, 2] = M2; hz[j, i, 0] = N0; hz[j, i, 1] = N1; hz[j, i, 2] = N2
    return out, pink, hz


HIIA = np.array([1.0, 0.47, 0.88], np.float32); HIIB = np.array([1.0, 0.58, 0.72], np.float32)          # so that, seen through its own dust, it has the reference's measured tones
SOFT_LEAST = 0.012                                      # close in, the light of the many faint stars runs together over 12 pc
GAINS = dict(old=0.45, stars=2.4, hii=1.6)
KAP7 = np.array([0.60, 1.0, 1.38], np.float32)           # Hubble's red is a deep red (F814W) that dust dims less: dust reads brown, not black
CAM7 = dict(toe=0.45, hl=0.75, psf=0.5)                            # a faint sky, as photographs have; the brightest light goes to white
BULGE = np.array([1.0, 0.85, 0.56], np.float32)
A = dict(incl=0.0, az=180, h=36.0, tx=0.0, ty=0.0, half=0.0, N=2048, layers=0, W=1916, H=1118, sharp=2.0, clip=300.0, over=1.0, soft=0.04)


def expose(G, incl=0, az=180, h=36, W=1916, H=1118, target=(0, 0, 0), sharp=1.3, clip=300.0, over=30.0, softk=0.045):
    camv, W, H = glx.camera(incl=incl, az=az, width_kpc=h * W / H, W=W, H=H, target=target); d = G['d']; scale = camv[12]
    K = G['K']; P = np.array([d['hz_old'], 2.2 * d['bulge'] * K['heart_wide'], d['bulge_r'], d['bulge_q'], 1.3 * 1.6, 1.6 * d['bar'] * K['bar_k'], d['bar_len'], d['bar_axis'], math.cos(math.radians(d['bar_angle'])), math.sin(math.radians(d['bar_angle'])), 5.5 * d['bulge'] * K['heart'], K['heart_r'], 0.45], np.float32)
    db = np.array(G.get('dbox', (0, 0, 20.0)), np.float32); hb = np.array(G.get('hbox', (0, 0, 20.0)), np.float32)
    hc = G.get('haze_col', (np.ones(3, np.float32),) * 2)
    old, pink, hz = march7(W, H, camv, G['zw'], G['old2d'], G['dust'], G['hii'], G.get('haze', np.zeros((4, 4), np.float32)), G.get('stream', np.zeros((4, 4), np.float32)), hc[0], hc[1], P, glx.OLDCOL, BULGE, HIIA, HIIB, KAP7, db, hb)
    if K.get('light_grain', 0) > 0:           # no light of stars is smooth: it is grain, the more so the fewer stars make it (as one over the root of the light)
        rn = np.random.default_rng(K['seed'] * 1000 + 91)
        for im, k in ((old, 1.0), (hz, GAINS['stars'] / GAINS['old'])):
            n = ndi.gaussian_filter(rn.standard_normal((H, W)).astype(np.float32), 0.5); im *= np.exp(np.minimum(K['light_grain'] * np.sqrt(1.6 / np.maximum(k * im.mean(2), 1e-3)), 0.16) * n / n.std())[..., None]
    s = G['stars']; lum = np.minimum(s['lum'], clip); soft = lum < over * min(1.0, h / 36) ** sharp; o = []          # the nearer the view, the fainter the stars it parts from the glow
    for sel in (soft, ~soft):
        a = np.zeros((H, W, 3), np.float32); glx.points(W, H, camv, G['zw'], s['x'][sel], s['y'][sel], s['z'][sel], lum[sel] * (1.8e-5 / (scale * scale)), s['col'][sel], G['dust'], 1.0, KAP7, a, db); o.append(a)
    sp = max(0.5, max(softk * h / 36, SOFT_LEAST) / scale)                # the soft mottle follows the view's nearness
    z = np.zeros_like(old); return dict(old=old, old_p=z, hii=pink, hii_p=z, stars=hz + ndi.gaussian_filter(o[0], (sp, sp, 0)), stars_p=o[1])


def seed(a):
    """Another piece of sky behind every view (one sky behind two pictures was noticed)."""
    return 7 + int(abs(a['incl'] * 7 + (a['az'] - 180) * 13 + (a['h'] - 36) * 101 + a['tx'] * 1700 + a['ty'] * 2900)) % 100003


def main(name, tag, kv):
    a = dict(A); g = {}; c = dict(CAM7); gk = {}
    for s in kv:
        k, v = s.split('=', 1); v = eval(v); (a if k in a else g if k in GAINS else gk if k in make7.F7 else c)[k] = v
    G = pickle.load(open(look4.O + 'G3_%s.pkl' % name, 'rb')); G['K'] = {**G['K'], **make7.F7, **G.get('own', {}), **gk}          # a kept galaxy seen with the kit's settings of today
    if 'light' in G: make7.relight(G, G['K'])
    if a['half'] > 0: G = make7.local(G, a['tx'], a['ty'], a['half'], a['N'])
    if 'light' in G: make7.restar(G, G['K'], a['h'], (a['tx'], a['ty'], max(1.0, a['W'] / a['H']) * a['h'] / 2 / max(math.cos(math.radians(a['incl'])), 0.3)) if a['h'] < 20 else None)
    L = expose(G, a['incl'], a['az'], a['h'], a['W'], a['H'], (a['tx'], a['ty'], 0), a['sharp'], a['clip'], a['over'], a['soft']); np.savez(look4.O + 'L4_%s_%s.npz' % (name, tag), **L)
    im, _ = look4.dev(name, tag, {**GAINS, **g}, c, '_' + tag, seed(a)); return im, g, c, a


if __name__ == '__main__':
    t = time.time(); name, tag = sys.argv[1:3]; im, g, c, a = main(name, tag, sys.argv[3:])
    if a['layers']:
        look4.dev(name, tag + '_old', {**GAINS, **g, 'stars': 0, 'hii': 0}, c, '_' + tag, seed(a)); look4.dev(name, tag + '_young', {**GAINS, **g, 'old': 0}, c, '_' + tag, seed(a))
    if a['incl'] == 0 and a['h'] == 36:
        import look6; print(look6.amounts(im))
    print(tag, 'photographed in %.0f s' % (time.time() - t))
