# The Earth test of the finer pattern as the app would lay it (D369): in a region, each slot of a fixed lattice (64 px
# square on the ground, every 48 px) takes, by lot, one of the K pieces most like it at 10 km (pieces from more than
# 1,500 km away only), turned or mirrored by lot; slots blended with ramps (their weights' squares summing to one);
# plus the rule from the region's own fine shape. Pictures: the photograph, its 10 km pixels, and those with the pattern.
#   python -I laytest.py <download folder> <earth dump> <earth-4096.f32> <out folder> <pictures folder>
import sys, json, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
DL, DUMP, E4, OUT, PIC = sys.argv[1:6]
os.makedirs(PIC, exist_ok=True)
GW, GH = 16384, 8192; D = 360 / GW; W4, H4 = 4096, 2048; P, S, OV, K = 64, 48, 16, 12
bm = np.memmap(f'{DL}/bm.u8', np.uint8, 'r', shape=(GH, GW, 3))
H = np.memmap(f'{DL}/h.i16', np.int16, 'r', shape=(GH, GW))
s2 = np.fromfile(f'{DUMP}/photo.rgb', np.uint8).reshape(H4, W4, 3).astype(np.float32)
e4 = np.fromfile(E4, np.float32).reshape(H4, W4); hs4 = np.sqrt(np.maximum(e4, 0))
# The library (select.py), laid at GAIN.
pieces = np.load(f'{OUT}/lib-pieces.npy').astype(np.float32); feats = np.load(f'{OUT}/lib-feats.npy'); where = np.load(f'{OUT}/lib-where.npy')
GAIN = float(os.environ.get('GAIN', '1'))
# (Each piece at unit strength; a slot's strength from what it is like, as the Earth's pieces' strength follows it.)
allp = np.load(f'{OUT}/pieces.npy').astype(np.float32); allf = np.load(f'{OUT}/feats.npy')
def SX(f):
    f = np.atleast_2d(f)
    return np.stack([np.ones(len(f)), f[:, 0] / 64, f[:, 1] / 64, f[:, 2] / 64, f[:, 3] / 30, f[:, 4], f[:, 5], (f[:, 0] / 64) ** 2, (f[:, 1] / 64) ** 2, (f[:, 2] / 64) ** 2, f[:, 4] ** 2, f[:, 4] * f[:, 3] / 30, (f[:, 0] - f[:, 2]) / 64], 1)
SB = np.linalg.lstsq(SX(allf), np.log(np.sqrt((allp ** 2).mean((1, 2, 3)))), rcond=None)[0]; del allp
CAP = float(os.environ.get('CAP', '12'))
prms = np.sqrt((pieces ** 2).mean((1, 2, 3))); pieces = pieces / prms[:, None, None, None]
B2 = np.array(json.load(open(f'{OUT}/rule.json'))['L2'], np.float32)
SC = np.array([1 / 12, 1 / 12, 1 / 12, 1 / 6, 1 / 1.0, 10], np.float32)  # how far apart features count
def land_of(r0, c0, rows, cols):
    lb = np.unpackbits(np.fromfile(f'{DL}/land.bits', np.uint8))[:GW * GH].reshape(GH, GW)
    return lb[r0:r0 + rows, c0:c0 + cols].astype(bool)
def ramp(n):
    t = np.arange(n) + 0.5
    return np.minimum(1, np.minimum(t / OV, (n - t) / OV))
R1 = ramp(P)
def orient(p, o):
    if o & 4: p = p.transpose(1, 0, 2)
    if o & 1: p = p[:, ::-1]
    if o & 2: p = p[::-1]
    return p
def hsh(*a):
    h = 2166136261
    for v in a:
        h = ((h ^ (int(v) & 0xffffffff)) * 16777619) & 0xffffffff
    return h
def lay(lat0, lon0, rows, cols, seed=1):
    # slots' rows: every S px of latitude from the pole; in each, slots every S px of ground (n of them round the world)
    r0 = int((90 - lat0) / D); c0 = int((lon0 + 180) / D)
    acc = np.zeros((rows, cols, 3), np.float32); wq = np.zeros((rows, cols), np.float32)
    lat = 90 - (np.arange(r0, r0 + rows) + 0.5) * D; lon = -180 + (np.arange(c0, c0 + cols) + 0.5) * D
    v0 = max(0, (r0 - P) // S); v1 = (r0 + rows) // S + 1
    for v in range(v0, v1 + 1):
        top = v * S; ys = np.arange(r0, r0 + rows) - top; inrow = (ys >= 0) & (ys < P)
        if not inrow.any(): continue
        phi = 90 - (top + P / 2) * D; n = max(1, int(round(GW / S * np.cos(np.radians(phi))))); step = 360 / n; wdeg = step * P / S
        u0 = int(np.floor((lon[0] + 180 - wdeg) / step)); u1 = int(np.floor((lon[-1] + 180) / step)) + 1
        for u in range(u0, u1 + 1):
            west = -180 + u * step; xs = (lon - west) / wdeg * P; incol = (xs >= 0) & (xs < P)
            if not incol.any(): continue
            # what the slot is like at 10 km
            lo = west + wdeg / 2
            rr = np.clip(np.arange(int((90 - (phi + P * D / 2)) / 180 * H4), int((90 - (phi - P * D / 2)) / 180 * H4) + 1), 0, H4 - 1)
            cc = np.arange(int((west + 180) / 360 * W4), int((west + wdeg + 180) / 360 * W4) + 1) % W4
            col = s2[rr][:, cc].reshape(-1, 3).mean(0); hh = hs4[rr][:, cc]
            f = np.array([*col, hh.mean(), hh.std(), np.cos(np.radians(phi))], np.float32)
            far = (np.abs(where[:, 0] - phi) > 14) | (np.abs(((where[:, 1] - lo + 180) % 360) - 180) * np.cos(np.radians(phi)) > 14)
            d = (((feats - f) * SC) ** 2).sum(1); d[~far] = np.inf
            cand = np.argpartition(d, K)[:K]; cand = cand[np.argsort(d[cand])]
            hv = hsh(seed, u, v); q = cand[hv % K]; o = (hv >> 8) % 8
            p = orient(pieces[q], o) * min(CAP, float(np.exp(SX(f) @ SB)[0]))
            yy, xx = ys[inrow], xs[incol]
            y0 = np.clip(np.floor(yy - 0.5).astype(int), 0, P - 2); fy = np.clip(yy - 0.5 - y0, 0, 1)[:, None, None]
            x0 = np.clip(np.floor(xx - 0.5).astype(int), 0, P - 2); fx = np.clip(xx - 0.5 - x0, 0, 1)[None, :, None]
            val = p[y0][:, x0] * (1 - fx) * (1 - fy) + p[y0][:, x0 + 1] * fx * (1 - fy) + p[y0 + 1][:, x0] * (1 - fx) * fy + p[y0 + 1][:, x0 + 1] * fx * fy
            w = (np.interp(yy, np.arange(P) + 0.5, R1)[:, None] * np.interp(xx, np.arange(P) + 0.5, R1)[None, :])
            sub = np.ix_(np.nonzero(inrow)[0], np.nonzero(incol)[0])
            acc[sub] += w[..., None] * val; wq[sub] += w * w
    return acc / np.sqrt(np.maximum(wq, 1e-9))[..., None]
def fields(h, lat, dx, box):
    hz = np.maximum(h, 0); hs = np.sqrt(hz)
    hf = hs - nd.uniform_filter(hs, box, mode='nearest')
    gy, gx = np.gradient(hz, dx); gx = gx / np.maximum(0.05, np.cos(np.radians(lat)))[:, None]
    sl = np.sqrt(np.hypot(gx, gy)); slf = sl - nd.uniform_filter(sl, box, mode='nearest')
    lap = np.zeros_like(hz); lap[1:-1, 1:-1] = (hz[:-2, 1:-1] + hz[2:, 1:-1] + hz[1:-1, :-2] + hz[1:-1, 2:] - 4 * hz[1:-1, 1:-1]) / 1000
    lapf = lap - nd.uniform_filter(lap, box, mode='nearest')
    return np.stack([hf, slf * 10, np.sign(lapf) * np.sqrt(np.abs(lapf))], -1).astype(np.float32), hs
def coarse_up(img):
    h, w = img.shape[:2]; c = img.reshape(h // 4, 4, w // 4, 4, -1).mean((1, 3))
    y = (np.arange(h) + 0.5) / 4 - 0.5; x = (np.arange(w) + 0.5) / 4 - 0.5
    y0 = np.clip(np.floor(y).astype(int), 0, h // 4 - 2); x0 = np.clip(np.floor(x).astype(int), 0, w // 4 - 2)
    fy = np.clip(y - y0, 0, 1)[:, None, None]; fx = np.clip(x - x0, 0, 1)[None, :, None]
    a = c[y0][:, x0]; b = c[y0][:, x0 + 1]; cc = c[y0 + 1][:, x0]; d = c[y0 + 1][:, x0 + 1]
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + cc * (1 - fx) * fy + d * fx * fy
RATIOS = []
REG = {'andes': (-18, -72, 448, 448), 'boreal': (64, 100, 448, 448), 'sahara': (26, 4, 448, 448), 'congo': (2, 18, 448, 448), 'alaska': (66, -150, 448, 448), 'kalahari': (-20, 20, 448, 448),
       'tibet': (36, 84, 448, 448), 'arabia': (22, 44, 448, 448), 'australia': (-22, 124, 448, 448), 'amazon': (-4, -64, 448, 448), 'yukon': (66, -136, 448, 448), 'mongolia': (48, 96, 448, 448),
       'patagonia': (-42, -71, 448, 448), 'basin': (42, -118, 448, 448), 'sahel': (17, 14, 448, 448), 'kazakh': (48, 62, 448, 448), 'tundra': (70, 120, 448, 448), 'ethiopia': (12, 38, 448, 448)}
for name, (lat0, lon0, rows, cols) in REG.items():
    r0 = int(round((90 - lat0) / D / 4)) * 4; c0 = int(round((lon0 + 180) / D / 4)) * 4
    lat0 = 90 - r0 * D; lon0 = -180 + c0 * D
    img = bm[r0:r0 + rows, c0:c0 + cols].astype(np.float32); up = coarse_up(img)
    land = land_of(r0, c0, rows, cols)
    lat = 90 - (np.arange(r0, r0 + rows) + 0.5) * D
    F, hs = fields(H[r0:r0 + rows, c0:c0 + cols].astype(np.float32), lat, 2443.0, 5)
    C = s2[np.clip(np.arange(r0, r0 + rows) // 4, 0, H4 - 1)][:, np.arange(c0, c0 + cols) // 4 % W4]
    ctx = np.concatenate([np.ones((rows, cols, 1), np.float32), C / 64, (hs / 30)[..., None], np.broadcast_to(np.cos(np.radians(lat))[:, None, None], (rows, cols, 1))], -1)
    tie = (F[..., :, None] * ctx[..., None, :]).reshape(rows, cols, -1) @ B2
    rest = lay(lat0, lon0, rows, cols) * GAIN
    out = up + np.where(land[..., None], rest + tie, 0)
    true_band = img - up
    cl = np.unpackbits(np.fromfile(f'{OUT}/clean.bits', np.uint8))[:GW * GH].reshape(GH, GW)[r0:r0 + rows, c0:c0 + cols].astype(bool)
    trest = true_band - tie
    RATIOS.append(np.sqrt((trest[cl] ** 2).mean()) / max(1e-6, np.sqrt((rest[cl] ** 2).mean())) if cl.mean() > 0.3 else np.nan)
    print(f'{name:9s} true band rms {np.sqrt((true_band[land] ** 2).mean()):5.2f}  laid rms {np.sqrt(((rest + tie)[land] ** 2).mean()):5.2f}  (rule {np.sqrt((tie[land] ** 2).mean()):4.2f}) | on clean land ({cl.mean():.2f}): true {np.sqrt((true_band[cl] ** 2).mean()):5.2f} laid {np.sqrt(((rest + tie)[cl] ** 2).mean()):5.2f}', flush=True)
    sheet = np.concatenate([img, np.full((rows, 6, 3), 255), up, np.full((rows, 6, 3), 255), out], 1)
    Image.fromarray(np.clip(sheet, 0, 255).astype(np.uint8)).save(f'{PIC}/{name}.png')
print('the Earth\'s rest over the laid rest on clean land: median', np.nanmedian(RATIOS), [round(float(r), 2) for r in RATIOS])
# (Parts apart for one region, enlarged: the photograph, the rule alone, the pieces alone.)
if len(sys.argv) > 6:
    name = sys.argv[6]; lat0, lon0, rows, cols = REG[name]
    r0 = int(round((90 - lat0) / D / 4)) * 4; c0 = int(round((lon0 + 180) / D / 4)) * 4; lat0 = 90 - r0 * D; lon0 = -180 + c0 * D
    img = bm[r0:r0 + rows, c0:c0 + cols].astype(np.float32); up = coarse_up(img)
    lat = 90 - (np.arange(r0, r0 + rows) + 0.5) * D
    F, hs = fields(H[r0:r0 + rows, c0:c0 + cols].astype(np.float32), lat, 2443.0, 5)
    C = s2[np.clip(np.arange(r0, r0 + rows) // 4, 0, H4 - 1)][:, np.arange(c0, c0 + cols) // 4 % W4]
    ctx = np.concatenate([np.ones((rows, cols, 1), np.float32), C / 64, (hs / 30)[..., None], np.broadcast_to(np.cos(np.radians(lat))[:, None, None], (rows, cols, 1))], -1)
    tie = (F[..., :, None] * ctx[..., None, :]).reshape(rows, cols, -1) @ B2
    rest = lay(lat0, lon0, rows, cols)
    y, x, s = [int(v) for v in sys.argv[7].split(',')]
    parts = [img, up + tie * 2, up + rest]
    sheet = np.concatenate([np.repeat(np.repeat(p[y:y + s, x:x + s], 3, 0), 3, 1) for p in parts], 1)
    Image.fromarray(np.clip(sheet, 0, 255).astype(np.uint8)).save(f'{PIC}/{name}-parts.png')
