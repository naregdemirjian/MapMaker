# Where water would run on a piece of land: hollows filled (lowest first), each cell draining to its steepest lower
# neighbour, the cells above it counted. Returns the filled surface and the count.
import heapq, numpy as np
def run(h, eps=1e-3):
    H, W = h.shape; n = H * W; z = np.maximum(h, 0).astype(np.float64).ravel().tolist(); closed = bytearray(n); heap = []
    sea = (h <= 0); edge = np.zeros((H, W), bool); edge[0] = edge[-1] = True; edge[:, 0] = edge[:, -1] = True
    for i in np.flatnonzero((sea | edge).ravel()).tolist(): closed[i] = 1; heap.append((z[i], i))
    heapq.heapify(heap); order = []; pop, push = heapq.heappop, heapq.heappush
    while heap:
        zc, c = pop(heap); order.append(c); y, x = divmod(c, W)
        for dy in (-1, 0, 1):
            yy = y + dy
            if yy < 0 or yy >= H: continue
            for dx in (-1, 0, 1):
                xx = x + dx
                if xx < 0 or xx >= W or (dx == 0 and dy == 0): continue
                k = yy * W + xx
                if closed[k]: continue
                closed[k] = 1
                if z[k] <= zc: z[k] = zc + eps
                push(heap, (z[k], k))
    Z = np.array(z).reshape(H, W); best = np.full((H, W), 0.0); recv = np.arange(n).reshape(H, W).copy(); idx = np.arange(n).reshape(H, W)
    Zp = np.pad(Z, 1, mode='edge'); Ip = np.pad(idx, 1, mode='edge')
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dx == 0 and dy == 0: continue
            d = (Z - Zp[1 + dy:1 + dy + H, 1 + dx:1 + dx + W]) / (1.4142 if dx and dy else 1.0); m = d > best
            best[m] = d[m]; recv[m] = Ip[1 + dy:1 + dy + H, 1 + dx:1 + dx + W][m]
    acc = [1.0] * n; r = recv.ravel().tolist()
    for c in reversed(order):
        k = r[c]
        if k != c: acc[k] += acc[c]
    return Z, np.array(acc).reshape(H, W)
def hollows(h, Z):
    land = h > 0; d = (Z - np.maximum(h, 0))[land]
    return round(float((d > 10).mean() * 100), 1), round(float(d.mean()), 1)
def draw(im, acc, h, lo=250.0):
    """Blue lines where more than `lo` cells drain through, thicker with more."""
    from PIL import Image
    from scipy.ndimage import maximum_filter
    a = np.asarray(im).astype(np.float32); land = h > 0
    for thr, wd, al in ((lo, 1, 0.55), (lo * 8, 2, 0.75), (lo * 60, 3, 0.9)):
        m = (acc > thr) & land
        if wd > 1: m = maximum_filter(m, wd)
        a[m] = a[m] * (1 - al) + np.array([70, 130, 190], np.float32) * al
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
