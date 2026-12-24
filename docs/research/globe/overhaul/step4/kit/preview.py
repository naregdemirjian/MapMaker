"""Pictures of a sky for judging (the step's kit): the whole sky unrolled, and views as the globe draws them.
   python3 preview.py <folder with glow.f32 + stars.f32 | today:<data/globe>> <out prefix> [views...]
   view: name:lon,lat,fov  (galactic degrees, fov across 1210 dots)   or  all  (whole sky, 2000 wide)
"""
import sys, zlib, struct, os, numpy as np
from PIL import Image
from scipy import ndimage as ndi
src, out = sys.argv[1], sys.argv[2]; views = sys.argv[3:]
GLOW_UNIT = float(os.environ.get('GLOW_UNIT', '1e-4')); STAR_GAIN = 0.12; EXPO = float(os.environ.get('EXPO', '5.5'))
def star_light(m):
    # (sky-maker.ts starMapLight)
    at = lambda q: 4.33e-5 * 10 ** (-0.2513 * (q + 0.135))
    mid = at(5.5) * (4.6e-7 / at(5.5)) ** (m - 5.5)
    return np.where(m <= 5.5, at(m), np.where(m <= 6.5, mid, 4.6e-7 * 10 ** (-0.456 * (m - 6.5))))
# galactic <-> equatorial
def dirv(ra, dec): return np.array([np.cos(dec)*np.cos(ra), np.cos(dec)*np.sin(ra), np.sin(dec)])
X = dirv(np.radians(266.40499), np.radians(-28.93617)); Z0 = dirv(np.radians(192.85948), np.radians(27.12825))
Z = Z0 - (X@Z0)*X; Z /= np.linalg.norm(Z); Y = np.cross(Z, X)
AX = np.stack([X, Y, Z], 1)        # picture = AX @ galaxy
if src.startswith('today:'):
    root = src[6:]
    g = np.asarray(Image.open(f'{root}/stars-glow-2k.webp').convert('RGB')).astype(np.float32)
    glow = 2.0 ** (16 * g / 255 - 16)
    f = open(f'{root}/stars-points.bin','rb').read(); n, PW, PH = struct.unpack('<iii', f[4:16]); raw = zlib.decompress(f[16:])
    k = np.cumsum(np.frombuffer(raw[:4*n], '<u4').astype(np.int64)); sub = np.frombuffer(raw[4*n:5*n], np.uint8); lb = np.frombuffer(raw[5*n:8*n], np.uint8).reshape(n,3)
    x = (k % PW) + ((sub >> 4) + 0.5)/16; y = (k // PW) + ((sub & 15) + 0.5)/16
    ra = (0.5 - x/PW)*2*np.pi; dec = (0.5 - y/PH)*np.pi
    sdir = np.stack([np.cos(dec)*np.cos(ra), np.cos(dec)*np.sin(ra), np.sin(dec)], 1)
    sflux = (2.0 ** (lb/255*26 - 16)) * ((2*np.pi/PW)*(np.pi/PH)*np.cos(dec))[:,None]
else:
    raw = np.fromfile(f'{src}/glow.f32', np.float32); H = int(round((raw.size/6) ** 0.5)); W = 2*H
    glow = raw.reshape(H, W, 3) * GLOW_UNIT
    if os.environ.get('GRAIN', '1') == '1' and os.path.exists(f'{src}/glow.rgba'):
        gb = np.fromfile(f'{src}/glow.rgba', np.uint8).reshape(H, W, 4)[..., :3].astype(np.float32)
        glow = 2.0 ** (16 * gb / 255 - 16) * (GLOW_UNIT / 1e-4)
    parts = [np.fromfile(f'{src}/stars.f32', np.float32).reshape(-1, 7)]
    if os.environ.get('EARTH') == '1':
        parts = [parts[0][parts[0][:,3] >= 6.5], np.fromfile(f'{src}/stars-earth.f32', np.float32).reshape(-1, 7)]
    s = np.concatenate(parts); sdir = s[:, :3]; sflux = star_light(s[:, 3])[:, None] * s[:, 4:7]
H, W = glow.shape[:2]
def film(x):
    # (An S-curve near the globe's: grey 0.18 to 0.5, a soft shoulder; then the screen's gamma.)
    x = np.maximum(x, 0); l = x @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    t = (l / (l + 0.18 * 2.2)) ** 1.0
    y = x * (t / np.maximum(l, 1e-9))[..., None]
    y = y + (np.maximum(y - 1, 0).sum(-1, keepdims=True)) * 0.5          # (burnt-out colours go to white)
    return (np.clip(y, 0, 1) ** (1 / 2.2) * 255 + 0.5).astype(np.uint8)
def sample(d):
    ra = np.arctan2(d[..., 1], d[..., 0]); dec = np.arcsin(np.clip(d[..., 2], -1, 1))
    u = ((0.5 - ra/(2*np.pi)) % 1.0) * W - 0.5; v = (0.5 - dec/np.pi) * H - 0.5
    return np.stack([ndi.map_coordinates(glow[..., c], [v, u], order=1, mode='grid-wrap') for c in range(3)], -1)
def view(name, lon, lat, fov, PWd=1210, PHd=1118, gal=True):
    fwd = (AX @ dirv(np.radians(lon), np.radians(lat))) if gal else dirv(np.radians(lon), np.radians(lat))
    pole = AX @ np.array([0, 0, 1.0]) if gal else np.array([0, 0, 1.0])
    right = np.cross(fwd, pole); right /= np.linalg.norm(right); up = np.cross(right, fwd)
    th = np.tan(np.radians(fov)/2); xs = (np.arange(PWd) + 0.5 - PWd/2) / (PWd/2) * th; ys = -(np.arange(PHd) + 0.5 - PHd/2) / (PWd/2) * th
    d = fwd[None, None, :] - xs[None, :, None] * right[None, None, :] + ys[:, None, None] * up[None, None, :]      # (the sky seen from inside: east to the left)
    d /= np.linalg.norm(d, axis=-1, keepdims=True)
    img = sample(d) * STAR_GAIN
    z = sdir @ fwd; m = z > 0.05
    px = -(sdir[m] @ right) / (z[m] * th) * (PWd/2) + PWd/2; py = -(sdir[m] @ up) / (z[m] * th) * (PWd/2) + PHd/2
    kpx = 2 * th / PWd; pixsr = kpx * kpx * z[m] ** 3; sig = 0.7
    amp = sflux[m] / pixsr[:, None] / (2*np.pi*sig*sig) * STAR_GAIN
    ok = (px > -3) & (px < PWd + 3) & (py > -3) & (py < PHd + 3); px, py, amp = px[ok], py[ok], amp[ok]
    pts = np.zeros((PHd, PWd, 3), np.float32)
    ix = np.floor(px).astype(int); iy = np.floor(py).astype(int)
    for dy in range(-2, 4):
        for dx in range(-2, 4):
            xx = ix + dx; yy = iy + dy; w = np.exp(-((xx + 0.5 - px) ** 2 + (yy + 0.5 - py) ** 2) / (2*sig*sig))
            k = (xx >= 0) & (xx < PWd) & (yy >= 0) & (yy < PHd)
            np.add.at(pts, (yy[k], xx[k]), amp[k] * w[k, None])
    img = (img + pts) * EXPO
    # (The lens's glow: a little of the light spread wide.)
    cl = np.minimum(img, 3000.0); bl = np.zeros_like(img); 
    for sgm, wgt in [(2, 0.4), (6, 0.3), (18, 0.2), (50, 0.1)]:
        bl += wgt * np.stack([ndi.gaussian_filter(cl[..., c], sgm, mode='nearest') for c in range(3)], -1)
    img = img * 0.97 + bl * 0.03
    Image.fromarray(film(img)).save(f'{out}-{name}.jpg', quality=92)
def whole(name, PWd=2000):
    PHd = PWd // 2
    # galactic unrolled: longitude 180 at the left edge, 0 in the middle, rising leftward
    l = np.radians(180 - (np.arange(PWd) + 0.5) / PWd * 360); b = np.radians(90 - (np.arange(PHd) + 0.5) / PHd * 180)
    dg = np.stack([np.cos(b)[:, None] * np.cos(l)[None, :], np.cos(b)[:, None] * np.sin(l)[None, :], np.sin(b)[:, None] * np.ones((1, PWd))], -1)
    d = dg @ AX.T
    img = sample(d) * STAR_GAIN
    sg = sdir @ AX; sl = np.arctan2(sg[:, 1], sg[:, 0]); sb = np.arcsin(np.clip(sg[:, 2], -1, 1))
    px = ((180 - np.degrees(sl)) % 360) / 360 * PWd; py = (90 - np.degrees(sb)) / 180 * PHd
    pixsr = (2*np.pi/PWd) * (np.pi/PHd) * np.maximum(np.cos(sb), 0.05)
    amp = sflux / pixsr[:, None] * STAR_GAIN * 0.5
    pts = np.zeros((PHd, PWd, 3), np.float32); ix = np.clip(px.astype(int), 0, PWd-1); iy = np.clip(py.astype(int), 0, PHd-1)
    np.add.at(pts, (iy, ix), amp)
    pts = np.stack([ndi.gaussian_filter(pts[..., c], 0.6, mode='wrap') for c in range(3)], -1)
    Image.fromarray(film((img + pts) * EXPO)).save(f'{out}-{name}.jpg', quality=92)
for v in views:
    if v == 'all': whole('all')
    else:
        name, rest = v.split(':'); a = [float(t) for t in rest.split(',')]
        view(name, a[0], a[1], a[2])
