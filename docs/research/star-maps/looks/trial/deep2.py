# The realistic view in 3D, a sharper design trial: the flat map's own dust (far.py: clouds within clouds) standing in
# space as a thin wavy layer, cut into slices; each slice is met exactly by every ray of the picture, at full size.
#   python3 deep2.py <out.png> [key=value ...]
import json, math, os, sys, time
import numpy as np
from PIL import Image
TRIAL = os.path.dirname(os.path.abspath(__file__)) + '/'
sys.path.insert(0, TRIAL)
import space
from space import *
import flat, deep, far
from deep import camera, bil, tri

def render(shot, o):
    t0 = time.time()
    data = json.load(open(TRIAL + 'map.json')); app = json.load(open(f'{TRIAL}app/{shot}.json'))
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
        h = M @ np.append(np.asarray(p, float), 1.0); return np.array([h[0] / h[2], h[1] / h[2]])
    def rays(u, v):
        d = np.stack([u, v, np.ones_like(u)], -1) @ Mi.T
        d *= np.sign((d * (np.array([0.0, 0.0, 0.0]) - C0)).sum(-1, keepdims=True) + 1e-12)
        return d / np.linalg.norm(d, axis=-1, keepdims=True)
    C0 = C.copy()
    look = np.array([0.0, 0.0, 0.0]) - C
    own = o.get('cam')
    if own:
        tilt, eye, tx, ty = own; foc = 8.73 * 150.0
        tg = np.array([tx, ty, 0.0]); C = tg + eye * np.array([0.0, -math.sin(math.radians(tilt)), math.cos(math.radians(tilt))])
        fw = (tg - C) / np.linalg.norm(tg - C); rt = np.array([1.0, 0.0, 0.0]); upv = np.cross(rt, fw)
        look = fw
        def proj(p):
            q = np.asarray(p, float) - C; zc = q @ fw
            return np.array([W / 2 + foc * (q @ rt) / zc, H / 2 - foc * (q @ upv) / zc])
        def rays(u, v):
            d = fw * foc + rt * (np.asarray(u, float) - W / 2)[..., None] - upv * (np.asarray(v, float) - H / 2)[..., None]
            return d / np.linalg.norm(d, axis=-1, keepdims=True)
        for st in stars:
            q = np.array([st['x'], st['y'], st['h']]) - C
            seen[st['name']] = dict(at=list(proj([st['x'], st['y'], st['h']]) + np.array([bx, by])), foot=None) if q @ fw > 1 else dict(at=None, foot=None)
        stars = [st for st in stars if seen[st['name']]['at']]
    tgt = np.array([own[2], own[3], 0.0]) if own else np.zeros(3)
    s_mid = float(np.linalg.norm(proj(tgt + [1, 0, 0]) - proj(tgt)))
    print('the camera stands at', C.round(1), '; points to a light-year at the middle: %.2f' % s_mid)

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
    res = max((x1 - x0), (y1 - y0)) / o.get('grid', 2200)
    gs = 1 / res; GW = int((x1 - x0) * gs) + 1; GH = int((y1 - y0) * gs) + 1
    gyy, gxx = np.mgrid[0:GH, 0:GW]
    GX = x0 + (gxx + 0.5) * res; GY = y1 - (gyy + 0.5) * res
    to_g = lambda x, y: ((x - x0) * gs, (y1 - y) * gs)
    nz = Noise(o.get('seed', 7))
    for st in stars:
        st['sx'], st['sy'] = to_g(st['x'], st['y'])
        st['lum'] = luminosity(st['mag']); st['col'] = hexlin(STAR_LIGHT.get(st['cls'], STAR_LIGHT['?']))
        st['lum_d'] = st['lum'] ** o.get('light_curve', 0.36) * o.get('light', 2.4)
    print('ground seen: %.0f..%.0f by %.0f..%.0f light-years, %d x %d points (%.3f light-years each)' % (x0, x1, y0, y1, GW, GH, res))
    keep = flat.CACHE + 'deep3-sheet-%d-%s.npz' % (int(o.get('grid', 2200)), o.get('tag', 'app'))
    if o.get('sheet_again', False) and os.path.exists(keep):
        c = np.load(keep); P = {k: c[k] for k in c.files}
    else:
        o = dict(o); o['s_px'] = o.get('s_px', s_mid)
        flat.ambient_dust = far.dust_far
        sh = flat.sheet(nz, GX, GY, gs, to_g, stars, o)
        z0 = 12.0 * nz.fbm2(GX / 50.0 + 2.2, GY / 50.0 - 6.1, 3)
        sg = (0.50 + 0.80 * np.clip(nz.fbm2(GX / 30.0 - 3.0, GY / 30.0 + 8.0, 3) + 0.5, 0, 1))
        Ds = np.stack([blur_pad(sh['D'], sgm_ * gs) for sgm_ in (0.35, 1.2)], -1)        # the dust smoothed over 0.35 and 1.2 light-years: for its relief in height
        P = dict(D=sh['D'], tau=sh['tau'], ambient=sh['ambient'], scatter=sh['scatter'], emis=sh['emis'], z0=z0, sg=sg, Ds=Ds, kappa=sh['kappa'])
        P = {k: np.asarray(v, np.float32) for k, v in P.items()}
        np.savez(keep, **P)
        print('dust sheet worked out in %.0f s' % (time.time() - t0))
    kappa = P['kappa'].astype(np.float64)
    # ---- what the flat map shows at each place of the ground: the dust's own light (A), how much it hides (tau), the nebulae's glow
    g = lambda k, dflt=1.0: o.get(k, dflt)
    A = P['ambient'] * g('g_ambient') + P['scatter'] * g('g_scatter', 1.2)
    tau = P['tau']
    rr = np.sqrt(GX * GX + GY * GY); fade = (1 - smooth(o.get('fade_from', 0.74) * R, o.get('fade_to', 0.97) * R, rr))[..., None]      # the dust ends beyond the map
    tbar = tau.mean(-1, keepdims=True)
    Sf = A / np.maximum(1 - np.exp(-tbar), 1e-3)                    # the light a thick layer of this dust would give
    z = P['z0'] * g('wave') + g('bump', 0.5) * (P['Ds'][..., 0] - P['Ds'][..., 0].mean()) + g('bump_wide', 0.0) * (P['Ds'][..., 1] - P['Ds'][..., 1].mean())
    sgm = P['sg'] * g('thick', 0.25)
    F = np.concatenate([np.stack([z, sgm], -1), Sf, tau * fade, P['emis'] * g('g_emis') * fade], -1).astype(np.float32)        # 2 + 3 + 3 + 3

    # ---- the layer in slices, each met exactly by every ray, at full size
    v, u = np.mgrid[0:H, 0:W]; d = rays(u + 0.5, v + 0.5)
    dz = np.where(np.abs(d[..., 2]) < 1e-5, -1e-5, d[..., 2])
    K = int(o.get('slices', 7)); zeta = np.linspace(-2.0, 2.0, K) if K > 1 else np.array([0.0]); wk = np.exp(-0.5 * zeta ** 2); wk /= wk.sum()
    order = range(K - 1, -1, -1) if C[2] > 0 else range(K)
    col = np.zeros((H, W, 3)); T = np.ones((H, W, 3))
    path = 1.0 / np.maximum(np.abs(dz), o.get('graze', 0.16))
    for k in order:
        t = (0.0 - C[2]) / dz
        for it in range(6):
            p = C + d * t[..., None]
            f2 = bil(F[..., 0:2], (p[..., 0] - x0) * gs - 0.5, (y1 - p[..., 1]) * gs - 0.5)
            t = (f2[..., 0] + f2[..., 1] * zeta[k] - C[2]) / dz
        p = C + d * t[..., None]
        f = bil(F, (p[..., 0] - x0) * gs - 0.5, (y1 - p[..., 1]) * gs - 0.5)
        inside = ((p[..., 0] > x0) & (p[..., 0] < x1) & (p[..., 1] > y0) & (p[..., 1] < y1) & (t > 0) & (t < o.get('far', 420.0)))[..., None]
        dtau = np.where(inside, f[..., 5:8], 0.0) * wk[k] * path[..., None] * g('dust3d', 1.0)
        dbar = dtau.mean(-1, keepdims=True)
        glow = np.where(inside, f[..., 8:11], 0.0) * wk[k] * np.minimum(path, 2.0)[..., None]
        col += T * (f[..., 2:5] * (1 - np.exp(-dbar)) + glow)
        T *= np.exp(-dtau)
    print('slices done in %.0f s' % (time.time() - t0))
    Ff = np.concatenate([np.stack([P['D'] * fade[..., 0], z, sgm], -1)], -1).astype(np.float32)

    sky, _ = far_sky(nz, W, H, o)
    S = np.zeros((H, W, 3)); gain = o.get('star_gain', 18.0); ref = np.linalg.norm(C)
    for st in sorted(stars, key=lambda q: q['lum']):
        q = seen[st['name']]; sx, sy = q['at'][0] - bx, q['at'][1] - by
        if sx < -150 or sy < -150 or sx > W + 150 or sy > H + 150: continue
        P3 = np.array([st['x'], st['y'], st['h']]); dist = np.linalg.norm(P3 - C)
        ts = np.linspace(0, 1, 60)[:, None]; pp = C + (P3 - C) * ts
        f = bil(Ff, (pp[:, 0] - x0) * gs - 0.5, (y1 - pp[:, 1]) * gs - 0.5)
        rho = f[:, 0] * np.exp(-0.5 * ((pp[:, 2] - f[:, 1]) / f[:, 2]) ** 2) / (f[:, 2] * 2.5066)
        tau = rho.sum() * dist / 60 * o.get('dust3d', 1.0)
        flux = max(o.get('star_floor', 0.55), gain * st['lum'] ** o.get('star_curve', 0.42)) * (ref / dist) ** 1.5 * o.get('star_3d', 1.0)
        star_image(S, sx, sy, st['col'] * np.exp(-tau * kappa), flux, o)
    np.savez(f'{flat.CACHE}{shot}.npz', sky=sky.astype(np.float32), trans=T.astype(np.float32), ambient=col.astype(np.float32),
             scatter=np.zeros((1, 1, 3), np.float32), emis=np.zeros((1, 1, 3), np.float32), stars=S.astype(np.float32))
    o = dict(o); o.setdefault('region_labels', [])
    if own: o['furniture'] = False
    return flat.finish_picture(shot, o)

if __name__ == '__main__':
    o = {}
    for a in sys.argv[2:]:
        kk, vv = a.split('=', 1)
        try: o[kk] = json.loads(vv)
        except Exception: o[kk] = vv
    o.setdefault('mood_shadows', [0.90, 0.97, 1.14]); o.setdefault('mood_lights', [1.03, 1.0, 0.97])
    img = flat.finish_picture('deep', dict(o, region_labels=[])) if o.pop('again', False) else render('deep', o)
    Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)).save(sys.argv[1])
    print('saved', sys.argv[1])
