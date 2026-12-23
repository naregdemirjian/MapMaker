# Round 7: the sheets.  python3 sheets8.py <Milky Way's pictures> <today's folder> [two arms, fleecy, lens, ragged]
#   the pictures by cam8: <name>t (from above), <name>v (the first view), <name>e (edge on); today's: top.png, first.png, edge.png (galaxy-studio/kit/shoot.mjs); photographs in GLX_PHOTOS
#   writes r7-1-milky-way.jpg and r7-2-kinds.jpg into this study's folder, whole pictures into full/
import os, sys
from PIL import Image, ImageDraw, ImageFont
Image.MAX_IMAGE_PIXELS = None; O = os.environ['GLX_OUT']; PH = os.environ['GLX_PHOTOS']; HERE = os.path.dirname(os.path.abspath(__file__)); D = os.environ.get('GLX_STUDY', os.path.join(HERE, '..')) + '/'
F = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', s); BG = (14, 14, 14); G = 12


def ours(f): return Image.open(O + f + '.jpg').convert('RGB')
def fit(i, box, w): x, y, a, b = box; i = i.crop((x, y, x + a, y + b)); return i.resize((w, round(b * w / a)), Image.LANCZOS)
def photo(f, w, h, turn=0.0, k=1.0, dx=0, dy=0, mirror=False):
    """A photograph laid level: turned, k times as wide as the cell, moved."""
    i = Image.open(PH + f + '.jpg'); i.draft('RGB', (3000, 3000)); i = i.convert('RGB'); i.thumbnail((2400, 2400)); i = i.rotate(turn, Image.BICUBIC, expand=False) if turn else i; i = i.transpose(Image.FLIP_LEFT_RIGHT) if mirror else i
    q = w * k / i.width; i = i.resize((round(i.width * q), round(i.height * q)), Image.LANCZOS); x, y = i.width // 2 + dx, i.height // 2 + dy; return i.crop((x - w // 2, y - h // 2, x - w // 2 + w, y - h // 2 + h))


def sheet(rows, w, out, head=None):
    """rows: (a title, [(a picture, its caption), ...])"""
    f, g = F(24), F(19); hs = [max(i.height for i, _ in r) for _, r in rows]; n = max(len(r) for _, r in rows); W = n * w + (n + 1) * G; H = sum(h + 74 for h in hs) + G; s = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(s); y = G
    for (t, r), h in zip(rows, hs):
        d.text((G + 2, y), t, fill=(235, 235, 235), font=f); y += 34
        for n_, (i, c) in enumerate(r): x = G + n_ * (w + G); s.paste(i, (x, y)); d.text((x + 2, y + h + 5), c, fill=(190, 190, 190), font=g)
        y += h + 40
    s.save(out, quality=90); print(out, s.size, os.path.getsize(out) // 1000, 'kB')


if __name__ == '__main__':
    m, today = sys.argv[1:3]; kinds = sys.argv[3:7]; w = 860; now = lambda f: Image.open(os.path.join(today, f + '.png')).convert('RGB')
    a, b, c = (399, 0, 1118, 1118), (360, 270, 1200, 600), (380, 420, 1160, 290); r = Image.open(HERE + '/../reference/the-users-reference.jpg').convert('RGB'); q = min(r.size); r = r.crop(((r.width - q) // 2, (r.height - q) // 2, (r.width + q) // 2, (r.height + q) // 2)).resize((w, w), Image.LANCZOS)
    A = fit(ours(m + 'v'), b, w); E = fit(ours(m + 'e'), c, w)
    sheet([('From above', [(fit(ours(m + 't'), a, w), 'NEW'), (fit(now('top'), a, w), "TODAY'S APP"), (r, 'YOUR REFERENCE')]),
           ('As a galaxy opens in the app', [(A, 'NEW'), (fit(now('first'), b, w), "TODAY'S APP"), (photo('heic0710a', w, A.height, 0, 1.08, 0, 0), 'A REAL GALAXY AT THE SAME TILT: M81 (NASA, ESA, Hubble)')]),
           ('From the side', [(E, 'NEW'), (fit(now('edge'), c, w), "TODAY'S APP"), (photo('eso0525a', w, E.height, -45.6, 1.0, 0, 0), 'A REAL GALAXY FROM THE SIDE: NGC 4565 (ESO)')])], w, D + 'r7-1-milky-way.jpg')
    for k, n in (('t', 'top'), ('v', 'first'), ('e', 'edge')): ours(m + k).save(D + 'full/r7-mw-%s.jpg' % n, quality=90); now(n).save(D + 'full/r7-today-mw-%s.jpg' % n, quality=88)
    if len(kinds) == 4:
        P = [photo('s_potw2131a', w, 430, 0, 1.0), photo('s_potw2049a', w, 430, 0, 1.0), photo('s_potw1921a', w, 430, 0, 1.15), photo('s_potw1927a', w, 430, 0, 1.0)]; b = (360, 260, 1200, 600)
        T = ['TWO GREAT ARMS', 'FLEECY', 'LENS-SHAPED', 'RAGGED']; C = ['IC 1954 (ESA/Hubble & NASA, J. Lee and the PHANGS-HST Team)', 'NGC 1792 (ESA/Hubble & NASA, J. Lee; L. Shatz)', 'NGC 4621 (ESA/Hubble & NASA, P. Cote)', 'NGC 1156 (ESA/Hubble & NASA, R. Jansen)']
        sheet([(T[i], [(fit(ours(k + 'v'), b, w), 'NEW, as it opens in the app'), (fit(ours(k + 't'), (399, 280, 1118, 559), w), 'NEW, from above (its middle)'), (P[i], 'REAL: ' + C[i])]) for i, k in enumerate(kinds)], w, D + 'r7-2-kinds.jpg')
        for k, n in zip(kinds, ('two-arms', 'fleecy', 'lens', 'ragged')): ours(k + 'v').save(D + 'full/r7-%s.jpg' % n, quality=90); ours(k + 't').save(D + 'full/r7-%s-top.jpg' % n, quality=90)
