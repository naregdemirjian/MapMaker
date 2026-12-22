# Step 1: the sample sheets for the user: today's terrain view beside the looks, at fixed places and three distances.
#   python3 -I step1_sheets.py <scratch folder> <out folder> [the recommended look, A by default]
# Reads <scratch>/now/terrain-<view>.png (now.e2e.ts) and <scratch>/paint/<view>-<look>.png (step1_paint.py).
# Every sheet is a JPEG under 1 MB (the quality is lowered until it is).
import sys, os, io
from PIL import Image, ImageDraw, ImageFont
S = sys.argv[1].rstrip('/') + '/'; OUT = sys.argv[2].rstrip('/') + '/'; BEST = sys.argv[3] if len(sys.argv) > 3 else 'A'
NAMES = {'A': 'A  Quiet colours', 'B': 'B  Full colours', 'C': 'C  Warm colours'}
os.makedirs(OUT, exist_ok=True)
def font(sz, bold=False):
    for p in (['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'] if bold else []) + ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']:
        try: return ImageFont.truetype(p, sz)
        except OSError: pass
    return ImageFont.load_default()
def save(im, name, limit=1_000_000):
    for q in (88, 84, 80, 76, 72, 68, 64, 60, 56):
        b = io.BytesIO(); im.save(b, 'JPEG', quality=q, optimize=True)
        if b.tell() < limit: break
    open(OUT + name, 'wb').write(b.getvalue()); print(name, im.size, 'quality', q, b.tell() // 1024, 'KB')
def sheet(name, title, cells, cols, cw=958, pad=14, cap=64, head=92):
    """cells: (picture, caption, kind) with kind 'now' (today), 'look' (a new look) or 'best'."""
    ch = round(cw * 1118 / 1916); rows = (len(cells) + cols - 1) // cols
    im = Image.new('RGB', (cols * cw + (cols + 1) * pad, head + rows * (ch + cap) + (rows + 1) * pad), (24, 26, 30)); d = ImageDraw.Draw(im)
    d.text((pad + 4, 24), title, font=font(40, True), fill=(236, 238, 240))
    for i, (path, label, kind) in enumerate(cells):
        r, c = divmod(i, cols); x = pad + c * (cw + pad); y = head + pad + r * (ch + cap + pad)
        im.paste(Image.open(S + path).convert('RGB').resize((cw, ch), Image.LANCZOS), (x, y + cap))
        d.rectangle([x, y, x + cw - 1, y + cap - 1], fill=(44, 48, 56) if kind == 'now' else (58, 96, 74))
        d.text((x + 14, y + 12), label, font=font(30, kind != 'now'), fill=(240, 242, 244))
    save(im, name)
now = lambda v, place='': (f'now/terrain-{v}.png', (place + ': today' if place else 'Today: the terrain view'), 'now')
look = lambda v, p, place='': (f'paint/{v}-{p}.png', (place + ': ' if place else '') + NAMES[p], 'look')
row = lambda v, place: [now(v, place)] + [look(v, p, place) for p in 'ABC']
sheet('sheet-1-far-africa-europe.jpg', '1 · From afar: Africa and Europe. Today, and three looks to pick from', [now('africa-europe')] + [look('africa-europe', p) for p in 'ABC'], 2, cw=1200)
sheet('sheet-2-far-world-asia-america.jpg', '2 · From afar: the world, Asia, North America', row('world', 'The world') + row('asia', 'Asia') + row('north-america', 'North America'), 4, cw=800)
sheet('sheet-3-middle-alps-nile.jpg', '3 · Middle distance: the Alps (1,100 km across) and the Nile (1,600 km)', row('alps', 'The Alps') + row('nile', 'The Nile'), 4, cw=900)
sheet('sheet-4-close-alps-everest.jpg', '4 · Close in (110 km across): the Alps and Mount Everest', row('alps-close', 'The Alps') + row('everest', 'Everest'), 4, cw=900)
b = BEST; pair = lambda v, place: [now(v, place), (f'paint/{v}-{b}.png', f'{place}: look {b}', 'look')]
sheet('sheet-5-close-other-places.jpg', f'5 · Close in, other kinds of land (look {b}): today on the left, the new colours on the right',
      pair('hoggar', 'Desert, the Hoggar') + pair('amazon', 'Jungle, the Amazon') + pair('brooks', 'Tundra, Alaska') + pair('iowa', 'Farmland, Iowa') + pair('andes', 'The Andes at Santiago') + pair('south-america', 'From afar: South America'), 4, cw=900)
ppl = lambda v, place: [(f'paint/{v}-{b}.png', f'{place}: as it is today', 'look'), (f'paint/{v}-{b}-nopeople.png', f'{place}: without people', 'look')]
sheet('sheet-6-today-or-without-people.jpg', f'6 · The Earth as it is today, or without people (look {b})',
      ppl('europe', 'Europe') + ppl('india', 'India') + ppl('china-east', 'Eastern China') + ppl('midwest', 'The American Midwest'), 4, cw=900)
for v in ('africa-europe', 'asia', 'alps', 'alps-close'):       # the recommended look at full size
    save(Image.open(S + f'paint/{v}-{b}.png').convert('RGB'), f'full-{b}-{v}.jpg')
