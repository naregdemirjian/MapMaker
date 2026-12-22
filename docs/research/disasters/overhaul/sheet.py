# Puts pictures side by side with a caption under each: python3 sheet.py out.jpg cols "title" a.png "caption a" b.png "caption b" ...
# A picture may be cut first: path@x,y,w,h (in its own pixels). The sheet is 1,916 wide, as the user's map.
import sys
from PIL import Image, ImageDraw, ImageFont
out, cols, title, rest = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4:]
items = [(rest[i], rest[i + 1]) for i in range(0, len(rest), 2)]
W, gap, cap = 1916, 8, 30
def font(n, bold=False):
    for f in (['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'] if bold else []) + ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']:
        try: return ImageFont.truetype(f, n)
        except OSError: pass
    return ImageFont.load_default()
cw = (W - gap * (cols + 1)) // cols
tiles = []
for path, text in items:
    box = None
    if '@' in path: path, b = path.split('@'); x, y, w, h = map(int, b.split(',')); box = (x, y, x + w, y + h)
    im = Image.open(path).convert('RGB')
    if box: im = im.crop(box)
    tiles.append((im.resize((cw, round(im.height * cw / im.width)), Image.LANCZOS), text))
th = max(t[0].height for t in tiles)
rows = (len(tiles) + cols - 1) // cols
top = 46 if title else gap
sheet = Image.new('RGB', (W, top + rows * (th + cap + gap)), (24, 26, 30))
d = ImageDraw.Draw(sheet)
if title: d.text((gap, 10), title, fill=(235, 235, 235), font=font(22, True))
for i, (im, text) in enumerate(tiles):
    x, y = gap + (i % cols) * (cw + gap), top + (i // cols) * (th + cap + gap)
    sheet.paste(im, (x, y)); d.text((x + 2, y + th + 5), text, fill=(210, 210, 210), font=font(17))
sheet.save(out, quality=86)
print(out, sheet.size)
