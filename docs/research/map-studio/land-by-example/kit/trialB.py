# Trial B: "follow down". The country layer is laid at 10 km (rule 'scale'); then, for a window of 960 km, the very same real
# places are laid again at 1 km: same pieces, same turnings, same cuts, same height factor. No new choice is made.
#   python3 -I kit/trialB.py <row> <col>     (the window's corner in the build's 10 km cells; D4038's picture: 112 208)
import sys, os, math, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, dress2 as D, earth10 as E, shade, rivers, tiles
from scipy.ndimage import zoom, map_coordinates, gaussian_filter
V = os.environ.get('LBE_OUT', 'out').rstrip('/') + '/'
SIG, B, O, C = 10, 64, 16, 8; lon, lat = 15.0, 42.0; Y0, X0, WN = int(sys.argv[1]), int(sys.argv[2]), 96; F = 10
P = E.local(lon, lat, 2480); src = []; cen = {}
for lo, la in E.centres():
    if E.far(lon, lat, lo, la) <= 5000 or (la >= 60 and -65 < lo < -15): continue
    S = E.local(lo, la, 1000)
    if float((S > 0).mean()) >= 0.12: src.append((f'{lo:.0f},{la:.0f}', S)); cen[f'{lo:.0f},{la:.0f}'] = (lo, la)
lib = D.library(src, SIG, B, C); picks, keep = [], []
H, G = D.dress(P, lib, SIG, B, O, C, mode='scale', picks=picks, keep=keep)
byname = {s[0]: s for s in lib[0]}

def sample(plon, plat, z):
    """Real heights at these places, from the Terrain Tiles at zoom z (smoothed to 1 km cells first)."""
    H2, lo, la = tiles.get(float(plon.min()) - 0.3, float(plon.max()) + 0.3, float(plat.min()) - 0.3, float(plat.max()) + 0.3, z); n = 2 ** z
    native = 40075.0 * math.cos(math.radians(float(plat.mean()))) / n / 256
    if 1.0 > 1.5 * native: H2 = gaussian_filter(H2, 0.5 / native)
    fx = ((plon + 180) / 360 * n - (lo[0] + 180) / 360 * n) * 256
    ty = (1 - np.arcsinh(np.tan(np.radians(plat))) / np.pi) / 2 * n; ty0 = (1 - math.asinh(math.tan(math.radians(la[0]))) / math.pi) / 2 * n
    return map_coordinates(H2, [(ty - ty0) * 256, fx], order=1, mode='nearest').astype(np.float32)

def up(a): return zoom(a, F, order=1, mode='nearest', grid_mode=True)
fine = np.zeros((WN * F, WN * F), np.float32); done = np.zeros(fine.shape, bool); t0 = time.time(); used = []
for (by, bx, name, y, x, o, _), w in zip(picks, keep):
    r0, r1, c0, c1 = max(by, Y0), min(by + B, Y0 + WN), max(bx, X0), min(bx + B, X0 + WN)
    if r0 >= r1 or c0 >= c1: continue
    lo0, la0 = cen[name]; u = (np.arange(B * F) + 0.5) / F * 10.0                       # km within the block, in the source's own frame
    Ekm, Nkm = np.meshgrid(-1000 + x * 10 + u, 1000 - y * 10 - u)
    Ekm, Nkm = D.turn(Ekm, D.ORI[o]), D.turn(Nkm, D.ORI[o])                              # the block as it is laid on the map
    sl = (slice((r0 - by) * F, (r1 - by) * F), slice((c0 - bx) * F, (c1 - bx) * F))
    pla = la0 + Nkm[sl] / 111.2; plo = lo0 + Ekm[sl] / (111.2 * np.maximum(0.05, np.cos(np.radians(pla))))
    R = sample(plo, pla, 8 if abs(la0) < 30 else 7)
    _, Dc, Lc, _ = byname[name]; l = D.turn(Lc[y:y + B, x:x + B], D.ORI[o]); Gb = G[by:by + B, bx:bx + B]
    g = np.clip((np.abs(Gb) + 150.0) / (np.abs(l) + 150.0), 0.4, 2.5)
    gu, wu = up(g)[sl], up(w)[sl]; dst = (slice((r0 - Y0) * F, (r1 - Y0) * F), slice((c0 - X0) * F, (c1 - X0) * F))
    wu = np.where(done[dst], wu, 1.0); fine[dst] = fine[dst] * (1 - wu) + R * gu * wu; done[dst] = True; used.append(name)
print('fine window laid in', round(time.time() - t0, 1), 's from', len(used), 'pieces of', len(set(used)), 'real regions:', sorted(set(used)))
coarse = H[Y0:Y0 + WN, X0:X0 + WN]; cu = zoom(coarse, F, order=3)
u = (np.arange(WN * F) + 0.5) / F * 10.0; Ekm, Nkm = np.meshgrid(-2480 + X0 * 10 + u, 2480 - Y0 * 10 - u)
pla = lat + Nkm / 111.2; plo = lon + Ekm / (111.2 * np.maximum(0.05, np.cos(np.radians(pla)))); truth = sample(plo, pla, 7)
for name, a in (('truth', truth), ('coarse', cu), ('fine', fine)):
    Z, acc = rivers.run(a[::2, ::2]) if False else rivers.run(a)
    print(f'  {name:7s} land {float((a > 0).mean()):.3f}  slopes {D.slopes(a)}  hollows {rivers.hollows(a, Z)}  pools {D.pools(a, 1.0)}', flush=True)
    shade.shade(a, 1.0).save(V + f'B-{name}.png'); a.astype(np.float32).tofile(V + f'B-{name}.f32')
    if name != 'coarse': rivers.draw(shade.shade(a, 1.0), acc, a).save(V + f'B-{name}-rivers.png')
shade.shade(H, 10.0).resize((992, 992), 3).save(V + 'B-whole.png')
