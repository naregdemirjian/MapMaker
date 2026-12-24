"""A view of the sky as the app's eye camera shows it in the dark (step 4, round 2): the glow through the globe's own
film (../../kit/applook.py) and the stars as the globe draws them (each a small round spot, its light by the globe's
rule for true light), from the sky before, a sky's files, or a part worked out by patch.ts.
   python3 look2.py <out.jpg> <l> <b> <lens> source [source ...]
   source: before | files:<folder with sky-glow.webp and the stars' files>[:own] | patch:<prefix>
Sources are stacked top to bottom (SIDE=1: side by side). BEFORE=<folder of the sky before> (stars-glow-2k.webp,
stars-points.bin). STARS=0 leaves the stars out. SIZE=1250x681 (the globe's picture at the user's window)."""
import sys, os, json, zlib, struct, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'kit'))
import applook as A
from PIL import Image
from scipy import ndimage as ndi
BEFORE = os.environ.get('BEFORE', '')
if BEFORE: A.TODAY_GLOW = os.path.join(BEFORE, 'stars-glow-2k.webp')
A.W, A.H = (int(v) for v in os.environ.get('SIZE', '1250x681').split('x'))
STARS = os.environ.get('STARS', '1') != '0'
TRUE = dict(k=3.864e-7 / 4e-8, at=4.33e-5, power=0.592)          # light.ts TRUE_STAR over TRUE_GLOW
LUM = np.array([0.2126, 0.7152, 0.0722])

def stars_in(path):
    """A stars' file of the globe's: directions (the sky's own axes) and light (the star map's units times a steradian)."""
    f = open(path, 'rb').read(); assert f[:4] == b'STP2'
    n, w, h = struct.unpack('<iii', f[4:16]); raw = zlib.decompress(f[16:])
    k = np.cumsum(np.frombuffer(raw, '<u4', n).astype(np.int64)); sub = np.frombuffer(raw, np.uint8, n, n * 4)
    x = (k % w) + ((sub >> 4) + 0.5) / 16; y = (k // w) + ((sub & 15) + 0.5) / 16
    light = 2.0 ** (np.frombuffer(raw, np.uint8, n * 3, n * 5).reshape(n, 3) / 255 * 26 - 16)
    ra = (0.5 - x / w) * 2 * np.pi; dec = (0.5 - y / h) * np.pi
    d = np.stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)], 1)
    return d, light * ((2 * np.pi / w) * (np.pi / h) * np.cos(dec))[:, None]

def star_map_light(mag):
    """sky-maker.ts starMapLight: a star's light on the globe's star map by its magnitude."""
    at = lambda m: 4.33e-5 * 10 ** (-0.2513 * (m + 0.135))
    faint = 4.6e-7
    return np.where(mag <= 5.5, at(mag), np.where(mag <= 6.5, at(5.5) * (faint / at(5.5)) ** (mag - 5.5), faint * 10 ** (-0.456 * (mag - 6.5))))

def draw_stars(d, e, fwd, up, fov):
    """The stars' layer of a view: d directions (the sky's axes), e their light (map units times a steradian)."""
    W, H = A.W, A.H
    up = up - (up @ fwd) * fwd; up /= np.linalg.norm(up); right = np.cross(fwd, up)
    t = np.tan(np.radians(fov) / 2); z = d @ fwd; ok = z > 0.05
    d, e, z = d[ok], e[ok], z[ok]
    x = (d @ right) / (z * t) * W / 2 + W / 2; y = H / 2 - (d @ up) / (z * t) * W / 2
    ok = (x > -3) & (x < W + 3) & (y > -3) & (y < H + 3); x, y, e, z = x[ok], y[ok], e[ok], z[ok]
    k = 2 * t / W; pixel_sr = k * k * z ** 3
    lum = e @ LUM
    f = TRUE['k'] * (lum / TRUE['at']) ** TRUE['power']
    v = e * (f / pixel_sr)[:, None]
    acc = np.zeros((H + 8, W + 8, 3))
    # (Shared out over the four dots about its place, then the globe's round spot.)
    xf, yf = x - 0.5 + 4, y - 0.5 + 4; x0, y0 = np.floor(xf).astype(int), np.floor(yf).astype(int); fx, fy = xf - x0, yf - y0
    for dx, dy, wgt in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
        xi, yi = np.clip(x0 + dx, 0, W + 7), np.clip(y0 + dy, 0, H + 7)
        np.add.at(acc, (yi, xi), v * wgt[:, None])
    acc = np.stack([ndi.gaussian_filter(acc[..., c], 0.62) for c in range(3)], -1)
    return acc[4:H + 4, 4:W + 4]

def source(src, l, b, fov):
    d = A.rays(l, b, fov); fwd = A.gal(l, b); up = A.gal(0, 90)
    if abs(b) > 80: up = A.gal(0, 0)
    p = src.split(':')
    if p[0] == 'before':
        img = A.from_map(A.today_map(), d)
        if STARS: img = img + draw_stars(*stars_in(os.path.join(BEFORE, 'stars-points.bin')), fwd, up, fov)
        return img
    if p[0] == 'files':
        g = np.asarray(Image.open(os.path.join(p[1], 'sky-glow.webp')).convert('RGB')).astype(np.float32)
        img = A.from_map(2.0 ** (16 * g / 255 - 16), d)
        if STARS:
            parts = [stars_in(os.path.join(p[1], n)) for n in ('sky-stars.bin', 'sky-stars-own.bin' if len(p) > 2 else 'sky-stars-earth.bin')]
            img = img + draw_stars(np.concatenate([q[0] for q in parts]), np.concatenate([q[1] for q in parts]), fwd, up, fov)
        return img
    if p[0] == 'patch':
        m = json.load(open(p[1] + '.json'))
        g = np.fromfile(p[1] + '.f32', np.float32).reshape(m['H'], m['W'], 3)
        img = A.from_strip(g, m['l0'], m['l1'], m['b0'], m['b1'], d) * float(os.environ.get('UNIT', '3.6e-4'))
        sf = p[1] + '.stars.f32'
        if STARS and os.path.exists(sf):
            s = np.fromfile(sf, np.float32).reshape(-1, 7)
            if os.environ.get('REAL', '1') == '1':
                # (The real Earth's sky: the model's own bright stars give way to the list's.)
                s = s[s[:, 3] >= 6.5]
                e = json.load(open(os.path.join(HERE, '..', '..', '..', '..', '..', '..', '..', 'scripts', 'sky-bright-stars.json')))['stars']
                E = np.array([r for r in e if r[2] < 6.5], float); ra, dec = np.radians(E[:, 0]), np.radians(E[:, 1])
                ed = np.stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)], 1)
                img = img + draw_stars(ed, star_map_light(E[:, 2])[:, None] * colours(E[:, 3]), fwd, up, fov)
            img = img + draw_stars(s[:, :3] @ A.AX.T, star_map_light(s[:, 3])[:, None] * s[:, 4:7], fwd, up, fov)
        return img
    raise SystemExit('source?')

def colours(teff):
    """A star's colour by its temperature, as bright as white (a plain fit, for the bright stars of the list)."""
    t = np.clip(np.asarray(teff, float), 2500, 30000) / 5772
    r = np.clip(t ** -0.9, 0.55, 1.9); b = np.clip(t ** 1.3, 0.25, 1.9); g = np.ones_like(t)
    c = np.stack([r, g, b], 1); return c / (c @ LUM)[:, None]

if __name__ == '__main__':
    out, l, b, fov = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4])
    scale = float(os.environ.get('SCALE', '1'))
    rows = [(A.film(source(s, l, b, fov) * scale) * 255 + 0.5).astype(np.uint8) for s in sys.argv[5:]]
    gap = np.full((6, A.W, 3), 60, np.uint8) if os.environ.get('SIDE') != '1' else np.full((A.H, 6, 3), 60, np.uint8)
    parts = []
    for i, r in enumerate(rows):
        if i: parts.append(gap)
        parts.append(r)
    Image.fromarray(np.concatenate(parts, 1 if os.environ.get('SIDE') == '1' else 0)).save(out, quality=92)
