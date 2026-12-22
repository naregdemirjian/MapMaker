# Sketches of the other templates: each a drawing of its own, for one purpose. Drawn here with ordinary lines and
# letters from the same trial map (its stars, borders and route), to show how far apart the templates are meant to be.
# They are sketches of the direction, not the app's drawing.
#   python3 sketches.py <folder>
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
from space import Noise, smooth, blur_pad

ROOT = os.path.dirname(os.path.abspath(__file__)) + '/'
W, H, SS = 1274, 970, 2
data = json.load(open(ROOT + 'map.json')); app = json.load(open(ROOT + 'app/flat.json'))
where = {s['name']: s['foot'] for s in app['stars'] if s['foot']}
stars = [dict(s) for s in data['stars'] if s['vis'] != 2 and s['name'] in where]
A = np.linalg.lstsq(np.array([[s['x'], s['y'], 1.0] for s in stars]), np.array([[where[s['name']][0] - app['box']['x'], where[s['name']][1] - app['box']['y']] for s in stars]), rcond=None)[0]
K = float(np.sqrt(abs(np.linalg.det(A[:2]))))                      # points per light-year
def px(x, y): p = np.array([x, y, 1.0]) @ A; return float(p[0] * SS), float(p[1] * SS)
for s in stars: s['sx'], s['sy'] = px(s['x'], s['y'])
by_id = {s['id']: s for s in stars}
powers = [dict(p) for p in data['powers']]
for p in powers:
    p['pts'] = [[px(q[0], q[1]) for q in ring] for ring in p['rings']]
    m = Image.new('L', (W * SS, H * SS), 0); d = ImageDraw.Draw(m)
    for ring in p['pts']: d.polygon(ring, fill=255)
    p['mask'] = m; a = np.asarray(m)
    p['stars'] = [s for s in stars if 0 <= int(s['sy']) < H * SS and 0 <= int(s['sx']) < W * SS and a[int(s['sy']), int(s['sx'])] > 0]
    for s in p['stars']: s['power'] = p
    named = [s for s in p['stars'] if not s['numbered']]
    p['capital'] = min(named, key=lambda s: s['mag'])
    ys, xs = np.nonzero(a > 127); c = np.cov(np.stack([xs - xs.mean(), ys - ys.mean()])); w, v = np.linalg.eigh(c); ax = v[:, 1]
    ang = math.degrees(math.atan2(-ax[1], ax[0])); ang = ang - 180 if ang > 90 else ang + 180 if ang < -90 else ang
    deep = np.asarray(m.filter(ImageFilter.GaussianBlur(40 * SS)), float); iy, ix = np.unravel_index(np.argmax(deep), deep.shape)
    ang = max(-24.0, min(24.0, ang if abs(ang) < 55 else 0.0))            # names stay easy to read
    p['angle'] = ang; p['mid'] = (ix * 0.6 + xs.mean() * 0.4, iy * 0.6 + ys.mean() * 0.4)
route = [by_id[q['star']] for q in json.loads(data['routes'][0]['stops']) if q['star'] in by_id]
O = px(0, 0)
NEB = [px(*q) for q in [[-10, 34], [10, 40], [24, 34], [12, 28], [-6, 27]]]

F = '/usr/share/fonts/'
def font(kind, size):
    path = {'sans': F + 'opentype/inter/Inter-Medium.otf', 'sansb': F + 'opentype/inter/Inter-SemiBold.otf', 'sansbb': F + 'opentype/inter/Inter-Bold.otf', 'sansr': F + 'opentype/inter/Inter-Regular.otf',
            'disp': F + 'opentype/inter/InterDisplay-SemiBold.otf', 'serif': F + 'truetype/liberation/LiberationSerif-Regular.ttf', 'serifi': F + 'truetype/liberation/LiberationSerif-Italic.ttf',
            'serifb': F + 'truetype/liberation/LiberationSerif-Bold.ttf', 'serifbi': F + 'truetype/liberation/LiberationSerif-BoldItalic.ttf',
            'mono': F + 'truetype/jetbrains-mono/JetBrainsMono-Regular.ttf', 'monom': F + 'truetype/jetbrains-mono/JetBrainsMono-Medium.ttf', 'monob': F + 'truetype/jetbrains-mono/JetBrainsMono-Bold.ttf'}[kind]
    return ImageFont.truetype(path, int(round(size * SS)))
def hexrgb(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
def mix(a, b, t): return tuple(int(round(a[i] * (1 - t) + b[i] * t)) for i in range(3))
def tracked(d, xy, text, fnt, fill, tracking=0.0, anchor='lm'):
    x, y = xy; widths = [fnt.getlength(c) for c in text]; total = sum(widths) + tracking * SS * (len(text) - 1)
    if anchor[0] == 'm': x -= total / 2
    if anchor[0] == 'r': x -= total
    for c, w in zip(text, widths): d.text((x, y), c, font=fnt, fill=fill, anchor='l' + anchor[1]); x += w + tracking * SS
    return total
def word_image(text, fnt, tracking, fill):
    w = int(sum(fnt.getlength(c) for c in text) + tracking * SS * (len(text) - 1)) + 12 * SS; asc, desc = fnt.getmetrics(); h = asc + desc + 8 * SS
    im = Image.new('RGBA', (w, h), fill[:3] + (0,)); tracked(ImageDraw.Draw(im), (6 * SS, h / 2), text, fnt, fill, tracking); return im
def along(base, text, fnt, tracking, fill, mid, angle):
    wd = word_image(text, fnt, tracking, fill).rotate(angle, expand=True, resample=Image.BICUBIC)
    base.alpha_composite(wd, (int(mid[0] - wd.width / 2), int(mid[1] - wd.height / 2)))
class Places:
    """Keeps names off each other."""
    def __init__(self): self.boxes = []
    def put(self, d, s, text, fnt, fill, r, halo=None, tracking=0.0, tries=None):
        w = sum(fnt.getlength(c) for c in text) + tracking * SS * (len(text) - 1); h = fnt.size
        for dx, dy, an in (tries or ((r + 5 * SS, 0, 'lm'), (-r - 5 * SS, 0, 'rm'), (0, -r - 4 * SS, 'mb'), (0, r + 4 * SS, 'mt'), (r + 3 * SS, -r - 2 * SS, 'lb'), (r + 3 * SS, r + 2 * SS, 'lt'))):
            x, y = s['sx'] + dx, s['sy'] + dy
            x0 = x if an[0] == 'l' else x - w if an[0] == 'r' else x - w / 2; y0 = y - h / 2 if an[1] == 'm' else y - h if an[1] == 'b' else y
            box = (x0 - 3 * SS, y0 - 2 * SS, x0 + w + 3 * SS, y0 + h + 2 * SS)
            if box[0] < 8 * SS or box[1] < 8 * SS or box[2] > (W - 8) * SS or box[3] > (H - 8) * SS: continue
            if any(box[0] < b[2] and box[2] > b[0] and box[1] < b[3] and box[3] > b[1] for b in self.boxes): continue
            if halo: tracked(ImageDraw.Draw(halo), (x, y), text, fnt, 255, tracking, an)
            tracked(d, (x, y), text, fnt, fill, tracking, an); self.boxes.append(box); return True
        return False
    def keep(self, box): self.boxes.append(box)
def star_shape(d, x, y, r, points, fill, inner=0.42, turn=-90):
    pts = []
    for i in range(points * 2):
        a = math.radians(turn + i * 180 / points); rr = r if i % 2 == 0 else r * inner
        pts.append((x + rr * math.cos(a), y + rr * math.sin(a)))
    d.polygon(pts, fill=fill)
def done(im): return im.convert('RGB').resize((W, H), Image.LANCZOS)
def dashed(d, pts, fill, width, on, off):
    acc = 0.0; draw = True; left = on
    for a, b in zip(pts, pts[1:]):
        seg = math.hypot(b[0] - a[0], b[1] - a[1]); t = 0.0
        while t < seg:
            step = min(left, seg - t)
            if draw:
                p0 = (a[0] + (b[0] - a[0]) * t / seg, a[1] + (b[1] - a[1]) * t / seg); p1 = (a[0] + (b[0] - a[0]) * (t + step) / seg, a[1] + (b[1] - a[1]) * (t + step) / seg)
                d.line([p0, p1], fill=fill, width=width)
            t += step; left -= step
            if left <= 1e-6: draw = not draw; left = on if draw else off
def curve(a, b, bend=0.12, n=24):
    mx, my = (a[0] + b[0]) / 2 - (b[1] - a[1]) * bend, (a[1] + b[1]) / 2 + (b[0] - a[0]) * bend
    return [((1 - t) ** 2 * a[0] + 2 * t * (1 - t) * mx + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * my + t * t * b[1]) for t in np.linspace(0, 1, n)]
nz = Noise(21)
yy, xx = np.mgrid[0:H * SS, 0:W * SS].astype(np.float64)


# ------------------------------------------------------------------ 1. Atlas: who holds what, read at a glance
def atlas():
    paper = (244, 242, 236); ink = (38, 42, 52)
    im = Image.new('RGBA', (W * SS, H * SS), paper + (255,)); d = ImageDraw.Draw(im)
    for r in range(10, 51, 10):
        d.ellipse([O[0] - r * K * SS, O[1] - r * K * SS, O[0] + r * K * SS, O[1] + r * K * SS], outline=(196, 198, 204) if r < 50 else (120, 124, 134), width=SS if r < 50 else 2 * SS)
    for i in range(12):
        a = math.radians(i * 30); d.line([O, (O[0] + 50 * K * SS * math.cos(a), O[1] + 50 * K * SS * math.sin(a))], fill=(214, 215, 220), width=SS)
    for p in powers:
        c = hexrgb(p['color']); pale = mix(c, paper, 0.74); band = mix(c, paper, 0.38); line = mix(c, (20, 22, 30), 0.38)
        m = p['mask']; im.paste(Image.new('RGBA', im.size, pale + (255,)), (0, 0), m)
        inner = ImageChops.subtract(m, m.filter(ImageFilter.MinFilter(4 * SS + 1)).filter(ImageFilter.GaussianBlur(5 * SS)))    # a tinted band inside the border
        inner = ImageChops.multiply(inner, m)
        im.paste(Image.new('RGBA', im.size, band + (255,)), (0, 0), inner)
        for ring in p['pts']: d.line(ring + ring[:2], fill=line, width=int(2.2 * SS), joint='curve')
    for p in powers:
        c = hexrgb(p['color']); along(im, p['name'].upper(), font('disp', 19), 9, mix(c, (20, 22, 30), 0.45) + (135,), p['mid'], p['angle'])
    d = ImageDraw.Draw(im)
    d.polygon(NEB, outline=(150, 132, 190)); dashed(d, NEB + NEB[:1], (132, 112, 178), 2 * SS, 7 * SS, 5 * SS)
    tracked(d, px(7, 33.6), 'Veil of Ash', font('serifi', 15), (104, 86, 150), 2, 'mm')
    pts = sum((curve((a['sx'], a['sy']), (b['sx'], b['sy'])) for a, b in zip(route, route[1:])), [])
    d.line(pts, fill=(60, 110, 170), width=int(2.4 * SS), joint='curve')
    pl = Places()
    order = sorted(stars, key=lambda s: (s['numbered'], s['mag']))
    for s in order:
        cap = any(p['capital'] is s for p in powers); r = (5.2 if cap else 3.6 if s['mag'] < 6 else 2.6 if not s['numbered'] else 1.5) * SS
        if cap:
            d.rectangle([s['sx'] - r, s['sy'] - r, s['sx'] + r, s['sy'] + r], fill=paper, outline=ink, width=int(1.6 * SS)); star_shape(d, s['sx'], s['sy'], r * 0.8, 5, ink)
        else:
            d.ellipse([s['sx'] - r, s['sy'] - r, s['sx'] + r, s['sy'] + r], fill=ink if not s['numbered'] else (120, 124, 134), outline=paper, width=SS)
    for s in order:
        if s['numbered']: continue
        cap = any(p['capital'] is s for p in powers)
        pl.put(d, s, s['name'].upper() if cap else s['name'], font('sansbb' if cap else 'sansb' if s['mag'] < 6 else 'sans', 13.5 if cap else 12.5 if s['mag'] < 6 else 11), ink, 5 * SS, tracking=1.2 if cap else 0)
    # the frame with its index letters, the title, the key
    fw = 22 * SS; d.rectangle([0, 0, W * SS - 1, H * SS - 1], outline=ink, width=fw); d.rectangle([fw - 3 * SS, fw - 3 * SS, W * SS - fw + 3 * SS, H * SS - fw + 3 * SS], outline=paper, width=2 * SS)
    for i in range(8):
        x = fw + (W * SS - 2 * fw) * (i + 0.5) / 8; d.text((x, fw / 2), 'ABCDEFGH'[i], font=font('sansb', 11), fill=paper, anchor='mm'); d.text((x, H * SS - fw / 2), 'ABCDEFGH'[i], font=font('sansb', 11), fill=paper, anchor='mm')
    for i in range(6):
        y = fw + (H * SS - 2 * fw) * (i + 0.5) / 6; d.text((fw / 2, y), str(i + 1), font=font('sansb', 11), fill=paper, anchor='mm'); d.text((W * SS - fw / 2, y), str(i + 1), font=font('sansb', 11), fill=paper, anchor='mm')
    x0, y0 = 44 * SS, 44 * SS
    d.rectangle([x0, y0, x0 + 250 * SS, y0 + 62 * SS], fill=paper, outline=ink, width=SS)
    tracked(d, (x0 + 14 * SS, y0 + 22 * SS), 'THE STARS ABOUT KHASIA', font('sansbb', 14), ink, 1.6); d.text((x0 + 14 * SS, y0 + 44 * SS), 'Powers and their borders · 50 light-years', font=font('sansr', 11), fill=(90, 94, 104), anchor='lm')
    x0, y0 = 44 * SS, (H - 150) * SS
    d.rectangle([x0, y0, x0 + 210 * SS, y0 + 106 * SS], fill=paper, outline=ink, width=SS)
    for i, p in enumerate(powers):
        c = hexrgb(p['color']); yy0 = y0 + (16 + i * 20) * SS
        d.rectangle([x0 + 12 * SS, yy0 - 6 * SS, x0 + 34 * SS, yy0 + 6 * SS], fill=mix(c, paper, 0.6), outline=mix(c, (20, 22, 30), 0.38), width=SS); d.text((x0 + 42 * SS, yy0), p['name'], font=font('sans', 11.5), fill=ink, anchor='lm')
    yy0 = y0 + 78 * SS; d.rectangle([x0 + 18 * SS, yy0 - 5 * SS, x0 + 28 * SS, yy0 + 5 * SS], outline=ink, width=SS); star_shape(d, x0 + 23 * SS, yy0, 4 * SS, 5, ink); d.text((x0 + 42 * SS, yy0), 'Capital', font=font('sans', 11.5), fill=ink, anchor='lm')
    yy0 = y0 + 94 * SS; d.line([x0 + 12 * SS, yy0, x0 + 12 * SS + 10 * K * SS, yy0], fill=ink, width=2 * SS); d.text((x0 + 18 * SS + 10 * K * SS, yy0), '10 light-years', font=font('sans', 11), fill=ink, anchor='lm')
    return done(im)


# ------------------------------------------------------------------ 2. Antique chart: a document from inside the story
def antique():
    n1 = nz.fbm2(xx / (260 * SS), yy / (260 * SS), 5); n2 = nz.fbm2(xx / (38 * SS) + 9, yy / (38 * SS) - 3, 4); fib = np.random.RandomState(4).randn(H * SS, W * SS)
    fib = blur_pad(fib, 0.8 * SS) * 0.9 + np.asarray(Image.fromarray(np.random.RandomState(5).randn(H * SS, W * SS // 6).astype(np.float32), 'F').resize((W * SS, H * SS), Image.BILINEAR)) * 0.25
    r2 = ((xx - W * SS / 2) / (W * SS / 2)) ** 2 + ((yy - H * SS / 2) / (H * SS / 2)) ** 2
    tone = 1 + 0.16 * n1 + 0.05 * n2 + 0.012 * fib - 0.20 * smooth(0.55, 1.9, r2 + 0.5 * n1)
    stain = smooth(0.30, 0.44, nz.fbm2(xx / (170 * SS) + 40, yy / (170 * SS) + 7, 4)) * 0.08
    base = np.array([232, 217, 186], float)
    arr = np.clip(base * tone[..., None] - stain[..., None] * np.array([40, 60, 90]), 0, 255)
    for fx in (W * SS / 3, 2 * W * SS / 3): arr -= (np.exp(-((xx - fx) / (1.6 * SS)) ** 2) * 13)[..., None]
    arr -= (np.exp(-((yy - H * SS / 2) / (1.6 * SS)) ** 2) * 13)[..., None]
    im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).convert('RGBA'); d = ImageDraw.Draw(im)
    ink = (58, 40, 24); faint = (128, 100, 68)
    rose = (150 * SS, (H - 165) * SS)
    for i in range(32):
        a = math.radians(i * 11.25); d.line([rose, (rose[0] + 3000 * math.cos(a), rose[1] + 3000 * math.sin(a))], fill=faint + ((70 if i % 2 else 110),), width=1)
    lay = Image.new('RGBA', im.size, (0, 0, 0, 0)); ld = ImageDraw.Draw(lay)
    for i in range(32):
        a = math.radians(i * 11.25); ld.line([rose, (rose[0] + 3000 * math.cos(a), rose[1] + 3000 * math.sin(a))], fill=faint + ((44 if i % 2 else 78),), width=SS)
    for r in range(10, 51, 10):
        ld.ellipse([O[0] - r * K * SS, O[1] - r * K * SS, O[0] + r * K * SS, O[1] + r * K * SS], outline=ink + ((150 if r == 50 else 70),), width=int((1.6 if r == 50 else 1) * SS))
        ld.text((O[0] + 5 * SS, O[1] - r * K * SS - 3 * SS), f'{r}', font=font('serifi', 10.5), fill=ink + (150,), anchor='lb')
    im.alpha_composite(lay); d = ImageDraw.Draw(im)
    for p in powers:
        c = hexrgb(p['color']); wash = mix(mix(c, (150, 110, 70), 0.42), (232, 217, 186), 0.10); m = p['mask']
        edge = ImageChops.multiply(ImageChops.subtract(m, m.filter(ImageFilter.MinFilter(6 * SS + 1)).filter(ImageFilter.GaussianBlur(11 * SS))), m)   # colour washed along the inside of the border
        blot = np.clip(0.62 + 1.6 * nz.fbm2(xx / (30 * SS) + 5, yy / (30 * SS), 4), 0.25, 1.0)                                   # as a brush leaves it
        a = (np.asarray(edge, float) * 0.86 + np.asarray(m, float) * 0.17) * blot
        im.paste(Image.new('RGBA', im.size, wash + (255,)), (0, 0), Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)))
    d = ImageDraw.Draw(im)
    wob = lambda q, k: (q[0] + 1.3 * SS * nz.n2(np.array(q[0] / (17.0 * SS) + k), np.array(q[1] / (17.0 * SS))).item() * 2, q[1] + 1.3 * SS * nz.n2(np.array(q[0] / (17.0 * SS)), np.array(q[1] / (17.0 * SS) + k + 5)).item() * 2)
    for k, p in enumerate(powers):
        for ring in p['pts']:
            pts = [wob(q, k) for q in ring]; d.line(pts + pts[:2], fill=ink, width=int(1.5 * SS), joint='curve')
            m2 = p['mask'].filter(ImageFilter.MinFilter(3 * SS + 1))
    for p in powers:
        along(im, p['name'].upper(), font('serifb', 18), 10, mix(hexrgb(p['color']), ink, 0.62) + (150,), p['mid'], p['angle'])
    d = ImageDraw.Draw(im)
    rs = np.random.RandomState(8)                                                     # the nebula: stippled, as an engraver shades a cloud
    nm = Image.new('L', im.size, 0); ImageDraw.Draw(nm).polygon(NEB, fill=255); nm = np.asarray(nm.filter(ImageFilter.GaussianBlur(9 * SS)), float) / 255
    for _ in range(5200):
        x, y = rs.rand() * W * SS, rs.rand() * H * SS
        if rs.rand() < nm[int(y), int(x)] ** 1.5 * (0.5 + nz.n2(np.array(x / (40.0 * SS)), np.array(y / (40.0 * SS))).item() * 1.6): d.ellipse([x - 0.9 * SS, y - 0.9 * SS, x + 0.9 * SS, y + 0.9 * SS], fill=ink + (190,))
    tracked(d, px(7, 33.6), 'Veil of Ash', font('serifi', 16), ink, 2.5, 'mm')
    for a, b in zip(route, route[1:]): dashed(d, curve((a['sx'], a['sy']), (b['sx'], b['sy'])), ink, int(1.4 * SS), 6 * SS, 4 * SS)
    pl = Places()
    for s in sorted(stars, key=lambda s: s['mag']):
        x, y = s['sx'], s['sy']; cap = any(p['capital'] is s for p in powers)
        if cap: d.ellipse([x - 10 * SS, y - 10 * SS, x + 10 * SS, y + 10 * SS], outline=ink, width=int(1.2 * SS))
        if s['mag'] < 5: star_shape(d, x, y, 8 * SS, 8, ink, 0.36); d.ellipse([x - 1.6 * SS, y - 1.6 * SS, x + 1.6 * SS, y + 1.6 * SS], fill=(232, 217, 186))
        elif s['mag'] < 8: star_shape(d, x, y, 5.5 * SS, 6, ink, 0.42)
        elif s['mag'] < 11.5: star_shape(d, x, y, 3.6 * SS, 5, ink, 0.45)
        else: d.ellipse([x - 1.5 * SS, y - 1.5 * SS, x + 1.5 * SS, y + 1.5 * SS], fill=ink)
    for s in sorted(stars, key=lambda s: s['mag']):
        if s['numbered']: continue
        cap = any(p['capital'] is s for p in powers)
        pl.put(d, s, s['name'], font('serifbi' if cap or s['mag'] < 5 else 'serifi', 16 if cap else 14.5 if s['mag'] < 6 else 12.5), ink, 8 * SS)
    # compass rose: the way to the galaxy's centre
    for i in range(16):
        a = math.radians(i * 22.5 - 90); L = (58 if i % 4 == 0 else 40 if i % 2 == 0 else 26) * SS; wd = math.radians(7 if i % 2 == 0 else 5)
        tip = (rose[0] + L * math.cos(a), rose[1] + L * math.sin(a)); l = (rose[0] + 9 * SS * math.cos(a - wd * 4), rose[1] + 9 * SS * math.sin(a - wd * 4)); r_ = (rose[0] + 9 * SS * math.cos(a + wd * 4), rose[1] + 9 * SS * math.sin(a + wd * 4))
        d.polygon([rose, l, tip], fill=ink); d.polygon([rose, r_, tip], fill=(226, 208, 172), outline=ink)
    d.ellipse([rose[0] - 66 * SS, rose[1] - 66 * SS, rose[0] + 66 * SS, rose[1] + 66 * SS], outline=ink, width=SS); d.ellipse([rose[0] - 70 * SS, rose[1] - 70 * SS, rose[0] + 70 * SS, rose[1] + 70 * SS], outline=ink, width=SS)
    d.text((rose[0], rose[1] - 78 * SS), 'to the Core', font=font('serifi', 12.5), fill=ink, anchor='mb')
    # the title, in a frame of its own
    cx, cy, cw, ch = (W - 190) * SS, 104 * SS, 286 * SS, 124 * SS
    d.rectangle([cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2], fill=(236, 223, 194), outline=ink, width=int(2.2 * SS)); d.rectangle([cx - cw / 2 + 5 * SS, cy - ch / 2 + 5 * SS, cx + cw / 2 - 5 * SS, cy + ch / 2 - 5 * SS], outline=ink, width=SS)
    d.text((cx, cy - 36 * SS), 'A CHART of', font=font('serifi', 14), fill=ink, anchor='mm'); tracked(d, (cx, cy - 10 * SS), 'THE STARS', font('serifb', 23), ink, 5, 'mm')
    d.text((cx, cy + 14 * SS), 'about Khasia', font=font('serifbi', 19), fill=ink, anchor='mm'); d.text((cx, cy + 40 * SS), 'to fifty light-years, with the Realms thereof', font=font('serifi', 11.5), fill=ink, anchor='mm')
    sx0, sy0 = (W - 320) * SS, (H - 62) * SS
    for i in range(4): d.rectangle([sx0 + i * 5 * K * SS, sy0, sx0 + (i + 1) * 5 * K * SS, sy0 + 5 * SS], fill=ink if i % 2 == 0 else (232, 217, 186), outline=ink, width=SS)
    d.text((sx0 + 10 * K * SS, sy0 + 9 * SS), 'Scale of twenty light-years', font=font('serifi', 12), fill=ink, anchor='mt')
    d.rectangle([14 * SS, 14 * SS, (W - 14) * SS, (H - 14) * SS], outline=ink, width=int(2.4 * SS)); d.rectangle([20 * SS, 20 * SS, (W - 20) * SS, (H - 20) * SS], outline=ink, width=SS)
    return done(im)


# ------------------------------------------------------------------ 3. Command table: operations, at a lit display
def command():
    bg = (4, 12, 16); teal = (70, 220, 200)
    im = Image.new('RGBA', (W * SS, H * SS), bg + (255,)); lay = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for r in range(5, 56, 5):
        d.ellipse([O[0] - r * K * SS, O[1] - r * K * SS, O[0] + r * K * SS, O[1] + r * K * SS], outline=teal + ((120 if r == 50 else 64 if r % 10 == 0 else 26),), width=int((1.6 if r == 50 else 1) * SS))
    for i in range(72):
        a = math.radians(i * 5 - 90); r0, r1 = (50 * K * SS, (52.2 if i % 2 else 53.4) * K * SS) if i % 6 else (0, 53.4 * K * SS)
        d.line([(O[0] + r0 * math.cos(a), O[1] + r0 * math.sin(a)), (O[0] + r1 * math.cos(a), O[1] + r1 * math.sin(a))], fill=teal + ((110 if i % 6 else 40),), width=SS)
        if i % 6 == 0: d.text((O[0] + 55.6 * K * SS * math.cos(a), O[1] + 55.6 * K * SS * math.sin(a)), f'{i * 5:03d}', font=font('mono', 10), fill=teal + (190,), anchor='mm')
    for r in (10, 20, 30, 40): d.text((O[0] + 4 * SS, O[1] - r * K * SS + 2 * SS), f'{r} LY', font=font('mono', 9.5), fill=teal + (150,), anchor='lt')
    hatch = Image.new('L', im.size, 0); hd = ImageDraw.Draw(hatch)
    for x in range(-H * SS, W * SS, 9 * SS): hd.line([(x, 0), (x + H * SS, H * SS)], fill=255, width=SS)
    for p in powers:
        c = hexrgb(p['color']); neon = mix(c, (255, 255, 255), 0.25); m = p['mask']
        lay.paste(Image.new('RGBA', im.size, neon + (255,)), (0, 0), ImageChops.multiply(ImageChops.multiply(m, hatch), Image.new('L', im.size, 62)))
        edge = ImageChops.multiply(ImageChops.subtract(m, m.filter(ImageFilter.MinFilter(4 * SS + 1)).filter(ImageFilter.GaussianBlur(7 * SS))), m)
        lay.paste(Image.new('RGBA', im.size, neon + (255,)), (0, 0), ImageChops.multiply(edge, Image.new('L', im.size, 120)))
        d = ImageDraw.Draw(lay)
        for ring in p['pts']: d.line(ring + ring[:2], fill=neon + (255,), width=int(1.6 * SS), joint='curve')
        x, y = p['mid']; tag = p['name'].upper(); f = font('monob', 12); tw = f.getlength(tag)
        d.rectangle([x - tw / 2 - 7 * SS, y - 10 * SS, x + tw / 2 + 7 * SS, y + 10 * SS], fill=bg + (225,), outline=neon + (255,), width=SS); d.text((x, y), tag, font=f, fill=neon + (255,), anchor='mm')
    d = ImageDraw.Draw(lay)
    pts = sum((curve((a['sx'], a['sy']), (b['sx'], b['sy']), 0.0, 2) for a, b in zip(route, route[1:])), [])
    dashed(d, pts, (255, 214, 120, 255), int(1.6 * SS), 9 * SS, 5 * SS)
    for a, b in zip(route, route[1:]):
        mx, my = (a['sx'] + b['sx']) / 2, (a['sy'] + b['sy']) / 2; dist = math.hypot(a['x'] - b['x'], a['y'] - b['y'])
        d.text((mx + 5 * SS, my - 5 * SS), f'{dist:.1f}', font=font('mono', 9.5), fill=(255, 214, 120, 235), anchor='lb')
    cap0 = powers[1]['capital']; rr = 15 * K * SS
    dashed(d, [(cap0['sx'] + rr * math.cos(t), cap0['sy'] + rr * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 180)], (255, 120, 110, 220), int(1.2 * SS), 5 * SS, 5 * SS)
    d.text((cap0['sx'], cap0['sy'] - rr - 3 * SS), 'REACH 15 LY', font=font('mono', 9.5), fill=(255, 120, 110, 235), anchor='mb')
    pl = Places(); pl.keep((0, 0, 330 * SS, 96 * SS)); pl.keep(((W - 250) * SS, (H - 96) * SS, W * SS, H * SS))
    for s in sorted(stars, key=lambda s: s['mag']):
        x, y = s['sx'], s['sy']; p = s.get('power'); c = mix(hexrgb(p['color']), (255, 255, 255), 0.35) if p else (150, 190, 190)
        r = (4.2 if not s['numbered'] else 2.4) * SS
        if p: d.polygon([(x, y - r), (x + r, y), (x, y + r), (x - r, y)], fill=c + (255,))
        else: d.rectangle([x - r * 0.7, y - r * 0.7, x + r * 0.7, y + r * 0.7], outline=c + (230,), width=SS)
        if p and p['capital'] is s:
            b = 11 * SS; g = 4 * SS
            for sx_, sy_ in ((-1, -1), (1, -1), (1, 1), (-1, 1)): d.line([(x + sx_ * b, y + sy_ * (b - g)), (x + sx_ * b, y + sy_ * b), (x + sx_ * (b - g), y + sy_ * b)], fill=c + (255,), width=int(1.5 * SS))
    for s in sorted(stars, key=lambda s: s['mag']):
        if s['numbered']: continue
        p = s.get('power'); c = mix(hexrgb(p['color']), (255, 255, 255), 0.55) if p else (170, 205, 205); cap = bool(p and p['capital'] is s)
        big = cap or s['mag'] < 6
        if pl.put(d, s, s['name'].upper(), font('monob' if big else 'mono', 10.5 if big else 9.5), c + (255,), (12 if cap else 6) * SS, tracking=0.6) and big:
            x0, y0, x1, y1 = pl.boxes[-1]; d.text((x0 + 3 * SS, y1 + 1 * SS), f"{s['cls']}{s['mag']:.1f}  {s['h']:+.0f}", font=font('mono', 8.5), fill=c + (170,), anchor='lt')
    d.rectangle([18 * SS, 18 * SS, 318 * SS, 78 * SS], outline=teal + (200,), width=SS)
    tracked(d, (30 * SS, 38 * SS), 'SECTOR KHASIA', font('monob', 14), teal + (255,), 2.2); d.text((30 * SS, 60 * SS), 'OVERVIEW  R 50 LY  3 POWERS  120 SYSTEMS', font=font('mono', 9.5), fill=teal + (180,), anchor='lm')
    d.rectangle([(W - 238) * SS, (H - 78) * SS, (W - 18) * SS, (H - 18) * SS], outline=teal + (200,), width=SS)
    for i, t in enumerate(('◆ HELD SYSTEM   ▢ UNCLAIMED', '⌜⌟ SEAT OF A POWER', '- - LANE (LY)   ◌ REACH')): d.text(((W - 228) * SS, (H - 64 + i * 16) * SS), t, font=font('mono', 9), fill=teal + (190,), anchor='lm')
    glow = lay.filter(ImageFilter.GaussianBlur(5 * SS)); im.alpha_composite(glow); im.alpha_composite(glow.filter(ImageFilter.GaussianBlur(10 * SS))); im.alpha_composite(lay)
    arr = np.asarray(im.convert('RGB'), float)
    arr *= (0.86 + 0.14 * (np.arange(H * SS) % (3 * SS) < 2 * SS))[:, None, None]                 # the display's lines
    r2 = ((xx - W * SS / 2) / (W * SS / 2)) ** 2 + ((yy - H * SS / 2) / (H * SS / 2)) ** 2; arr *= (1 - 0.35 * smooth(0.5, 2.0, r2))[..., None]
    return done(Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)))


# ------------------------------------------------------------------ 4. Route diagram: how to get from one star to another
def routes():
    paper = (250, 250, 248); ink = (30, 34, 44)
    im = Image.new('RGBA', (W * SS, H * SS), paper + (255,)); d = ImageDraw.Draw(im)
    for p in powers:
        c = hexrgb(p['color']); im.paste(Image.new('RGBA', im.size, mix(c, paper, 0.88) + (255,)), (0, 0), p['mask'])
        along(im, p['name'].upper(), font('disp', 22), 9, mix(c, paper, 0.62) + (255,), p['mid'], p['angle'])
    d = ImageDraw.Draw(im)
    for s in stars:
        if s['numbered'] or 'power' not in s: d.ellipse([s['sx'] - 1.6 * SS, s['sy'] - 1.6 * SS, s['sx'] + 1.6 * SS, s['sy'] + 1.6 * SS], fill=(196, 198, 204))
    lines = []                                           # for this sketch, a line through each power's named stars (the trial map has one route)
    for p in powers:
        left = [s for s in p['stars'] if not s['numbered']]; cur = max(left, key=lambda s: math.hypot(s['x'] - p['capital']['x'], s['y'] - p['capital']['y'])); path = [cur]; left.remove(cur)
        while left:
            nx = min(left, key=lambda s: math.hypot(s['x'] - cur['x'], s['y'] - cur['y'])); path.append(nx); left.remove(nx); cur = nx
        lines.append((p['name'].split()[0] + ' Line', mix(hexrgb(p['color']), (20, 20, 30), 0.12), path))
    lines.append(('Khasia Crossing', (236, 172, 40), route))
    stops = {}
    for name, c, path in lines:
        pts = sum((curve((a['sx'], a['sy']), (b['sx'], b['sy']), 0.0, 2) for a, b in zip(path, path[1:])), [])
        d.line(pts, fill=paper, width=int(11 * SS), joint='curve'); d.line(pts, fill=c, width=int(7 * SS), joint='curve')
        for s in path: stops.setdefault(s['id'], [s, 0])[1] += 1
    for name, c, path in lines:
        for a, b in zip(path, path[1:]):
            dist = math.hypot(a['x'] - b['x'], a['y'] - b['y'])
            if dist < 5.5: continue
            mx, my = (a['sx'] + b['sx']) / 2, (a['sy'] + b['sy']) / 2; t = f'{dist:.0f}'; f = font('sansb', 9.5); tw = f.getlength(t)
            d.rounded_rectangle([mx - tw / 2 - 4 * SS, my - 7 * SS, mx + tw / 2 + 4 * SS, my + 7 * SS], radius=7 * SS, fill=paper, outline=c, width=SS); d.text((mx, my), t, font=f, fill=ink, anchor='mm')
    pl = Places(); pl.keep((0, 0, 300 * SS, 150 * SS))
    for s, n in stops.values():
        r = (8 if n > 1 else 5.2) * SS; d.ellipse([s['sx'] - r, s['sy'] - r, s['sx'] + r, s['sy'] + r], fill=paper, outline=ink, width=int((2.6 if n > 1 else 2) * SS))
    for s, n in sorted(stops.values(), key=lambda q: -q[1]):
        pl.put(d, s, s['name'], font('sansbb' if n > 1 else 'sansb', 13.5 if n > 1 else 11.5), ink, (10 if n > 1 else 7) * SS)
    x0, y0 = 26 * SS, 26 * SS
    d.rounded_rectangle([x0, y0, x0 + 262 * SS, y0 + 132 * SS], radius=8 * SS, fill=paper, outline=(200, 202, 208), width=SS)
    d.text((x0 + 14 * SS, y0 + 20 * SS), 'Lanes about Khasia', font=font('sansbb', 15), fill=ink, anchor='lm')
    for i, (name, c, path) in enumerate(lines):
        yy0 = y0 + (44 + i * 19) * SS; d.line([x0 + 14 * SS, yy0, x0 + 46 * SS, yy0], fill=c, width=int(6 * SS)); d.text((x0 + 56 * SS, yy0), name, font=font('sans', 11.5), fill=ink, anchor='lm')
    d.text((x0 + 14 * SS, y0 + 122 * SS), 'Numbers: light-years between stops', font=font('sansr', 10), fill=(110, 114, 124), anchor='lm')
    return done(im)


# ------------------------------------------------------------------ 5. Survey chart: the stars themselves
CLASS_INK = {'O': (84, 120, 226), 'B': (116, 150, 236), 'A': (160, 186, 244), 'F': (238, 226, 160), 'G': (244, 196, 64), 'K': (236, 138, 56),
             'M': (214, 74, 48), 'L': (140, 78, 46), 'W': (176, 186, 204)}
def survey():
    paper = (252, 252, 250); ink = (28, 34, 46); grey = (120, 128, 142); line = (176, 184, 198)
    im = Image.new('RGBA', (W * SS, H * SS), paper + (255,)); d = ImageDraw.Draw(im)
    R = 50 * K * SS
    for r in range(5, 51, 5):                                                   # rings of distance, every ten labelled
        rr = r * K * SS; ten = r % 10 == 0
        d.ellipse([O[0] - rr, O[1] - rr, O[0] + rr, O[1] + rr], outline=(line if ten else mix(line, paper, 0.55)) + (255,), width=int((1.4 if r == 50 else 1) * SS))
    for i in range(72):                                                         # bearings: a spoke every 30 degrees, ticks every 5
        a = math.radians(i * 5 - 90); c, sn = math.cos(a), math.sin(a)
        if i % 6 == 0:
            d.line([(O[0] + 5 * K * SS * c, O[1] + 5 * K * SS * sn), (O[0] + R * c, O[1] + R * sn)], fill=mix(line, paper, 0.45) + (255,), width=SS)
            d.text((O[0] + (R + 17 * SS) * c, O[1] + (R + 17 * SS) * sn), f'{i * 5}°', font=font('mono', 9.5), fill=grey + (255,), anchor='mm')
        t = (7 if i % 6 == 0 else 5 if i % 2 == 0 else 3) * SS
        d.line([(O[0] + R * c, O[1] + R * sn), (O[0] + (R + t) * c, O[1] + (R + t) * sn)], fill=grey + (255,), width=SS)
    for r in (10, 20, 30, 40, 50):
        d.rectangle([O[0] + 3 * SS, O[1] - r * K * SS - 7 * SS, O[0] + 36 * SS, O[1] - r * K * SS + 7 * SS], fill=paper + (255,))
        d.text((O[0] + 5 * SS, O[1] - r * K * SS), f'{r} ly', font=font('mono', 9), fill=grey + (255,), anchor='lm')
    def size(mag): return (1.7 + 7.6 * max(0.0, min(1.0, (15.5 - mag) / 15.0)) ** 1.25) * SS
    pl = Places(); pl.keep((0, 0, 352 * SS, 92 * SS)); pl.keep((0, (H - 148) * SS, 300 * SS, H * SS))
    order = sorted(stars, key=lambda s: s['mag'])
    for s in reversed(order):                                                    # a mark for the height: up above the plane, down below
        x, y = s['sx'], s['sy']; r = size(s['mag']); h = s['h']
        if abs(h) >= 0.5:
            L = (4 + min(22.0, abs(h) * 1.6)) * SS; sg = -1 if h > 0 else 1
            d.line([(x, y), (x, y + sg * (r + L))], fill=grey + (255,), width=SS)
            d.line([(x - 2.5 * SS, y + sg * (r + L)), (x + 2.5 * SS, y + sg * (r + L))], fill=grey + (255,), width=SS)
    for s in reversed(order):
        x, y = s['sx'], s['sy']; r = size(s['mag']); c = CLASS_INK.get(s['cls'][:1], (150, 150, 150))
        d.ellipse([x - r, y - r, x + r, y + r], fill=c + (255,), outline=mix(c, ink, 0.55) + (255,), width=SS)
    for s in order:
        if s['numbered'] and s['mag'] > 7.5: continue
        x, y = s['sx'], s['sy']; r = size(s['mag']); big = not s['numbered'] and s['mag'] < 7.5
        f = font('sansb' if big else 'sans', 10.5 if big else 9.2); name = s['name']
        hgt = f"{'▲' if s['h'] > 0 else '▼'} {abs(s['h']):.1f}" if abs(s['h']) >= 0.5 else '• 0.0'
        data_line = f"{s['cls'][:1]}  {s['mag']:.1f}  {hgt}"
        w = max(f.getlength(name), font('mono', 8).getlength(data_line)); h2 = f.size + font('mono', 8).size + 3 * SS
        for dx, an in ((r + 5 * SS, 'l'), (-r - 5 * SS, 'r')):
            x0 = x + dx if an == 'l' else x + dx - w; y0 = y - f.size * 0.62
            box = (x0 - 3 * SS, y0 - 2 * SS, x0 + w + 3 * SS, y0 + h2 + 2 * SS)
            if box[0] < 8 * SS or box[2] > (W - 8) * SS or box[1] < 8 * SS or box[3] > (H - 8) * SS: continue
            if any(box[0] < b[2] and box[2] > b[0] and box[1] < b[3] and box[3] > b[1] for b in pl.boxes): continue
            d.rectangle([box[0] + SS, box[1] + SS, box[2] - SS, box[3] - SS], fill=paper + (218,))
            d.text((x0 if an == 'l' else x0 + w, y0), name, font=f, fill=ink + (255,), anchor=an + 't')
            d.text((x0 if an == 'l' else x0 + w, y0 + f.size + 2 * SS), data_line, font=font('mono', 8), fill=grey + (255,), anchor=an + 't')
            pl.boxes.append(box); break
    # the title: the map's own name and facts
    d.rectangle([18 * SS, 18 * SS, 340 * SS, 80 * SS], fill=paper + (240,), outline=ink + (255,), width=SS)
    tracked(d, (30 * SS, 40 * SS), 'THE STARS ABOUT KHASIA', font('disp', 15), ink + (255,), 1.4)
    d.text((30 * SS, 62 * SS), f'{len(stars)} stars within 50 light-years', font=font('sansr', 10), fill=grey + (255,), anchor='lm')
    # the key: classes, brightness, height
    kx, ky = 18 * SS, (H - 138) * SS
    d.rectangle([kx, ky, kx + 270 * SS, ky + 120 * SS], fill=paper + (240,), outline=ink + (255,), width=SS)
    d.text((kx + 12 * SS, ky + 16 * SS), 'CLASS', font=font('mono', 8.5), fill=grey + (255,), anchor='lm')
    for i, k in enumerate('OBAFGKMLW'):
        cx = kx + (66 + i * 22) * SS; c = CLASS_INK[k]
        d.ellipse([cx - 5 * SS, ky + 11 * SS, cx + 5 * SS, ky + 21 * SS], fill=c + (255,), outline=mix(c, ink, 0.55) + (255,), width=SS)
        d.text((cx, ky + 32 * SS), k, font=font('mono', 8.5), fill=ink + (255,), anchor='mm')
    d.text((kx + 12 * SS, ky + 60 * SS), 'BRIGHT', font=font('mono', 8.5), fill=grey + (255,), anchor='lm')
    for i, m in enumerate((0, 4, 8, 12, 16)):
        cx = kx + (72 + i * 40) * SS; r = size(m)
        d.ellipse([cx - r, ky + 60 * SS - r, cx + r, ky + 60 * SS + r], fill=(206, 210, 218, 255), outline=grey + (255,), width=SS)
        d.text((cx, ky + 78 * SS), f'{m}', font=font('mono', 8.5), fill=ink + (255,), anchor='mm')
    d.text((kx + 12 * SS, ky + 102 * SS), 'HEIGHT', font=font('mono', 8.5), fill=grey + (255,), anchor='lm')
    for i, (t, sg) in enumerate((('▲ above the plane', -1), ('▼ below', 1))):
        cx = kx + (72 + i * 118) * SS; cy = ky + 102 * SS
        d.line([(cx, cy), (cx, cy + sg * 9 * SS)], fill=grey + (255,), width=SS); d.line([(cx - 2.5 * SS, cy + sg * 9 * SS), (cx + 2.5 * SS, cy + sg * 9 * SS)], fill=grey + (255,), width=SS)
        d.ellipse([cx - 3 * SS, cy - 3 * SS, cx + 3 * SS, cy + 3 * SS], fill=(206, 210, 218, 255), outline=grey + (255,), width=SS)
        d.text((cx + 9 * SS, cy), t, font=font('sansr', 9), fill=ink + (255,), anchor='lm')
    # the scale
    sx0, sy0 = (W - 150) * SS, (H - 34) * SS; ten = 10 * K * SS
    d.line([(sx0, sy0), (sx0 + ten, sy0)], fill=ink + (255,), width=int(1.4 * SS))
    for q in (0, 0.5, 1): d.line([(sx0 + ten * q, sy0 - 4 * SS), (sx0 + ten * q, sy0)], fill=ink + (255,), width=SS)
    d.text((sx0 + ten / 2, sy0 + 10 * SS), '10 light-years', font=font('sansr', 9), fill=ink + (255,), anchor='mm')
    return done(im)


if __name__ == '__main__':
    out = sys.argv[1]
    for name, fn in (('atlas', atlas), ('antique', antique), ('command', command), ('routes', routes), ('survey', survey)):
        if len(sys.argv) > 2 and name not in sys.argv[2:]: continue
        fn().save(f'{out}/sketch-{name}.png'); print('saved', name)
