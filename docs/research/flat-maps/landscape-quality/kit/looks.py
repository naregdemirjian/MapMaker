# The proposed looks of a flat landscape map (D8000), drawn from land.npz: Flat, Light terrain (the in between) and
# Terrain; each whole and near. Sketches of the aim, not the app.
#   python3 looks.py <folder with land.npz> [which]   ->  aim-<look>-<view>.png
import sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W_KM, H_KM = 500.0, 350.0
D = None
INTER = '/usr/share/fonts/opentype/inter/Inter-%s.otf'


def hexc(s): return np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], np.float32)


def sample(a, view, w, h, how=Image.BICUBIC):
    """A part of a grid of the whole map (km: west, north, east, south) as w x h pixels."""
    r, c = a.shape; x0, y0, x1, y1 = view
    box = ((x0 + W_KM / 2) / W_KM * c, (H_KM / 2 - y0) / H_KM * r, (x1 + W_KM / 2) / W_KM * c, (H_KM / 2 - y1) / H_KM * r)
    return np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((w, h), how, box=box))


def soft(a, k):
    h, w = a.shape
    return np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((max(2, int(w / k)), max(2, int(h / k))), Image.BOX).resize((w, h), Image.BICUBIC))


def relief(h, m_per_px, z):
    """Shading -1 (deep shade) .. 0 (flat) .. 1 (lit): the light from the upper left, a little from the left and the top."""
    gy, gx = np.gradient(h); gx = gx / m_per_px * z; gy = gy / m_per_px * z
    n = np.sqrt(gx * gx + gy * gy + 1); out = 0
    for az, wgt in ((315, 0.6), (270, 0.2), (0, 0.2)):
        a = math.radians(az); lx, ly, lz = math.sin(a) * 0.7071, math.cos(a) * 0.7071, 0.7071
        out = out + wgt * ((-gx * lx + gy * ly + lz) / n - lz) / lz
    # Valleys a little darker, tops a little lighter (what the sky would do).
    sky = np.clip((h - soft(h, 14)) / (60 * m_per_px / 250 + 40), -1, 1) * 0.12
    return np.clip(out * 1.25 + sky, -1, 1)


def ramp(h, stops):
    xs = np.array([s[0] for s in stops], np.float32); cols = np.stack([hexc(s[1]) for s in stops])
    return np.stack([np.interp(h, xs, cols[:, k]) for k in range(3)], -1)


def line_of(h, level, grad, width):
    """How much of a line at a height covers each pixel (0..1)."""
    return np.clip(width / 2 + 0.5 - np.abs(h - level) / np.maximum(grad, 1e-6), 0, 1)


def lines_every(h, every, grad, width):
    d = (h + every / 2) % every - every / 2
    return np.clip(width / 2 + 0.5 - np.abs(d) / np.maximum(grad, 1e-6), 0, 1)


def grain(shape, seed, size=1.0):
    g = np.random.default_rng(seed).random((int(shape[0] / size) + 2, int(shape[1] / size) + 2)).astype(np.float32)
    if size != 1.0: g = np.asarray(Image.fromarray(g, 'F').resize((int(g.shape[1] * size), int(g.shape[0] * size)), Image.BICUBIC))
    return g[:shape[0], :shape[1]] * 2 - 1


def mix(a, b, t):
    t = t[..., None] if isinstance(t, np.ndarray) and t.ndim == 2 else t
    return a * (1 - t) + b * t


def px_of(pts, view, w, h):
    x0, y0, x1, y1 = view
    return [((x - x0) / (x1 - x0) * w, (y0 - y) / (y0 - y1) * h) for x, y in pts]


def draw_river(img, pts, view, colour, w0, w1, scale):
    """A river whose width grows from its source to its mouth, drawn fine (four times, then made smaller)."""
    w, h = img.size; S = 4
    hh = D['h']; rr, cc = hh.shape
    pts = [p for p in pts if hh[min(rr - 1, max(0, int((H_KM / 2 - p[1]) / H_KM * rr))), min(cc - 1, max(0, int((p[0] + W_KM / 2) / W_KM * cc)))] > -2]
    lay = Image.new('L', (w * S, h * S), 0); d = ImageDraw.Draw(lay); P = px_of(pts, view, w * S, h * S); n = len(P)
    for i in range(n - 1):
        wd = (w0 + (w1 - w0) * (i / (n - 1)) ** 0.8) * scale * S
        d.line([P[i], P[i + 1]], fill=255, width=max(1, round(wd)))
        r = wd / 2; d.ellipse([P[i + 1][0] - r, P[i + 1][1] - r, P[i + 1][0] + r, P[i + 1][1] + r], fill=255)
    lay = lay.resize((w, h), Image.LANCZOS)
    img.paste(Image.new('RGB', (w, h), colour), (0, 0), lay)


def text(img, xy, s, font, size, fill, spacing=0, halo=None, anchor='mm'):
    d = ImageDraw.Draw(img); f = ImageFont.truetype(INTER % font, size)
    if spacing:
        total = sum(d.textlength(ch, font=f) + spacing for ch in s) - spacing; x = xy[0] - total / 2
        for ch in s:
            if halo: d.text((x, xy[1]), ch, font=f, fill=fill, anchor='lm', stroke_width=2, stroke_fill=halo)
            else: d.text((x, xy[1]), ch, font=f, fill=fill, anchor='lm')
            x += d.textlength(ch, font=f) + spacing
    else:
        d.text(xy, s, font=f, fill=fill, anchor=anchor, **({'stroke_width': 2, 'stroke_fill': halo} if halo else {}))


def render(look, view, w):
    x0, y0, x1, y1 = view; hgt = round(w * (y0 - y1) / (x1 - x0)); mpp = (x1 - x0) * 1000 / w
    near = mpp < 300
    h = sample(D['h'], view, w, hgt); lake = np.clip(sample(D['lake'], view, w, hgt) + sample(D['lake2'], view, w, hgt), 0, 1); wood = np.clip(sample(D['wood'], view, w, hgt), 0, 1)
    gy, gx = np.gradient(h); grad = np.hypot(gx, gy)
    sea = np.clip(0.5 - h / np.maximum(grad, 1e-3), 0, 1) * (lake < 0.5)      # soft at the shore, a pixel wide
    water = np.clip(sea + lake, 0, 1)
    coast = line_of(h, 0, grad, 0.9) * (lake < 0.5)
    lg = np.hypot(*np.gradient(lake)); shore = np.clip(lg * 2.2, 0, 1)
    off = np.clip(-h / np.maximum(grad, 1e-3), 0, 60)                          # pixels out from the shore, about
    sh = relief(np.where(lake > 0.5, h, h), mpp, 5.5 if not near else 4.0)
    sh = sh * (1 - water)
    paper = grain((hgt, w), 5) * 0.012 + grain((hgt, w), 6, 3.0) * 0.008
    wtex = grain((hgt, w), 8, 2.2) * 0.5 + grain((hgt, w), 9, 5.0) * 0.5

    if look == 'flat':
        land = np.broadcast_to(hexc('#f0ede4'), (hgt, w, 3)).copy()
        land = mix(land, hexc('#d6e4c4'), wood * 0.9)
        land *= (1 + wood * wtex * 0.03)[..., None]
        sea_c = mix(hexc('#b6d4e5'), hexc('#cde2ee'), np.exp(-off / (7 if not near else 12)))
        img = mix(land, sea_c, water)
        img = mix(img, hexc('#6c9cba'), np.clip(coast + shore, 0, 1) * 0.9)
        river_c, names = '#78abcb', ('#3a3d42', '#3f7396')
    elif look == 'between':
        tint = ramp(h, [(0, '#e9ecdc'), (300, '#f0ede2'), (900, '#f1ebe0'), (1500, '#f3f0ea'), (2000, '#f8f7f4')])
        land = mix(tint, hexc('#d3e2c2'), wood * 0.75)
        land *= (1 + wood * wtex * 0.03)[..., None]
        lit = np.where(sh > 0, sh * 0.10, sh * 0.34)
        land = land * (1 + lit)[..., None] + (np.minimum(lit, 0) * -1)[..., None] * (hexc('#5b6e8c') - 128) * 0.25
        if near: land = mix(land, hexc('#b39a80'), lines_every(h, 100, grad, 0.7) * (h > 1) * 0.22 * (1 - water))
        sea_c = mix(hexc('#b9d6e6'), hexc('#d0e4ef'), np.exp(-off / (7 if not near else 12)))
        img = mix(land, sea_c, water)
        img = mix(img, hexc('#6c9cba'), np.clip(coast + shore, 0, 1) * 0.85)
        river_c, names = '#74a8c9', ('#3a3d42', '#3f7396')
    else:
        tint = ramp(h, [(0, '#b4cba6'), (120, '#c3d5a9'), (350, '#d8ddb0'), (700, '#e4d3a2'), (1100, '#d7ba92'), (1500, '#c9ad96'), (1800, '#d9cfc6'), (2050, '#f6f4f0')])
        land = mix(tint, hexc('#8fb082'), wood * 0.55)
        land *= (1 + wood * wtex * 0.06)[..., None]
        rock = np.clip((h - 1300) / 500, 0, 1) * np.clip(grad / (mpp * 0.35), 0, 1)
        land *= (1 + rock * grain((hgt, w), 12, 1.6) * 0.05)[..., None]
        lit = np.maximum(sh, 0)[..., None]; dark = np.maximum(-sh, 0)[..., None]
        land = land * (1 - 0.62 * dark) + dark * 0.62 * (hexc('#4a5578') * 0.55) + lit * 0.30 * (hexc('#fff6d8') - land)
        every = 100 if near else 250
        land = mix(land, hexc('#8a6a4c'), lines_every(h, every, grad, 0.7) * (h > 1) * (0.26 if near else 0.14))
        if near: land = mix(land, hexc('#7d5d40'), lines_every(h, 500, grad, 1.1) * (h > 1) * 0.3)
        depth = np.clip(-h / 260, 0, 1)
        sea_c = mix(ramp(-h, [(0, '#d3e7f0'), (60, '#bcd9ea'), (260, '#9cc3de')]), hexc('#e3f0f5'), np.exp(-off / (5 if not near else 9)) * 0.6)
        sea_c = np.where((lake > 0.5)[..., None], hexc('#bcdaea'), sea_c)
        sea_c *= (1 + grain((hgt, w), 13, 4.0) * 0.012)[..., None]
        img = mix(land, sea_c, water)
        img = mix(img, hexc('#4f86a8'), np.clip(coast + shore, 0, 1) * 0.9)
        river_c, names = '#5f9cc2', ('#2f2a24', '#2f6a90')
    img = img * (1 + paper)[..., None]
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    k = 1.0 if not near else 2.0
    draw_river(im, [tuple(p) for p in D['river']], view, river_c, 0.7, 2.6, k)
    draw_river(im, [tuple(p) for p in D['river2']], view, river_c, 2.6, 3.4, k)
    P = lambda x, y: px_of([(x, y)], view, w, hgt)[0]
    inside = lambda x, y: x0 < x < x1 and y1 < y < y0
    halo = tuple(int(v) for v in img[2, 2]) if False else None
    s = 1.0 if not near else 1.35
    if inside(-70, 118) or True:
        if inside(-60, 122): text(im, P(-60, 126), 'LONG RIDGE', 'Medium', round(15 * s), names[0], spacing=round(9 * s))
        if inside(57, -68): text(im, P(57, -68), 'Mirror Lake', 'Italic', round(13 * s), names[1])
        if inside(195, -95): text(im, P(190, -85), 'East Bay', 'Italic', round(17 * s), names[1], spacing=round(3 * s))
        if inside(-140, -5): text(im, P(-140, -5), 'Oldwood', 'Italic', round(13 * s), '#4f6b3c')
        if inside(-120, -75): text(im, P(-118, -78), 'THE DOWNS', 'Medium', round(12 * s), names[0], spacing=round(7 * s))
    return im


VIEWS = {'whole': ((-250, 175, 250, -175), 1052), 'near': ((-31.68, 47.57, 83.22, -39.11), 1278)}

if __name__ == '__main__':
    out = sys.argv[1]
    D = np.load(f'{out}/land.npz')
    for look in (sys.argv[2].split(',') if len(sys.argv) > 2 else ['flat', 'between', 'terrain']):
        for name, (view, w) in VIEWS.items():
            render(look, view, w).save(f'{out}/aim-{look}-{name}.png')
            print(look, name)
