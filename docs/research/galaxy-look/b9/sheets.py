# (D3031) Frames of a movement as they were and as they are now, beside the finished picture of the same camera (folders made by moving.ts, before and now).
#   python3 docs/research/galaxy-look/b9/sheets.py <sheet.jpg> <folder before> <folder now> <width of a picture> <words=galaxy-movement-frame[@x,y,w,h]> ...
# (@x,y,w,h: that piece alone, a pixel of the map a pixel of the sheet if the width is w; below 0: from the picture's middle)
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

out, before, now, wide = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]); GAP, TOP = 6, 34
try: font = ImageFont.truetype('DejaVuSans.ttf', 19)
except OSError: font = ImageFont.load_default()

def of(folder, name, what, W, H): return Image.frombytes('RGB', (W, H), open(f'{folder}/{name}-{what}.rgb', 'rb').read())

rows = []
for a in sys.argv[5:]:
    words, name = a.rsplit('=', 1); name, _, box = name.partition('@'); o = json.load(open(f'{now}/{name}.json')); W, H = o['W'], o['H']
    x, y, w, h = ([int(v) for v in box.split(',')] if box else (0, 0, W, H)); x, y = (W // 2 + x if x < 0 else x), (H // 2 + y if y < 0 else y)
    rows.append((words, [of(f, name, s, W, H).crop((x, y, x + w, y + h)).resize((wide, round(wide * h / w)), Image.LANCZOS) for f, s in ((before, 'seen'), (now, 'seen'), (now, 'true')) if os.path.exists(f'{f}/{name}-{s}.rgb')]))
sheet = Image.new('RGB', (3 * wide + 2 * GAP, sum(TOP + r[1][0].size[1] + GAP for r in rows)), (24, 24, 26)); draw, y = ImageDraw.Draw(sheet), 0
for words, pics in rows:
    draw.text((8, y + 6), f'{words}: before · now · the finished picture of that very camera', (225, 225, 225), font=font)
    for i, p in enumerate(pics): sheet.paste(p, ((i + 3 - len(pics)) * (wide + GAP), y + TOP))
    y += TOP + pics[0].size[1] + GAP
sheet.save(out, quality=88); print(out, sheet.size, os.path.getsize(out) // 1024, 'KB')
