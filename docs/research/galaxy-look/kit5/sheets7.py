# Round 6's sheets.  python3 sheets7.py <galaxy b> <galaxy a>    (needs <g>.jpg, _old, _young, _55, _close, _near of b; <a>.jpg, <a>_55.jpg)
import os, sys, numpy as np
from PIL import Image, ImageDraw, ImageFont
Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, '..'); O = os.environ['GLX_OUT']; PH = os.environ['GLX_PHOTOS']; b, a = sys.argv[1:3]
f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15); op = lambda p: Image.open(p).convert('RGB')
def sq(im, s=640):
    w, h = im.size; m = min(w, h); return im.crop(((w - m) // 2, (h - m) // 2, (w + m) // 2, (h + m) // 2)).resize((s, s), Image.LANCZOS)
def fit(im, w, h):
    W, H = im.size; r = max(w / W, h / H); im = im.resize((int(W * r) + 1, int(H * r) + 1), Image.LANCZOS); x = (im.size[0] - w) // 2; y = (im.size[1] - h) // 2; return im.crop((x, y, x + w, y + h))
def mid(im, w, h):
    W, H = im.size; return im.crop(((W - w) // 2, (H - h) // 2, (W + w) // 2, (H + h) // 2))
def scale(im, w, h, pc_photo, pc_tile, cx, cy):
    s = pc_tile / pc_photo; W, H = im.size; x = cx * W - w * s / 2; y = cy * H - h * s / 2; return im.crop((int(x), int(y), int(x + w * s), int(y + h * s))).resize((w, h), Image.LANCZOS)
def sheet(rows, path, w, hs):
    n = max(len(r) for r in rows); im = Image.new('RGB', ((w + 10) * n + 10, sum(h + 40 for h in hs) + 10), (12, 12, 12)); d = ImageDraw.Draw(im); y = 10
    for r, h in zip(rows, hs):
        ww = ((w + 10) * n - 10 * len(r)) // len(r)
        for i, (t, p) in enumerate(r): im.paste(p, (10 + (ww + 10) * i, y)); d.text((10 + (ww + 10) * i, y + h + 8), t, fill=(235, 235, 235), font=f)
        y += h + 40
    im.save(path, quality=90)
top = [('NEW: LAYOUT (b), YOUR CHOICE', sq(op(O + b + '.jpg'))), ("NEW: LAYOUT (a), TODAY'S ARMS", sq(op(O + a + '.jpg'))), ("TODAY'S APP", sq(op(R + '/full/today-mw-top.jpg'))), ('YOUR REFERENCE', sq(op(R + '/reference/the-users-reference.jpg')))]
bot = [('Layout (b), tilted 55°', fit(op(O + b + '_55.jpg'), 1295, 700)), ('Layout (a), tilted 55°', fit(op(O + a + '_55.jpg'), 1295, 700))]
sheet([top, bot], R + '/r6-1-milky-way.jpg', 640, [640, 700])
w = h = 760; pc = 8.05
sheet([[('NEW, 8 parsecs a pixel', mid(op(O + b + '_close.jpg'), w, h)), ('M51, same scale (Hubble)', scale(op(PH + 'heic0506a.jpg'), w, h, 2.09, pc, 0.42, 0.45)), ('M83, same scale (Hubble)', scale(op(PH + 'heic1403a.jpg'), w, h, 0.89, pc, 0.5, 0.5))],
       [("ROUND 5'S CLOSE VIEW, same scale", mid(op(R + '/full/r5-Fb-mw-close-top.jpg'), w, h)), ('NEW, three times nearer (2.7 parsecs a pixel)', mid(op(O + b + '_near.jpg'), w, h)), ('NEW, old light through the dust alone', mid(op(O + b + '_close_old.jpg'), w, h))]], R + '/r6-2-close.jpg', w, [h, h])
sheet([[('Old light alone, through the dust', sq(op(O + b + '_old.jpg'), 860)), ('Young stars and glowing gas alone', sq(op(O + b + '_young.jpg'), 860)), ('All together', sq(op(O + b + '.jpg'), 860))]], R + '/r6-3-layers.jpg', 860, [860])
for g, n in ((b, 'b'), (a, 'a')):
    for s, t in (('', 'top'), ('_55', '55'), ('_close', 'close-top'), ('_near', 'near-top')):
        if os.path.exists(O + g + s + '.jpg'): op(O + g + s + '.jpg').save(R + '/full/r6-%s-mw-%s.jpg' % (n, t), quality=90)
