# Round 5's sheets.  python3 sheets6.py <galaxy a> <galaxy b> <the better: a or b>
#   needs <g>.jpg, <g>_old.jpg, <g>_young.jpg (look6), <g>_55.jpg, <g>_close.jpg (shots6) in GLX_OUT for both
import os, sys, subprocess
from PIL import Image, ImageDraw, ImageFont
Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, '..'); O = os.environ['GLX_OUT']
ga, gb, best = sys.argv[1], sys.argv[2], sys.argv[3]; gbest = ga if best == 'a' else gb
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
top = [("LAYOUT (a): THE APP'S ARM COURSES", sq(op(O + ga + '.jpg'))), ('LAYOUT (b): A FRESH LAYOUT, TWO GREAT ARMS', sq(op(O + gb + '.jpg'))),
       ("TODAY'S APP", sq(op(R + '/full/today-mw-top.jpg'))), ('YOUR REFERENCE', sq(op(R + '/reference/the-users-reference.jpg')))]
bot = [('Layout (a), tilted 55°', fit(op(O + ga + '_55.jpg'), 1295, 620)), ('Layout (b), tilted 55°', fit(op(O + gb + '_55.jpg'), 1295, 620))]
sheet([top, bot], R + '/r5-1-milky-way.jpg', 640, [640, 620])
lay = [('Old light alone, through the dust', sq(op(O + gbest + '_old.jpg'), 860)), ('Young stars and glowing gas alone', sq(op(O + gbest + '_young.jpg'), 860)), ('All together', sq(op(O + gbest + '.jpg'), 860))]
sheet([lay], R + '/r5-2-layers.jpg', 860, [860])
subprocess.run([sys.executable, R + '/kit2/pieces.py', O + gbest + '.jpg', R + '/r5-3-pieces.jpg', '958', '559'], check=True)
for g, n in ((ga, 'a'), (gb, 'b')):
    for a, b in (('', 'top'), ('_55', '55'), ('_close', 'close-top')):
        if os.path.exists(O + g + a + '.jpg'): op(O + g + a + '.jpg').save(R + '/full/r5-F%s-mw-%s.jpg' % (n, b), quality=90)
