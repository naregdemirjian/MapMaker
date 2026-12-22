# A rough sketch of the aim close in, made outside the app: the app's own terrain picture of the Alps
# (relief and lakes kept) with the land's colour set from the heights: forest below the tree line,
# mountain meadow above it, bare rock on steep and high ground, snow above the snow line.
#   WORK=<scratch folder> python3 -I sketch_close.py <view> <lon> <lat> <zoom> <tile zoom> <out.png> [flat.png]
# (run from the repository's folder, after now.e2e.ts: it reads the height tiles the app downloaded for the view.
#  The altitudes of the tree line and the snow line are set by hand for the Valais: a sketch, not the rule.)
import sys, math, os
import numpy as np
from PIL import Image

S = os.environ['WORK'].rstrip('/') + '/'            # the scratch folder: now/ (the app's pictures), ref/ (downloads), work/, sketch/
REPO = os.environ.get('REPO', os.getcwd()).rstrip('/') + '/'
TILES = REPO + '.tmp/now-projects/.terrain-tiles/'
view, lon0, lat0, zoom, tz, out = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]), int(sys.argv[5]), sys.argv[6]
W, H = 1916, 1118
k = 0.96 * W / 360 * 2 ** zoom
T = np.asarray(Image.open(S + f'now/terrain-{view}.png').convert('RGB'), dtype=np.float32) / 255

lon = lon0 + (np.arange(W) + 0.5 - W / 2) / k
lat = lat0 - (np.arange(H) + 0.5 - H / 2) / k
n = 2 ** tz * 256
X = (lon + 180) / 360 * n
Y = (1 - np.log(np.tan(np.radians(lat)) + 1 / np.cos(np.radians(lat))) / math.pi) / 2 * n
tx0, tx1 = int(X.min() // 256) - 1, int(X.max() // 256) + 1
ty0, ty1 = int(Y.min() // 256) - 1, int(Y.max() // 256) + 1
mos = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), dtype=np.float32)
missing = 0
for tx in range(tx0, tx1 + 1):
    for ty in range(ty0, ty1 + 1):
        p = f'{TILES}{tz}/{tx}/{ty}.png'
        if not os.path.exists(p): missing += 1; continue
        a = np.asarray(Image.open(p).convert('RGB'), dtype=np.float32)
        mos[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
print('tiles missing', missing)
MX, MY = np.meshgrid(X - tx0 * 256 - 0.5, Y - ty0 * 256 - 0.5)
x0 = np.clip(np.floor(MX).astype(int), 0, mos.shape[1] - 2); y0 = np.clip(np.floor(MY).astype(int), 0, mos.shape[0] - 2)
fx = MX - x0; fy = MY - y0
h = (mos[y0, x0] * (1 - fx) + mos[y0, x0 + 1] * fx) * (1 - fy) + (mos[y0 + 1, x0] * (1 - fx) + mos[y0 + 1, x0 + 1] * fx) * fy

# slope and which way the ground faces
dx = 111320 * math.cos(math.radians(lat0)) / k; dy = 111320 / k
def smooth(a, r=1):
    for _ in range(r):
        a = (np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1) + 4 * a) / 8
    return a
hs_ = smooth(h, 2)
gx = (np.roll(hs_, -1, 1) - np.roll(hs_, 1, 1)) / (2 * dx)     # rising eastward
gy = (np.roll(hs_, 1, 0) - np.roll(hs_, -1, 0)) / (2 * dy)     # rising northward
slope = np.degrees(np.arctan(np.hypot(gx, gy)))
south = np.clip(-gy / np.maximum(np.hypot(gx, gy), 1e-4), -1, 1) * np.clip(slope / 15, 0, 1)   # +1: faces the sun (south), -1: north

hex3 = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)], dtype=np.float32)
FOREST, VALLEY, MEADOW, HIGHMEADOW, ROCK, SNOW = map(hex3, ['#39532f', '#5f7240', '#75763f', '#857f5e', '#8d857a', '#eef1f4'])
ss = lambda a, lo, hi: np.clip((a - lo) / (hi - lo), 0, 1) ** 2 * (3 - 2 * np.clip((a - lo) / (hi - lo), 0, 1))
tree_line = 2050 + 120 * south          # the Valais: about 2,000 m in shade, 2,200 m facing the sun
snow_line = 3000 - 180 * south * -1 * 0 + 0   # one line for the sketch
hf = smooth(h, 1)
col = np.broadcast_to(FOREST, (H, W, 3)).copy()
flat_low = (1 - ss(slope, 2.5, 7)) * (1 - ss(hf, 900, 1300))            # the valley floors: fields and meadows
col = col * (1 - flat_low[..., None]) + VALLEY * flat_low[..., None]
m = ss(hf, tree_line - 110, tree_line + 110)[..., None]                 # above the tree line: mountain meadow
col = col * (1 - m) + MEADOW * m
m = ss(hf, 2250, 2650)[..., None]                                       # higher: thinner, greyer grass
col = col * (1 - m) + HIGHMEADOW * m
rock = np.maximum(ss(hf, 2550, 2900), ss(slope, 34, 46) * ss(hf, 1500, 2100))[..., None]   # bare rock: high ground and steep faces
col = col * (1 - rock) + ROCK * rock
snow = (ss(hf, snow_line - 140 + 160 * np.clip(south, 0, 1), snow_line + 160 + 160 * np.clip(south, 0, 1)) * (1 - 0.75 * ss(slope, 40, 55)))[..., None]
col = col * (1 - snow) + SNOW * snow

stops = [(0, '#3c4d3a'), (300, '#4a5a3e'), (1000, '#5e6144'), (2000, '#6f664c'), (3000, '#7d7464'), (4500, '#968f86'), (6000, '#bdbab4'), (8000, '#e4e3e0')]
sh = np.array([s[0] for s in stops], dtype=np.float32)
sc = np.array([hex3(s[1]) for s in stops], dtype=np.float32)
B = np.stack([np.interp(h, sh, sc[:, c]) for c in range(3)], axis=-1)
lum = lambda a: 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
sea = T[..., 2] > 1.3 * T[..., 0] + 0.02
YT, YB = lum(T), lum(B)
f = YT / np.maximum(YB, 1e-3)
kk = np.clip((YT - YB) / np.maximum(1 - YB, 1e-3), 0, 1)[..., None]
shaded = np.where(f[..., None] <= 1, col * np.clip(f, 0, 1)[..., None], col + (1 - col) * kk)
res = np.where(sea[..., None], T, shaded)
Image.fromarray(np.clip(res * 255 + 0.5, 0, 255).astype(np.uint8)).save(out)
if len(sys.argv) > 7:
    Image.fromarray(np.clip(np.where(sea[..., None], T, col) * 255 + 0.5, 0, 255).astype(np.uint8)).save(sys.argv[7])
print('ok', out, 'heights', float(h.min()), float(h.max()))
