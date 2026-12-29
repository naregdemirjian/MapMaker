# The one example map all sketches draw: the app's default Milky Way (its own arm lines, names and 600 star systems), five
# invented powers, four routes. Examples only. Everything is in light-years from the galaxy's middle, x right, y up.
import json, math, heapq
import numpy as np
from scipy.ndimage import gaussian_filter as G, map_coordinates, distance_transform_edt as EDT
EXT = 64800.0; ROOT = __import__('os').environ.get('G2D', '/tmp/g2d') + '/'
F = dict(np.load(ROOT + 'fields.npz')); M = json.load(open(ROOT + 'model.json')); NF = F['lum'].shape[0]

class View:
    """A window on the galaxy: w x h points at `ss` pixels each, `span` light-years across, its middle at (cx, cy)."""
    def __init__(s, w=1500, h=1060, span=150000.0, cx=0.0, cy=0.0, ss=2):
        s.w, s.h, s.ss, s.W, s.H = w, h, ss, w * ss, h * ss; s.k = s.W / span; s.cx, s.cy = cx, cy
    def px(s, x, y): return (s.W / 2 + (np.asarray(x) - s.cx) * s.k, s.H / 2 - (np.asarray(y) - s.cy) * s.k)
    def ly(s, px, py): return (s.cx + (px - s.W / 2) / s.k, s.cy - (py - s.H / 2) / s.k)
    def field(s, a, order=1):
        """A layer of the galaxy (NF x NF over +-EXT) as this window sees it."""
        yy, xx = np.mgrid[0:s.H, 0:s.W].astype(np.float32); X, Y = s.ly(xx, yy)
        return map_coordinates(a, [(0.5 - Y / (2 * EXT)) * NF - 0.5, (0.5 + X / (2 * EXT)) * NF - 0.5], order=order, mode='constant', cval=0.0).astype(np.float32)

def density():
    d = F['s12'] / 0.45; return np.clip(d, 0, 1.6)

def systems():
    out = []
    for s in M['stars']:
        out.append(dict(id=s['id'], name=s['name'], x=s['x'], y=s['y'], kind=s['kind'], minor=bool(s.get('minor')), size=s.get('size', 2)))
    return out

CAPITALS = [  # where each example power sits, its name, colour, how far it reaches (a budget of cost)
    dict(at=(33000, 6000), name='Karaz League', col=(74, 134, 214), reach=1.00),
    dict(at=(-27000, 21000), name='Vostran Reach', col=(214, 96, 78), reach=0.95),
    dict(at=(-6000, -31000), name='Free Suns of Emer', col=(70, 170, 120), reach=0.90),
    dict(at=(9000, 11000), name='Core Dominion', col=(214, 170, 70), reach=0.62),
    dict(at=(8000, 43000), name='Thalmaia Hold', col=(160, 110, 200), reach=0.50),
]

def grow(follow=1.0, n=512, budget=27000.0):
    """Who holds what: each power spreads from its capital; with `follow` > 0 space is cheaper to hold where stars are dense."""
    d = density(); step = NF // n; dn = d.reshape(n, step, n, step).mean((1, 3)); cell = 2 * EXT / n
    rr = np.hypot(*np.meshgrid((np.arange(n) + 0.5) * cell - EXT, EXT - (np.arange(n) + 0.5) * cell)); edge = np.clip((56000 - rr) / 6000, 0, 1)
    cost = cell * ((1 - follow) + follow * (0.35 / (0.07 + dn) ** 0.9)) / np.maximum(edge, 0.02)
    best = np.full((n, n), np.inf); who = np.full((n, n), -1, np.int16); h = []
    for k, c in enumerate(CAPITALS):
        i, j = int((EXT - c['at'][1]) / cell), int((c['at'][0] + EXT) / cell); best[i, j] = 0; who[i, j] = k; heapq.heappush(h, (0.0, i, j, k))
    while h:
        t, i, j, k = heapq.heappop(h)
        if t > best[i, j] or who[i, j] != k: continue
        for di, dj, w in ((1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (1, 1, 1.414), (1, -1, 1.414), (-1, 1, 1.414), (-1, -1, 1.414)):
            a, b = i + di, j + dj
            if 0 <= a < n and 0 <= b < n:
                u = t + w * 0.5 * (cost[i, j] + cost[a, b]) / CAPITALS[k]['reach']
                if u < best[a, b] and u < budget: best[a, b] = u; who[a, b] = k; heapq.heappush(h, (u, a, b, k))
    return who, best

def masks(view, who, soft=7.0):
    """Each power's ground in the window, smooth-edged (0..1), and a gap between neighbours."""
    n = who.shape[0]; out = []
    for k in range(len(CAPITALS)):
        m = np.kron((who == k).astype(np.float32), np.ones((NF // n, NF // n), np.float32)); m = G(m, 14)
        out.append(G(view.field(m), soft * view.ss))
    tot = np.zeros_like(out[0]); res = []
    for m in out: res.append(m)
    return res

def holder_of(who, x, y):
    n = who.shape[0]; cell = 2 * EXT / n; i, j = int((EXT - y) / cell), int((x + EXT) / cell)
    return int(who[i, j]) if 0 <= i < n and 0 <= j < n else -1

def route(stars, a, b, hug=3.0, knn=7):
    """A way from one system to another over the systems between, which likes dense space (the arms)."""
    d = density(); P = np.array([[s['x'], s['y']] for s in stars]); n = len(P)
    D = np.hypot(P[:, None, 0] - P[None, :, 0], P[:, None, 1] - P[None, :, 1]); near = np.argsort(D, 1)[:, 1:knn + 1]
    def dens(p): i, j = int((0.5 - p[1] / (2 * EXT)) * NF), int((0.5 + p[0] / (2 * EXT)) * NF); return d[min(max(i, 0), NF - 1), min(max(j, 0), NF - 1)]
    best = {a: 0.0}; prev = {}; h = [(0.0, a)]
    while h:
        t, i = heapq.heappop(h)
        if i == b: break
        if t > best.get(i, 1e30): continue
        for j in near[i]:
            j = int(j); mid = (P[i] + P[j]) / 2; u = t + D[i, j] * (1 + hug * max(0.0, 1 - dens(mid))) + 900
            if u < best.get(j, 1e30): best[j] = u; prev[j] = i; heapq.heappush(h, (u, j))
    path = [b]
    while path[-1] != a: path.append(prev[path[-1]])
    return path[::-1]

def nearest(stars, x, y, named=True):
    return min((i for i, s in enumerate(stars) if (not named or not s['minor']) or True), key=lambda i: (stars[i]['x'] - x) ** 2 + (stars[i]['y'] - y) ** 2)

def build(follow=1.0):
    st = systems(); who, best = grow(follow)
    for s in st: s['power'] = holder_of(who, s['x'], s['y'])
    caps = []
    for k, c in enumerate(CAPITALS):
        i = min((i for i, s in enumerate(st) if s['kind'] == 'star system'), key=lambda i: (st[i]['x'] - c['at'][0]) ** 2 + (st[i]['y'] - c['at'][1]) ** 2); st[i]['capital'] = k; st[i]['power'] = k; caps.append(i)
    R = [dict(name='Perseus Run', kind='trade', col=(232, 170, 60), stops=route(st, caps[0], caps[4])),
         dict(name='Core Road', kind='trade', col=(232, 170, 60), stops=route(st, caps[3], caps[0])),
         dict(name='Emer Passage', kind='jump', col=(90, 200, 190), stops=route(st, caps[2], caps[3])),
         dict(name='Vostran Way', kind='patrol', col=(230, 120, 110), stops=route(st, caps[1], caps[3]))]
    for r in R:
        for i in r['stops']: st[i]['stop'] = True
    return dict(stars=st, who=who, caps=caps, routes=R, arms=M['arms'], courses=M['courses'], ly=M['ly'])

if __name__ == '__main__':
    from PIL import Image, ImageDraw
    sc = build(); v = View(ss=1); rgb = np.stack([v.field(F['rgb'][..., c]) for c in range(3)], -1) ** (1 / 2.2)
    im = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8)); d = ImageDraw.Draw(im, 'RGBA'); ms = masks(v, sc['who'])
    ov = np.zeros((v.H, v.W, 4), np.float32)
    for k, m in enumerate(ms):
        a = np.clip((m - 0.5) * 8 + 0.5, 0, 1) * 0.35
        for c in range(3): ov[..., c] = ov[..., c] * (1 - a) + CAPITALS[k]['col'][c] * a
        ov[..., 3] = np.maximum(ov[..., 3], a * 255)
    im = Image.alpha_composite(im.convert('RGBA'), Image.fromarray(ov.astype(np.uint8), 'RGBA')); d = ImageDraw.Draw(im, 'RGBA')
    for a in sc['arms']:
        pts = [tuple(float(q) for q in v.px(p[0], p[1])) for p in a['path']]; d.line(pts, fill=(255, 255, 0, 200), width=2); d.text(pts[len(pts) // 2], a['name'], fill=(255, 255, 0, 255))
    for c in sc['courses'][:4]:
        pts = [tuple(float(q) for q in v.px(x * sc['ly'], y * sc['ly'])) for x, y in zip(c['x'], c['y'])]; d.line(pts, fill=(0, 255, 255, 160), width=1)
    for s in sc['stars']:
        x, y = (float(q) for q in v.px(s['x'], s['y'])); r = 4 if 'capital' in s else 1.5; d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, 255) if s['power'] < 0 else CAPITALS[s['power']]['col'] + (255,))
        if 'capital' in s or s['kind'] != 'star system': d.text((x + 5, y - 5), s['name'], fill=(255, 255, 255, 255))
    for r in sc['routes']:
        d.line([tuple(float(q) for q in v.px(sc['stars'][i]['x'], sc['stars'][i]['y'])) for i in r['stops']], fill=r['col'] + (255,), width=3)
    im.convert('RGB').save(ROOT + 'scene-check.png'); print('held', [sum(1 for s in sc['stars'] if s['power'] == k) for k in range(5)], 'routes', [len(r['stops']) for r in sc['routes']], 'kinds', sorted({s['kind'] for s in sc['stars']}))
