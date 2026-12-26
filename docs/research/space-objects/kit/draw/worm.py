# A wormhole as the theory has it (Ellis 1973, Morris and Thorne 1988: the simplest passable one, a throat one unit wide each way,
# no pull of its own): light passing near is bent; light aimed at the ball goes through and shows the sky about the other mouth.
import numpy as np, json, time, sky, hole
from PIL import Image
PI = np.pi
def other():
    G = np.zeros((1024, 2048, 3), np.float32); P = []
    for k in range(3):
        h = json.load(open(f'other.{k}.json')); a = np.frombuffer(open(f'other.{k}.glow', 'rb').read(), 'u1').reshape(-1, 128, 128, 4)
        for (x, y), t in zip(np.array(h['head']).reshape(-1, 2), a): G[y:y + 128, x:x + 128] = 2.0 ** (16 * t[..., :3].astype(np.float32) / 255 - 16)
        P.append(np.frombuffer(open(f'other.{k}.pts', 'rb').read(), '<f4').reshape(-1, 6))
    P = np.concatenate(P); return G, P[:, :3], P[:, 3:]
class Way:
    def __init__(s, r0):
        s.r0 = r0; s.tc = np.arcsin(1 / r0); e = np.exp(np.linspace(np.log(1e-7), 0, 900)); s.th = np.unique(np.concatenate([s.tc - e[e < s.tc * .9999], s.tc + e * (PI - .001 - s.tc)]))
        l = np.full(len(s.th), np.sqrt(r0 * r0 - 1)); p = -np.cos(s.th); h = r0 * np.sin(s.th); f = np.zeros_like(l)
        acc = lambda l: h * h * l / (l * l + 1) ** 2
        for _ in range(2600):
            d = .012 * np.sqrt(l * l + 1); go = np.abs(l) < 4000; d = np.where(go, d, 0)
            k1l, k1p, k1f = p, acc(l), h / (l * l + 1); l2 = l + d / 2 * k1l; p2 = p + d / 2 * k1p; k2l, k2p, k2f = p2, acc(l2), h / (l2 * l2 + 1)
            l3 = l + d / 2 * k2l; p3 = p + d / 2 * k2p; k3l, k3p, k3f = p3, acc(l3), h / (l3 * l3 + 1); l4 = l + d * k3l; p4 = p + d * k3p; k4l, k4p, k4f = p4, acc(l4), h / (l4 * l4 + 1)
            l = l + d / 6 * (k1l + 2 * k2l + 2 * k3l + k4l); p = p + d / 6 * (k1p + 2 * k2p + 2 * k3p + k4p); f = f + d / 6 * (k1f + 2 * k2f + 2 * k3f + k4f)
        s.f = f + np.arctan2(h / np.sqrt(l * l + 1), np.abs(p)); s.through = l < 0
        s.a = (s.th[s.through], s.f[s.through]); s.b = (s.th[~s.through], s.f[~s.through])
def look(g, d):
    h, w, _ = g.shape; ra = np.arctan2(d[..., 1], d[..., 0]); dec = np.arcsin(np.clip(d[..., 2], -1, 1)); x = (.5 - ra / (2 * PI)) * w - .5; y = np.clip((.5 - dec / PI) * h - .5, 0, h - 1.001)
    x0 = np.floor(x).astype(int); y0 = y.astype(int); fx = (x - x0)[..., None]; fy = (y - y0)[..., None]; a, b = x0 % w, (x0 + 1) % w
    return (g[y0, a] * (1 - fx) + g[y0, b] * fx) * (1 - fy) + (g[y0 + 1, a] * (1 - fx) + g[y0 + 1, b] * fx) * fy
def rot(ax, deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a); i, j = [(1, 2), (2, 0), (0, 1)][ax]; m = np.eye(3); m[i, i] = m[j, j] = c; m[i, j] = -s; m[j, i] = s; return m
def draw(W, H, r0=5.5, fov=58., here=np.eye(3), there=np.eye(3), gain=(.12, .1), star=(1., .8), ss=3, sigma=.62):
    w = Way(r0); G, D2, L2 = other(); cam = hole.camera(r0, 0, fov=fov); e1 = cam['pos'] / r0; out = np.zeros((H, W, 3), np.float32); inside = np.zeros((H, W), np.float32)
    for y0 in range(0, H, 64):
        y1 = min(H, y0 + 64); ys = (np.arange(y0 * ss, y1 * ss) + .5) / ss; xs = (np.arange(W * ss) + .5) / ss
        n = hole.unit(cam['f'] + ((xs - W / 2) / (W / 2) * cam['t'])[None, :, None] * cam['r'] + ((H / 2 - ys) / (W / 2) * cam['t'])[:, None, None] * cam['u'])
        c = -(n @ e1); th = np.arccos(np.clip(c, -1, 1)); e2 = n + c[..., None] * e1; e2 /= np.maximum(np.linalg.norm(e2, axis=-1, keepdims=True), 1e-9); t = th < w.tc
        f = np.where(t, np.interp(th, *w.a), np.interp(th, *w.b)); d = np.cos(f)[..., None] * e1 + np.sin(f)[..., None] * e2; col = np.empty(n.shape, np.float32)
        col[~t] = sky.glow(d[~t] @ here) * gain[0]; col[t] = look(G, d[t] @ there) * gain[1]; sh = (y1 - y0, ss, W, ss); out[y0:y1] = col.reshape(*sh, 3).mean((1, 3)); inside[y0:y1] = t.reshape(sh).mean((1, 3))
    lumw = np.array([.2126, .7152, .0722], np.float32)
    sets = [(sky.points(f) + (here, w.b, 1., star[0], 0)) for f in ('sky-stars.bin', 'sky-stars-own.bin')] + [(D2, L2, there, w.a, 4., star[1], 1)]
    for d, L, turn, (tt, ff), tex, g, side in sets:
        d = d @ turn.T; cd = np.maximum(np.sqrt(np.maximum(0, 1 - (d @ turn)[:, 2] ** 2)), 1e-3); L = L * (tex * cd)[:, None]; lum = np.maximum(L @ lumw, 1e-7); chi = np.arccos(np.clip(d @ e1, -1, 1)); e2 = d - (d @ e1)[:, None] * e1; e2 /= np.maximum(np.linalg.norm(e2, axis=1, keepdims=True), 1e-9)
        o = np.argsort(ff); F, T = ff[o], tt[o]; at = lambda x: np.interp(x, F, T, left=np.nan, right=np.nan)
        for phi, sgn in ((chi, 1.), (2 * PI - chi, -1.), (2 * PI + chi, 1.)):
            th = at(phi); mu = np.abs(np.sin(th) * (at(phi + 1e-3) - at(phi - 1e-3)) / 2e-3 / np.maximum(np.sin(chi), 1e-6)); n = -np.cos(th)[:, None] * e1 + sgn * np.sin(th)[:, None] * e2; z = n @ cam['f']; ok = np.isfinite(th) & np.isfinite(mu) & (z > .05)
            x = (n[ok] @ cam['r']) / z[ok] / cam['t'] * W / 2 + W / 2; y = H / 2 - (n[ok] @ cam['u']) / z[ok] / cam['t'] * W / 2; q = L[ok] * (np.minimum(mu[ok], 30.) * g * lum[ok] ** -.42)[:, None]
            k = (x > 2) & (x < W - 3) & (y > 2) & (y < H - 3) & (q.max(1) > 1.5e-3); x, y, q = x[k], y[k], q[k]; xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); s = (inside[yi, xi] > .5) == bool(side); x, y, q, xi, yi = x[s], y[s], q[s], xi[s], yi[s]
            for dy in range(-2, 3):
                for dx in range(-2, 3): np.add.at(out, (yi + dy, xi + dx), (q * np.exp(-((xi + dx + .5 - x) ** 2 + (yi + dy + .5 - y) ** 2) / (2 * sigma ** 2))[:, None]).astype(np.float32))
    return out
if __name__ == '__main__':
    t = time.time(); G, d, l = other(); Image.fromarray((hole.film(G * .12) * 255).astype(np.uint8)).resize((1024, 512)).save('t-other.jpg', quality=90); print('other sky', G.max(), np.median(G), len(d), round(time.time() - t, 1))
    a = draw(930, 714, ss=2); Image.fromarray((hole.film(a) * 255 + .5).astype(np.uint8)).save('t-worm.jpg', quality=94); print(round(time.time() - t, 1))
