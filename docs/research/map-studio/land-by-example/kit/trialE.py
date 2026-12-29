# Trial E: one invented land from far away to very close. One build (planet 11's continent A, first pieces of 1,280 km, rule
# 'scale'); then windows inside it are laid from the very same real places, by the same recipe (place, turning, cut, height
# factor), at 1 km, 100 m and 30 m, from the Terrain Tiles the app's Earth map itself draws. No new choice is made.
#   python3 -I kit/trialE.py build            the build, kept in LBE_OUT; a picture of it with the pieces' borders
#   python3 -I kit/trialE.py win <name> <row> <col> <size in 10 km cells> <cells across> [...]
# D4038's pictures: win z2b 0 320 96 960  z3b 61.2 362.2 9.6 960  z4c 65.36 367.76 2.88 960   (stretched too far: z3a 85.2 375.2 9.6 960)
import sys, os, math, time, pickle
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, dress2 as D, earth10 as E, shade, tiles
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image, ImageDraw
OUT = os.environ.get('LBE_OUT', 'out').rstrip('/') + '/'; V = OUT
SIG, B, O, C, HALF = 20, 128, 32, 16, 1500; KEPT = V + 'E-build.pkl'

def build():
    src, cen = [], {}
    for lo, la in E.centres():
        if la >= 60 and -65 < lo < -15: continue
        S = E.local(lo, la, HALF)
        if float((S > 0).mean()) >= 0.12: src.append((f'{lo:.0f},{la:.0f}', S)); cen[f'{lo:.0f},{la:.0f}'] = (lo, la)
    lib = D.library(src, SIG, B, C); picks, keep = [], []
    P = np.fromfile(OUT + 'p11-A.f32', np.float32).reshape(496, 496)
    H, G = D.dress(P, lib, SIG, B, O, C, mode='scale', picks=picks, keep=keep)
    L = {s[0]: s[2] for s in lib[0] if s[0] in set(p[2] for p in picks)}
    pickle.dump(dict(H=H, G=G, picks=picks, keep=keep, L=L, cen=cen), open(KEPT, 'wb'))
    im = shade.shade(H, 10.0).resize((H.shape[1] * 2, H.shape[0] * 2), 3); d = ImageDraw.Draw(im)
    for by, bx, name, y, x, o, _ in picks:
        d.rectangle([bx * 2, by * 2, (bx + B) * 2, (by + B) * 2], outline=(255, 255, 0)); d.text((bx * 2 + 6, by * 2 + 6), f'{name} o{o} ({by},{bx})', fill=(255, 255, 0))
    im.save(V + 'E-build-grid.png'); shade.shade(H, 10.0).resize((H.shape[1] * 2, H.shape[0] * 2), 3).save(V + 'E-build.png')
    print('built', H.shape, len(picks), 'pieces of', len(L), 'regions')
    for p in picks: print('  ', p[:6])

def sample(plon, plat, cell_km):
    """Real heights at these places, at about this cell size, from the Terrain Tiles (averaged first where the tiles are finer)."""
    latm = float(plat.mean()); z = 5
    while z < 12 and 40075.0 * math.cos(math.radians(latm)) / 2 ** z / 256 > cell_km * 1.05: z += 1
    m = 0.02 + 4 * cell_km / 111.2; mc = m / max(0.05, math.cos(math.radians(latm)))
    H2, lo, la = tiles.get(float(plon.min()) - mc, float(plon.max()) + mc, float(plat.min()) - m, float(plat.max()) + m, z); n = 2 ** z
    native = 40075.0 * math.cos(math.radians(latm)) / n / 256
    if cell_km > 1.5 * native: H2 = gaussian_filter(H2, 0.5 * cell_km / native)
    fx = ((plon + 180) / 360 * n - (lo[0] + 180) / 360 * n) * 256
    ty = (1 - np.arcsinh(np.tan(np.radians(plat))) / np.pi) / 2 * n; ty0 = (1 - math.asinh(math.tan(math.radians(la[0]))) / math.pi) / 2 * n
    return map_coordinates(H2, [(ty - ty0) * 256, fx], order=3 if native > cell_km else 1, mode='nearest').astype(np.float32), z, native

def window(K, y0, x0, size, N):
    """A window of the build (its corner and size in the build's 10 km cells) laid N cells across from the same real places."""
    H, G, picks, keep, L, cen = (K[k] for k in ('H', 'G', 'picks', 'keep', 'L', 'cen'))
    out = np.zeros((N, N), np.float32); done = np.zeros((N, N), bool); used = []; f = (np.arange(N) + 0.5) * size / N; fy, fx = y0 + f, x0 + f
    for (by, bx, name, y, x, o, _), w in zip(picks, keep):
        ri, ci = np.nonzero((fy >= by) & (fy < by + B))[0], np.nonzero((fx >= bx) & (fx < bx + B))[0]
        if not len(ri) or not len(ci): continue
        FI, FJ = np.meshgrid(fy[ri] - by - 0.5, fx[ci] - bx - 0.5, indexing='ij')            # where in the piece as laid (cells from its first cell's middle)
        u = (np.arange(B) + 0.5) * 10.0; Ek, Nk = np.meshgrid(-HALF + x * 10 + u, HALF - y * 10 - u)
        Et, Nt = D.turn(Ek, D.ORI[o]), D.turn(Nk, D.ORI[o])                                  # kilometres in the real region's own frame, as the piece is laid
        lin = lambda T: T[0, 0] + (T[1, 0] - T[0, 0]) * FI + (T[0, 1] - T[0, 0]) * FJ
        lo0, la0 = cen[name]; pla = la0 + lin(Nt) / 111.2; plo = lo0 + lin(Et) / (111.2 * np.maximum(0.05, np.cos(np.radians(pla))))
        R, z, native = sample(plo, pla, size * 10.0 / N)
        l = D.turn(L[name][y:y + B, x:x + B], D.ORI[o]); Gb = G[by:by + B, bx:bx + B]
        g = np.clip((np.abs(Gb) + 150.0) / (np.abs(l) + 150.0), 0.4, 2.5).astype(np.float32)
        gv = map_coordinates(g, [FI, FJ], order=1, mode='nearest'); wv = map_coordinates(np.asarray(w, np.float32), [FI, FJ], order=1, mode='nearest')
        sl = np.ix_(ri, ci); wv = np.where(done[sl], wv, 1.0); out[sl] = out[sl] * (1 - wv) + R * gv * wv; done[sl] = True
        used.append((name, o, z, round(native * 1000), round(float(pla.mean()), 2), round(float(plo.mean()), 2), round(float(gv.mean()), 2), round(float(wv.mean()), 2)))
    return out, used

if sys.argv[1] == 'build': build()
else:
    K = pickle.load(open(KEPT, 'rb')); a = sys.argv[2:]
    for i in range(0, len(a), 5):
        name, y0, x0, size, N = a[i], float(a[i + 1]), float(a[i + 2]), float(a[i + 3]), int(a[i + 4]); t0 = time.time()
        h, used = window(K, y0, x0, size, N); cell = size * 10.0 / N
        print(f'{name}: {size * 10:.0f} km at {cell * 1000:.0f} m cells, laid in {time.time() - t0:.1f} s; land {float((h > 0).mean()):.3f}; heights {float(h.min()):.0f} to {float(h.max()):.0f} m; slopes {D.slopes(h, cell)}')
        for u in used: print('    piece', u)
        h.tofile(V + f'E-{name}.f32'); shade.shade(h, cell).save(V + f'E-{name}.png')
