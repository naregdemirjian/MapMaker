# Pictures beside each other for judging: python3 -I beside.py <out.jpg> <width of a cell> <row>...   row: label=path,label=path,...
# (a path ending in "@disc" is fitted so that the planet's disc is as large as in the row's first picture)
import sys
from PIL import Image, ImageDraw, ImageFont
try: FONT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15)
except OSError: FONT = ImageFont.load_default()
import numpy as np
out, cw = sys.argv[1], int(sys.argv[2])
def disc(im):
    a = np.asarray(im.convert('L')).astype(float); m = a > 26
    # (the stars are small: only rows and columns with many lit dots count)
    rows = np.where(m.sum(1) > 0.05 * a.shape[1])[0]; cols = np.where(m.sum(0) > 0.05 * a.shape[0])[0]
    return (cols[0], rows[0], cols[-1] + 1, rows[-1] + 1)
rows = []
for spec in sys.argv[3:]:
    cells = []; first = None
    for part in spec.split('|'):
        label, path = part.split('=', 1); fit = path.endswith('@disc'); path = path[:-5] if fit else path
        im = Image.open(path).convert('RGB')
        if first is None: first = im
        elif fit:
            b0 = disc(first); b1 = disc(im); k = (b0[2] - b0[0]) / (b1[2] - b1[0])
            im2 = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
            cx = (b1[0] + b1[2]) / 2 * k; cy = (b1[1] + b1[3]) / 2 * k; fx = (b0[0] + b0[2]) / 2; fy = (b0[1] + b0[3]) / 2
            canvas = Image.new('RGB', first.size, (0, 0, 0)); canvas.paste(im2, (round(fx - cx), round(fy - cy))); im = canvas
        cells.append((label, im))
    rows.append(cells)
n = max(len(r) for r in rows); H = []
for r in rows: H.append(max(round(im.height * cw / im.width) for _, im in r))
sheet = Image.new('RGB', (n * cw + (n - 1) * 6, sum(H) + 26 * len(rows)), (18, 18, 18)); d = ImageDraw.Draw(sheet); y = 0
for r, h in zip(rows, H):
    for i, (label, im) in enumerate(r):
        sheet.paste(im.resize((cw, round(im.height * cw / im.width)), Image.LANCZOS), (i * (cw + 6), y)); d.text((i * (cw + 6) + 6, y + h + 4), label, fill=(230, 230, 230), font=FONT)
    y += h + 26
sheet.save(out, quality=90)
print(out, sheet.size)
