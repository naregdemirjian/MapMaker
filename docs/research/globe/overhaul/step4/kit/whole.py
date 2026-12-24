"""The whole sky unrolled, and charts of three constellations (step 4's sheets).
   python3 whole.py <out folder> <the data/globe folder before> <the new sky's folder> [<the real bright stars' list>]
The folder before holds stars-glow-2k.webp and stars-points.bin; the new sky's (data/globe now, or a build's folder)
sky-glow.webp, sky-stars.bin and sky-stars-earth.bin. Both skies are drawn alike: the glow through the globe's film (applook.py), each star a small
round spot holding its light. The sky is unrolled by the galaxy's own longitude (0 in the middle, rising leftward) and
latitude. The charts: the list's stars to magnitude 5.3 as dots, in the frames of kit/sky-views.mjs's shots."""
import sys, os, json, zlib, struct, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import applook as A
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi
OUT, TODAY, NEW = (p.rstrip('/') + '/' for p in sys.argv[1:4])
LIST = sys.argv[4] if len(sys.argv) > 4 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..', '..', '..', 'scripts', 'sky-bright-stars.json')
os.makedirs(OUT, exist_ok=True)
def glow_of(path):
    g = np.asarray(Image.open(path).convert('RGB')).astype(np.float32); return 2.0 ** (16 * g / 255 - 16)
def stars_of(*paths):
    """Several files' stars together."""
    parts = [stars_in(p) for p in paths]
    return np.concatenate([p[0] for p in parts]), np.concatenate([p[1] for p in parts])
def stars_in(path):
    """The stars' directions (the sky's own axes) and light (the star map's units times a steradian)."""
    f = open(path, 'rb').read(); assert f[:4] == b'STP2'
    n, w, h = struct.unpack('<iii', f[4:16]); raw = zlib.decompress(f[16:])
    k = np.cumsum(np.frombuffer(raw, '<u4', n).astype(np.int64)); sub = np.frombuffer(raw, np.uint8, n, n * 4)
    x = (k % w) + ((sub >> 4) + 0.5) / 16; y = (k // w) + ((sub & 15) + 0.5) / 16
    light = 2.0 ** (np.frombuffer(raw, np.uint8, n * 3, n * 5).reshape(n, 3) / 255 * 26 - 16)
    ra = (0.5 - x / w) * 2 * np.pi; dec = (0.5 - y / h) * np.pi
    d = np.stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)], 1)
    return d, light * ((2 * np.pi / w) * (np.pi / h) * np.cos(dec))[:, None]
def unrolled(glow, stars, W=2000):
    H = W // 2
    l = np.radians(180 - (np.arange(W) + 0.5) / W * 360); b = np.radians(90 - (np.arange(H) + 0.5) / H * 180)
    g = np.stack([np.cos(b)[:, None] * np.cos(l)[None, :], np.cos(b)[:, None] * np.sin(l)[None, :], np.sin(b)[:, None] * np.ones((1, W))], -1)
    img = A.from_map(glow, g @ A.AX.T)
    d, e = stars; gd = d @ A.AX
    ll = np.degrees(np.arctan2(gd[:, 1], gd[:, 0])); bb = np.degrees(np.arcsin(np.clip(gd[:, 2], -1, 1)))
    px = (180 - ll) / 360 * W; py = (90 - bb) / 180 * H
    # (A dot's share of the sky, at the band; a star's spot 0.7 dots wide, as the globe draws it.)
    sr = (2 * np.pi / W) ** 2; acc = np.zeros((H, W, 3))
    np.add.at(acc, (np.clip(py.astype(int), 0, H - 1), np.clip(px.astype(int), 0, W - 1)), e / sr)
    img = img + np.stack([ndi.gaussian_filter(acc[..., c], 0.7, mode='wrap') for c in range(3)], -1)
    return Image.fromarray((A.film(img) * 255 + 0.5).astype(np.uint8))
unrolled(glow_of(TODAY + 'stars-glow-2k.webp'), stars_of(TODAY + 'stars-points.bin')).save(OUT + 'whole-today.jpg', quality=90)
unrolled(glow_of(NEW + 'sky-glow.webp'), stars_of(NEW + 'sky-stars.bin', NEW + 'sky-stars-earth.bin')).save(OUT + 'whole-new.jpg', quality=90)
# ---- the charts
L = json.load(open(LIST)); S = np.array(L['stars'] if isinstance(L, dict) else L, float)
ra, dec, mag = np.radians(S[:, 0]), np.radians(S[:, 1]), S[:, 2]
D = np.stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)], 1)
def font(size):
    for p in ('/usr/share/fonts/opentype/inter/Inter-Regular.otf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default()
NAMES = {
    'orion': [('Betelgeuse', 88.79, 7.41), ('Rigel', 78.63, -8.20), ('Bellatrix', 81.28, 6.35), ('Saiph', 86.94, -9.67), ('Alnitak', 85.19, -1.94), ('Alnilam', 84.05, -1.20), ('Mintaka', 83.00, -0.30), ('Sirius', 101.29, -16.72), ('Aldebaran', 68.98, 16.51), ('Procyon', 114.83, 5.22)],
    'bear': [('Dubhe', 165.93, 61.75), ('Merak', 165.46, 56.38), ('Phecda', 178.46, 53.69), ('Megrez', 183.86, 57.03), ('Alioth', 193.51, 55.96), ('Mizar', 200.98, 54.93), ('Alkaid', 206.89, 49.31), ('Arcturus', 213.92, 19.18)],
    'cross': [('Acrux', 186.65, -63.10), ('Mimosa', 191.93, -59.69), ('Gacrux', 187.79, -57.11), ('Imai', 183.79, -58.75), ('Alpha Centauri', 219.90, -60.83), ('Hadar', 210.96, -60.37)],
}
VIEWS = {'orion': (83.8, 0, 40), 'bear': (180, 55, 50), 'cross': (190, -60, 40)}
for name, (r0, d0, fov) in VIEWS.items():
    fwd = A.dirv(np.radians(r0), np.radians(d0)); up = np.array([0, 0, 1.0]); up = up - (up @ fwd) * fwd; up /= np.linalg.norm(up); right = np.cross(fwd, up)
    t = np.tan(np.radians(fov) / 2); z = D @ fwd; ok = (z > 0.1) & (mag < 5.3)
    x = (D @ right) / (z * t) * A.W / 2 + A.W / 2; y = A.H / 2 - (D @ up) / (z * t) * A.W / 2
    im = Image.new('RGB', (A.W, A.H), (250, 250, 246)); dr = ImageDraw.Draw(im)
    for i in np.nonzero(ok)[0]:
        if 0 <= x[i] < A.W and 0 <= y[i] < A.H:
            r = max(1.2, 9.5 - 1.75 * (mag[i] + 1.5) * 0.92); dr.ellipse((x[i] - r, y[i] - r, x[i] + r, y[i] + r), fill=(20, 20, 20))
    f = font(20)
    for label, a, d in NAMES[name]:
        v = A.dirv(np.radians(a), np.radians(d)); i = int(np.argmax(D @ v)); off = np.degrees(np.arccos(min(1, D[i] @ v)))
        print('%-15s the list\'s nearest star: %.3f degrees off, magnitude %.2f' % (label, off, mag[i]))
        if z[i] > 0.1 and 0 <= x[i] < A.W - 90 and 12 <= y[i] < A.H: dr.text((x[i] + 12, y[i] - 12), label, font=f, fill=(120, 30, 30))
    im.save(OUT + 'chart-' + name + '.png')
