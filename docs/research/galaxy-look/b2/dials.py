# The look dials' pictures (stages/dials.js) on one sheet: down on the left, up on the right, the plain one first.   python3 dials.py <folder> <file> [names]
import sys, glob, numpy as np
from PIL import Image, ImageDraw
D = sys.argv[1].rstrip('/') + '/'; W, H = 958, 559; X, Y, w, h = 159, 100, 640, 360
def pic(f): return Image.fromarray(np.fromfile(f, np.uint8).reshape(H, W, 3)).crop((X, Y, X + w, Y + h))
names = sys.argv[3].split(',') if len(sys.argv) > 3 else ['dust', 'gas', 'young', 'core', 'stars', 'exposure', 'background', 'glow']
cells = [('as the study has it', pic(D + 'dial-plain-1.bin'))]
for n in names:
    for f in sorted(glob.glob(D + 'dial-%s-*.bin' % n), key=lambda f: float(f.rsplit('-', 1)[1][:-4])): cells.append((n + ' ' + f.rsplit('-', 1)[1][:-4], pic(f)))
cols = 3; rows = -(-len(cells) // cols); S = Image.new('RGB', (cols * (w + 6), rows * (h + 22)), (30, 30, 34)); d = ImageDraw.Draw(S)
for i, (t, p) in enumerate(cells): x, y = (i % cols) * (w + 6), (i // cols) * (h + 22); d.text((x + 4, y + 5), t, fill=(240, 240, 240)); S.paste(p, (x, y + 20))
S.save(D + sys.argv[2], quality=90); print(D + sys.argv[2], S.size)
