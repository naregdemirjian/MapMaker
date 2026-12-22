# A rough sketch of the aim, made outside the app: the app's own terrain picture (its relief and sea kept)
# with the land's colour replaced by Blue Marble's colours, smoothed and re-toned.
#   WORK=<scratch folder> [TILE_Z=<zoom of the app's cached height tiles>] python3 -I sketch_far.py <view> <lon> <lat> <zoom> <out.png> [blur] [variant a|b] [flat.png]
# (run from the repository's folder, after now.e2e.ts, refcrop.py and heights.mts)
import sys, math, os
import numpy as np
from PIL import Image, ImageFilter

S = os.environ['WORK'].rstrip('/') + '/'            # the scratch folder: now/ (the app's pictures), ref/ (downloads), work/, sketch/
REPO = os.environ.get('REPO', os.getcwd()).rstrip('/') + '/'
view, lon0, lat0, zoom, out = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]), sys.argv[5]
blur = float(sys.argv[6]) if len(sys.argv) > 6 else 2.0
variant = sys.argv[7] if len(sys.argv) > 7 else 'a'
W, H = 1916, 1118
k = 0.96 * W / 360 * 2 ** zoom  # pixels per degree

T = np.asarray(Image.open(S + f'now/terrain-{view}.png').convert('RGB'), dtype=np.float32) / 255
R = Image.open(S + f'work/refs/bmng-{view}.png').convert('RGB')

# heights at every pixel (bilinear from the bundled 4096 x 2048 grid)
g = np.fromfile(S + 'work/earth-4096.i16', dtype='<i2').reshape(2048, 4096).astype(np.float32)
xs = lon0 + (np.arange(W) + 0.5 - W / 2) / k
ys = lat0 - (np.arange(H) + 0.5 - H / 2) / k
gx = (xs + 180) / 360 * 4096 - 0.5
gy = (90 - ys) / 180 * 2048 - 0.5
GX, GY = np.meshgrid(gx, np.clip(gy, 0, 2047))
x0 = np.floor(GX).astype(int); y0 = np.floor(GY).astype(int)
fx = GX - x0; fy = GY - y0
def at(yy, xx): return g[np.clip(yy, 0, 2047), xx % 4096]
h = (at(y0, x0) * (1 - fx) + at(y0, x0 + 1) * fx) * (1 - fy) + (at(y0 + 1, x0) * (1 - fx) + at(y0 + 1, x0 + 1) * fx) * fy
tz = int(os.environ.get('TILE_Z', '0'))
if tz:   # finer heights from the tiles the app itself downloaded for this view
    TILES = REPO + '.tmp/now-projects/.terrain-tiles/'
    n = 2 ** tz * 256
    X = (xs + 180) / 360 * n
    Y = (1 - np.log(np.tan(np.radians(ys)) + 1 / np.cos(np.radians(ys))) / math.pi) / 2 * n
    tx0, tx1 = int(X.min() // 256) - 1, int(X.max() // 256) + 1
    ty0, ty1 = int(Y.min() // 256) - 1, int(Y.max() // 256) + 1
    mos = np.full(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.nan, dtype=np.float32)
    miss = 0
    for tx in range(tx0, tx1 + 1):
        for ty in range(ty0, ty1 + 1):
            pth = f'{TILES}{tz}/{tx}/{ty}.png'
            if not os.path.exists(pth): miss += 1; continue
            a = np.asarray(Image.open(pth).convert('RGB'), dtype=np.float32)
            mos[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    MX, MY = np.meshgrid(X - tx0 * 256 - 0.5, Y - ty0 * 256 - 0.5)
    mx0 = np.clip(np.floor(MX).astype(int), 0, mos.shape[1] - 2); my0 = np.clip(np.floor(MY).astype(int), 0, mos.shape[0] - 2)
    ffx = MX - mx0; ffy = MY - my0
    hf = (mos[my0, mx0] * (1 - ffx) + mos[my0, mx0 + 1] * ffx) * (1 - ffy) + (mos[my0 + 1, mx0] * (1 - ffx) + mos[my0 + 1, mx0 + 1] * ffx) * ffy
    print('tiles missing', miss, 'pixels without fine heights', int(np.isnan(hf).sum()))
    h = np.where(np.isnan(hf), h, hf)

# the terrain view's own land colours by height (its "Natural" choice)
stops = [(0, '#3c4d3a'), (300, '#4a5a3e'), (1000, '#5e6144'), (2000, '#6f664c'), (3000, '#7d7464'), (4500, '#968f86'), (6000, '#bdbab4'), (8000, '#e4e3e0')]
hs = np.array([s[0] for s in stops], dtype=np.float32)
cs = np.array([[int(s[1][i:i + 2], 16) / 255 for i in (1, 3, 5)] for s in stops], dtype=np.float32)
B = np.stack([np.interp(h, hs, cs[:, c]) for c in range(3)], axis=-1)

lum = lambda a: 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
sea = T[..., 2] > 1.3 * T[..., 0] + 0.02   # the app's sea and lakes: kept as they are

# Blue Marble's land colours, smoothed without the sea bleeding in
Rn = np.asarray(R, dtype=np.float32) / 255
water = (Rn[..., 2] > Rn[..., 0] * 1.15) & (Rn[..., 2] > Rn[..., 1] * 0.92) & (lum(Rn) < 0.45)
w = (~water).astype(np.float32)
def gb(a, r):
    im = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r)), dtype=np.float32) / 255
def nblur(a, w, r):
    num = np.stack([gb(a[..., c] * w, r) for c in range(3)], axis=-1)
    den = gb(w, r)[..., None]
    return num / np.maximum(den, 1e-3), den[..., 0]
C, den = nblur(Rn, w, blur)
Cw, denw = nblur(Rn, w, blur * 6)        # a wide fill for places Blue Marble shows as water
t = np.clip(den / 0.35, 0, 1)[..., None]
C = C * t + Cw * (1 - t)

# re-toning: lightness and strength of colour brought into the terrain view's own range
def rgb2lab(a):
    a = np.where(a > 0.04045, ((a + 0.055) / 1.055) ** 2.4, a / 12.92)
    M = np.array([[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.0721750], [0.0193339, 0.1191920, 0.9503041]], dtype=np.float32)
    xyz = a @ M.T / np.array([0.95047, 1.0, 1.08883], dtype=np.float32)
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], axis=-1)
def lab2rgb(l):
    fy = (l[..., 0] + 16) / 116; fx = fy + l[..., 1] / 500; fz = fy - l[..., 2] / 200
    f = np.stack([fx, fy, fz], axis=-1)
    xyz = np.where(f > 0.206893, f ** 3, (f - 16 / 116) / 7.787) * np.array([0.95047, 1.0, 1.08883], dtype=np.float32)
    M = np.array([[3.2404542, -1.5371385, -0.4985314], [-0.9692660, 1.8760108, 0.0415560], [0.0556434, -0.2040259, 1.0572252]], dtype=np.float32)
    a = np.clip(xyz @ M.T, 0, 1)
    return np.where(a > 0.0031308, 1.055 * a ** (1 / 2.4) - 0.055, 12.92 * a)
lab = rgb2lab(C)
L, a_, b_ = lab[..., 0], lab[..., 1], lab[..., 2]
chroma = np.hypot(a_, b_)
if variant == 'a':
    Lx = [0, 14, 22, 36, 52, 70, 82, 90, 100]
    Ly = [22, 28, 32, 40, 49, 58, 64, 68, 72]
    cgain = 0.9
else:
    Lx = [0, 14, 22, 36, 52, 70, 82, 90, 100]
    Ly = [20, 25, 29, 40, 51, 60, 66, 70, 74]
    cgain = 0.92
L2 = np.interp(L, Lx, Ly)
snow = np.clip((L - 72) / 18, 0, 1) * (1 - np.clip((chroma - 6) / 10, 0, 1))   # bright and colourless: ice and snow
L2 = L2 * (1 - snow) + (86 + 8 * np.clip((L - 80) / 20, 0, 1)) * snow
gain = cgain * (1 - 0.25 * np.clip((chroma - 25) / 25, 0, 1))                   # the strongest oranges calmed most
if variant != 'a':
    hue = np.degrees(np.arctan2(b_, a_))
    green = np.clip((hue - 92) / 18, 0, 1)                                      # greens a little fuller, so forest stands apart from savanna
    gain = gain * (1 + 0.35 * green)
lab2 = np.stack([L2, a_ * gain, b_ * gain - 1.5 * snow], axis=-1)
C2 = lab2rgb(lab2)

# the app's own relief, read off its picture and laid on the new colours
YT, YB = lum(T), lum(B)
f = YT / np.maximum(YB, 1e-3)
dark = np.clip(f, 0, 1)[..., None]
kk = np.clip((YT - YB) / np.maximum(1 - YB, 1e-3), 0, 1)[..., None]
shaded = np.where(f[..., None] <= 1, C2 * dark, C2 + (1 - C2) * kk)
res = np.where(sea[..., None], T, shaded)
Image.fromarray(np.clip(res * 255 + 0.5, 0, 255).astype(np.uint8)).save(out)
if len(sys.argv) > 8:
    Image.fromarray(np.clip(np.where(sea[..., None], T, C2) * 255 + 0.5, 0, 255).astype(np.uint8)).save(sys.argv[8])
print('ok', out)
