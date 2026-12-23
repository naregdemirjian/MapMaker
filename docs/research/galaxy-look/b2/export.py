# What the study's kit made, laid out as the app will hold it (PLAN.md section 2, the table), and the kit's own photographs of it as yardsticks, layer by layer.
#   python3 export.py <galaxy> <folder> [views=first,above,side] [close=near8:2.17,-0.5,-8.3,5 ...]      GLX_OUT: where G3_<galaxy>.pkl lies. Nothing of it is kept in the repository.
#   gas.bin 3,072 cells a side x 4: dust's column, height of the sheet's middle (the warp in it), depth, the glow's column
#   clouds.bin 768 x 1; light.bin 1,536 x 4: old disc, bar and bulge, their depth, stars of middle age; haze-<nearness>.bin 1,536 x 4: young light not drawn, thin hydrogen, two free (both in Suns a square parsec, as light.bin)
#   lifted.bin 48 x 1,024 x 1,024; clusters.bin: x, y, height, mass, age; meta.json: the plain numbers            (lengths in the kit's units)
#   <view>-<layer>.bin: old, young, pink, through, and the stars' own light by kind, W x H x 3; <view>.jpg and .png: the kit's picture
import sys, os, json, math, time, pickle, numpy as np
H_ = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H_, '..', k) for k in ('kit5', 'kit4', 'kit3')]
import cam8, make7, make8, light8, flat8, stars8, tone8, tone9
from cam8 import SB
from PIL import Image
f = np.float32


def resized(a, n):
    """A picture on other cells, each the mean of what it covers."""
    m = a.shape[0]; e = np.arange(n + 1) * m / n; W = np.zeros((n, m), f)
    for i in range(n):
        for j in range(int(e[i]), min(int(math.ceil(e[i + 1])), m)): W[i, j] = (min(j + 1, e[i + 1]) - max(j, e[i])) * n / m
    return (W @ a.astype(f) @ W.T).astype(f)


def flat(G, v, hii, box):
    """flat8.picture, a slice at a time, so that the volumes may stay in half numbers."""
    zs, ws = make8.slices(v.shape[0]); N = v.shape[1]; c = np.zeros((N, N), f); m = np.zeros((N, N), f); q = np.zeros((N, N), f); g = np.zeros((N, N), f)
    for l in range(v.shape[0]): r = v[l].astype(f); c += f(ws[l]) * r; m += f(ws[l] * zs[l]) * r; q += f(ws[l] * zs[l] ** 2) * r; g += f(ws[l]) * hii[l].astype(f)
    n = np.maximum(c, 1e-6); m /= n; s = np.sqrt(np.maximum(q / n - m * m, 2e-6)); c, p = flat8.cleared(c, s, g); ax = (np.arange(N, dtype=f) + 0.5) / N * 2 * box[2] - box[2]
    zw = np.empty_like(c); flat8.warp(G['zw'].astype(f), ax + box[0], ax + box[1], zw); return np.stack([c, m + G['dmid'] + zw, s, g], -1), p.astype(f), zw


def ready(name):
    G = pickle.load(open(cam8.O + 'G3_%s.pkl' % name, 'rb')); G['K'] = {**G['K'], **make7.F7, **cam8.F8, **light8.L8, **G.get('own', {})}; light8.light8(G, G['K']); born = cam8.pink_law(G); return G, born


ray = {}; march0 = flat8.march


def march(*a):          # what the rays gather of the pink, apart from what the glowing points bring
    m = march0(*a); ray['pink'] = m[:, :, 2].copy(); return m


flat8.march = march


def yard(G, cam, W, H, A, near, two, D, name, keep=None, gl=None):
    """The kit's photograph, its layers apart."""
    t = time.time(); L, i = flat8.expose(G, cam, W, H, A, near, two, 1, keep=keep, gl=gl or flat8.GL)
    for k in ('old', 'young', 'pink', 'through', 'old_p', 'body_p', 'mid_p', 'young_p', 'bound_p'): L[k].astype(f).tofile(D + '%s-%s.bin' % (name, k))
    thin = ray['pink'] * f(G['pink_k']); thin.tofile(D + '%s-thin.bin' % name); (L['pink'] - thin).astype(f).tofile(D + '%s-glow.bin' % name); smooth = sum(L[k] for k in L if k not in ('through', 'sky', 'pc')).mean(2); lv = tone8.arms(smooth, (L['young'] + L['young_p'] + L['pink']).mean(2)); im = cam8.develop(L, cam, {}, G['K']['seed'])
    L['sky'].astype(f).tofile(D + '%s-sky.bin' % name); Image.fromarray(im).save(D + name + '.jpg', quality=92); Image.fromarray(im).save(D + name + '.png')
    r = i['ray'][i['ray'] > 0]; d = dict(cam=cam.tolist(), W=W, H=H, pc=float(L['pc']), deep=[float(q) for q in cam8.depths({**cam8.F8, **G['K']}, L['pc'])], level=lv, held=float(tone9.develop.s), stars={k: int(v) for k, v in i['stars'].items()}, glow=[int(q) for q in i['glow']], steps=[float(np.median(r)), float(np.percentile(r, 90)), int(r.max())], readings=float(i['read'].mean()), seconds=dict(march=i['march'], points=i['points'], all=time.time() - t))
    print(name, {k: v for k, v in d.items() if k != 'cam'}, flush=True); return d


def rest_of(G, deep):
    """The young light that is not drawn at this depth, as the kit lays it, and what share of the smooth lights stays (old, body, middle-aged: three colours each)."""
    _, left, rest = cam8.stars(G, {**cam8.F8, **G['K']}, deep, (100, 101, 100, 101)); return rest, left


if __name__ == '__main__':
    name, D = sys.argv[1:3]; D = D.rstrip('/') + '/'; os.makedirs(D, exist_ok=True); a = dict(views='first,above,side', close='')
    for s in sys.argv[3:]: k, v = s.split('=', 1); a[k] = v
    t = time.time(); G, born = ready(name); K = {**cam8.F8, **G['K']}; u = K.get('unit', 1.0); d = G['d']; A = flat(G, G['dust'], G['hii'], (0, 0, 20.0)); pic, dense, zw = A
    keepvol = bool(a['close'])
    if not keepvol: G.pop('dust'); G.pop('hii'); G.pop('dust0', None); G.pop('hii0', None)
    pic.tofile(D + 'gas.bin'); R = G['glow_R'] = flat8.widths(pic[..., 3], 40.0 / pic.shape[0], u, flat8.GL); R.tofile(D + 'clouds.bin')
    np.stack([resized(G[k], 1536) for k in ('old2d', 'mid2d', 'midh', 'haze')], -1).tofile(D + 'light.bin'); G['wisp'].astype(f).tofile(D + 'lifted.bin')
    C = dict(G['C']); up = flat8.rise(C['x'].astype(f), C['y'].astype(f), R, flat8.octaves(40.0 / pic.shape[0], u, flat8.GL), flat8.GL['gl_h'], flat8.GL['gl_p'], flat8.GL['gl_top'], K['seed'] * 1000 + 700, np.arange(C['x'].size) % 4); C['z'] = (C['z'] + up * np.clip((14.0 - C['age']) / 6.0, 0, 1)).astype(C['z'].dtype); G['C_flat'] = C; G2 = dict(G, C=C)
    np.stack([C[k].astype(f) for k in ('x', 'y', 'z', 'mass', 'age')], -1).tofile(D + 'clusters.bin'); thin = G['thin'] * f(SB); g = np.sort(pic[..., 3].ravel())[::-1]; least = float(g[min(np.searchsorted(np.cumsum(g, dtype=np.float64), 0.995 * g.sum(dtype=np.float64)), g.size - 1)]); del g
    rn = K['heart_len']; zw2 = G['zw']; M = dict(name=name, clusters=int(C['x'].size), unit=u, seed=int(K['seed']), hz_old=d['hz_old'], hR=d['hR'], heart=[K['heart_lum'] / 1e6 * d['bulge'] / 0.12 / (8 * math.pi * rn ** 3 * 0.75), rn], warp=[0.9 * d['warp'], 0.55 * 0.82 * d['rmax'], 0.8 * 0.82 * d['rmax'], 0.6], pink_k=float(G['pink_k']), glow_suns=float(G['pink_k']) * SB, born=born, thin_h=cam8.THIN_H / u,
             young_out=list(K['young_out']), w_young=K['w_young'], scat=K['scat'], glow_least=least, glow=flat8.GL, left={}, views={})
    if os.path.exists(D + 'meta.json') and not a.get('anew'): was = json.load(open(D + 'meta.json')); M['left'], M['views'] = was['left'], was['views']          # another run may add views
    def told(deep, tag):
        rest, left = rest_of(G2, deep); np.stack([resized(rest, 1536) * f(2.4 * SB), resized(thin, 1536), np.zeros((1536, 1536), f), np.zeros((1536, 1536), f)], -1).astype(f).tofile(D + 'haze-%s.bin' % tag); M['left'][tag] = [left[0].tolist(), left[1].tolist(), (left[2] * SB).tolist()]
    deep = cam8.depths(K, cam8.camera(*flat8.VIEWS['first'])[13] * 1000 * u); told(deep, 'whole'); json.dump(M, open(D + 'meta.json', 'w')); print(name, 'laid out in %.0f s' % (time.time() - t), flush=True); keep = {}
    for v in [q for q in a['views'].split(',') if q]:
        lat, lon, zoom = flat8.VIEWS[v]; cam = cam8.camera(lat, lon, zoom); M['views'][v] = {**yard(G, cam, 1916, 1118, A, None, 0, D, v, keep), 'lat': lat, 'lon': lon, 'zoom': zoom, 'haze': 'whole'}; json.dump(M, open(D + 'meta.json', 'w'))
    keep = {}
    for c in [q for q in a['close'].split(' ') if q]:          # close in: two sheets of gas for the piece in view (close8.py)
        v, q = c.split(':'); zoom, tx, ty, half = [float(x) for x in q.split(',')]; box = (tx, ty, half); st0 = make8.stack; two = {}; t = time.time()
        def stack(out, mid, deepc, cold, warm, z0c, hzc, z0w, hzw, x0, y0, X0, Y0, Dd, dd, zs, ws, *more):
            rows = lambda o: flat8.three(o, zs.astype(f), ws.astype(f)); st0(out, mid, deepc, cold, np.zeros_like(warm), z0c, hzc, z0w, hzw, x0, y0, X0, Y0, Dd, dd, zs, ws, *more); two['cold'] = rows(out); o = np.zeros_like(out); st0(o, mid, deepc, np.zeros_like(cold), warm, z0c, hzc, z0w, hzw, x0, y0, X0, Y0, Dd, dd, zs, ws, *more); two['warm'] = rows(o); out += o; two['all'] = np.tensordot(ws.astype(f), out, 1)
        make8.stack = stack; g0 = {k: G[k] for k in ('dust', 'hii')}; Gn = cam8.near(G, tx, ty, half, 2048); make8.stack = st0; p, dn, zwn = flat8.picture(Gn, Gn['dust'], Gn['hii'], box); full = np.tensordot(make8.slices(Gn['dust'].shape[0])[1].astype(f), Gn['dust'], 1); s = full / np.maximum(two['all'], 1e-6); clear = p[..., 0] / np.maximum(full, 1e-6); plane = Gn['dmid'] + zwn
        cold, warm = (np.stack([two[k][0] * s * clear, two[k][1] + plane, two[k][2], p[..., 3]], -1).astype(f) for k in ('cold', 'warm')); q4 = warm.reshape(512, 4, 512, 4, 4).astype(np.float64); cc = q4[..., 0]; mm = lambda x: (x * cc).sum((1, 3)) / np.maximum(cc.sum((1, 3)), 1e-9); z = mm(q4[..., 1])
        coarse = np.ascontiguousarray(np.stack([cc.mean((1, 3)), z, np.sqrt(np.maximum(mm(q4[..., 2] ** 2 + q4[..., 1] ** 2) - z * z, 1e-8)), q4[..., 3].mean((1, 3))], -1).astype(f)); cold.tofile(D + v + '-gas.bin'); coarse.tofile(D + v + '-warm.bin'); Gn.pop('dust'); Gn.pop('hii'); Gn['C_flat'] = C; Gn['glow_R'] = R; Gn['pink_k'] = G['pink_k']; Gn['thin'] = G['thin']; print(v, 'laid out in %.0f s' % (time.time() - t), flush=True)
        g = np.sort(p[..., 3].ravel())[::-1]; ln = float(g[min(np.searchsorted(np.cumsum(g, dtype=np.float64), 0.995 * g.sum(dtype=np.float64)), g.size - 1)]); cam = cam8.camera(28, -60, zoom, (tx, ty, 0)); told(cam8.depths(K, cam[13] * 1000 * u), v)
        M['views'][v] = {**yard(Gn, cam, 1916, 1118, A, (box, cold, coarse, dn, zwn), 1, D, v, None, {**flat8.GL, 'gl_n': 4}), 'lat': 28, 'lon': -60, 'zoom': zoom, 'target': [tx, ty, 0], 'box': box, 'glow_least': ln, 'haze': v}; json.dump(M, open(D + 'meta.json', 'w')); del Gn, cold, warm, q4, cc, p
