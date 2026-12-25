# (Step 5a) A sheet of pictures beside photographs, 2,000 dots wide:
#   python3 -I sheet.py <layout.json> <out.jpg> [quality]
# The layout: { "title": text, "rows": [ [ { "src": picture, "text": caption, "w": share of the row, "h": height (the row's first),
# "crop": [left, top, right, bottom] as shares of the picture, "at": [x, y] what the cut keeps in the middle } ] ] }. Pictures fill
# their cell, cut to its shape; a caption takes as many lines as it needs. Relative paths go from the layout's folder.
import json, os, sys, textwrap
from PIL import Image, ImageDraw, ImageFont
Image.MAX_IMAGE_PIXELS = None
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
font = lambda n: ImageFont.truetype(F, n) if os.path.exists(F) else ImageFont.load_default()
L, OUT, Q = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 86
W, GAP, LINE, small, big = 2000, 8, 23, font(17), font(26)
spec = json.load(open(L)); base = os.path.dirname(os.path.abspath(L))
def fill(c, w, h):
    im = Image.open(os.path.join(base, c['src'])).convert('RGB')
    if c.get('crop'): a, b, e, f = c['crop']; im = im.crop((round(a * im.width), round(b * im.height), round(e * im.width), round(f * im.height)))
    k = max(w / im.width, h / im.height); im = im.resize((max(w, round(im.width * k)), max(h, round(im.height * k))), Image.LANCZOS)
    ax, ay = c.get('at', [0.5, 0.5]); x, y = round((im.width - w) * ax), round((im.height - h) * ay)
    return im.crop((x, y, x + w, y + h))
def lines(text, w):
    out = []
    for part in text.split('\n'):
        line = ''
        for word in part.split(' '):
            if small.getlength((line + ' ' + word).strip()) > w - 12 and line: out.append(line); line = word
            else: line = (line + ' ' + word).strip()
        out.append(line)
    return out
rows = []
for row in spec['rows']:
    total = sum(c.get('w', 1) for c in row); room = W - GAP * (len(row) - 1); ws = [round(room * c.get('w', 1) / total) for c in row]; ws[-1] = room - sum(ws[:-1])
    h = row[0].get('h') or round(ws[0] * 1118 / 1916); texts = [lines(c['text'], w) for c, w in zip(row, ws)]
    rows.append((row, ws, h, texts, LINE * max(len(t) for t in texts) + 14))
top = 46 if spec.get('title') else 0
sheet = Image.new('RGB', (W, top + sum(h + t for _, _, h, _, t in rows)), (18, 18, 18)); d = ImageDraw.Draw(sheet); y = top
if top: d.text((8, 8), spec['title'], fill=(240, 240, 240), font=big)
for row, ws, h, texts, t in rows:
    x = 0
    for c, w, text in zip(row, ws, texts):
        sheet.paste(fill(c, w, h), (x, y))
        for i, line in enumerate(text): d.text((x + 6, y + h + 4 + i * LINE), line, fill=(228, 228, 228) if not c.get('photo') else (240, 208, 140), font=small)
        x += w + GAP
    y += h + t
sheet.save(OUT, quality=Q, optimize=True, progressive=True)
print(OUT, sheet.size, f'{os.path.getsize(OUT) / 1e6:.2f} MB')
