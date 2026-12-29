"""The seam along Alaska's border with Canada (D2002): there Mapterhorn's land is of two surveys, and between them runs a groove, a wall or a step, some 60 m wide, straight across the glaciers.
The line of the border is the United States Census Bureau's (states 1:500,000, public domain: https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_state_500k.zip); each straight piece of it
is moved, each end by up to 700 m to the side, to where the ground stands out most from what lies 100 m to either side. Kept are the pieces that stand out plainly, lie along the border (their ends
moved alike; more than 200 m only beside another that was moved alike) and are sharp: the ground's bend from one cell to the next more than 3.5 times that beside it. A ridge is none. Elsewhere
nothing shows, and nothing is mended.
usage: python3 -I alaska.py <the zip> <work folder>        Writes <work folder>/seam.json, [[lon, lat, lon, lat, metres], ...], which sea_mends.py puts into sea-mends.bin; edge-tiles.ts bridges them."""
import http.client, sys, io, json, math, struct, time, zipfile, urllib.request, urllib.error
from functools import lru_cache
import numpy as np
from PIL import Image
Z, N, M = 10, 512, 40075016.7; WIDE, STEP, OVER = 100.0, 35, 140
# Where the published line is further off, seen in the land itself: by the Stikine (moved alike, by up to 200 m).
SEEN = ((-133.0289, 57.9625, -133.0487, 57.9308), (-133.0487, 57.9308, -133.0685, 57.899), (-133.0685, 57.899, -133.0883, 57.8672), (-133.0883, 57.8672, -133.1081, 57.8353), (-133.1081, 57.8353, -133.1279, 57.8035),
        (-133.1279, 57.8035, -133.1477, 57.7716), (-133.1477, 57.7716, -133.0812, 57.7608), (-133.0812, 57.7608, -133.0148, 57.7501), (-133.0148, 57.7501, -132.9483, 57.7393), (-132.7327, 57.6821, -132.6898, 57.6459),
        (-132.6898, 57.6459, -132.6621, 57.6155), (-132.6621, 57.6155, -132.6344, 57.585), (-132.6344, 57.585, -132.6066, 57.5545), (-132.6066, 57.5545, -132.5789, 57.5239), (-132.5789, 57.5239, -132.561, 57.5055),
        (-132.2864, 57.1817, -132.3211, 57.1466), (-132.3211, 57.1466, -132.3559, 57.1115), (-132.103, 56.9277, -132.1184, 56.8906), (-141.002, 60.8536, -141.002, 60.8235), (-135.5205, 59.7847, -135.4518, 59.7986))
# And a strip 700 m wide that lies 200 to 400 m too high across the upper Hubbard Glacier: its middle line, and how far to go over it.
STRIP = ((-139.99, 60.185, -139.899, 60.234), (-0.05, 2.7), 330, 400)
row = lambda la: (1 - np.arcsinh(np.tan(np.radians(la))) / math.pi) / 2
@lru_cache(300)
def tile(x, y):
    for k in range(5):
        try: a = np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(f'https://tiles.mapterhorn.com/{Z}/{x}/{y}.webp', headers={'User-Agent': 'Mozilla/5.0'}), timeout=30).read())).convert('RGB')).astype(np.float32); return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
        except urllib.error.HTTPError as e:
            if e.code == 404: return np.zeros((N, N), np.float32)
        except (OSError, http.client.HTTPException): pass
        time.sleep(1 + k)
    raise SystemExit(f'no answer for {Z}/{x}/{y}')
def at(X, Y):                                          # heights at places in pixels of the whole zoom, between the four cells about them
    u, v = X - 0.5, Y - 0.5; i, j = np.floor(u).astype(int), np.floor(v).astype(int); a, b = u - i, v - j; out = np.zeros(X.shape)
    for dj, di, w in ((0, 0, (1 - a) * (1 - b)), (0, 1, a * (1 - b)), (1, 0, (1 - a) * b), (1, 1, a * b)):
        q, p = j + dj, i + di; h = np.zeros(X.shape); ty, tx = q // N, p // N
        for t in set(zip(tx.ravel().tolist(), ty.ravel().tolist())): m = (tx == t[0]) & (ty == t[1]); h[m] = tile(*t)[q[m] % N, p[m] % N]
        out += w * h
    return out
def border(path):                                      # Alaska's outline from the Arctic Ocean to Portland Canal, read out of the shapefile by hand
    z = zipfile.ZipFile(path); name = next(n for n in z.namelist() if n.endswith('.shp')); b, d = z.read(name), z.read(name[:-3] + 'dbf'); n, h, l = struct.unpack('<IHH', d[4:12]); k = next(i for i in range(n) if b'Alaska' in d[h + i * l:h + (i + 1) * l]); o = 100
    for _ in range(k): o += 8 + 2 * struct.unpack('>I', b[o + 4:o + 8])[0]
    r = b[o + 8:o + 8 + 2 * struct.unpack('>I', b[o + 4:o + 8])[0]]; parts, points = struct.unpack('<ii', r[36:44]); s = struct.unpack(f'<{parts}i', r[44:44 + 4 * parts]) + (points,); P = np.frombuffer(r[44 + 4 * parts:44 + 4 * parts + 16 * points], '<f8').reshape(-1, 2)
    a = next(P[s[q]:s[q + 1] - 1] for q in range(parts) if ((np.abs(P[s[q]:s[q + 1], 0] + 141) < 0.004) & (P[s[q]:s[q + 1], 1] > 60)).any()); i = int(np.argmax(np.where(np.abs(a[:, 0] + 141) < 0.01, a[:, 1], -99)))
    for w in (1, -1):
        q = a[(i + w * np.arange(len(a))) % len(a)]
        if abs(q[1, 0] + 141) < 0.01 and q[1, 1] < q[0, 1]: return q[:int(np.argmax((q[:, 1] < 55.95) & (q[:, 0] > -130.2))) + 1]
K = 2 ** Z * N; places = lambda L: np.stack([(np.asarray(L)[:, 0] + 180) / 360 * K, row(np.asarray(L)[:, 1]) * K], 1); metres = lambda y: M / K / math.cosh(math.pi * (1 - 2 * y / K)); degrees = lambda q: (round(float(q[0]) / K * 360 - 180, 5), round(math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * q[1] / K)))), 5))
def fit(a, b, side):                                   # the straight piece from a to b moved to where the ground stands out most: how much there, how much elsewhere, how far its ends were moved, how sharp it is, its ends
    m = metres((a[1] + b[1]) / 2); d = b - a; l = float(np.hypot(*d)); n = np.array([-d[1], d[0]]) / l; off = np.arange(-side, side + 1, STEP) / m; g = np.linspace(0, 1, max(8, int(l / 1.5))); w = WIDE / m
    X, Y = [a[c] + d[c] * g[None, :] + n[c] * off[:, None] for c in (0, 1)]; s = np.abs(at(X, Y) - (at(X - n[0] * w, Y - n[1] * w) + at(X + n[0] * w, Y + n[1] * w)) / 2)
    # (what stands out along the line from `off[u]` at its one end to `off[v]` at the other: the middle one of the cells on it)
    u, v = np.meshgrid(np.arange(len(off)), np.arange(len(off)), indexing='ij'); f = u[..., None] * (1 - g) + v[..., None] * g; c = np.floor(f).astype(int); h = np.arange(len(g)); r = f - c; z = np.median(s[c, h] * (1 - r) + s[np.minimum(c + 1, len(off) - 1), h] * r, axis=2); u, v = np.unravel_index(int(z.argmax()), z.shape)
    A, B = a + n * off[u], b + n * off[v]; d = B - A; n = np.array([-d[1], d[0]]) / np.hypot(*d); o = np.arange(-14, 15) * 30.0; H = at(*[A[c] + d[c] * g[None, :] + n[c] * o[:, None] / m for c in (0, 1)]); bend = np.median(np.abs(H[:-2] - 2 * H[1:-1] + H[2:]), axis=1); o = np.abs(o[1:-1])
    return float(z[u, v]), float(np.median(z)), off[u] * m, off[v] * m, float(bend[o <= 65].max() / max(1, np.median(bend[o >= 150]))), A, B
if __name__ == '__main__':
    t0 = time.time(); P = places(border(sys.argv[1])); L = []
    for p, q in zip(P[:-1], P[1:]):
        km = float(np.hypot(*(q - p))) * metres((p[1] + q[1]) / 2) / 1000; k = max(1, round(km / 4)); L += [fit(p + (q - p) * i / k, p + (q - p) * (i + 1) / k, 700) for i in range(k)] if km >= 0.3 else []          # (in pieces of some 4 km)
    near = lambda p, q: float(np.hypot(*(p[6] - q[5]))) * metres(q[5][1]) < 250 and abs(p[3] - q[2]) < 150; plain = [p for p in L if p[0] >= 6 and p[0] >= 2.5 * p[1] and p[4] >= 3.5 and abs(p[2] - p[3]) <= 140 and (max(abs(p[2]), abs(p[3])) < 200 or p[0] >= 3 * p[1])]
    out = [p for i, p in enumerate(plain) if max(abs(p[2]), abs(p[3])) < 200 or any(0 <= j < len(plain) and near(*((plain[j], p) if j < i else (p, plain[j]))) for j in (i - 1, i + 1))]; print(len(out), 'pieces of', len(L))
    for p in SEEN:
        q = fit(*places([p[:2], p[2:]]), 210); print('seen: stands out %.0f m, else %.0f; moved %d and %d; sharp %.1f' % q[:5], p)
        if q[0] >= 5 and q[4] >= 3.5: out.append(q)
    (a, b), (s, e), aside, wide = places([STRIP[0][:2], STRIP[0][2:]]), *STRIP[1:]; d = b - a; l = float(np.hypot(*d)); n = np.array([-d[1], d[0]]) / l * aside / metres(a[1]); a, b = a + d * s + n, a + d * e + n; ends = []; far = []
    by = lambda q: 0 < np.dot(q - a, d) / l < np.hypot(*(b - a)) and abs(np.dot(q - a, n)) / np.hypot(*n) * metres(q[1]) < wide          # (what lies under the strip is mended with it)
    for p in [p for p in out if not (by(p[5]) or by(p[6]))]: r = 60 / metres(p[5][1]) * (p[6] - p[5]) / np.hypot(*(p[6] - p[5])); ends.append((p[5] - r, p[6] + r)); far.append(OVER)          # (and 60 m on at both ends)
    ends.append((a, b)); far.append(wide)
    json.dump([[*degrees(a), *degrees(b), f] for (a, b), f in zip(ends, far)], open(sys.argv[2].rstrip('/') + '/seam.json', 'w')); print(len(ends), 'in all, %.0f km' % sum(float(np.hypot(*(b - a))) * metres(a[1]) / 1000 for a, b in ends), round(time.time() - t0), 's')
