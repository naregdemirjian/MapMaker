# The same places of our Milky Way and of the user's reference at the same size, side by side, shown at twice the
# map's size: the sheet on which the eye sees what the whole picture hides.
# Usage: python3 pieces.py <our 1,916 x 1,118 picture> <out.jpg> [centre x] [centre y] [disc radius in pixels]
import sys, os
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__))
ours = Image.open(sys.argv[1]).convert('RGB')
out = sys.argv[2]
cx = int(sys.argv[3]) if len(sys.argv) > 3 else 948
cy = int(sys.argv[4]) if len(sys.argv) > 4 else 560
rad = float(sys.argv[5]) if len(sys.argv) > 5 else 440.0
ref = Image.open(os.path.join(HERE, '..', 'reference', 'the-users-reference.jpg')).convert('RGB')
s = rad / 800.0                                  # the reference's bright disc is about 800 pixels in radius
ref = ref.resize((int(2000 * s), int(2000 * s)), Image.LANCZOS)
rc = int(1000 * s)
W = 420
def piece(im, x, y):
    return im.crop((x - W // 2, y - W // 2, x + W // 2, y + W // 2)).resize((W * 2, W * 2), Image.LANCZOS)
places = [('the middle', 0, 0), ('the right side', 250, 60), ('lower left', -200, 230)]
sheet = Image.new('RGB', (W * 4 + 12, (W * 2 + 34) * len(places)), (10, 10, 10))
d = ImageDraw.Draw(sheet)
for i, (name, dx, dy) in enumerate(places):
    y0 = i * (W * 2 + 34)
    sheet.paste(piece(ours, cx + dx, cy + dy), (0, y0))
    sheet.paste(piece(ref, rc + dx, rc + dy), (W * 2 + 12, y0))
    d.text((8, y0 + W * 2 + 10), 'NEW: ' + name, fill=(235, 235, 235))
    d.text((W * 2 + 20, y0 + W * 2 + 10), 'YOUR REFERENCE: the same place, the same size', fill=(235, 235, 235))
sheet.save(out, quality=88)
