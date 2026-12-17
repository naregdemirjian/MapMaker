"""Before and after, side by side: the pictures two runs of shoot.mjs share, one row each, into one sheet (D494).

    python3 scripts/ui-shots/sheet.py <before folder> <after folder> <sheet.jpg> [name filter]
"""
import os, sys
from PIL import Image, ImageDraw

before, after, out = sys.argv[1:4]
flt = sys.argv[4] if len(sys.argv) > 4 else ''
names = sorted(n for n in os.listdir(after) if n.endswith('.jpg') and flt in n and os.path.exists(os.path.join(before, n)))
if not names:
    sys.exit('no pictures in both folders')
W = 1100  # each picture's width on the sheet
rows = []
for n in names:
    a, b = Image.open(os.path.join(before, n)), Image.open(os.path.join(after, n))
    h = round(a.height * W / a.width)
    row = Image.new('RGB', (W * 2 + 30, h + 34), 'white')
    row.paste(a.resize((W, h)), (0, 34)); row.paste(b.resize((W, round(b.height * W / b.width))), (W + 30, 34))
    d = ImageDraw.Draw(row)
    d.text((4, 8), f'{n}: before', fill='black'); d.text((W + 34, 8), 'after', fill='black')
    rows.append(row)
sheet = Image.new('RGB', (rows[0].width, sum(r.height + 20 for r in rows)), 'white')
y = 0
for r in rows:
    sheet.paste(r, (0, y)); y += r.height + 20
sheet.save(out, quality=80)
print(out, len(rows), 'rows')
