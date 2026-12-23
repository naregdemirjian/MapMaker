# The proof of the making: a galaxy made by the app's own code (stages/whole.js, with clear=0) photographed by the study's camera (cheap8's rays and readings,
# cam8's stars, tone9's developing), as the study's accepted pictures were:   python3 picture.py <folder of the made galaxy> <K_<name>.json of the kit's galaxy of that kind> <out> [view ...]
#   views: above, first, side, aslant (each writes <out>-<view>.jpg, 1,916 x 1,118).   GLX_OUT and the kit's folder (KIT) as for the kit.
#   FLAT=1: by the study's last camera (flat8: the pink clouds as points, by the `clouds` picture; the dust as the making cleared it, so of a galaxy made without clear=0).
import sys, os, json, math, time, numpy as np
from scipy import ndimage as ndi
from PIL import Image
kit = os.environ.get('KIT', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kit5')); sys.path[:0] = [kit, kit + '/../kit4', kit + '/../kit3']
import cam8, make7, make8, light8, stars8, types
# (cheap8 reads hydrogen's thin glow only within 0.4 units of the plane, where the volume's camera, cam8, goes four times the glow's own depth: a small galaxy's is 0.7 deep and lost more than half. Mended here, the kit left as it is.)
def camera(name, b):
    src = open(kit + '/%s.py' % name).read(); line = "                    v = bil(thin, xm, ym, ext) * gm(a, %s, thinh);" % b; assert src.count(line) == 1; m = types.ModuleType(name); m.__file__ = kit + '/%s.py' % name
    exec(compile(src.replace(line, "                if min(abs(a), abs(%s)) < 4 * thinh or a * %s < 0: " % (b, b) + line.strip()), name + '.py', 'exec'), m.__dict__); return m
flat = os.environ.get('FLAT'); cheap8 = camera('flat8', 'bb') if flat else camera('cheap8', 'b1')
D, kj, out = sys.argv[1:4]; views = sys.argv[4:] or ['above', 'first']; t0 = time.time(); f = np.float32; M = json.load(open(D + '/made.json')); J = json.load(open(kj)); ly = M['ly']
def pic(n, c): a = np.fromfile('%s/%s.bin' % (D, n), f); m = int(round((a.size / c) ** 0.5)); return a.reshape(m, m, c)
def to(a, n): c = (np.arange(n) + 0.5) / n * a.shape[0] - 0.5; return ndi.map_coordinates(a, np.meshgrid(c, c, indexing='ij'), order=1, mode='nearest', output=f)
own = {**J['K'], **make7.F7, **cam8.F8, **light8.L8, **J['own']}; G = dict(K=own, d=J['d']); g = pic('gas', 4); C, Z, S, CG = g[..., 0].copy(), (g[..., 1] / ly).astype(f), (g[..., 2] / ly).astype(f), g[..., 3].copy(); del g
l = pic('light', 4); G['old2d'], G['mid2d'], G['midh'], G['haze'] = (to(l[..., k] * (1 / ly if k == 2 else 1), 2048) for k in range(4)); h = pic('haze', 2); rest = to(h[..., 0], 2048) / f(108.72); G['thin'] = to(h[..., 1], 2048) / f(45.3); G['pink_k'] = M['glow'] / 45.3
c = np.fromfile(D + '/list.bin', f).reshape(-1, 5); G['C'] = dict(x=c[:, 0].copy(), y=c[:, 1].copy(), z=c[:, 2].copy(), mass=c[:, 3].copy(), age=c[:, 4].copy()); G['sig'] = np.ones((2048, 2048), f)
far, start, over, turned = M['warp']; ax = (np.arange(256, dtype=f) + 0.5) / 256 * 40 - 20; X, Y = np.meshgrid(ax, ax); G['zw'] = (far * make7.sm((np.hypot(X, Y) - start) / over) ** 2 * np.sin(np.arctan2(Y, X) - turned)).astype(f)
if os.path.exists(D + '/lifted.bin'): G['wisp'] = np.fromfile(D + '/lifted.bin', f).reshape(-1, 1024, 1024)
G['dust'] = G['hii'] = np.zeros((2, 4, 4), f); s0 = cam8.stars; A, near, cap = 0.35, 0.010, 0.10
def stars(G, K, deep, box=None): pops, left, _ = s0(G, K, deep, box); return pops, left, rest          # the haze is the making's own; the drawn young stars lose the light that comes back in it
def march(W, H, cam, zw, old2d, mid2d, midh, dust, hii, wisp, dustf, hiif, fmid, on, box, haze, stream, thin, thinh, hcol, scol, P, oldcol, oldout, bulgecol, hiia, hiib, KAP, ko, km, kh, ky, fine):
    return cheap8.march(W, H, cam, zw, old2d, mid2d, midh, haze, stream, thin, thinh, hcol, scol, P, oldcol, oldout, bulgecol, hiia, hiib, KAP, ko, km, kh, ky, C, Z, S, CG, A, near, np.zeros((H, W), np.int32), cap, wisp, 'wisp' in G)
def project(W, H, cam, zw, sx, sy, sz, dust, wisp, dustf, fmid, on, box, KAP, warp, us, vs, wt, att, fine): cheap8.project(W, H, cam, zw, sx, sy, sz, KAP, warp, us, vs, wt, att, C, Z, S, A, near, np.zeros(sx.shape[0], np.int32), cap, wisp, 'wisp' in G)
cam8.stars = stars
if flat: whole = np.stack([C, Z, S, CG], -1), CG / (2.5066 * S * 0.70711), None; G['glow_R'] = (np.fromfile(D + '/clouds.bin', f) / ly).astype(f).reshape(768, 768)
else: cam8.march8, cam8.project = march, project
print('ready in %.0f s' % (time.time() - t0), flush=True); keep = {}
for v in views:
    cam = cam8.camera(*dict(above=(90, 180, 0.153), first=(28, -60, 0.0), side=(2, -60, 0.0), aslant=(40, -60, 0.0))[v]); L = cheap8.expose(G, cam, 1916, 1118, whole, keep=keep)[0] if flat else cam8.expose(G, cam, 1916, 1118, print, 1.0, keep); Image.fromarray(cam8.develop(L, cam, {}, own['seed'])).save('%s-%s.jpg' % (out, v), quality=92); print(v, 'by %.0f s' % (time.time() - t0), flush=True)
