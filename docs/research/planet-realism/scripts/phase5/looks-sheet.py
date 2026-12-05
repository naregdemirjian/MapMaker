# (D342) Pictures of two runs of kit/looks.e2e.ts (the app before and now, the same planet and places) beside the
# Earth's from the second run, as one sheet.
#   python looks-sheet.py <out.jpg> <folder before> <folder now> "<row title>=<picture before and now>=<the Earth's picture>" ...
# (pictures by the part of their name after the number, as space-5000km-5; the Earth's as earth-space-5000km-7)
import sys, glob
from PIL import Image, ImageDraw, ImageFont
out, A, B, rows = sys.argv[1], sys.argv[2], sys.argv[3], [r.split('=') for r in sys.argv[4:]]
import os
W = int(os.environ.get('W', '900'))
# (The map alone: the screenshots are 1,600 x 950 with the panels round it.)
BOX = (330, 122, 1310, 704)
def pic(folder, name):
    f = glob.glob('%s/[0-9][0-9]-%s.png' % (folder, name))
    if not f: return None
    im = Image.open(f[0]).convert('RGB').crop(BOX); return im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20)
except Exception: font = ImageFont.load_default()
cells = [[pic(A, r[1]), pic(B, r[1]), pic(B, r[2]) if len(r) > 2 and r[2] else None] for r in rows]
hh = [max(c.height for c in row if c) for row in cells]
sheet = Image.new('RGB', (3 * (W + 10) + 10, 44 + sum(h + 36 for h in hh)), 'white'); d = ImageDraw.Draw(sheet)
for i, t in enumerate(['Before', 'Now', 'The real Earth']): d.text((10 + i * (W + 10), 10), t, fill='black', font=font)
y = 44
for row, r, h in zip(cells, rows, hh):
    d.text((10, y + 4), r[0], fill='black', font=font)
    for i, c in enumerate(row):
        if c: sheet.paste(c, (10 + i * (W + 10), y + 32))
    y += h + 36
sheet.save(out, quality=88)
