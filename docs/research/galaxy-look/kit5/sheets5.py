# Round 4: the comparison's sheets.  python3 sheets5.py <galaxy> <its from-above picture's tag>
#   needs <tag>.jpg, <galaxy>_55.jpg, <galaxy>_close.jpg in GLX_OUT and the two Hubble photographs in GLX_PHOTOS
import os, sys, subprocess
from PIL import Image, ImageDraw, ImageFont
Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, '..'); O = os.environ['GLX_OUT']; PH = os.environ.get('GLX_PHOTOS', O + '../photos/')
g, tag = sys.argv[1], sys.argv[2]
f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15)
op = lambda p: Image.open(p).convert('RGB')
def sq(im, s=640):
    w, h = im.size; m = min(w, h); return im.crop(((w - m) // 2, (h - m) // 2, (w + m) // 2, (h + m) // 2)).resize((s, s), Image.LANCZOS)
def fit(im, w=640, h=420):
    W, H = im.size; r = max(w / W, h / H); im = im.resize((int(W * r) + 1, int(H * r) + 1), Image.LANCZOS); x = (im.size[0] - w) // 2; y = (im.size[1] - h) // 2; return im.crop((x, y, x + w, y + h))
def scale(im, w, h, pc_photo, pc_tile, cx, cy):
    s = pc_tile / pc_photo; W, H = im.size; x = cx * W - w * s / 2; y = cy * H - h * s / 2
    return im.crop((int(x), int(y), int(x + w * s), int(y + h * s))).resize((w, h), Image.LANCZOS)
def sheet(rows, path, w, hs):
    n = max(len(r) for r in rows); im = Image.new('RGB', ((w + 10) * n + 10, sum(h + 40 for h in hs) + 10), (12, 12, 12)); d = ImageDraw.Draw(im); y = 10
    for r, h in zip(rows, hs):
        ww = ((w + 10) * n - 10 * len(r)) // len(r)
        for i, (t, a) in enumerate(r): im.paste(a, (10 + (ww + 10) * i, y)); d.text((10 + (ww + 10) * i, y + h + 8), t, fill=(235, 235, 235), font=f)
        y += h + 40
    im.save(path, quality=90)
top = [('A: THE MADE HISTORY (round 3)', sq(op(R + '/full/r3b-mw-top.jpg'))), ('F: THE DESIGN + SHAPED RANDOM FIELDS (round 4)', sq(op(O + tag + '.jpg'))),
       ("TODAY'S APP", sq(op(R + '/full/today-mw-top.jpg'))), ('YOUR REFERENCE', sq(op(R + '/reference/the-users-reference.jpg')))]
bot = [('A, tilted 55°', fit(op(R + '/full/r3b-mw-55.jpg'), 1295, 620)), ('F, tilted 55°', fit(op(O + g + '_55.jpg'), 1295, 620))]
sheet([top, bot], R + '/r4-1-two-ways.jpg', 640, [640, 620])
subprocess.run([sys.executable, R + '/kit2/pieces.py', O + tag + '.jpg', R + '/r4-2-pieces.jpg', '958', '559'], check=True)
w, h = 640, 560; pc = 9000.0 / 1118
c = [('A, close (8 pc a pixel)', fit(op(R + '/full/r3b-mw-close-top.jpg'), w, h)), ('F, close (8 pc a pixel)', fit(op(O + g + '_close.jpg'), w, h)),
     ('M51, same scale (Hubble)', scale(op(PH + 'heic0506a.jpg'), w, h, 2.09, pc, 0.42, 0.45)), ('M83, same scale (Hubble)', scale(op(PH + 'heic1403a.jpg'), w, h, 0.89, pc, 0.5, 0.5))]
sheet([c], R + '/r4-3-close.jpg', w, [h])
for a, b in ((tag, 'r4-F-mw-top'), (g + '_55', 'r4-F-mw-55'), (g + '_close', 'r4-F-mw-close-top')): op(O + a + '.jpg').save(R + '/full/' + b + '.jpg', quality=90)
