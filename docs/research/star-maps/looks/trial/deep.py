# The realistic view in 3D: the same dust as the flat map shows, standing in space as a thin wavy layer, seen
# through the app's own camera. A design trial, coarser than the flat one (D6003, ../PLAN.md, ../BUILD.md).
#   python3 deep.py deep <out.png> [key=value ...]
# The picture of the plan:  'mood_shadows=[0.90,0.97,1.14]' 'mood_lights=[1.03,1.0,0.97]' dust3d=0.8
import json, math, sys, time
import numpy as np
from PIL import Image
from space import *
import flat
from flat import ROOT, CACHE, layer, sheet, grade

def camera(X, P):
    """The app's camera, found from where it drew the stars (space point -> picture point)."""
    mu = X.mean(0); sc = X.std(); Xn = (X - mu) / sc; pm = P.mean(0); ps = P.std(); Pn = (P - pm) / ps
    A = []
    for (x, y, z), (u, v) in zip(Xn, Pn):
        A.append([x, y, z, 1, 0, 0, 0, 0, -u * x, -u * y, -u * z, -u]); A.append([0, 0, 0, 0, x, y, z, 1, -v * x, -v * y, -v * z, -v])
    Pm = np.linalg.svd(np.array(A))[2][-1].reshape(3, 4)
    T = np.array([[ps, 0, pm[0]], [0, ps, pm[1]], [0, 0, 1]])
    U = np.array([[1 / sc, 0, 0, -mu[0] / sc], [0, 1 / sc, 0, -mu[1] / sc], [0, 0, 1 / sc, -mu[2] / sc], [0, 0, 0, 1]])
    return T @ Pm @ U

def bil(F, gx, gy):
    """Values of a grid of fields at places between its points."""
    H, W = F.shape[:2]
    gx = np.clip(gx, 0, W - 1.001); gy = np.clip(gy, 0, H - 1.001)
    x0 = gx.astype(np.int32); y0 = gy.astype(np.int32); fx = (gx - x0)[..., None]; fy = (gy - y0)[..., None]
    return (F[y0, x0] * (1 - fx) + F[y0, x0 + 1] * fx) * (1 - fy) + (F[y0 + 1, x0] * (1 - fx) + F[y0 + 1, x0 + 1] * fx) * fy

def tri(V, gx, gy, gz):
    D, H, W = V.shape[:3]
    gx = np.clip(gx, 0, W - 1.001); gy = np.clip(gy, 0, H - 1.001); gz = np.clip(gz, 0, D - 1.001)
    x0 = gx.astype(np.int32); y0 = gy.astype(np.int32); z0 = gz.astype(np.int32)
    fx = (gx - x0)[..., None]; fy = (gy - y0)[..., None]; fz = (gz - z0)[..., None]
    def plane(z):
        return (V[z, y0, x0] * (1 - fx) + V[z, y0, x0 + 1] * fx) * (1 - fy) + (V[z, y0 + 1, x0] * (1 - fx) + V[z, y0 + 1, x0 + 1] * fx) * fy
    return plane(z0) * (1 - fz) + plane(z0 + 1) * fz

def render(shot, o):
    t0 = time.time()
    data = json.load(open(ROOT + 'map.json')); app = json.load(open(f'{ROOT}app/{shot}.json'))
    W, H = app['W'], app['H']; bx, by = app['box']['x'], app['box']['y']
    seen = {s['name']: s for s in app['stars']}
    stars = [dict(st) for st in data['stars'] if st['vis'] != 2 and seen.get(st['name'], {}).get('at')]
    Xs, Ps = [], []
    for st in stars:
        q = seen[st['name']]
        Xs.append([st['x'], st['y'], st['h']]); Ps.append([q['at'][0] - bx, q['at'][1] - by])
        if q['foot']: Xs.append([st['x'], st['y'], 0.0]); Ps.append([q['foot'][0] - bx, q['foot'][1] - by])
    M = camera(np.array(Xs), np.array(Ps))
    Mi = np.linalg.inv(M[:, :3]); C = -Mi @ M[:, 3]
    def proj(p):
        h = M @ np.append(np.asarray(p, float), 1.0); return h[0] / h[2], h[1] / h[2]
    look = np.array([0.0, 0.0, 0.0]) - C
    def rays(u, v):
        d = np.stack([u, v, np.ones_like(u)], -1) @ Mi.T
        d *= np.sign((d * look).sum(-1, keepdims=True) + 1e-12)
        return d / np.linalg.norm(d, axis=-1, keepdims=True)
    print('the camera stands at', C.round(1))

    # ---- the dust sheet (the same as the flat map's), worked out over the ground the picture sees
    Zh = o.get('slab', 9.0); R = o.get('reach', 82.0)
    cu, cv = np.meshgrid(np.linspace(0, W, 9), np.linspace(0, H, 9)); dc = rays(cu, cv)
    pts = []
    for zp in (-Zh, 0.0, Zh):
        t = (zp - C[2]) / np.minimum(dc[..., 2], -1e-6)
        ok = (t > 0) & (dc[..., 2] < -1e-4)
        pts.append((C[:2] + dc[..., :2] * t[..., None])[ok])
    pts = np.clip(np.concatenate(pts), -R, R)
    x0, y0 = pts.min(0) - 6; x1, y1 = pts.max(0) + 6
    x0, y0, x1, y1 = max(x0, -R), max(y0, -R), min(x1, R), min(y1, R)
    res = max((x1 - x0), (y1 - y0)) / o.get('grid', 1300)            # light-years per grid point
    gs = 1 / res; GW = int((x1 - x0) * gs) + 1; GH = int((y1 - y0) * gs) + 1
    gyy, gxx = np.mgrid[0:GH, 0:GW]
    GX = x0 + (gxx + 0.5) * res; GY = y1 - (gyy + 0.5) * res
    to_g = lambda x, y: ((x - x0) * gs, (y1 - y) * gs)
    nz = Noise(o.get('seed', 7))
    for st in stars:
        st['sx'], st['sy'] = to_g(st['x'], st['y'])
        st['lum'] = luminosity(st['mag']); st['col'] = hexlin(STAR_LIGHT.get(st['cls'], STAR_LIGHT['?']))
        st['lum_d'] = st['lum'] ** o.get('light_curve', 0.36) * o.get('light', 2.4)
    print('ground seen: %.0f..%.0f by %.0f..%.0f light-years, %d x %d points (%.2f light-years each)' % (x0, x1, y0, y1, GW, GH, res))
    sh = sheet(nz, GX, GY, gs, to_g, stars, o)
    # how much of each star's light the shadows let through, place by place
    I0 = lit_by(stars, sh['D'], gs, dict(o, shadow=0.0))[0]
    lw = np.array([0.2126, 0.7152, 0.0722])
    shr = np.clip((sh['I'] @ lw) / (I0 @ lw + 1e-9), 0, 1)
    # where the layer of dust stands and how thick it is
    z0 = 12.0 * nz.fbm2(GX / 50.0 + 2.2, GY / 50.0 - 6.1, 3) * o.get('wave', 1.0)                 # a wavy layer, some 5 light-years up and down
    sg = (0.50 + 0.80 * np.clip(nz.fbm2(GX / 30.0 - 3.0, GY / 30.0 + 8.0, 3) + 0.5, 0, 1)) * o.get('thick', 1.0)   # and about a light-year thick
    lean = np.stack([nz.fbm2(GX / 40.0 + 9.0, GY / 40.0 + 1.0, 2), nz.fbm2(GX / 40.0 - 4.0, GY / 40.0 + 6.0, 2)], -1) * o.get('lean', 1.0)      # its billows lean
    neb = sh['emis']                                                   # the nebula's glow, per place of the sheet
    F = np.concatenate([np.stack([sh['D'], z0, sg, shr, sh['shade'], sh['kshade']], -1), sh['tone'], neb, lean], -1).astype(np.float32)
    print('dust sheet worked out in %.0f s' % (time.time() - t0))

    # ---- the stars' light in space (a coarse block of values, as the graphics card would keep it)
    lx = np.arange(x0, x1 + 1.0, 1.0); ly = np.arange(y0, y1 + 1.0, 1.0); lz = np.arange(-Zh - 2, Zh + 3.0, 1.0)
    LZ, LY, LX = np.meshgrid(lz, ly, lx, indexing='ij'); L3 = np.zeros(LX.shape + (3,), np.float32)
    r0 = o.get('light_soft', 1.25) ** 2
    for st in stars:
        d2 = (LX - st['x']) ** 2 + (LY - st['y']) ** 2 + (LZ - st['h']) ** 2 + r0
        L3 += ((st['lum_d'] * (d2 - 0.72 * r0) / (d2 * d2))[..., None] * st['col']).astype(np.float32)

    # ---- march through the dust, at half size (as the app would), then enlarge
    k = o.get('half', 2); w2, h2 = W // k, H // k
    v, u = np.mgrid[0:h2, 0:w2]; d = rays((u + 0.5) * k, (v + 0.5) * k)
    dz = np.where(np.abs(d[..., 2]) < 1e-5, -1e-5, d[..., 2])
    ta = (Zh - C[2]) / dz; tb = (-Zh - C[2]) / dz
    tn = np.maximum(np.minimum(ta, tb), 0.0); tf = np.maximum(ta, tb)
    # not beyond the ground worked out
    far = o.get('far', 420.0); tf = np.minimum(tf, far); hit = tf > tn
    steps = o.get('steps', 72); jit = np.random.RandomState(5).rand(h2, w2)
    kappa = sh['kappa']; blue = sh['blue']; amb = sh['amb']
    col = np.zeros((h2, w2, 3)); T = np.ones((h2, w2, 3))
    dt = (tf - tn) / steps
    for i in range(steps):
        t = tn + (i + jit) * dt
        p = C + d * t[..., None]
        f = bil(F, (p[..., 0] - x0) * gs - 0.5, (y1 - p[..., 1]) * gs - 0.5)
        up_ = (p[..., 2] - f[..., 1])[..., None] * f[..., 12:14]                     # higher in the layer, the billows have leant aside
        f = bil(F, (p[..., 0] + up_[..., 0] - x0) * gs - 0.5, (y1 - p[..., 1] - up_[..., 1]) * gs - 0.5)
        inside = (p[..., 0] > x0) & (p[..., 0] < x1) & (p[..., 1] > y0) & (p[..., 1] < y1) & hit
        D, zc, sgm, sr, shd, ksh = (f[..., j] for j in range(6)); tone = f[..., 6:9]; nb = f[..., 9:12]
        prof = np.exp(-0.5 * ((p[..., 2] - zc) / sgm) ** 2) / (sgm * 2.5066)
        det = np.clip(1 + 0.6 * 2 * nz.n3(p[..., 0] / 2.4, p[..., 1] / 2.4, p[..., 2] / 1.2) + 0.4 * 2 * nz.n3(p[..., 0] / 0.9 + 7.0, p[..., 1] / 0.9, p[..., 2] / 0.5), 0.05, 3.0)
        rho = np.where(inside, D * prof * det, 0.0) * o.get('dust3d', 0.6)
        L = tri(L3, p[..., 0] - x0, p[..., 1] - y0, p[..., 2] - lz[0])
        dtau = (rho * dt)[..., None]
        sc = 1 - np.exp(-o.get('scatter_depth', 0.9) * dtau)
        light = L * blue * (sr * shd)[..., None] + amb * tone * (0.72 * ksh + 0.34)[..., None]
        glow = nb * (np.where(inside, np.exp(-0.5 * ((p[..., 2] - zc) / 1.5) ** 2) / (1.5 * 2.5066), 0.0) * dt)[..., None] * o.get('neb3d', 0.75)
        col += T * (sc * light + glow)
        T *= np.exp(-dtau * kappa)
    print('marched in %.0f s' % (time.time() - t0))
    up = lambda a: np.stack([np.asarray(Image.fromarray(a[..., c].astype(np.float32), 'F').resize((W, H), Image.BICUBIC), np.float64) for c in range(3)], -1)
    col = np.maximum(up(col), 0); T = np.clip(up(T), 0, 1)

    sky, _ = far_sky(nz, W, H, o)
    H0 = sky * T + col
    # ---- the stars, as lights: nearer ones brighter, those behind dust dimmer and redder
    S = np.zeros((H, W, 3)); gain = o.get('star_gain', 18.0); ref = np.linalg.norm(C)
    for st in sorted(stars, key=lambda q: q['lum']):
        q = seen[st['name']]; sx, sy = q['at'][0] - bx, q['at'][1] - by
        if sx < -150 or sy < -150 or sx > W + 150 or sy > H + 150: continue
        P3 = np.array([st['x'], st['y'], st['h']]); dist = np.linalg.norm(P3 - C)
        ts = np.linspace(0, 1, 40)[:, None]; pp = C + (P3 - C) * ts
        f = bil(F, (pp[:, 0] - x0) * gs - 0.5, (y1 - pp[:, 1]) * gs - 0.5)
        rho = f[:, 0] * np.exp(-0.5 * ((pp[:, 2] - f[:, 1]) / f[:, 2]) ** 2) / (f[:, 2] * 2.5066)
        tau = rho.sum() * dist / 40
        flux = max(o.get('star_floor', 0.55), gain * st['lum'] ** o.get('star_curve', 0.42)) * (ref / dist) ** 1.5 * o.get('star_3d', 1.0)
        star_image(S, sx, sy, st['col'] * np.exp(-tau * kappa), flux, o)
    np.savez(f'{CACHE}{shot}.npz', sky=sky.astype(np.float32), trans=T.astype(np.float32), ambient=col.astype(np.float32),
             scatter=np.zeros((1, 1, 3), np.float32), emis=np.zeros((1, 1, 3), np.float32), stars=S.astype(np.float32))
    o = dict(o); o.setdefault('region_labels', [])
    return flat.finish_picture(shot, o)


if __name__ == '__main__':
    o = {}
    for a in sys.argv[3:]:
        kk, vv = a.split('=', 1)
        try: o[kk] = json.loads(vv)
        except Exception: o[kk] = vv
    img = flat.finish_picture(sys.argv[1], dict(o, region_labels=[])) if o.pop('again', False) else render(sys.argv[1], o)
    Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)).save(sys.argv[2])
    print('saved', sys.argv[2])
