# A trial for step 3, outside the app (nothing of it is built): made-up clouds from causes, over the real Earth, beside
# the app's own Earth and NASA's photographs. The recipe it ended at, after three drawings and three mixes (22 December).
#   python3 -I weather.py <folder of cover.py> <out.jpg> [seed] [month 0-11]    (numpy, Pillow; 2 minutes)
# 1. Winds: the mean wind by latitude, and storms by lot in the storm belts (a low, a high, a low ...), carried by it.
# 2. The air over each dot is traced back two days. Air that came from nearer the equator rose: cloud. From nearer the
#    pole it sank: clear, with cells of broken cloud over the sea. Drawn together from far apart: a front, thick.
# 3. Lumps by lot, each size stretched by the wind for as long as clouds of that size live; in storms fine streaks,
#    all drawn out for 15 hours (more fine dots instead drown the storms: cotton wool, though the numbers liked it).
# 4. Ranked by latitude from 0 to 1; there is cloud where the rank is over 1 - cover: so the cover asked for is the cover
#    drawn. How thick: by how far over, on the curve of the Earth's own cloud picture.
import json, os, subprocess, sys, time
import numpy as np
from PIL import Image, ImageDraw, ImageFont
Image.MAX_IMAGE_PIXELS = None
F, OUT = sys.argv[1], sys.argv[2]; seed = int(sys.argv[3]) if len(sys.argv) > 3 else 1; month = int(sys.argv[4]) if len(sys.argv) > 4 else 9
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../../..')); W, H = 2048, 1024; d = np.pi / 180; R = 6371.0; t0 = time.time()
say = lambda *a: print('%4.0f s' % (time.time() - t0), *a, flush=True); norm = lambda a: a / np.linalg.norm(a, axis=-1, keepdims=True); lat_of = lambda q: np.arcsin(np.clip(q[..., 2], -1, 1)) / d
def grid(W, H):
    LA, LO = np.meshgrid((90 - (np.arange(H) + .5) * 180 / H) * d, (-180 + (np.arange(W) + .5) * 360 / W) * d, indexing='ij'); return np.stack([np.cos(LA) * np.cos(LO), np.cos(LA) * np.sin(LO), np.sin(LA)], -1).astype(np.float32)
def noise(p, s):   # gradient noise in three dimensions
    q = np.floor(p).astype(np.int64); f = (p - q).astype(np.float32); u = f * f * f * (f * (f * 6 - 15) + 10); out = np.zeros(p.shape[:-1], np.float32)
    for c in range(8):
        o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1]); g = q + o; h = (g[..., 0] * 73856093) ^ (g[..., 1] * 19349663) ^ (g[..., 2] * 83492791) ^ (s * 2654435761); h = (h ^ (h >> 13)) * 1274126177 & 0x7fffffff; h ^= h >> 16
        a = (h & 1023) / 1023 * 2 * np.pi; z = (h >> 10 & 1023) / 511.5 - 1; r = np.sqrt(1 - z * z); e = f - o; w = np.where(o[0], u[..., 0], 1 - u[..., 0]) * np.where(o[1], u[..., 1], 1 - u[..., 1]) * np.where(o[2], u[..., 2], 1 - u[..., 2])
        out += (w * (r * np.cos(a) * e[..., 0] + r * np.sin(a) * e[..., 1] + z * e[..., 2])).astype(np.float32)
    return out * 1.5
# ---- the winds (m/s, as vectors, on 512 x 256; spin 1: turning as the Earth does, -1: the other way round)
def winds(seed, hadley=35.0, spin=1, storms=8, w=512, h=256):
    p = grid(w, h).reshape(-1, 3).astype(np.float64); la = lat_of(p); east = np.stack([-p[:, 1], p[:, 0], 0 * p[:, 0]], 1); east /= np.maximum(np.linalg.norm(east, axis=1, keepdims=True), 1e-6); rng = np.random.default_rng(seed); belt = hadley + 13; v = []
    mean = east * (13 * np.exp(-((np.abs(la) - belt) / 13) ** 2) - 6 * np.exp(-(la / 15) ** 2))[:, None]
    for hem in (1, -1):
        for i in range(storms):   # a low, then a high, round the belt
            lon0 = 360 * (i + rng.uniform(-.28, .28)) / storms
            v.append(dict(lat=hem * (belt + rng.normal(4, 5)), lon=lon0, r=1.12 * rng.uniform(520, 980), V=14 + .85 * rng.uniform(0, 13), turn=hem * spin, u=rng.uniform(8, 13), n=hem * rng.uniform(1, 4), age=rng.uniform(-1.5, 1.5)))
            v.append(dict(lat=hem * (belt - rng.uniform(3, 11)), lon=lon0 + 180 / storms + rng.normal(0, 5), r=rng.uniform(1000, 1500), V=rng.uniform(8, 14), turn=-hem * spin, u=rng.uniform(7, 11), n=0, age=0))
    for i in range(26): v.append(dict(lat=rng.uniform(-22, 22), lon=rng.uniform(0, 360), r=rng.uniform(250, 600), V=rng.uniform(3, 8), turn=rng.choice([-1, 1]), u=-6, n=0, age=0))
    for i in range(60): v.append(dict(lat=rng.choice([-1, 1]) * rng.uniform(22, 80), lon=rng.uniform(0, 360), r=rng.uniform(180, 420), V=.5 * rng.uniform(4, 10), turn=rng.choice([-1, 1]), u=8, n=0, age=0))
    def at(t):   # t: seconds from now
        out = mean.copy()
        for s in v:
            a = (s['lat'] + s['n'] * t / 111000) * d; o = s['lon'] * d + s['u'] * t / (R * 1000 * max(.2, np.cos(a))); cr = np.cross(np.array([np.cos(a) * np.cos(o), np.cos(a) * np.sin(o), np.sin(a)]), p); q = np.linalg.norm(cr, axis=1)
            x = np.arctan2(q, p @ np.array([np.cos(a) * np.cos(o), np.cos(a) * np.sin(o), np.sin(a)])) * R / s['r']; near = x < 5; life = np.exp(-((t / 86400 + s['age']) / 2.6) ** 2) if s['age'] else 1
            out[near] += cr[near] / np.maximum(q[near], 1e-9)[:, None] * (s['turn'] * s['V'] * life * x[near] * np.exp(.5 - x[near] ** 2 / 2))[:, None]
        return out.reshape(h, w, 3).astype(np.float32)
    return at
def read(v, p):
    h, w = v.shape[:2]; x = (np.arctan2(p[..., 1], p[..., 0]) / (2 * np.pi) + .5) * w - .5; y = (.5 - np.arcsin(np.clip(p[..., 2], -1, 1)) / np.pi) * h - .5; i, j = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32); fx, fy = (x - i)[..., None].astype(np.float32), (y - j)[..., None].astype(np.float32); a, b = np.clip(j, 0, h - 1), np.clip(j + 1, 0, h - 1)
    return (v[a, i % w] * (1 - fx) + v[a, (i + 1) % w] * fx) * (1 - fy) + (v[b, i % w] * (1 - fx) + v[b, (i + 1) % w] * fx) * fy
p = grid(W, H); at = winds(seed); STEP = 3; path = [p]; q = p; dt = STEP * 3600.   # where the air was, every three hours back
for k in range(48 // STEP): mid = norm(q - read(at(-k * dt), q) * np.float32(dt / 2 / (R * 1000))); q = norm(q - read(at(-(k + .5) * dt), mid) * np.float32(dt / (R * 1000))); path.append(q)
say('traced')
def ago(hours): k = min(max(hours, 0) / STEP, len(path) - 1.001); i = int(k); return norm(path[i] * np.float32(1 - k + i) + path[i + 1] * np.float32(k - i))
def lumps(largest, count, hours, power, k0, kind='plain', same=False):   # sizes halved from the largest (km); hours: how long one of 1,000 km is stretched
    n = np.zeros((H, W), np.float32); s = 0
    for k in range(count):
        L = largest / 2 ** k
        if L < 1.7 * 40030 / W: continue
        a = noise(ago(hours if same else min(48, hours * (L / 1000) ** (2 / 3))) * np.float32(R / L) + 7.3 * (k0 + k), seed * 100 + k0 + k); w = (L / largest) ** power
        n += w * (a * 2.2 if kind == 'plain' else np.abs(a) * 4.4 - 1 if kind == 'puffs' else 1 - np.abs(a) * 4.4); s += w * w
    return n / np.sqrt(s)
E = json.load(open(f'{F}/earth.json')); Z = np.load(f'{F}/rule.npz'); cell = np.stack([np.cos(np.array(E['lat']) * d) * np.cos(np.array(E['lon']) * d), np.cos(np.array(E['lat']) * d) * np.sin(np.array(E['lon']) * d), np.sin(np.array(E['lat']) * d)], -1)
def field(f):   # from the climate's cells to the picture
    g = grid(512, 256).reshape(-1, 3); out = np.zeros(len(g))
    for a in range(0, len(g), 16000): D = g[a:a + 16000] @ cell.T; k = np.argpartition(-D, 6, 1)[:, :6]; w = np.exp(-(np.arccos(np.clip(np.take_along_axis(D, k, 1), -1, 1)) / .055) ** 2) + 1e-6; out[a:a + 16000] = (f[k] * w).sum(1) / w.sum(1)
    return np.asarray(Image.fromarray(out.reshape(256, 512).astype(np.float32)).resize((W, H), Image.BICUBIC))
sea = 1 - field(np.array(E['land'])).clip(0, 1); cover = (field(Z['stretched'][month]) / 100).clip(.02, .99); lat = lat_of(p); al = np.abs(lat)
was = np.abs(lat_of(ago(42))); rise = np.tanh((al - was) / 7.5); gy, gx = np.gradient(was); front = np.clip(np.log(np.maximum(np.hypot(gy * H / 180, gx * W / 360 / np.maximum(.15, np.cos(lat * d))), 1e-3)) / 2.2, 0, 1)
mid = np.exp(-(np.maximum(0, np.abs(al - 52) - 8) / 13) ** 2); trop = np.exp(-(al / 13) ** 2); rest = np.clip(1 - mid - trop, 0, 1)   # the storm belts, the rain line, between them (on another planet: from its own belts)
wide = lumps(2600, 8, 30, .36, 0); fine = lumps(330, 5, 7, .22, 20); puffs = lumps(190, 4, 8, .15, 40, 'puffs'); cells = lumps(95, 3, 8, .1, 60, 'cells'); clump = lumps(1300, 7, 16, .3, 80); streaks = lumps(420, 5, 15, .16, 100, 'plain', True); patches = lumps(3600, 4, 20, .55, 120); say('lumps')
storm = 1.05 * rise + .7 * front * np.clip(rise + .3, 0, 1) + (.5 + .3 * front) * wide + .12 * fine + .8 * (.55 + .75 * front) * streaks + .6 * np.clip(-rise, 0, 1) * sea * cells
trade = .55 * wide + .2 * fine + .22 * puffs + .6 * patches + .28 * streaks; line = .8 * clump + .3 * wide + .12 * puffs + .6 * patches
index = mid * storm + trop * line + rest * trade; rank = np.zeros_like(index); rows = H // 90
for y in range(0, H, rows): s = np.sort(index[max(0, y - 2 * rows):y + 3 * rows].ravel()[::7]); rank[y:y + rows] = np.searchsorted(s, index[y:y + rows]) / len(s)
cloud = np.interp(np.clip((1 - rank) / cover, 0, 1), [0, .0046, .083, .25, .48, .62, .80, .91, 1], [1, .9, .7, .5, .3, .2, .1, .05, 0]).astype(np.float32); Image.fromarray((cloud * 255).astype(np.uint8)).save(OUT.replace('.jpg', '.png')); say('clouds')
# ---- the sheet
lin = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4); srgb = lambda x: np.where(x <= .0031308, 12.92 * x, 1.055 * np.clip(x, 0, 1) ** (1 / 2.4) - .055); pic = lambda n, m: np.asarray(Image.open(f'{ROOT}/data/globe/{n}').convert(m).resize((W, H), Image.LANCZOS), dtype=np.float32) / 255
ground = lin(pic('earth-day-8k.webp', 'RGB')) * 1.6; over = lambda c: ground * (1 - np.clip(c, 0, 1)[..., None]) + np.array([.86, .88, .9]) * np.clip(c, 0, 1)[..., None]
def globe(img, la, lo, N):
    y, x = np.meshgrid(1 - (np.arange(N) + .5) * 2 / N, -1 + (np.arange(N) + .5) * 2 / N, indexing='ij'); r2 = x * x + y * y; z = np.sqrt(np.clip(1 - r2, 0, 1)); a, b = la * d, lo * d; f = z * np.cos(a) - y * np.sin(a)
    c = read(img, np.stack([f * np.cos(b) - x * np.sin(b), f * np.sin(b) + x * np.cos(b), z * np.sin(a) + y * np.cos(a)], -1)); l = np.clip(z * .95 + x * .075 + y * .045, 0, 1)[..., None]; out = (c + np.array([.09, .153, .288]) * (1 - z)[..., None] ** 2.2 + np.array([.018, .035, .075])) * l; out[r2 > 1] = 0
    return Image.fromarray((srgb(out) * 255).clip(0, 255).astype(np.uint8))
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15)
except OSError: font = ImageFont.load_default()
N = 470; views = [(0, 20, '20151022100451', 'Africa'), (0, -170, '20151022224113', 'the Pacific'), (8, -45, '20160417150053', 'the Atlantic'), (15, 170, '20160417003633', 'the north Pacific')]; sheet = Image.new('RGB', (4 * N + 18, 3 * (N + 24)), (20, 20, 20)); dr = ImageDraw.Draw(sheet); real = over(np.clip((pic('earth-clouds-8k.webp', 'L') - .06) * 1.15, 0, 1)); mine = over(cloud); os.makedirs(f'{F}/epic', exist_ok=True)
for i, (la, lo, e, name) in enumerate(views):
    f = f'{F}/epic/{e}.jpg'
    if not os.path.exists(f): subprocess.run(['curl', '-s', '-f', '-m', '60', '-o', f, f'https://epic.gsfc.nasa.gov/archive/natural/{e[:4]}/{e[4:6]}/{e[6:8]}/jpg/epic_1b_{e}.jpg'])
    ph = Image.open(f).convert('RGB') if os.path.exists(f) else Image.new('RGB', (100, 100)); w, h = ph.size; k = .8 * min(w, h); ph = ph.crop((int(w / 2 - k / 2), int(h / 2 - k / 2), int(w / 2 + k / 2), int(h / 2 + k / 2))).resize((N, N), Image.LANCZOS)
    for r, (im, text) in enumerate(((globe(mine, la, lo, N), f'made up (the trial), {name}'), (globe(real, la, lo, N), f"the app's own Earth, {name}"), (ph, f'photograph, {name} (NASA EPIC)'))): sheet.paste(im, (i * (N + 6), r * (N + 24))); dr.text((i * (N + 6) + 4, r * (N + 24) + N + 3), text, fill=(230, 230, 230), font=font)
sheet.save(OUT, quality=86); w = np.cos(np.radians(lat)); say('cover asked %.1f %%; drawn, by its own order, %.1f %%; thicker than a twentieth %.1f %% (the Earth\'s picture: 58.9)' % (100 * (cover * w).sum() / w.sum(), 100 * ((rank > 1 - cover) * w).sum() / w.sum(), 100 * ((cloud > .05) * w).sum() / w.sum()))
