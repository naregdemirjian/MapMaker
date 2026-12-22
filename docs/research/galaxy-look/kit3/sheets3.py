# Round 3: the proof sheets.  python3 sheets3.py   (needs t10.jpg, r3_55.jpg, r3_close.jpg in GLX_OUT)
import os, sys
from PIL import Image, ImageDraw, ImageFont
import found3
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, '..'); O = found3.OUT
f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15)
def sq(im, s=640):
    w, h = im.size; m = min(w, h); return im.crop(((w - m) // 2, (h - m) // 2, (w + m) // 2, (h + m) // 2)).resize((s, s), Image.LANCZOS)
def fit(im, w=640, h=420):
    W, H = im.size; r = max(w / W, h / H); im = im.resize((int(W * r) + 1, int(H * r) + 1), Image.LANCZOS); x = (im.size[0] - w) // 2; y = (im.size[1] - h) // 2; return im.crop((x, y, x + w, y + h))
op = lambda p: Image.open(p).convert('RGB')
top = [('NEW (round 3), from above', sq(op(O + 't10.jpg'))), ("TODAY'S APP", sq(op(R + '/full/today-mw-top.jpg'))), ('YOUR REFERENCE', sq(op(R + '/reference/the-users-reference.jpg').crop((150, 150, 1850, 1850))))]
bot = [('NEW (round 3), tilted 55°', fit(op(O + 'r3_55.jpg'))), ("TODAY'S APP, tilted 55°", fit(op(R + '/full/today-mw-55.jpg'))), ('ROUND 2, from above', fit(op(R + '/full/r2-mw-top.jpg')))]
im = Image.new('RGB', (650 * 3 + 10, 700 + 460), (12, 12, 12)); d = ImageDraw.Draw(im)
for i, (t, a) in enumerate(top): im.paste(a, (10 + 650 * i, 10)); d.text((10 + 650 * i, 656), t, fill=(235, 235, 235), font=f)
for i, (t, a) in enumerate(bot): im.paste(a, (10 + 650 * i, 690)); d.text((10 + 650 * i, 1116), t, fill=(235, 235, 235), font=f)
im.save(R + '/r3-1-milky-way.jpg', quality=90)
c = [('NEW (round 3), close (8 pc a pixel)', O + 'r3_close.jpg'), ('ROUND 2, the same place', R + '/full/r2-mw-close-top.jpg')]
im = Image.new('RGB', (970 * 2 + 10, 610), (12, 12, 12)); d = ImageDraw.Draw(im)
for i, (t, p) in enumerate(c): im.paste(fit(op(p), 958, 559), (10 + 970 * i, 10)); d.text((10 + 970 * i, 580), t, fill=(235, 235, 235), font=f)
im.save(R + '/r3-3-close.jpg', quality=90)
for a, b in (('t10.jpg', 'r3-mw-top.jpg'), ('r3_55.jpg', 'r3-mw-55.jpg'), ('r3_close.jpg', 'r3-mw-close-top.jpg')): op(O + a).save(R + '/full/' + b, quality=90)
