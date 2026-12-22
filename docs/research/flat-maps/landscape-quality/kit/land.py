# The test landscape of D8000, built from a user's strokes (the same strokes as tour2.mjs draws in the app):
# a line for a mountain range, two for its spurs, one for hills, a stroke for the sea, a ring for a lake, a line for a
# river, a ring for a wood. What the software would build from them: a range with ridges and valleys, a coast with
# small bays, a basin under the lake, a river bed, the river's curve. A sketch of the aim, not the app.
#   python3 land.py <out folder>   ->  land.npz (heights 2000 x 1400, 250 m; masks), heights-1000x700.f32
import sys, heapq, math
import numpy as np
from PIL import Image, ImageDraw

W_KM, H_KM = 500.0, 350.0
C, R = 1000, 700          # the working grid: 500 m cells (the app's own for a region)
UP = 2                    # the pictures' grid: 250 m

RANGE = [(-180, 90), (-120, 110), (-50, 100), (10, 70), (60, 20)]
SPURS = [[(-140, 60), (-80, 80), (-20, 60)], [(40, 60), (80, 30)]]
HILLS = [(-200, -40), (-120, -20), (-60, -60), (-100, -120)]
SEA = [[(240, -160), (160, -150), (120, -90), (180, -30), (240, 30)], [(240, -100), (200, -120)]]
LAKE = [(40, -60), (60, -50), (75, -62), (70, -80), (52, -88), (38, -76)]
LAKE2 = (-30, -15)
RIVER = [(24, 50), (40, 20), (30, -20), (52, -55)]
RIVER2 = [(66, -84), (90, -110), (128, -118)]
WOOD = [(-180, 0), (-150, 20), (-110, 10), (-100, -15), (-140, -30), (-175, -20)]


def noise(shape, size, rng):
    """Smooth noise 0..1 with features `size` cells across (a small random picture enlarged)."""
    h, w = shape
    small = rng.random((max(2, int(h / size) + 3), max(2, int(w / size) + 3))).astype(np.float32)
    im = Image.fromarray(small, 'F').resize((int(small.shape[1] * size), int(small.shape[0] * size)), Image.BICUBIC)
    return np.asarray(im)[:h, :w]


def fbm(shape, size, rng, octaves=5, gain=0.5):
    out = np.zeros(shape, np.float32); amp = 1.0; norm = 0.0
    for _ in range(octaves):
        if size < 1.5: break
        out += amp * (noise(shape, size, rng) * 2 - 1); norm += amp; amp *= gain; size /= 2
    return out / norm


def grid(c=C, r=R):
    x = (np.arange(c) + 0.5) / c * W_KM - W_KM / 2
    y = H_KM / 2 - (np.arange(r) + 0.5) / r * H_KM
    return np.meshgrid(x, y)


def dist_line(X, Y, pts):
    d = np.full(X.shape, 1e9, np.float32)
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        vx, vy = bx - ax, by - ay
        t = np.clip(((X - ax) * vx + (Y - ay) * vy) / (vx * vx + vy * vy), 0, 1)
        d = np.minimum(d, np.hypot(X - ax - t * vx, Y - ay - t * vy))
    return d


def smooth_ring(pts, n=12, closed=True):
    """A curve through the points (Catmull-Rom)."""
    P = np.array(pts, float); out = []
    m = len(P)
    idx = range(m) if closed else range(m - 1)
    for i in idx:
        p0, p1, p2, p3 = (P[(i - 1) % m], P[i], P[(i + 1) % m], P[(i + 2) % m]) if closed else (P[max(0, i - 1)], P[i], P[i + 1], P[min(m - 1, i + 2)])
        for k in range(n):
            t = k / n
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    if not closed: out.append(P[-1])
    return np.array(out)


def to_px(pts, c, r):
    return [((x + W_KM / 2) / W_KM * c, (H_KM / 2 - y) / H_KM * r) for x, y in pts]


def mask_of(pts, c, r):
    im = Image.new('L', (c * 2, r * 2), 0)
    ImageDraw.Draw(im).polygon(to_px(pts, c * 2, r * 2), fill=255)
    return np.asarray(im.resize((c, r), Image.LANCZOS), np.float32) / 255


def blur(a, k):
    h, w = a.shape
    im = Image.fromarray(a.astype(np.float32), 'F')
    return np.asarray(im.resize((max(2, int(w / k)), max(2, int(h / k))), Image.BOX).resize((w, h), Image.BICUBIC))


def fill_pits(h):
    """Every hollow filled to its rim (priority flood), so water runs to the edge or the sea."""
    r, c = h.shape; out = h.copy(); done = np.zeros(h.shape, bool); q = []
    for i in range(r):
        for j in (0, c - 1): heapq.heappush(q, (float(h[i, j]), i, j)); done[i, j] = True
    for j in range(c):
        for i in (0, r - 1):
            if not done[i, j]: heapq.heappush(q, (float(h[i, j]), i, j)); done[i, j] = True
    eps = 1e-3
    while q:
        v, i, j = heapq.heappop(q)
        for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            a, b = i + di, j + dj
            if 0 <= a < r and 0 <= b < c and not done[a, b]:
                done[a, b] = True; nv = max(float(h[a, b]), v + eps); out[a, b] = nv; heapq.heappush(q, (nv, a, b))
    return out


def flow(h):
    """How much land drains through each cell (cells), by steepest descent."""
    r, c = h.shape; pad = np.pad(h, 1, mode='edge'); best = np.zeros(h.shape, np.float32); rec = np.arange(r * c).reshape(r, c)
    ii, jj = np.meshgrid(np.arange(r), np.arange(c), indexing='ij')
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            if not di and not dj: continue
            drop = (h - pad[1 + di:1 + di + r, 1 + dj:1 + dj + c]) / np.hypot(di, dj)
            better = drop > best
            best = np.where(better, drop, best)
            rec = np.where(better, np.clip(ii + di, 0, r - 1) * c + np.clip(jj + dj, 0, c - 1), rec)
    order = np.argsort(-h, axis=None); acc = np.ones(r * c, np.float64); recf = rec.ravel()
    for i in order.tolist():
        k = recf[i]
        if k != i: acc[k] += acc[i]
    return acc.reshape(r, c).astype(np.float32)


def build(seed=7):
    rng = np.random.default_rng(seed)
    X, Y = grid()
    shape = X.shape
    warp = 14 * fbm(shape, 90, rng, 3), 14 * fbm(shape, 90, rng, 3)
    Xw, Yw = X + warp[0], Y + warp[1]
    # Lowland: gentle, leaning to the sea in the south-east.
    h = 60 + 35 * fbm(shape, 160, rng, 4) + 0.10 * (-(X - 250) + (Y + 175)) * 0.6
    # The range and its spurs: an envelope along the user's line, ridges within it.
    ridged = 1 - np.abs(fbm(shape, 70, rng, 5, 0.55)); ridged = ridged ** 1.6
    env = np.clip(1 - dist_line(Xw, Yw, RANGE) / 44, 0, 1) ** 1.5
    for s in SPURS: env = np.maximum(env, 0.72 * np.clip(1 - dist_line(Xw, Yw, s) / 30, 0, 1) ** 1.5)
    h += env * (700 + 1500 * ridged) * (0.8 + 0.2 * fbm(shape, 200, rng, 2))
    hill = np.clip(1 - dist_line(Xw, Yw, HILLS) / 38, 0, 1) ** 1.3
    h += hill * (140 + 520 * (0.5 + 0.5 * fbm(shape, 36, rng, 5)))
    # The sea: the user's stroke, its shore roughened a little (small bays and points).
    ds = np.minimum(dist_line(X, Y, SEA[0]), dist_line(X, Y, SEA[1])) - 45 * (1 + 0.22 * fbm(shape, 60, rng, 5, 0.6))
    shore = np.clip(ds / 26, -1, 1)                       # -1 well out at sea, +1 well inland
    h = np.where(shore < 1, h * np.clip(shore, 0, 1) ** 0.8 + np.minimum(0, shore) * 260, h)
    # Valleys: water run over the land carves where much of it gathers (three rounds).
    for _ in range(3):
        f = fill_pits(h + 3.0 * blur(rng.random(shape).astype(np.float32), 3) + 0.6 * rng.random(shape).astype(np.float32))
        a = flow(f)
        cut = np.clip(np.log10(np.maximum(a, 1)) - 1.2, 0, 3.2) / 3.2
        cut = blur(cut, 1.6)
        relief = np.clip((h - blur(h, 40)) / 400 + 0.35, 0.12, 1)
        h = np.where(h > 0, h - cut * relief * 0.24 * np.maximum(h - 70, 0), h)
    acc = flow(fill_pits(h))
    return X, Y, h.astype(np.float32), acc


def carve_line(X, Y, h, pts, width, depth):
    d = dist_line(X, Y, [tuple(p) for p in pts])
    k = np.clip(1 - d / width, 0, 1) ** 2
    floor = blur(np.where(k > 0.5, h, np.nan_to_num(h)), 1)
    return h - k * depth, d


if __name__ == '__main__':
    out = sys.argv[1]
    X, Y, h, acc = build()
    rng = np.random.default_rng(3)
    # The lake drawn: its shore as the hand would draw it free (a curve), a basin under it.
    lake_ring = smooth_ring([(40, -60), (52, -52), (63, -50), (75, -60), (73, -72), (66, -82), (52, -88), (41, -80), (36, -70)], 10)
    lake = mask_of(lake_ring, C, R)
    lake_level = float(np.percentile(h[lake > 0.5], 35))
    soft = blur(lake, 6)
    h = h * (1 - soft) + soft * (lake_level - 4) + (soft - lake) * 0  # the ground settles to the lake's level around it
    h = np.where(lake > 0.5, lake_level - 12 * lake, h)
    # The second lake fills a hollow dug at the place clicked: a small round basin.
    g2 = np.random.default_rng(11)
    ring2 = smooth_ring([(LAKE2[0] + math.cos(t) * q * 1.25, LAKE2[1] + math.sin(t) * q) for t, q in ((k / 7 * 6.2832, 7.5 * (0.8 + 0.4 * g2.random())) for k in range(7))], 10)
    lake2 = mask_of(ring2, C, R)
    level2 = float(np.percentile(h[lake2 > 0.5], 30))
    soft2 = blur(lake2, 5)
    h = h * (1 - soft2) + soft2 * (level2 - 3)
    h = np.where(lake2 > 0.5, level2 - 8, h)
    # The river: the user's line as a curve with small bends, its bed cut so the ground agrees.
    def bends(pts, amp, seed):
        g = np.random.default_rng(seed); P = smooth_ring(pts, 90, closed=False); n = len(P)
        t = np.linspace(0, 1, n); d = np.gradient(P, axis=0); nrm = np.stack([-d[:, 1], d[:, 0]], 1); nrm /= np.maximum(1e-6, np.hypot(nrm[:, 0], nrm[:, 1]))[:, None]
        wob = sum(np.sin(t * f * 6.283 + g.random() * 6.283) * a for f, a in ((4, 1.0), (7, 0.6), (11, 0.35)))
        return P + nrm * (wob * amp * np.sin(np.pi * np.clip(t * 1.1, 0, 1)) ** 0.5)[:, None]
    river = bends(RIVER, 2.2, 1); river2 = bends(RIVER2, 1.8, 2)
    for rv in (river, river2):
        d = dist_line(X, Y, [tuple(p) for p in rv[::8]])
        k = np.clip(1 - d / 5, 0, 1) ** 2
        h = np.where((lake < 0.5) & (lake2 < 0.5) & (h > 0), h - k * np.minimum(40, 0.12 * np.maximum(h, 0) + 6), h)
    wood_ring = smooth_ring(WOOD, 10)
    # Finer, for the pictures: 250 m, with the small roughness a real slope has (more where it is steep).
    h = h.astype(np.float32)
    hi = np.asarray(Image.fromarray(h, 'F').resize((C * UP, R * UP), Image.BICUBIC)).copy()
    gy, gx = np.gradient(hi); slope = np.hypot(gx, gy)
    hi += np.where(hi > 0, fbm(hi.shape, 9, rng, 3) * np.clip(slope * 0.8, 0, 22), 0)
    lake_hi = mask_of(lake_ring, C * UP, R * UP)
    lake2_hi = mask_of(ring2, C * UP, R * UP)
    wood_hi = mask_of(wood_ring, C * UP, R * UP)
    np.savez_compressed(f'{out}/land.npz', h=hi, lake=lake_hi, lake2=lake2_hi, wood=wood_hi, river=river, river2=river2, lake_ring=lake_ring, wood_ring=wood_ring,
                        lake_level=lake_level, level2=level2)
    # For the app (the same land as heights of its own grid).
    h.astype('<f4').tofile(f'{out}/heights-1000x700.f32')
    print('heights', float(h.min()), float(h.max()), 'lake', lake_level, level2)
