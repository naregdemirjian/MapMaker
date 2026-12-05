# The land's small relief as pictures (D343): the same places of several worlds side by side, shaded by their slopes
# alone (light from the north-west, the heights times EXAG), land grey, sea blue.
#   python small-relief-sheet.py <out.jpg> "<lon,lat,km across;...>" "Title=heights" ...
import numpy as np, sys, os
from PIL import Image, ImageDraw, ImageFont
H, W = 2048, 4096
EXAG = float(os.environ.get('EXAG', '12')); PX = int(os.environ.get('PX', '520'))
def load(f):
    n = os.path.getsize(f)
    return np.fromfile(f, dtype=np.int16 if n == H * W * 2 else np.float32).reshape(H, W).astype(np.float32)
def window(h, lon, lat, km, px):
    # (A plane touching the globe at the place: gnomonic is near enough at these sizes.)
    R = 6371.0; xs = (np.arange(px) + 0.5) / px * km - km / 2; X, Y = np.meshgrid(xs, -xs)
    la0, lo0 = np.radians(lat), np.radians(lon); rho = np.hypot(X, Y) + 1e-9; c = rho / R
    la = np.arcsin(np.cos(c) * np.sin(la0) + Y * np.sin(c) * np.cos(la0) / rho)
    lo = lo0 + np.arctan2(X * np.sin(c), rho * np.cos(la0) * np.cos(c) - Y * np.sin(la0) * np.sin(c))
    fy = (90 - np.degrees(la)) / 180 * H - 0.5; fx = ((np.degrees(lo) + 180) % 360) / 360 * W - 0.5
    y0 = np.clip(np.floor(fy).astype(int), 0, H - 2); x0 = np.floor(fx).astype(int); ty = fy - y0; tx = fx - x0
    a = h[y0, x0 % W]; b = h[y0, (x0 + 1) % W]; c2 = h[y0 + 1, x0 % W]; d = h[y0 + 1, (x0 + 1) % W]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c2 * (1 - tx) + d * tx) * ty
def shade(z, km):
    d = km * 1000 / z.shape[0]; gy, gx = np.gradient(z * EXAG, d)
    nx, ny, nz = -gx, gy, np.ones_like(z); l = np.sqrt(nx * nx + ny * ny + nz * nz)
    s = (nx * -0.5 + ny * 0.5 + nz * 0.707) / l
    v = np.clip(40 + 250 * (s - 0.707) / 0.707 * 1.6 + 130, 0, 255)
    rgb = np.stack([v, v, v * 0.95], -1); sea = z <= 0
    rgb[sea] = np.array([70, 110, 160]) ; return rgb.astype(np.uint8)
out, places, worlds = sys.argv[1], [tuple(float(v) for v in p.split(',')) for p in sys.argv[2].split(';')], [a.split('=') for a in sys.argv[3:]]
hs = [(t, load(f)) for t, f in worlds]
sheet = Image.new('RGB', (len(hs) * (PX + 8) + 8, len(places) * (PX + 30) + 34), 'white'); dr = ImageDraw.Draw(sheet)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18)
except Exception: font = ImageFont.load_default()
for i, (t, h) in enumerate(hs):
    dr.text((8 + i * (PX + 8), 6), t, fill='black', font=font)
    for j, (lon, lat, km) in enumerate(places):
        sheet.paste(Image.fromarray(shade(window(h, lon, lat, km, PX), km)), (8 + i * (PX + 8), 34 + j * (PX + 30) + 22))
        if i == 0: dr.text((8, 34 + j * (PX + 30)), '%g km across, at %g, %g' % (km, lon, lat), fill='black', font=font)
sheet.save(out, quality=88)
