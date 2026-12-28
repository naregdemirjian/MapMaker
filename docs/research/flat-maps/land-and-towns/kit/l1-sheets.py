# Step L1's pictures put side by side: python3 l1-sheets.py <folder of l1.mjs's pictures> <out folder>
import sys
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1:3]
font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 26)
def pic(n, box=None):
    im = Image.open(f'{src}/{n}.png').convert('RGB'); return im.crop(box) if box else im
def save(im, name):
    q = 88
    while True:
        im.save(f'{out}/{name}.jpg', quality=q, optimize=True, progressive=True)
        import os
        if os.path.getsize(f'{out}/{name}.jpg') < 395000 or q < 50: break
        q -= 4
    print(name, im.size, q, os.path.getsize(f'{out}/{name}.jpg') // 1000, 'KB')
def sheet(rows, name, width):
    """rows: [(label, [images])], each picture with its label at the top left."""
    gap = 8; cells = [[(l, i) for l, i in r] for r in rows]
    w = max(sum(i.width for _, i in r) + gap * (len(r) - 1) for r in cells); h = sum(max(i.height for _, i in r) for r in cells) + gap * (len(cells) - 1)
    s = Image.new('RGB', (w, h), 'white'); y = 0; marks = []
    for r in cells:
        x = 0
        for l, i in r: s.paste(i, (x, y)); marks.append((x, y, l)); x += i.width + gap
        y += max(i.height for _, i in r) + gap
    f = min(1, width / w); s = s.resize((round(w * f), round(h * f)), Image.LANCZOS); d = ImageDraw.Draw(s)
    for x, y, l in marks:
        x, y = x * f + 10, y * f + 10; b = d.textbbox((x + 8, y + 5), l, font=font); d.rectangle((x, y, b[2] + 8, b[3] + 8), fill='white'); d.text((x + 8, y + 5), l, fill='black', font=font)
    save(s, name)
M = (40, 60, 760, 900)  # the west of the map, where the strokes are
for k, size in (('A', '500 km'), ('B', '6 km')):
    m = (40, 60 if k == 'A' else 80, 780, 900 if k == 'A' else 880)
    sheet([[('Before painting', pic(f'{k}-start', m)), ('Before: the plain cut', pic(f'{k}-before-whole', m)), ('Now', pic(f'{k}-after-whole', m))]], f'{"1" if k == "A" else "3"}-{size.replace(" ", "")}-whole', 1910)
    sheet([[(f'Before: {n}', pic(f'{k}-before-{q}')) for n, q in (('bay', 'bay'), ('island', 'island'), ('peninsula', 'peninsula'))], [(f'Now: {n}', pic(f'{k}-after-{n}')) for n in ('bay', 'island', 'peninsula')]], f'{"2" if k == "A" else "4"}-{size.replace(" ", "")}-close', 1910)
for k, size in (('C', '500 km'), ('D', '6 km')):
    m = (40, 60 if k == 'C' else 80, 780, 900 if k == 'C' else 880)
    sheet([[('Before painting', pic(f'{k}-start', m)), ('Before: the plain cut', pic(f'{k}-before-whole', m)), ('Now', pic(f'{k}-after-whole', m))]], f'{"5" if k == "C" else "6"}-{size.replace(" ", "")}-one-broad-stroke', 1910)
sheet([[('Painted', pic('F-1-painted', (0, 40, 760, 700))), ('Roughness to the end', pic('F-2-rough', (0, 40, 760, 700))), ('Another one', pic('F-3-another', (0, 40, 760, 700)))]], '7-the-last-stroke-again', 1910)
save(pic('A-after-screen'), '8-the-screen')
save(pic('W-4-near-screen'), '9-a-small-island-from-near')
sheet([[('Rivers and a lake', pic('W-1-start', (40, 60, 780, 900))), ('Sea painted over their mouths', pic('W-2-painted', (40, 60, 780, 900)))]], '10-rivers-crossed', 1300)
