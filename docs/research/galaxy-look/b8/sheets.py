# (D3030) Finished pictures of two states of the code (folders made by pictures.ts), three galaxies a sheet: each galaxy's three views before (above) and now (below).
#   python3 docs/research/galaxy-look/b8/sheets.py <folder before> <folder now> <where the sheets go, their name's beginning> [WxH]
import sys
from PIL import Image, ImageDraw, ImageFont

NAMES = [('milkyway', 'The Milky Way of new maps'), ('m51', 'Two arms (as M51)'), ('ngc1300', 'Barred (as NGC 1300)'), ('fleecy', 'Fleecy'), ('sombrero', 'Sombrero'),
         ('ragged', 'Ragged dwarf'), ('starburst', 'Starburst (as M82)'), ('ngc891', 'From the side (as NGC 891)'), ('hand', 'Made by hand: a ring, a stroke of star birth')]
before, now, out = sys.argv[1:4]
W, H = (int(v) for v in (sys.argv[4] if len(sys.argv) > 4 else '1916x1118').split('x'))
w, top, gap = 800, 34, 6
h = round(w * H / W)
try: font = ImageFont.truetype('DejaVuSans.ttf', 19)
except OSError: font = ImageFont.load_default()

def picture(folder, name, view):
    with open(f'{folder}/{name}-{view}-{W}x{H}.rgb', 'rb') as f: return Image.frombytes('RGB', (W, H), f.read()).resize((w, h), Image.LANCZOS)

for s in range(0, len(NAMES), 3):
    some = NAMES[s:s + 3]
    sheet = Image.new('RGB', (3 * w + 2 * gap, len(some) * (top + 2 * h + 2 * gap)), (24, 24, 26))
    draw, y = ImageDraw.Draw(sheet), 0
    for name, says in some:
        draw.text((8, y + 6), f'{says}: before (above) and now (below)', (225, 225, 225), font=font)
        for v in range(3):
            for k, folder in enumerate((before, now)): sheet.paste(picture(folder, name, v + 1), (v * (w + gap), y + top + k * (h + gap)))
        y += top + 2 * h + 2 * gap
    sheet.save(f'{out}{s // 3 + 1}.jpg', quality=86)
    print(f'{out}{s // 3 + 1}.jpg', sheet.size)
