# (D333) The picture for the user: the sea round hotspots, 800 km across each, in the plain view's colours with the
# height shaded: a planet's plumes before and after (two reliefs of the same foundations, one above the other) and
# the real Earth's own (Hawaii, the Galapagos, Cape Verde, Reunion and Mauritius, Tahiti) at the same scale.
#   [KIND=3] python hot-figure.py <out.jpg> <earth-4096.f32> "<title of row 1>" "<title of row 2>" world=points.json:before.i16:after.i16 [...] [-per <panels a world>] [-n panels]
# (KIND=3, D335: the lesser plumes' places: open sea before, an island now. An underscore in a world's name is drawn as a space.)
import numpy as np, sys, json, os
KIND = int(os.environ.get('KIND', '2'))   # 2: the plumes' volcanoes; 3: the lesser plumes' (D335): places with an island now
from PIL import Image, ImageDraw, ImageFont
W, H = 4096, 2048; R = 6371.0
args = sys.argv[1:]; N = 5; PER = 1
if '-per' in args: k = args.index('-per'); PER = int(args[k + 1]); args = args[:k] + args[k + 2:]
if '-n' in args: N = int(args[args.index('-n') + 1]); args = args[:args.index('-n')]
out, earthFile, t1, t2 = args[:4]
earth = np.fromfile(earthFile, np.float32).reshape(H, W)
S = 300; across = 800.0; half = across / 111.2 / 2; pad = 44; gap = 6
def font(n):
    for f in ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/dejavu/DejaVuSans.ttf']:
        try: return ImageFont.truetype(f, n)
        except OSError: pass
    return ImageFont.load_default()
F, FB = font(15), font(19)
def crop(m, la, lo):
    """The map round a place, drawn smoothly: heights read between the dots."""
    kx = 1 / max(0.2, np.cos(np.radians(la)))
    lat = la + half - (np.arange(S) + 0.5) / S * 2 * half; lon = lo - half * kx + (np.arange(S) + 0.5) / S * 2 * half * kx
    y = np.clip((90 - lat) / 180 * H - 0.5, 0, H - 1.001); x = ((lon + 180) / 360 * W - 0.5) % W
    y0 = np.floor(y).astype(int); x0 = np.floor(x).astype(int); fy = (y - y0)[:, None]; fx = (x - x0)[None, :]
    x1 = (x0 + 1) % W; y1 = np.minimum(y0 + 1, H - 1)
    return (m[y0][:, x0] * (1 - fx) + m[y0][:, x1] * fx) * (1 - fy) + (m[y1][:, x0] * (1 - fx) + m[y1][:, x1] * fx) * fy
def paint(m):
    land = m > 0
    sea = np.stack([np.interp(m, [-5000, -2500, -200, 0], c) for c in ([150, 178, 205, 214], [186, 205, 224, 232], [214, 226, 238, 244])], -1)
    gy, gx = np.gradient(np.where(land, m, 0)); shade = np.clip(1 + (-gx - gy) / 900, 0.72, 1.18)
    ground = np.stack([np.interp(m, [0, 600, 1500, 3000], c) for c in ([226, 214, 196, 240], [222, 205, 180, 238], [196, 176, 158, 236])], -1) * shade[..., None]
    rgb = np.where(land[..., None], ground, sea)
    edge = land & ~(np.roll(land, 1, 0) & np.roll(land, -1, 0) & np.roll(land, 1, 1) & np.roll(land, -1, 1))
    rgb[edge] = (70, 70, 70)
    return Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
panels = []          # (label, [before, after]) for planets
for a in args[4:]:
    name, rest = a.split('='); pf, bf, af = rest.split(':'); name = name.replace('_', ' ')
    P = json.load(open(pf)); xyz = np.array(P['xyz']).reshape(-1, 3); kind = np.array(P['kind']); age = np.array(P['age'])
    xyz = xyz[kind == KIND]; age = age[kind == KIND]
    b = np.fromfile(bf, np.int16).reshape(H, W).astype(np.float32); f = np.fromfile(af, np.int16).reshape(H, W).astype(np.float32)
    la = np.degrees(np.arcsin(xyz[:, 2])); lo = np.degrees(np.arctan2(xyz[:, 1], xyz[:, 0]))
    took = 0
    for i in np.argsort(age):
        if age[i] >= 0.5 or abs(la[i]) > 55 or took >= PER: continue
        # The plume's track of the last 20 Myr: centre the picture on its middle, so the chain shows.
        d = np.arccos(np.clip(xyz @ xyz[i], -1, 1)) * R; tr = (d < 380) & (age < 20)
        c = xyz[tr].mean(0); c /= np.linalg.norm(c); cla = np.degrees(np.arcsin(c[2])); clo = np.degrees(np.arctan2(c[1], c[0]))
        mb = crop(b, cla, clo); mf = crop(f, cla, clo)
        if (mb > 0).mean() > 0.03 or mb.mean() > -1500 or ((mb if KIND == 2 else mf) > 0).sum() == 0: continue      # a continent's coast in the picture, or no island (before; for the lesser plumes, now): not shown
        if KIND != 2 and (mb > 0).sum() > 0: continue                                                                # the lesser plumes': open sea before
        panels.append((name, mb, mf)); took += 1
panels = panels[:N]
EARTH = [('Hawaii', 20.6, -157.3), ('The Galápagos', -0.6, -90.6), ('The Canaries (Africa at the right)', 28.4, -17.5), ('Cape Verde', 15.9, -24.0), ('Réunion and Mauritius', -20.7, 56.6)][:N]
PLAIN = [('Tahiti (the Society Islands)', -17.3, -150.6), ('Samoa', -13.9, -171.6), ('The Azores', 38.4, -28.0), ('The Comoros', -12.1, 44.2), ('The Marquesas', -9.3, -139.6)][:N]
n = max(len(panels), len(EARTH)); left = 8
img = Image.new('RGB', (left * 2 + n * (S + gap) - gap, 4 * (S + pad + 34) + 10), (255, 255, 255)); dr = ImageDraw.Draw(img)
def facts(m):
    land = m > 0; px = (across / S) ** 2
    return f'land {land.sum() * px:,.0f} km², highest {max(0, m.max()):,.0f} m'
for row, title in enumerate([t1, t2, "The real Earth's five greatest groups, same scale (each picture 800 km across)", "The real Earth's ordinary ones (of its 47 hotspots at sea, 30 have no island this large at all)"]):
    y = 6 + row * (S + pad + 34); dr.text((left, y), title, fill=(0, 0, 0), font=FB)
    for k in range(n):
        x = left + k * (S + gap)
        if row < 2:
            if k >= len(panels): continue
            m = panels[k][1 + row]; lab = f'{panels[k][0]}\n{facts(m)}'
        else:
            E = EARTH if row == 2 else PLAIN
            if k >= len(E): continue
            m = crop(earth, E[k][1], E[k][2]); lab = f'{E[k][0]}\n{facts(m)}'
        img.paste(paint(m), (x, y + 30)); dr.rectangle([x, y + 30, x + S - 1, y + 30 + S - 1], outline=(120, 120, 120))
        dr.text((x + 2, y + 32 + S), lab, fill=(0, 0, 0), font=F)
img.save(out, quality=93)
print(len(panels), 'panels', img.size)
