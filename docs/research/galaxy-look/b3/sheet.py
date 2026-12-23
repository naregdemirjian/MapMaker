# Pictures side by side:  python3 sheet.py <out> <columns> <x,y,w,h (0: the whole)> <scale> <picture[=label]> ...
import sys
from PIL import Image, ImageDraw
out, cols, box, scale, pics = sys.argv[1], int(sys.argv[2]), sys.argv[3], float(sys.argv[4]), sys.argv[5:]
ims = []
for p in pics:
    f, _, label = p.partition('=')
    im = Image.open(f).convert('RGB')
    if box != '0': x, y, w, h = map(int, box.split(',')); im = im.crop((x, y, x + w, y + h))
    if scale != 1: im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    ims.append((im, label))
w, h = max(i.width for i, _ in ims), max(i.height for i, _ in ims); rows = -(-len(ims) // cols)
s = Image.new('RGB', (cols * w + (cols - 1) * 6, rows * h + (rows - 1) * 6), (60, 60, 60)); d = ImageDraw.Draw(s)
for n, (im, label) in enumerate(ims):
    x, y = (n % cols) * (w + 6), (n // cols) * (h + 6); s.paste(im, (x, y))
    if label: d.rectangle((x, y, x + 8 + 6.2 * len(label), y + 16), fill=(0, 0, 0)); d.text((x + 4, y + 2), label, fill=(255, 255, 255))
s.save(out, quality=90)
