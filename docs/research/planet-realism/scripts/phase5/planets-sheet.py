# (D344) Four planets made in the app beside the Earth, as kit/looks.e2e.ts photographed them: one row each.
#   python planets-sheet.py <out.jpg> <looks folder> <seed> ... ; columns from COLS (names after the picture's number)
import sys, glob, os
from PIL import Image, ImageDraw
out, F, seeds = sys.argv[1], sys.argv[2], sys.argv[3:]
COLS = os.environ.get('COLS', 'space-world,plain-world,plain-5000km-1,plain-1000km-1').split(',')
W = 560; BOX = (330, 122, 1310, 704)
def pic(folder, name):
    f = glob.glob('%s/[0-9][0-9]-%s.png' % (folder, name))
    if not f: return None
    im = Image.open(f[0]).convert('RGB').crop(BOX); return im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
rows = [('Planet %s' % s, [pic('%s/looks%s' % (F, s), c) for c in COLS]) for s in seeds]
EARTH = os.environ.get('EARTH_COLS', ','.join(COLS)).split(',')  # (the Earth's own places: its first at 1,000 km is mostly sea)
rows.append(('The Earth', [pic('%s/looks%s' % (F, seeds[0]), 'earth-' + c) for c in EARTH]))
H = round(582 * W / 980); L = 110
sheet = Image.new('RGB', (L + len(COLS) * (W + 6), 30 + len(rows) * (H + 6)), 'white'); d = ImageDraw.Draw(sheet)
for k, c in enumerate(COLS): d.text((L + k * (W + 6) + 6, 8), c.replace('-', ' '), fill=(0, 0, 0))
for r, (name, ims) in enumerate(rows):
    d.text((8, 30 + r * (H + 6) + H // 2), name, fill=(0, 0, 0))
    for k, im in enumerate(ims):
        if im: sheet.paste(im, (L + k * (W + 6), 30 + r * (H + 6)))
sheet.save(out, quality=85)
