# Plain solids, and one drawing that stands for a picture the user would bring: lit by one lamp, on nothing.
import numpy as np
from PIL import Image
def ln(v): return np.sqrt((v * v).sum(-1))
torus = lambda p, R, r: np.hypot(np.hypot(p[..., 0], p[..., 1]) - R, p[..., 2]) - r
def cyl(p, axis, r, h):   # along an axis through the middle
    i, j = [k for k in range(3) if k != axis]; a = np.hypot(p[..., i], p[..., j]) - r; b = np.abs(p[..., axis]) - h; return np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0))
def box(p, c, h, r=.0): q = np.abs(p - np.array(c)) - np.array(h) + r; return ln(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def station(p):
    d = [(torus(p, 1., .085), 0), (cyl(p, 2, .2, .2), 1), (cyl(p, 2, .06, 1.0), 1), (cyl(p, 0, .032, 1.), 0), (cyl(p, 1, .032, 1.), 0), (box(p, (0, 0, .62), (.72, .20, .008)), 2), (box(p, (0, 0, -.62), (.72, .20, .008)), 2), (cyl(p - np.array([0, 0, 1.02]), 2, .11, .06), 1), (cyl(p + np.array([0, 0, 1.02]), 2, .11, .06), 1)]
    return d
shapes = {'station': station, 'ring': lambda p: [(torus(p, 1., .2), 0)], 'box': lambda p: [(box(p, (0, 0, 0), (.62, .62, .62), .02), 0)], 'cylinder': lambda p: [(cyl(p, 2, .5, .85), 0)], 'octa': lambda p: [((np.abs(p).sum(-1) - 1.05) * .5774, 0)], 'ball': lambda p: [(ln(p) - .85, 0)]}
def draw(name, W, H, elev=24, turn=28, roll=-16, size=2.9, light=(.75, .2, .55), color=(.80, .83, .87), ss=3, ambient=.05):
    f = shapes[name]; e, t, r = np.radians([elev, turn, roll]); out_dir = np.array([np.cos(e) * np.cos(t), np.cos(e) * np.sin(t), np.sin(e)]); right = np.array([-np.sin(t), np.cos(t), 0]); up = np.cross(out_dir, right); right, up = np.cos(r) * right + np.sin(r) * up, -np.sin(r) * right + np.cos(r) * up
    x = ((np.arange(W * ss) + .5) / ss - W / 2) / H * size; y = (H / 2 - (np.arange(H * ss) + .5) / ss) / H * size; o = x[None, :, None] * right + y[:, None, None] * up + 5 * out_dir; d = -out_dir; s = np.zeros(o.shape[:2]); live = np.ones(s.shape, bool)
    dist = lambda p: np.min([a for a, _ in f(p)], 0)
    for _ in range(110):
        p = o[live] + s[live][:, None] * d; h = dist(p); s[live] += h * .95; idx = np.where(live.ravel())[0]; live.ravel()[idx[(h < 4e-4) | (s[live] > 9)]] = False
        if not live.any(): break
    p = o + s[..., None] * d; hit = (s < 8.5) & (dist(p) < 6e-3); P = p[hit]; E = 1e-3; n = np.stack([dist(P + E * np.eye(3)[k]) - dist(P - E * np.eye(3)[k]) for k in range(3)], -1); n /= np.maximum(ln(n), 1e-9)[:, None]
    L = np.array(light); L = L[0] * right + L[1] * up + L[2] * out_dir; L /= ln(L); lam = np.maximum(n @ L, 0); q = P + n * .012; free = np.ones(len(P)); k = np.full(len(P), .02)
    for _ in range(40): h = dist(q + k[:, None] * L); free = np.minimum(free, np.clip(10 * h / k, 0, 1)); k += np.clip(h, .01, .2)
    parts = np.array([a for a, _ in f(P)]); which = np.array([m for _, m in f(P[:1])])[parts.argmin(0)]; col = np.array([color, (.62, .66, .72), (.13, .2, .42)])[which]
    if name == 'station':
        g = which == 2; col[g] *= (.75 + .25 * (np.abs(((P[g, 0] * 9) % 1) - .5) < .42))[:, None]; a = np.degrees(np.arctan2(P[:, 1], P[:, 0])); w = (which == 0) & (np.abs(P[:, 2]) < .02) & (np.hypot(P[:, 0], P[:, 1]) > 1.05) & ((a % 9) < 4)
    c = np.zeros(o.shape); c[hit] = col * (ambient + 1.02 * lam * free)[:, None]
    if name == 'station': tmp = c[hit]; tmp[w] = np.maximum(tmp[w], (1., .82, .5)); c[hit] = tmp
    a = hit.astype(float); sh = (H, ss, W, ss); A = a.reshape(sh).mean((1, 3)); C = (c * a[..., None]).reshape(*sh, 3).mean((1, 3)) / np.maximum(A, 1e-6)[..., None]; C = np.where(C <= .0031308, 12.92 * C, 1.055 * np.maximum(C, 1e-9) ** (1 / 2.4) - .055)
    return Image.fromarray((np.clip(np.dstack([C, A]), 0, 1) * 255 + .5).astype(np.uint8), 'RGBA')
if __name__ == '__main__':
    L = (-.72, -.22, .55)
    draw('station', 420, 350, light=L).save('st-picture.png'); draw('ring', 360, 312, size=3.2, light=L).save('st-ring.png'); draw('octa', 360, 312, elev=20, turn=24, roll=0, size=2.9, light=L, ambient=.07).save('st-octa.png'); draw('station', 84, 70, ambient=.3, light=L).save('st-picture-small.png'); draw('ring', 72, 62, size=3.0, ambient=.3, light=L).save('st-ring-small.png')
