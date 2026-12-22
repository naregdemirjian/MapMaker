# Round 3, second part: the proof sheets.  python3 sheets4.py <galaxy> <its from-above picture's tag>
#   needs <tag>.jpg, <galaxy>_55.jpg, <galaxy>_close.jpg in GLX_OUT and the two Hubble photographs in GLX_PHOTOS
import os, sys, subprocess
from PIL import Image, ImageDraw, ImageFont
import look4
Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, '..'); O = look4.O; PH = os.environ.get('GLX_PHOTOS', O + '../photos/')
g, tag = sys.argv[1], sys.argv[2]
f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15)
def sq(im, s=640):
    w, h = im.size; m = min(w, h); return im.crop(((w - m) // 2, (h - m) // 2, (w + m) // 2, (h + m) // 2)).resize((s, s), Image.LANCZOS)
def fit(im, w=640, h=420):
    W, H = im.size; r = max(w / W, h / H); im = im.resize((int(W * r) + 1, int(H * r) + 1), Image.LANCZOS); x = (im.size[0] - w) // 2; y = (im.size[1] - h) // 2; return im.crop((x, y, x + w, y + h))
def scale(im, w, h, pc_photo, pc_tile, cx, cy):
    s = pc_tile / pc_photo; W, H = im.size; x = cx * W - w * s / 2; y = cy * H - h * s / 2
    return im.crop((int(x), int(y), int(x + w * s), int(y + h * s))).resize((w, h), Image.LANCZOS)
op = lambda p: Image.open(p).convert('RGB')
top = [('NEW (round 3, second part), from above', sq(op(O + tag + '.jpg'))), ("TODAY'S APP", sq(op(R + '/full/today-mw-top.jpg'))), ('YOUR REFERENCE', sq(op(R + '/reference/the-users-reference.jpg').crop((150, 150, 1850, 1850))))]
bot = [('NEW, tilted 55°', fit(op(O + g + '_55.jpg'))), ("TODAY'S APP, tilted 55°", fit(op(R + '/full/today-mw-55.jpg'))), ('ROUND 3, FIRST PART, from above', fit(op(R + '/full/r3-mw-top.jpg')))]
im = Image.new('RGB', (650 * 3 + 10, 700 + 460), (12, 12, 12)); d = ImageDraw.Draw(im)
for i, (t, a) in enumerate(top): im.paste(a, (10 + 650 * i, 10)); d.text((10 + 650 * i, 656), t, fill=(235, 235, 235), font=f)
for i, (t, a) in enumerate(bot): im.paste(a, (10 + 650 * i, 690)); d.text((10 + 650 * i, 1116), t, fill=(235, 235, 235), font=f)
im.save(R + '/r3-4-milky-way.jpg', quality=90)
subprocess.run([sys.executable, R + '/kit2/pieces.py', O + tag + '.jpg', R + '/r3-5-pieces.jpg', '958', '559'], check=True)
w, h = 640, 560; pc = 9000.0 / 1118
c = [('NEW, close (8 pc a pixel)', fit(op(O + g + '_close.jpg'), w, h)), ('M51, same scale (Hubble)', scale(op(PH + 'heic0506a.jpg'), w, h, 2.09, pc, 0.42, 0.45)), ('M83, same scale (Hubble)', scale(op(PH + 'heic1403a.jpg'), w, h, 0.89, pc, 0.5, 0.5))]
im = Image.new('RGB', (650 * 3 + 10, 610), (12, 12, 12)); d = ImageDraw.Draw(im)
for i, (t, a) in enumerate(c): im.paste(a, (10 + 650 * i, 10)); d.text((10 + 650 * i, 580), t, fill=(235, 235, 235), font=f)
im.save(R + '/r3-6-close.jpg', quality=90)
for a, b in ((tag, 'r3b-mw-top'), (g + '_55', 'r3b-mw-55'), (g + '_close', 'r3b-mw-close-top')): op(O + a + '.jpg').save(R + '/full/' + b + '.jpg', quality=90)
